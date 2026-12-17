-- Run after journal.sql. The no-argument RPC remains for older clients.
-- This overload returns aggregate observations only, never a student's answers.
begin;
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
  -- Evaluate peers on the rest of their attempt, excluding the question under review.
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
  -- Keep tied scores together, dropping overlaps instead of splitting ties arbitrarily.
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

-- Only return baselines for the caller's own current questions with enough samples.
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
commit;
