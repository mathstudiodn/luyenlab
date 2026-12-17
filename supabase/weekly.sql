-- Apply after v84.sql. Existing goals are retained. Student deletion cascades.
begin;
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

-- One small aggregate for the landing page. Only published, playable questions.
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
commit;
