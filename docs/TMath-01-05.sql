DO $tmath$
DECLARE stage text := 'preflight';
BEGIN
  IF to_regclass('private.studio_v81_attempts') IS NULL OR
     to_regclass('private.studio_v7_tasks') IS NULL OR
     to_regclass('public.studio_v73_classes') IS NULL OR
     to_regclass('public.studio_catalog') IS NULL OR
     NOT EXISTS (SELECT FROM information_schema.columns WHERE table_schema='public' AND table_name='studio_questions' AND column_name='vietmath') THEN
    RAISE EXCEPTION 'TMath requires v7, v73, v81, v84 and catalog. Check project and earlier migrations.';
  END IF;
  stage := 'timed-assignments';
  EXECUTE $migration$
alter table private.studio_v7_tasks
  add column if not exists kind text not null default 'practice' check(kind in ('practice','vn_timed','sat_timed')),
  add column if not exists format_key text,
  add column if not exists blueprint_version text,
  add column if not exists sections jsonb not null default '[]',
  add column if not exists section_no integer not null default 1,
  add column if not exists custom boolean not null default false,
  add column if not exists previous_id uuid references private.studio_v7_tasks(id) on delete cascade,
  add column if not exists hard_questions jsonb,
  add column if not exists adaptive_cut integer;
