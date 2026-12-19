begin;
-- Keep original HSG tables intact for rollback. Never overwrite shared edits on replay.
lock table public.studio_hsg_questions in share mode;
alter table public.studio_questions
 drop constraint if exists studio_questions_track_check,
 drop constraint if exists studio_questions_check,
 drop constraint if exists studio_questions_type_check,
 add constraint studio_questions_track_check check(track in ('vn','sat','hsg')),
 add constraint studio_questions_check check((track in ('vn','hsg') and grade is not null and grade in(10,11,12)) or (track='sat' and grade is null)),
 add constraint studio_questions_type_check check(type in('mc','tf','short','essay') and (track<>'sat' or type in ('mc','short')));
alter table private.studio_v6_exams drop constraint if exists studio_v6_exams_track_check,
 add constraint studio_v6_exams_track_check check(track in('vn','sat','hsg'));
alter table private.studio_v6_assignments drop constraint if exists studio_v6_assignments_track_check,
 add constraint studio_v6_assignments_track_check check(track in('vn','sat','hsg'));
alter table private.studio_weekly_goals drop constraint if exists studio_weekly_goals_track_check,
 add constraint studio_weekly_goals_track_check check(track in('vn','sat','vietmath','hsg'));

do $$
declare tree_hsg jsonb; fn regprocedure; src text;
begin
 if not exists(select from public.studio_catalog where id=1) then raise exception 'Missing catalog';end if;
 select jsonb_agg(jsonb_build_object('grade',g,'name','Lớp '||g,'chapters',
  coalesce((select jsonb_agg(jsonb_build_object('name',c.name,'lessons',
    coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'name',l.name,'source_id',l.source_id) order by l.position,l.id)
      from public.studio_hsg_lessons l where l.chapter_id=c.id),'[]'::jsonb)) order by c.position,c.id)
    from public.studio_hsg_chapters c where c.grade=g),'[]'::jsonb)
  ||jsonb_build_array(jsonb_build_object('name','Chuyên đề học sinh giỏi','lessons',
   (select jsonb_agg(jsonb_build_object('name',t,'id',md5('tmath-hsg-'||g||'-'||i)::uuid) order by i)
    from unnest(array['Đại số','Bất đẳng thức','Số học','Tổ hợp','Hình học phẳng','Hình học không gian','Giải tích','Phương trình hàm','Xác suất']) with ordinality u(t,i))))) order by g)
 into tree_hsg from generate_series(10,12) g;
 update public.studio_catalog set tree=jsonb_set(tree,'{hsg}',tree_hsg),revision=revision+1 where id=1 and not tree?'hsg';
 if exists(select from public.studio_hsg_questions h join public.studio_questions q using(id) where q.track<>'hsg') then raise exception 'Conflicting question ID';end if;
 -- Extend only the known allowlists, preserving current scoring and journal logic.
 foreach fn in array array['public.studio_v81_save_result(text,uuid,jsonb)'::regprocedure,
 'public.studio_record_lesson(text,uuid,integer,text,text,uuid)'::regprocedure] loop
  src:=pg_get_functiondef(fn);
  src:=replace(replace(src,$old$not in ('vn','sat')$old$,$new$not in ('vn','sat','hsg')$new$),
   $old$not in ('vn','sat','vietmath')$old$,$new$not in ('vn','sat','vietmath','hsg')$new$);
  if position('''hsg''' in src)=0 then raise exception 'Unexpected function version %',fn;end if;
  execute src;
 end loop;
 src:=pg_get_functiondef('private.journal_import(uuid,uuid,jsonb,timestamptz)'::regprocedure);
 if position('''hsg''' in src)=0 then
  src:=replace(src,'route:=case when coalesce', $route$route:=case when coalesce(q->>'track',r->>'track')='hsg' then 'hsg' when coalesce$route$);
  if position('''hsg''' in src)=0 then raise exception 'Unexpected journal function';end if;
  execute src;
 end if;
end $$;
insert into public.studio_questions(id,track,grade,topic,catalog_id,difficulty,type,q,answer,choices,statements,why,image,created_at,status,source)
select h.id,'hsg',c.grade,c.name,l.id,case when h.level<=2 then 'Easy' when h.level=3 then 'Medium' else 'Hard' end,
 h.content->>'type',h.content->>'q',h.content->'answer',h.content->'choices',h.content->'statements',coalesce(h.content->>'why',''),
 coalesce(h.content->>'image',''),h.created_at,h.status,coalesce(nullif(h.content->>'source',''),h.exam)
from public.studio_hsg_questions h join public.studio_hsg_lessons l on l.id=h.lesson_id join public.studio_hsg_chapters c on c.id=l.chapter_id
on conflict(id) do nothing;
create or replace function public.studio_course_counts()
returns table(route text,lessons bigint,questions bigint)
language sql stable security invoker set search_path='' as $$
  with syllabus as (
    select l->>'id' id,'vn' track,c->>'name' topic,g->>'grade' grade
    from public.studio_catalog, jsonb_array_elements(tree->'grades') g,
      jsonb_array_elements(g->'chapters') c,jsonb_array_elements(c->'lessons') l
    union all
    select l->>'id','hsg',c->>'name',g->>'grade' from public.studio_catalog,jsonb_array_elements(tree->'hsg') g,jsonb_array_elements(g->'chapters') c,jsonb_array_elements(c->'lessons') l union all
    select s->>'id','sat',d->>'name',null
    from public.studio_catalog,jsonb_array_elements(tree->'domains') d,
      jsonb_array_elements(d->'skills') s
  ), eligible as (
    select q.* from public.studio_questions q
    where q.status='published' and (q.type<>'essay' or q.track='hsg')
      and (q.track in ('vn','hsg') and q.grade in (10,11,12) or q.track='sat' and q.type in ('mc','short'))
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
