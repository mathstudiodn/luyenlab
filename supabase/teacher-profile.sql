-- After v84.sql and journal.sql. studio_is_admin() is the existing single owner
-- of all studio_v73_classes. Never grant profile access to a student session.
begin;
alter table private.studio_students add column if not exists birth_year smallint;
create index if not exists studio_members_student on public.studio_v73_members(student_id);
create index if not exists studio_task_student on private.studio_v7_tasks(student,started);
create or replace function private.teacher_key(v text) returns text
language sql immutable set search_path='' as $$
 select translate(lower(normalize(trim(v),NFC)),
 'àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ',
 repeat('a',17)||repeat('e',11)||repeat('i',5)||repeat('o',17)||repeat('u',11)||repeat('y',5)||'d')
$$;
-- Institute-specific lower bound can be changed here. The current calendar
-- year is the inclusive upper bound. Null is valid, including for older rows.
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

-- One row per attempt. Report percentage of available auto-graded points;
-- unverified legacy records count as submissions but have no inferred grade.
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
commit;