create unique index if not exists studio_next_section on private.studio_v7_tasks(previous_id) where previous_id is not null;
create or replace function public.studio_timed_assign(p_students uuid[],p_classes uuid[],p_title text,p_ids uuid[],p_language text,p_opens timestamptz,p_closes timestamptz,p_minutes integer,p_tf_rule text,p_shuffle boolean,p_batch uuid,p_plan jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 report jsonb; t private.studio_v7_tasks%rowtype; parts jsonb:=p_plan->'sections';
 part jsonb; qs jsonb; pos integer; branch jsonb; first_id uuid; is_hard boolean;
begin
 if not public.studio_is_admin() then raise exception 'Admin required'; end if;
 if coalesce(p_plan->>'kind','') not in ('sat_timed','vn_timed')
   or coalesce(jsonb_array_length(parts),0) not between 1 and 2
   or (p_plan->>'kind'='vn_timed' and jsonb_array_length(parts)<>1)
   or array(select v::uuid from jsonb_array_elements(parts) with ordinality a(el,i)
     cross join lateral jsonb_array_elements_text(el->'ids') with ordinality b(v,j) order by i,j) is distinct from p_ids
   then raise exception 'Invalid sections'; end if;
 report:=public.studio_v73_assign(p_students,p_classes,p_title,p_ids,p_language,p_opens,p_closes,p_minutes,p_tf_rule,p_shuffle,p_batch);
 for t in select * from private.studio_v7_tasks where batch_id=p_batch and kind='practice' and started is null for update loop
  pos:=0; first_id:=t.id;
  for part in select value from jsonb_array_elements(parts) loop
   if (part->>'limit_sec')::int is distinct from p_minutes*60 or jsonb_array_length(part->'ids')<1 then raise exception 'Invalid section time or count'; end if;
   select jsonb_agg(q||jsonb_build_object('experimental',(part->'trials') ? (q->>'id')) order by i) into qs
    from jsonb_array_elements(t.questions) with ordinality a(q,i) where i>pos and i<=pos+jsonb_array_length(part->'ids');
   if pos=0 then
    update private.studio_v7_tasks set kind=p_plan->>'kind',format_key=p_plan->>'format_key',blueprint_version=p_plan->>'blueprint_version',
     sections=parts,section_no=(part->>'module')::int,questions=qs,custom=(p_plan->>'custom')::boolean where id=t.id;
   else
    branch:=null;is_hard:=jsonb_typeof(p_plan->'hard')='object';
    if is_hard then
     select jsonb_agg((to_jsonb(q.*)-'source'-'review_flags')||jsonb_build_object('experimental',(p_plan->'hard'->'trials') ? (q.id::text)) order by i)
      into branch from jsonb_array_elements_text(p_plan->'hard'->'ids') with ordinality a(v,i)
      join public.studio_questions q on q.id=v::uuid and q.status='published' and q.track='sat'
      where not ((parts->0->'ids') ? v);
     if jsonb_array_length(branch) is distinct from jsonb_array_length(qs) then raise exception 'Missing adaptive questions'; end if;
    end if;
    insert into private.studio_v7_tasks(student,title,questions,opens,closes,minutes,tf_rule,kind,format_key,blueprint_version,sections,section_no,custom,previous_id,hard_questions,adaptive_cut)
      values(t.student,t.title,qs,t.opens,t.closes,t.minutes,t.tf_rule,p_plan->>'kind',p_plan->>'format_key',p_plan->>'blueprint_version',parts,(part->>'module')::int,(p_plan->>'custom')::boolean,first_id,branch,(p_plan->>'cut')::int);
   end if;
   pos:=pos+jsonb_array_length(qs);
  end loop;
 end loop;
 return report;
end $$;
create or replace function public.studio_v7_start(p_token text,p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare s uuid:=private.studio_student_from_token(p_token); t private.studio_v7_tasks%rowtype;
begin
 update private.studio_v7_tasks set started=coalesce(started,now()) where id=p_id and student=s and submitted is null and now()>=opens and now()<closes
  and (previous_id is null or started is not null) and (started is null or now()<started+make_interval(mins=>minutes)) returning * into t;
 if t.id is null then raise exception 'Assignment unavailable or expired'; end if;
 return jsonb_build_object('title',t.title,'kind',t.kind,'section_no',t.section_no,'minutes',t.minutes,'started',t.started,'server_time',now(),
 'next_id',(select id from private.studio_v7_tasks where previous_id=t.id and student=s),
 'deadline',least(t.closes,t.started+make_interval(mins=>t.minutes)),'draft',t.draft,'draft_saved',t.draft_saved,'tf_rule',t.tf_rule,
 'questions',(select jsonb_agg(q-'answer'-'why'-'experimental' order by ord) from jsonb_array_elements(t.questions) with ordinality x(q,ord)));
end $$;
create or replace function public.studio_v7_submit(p_token text,p_id uuid,p_answers jsonb) returns void language plpgsql security definer set search_path='' as $$
declare s uuid:=private.studio_student_from_token(p_token); t private.studio_v7_tasks%rowtype; g jsonb:='{}'; q jsonb; a jsonb; i integer:=0; actual jsonb;
begin
 select * into t from private.studio_v7_tasks where id=p_id and student=s for update;
 if t.id is null or t.started is null then raise exception 'Assignment unavailable'; end if;
 if t.submitted is not null then return; end if;
 actual:=case when now()>least(t.closes,t.started+make_interval(mins=>t.minutes))+interval '5 seconds' then t.draft else p_answers end;
 if not coalesce(private.studio_v73_valid_answers(actual,t.questions),false) then raise exception 'Invalid answers'; end if;
 for q in select value from jsonb_array_elements(t.questions) loop
 a:=actual->i::text;
 if q->>'type'<>'essay' and not coalesce((q->>'experimental')::boolean,false) then g:=g||jsonb_build_object(i::text,jsonb_build_object('score',private.studio_v81_score(q||jsonb_build_object('tf_rule',t.tf_rule),a),'comment','')); end if;
 i:=i+1;
 end loop;
 update private.studio_v7_tasks set answers=actual,grades=g,submitted=now() where id=p_id;
 update private.studio_v7_tasks set started=least(now(),t.started+make_interval(mins=>t.minutes)),
  questions=case when hard_questions is not null and
    (select count(*) from jsonb_each(g) item where (item.value->>'score')::numeric=1)>=adaptive_cut
    then hard_questions else questions end, hard_questions=null
 where previous_id=t.id and student=s and started is null;
end $$;
create or replace function public.studio_v7_list(p_token text) returns jsonb language plpgsql security definer set search_path='' as $$
declare s uuid:=private.studio_student_from_token(p_token); expired uuid;
begin
 if s is null then raise exception 'Session expired'; end if;
 for expired in select id from private.studio_v7_tasks where student=s and kind<>'practice' and started is not null and submitted is null
    and now()>least(closes,started+make_interval(mins=>minutes))+interval '5 seconds' loop
   perform public.studio_v7_submit(p_token,expired,'{}'::jsonb);
 end loop;
 return coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',title,'opens',opens,'closes',closes,'minutes',minutes,'submitted',submitted,'grades',grades,'started',started,
  'kind',kind,'section_no',section_no,'count',jsonb_array_length(questions),'custom',custom,'server_time',now(),
  'total_minutes',minutes*greatest(1,jsonb_array_length(sections))) order by opens desc, section_no)
  from private.studio_v7_tasks where student=s and (previous_id is null or started is not null)),'[]');
