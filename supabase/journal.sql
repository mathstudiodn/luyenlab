-- After v84.sql. Existing JSON results remain authoritative and unchanged.
begin;
create table if not exists private.studio_student_answers(
 student_id uuid references private.studio_students on delete cascade,
 attempt_id uuid, question_id uuid, question_version int, type text,credit numeric, format_key text, skill_id text, track text not null,
 mode text not null check(mode in ('timed','free')), correct boolean not null, answered boolean not null,
 source text not null check(source in ('practice','exam','assignment','quick')), answered_at timestamptz not null,
 active_ms int check(active_ms between 0 and 3600000), time_ms int generated always as (active_ms) stored,
 first_answer_ms int, changes int default 0, flagged boolean default false,
 review_ms int default 0, idle_capped boolean default false, choice_index int,
 primary key(student_id,attempt_id,question_id)
);
create index if not exists journal_skill on private.studio_student_answers(student_id,skill_id,answered_at desc);
create index if not exists journal_recent on private.studio_student_answers(student_id,answered_at desc);
create index if not exists journal_quality on private.studio_student_answers(question_id,question_version);
create table if not exists private.studio_learning_attempts(
 student_id uuid references private.studio_students on delete cascade, attempt_id uuid,
 mode text not null,total_active_ms int,wall_ms bigint,resumes int,completed boolean,ended_at timestamptz,
 primary key(student_id,attempt_id)
);
create table if not exists private.studio_learning_sections(
 student_id uuid references private.studio_students on delete cascade,attempt_id uuid,section_id text,
 started_at timestamptz,ended_at timestamptz,active_ms int,paused_ms bigint,
 limit_sec int,unanswered_at_end int,time_left_sec int,primary key(student_id,attempt_id,section_id)
);
create table if not exists private.studio_learning_sessions(
 student_id uuid references private.studio_students on delete cascade,session_id uuid,
 attempt_id uuid,started_at timestamptz,ended_at timestamptz,active_ms int,questions int,
 lesson_ms int default 0, skill_id text,track text, review_ms int default 0,primary key(student_id,session_id)
);
create table if not exists private.studio_leitner(
 student_id uuid references private.studio_students on delete cascade,question_id uuid,
 skill_id text,track text,box int check(box between 1 and 4),due_at timestamptz,
 reviewed_on date,updated_at timestamptz,primary key(student_id,question_id)
);
create index if not exists leitner_due on private.studio_leitner(student_id,due_at);
create table if not exists private.studio_deletion_requests(
 student_id uuid primary key references private.studio_students on delete cascade,
 requested_at timestamptz default now()
);
-- No automatic deletion before the school sets and approves its retention policy.
create table if not exists private.studio_journal_policy(
 singleton boolean primary key default true check(singleton), retention_days int check(retention_days>0)
);
insert into private.studio_journal_policy default values on conflict do nothing;
do $$ declare t text; begin
 foreach t in array array['studio_student_answers','studio_learning_attempts','studio_learning_sections',
 'studio_learning_sessions','studio_leitner','studio_deletion_requests','studio_journal_policy'] loop
  execute format('alter table private.%I enable row level security',t);
  execute format('revoke all on private.%I from public,anon,authenticated',t);
 end loop;
end $$;
create or replace function private.journal_owner(token text) returns uuid language plpgsql stable set search_path='' as $$
declare s uuid:=private.studio_student_from_token(token);
begin
 if s is null then raise exception 'Student session expired' using errcode='28000'; end if;
 return s;
end $$;
create or replace function private.journal_review(s uuid,q uuid,skill text,route text,ok boolean,stamp timestamptz)
returns void language plpgsql set search_path='' as $$
declare previous private.studio_leitner; day_vn date:=(stamp at time zone 'Asia/Ho_Chi_Minh')::date;
 next_box int:=1; reviewed date;
begin
 select * into previous from private.studio_leitner where student_id=s and question_id=q;
 if previous.updated_at>stamp or (previous.question_id is null and ok) then return; end if;
 reviewed:=previous.reviewed_on;
 if (previous.due_at at time zone 'Asia/Ho_Chi_Minh')::date<=day_vn then
  if (select count(*) from private.studio_leitner where student_id=s and reviewed_on=day_vn)>=15 then return; end if;
  reviewed:=day_vn;
  if ok then next_box:=least(previous.box+1,4); end if;
 elsif ok then return;
 end if;
 insert into private.studio_leitner values(s,q,skill,route,next_box,
   (day_vn+(array[1,3,7,14])[next_box])::timestamp at time zone 'Asia/Ho_Chi_Minh',reviewed,stamp)
 on conflict(student_id,question_id) do update set box=excluded.box,due_at=excluded.due_at,
 reviewed_on=excluded.reviewed_on,updated_at=excluded.updated_at,skill_id=excluded.skill_id,track=excluded.track;
