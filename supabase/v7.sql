begin;
alter table public.studio_questions drop constraint if exists studio_questions_type_check;
alter table public.studio_questions add constraint studio_questions_type_check check(type in ('mc','tf','short','essay') and (track='vn' or type!='essay'));
create table if not exists public.studio_v7_translations(question_id uuid primary key references public.studio_questions(id) on delete cascade, source_version integer not null, content jsonb not null);
alter table public.studio_v7_translations enable row level security;
grant select on public.studio_v7_translations to anon,authenticated;
grant insert,update,delete on public.studio_v7_translations to authenticated;
drop policy if exists v7_read on public.studio_v7_translations;
create policy v7_read on public.studio_v7_translations for select using (exists(select 1 from public.studio_questions q where q.id=question_id and q.version=source_version and q.status='published') or public.studio_is_admin());
drop policy if exists v7_write on public.studio_v7_translations;
create policy v7_write on public.studio_v7_translations for all to authenticated using(public.studio_is_admin()) with check(public.studio_is_admin());
create table if not exists private.studio_v7_tasks(id uuid primary key default gen_random_uuid(),student uuid not null references private.studio_students(id) on delete cascade,title text not null,questions jsonb not null,opens timestamptz not null,closes timestamptz not null,minutes integer not null,started timestamptz,submitted timestamptz,answers jsonb,grades jsonb not null default '{}');
alter table private.studio_v7_tasks enable row level security;
revoke all on private.studio_v7_tasks from public,anon,authenticated;
create or replace function public.studio_v7_assign(p_student uuid,p_title text,p_ids uuid[],p_language text,p_opens timestamptz,p_closes timestamptz,p_minutes integer) returns uuid language plpgsql security definer set search_path='' as $$
declare snapshot jsonb; result uuid; n integer;
begin
 if not public.studio_is_admin() then raise exception 'Admin required'; end if;
 if p_language not in ('vi','en') or p_minutes not between 1 and 300 or p_closes<=p_opens or p_closes<=now() or length(trim(p_title)) not between 1 and 120 or coalesce(cardinality(p_ids),0) not between 1 and 50 then raise exception 'Invalid assignment settings'; end if;
 select jsonb_agg(to_jsonb(q)||case when p_language='en' then jsonb_build_object('q',t.content->'q','why',t.content->'why','choices',t.content->'choices','statements',t.content->'statements','answer',t.content->'answer') else '{}'::jsonb end order by u.ord),count(*) into snapshot,n from unnest(p_ids) with ordinality u(id,ord) join public.studio_questions q on q.id=u.id left join public.studio_v7_translations t on t.question_id=q.id and t.source_version=q.version where q.status='published' and (p_language='vi' or (q.track='vn' and t.question_id is not null));
 if n<>cardinality(p_ids) or n<>(select count(distinct x) from unnest(p_ids) x) then raise exception 'Missing question or approved translation'; end if;
 insert into private.studio_v7_tasks(student,title,questions,opens,closes,minutes) values(p_student,p_title,snapshot,p_opens,p_closes,p_minutes) returning id into result;
 return result;
end $$;
create or replace function public.studio_v7_list(p_token text) returns jsonb language plpgsql security definer set search_path='' as $$
declare s uuid:=private.studio_student_from_token(p_token);
begin
 if s is null then raise exception 'Session expired'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',title,'opens',opens,'closes',closes,'minutes',minutes,'submitted',submitted,'grades',grades,'started',started)) from private.studio_v7_tasks where student=s),'[]');
end $$;
create or replace function public.studio_v7_start(p_token text,p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare s uuid:=private.studio_student_from_token(p_token); t private.studio_v7_tasks%rowtype;
begin
 update private.studio_v7_tasks set started=coalesce(started,now()) where id=p_id and student=s and submitted is null and now()>=opens and now()<closes and (started is null or now()<started+make_interval(mins=>minutes)) returning * into t;
 if t.id is null then raise exception 'Assignment unavailable or expired'; end if;
 return jsonb_build_object('title',t.title,'deadline',least(t.closes,t.started+make_interval(mins=>t.minutes)),'questions',(select jsonb_agg(q-'answer'-'why' order by ord) from jsonb_array_elements(t.questions) with ordinality x(q,ord)));
end $$;
create or replace function public.studio_v7_submit(p_token text,p_id uuid,p_answers jsonb) returns void language plpgsql security definer set search_path='' as $$
declare s uuid:=private.studio_student_from_token(p_token); t private.studio_v7_tasks%rowtype; g jsonb:='{}'; q jsonb; a jsonb; i integer:=0;
begin
 if jsonb_typeof(p_answers)<>'object' or pg_column_size(p_answers)>250000 then raise exception 'Invalid answers'; end if;
 select * into t from private.studio_v7_tasks where id=p_id and student=s for update;
 if t.id is null or t.started is null or t.submitted is not null or now()>least(t.closes,t.started+make_interval(mins=>t.minutes))+interval '5 seconds' then raise exception 'Assignment unavailable or expired'; end if;
 for q in select value from jsonb_array_elements(t.questions) loop
 a:=p_answers->i::text;
 if q->>'type'<>'essay' then g:=g||jsonb_build_object(i::text,jsonb_build_object('score',case when q->>'type'='tf' and jsonb_typeof(a)='array' then (array[0,.1,.25,.5,1])[(select count(*)::integer+1 from generate_series(0,3) j where a->j=q->'answer'->j)] when a=q->'answer' then 1 else 0 end,'comment','')); end if;
 i:=i+1;
 end loop;
 update private.studio_v7_tasks set answers=p_answers,grades=g,submitted=now() where id=p_id;
end $$;
create or replace function public.studio_v7_grade_list() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not public.studio_is_admin() then raise exception 'Admin required'; end if;
 return coalesce((select jsonb_agg(to_jsonb(t)||jsonb_build_object('name',s.full_name)) from private.studio_v7_tasks t join private.studio_students s on s.id=t.student where t.submitted is not null),'[]');
end $$;
create or replace function public.studio_v7_grade(p_id uuid,p_index integer,p_score numeric,p_comment text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.studio_is_admin() then raise exception 'Admin required'; end if;
 if p_score not between 0 and 1 or p_index<0 or length(p_comment)>4000 then raise exception 'Invalid grade'; end if;
 update private.studio_v7_tasks set grades=grades||jsonb_build_object(p_index::text,jsonb_build_object('score',p_score,'comment',p_comment)) where id=p_id and submitted is not null and questions->p_index->>'type'='essay';
 if not found then raise exception 'Essay not found'; end if;
end $$;
revoke all on function public.studio_v7_assign(uuid,text,uuid[],text,timestamptz,timestamptz,integer),public.studio_v7_list(text),public.studio_v7_start(text,uuid),public.studio_v7_submit(text,uuid,jsonb),public.studio_v7_grade_list(),public.studio_v7_grade(uuid,integer,numeric,text) from public,anon,authenticated;
grant execute on function public.studio_v7_assign(uuid,text,uuid[],text,timestamptz,timestamptz,integer),public.studio_v7_grade_list(),public.studio_v7_grade(uuid,integer,numeric,text) to authenticated;
grant execute on function public.studio_v7_list(text),public.studio_v7_start(text,uuid),public.studio_v7_submit(text,uuid,jsonb) to anon,authenticated;
commit;