end $$;
create or replace function public.studio_v73_progress() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not public.studio_is_admin() then raise exception 'Admin required'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'student',s.full_name,'student_id',s.id,'title',t.title||case when t.kind='sat_timed' then ' · Module '||t.section_no else '' end,
 'elapsed',extract(epoch from least(t.submitted,t.closes,t.started+make_interval(mins=>t.minutes))-t.started),
 'credit',(select sum((value->>'score')::numeric) from jsonb_each(t.grades)),
 'scored',(select count(*) from jsonb_each(t.grades)),'opens',t.opens,'closes',t.closes,'started',t.started,'submitted',t.submitted,'deadline',case when t.started is null then t.closes else least(t.closes,t.started+make_interval(mins=>t.minutes)) end,'saved',t.draft_saved,'count',jsonb_array_length(t.questions),'answered',(select count(*) from jsonb_each(coalesce(t.answers,t.draft)) x(k,v) where case jsonb_typeof(v) when 'array' then exists(select 1 from jsonb_array_elements(v) a where jsonb_typeof(a)='boolean') when 'object' then coalesce(v->>'text','')<>'' or coalesce(v->>'drive','')<>'' when 'string' then trim(v#>>'{}')<>'' else false end)) order by t.opens desc) from private.studio_v7_tasks t join private.studio_students s on s.id=t.student),'[]');
end $$;
revoke all on function public.studio_timed_assign(uuid[],uuid[],text,uuid[],text,timestamptz,timestamptz,integer,text,boolean,uuid,jsonb), public.studio_v73_progress(), public.studio_v7_list(text), public.studio_v7_start(text,uuid), public.studio_v7_submit(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.studio_timed_assign(uuid[],uuid[],text,uuid[],text,timestamptz,timestamptz,integer,text,boolean,uuid,jsonb), public.studio_v73_progress() to authenticated;
grant execute on function public.studio_v7_list(text), public.studio_v7_start(text,uuid), public.studio_v7_submit(text,uuid,jsonb) to anon,authenticated;
  $migration$;
  stage := 'journal';
  EXECUTE $migration$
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
  $migration$;
  stage := 'question-quality';
  EXECUTE $migration$
create or replace function public.studio_question_quality(
 p_offset integer, p_flags_only boolean, p_question_ids uuid[]
) returns table(
 question_id uuid, version integer, difficulty text, shown bigint, total bigint,
 fully_correct bigint, rate numeric, free_sec numeric, timed_sec numeric, expected_sec numeric,
 discrimination numeric, suspect_option integer, flags text[]
) language plpgsql stable security definer set search_path='' as $$
begin
 if not coalesce(public.studio_is_admin(),false) then raise exception 'Admin required' using errcode='42501'; end if;
 return query
 with observed as (
  select a.question_id,a.student_id,a.attempt_id,a.answered,a.correct,a.choice_index,a.mode,
    case when a.answered and not a.idle_capped and a.active_ms>0 then a.active_ms end as elapsed,
    (sum(a.correct::int) over w - a.correct::int)::numeric/nullif(count(*) over w-1,0) as rest
  from private.studio_student_answers a join public.studio_questions q
   on q.id=a.question_id and q.version=a.question_version
  window w as (partition by a.student_id,a.attempt_id)
 ), observed_stats as (
  select o.question_id, count(*) as shown,count(*) filter(where o.answered) as n,
   count(*) filter(where o.answered and o.correct) as hits,
   percentile_cont(.5) within group(order by o.elapsed) filter(where o.mode='free')/1000 as free_sec,
   percentile_cont(.5) within group(order by o.elapsed) filter(where o.mode='timed')/1000 as timed_sec,
   case when count(o.elapsed)>=30 then percentile_cont(.5) within group(order by o.elapsed)/1000 end as expected_sec
  from observed o group by o.question_id
 ), ranked as (
  select o.*,floor(.27*count(*) over(partition by o.question_id)) as tail,
   rank() over(partition by o.question_id order by o.rest desc) as hi,
   rank() over(partition by o.question_id order by o.rest asc) as lo
  from observed o where o.answered and o.rest is not null
 ), cohorts as (
  select r.*,r.hi<=r.tail and r.lo>r.tail as strong,r.lo<=r.tail and r.hi>r.tail as weak
  from ranked r where r.tail>=8
 ), compared as (
  select c.question_id,avg(c.correct::int) filter(where c.strong)-avg(c.correct::int) filter(where c.weak) as gap,
   mode() within group(order by c.choice_index) filter(where c.strong and not c.correct) as distractor,
   count(*) filter(where c.strong) as upper_n
  from cohorts c group by c.question_id
  having count(*) filter(where c.strong)>=8 and count(*) filter(where c.weak)>=8
 ), suspect as (
  select c.question_id,t.distractor from compared t join cohorts c using(question_id)
  where c.strong and not c.correct and c.choice_index=t.distractor
  group by c.question_id,t.distractor,t.upper_n having count(*)*2>t.upper_n
 ), rollup as (
  select q.id,q.version,q.difficulty,q.track,o.*,o.hits::numeric/nullif(o.n,0) as accuracy,
   t.gap,s.distractor
  from observed_stats o join public.studio_questions q on q.id=o.question_id
  left join compared t on t.question_id=o.question_id left join suspect s on s.question_id=o.question_id
 ), baseline as (
  select r.track,r.difficulty,percentile_cont(.5) within group(order by r.expected_sec) as typical
   from rollup r group by r.track,r.difficulty having count(r.expected_sec)>=3
 ), marked as (
  select r.*,case when r.n<30 then array[]::text[] else array_remove(array[
   case when r.accuracy > (case r.difficulty when 'Easy' then .98 when 'Medium' then .90 else .80 end) then 'easy' end,
   case when r.accuracy < (case r.difficulty when 'Easy' then .60 when 'Medium' then .35 else .10 end) then 'hard' end,
   case when r.distractor is not null then 'key' end,
   case when r.expected_sec>b.typical*2 then 'slow' when r.expected_sec<b.typical/2 then 'fast' end,
   case when r.gap<0 then 'negative' end
  ],null) end as warnings
  from rollup r left join baseline b on b.track=r.track and b.difficulty=r.difficulty
  where p_question_ids is null or r.id=any(p_question_ids)
 )
 select m.id,m.version,m.difficulty,m.shown,m.n,m.hits,m.accuracy,
  round(m.free_sec::numeric,1),round(m.timed_sec::numeric,1),round(m.expected_sec::numeric,1),
  round(m.gap,3),m.distractor,m.warnings
 from marked m where not p_flags_only or cardinality(m.warnings)>0
 order by cardinality(m.warnings) desc,m.n desc,m.id limit 100 offset greatest(p_offset,0);
end $$;
revoke all on function public.studio_question_quality(integer,boolean,uuid[]) from public,anon;
grant execute on function public.studio_question_quality(integer,boolean,uuid[]) to authenticated;
create or replace function public.studio_expected_times(p_token text,p_ids uuid[])
returns table(question_id uuid,expected_sec numeric)
language plpgsql stable security definer set search_path='' as $$
declare s uuid:=private.studio_student_from_token(p_token);
begin
 if s is null then raise exception 'Student session expired' using errcode='28000'; end if;
 if cardinality(p_ids)>500 then raise exception 'Too many questions'; end if;
 return query
 select a.question_id,round((percentile_cont(.5) within group(order by a.active_ms)/1000)::numeric,1)
 from private.studio_student_answers a join public.studio_questions q on q.id=a.question_id and q.version=a.question_version
 where a.question_id=any(p_ids) and a.answered and not a.idle_capped and a.active_ms>0
  and exists(select from private.studio_student_answers mine where mine.student_id=s
     and mine.question_id=a.question_id and mine.question_version=a.question_version)
 group by a.question_id having count(*)>=30;
end $$;
revoke all on function public.studio_expected_times(text,uuid[]) from public;
grant execute on function public.studio_expected_times(text,uuid[]) to anon,authenticated;
  $migration$;
  stage := 'weekly';
  EXECUTE $migration$
create table if not exists private.studio_weekly_goals(
  student_id uuid not null references private.studio_students(id) on delete cascade,
  track text not null check(track in ('vn','vietmath','sat')),
  target numeric not null check(target>0 and target<=case when track='sat' then 800 else 10 end),
  weeks smallint not null check(weeks between 1 and 104),
  hours smallint not null check(hours between 5 and 20),
  updated_at timestamptz not null default now(),
  primary key(student_id,track)
);
alter table private.studio_weekly_goals enable row level security;
revoke all on private.studio_weekly_goals from public,anon,authenticated;
create or replace function public.studio_weekly_goal(p_token text,p_track text,p_goal jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare student uuid:=private.studio_student_from_token(p_token);
begin
  if student is null then raise exception 'Expired session' using errcode='28000';end if;
  if p_goal is not null then
    insert into private.studio_weekly_goals(student_id,track,target,weeks,hours)
    values(student,p_track,(p_goal->>'target')::numeric,(p_goal->>'weeks')::smallint,(p_goal->>'hours')::smallint)
    on conflict(student_id,track) do update set
      target=excluded.target,weeks=excluded.weeks,hours=excluded.hours,updated_at=now();
  end if;
  return (select to_jsonb(g)-'student_id' from private.studio_weekly_goals g
          where student_id=student and track=p_track);
end $$;
revoke all on function public.studio_weekly_goal(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.studio_weekly_goal(text,text,jsonb) to anon,authenticated;
create or replace function public.studio_course_counts()
returns table(route text,lessons bigint,questions bigint)
language sql stable security invoker set search_path='' as $$
  with syllabus as (
    select l->>'id' id,'vn' track,c->>'name' topic,g->>'grade' grade
    from public.studio_catalog, jsonb_array_elements(tree->'grades') g,
      jsonb_array_elements(g->'chapters') c,jsonb_array_elements(c->'lessons') l
    union all
    select s->>'id','sat',d->>'name',null
    from public.studio_catalog,jsonb_array_elements(tree->'domains') d,
      jsonb_array_elements(d->'skills') s
  ), eligible as (
    select q.* from public.studio_questions q
    where q.status='published' and q.type<>'essay'
      and (q.track='vn' and q.grade in (10,11,12) or q.track='sat' and q.type in ('mc','short'))
      and (not exists(select 1 from public.studio_catalog) or exists(
        select 1 from syllabus s where s.track=q.track and s.topic=q.topic
        and s.grade is not distinct from q.grade::text and (q.catalog_id is null or s.id=q.catalog_id::text)))
  ), courses as (
    select q.track,q.catalog_id from eligible q where q.vietmath is not true
    union all
    select 'vietmath',q.catalog_id from eligible q join public.studio_v7_translations t
      on t.question_id=q.id and t.source_version=q.version where q.track='vn'
  )
  select track::text,count(distinct catalog_id),count(*) from courses group by track
$$;
revoke all on function public.studio_course_counts() from public,anon,authenticated;
grant execute on function public.studio_course_counts() to anon,authenticated;
  $migration$;
  stage := 'teacher-profile';
  EXECUTE $migration$
alter table private.studio_students add column if not exists birth_year smallint;
create index if not exists studio_members_student on public.studio_v73_members(student_id);
create index if not exists studio_task_student on private.studio_v7_tasks(student,started);
create or replace function private.teacher_key(v text) returns text
language sql immutable set search_path='' as $$
 select translate(lower(normalize(trim(v),NFC)),
 'àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ',
 repeat('a',17)||repeat('e',11)||repeat('i',5)||repeat('o',17)||repeat('u',11)||repeat('y',5)||'d')
$$;
create or replace function private.teacher_birth_year(v text) returns smallint
language plpgsql stable set search_path='' as $$
begin
 if nullif(trim(v),'') is null then return null;end if;
 if v !~ '^[0-9]{4}$' or v::int not between 1900 and extract(year from current_date) then
   raise exception 'Năm sinh không hợp lệ';
 end if;
 return v::smallint;
end $$;
create or replace function public.studio_teacher_names() returns jsonb
language plpgsql security definer stable set search_path='' as $$
begin
 if public.studio_is_admin() is not true then raise exception 'Admin required';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',full_name,'birth_year',birth_year) order by full_name,id)
   from private.studio_students),'[]');
end $$;
create or replace function public.studio_teacher_birth(p_student uuid,p_year integer) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if public.studio_is_admin() is not true then raise exception 'Admin required';end if;
 update private.studio_students set birth_year=private.teacher_birth_year(p_year::text) where id=p_student;
 if not found then raise exception 'Học sinh không tồn tại';end if;
 return true;
end $$;
create or replace function public.studio_import_roster(p_rows jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r jsonb; issued jsonb; result jsonb:='[]'; room uuid; title text;
begin
  if public.studio_is_admin() is not true then raise exception 'Admin required'; end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 500 then
    raise exception 'Cần từ 1 đến 500 học sinh';
  end if;
  for r in select value from jsonb_array_elements(p_rows) loop
    title:=nullif(trim(r->>'class'),'');
    issued:=public.studio_issue_student_pin(r->>'name',null);
    update private.studio_students set birth_year=private.teacher_birth_year(r->>'birth_year') where id=(issued->>'id')::uuid;
    if title is not null then
      insert into public.studio_v73_classes(name) values(title) on conflict(name) do nothing;
      select id into strict room from public.studio_v73_classes where name=title;
      insert into public.studio_v73_members(class_id,student_id) values(room,(issued->>'id')::uuid);
    end if;
    result:=result||jsonb_build_array(issued||jsonb_build_object('class',title,'birth_year',private.teacher_birth_year(r->>'birth_year')));
  end loop;
  return result;
end $$;
create or replace view private.teacher_attempts as
select coalesce(r.student_id,b.student_id) student_id,coalesce(r.attempt_id,b.attempt_id) attempt_id,
 coalesce(b.started_at,r.saved_at) started,r.saved_at submitted,
 (select avg(value::numeric)*100 from jsonb_each_text(case when jsonb_typeof(r.result->'scores')='object'
   and r.result->>'verification' in ('server_snapshot','server_current_version') then r.result->'scores' else '{}' end)
   where value ~ '^(0([.][0-9]+)?|1([.]0+)?)$') score
from private.studio_student_results r full join private.studio_v81_attempts b using(student_id,attempt_id)
union all
select t.student,t.id,t.started,t.submitted,
 (select avg((value->>'score')::numeric)*100 from jsonb_each(t.grades)
   where value->>'score' ~ '^(0([.][0-9]+)?|1([.]0+)?)$' and (t.questions->(key::int))->>'type'<>'essay')
from private.studio_v7_tasks t where t.started is not null
and not exists(select from private.studio_student_results r where r.student_id=t.student and r.attempt_id=t.id);
revoke all on private.teacher_attempts from public,anon,authenticated;
create or replace function public.studio_teacher_class(
 p_class text default '',p_search text default '',p_filter text default '',p_sort text default 'name',
 p_desc boolean default false,p_offset int default 0,p_limit int default 25
) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare since timestamptz:=now()-interval '7 days';report jsonb;
begin
 if public.studio_is_admin() is not true then raise exception 'Admin required';end if;
 with base as (
   select s.id,s.full_name as name,s.birth_year,
     coalesce(string_agg(c.name,', ' order by c.name),'') classes
   from private.studio_students s left join public.studio_v73_members m on s.id=m.student_id
   left join public.studio_v73_classes c on c.id=m.class_id
   where (p_class='' or (p_class='none' and m.student_id is null) or exists(
      select from public.studio_v73_members x where x.student_id=s.id and x.class_id::text=p_class))
   group by s.id
   having strpos(private.teacher_key(concat_ws(' ',s.full_name,s.birth_year,string_agg(c.name,' '),s.id)),private.teacher_key(p_search))>0
 ), attempts as (
   select student_id,count(*) started,count(submitted) submitted,
     round(avg(score),1) average,round(max(score),1) best,max(greatest(started,submitted)) last_at
   from private.teacher_attempts join base b on b.id=student_id group by student_id
 ), studying as (
   select student_id,sum(active_ms) filter(where ended_at>=since) as week_ms,max(ended_at) recent
   from private.studio_learning_sessions join base b on b.id=student_id group by student_id
 ), people as (
   select b.*,coalesce(a.started,0) started,coalesce(a.submitted,0) submitted,a.average,a.best,
     greatest(a.last_at,s.recent) last_at,coalesce(s.week_ms,0) week_ms
   from base b left join attempts a on a.student_id=b.id left join studying s on s.student_id=b.id
 ), chosen as (
   select *,coalesce(last_at>=since,false) active from people where p_filter='' or
    (p_filter='none' and submitted=0) or (p_filter='idle' and coalesce(last_at<since,true))
 ), evidence as (
   select a.student_id,a.question_id,a.skill_id,a.track,a.correct,a.active_ms,a.idle_capped,
     row_number() over(partition by a.student_id,a.track,a.skill_id order by a.answered_at desc,a.question_id) rn
   from private.studio_student_answers a join chosen c on c.id=a.student_id
 ), skills as (
   select student_id,track,skill_id,count(*) n,avg(correct::int) rate from evidence
   where skill_id is not null and rn<=40 group by student_id,track,skill_id
 ), heat as (
   select student_id,jsonb_agg(jsonb_build_object('skill',skill_id,'track',track,'n',n,'rate',rate) order by rate,skill_id) matrix,
     (array_agg(skill_id order by rate,skill_id) filter(where n>=8))[1] weakest
   from skills group by student_id
 ), ranked as (
   select c.*,h.matrix,h.weakest,row_number() over(order by
    case when p_sort='name' and not p_desc then private.teacher_key(c.name) end asc,
    case when p_sort='name' and p_desc then private.teacher_key(c.name) end desc,
    case when p_sort='weakest' and not p_desc then h.weakest end asc,
    case when p_sort='weakest' and p_desc then h.weakest end desc,
    (case p_sort when 'started' then c.started when 'submitted' then c.submitted
      when 'average' then c.average when 'best' then c.best when 'week_ms' then c.week_ms
      when 'last_at' then extract(epoch from c.last_at) when 'birth_year' then c.birth_year end)*
       (case when p_desc then -1 else 1 end) asc nulls last,c.name,c.birth_year,c.id) pos
   from chosen c left join heat h on h.student_id=c.id
 ), paged as (
   select * from ranked order by pos offset greatest(p_offset,0) limit least(greatest(p_limit,1),100)
 ), questions as (
   select question_id,count(*) filter(where not correct) errors,count(*) n,
     percentile_cont(.5) within group(order by active_ms) filter(where active_ms>0 and not idle_capped) typical
   from evidence group by question_id
 ), overall as (
   select percentile_cont(.5) within group(order by active_ms) as median_ms from evidence where active_ms>0 and not idle_capped
 ), class_skills as (
   select track,skill_id,sum(n) n,sum(n*rate)/sum(n) rate from skills group by track,skill_id having sum(n)>=8
 )
 select jsonb_build_object('total',(select count(*) from chosen),
   'rooms',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name) order by name) from public.studio_v73_classes),'[]'),
   'rows',coalesce((select jsonb_agg(to_jsonb(p) order by pos) from paged p),'[]'),
   'week_ms',(select sum(week_ms) from chosen),'idle',(select count(*) from chosen where not active),
   'median_ms',(select median_ms from overall),
   'weak',(select to_jsonb(k) from class_skills k where rate<.8 order by rate,n desc limit 1),
   'errors',coalesce((select jsonb_agg(to_jsonb(q)) from (select * from questions where errors>0 order by errors desc,n desc limit 10) q),'[]'),
   'slow',coalesce((select jsonb_agg(to_jsonb(q)) from (select * from questions,overall where typical>median_ms*1.5 and n>=8 order by typical desc limit 10) q),'[]')
 ) into report;
 return report;
