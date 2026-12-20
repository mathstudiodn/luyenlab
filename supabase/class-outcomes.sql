-- Requires classroom.sql. Only return routing metadata, never pending questions.
begin;
create or replace function public.studio_assignment_index(p_token text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare s uuid:=private.studio_student_from_token(p_token);
begin
 if s is null then raise exception 'Session expired' using errcode='28000'; end if;
 return (select coalesce(jsonb_object_agg(id,jsonb_build_object('root',root,'track',
 case when q->>'vietmath'='true' or (q->>'track'='vn' and q->>'language'='en') then 'vietmath' else q->>'track' end,
 'count',n,'parts',parts)),'{}') from (
 select t.id,coalesce(t.previous_id,t.id) root,t.questions->0 q,
 sum(jsonb_array_length(t.questions)) over(partition by coalesce(t.previous_id,t.id)) n,
 count(*) over(partition by coalesce(t.previous_id,t.id)) parts
 from private.studio_v7_tasks t where t.student=s and t.deleted_at is null
 union all select a.id,a.id,a.questions->0,jsonb_array_length(a.questions),1
 from private.studio_v6_assignments a where a.student_id=s) items);
end $$;
revoke all on function public.studio_assignment_index(text) from public,anon,authenticated;
grant execute on function public.studio_assignment_index(text) to anon,authenticated;

create or replace function public.studio_class_outcomes(p_class uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if public.studio_is_admin() is not true then raise exception 'Admin required' using errcode='42501';end if;
 return (
 with members as (
  select s.id,s.full_name from public.studio_v73_members m join private.studio_students s on s.id=m.student_id
  where m.class_id=p_class
 ), tasks as (
  select t.student,coalesce(t.previous_id,t.id) paper,bool_and(t.submitted is not null) done,
   max(t.submitted) finished,
   (select avg((v->>'score')::numeric)*100 from jsonb_array_elements(jsonb_agg(t.grades)) g
      cross join lateral jsonb_each(g) e(k,v)) score
  from private.studio_v7_tasks t join members m on m.id=t.student
  join private.studio_v7_tasks root on root.id=coalesce(t.previous_id,t.id)
  where t.deleted_at is null and root.deleted_at is null
  group by t.student,coalesce(t.previous_id,t.id)
 ), results as (
  select r.student_id student,r.result->>'assignmentId' assignment,r.saved_at,
   (select avg(value::numeric)*100 from jsonb_each_text(case when r.result->>'verification' in ('server_snapshot','server_current_version')
     and jsonb_typeof(r.result->'scores')='object' then r.result->'scores' else '{}' end)
     where value ~ '^(0([.][0-9]+)?|1([.]0+)?)$'
       and not coalesce((r.result->'experimentalIds') ? (r.result->'questions'->(key::int)->>'id'),false)) score
  from private.studio_student_results r join members m on m.id=r.student_id
  where not exists(select from private.studio_v7_tasks t where t.student=r.student_id and t.id=r.attempt_id)
 ), papers as (
  select student,true assigned,done,case when done then score end score from tasks
  union all select student,false,true,score from results where assignment is null
  union all select a.student_id,true,x.saved_at is not null,x.score from private.studio_v6_assignments a
   join members m on m.id=a.student_id left join lateral
   (select * from results r where r.student=a.student_id and r.assignment=a.id::text order by saved_at desc limit 1)x on true
 ), stats as (
  select m.id,m.full_name name,count(*) filter(where not assigned) practice,
   count(*) filter(where assigned) total,count(*) filter(where assigned and done) completed,
   round(max(score),1) best,round(avg(score),1) average
  from members m left join papers p on p.student=m.id group by m.id,m.full_name
 ), ranks as (
  select period,t.student,m.full_name name,round(avg(t.score),1) score,
   row_number() over(partition by period order by avg(t.score) desc,max(t.finished),t.student) pos
  from tasks t join members m on m.id=t.student cross join (values('week'),('month')) periods(period)
  where t.done and t.score is not null and t.finished>=date_trunc(period,now(),'Asia/Ho_Chi_Minh')
  group by period,t.student,m.full_name
 )
 select jsonb_build_object('students',coalesce((select jsonb_agg(stats order by name,id) from stats),'[]'),
  'week',coalesce((select jsonb_agg(ranks order by pos) from ranks where period='week' and pos<=3),'[]'),
  'month',coalesce((select jsonb_agg(ranks order by pos) from ranks where period='month' and pos<=3),'[]')));
end $$;
revoke all on function public.studio_class_outcomes(uuid) from public,anon,authenticated;
grant execute on function public.studio_class_outcomes(uuid) to authenticated;
commit;
