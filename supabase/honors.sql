-- Run after teacher-profile, classroom and class-outcomes. Read-only RPCs.
begin;
-- A class assignment is one active batch covering every current member.
-- Count root tasks only so a second SAT module never increases coverage.
create or replace function private.class_papers(room uuid)
returns jsonb language sql stable set search_path='' as $$
 with members as (
  select distinct student_id from public.studio_v73_members where class_id=room
 ), batches as (
  select t.batch_id id,min(t.title) title,max(t.opens) opens
  from private.studio_v7_tasks t join members m on m.student_id=t.student
  where t.previous_id is null and t.batch_id is not null and t.deleted_at is null and t.opens<=now()
  group by t.batch_id
  having count(distinct t.student)=(select count(*) from members)
 )
 select coalesce(jsonb_agg(batches order by opens desc,id),'[]'::jsonb) from batches
$$;
revoke all on function private.class_papers(uuid) from public,anon,authenticated;

create or replace function private.class_honors(room uuid,period_key text,batch uuid,viewer uuid)
returns jsonb language sql stable set search_path='' as $$
 with members as (
  select s.id,s.full_name from public.studio_v73_members m join private.studio_students s on s.id=m.student_id where m.class_id=room
 ), attempts as (
  select t.student,root.id,max(t.submitted) finished,
   (select avg((v->>'score')::numeric)*100 from jsonb_array_elements(jsonb_agg(t.grades)) g cross join lateral jsonb_each(g) e(k,v)) pct,
   (select avg(((v->>'score')::numeric=1)::int)*100 from jsonb_array_elements(jsonb_agg(t.grades)) g cross join lateral jsonb_each(g) e(k,v) where v->>'score' is not null) accuracy
  from private.studio_v7_tasks t join private.studio_v7_tasks root on root.id=coalesce(t.previous_id,t.id)
  join members m on m.id=t.student
  where t.deleted_at is null and root.deleted_at is null and (period_key<>'paper' or coalesce(root.batch_id,root.id)=batch)
  group by t.student,root.id having bool_and(t.submitted is not null)
  and (period_key<>'paper' or bool_and(not exists (
   select from jsonb_array_elements(t.questions) with ordinality q(item,ord)
   where not coalesce((item->>'experimental')::boolean,false)
    and t.grades->((ord-1)::text)->>'score' is null
  )))
 ), eligible as (
  select student,count(*) total,avg(pct) score,avg(accuracy) accuracy,max(finished) last_time,
   (array_agg(pct order by finished desc,id desc))[1]-(array_agg(pct order by finished,id))[1] progress
  from attempts where pct is not null and finished>=case when period_key in ('week','month') then date_trunc(period_key,now(),'Asia/Ho_Chi_Minh') else '-infinity'::timestamptz end
  group by student having count(*)>=case when period_key='paper' then 1 else 2 end
 ), ranked as (
  select a.student,k,round(v,1) score,row_number() over w pos,round((lag(v) over w)-v,1) gap
  from eligible a cross join lateral (values ('score',a.score),('effort',a.total::numeric),('accuracy',a.accuracy),('progress',a.progress)) b(k,v)
  where (select count(*) from members)>=5 and (select count(*) from eligible)>=3 and (period_key<>'paper' or k='score')
  window w as (partition by k order by v desc,last_time,student)
 ), boards as (
  select k,jsonb_build_object('rows',coalesce(jsonb_agg(jsonb_build_object('name',case when viewer is null then m.full_name else split_part(trim(m.full_name),' ',-1) end,
    'score',score,'mine',student=viewer) order by pos) filter(where pos<=10 and (k<>'progress' or score>0)),'[]'),
   'gap',max(gap) filter(where student=viewer),'position',max(pos) filter(where student=viewer and (k<>'progress' or score>0))) data
  from ranked join members m on m.id=student group by k
 )
 select coalesce(jsonb_object_agg(k,data),'{}') from boards
