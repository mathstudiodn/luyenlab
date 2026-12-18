begin;
create table if not exists private.studio_hsg_results(
 student uuid references private.studio_students(id) on delete cascade,
 attempt uuid not null, submitted timestamptz not null default now(),
 mode text not null, ids uuid[] not null, earned numeric not null, graded integer not null,
 primary key(student,attempt)
);
alter table private.studio_hsg_results enable row level security;
revoke all on private.studio_hsg_results from public,anon,authenticated;

create or replace function public.studio_hsg_practice(p_token text,p_action text,p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 s uuid:=private.studio_student_from_token(p_token);
 ids uuid[]; items jsonb; total numeric; n integer;
begin
 if s is null then raise exception 'Expired session' using errcode='28000';end if;
 if p_action='list' then
  return jsonb_build_object('rows',(select coalesce(jsonb_agg(jsonb_build_object(
   'id',id,'lesson_id',lesson_id,'type',content->>'type','level',level,'topics',topics,
   'exam',exam,'school',school,'province',province,'school_year',school_year,'position',position
  ) order by position,id),'[]') from public.studio_hsg_questions where status='published'),
  'history',(select coalesce(jsonb_agg(h order by submitted desc),'[]') from
   (select submitted,mode,earned,graded,cardinality(r.ids) as size from private.studio_hsg_results r
    where student=s order by submitted desc limit 10) h));
 end if;
 if p_action is null or p_action not in ('start','check','finish') or length(p_data::text)>500000 then raise exception 'Invalid request';end if;
 ids:=array(select value::uuid from jsonb_array_elements_text(p_data->'ids'));
 if cardinality(ids) not between 1 and 100 or (p_action='check' and cardinality(ids)<>1)
  or cardinality(ids)<>(select count(distinct x) from unnest(ids) x) then raise exception 'Invalid selection';end if;
 select jsonb_agg(case when p_action='start' then jsonb_build_object('id',q.id,
  'q',content->'q','type',content->'type','choices',content->'choices','statements',content->'statements',
  'image',content->'image','image_alt',content->'image_alt')
 else jsonb_build_object('answer',content->'answer','why',content->'why','credit',
  case when content->>'type'<>'essay' then private.studio_v81_score(content||'{"track":"hsg"}'::jsonb,p_data->'answers'->(ord::int-1)) end) end order by ord)
 into items from unnest(ids) with ordinality u(id,ord)
 join public.studio_hsg_questions q on q.id=u.id where q.status='published';
 if coalesce(jsonb_array_length(items),0)<>cardinality(ids) then raise exception 'Question unavailable';end if;
 if p_action='finish' then
  select coalesce(sum((v->>'credit')::numeric),0),count(v->>'credit') into total,n from jsonb_array_elements(items) v;
  insert into private.studio_hsg_results(student,attempt,mode,ids,earned,graded)
   values(s,(p_data->>'attempt')::uuid,case when p_data->>'mode'='quick' then 'quick' else 'timed' end,ids,total,n)
   on conflict do nothing;
 end if;
 return items;
end $$;
revoke all on function public.studio_hsg_practice(text,text,jsonb) from public;
grant execute on function public.studio_hsg_practice(text,text,jsonb) to anon,authenticated;
commit;
