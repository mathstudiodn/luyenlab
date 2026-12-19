-- After assignment-controls, journal and teacher-profile. No sample rows.
begin;
create or replace function public.studio_v73_progress() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if public.studio_is_admin() is not true then raise exception 'Admin required'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'student',s.full_name,'student_id',s.id,'title',t.title||case when t.kind='sat_timed' then ' · Module '||t.section_no else '' end,
 'elapsed',extract(epoch from least(t.submitted,t.closes,t.started+make_interval(mins=>t.minutes))-t.started),
 'credit',(select sum((value->>'score')::numeric) from jsonb_each(t.grades)),
 'scored',(select count(*) from jsonb_each(t.grades)),'opens',t.opens,'closes',t.closes,'started',t.started,'submitted',t.submitted,'deadline',case when t.started is null then t.closes else least(t.closes,t.started+make_interval(mins=>t.minutes)) end,'saved',t.draft_saved,'count',jsonb_array_length(t.questions),'answered',(select count(*) from jsonb_each(coalesce(t.answers,t.draft)) x(k,v) where case jsonb_typeof(v) when 'array' then exists(select 1 from jsonb_array_elements(v) a where jsonb_typeof(a)='boolean') when 'object' then coalesce(v->>'text','')<>'' or coalesce(v->>'drive','')<>'' when 'string' then trim(v#>>'{}')<>'' else false end)) order by t.opens desc) from private.studio_v7_tasks t join private.studio_students s on s.id=t.student where t.deleted_at is null),'[]');
end $$;
revoke all on function public.studio_v73_progress() from public,anon;
grant execute on function public.studio_v73_progress() to authenticated;

create or replace view private.class_history as
select r.student_id,r.attempt_id,r.saved_at,r.result from private.studio_student_results r
union all
select t.student,t.id,t.submitted,jsonb_build_object(
 'assignmentId',t.id,'title',t.title||case when t.kind='sat_timed' then ' · Phần '||t.section_no else '' end,
 'mode','assignment','questions',t.questions,'answers',t.answers,'track',t.questions->0->>'track',
 'verification','server_snapshot','scores',(select jsonb_object_agg(key,value->'score') from jsonb_each(t.grades)))
from private.studio_v7_tasks t where t.submitted is not null and not exists
 (select from private.studio_student_results r where r.student_id=t.student and r.attempt_id=t.id);
revoke all on private.class_history from public,anon,authenticated;

create or replace function public.studio_admin_student_history(p_student uuid,p_offset integer default 0)
returns table(attempt_id uuid,saved_at timestamptz,result jsonb)
language plpgsql stable security definer set search_path='' as $$
begin
 if public.studio_is_admin() is not true then raise exception 'Admin required' using errcode='42501'; end if;
 return query select r.attempt_id,r.saved_at,r.result from private.class_history r
 where r.student_id=p_student order by r.saved_at desc,r.attempt_id limit 10 offset greatest(0,p_offset);
end $$;
create or replace function public.studio_student_history(p_token text,p_offset integer default 0)
returns table(attempt_id uuid,saved_at timestamptz,result jsonb)
language plpgsql security definer set search_path='' as $$
declare s uuid:=private.studio_student_from_token(p_token);
begin
 if s is null then raise exception 'Session expired' using errcode='28000';end if;
 return query select r.attempt_id,r.saved_at,r.result from private.class_history r
 where r.student_id=s order by r.saved_at desc,r.attempt_id limit 10 offset greatest(0,p_offset);
end $$;
revoke all on function public.studio_admin_student_history(uuid,integer),public.studio_student_history(text,integer) from public,anon,authenticated;
grant execute on function public.studio_admin_student_history(uuid,integer) to authenticated;
grant execute on function public.studio_student_history(text,integer) to anon,authenticated;

create or replace function public.studio_podium(p_token text,p_class uuid default null,p_period text default 'week',p_batch uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare s uuid:=private.studio_student_from_token(p_token); rooms jsonb; papers jsonb; winners jsonb;
begin
 if s is null then raise exception 'Session expired' using errcode='28000';end if;
 select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name) order by c.name) into rooms
 from public.studio_v73_classes c join public.studio_v73_members m on c.id=m.class_id where m.student_id=s;
 if rooms is null then return '{}';end if;
 p_class:=coalesce(p_class,(rooms->0->>'id')::uuid);
 if not exists(select from public.studio_v73_members where class_id=p_class and student_id=s)
 or p_period not in ('week','month','paper') then raise exception 'Invalid scope';end if;
 select jsonb_agg(jsonb_build_object('id',coalesce(batch_id,id),'title',title) order by opens desc) into papers
 from private.studio_v7_tasks where student=s and previous_id is null and deleted_at is null and opens<=now();
 if p_period='paper' and not coalesce(papers @> jsonb_build_array(jsonb_build_object('id',p_batch)),false) then raise exception 'Invalid paper';end if;
 with attempts as (
 select t.student,coalesce(root.batch_id,root.id) paper,max(t.submitted) finished,
 (select avg((v->>'score')::numeric)*100 from jsonb_array_elements(jsonb_agg(t.grades)) g cross join lateral jsonb_each(g) e(k,v)) score
 from private.studio_v7_tasks t join private.studio_v7_tasks root on root.id=coalesce(t.previous_id,t.id)
 join public.studio_v73_members m on m.student_id=t.student and m.class_id=p_class
 where t.deleted_at is null and root.deleted_at is null and (p_period<>'paper' or coalesce(root.batch_id,root.id)=p_batch)
 group by t.student,coalesce(root.batch_id,root.id) having bool_and(t.submitted is not null)
 ), top_three as (
 select a.student,avg(a.score) pct,max(a.finished) last_time from attempts a
 where a.score is not null and (p_period='paper' or a.finished>=date_trunc(nullif(p_period,'paper'),now(),'Asia/Ho_Chi_Minh'))
 group by a.student order by pct desc,last_time,a.student limit 3)
 select jsonb_agg(jsonb_build_object('name',split_part(trim(st.full_name),' ',-1),'score',round(w.pct,1)) order by w.pct desc,w.last_time,w.student)
 into winners from top_three w join private.studio_students st on st.id=w.student;
 return jsonb_build_object('rooms',rooms,'papers',papers,'top',winners);
end $$;
revoke all on function public.studio_podium(text,uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.studio_podium(text,uuid,text,uuid) to anon,authenticated;
-- Update the existing draft in place. Issued batches keep their own snapshots.
create or replace function public.studio_change_draft(p_id uuid,p_data jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare ids uuid[]; snapshot jsonb; route text;
begin
 if public.studio_is_admin() is not true then raise exception 'Admin required';end if;
 select track into strict route from private.studio_v6_exams where id=p_id for update;
 ids:=array(select jsonb_array_elements_text(p_data->'ids')::uuid);
 if cardinality(ids) not between 1 and 50 or cardinality(ids)<>(select count(distinct x) from unnest(ids)x) then raise exception 'Invalid question list';end if;
 select jsonb_agg(to_jsonb(q.*)-'review_flags'-'source' order by ord) into snapshot
 from unnest(ids) with ordinality u(id,ord) join public.studio_questions q on q.id=u.id
 where q.status='published' and q.track=route;
 if jsonb_array_length(snapshot) is distinct from cardinality(ids) or pg_column_size(snapshot)>12000000 then raise exception 'Invalid snapshot';end if;
 perform public.studio_exam_library('save',p_id,p_data);
 update private.studio_v6_exams set questions=snapshot where id=p_id;
 return p_id;
end $$;
revoke all on function public.studio_change_draft(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.studio_change_draft(uuid,jsonb) to authenticated;
commit;
