-- Run after exam-library and soft deletion migrations. Read-only teacher view.
begin;
create or replace function public.studio_class_gradebook(p_class uuid default null, p_batch uuid default null, p_task uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if public.studio_is_admin() is not true then
  raise exception 'Admin required' using errcode='42501';
 end if;
 if p_class is null then
  return (select coalesce(jsonb_agg(distinct m.class_id),'[]')
   from public.studio_v73_members m join private.studio_v7_tasks t on t.student=m.student_id
   where t.previous_id is null and t.deleted_at is null and coalesce(t.batch_id,t.id)=p_batch);
 end if;
 if p_task is not null then
  return (select jsonb_build_object('id',t.id,'questions',t.questions,'answers',t.answers,'grades',t.grades,'tfRule',t.tf_rule)
   from private.studio_v7_tasks t join private.studio_v7_tasks root on root.id=coalesce(t.previous_id,t.id)
   where t.id=p_task and t.submitted is not null and t.deleted_at is null and root.deleted_at is null
   and exists(select from public.studio_v73_members m where m.class_id=p_class and m.student_id=t.student));
 end if;
 with members as (
  select s.id,s.full_name as name,s.birth_year from public.studio_v73_members m
  join private.studio_students s on s.id=m.student_id where m.class_id=p_class
 ), tasks as (
  select t.student,t.id,coalesce(root.batch_id,root.id) as batch,root.title,root.opens,root.closes,
   coalesce(root.issued_at,root.opens) issued,t.section_no,t.started,t.submitted,
   case when root.kind='sat_timed' then 'sat'
    when root.questions->0->>'vietmath'='true' or (root.questions->0->>'track'='vn' and (root.questions->0->>'language'='en' or exists (
      select from public.studio_v7_translations v where v.question_id=(root.questions->0->>'id')::uuid
      and v.content->>'q'=root.questions->0->>'q'))) then 'vietmath'
    else coalesce(root.questions->0->>'track','vn') end track,
   g.total,g.scored,g.points
  from private.studio_v7_tasks t join members m on m.id=t.student
  join private.studio_v7_tasks root on root.id=coalesce(t.previous_id,t.id)
  cross join lateral (
   select count(*) total,count(mark) scored,sum(mark::numeric) points
   from jsonb_array_elements(t.questions) with ordinality q(item,ord)
   cross join lateral (select t.grades->((ord-1)::text)->>'score' as mark) score
   where not coalesce((item->>'experimental')::boolean,false)
  ) g
  where t.deleted_at is null and root.deleted_at is null
 )
 select jsonb_build_object('students',coalesce((select jsonb_agg(m order by name,id) from members m),'[]'),
  'tasks',coalesce((select jsonb_agg(t order by issued desc,section_no) from tasks t),'[]')) into result;
 return result;
end $$;
revoke all on function public.studio_class_gradebook(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.studio_class_gradebook(uuid,uuid,uuid) to authenticated;
commit;