$$;
revoke all on function private.class_honors(uuid,text,uuid,uuid) from public,anon,authenticated;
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
 or p_period is null or p_period not in ('week','month','paper') then raise exception 'Invalid scope';end if;
 papers:=private.class_papers(p_class);
 if p_period='paper' and p_batch is null then p_batch:=(papers->0->>'id')::uuid;end if;
 if p_period='paper' and p_batch is not null and not coalesce(papers @> jsonb_build_array(jsonb_build_object('id',p_batch)),false) then raise exception 'Invalid paper';end if;
 winners:=private.class_honors(p_class,p_period,p_batch,s);
 return jsonb_build_object('rooms',rooms,'papers',papers,'batch',p_batch,'top',coalesce(winners#>'{score,rows}','[]'),'boards',winners);
end $$;
revoke all on function public.studio_podium(text,uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.studio_podium(text,uuid,text,uuid) to anon,authenticated;
create or replace function public.studio_class_period(p_class uuid,p_period text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare cutoff timestamptz;
begin
 if p_period is null or p_period not in ('week','month','all') then raise exception 'Invalid period';end if;
 cutoff:=case when p_period='all' then '-infinity'::timestamptz else date_trunc(p_period,now(),'Asia/Ho_Chi_Minh') end;
 if public.studio_is_admin() is not true then raise exception 'Admin required' using errcode='42501';end if;
 return (
 with members as (
  select s.id,s.full_name,s.birth_year from public.studio_v73_members m join private.studio_students s on s.id=m.student_id
  where m.class_id=p_class
 ), tasks as (
  select t.student,coalesce(t.previous_id,t.id) paper,bool_and(t.submitted is not null) done,
   max(t.submitted) finished,min(root.opens) opened,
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
  select student,true assigned,done,case when done then score end score,case when done then finished end activity from tasks where (done and finished>=cutoff) or (not done and opened>=cutoff)
  union all select student,false,true,score,saved_at from results where assignment is null and saved_at>=cutoff
  union all select a.student_id,true,x.saved_at is not null,x.score,x.saved_at from private.studio_v6_assignments a
   join members m on m.id=a.student_id left join lateral
   (select * from results r where r.student=a.student_id and r.assignment=a.id::text order by saved_at desc limit 1)x on true where coalesce(x.saved_at,a.created_at)>=cutoff
 ), stats as (
  select m.id,m.full_name name,m.birth_year,max(activity) latest,count(*) filter(where not assigned) practice,
   count(*) filter(where assigned) total,count(*) filter(where assigned and done) completed,
   round(max(score),1) best,round(avg(score),1) average
  from members m left join papers p on p.student=m.id group by m.id,m.full_name,m.birth_year
 )
 select jsonb_build_object('students',coalesce((select jsonb_agg(stats order by name,id) from stats),'[]'),
 'boards',private.class_honors(p_class,p_period,null,null)));
end $$;
revoke all on function public.studio_class_period(uuid,text) from public,anon,authenticated;
grant execute on function public.studio_class_period(uuid,text) to authenticated;
create or replace function public.studio_class_papers(p_class uuid,p_batch uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare papers jsonb; chosen uuid;
begin
 if public.studio_is_admin() is not true then raise exception 'Admin required' using errcode='42501';end if;
 papers:=private.class_papers(p_class);
 chosen:=coalesce(p_batch,(papers->0->>'id')::uuid);
 if chosen is not null and not (papers @> jsonb_build_array(jsonb_build_object('id',chosen))) then
  raise exception 'Invalid paper';
 end if;
 return jsonb_build_object('papers',papers,'batch',chosen,'boards',
  case when chosen is null then '{}'::jsonb else private.class_honors(p_class,'paper',chosen,null) end);
end $$;
revoke all on function public.studio_class_papers(uuid,uuid) from public,anon,authenticated;
grant execute on function public.studio_class_papers(uuid,uuid) to authenticated;
commit;