end $$;
create or replace function public.studio_teacher_profile(p_student uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if public.studio_is_admin() is not true then raise exception 'Admin required';end if;
 return jsonb_build_object(
   'attempts',coalesce((select jsonb_agg(to_jsonb(x) order by x.submitted desc nulls last) from
      (select attempt_id,started,submitted,round(score,1) score from private.teacher_attempts where student_id=p_student
       order by submitted desc nulls last limit 50) x),'[]'),
   'answers',coalesce((select jsonb_agg(to_jsonb(x) order by x.answered_at desc) from
      (select question_id,skill_id,correct,track,answered_at,active_ms,review_ms,mode,idle_capped
       from private.studio_student_answers where student_id=p_student order by answered_at desc limit 4000) x),'[]'),
   'sections',coalesce((select jsonb_agg(to_jsonb(x) order by x.started_at desc) from
      (select attempt_id,section_id,started_at,active_ms,limit_sec,time_left_sec,unanswered_at_end
       from private.studio_learning_sections where student_id=p_student order by started_at desc limit 100) x),'[]')
 );
end $$;
revoke all on function private.teacher_key(text),private.teacher_birth_year(text) from public,anon,authenticated;
revoke all on function public.studio_teacher_names(),public.studio_teacher_birth(uuid,integer),
  public.studio_import_roster(jsonb),public.studio_teacher_class(text,text,text,text,boolean,integer,integer),
  public.studio_teacher_profile(uuid) from public,anon,authenticated;
grant execute on function public.studio_teacher_names(),public.studio_teacher_birth(uuid,integer),
  public.studio_import_roster(jsonb),public.studio_teacher_class(text,text,text,text,boolean,integer,integer),
  public.studio_teacher_profile(uuid) to authenticated;
  $migration$;
  NOTIFY pgrst, 'reload schema';
EXCEPTION WHEN OTHERS THEN
  RAISE EXCEPTION 'TMath [%] %',stage,SQLERRM USING ERRCODE=SQLSTATE;
END
$tmath$;