end $$;
-- Only use saved attempts, never accept client-provided student IDs or correctness.
create or replace function private.journal_import(s uuid,aid uuid,r jsonb,stamp timestamptz)
returns int language plpgsql set search_path='' as $$
declare q jsonb;a jsonb; k text;i int:=0; qid uuid; route text; skill text; ok boolean; marked boolean;
 src text:=case when r->>'assignmentId' is not null then 'assignment' when r->>'mode' in ('practice','quick') then r->>'mode' else 'exam' end;
 kind text:=case when r->>'mode' in ('quick','practice') then 'free' else 'timed' end;
 rejected int:=0; choice int; ver int; earned numeric;
begin
 if jsonb_typeof(r->'questions') is distinct from 'array' then return 1; end if;
 if jsonb_array_length(r->'questions') not between 1 and 200 then return 1; end if;
 if stamp<now()-(select retention_days from private.studio_journal_policy)*interval '1 day' then return 0; end if;
 perform pg_advisory_xact_lock(hashtextextended(s::text,53));
 for q in select value from jsonb_array_elements(r->'questions') loop
  k:=i::text; i:=i+1;
  if q->>'type'='essay' or q->>'experimental'='true' or (r->'experimentalIds')?(q->>'id') then continue;end if;
  begin
   qid:=(q->>'id')::uuid;
   if qid is null or coalesce(q->>'type','') not in ('mc','tf','short') then rejected:=rejected+1;continue;end if;
   ver:=(q->>'version')::int;
   route:=case when coalesce(q->>'track',r->>'track')='sat' then 'sat'
    when q->>'language'='en' or q->>'vietmath'='true' or r->>'language'='en' then 'vietmath' else 'vn' end;
   skill:=left(nullif(q->>'catalog_id',''),128);
   a:=case when jsonb_typeof(r->'answers')='array' then r->'answers'->(i-1) else r->'answers'->k end;
   marked:=coalesce(case when jsonb_typeof(a)='array' then a @> '[true]' or a @> '[false]'
    else nullif(trim(a#>>'{}'),'') is not null end,false);
   earned:=coalesce((r->'scores'->>k)::numeric,(r->'grades'->k->>'score')::numeric,private.studio_v81_score(q,a),0);
   ok:=marked and earned=1;
   choice:=null;
   if q->>'type'='mc' and marked then
    select (x.n-1)::int into choice from public.studio_questions c
     cross join lateral jsonb_array_elements(c.choices) with ordinality x(v,n)
     where c.id=qid and c.version=ver and x.v=a limit 1;
   end if;
   insert into private.studio_student_answers(student_id,attempt_id,question_id,question_version,type,credit,format_key,skill_id,track,mode,correct,answered,source,answered_at,choice_index)
    values(s,aid,qid,ver,q->>'type',earned,left(coalesce(r->>'format_key',r->>'vnFormat'),64),skill,route,kind,ok,marked,src,stamp,choice) on conflict do nothing;
   if found then perform private.journal_review(s,qid,skill,route,ok,stamp);end if;
  exception when data_exception or integrity_constraint_violation then rejected:=rejected+1;
  end;
 end loop;
 return rejected;
end $$;
create or replace function private.journal_capture() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='studio_student_results' then
  perform private.journal_import(new.student_id,new.attempt_id,new.result,new.saved_at);
 elsif new.submitted is not null and old.submitted is null then
  perform private.journal_import(new.student,new.id,to_jsonb(new)||jsonb_build_object('assignmentId',new.id),new.submitted);
 end if;
 return new;
end $$;
drop trigger if exists journal_result on private.studio_student_results;
create trigger journal_result after insert on private.studio_student_results for each row execute function private.journal_capture();
drop trigger if exists journal_task on private.studio_v7_tasks;
create trigger journal_task after update of submitted on private.studio_v7_tasks for each row execute function private.journal_capture();
create or replace function private.journal_backfill() returns jsonb language plpgsql set search_path='' as $$
declare item record; rejected int:=0; inspected int:=0;
begin
 for item in select student_id,attempt_id,result,saved_at from private.studio_student_results
 union all select student,id,to_jsonb(t)||jsonb_build_object('assignmentId',id),submitted from private.studio_v7_tasks t where submitted is not null
 order by saved_at loop
  inspected:=inspected+1;
  rejected:=rejected+private.journal_import(item.student_id,item.attempt_id,item.result,item.saved_at);
 end loop;
 return jsonb_build_object('attempts',inspected,'skipped',rejected);
end $$;
create or replace function public.studio_record_answers(p_token text,p_attempt_id uuid,p_answers jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
declare s uuid:=private.journal_owner(p_token); item jsonb; meta jsonb; duration int; stamp timestamptz;
 kind text; total int:=0; ms int; reviewed int; elapsed bigint; started timestamptz; ended timestamptz;
begin
 if jsonb_typeof(p_answers) is distinct from 'array' or jsonb_array_length(p_answers) not between 1 and 200
 or pg_column_size(p_answers)>250000 then raise exception 'Invalid journal payload';end if;
 select answered_at,mode into stamp,kind from private.studio_student_answers
 where student_id=s and attempt_id=p_attempt_id limit 1;
 if stamp is null then return false; end if;
 meta:=p_answers->0;
 perform pg_advisory_xact_lock(hashtextextended(s::text||p_attempt_id::text,54));
 if exists(select 1 from private.studio_learning_attempts where student_id=s and attempt_id=p_attempt_id) then return true;end if;
 for item in select value from jsonb_array_elements(p_answers) loop
  ms:=coalesce((item->>'active_ms')::int,0);reviewed:=coalesce((item->>'review_ms')::int,0);
  if ms not between 0 and 3600000 or reviewed not between 0 and 3600000
   or (item->>'first_answer_ms')::int not between 0 and ms or (item->>'changes')::int<0 then raise exception 'Invalid duration';end if;
  update private.studio_student_answers set active_ms=ms,review_ms=reviewed,first_answer_ms=(item->>'first_answer_ms')::int,
   flagged=coalesce((item->>'flagged')::boolean,false),changes=coalesce((item->>'changes')::int,0),
   idle_capped=coalesce((item->>'idle_capped')::boolean,false)
   where student_id=s and attempt_id=p_attempt_id and question_id=(item->>'question_id')::uuid and active_ms is null;
  total:=total+ms+reviewed;
 end loop;
 elapsed:=greatest(total,least(31536000000,coalesce((meta->>'wall_ms')::bigint,total)));
 insert into private.studio_learning_attempts values(s,p_attempt_id,kind,total,elapsed,greatest(0,(meta->>'resumes')::int),true,stamp);
 insert into private.studio_learning_sessions(student_id,session_id,attempt_id,started_at,ended_at,active_ms,questions,track)
 select s,p_attempt_id,p_attempt_id,stamp-elapsed*interval '1 millisecond',stamp,total,count(*),min(track)
 from private.studio_student_answers where student_id=s and attempt_id=p_attempt_id;
 for item in select value from jsonb_array_elements(meta->'sections') limit 8 loop
  duration:=case when kind='timed' then (item->>'limit_sec')::int end;
  started:=stamp-elapsed*interval '1 millisecond'+(item->>'offset_ms')::bigint*interval '1 millisecond';
  ended:=least(stamp,started+(item->>'wall_ms')::bigint*interval '1 millisecond');
  ms:=(item->>'active_ms')::int;
  if ms not between 0 and total or started>ended or duration not between 1 and 86400 or (item->>'offset_ms')::bigint<0 then raise exception 'Invalid section';end if;
  insert into private.studio_learning_sections values(s,p_attempt_id,left(item->>'section_id',64),started,ended,
    ms,greatest(0,(item->>'wall_ms')::bigint-ms),duration,greatest(0,(item->>'unanswered_at_end')::int),
    case when duration is not null then greatest(0,least(duration,(item->>'time_left_sec')::int)) end);
 end loop;
 return true;
end $$;
create or replace function public.studio_my_answers(p_token text,p_skill text default null,p_limit int default 2000,p_offset int default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare s uuid:=private.journal_owner(p_token);
begin
 return coalesce((select jsonb_agg(to_jsonb(a)||jsonb_build_object('skill_check',r.result#>'{skillCheck,eligible}'='true'::jsonb) order by a.answered_at desc,a.attempt_id,a.question_id)
 from (select * from private.studio_student_answers where student_id=s and (p_skill is null or skill_id=p_skill)
 order by answered_at desc,attempt_id,question_id limit greatest(1,least(2000,p_limit)) offset greatest(0,p_offset)) a
 left join private.studio_student_results r using(student_id,attempt_id)),'[]'::jsonb);
end $$;
create or replace function public.studio_due_reviews(p_token text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare s uuid:=private.journal_owner(p_token);today date:=(now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
 return coalesce((select jsonb_agg(d) from (select question_id,skill_id,track,box,due_at from private.studio_leitner
 where student_id=s and due_at<((today+1)::timestamp at time zone 'Asia/Ho_Chi_Minh') order by due_at,question_id
 limit greatest(0,15-(select count(*) from private.studio_leitner where student_id=s and reviewed_on=today))) d),'[]'::jsonb);
end $$;
create or replace function public.studio_my_sessions(p_token text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare s uuid:=private.journal_owner(p_token);
begin
 return coalesce((select jsonb_agg(a) from (select * from private.studio_learning_sessions where student_id=s
 order by ended_at desc limit 2000) a),'[]'::jsonb);
end $$;
create or replace function public.studio_record_lesson(p_token text,p_session uuid,p_ms int,p_skill text,p_track text,p_question uuid default null)
returns boolean language plpgsql security definer set search_path='' as $$
declare s uuid:=private.journal_owner(p_token);
begin
 if p_ms is null or p_ms not between 0 and 3600000 or p_track not in ('vn','sat','vietmath') then raise exception 'Invalid lesson';end if;
 insert into private.studio_learning_sessions(student_id,session_id,started_at,ended_at,active_ms,questions,lesson_ms,skill_id,track,review_ms)
 values(s,p_session,now()-p_ms*interval '1 millisecond',now(),p_ms,0,case when p_question is null then p_ms else 0 end,left(p_skill,128),p_track,case when p_question is not null then p_ms else 0 end)
 on conflict do nothing;
 if found and p_question is not null then
  update private.studio_student_answers set review_ms=least(3600000,review_ms+p_ms)
  where student_id=s and question_id=p_question and attempt_id=(select a.attempt_id from private.studio_student_answers a
  where a.student_id=s and a.question_id=p_question order by a.answered_at desc limit 1);
 end if;
 return true;
end $$;
create or replace function public.studio_export_student_data(p_token text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare s uuid:=private.journal_owner(p_token);goals jsonb;
begin
 if to_regclass('private.studio_weekly_goals') is not null then
  execute 'select jsonb_agg(g) from private.studio_weekly_goals g where student_id=$1' into goals using s;
 end if;
 return jsonb_build_object(
 'student',(select jsonb_build_object('name',to_jsonb(t)->'full_name','birth_year',to_jsonb(t)->'birth_year') from private.studio_students t where id=s),
 'goals',goals,'results',(select jsonb_agg(r) from private.studio_student_results r where student_id=s),
 'assignments',(select jsonb_agg(to_jsonb(t)-'questions'-'hard_questions'-'sections'-'adaptive_cut') from private.studio_v7_tasks t where student=s),
 'answers',(select jsonb_agg(a) from private.studio_student_answers a where student_id=s),
 'attempts',(select jsonb_agg(a) from private.studio_learning_attempts a where student_id=s),
 'sections',(select jsonb_agg(a) from private.studio_learning_sections a where student_id=s),
 'sessions',(select jsonb_agg(a) from private.studio_learning_sessions a where student_id=s),
 'reviews',(select jsonb_agg(a) from private.studio_leitner a where student_id=s),
 'deletion_requested',(select requested_at from private.studio_deletion_requests where student_id=s));
end $$;
create or replace function public.studio_request_deletion(p_token text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 insert into private.studio_deletion_requests(student_id) values(private.journal_owner(p_token)) on conflict do nothing;
 return true;
end $$;
create or replace function private.journal_prune() returns void language plpgsql set search_path='' as $$
declare cutoff timestamptz:=now()-(select retention_days from private.studio_journal_policy)*interval '1 day';
begin
 if cutoff is null then return;end if;
 delete from private.studio_student_answers where answered_at<cutoff;
 delete from private.studio_learning_sections where ended_at<cutoff;
 delete from private.studio_learning_attempts where ended_at<cutoff;
 delete from private.studio_learning_sessions where ended_at<cutoff;
 delete from private.studio_leitner where updated_at<cutoff;
end $$;
revoke all on function private.journal_owner(text),private.journal_review(uuid,uuid,text,text,boolean,timestamptz),
 private.journal_import(uuid,uuid,jsonb,timestamptz),private.journal_capture(),private.journal_backfill(),
 private.journal_prune() from public,anon,authenticated;
revoke all on function public.studio_record_answers(text,uuid,jsonb), public.studio_my_answers(text,text,int,int),
 public.studio_due_reviews(text),public.studio_my_sessions(text),public.studio_record_lesson(text,uuid,int,text,text,uuid),
 public.studio_export_student_data(text),public.studio_request_deletion(text) from public,anon,authenticated;
grant execute on function public.studio_record_answers(text,uuid,jsonb), public.studio_my_answers(text,text,int,int),
 public.studio_due_reviews(text),public.studio_my_sessions(text),public.studio_record_lesson(text,uuid,int,text,text,uuid),
 public.studio_export_student_data(text),public.studio_request_deletion(text) to anon,authenticated;
commit;
-- Optional after backup: select private.journal_backfill();
-- Proposal only: one academic year (365 days), disabled until formally approved.
-- update private.studio_journal_policy set retention_days=365 where singleton;
-- After approval, schedule select private.journal_prune() daily as database owner.
