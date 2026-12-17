begin;
-- A column named q shadows the table alias q. Serialize the whole row explicitly.
do $fix$
declare fn regprocedure; src text;
begin
 foreach fn in array array[
 'public.studio_v7_assign(uuid,text,uuid[],text,timestamptz,timestamptz,integer)'::regprocedure,
 'public.studio_timed_assign(uuid[],uuid[],text,uuid[],text,timestamptz,timestamptz,integer,text,boolean,uuid,jsonb)'::regprocedure] loop
  src:=replace(pg_get_functiondef(fn),'to_jsonb(q)','(to_jsonb(q.*)-''source''-''review_flags'')');
  if position('to_jsonb(q.*)' in src)=0 then raise exception 'Unexpected question format in %',fn; end if;
  execute src;
 end loop;
 src:=pg_get_functiondef('public.studio_v7_list(text)'::regprocedure);
 if position('issued_at' in src)=0 then
  src:=replace(src,'''opens'',opens','''issued_at'',issued_at,''opens'',opens');
  if position('issued_at' in src)=0 then raise exception 'Unexpected task list'; end if;
  execute src;
 end if;
end $fix$;

alter table private.studio_v7_tasks add column if not exists original_questions jsonb;
-- Only untouched practice assignments with a unique exact stem match can be restored.
with restored as (
 select t.id,jsonb_agg((to_jsonb(s.*)-'source'-'review_flags') order by ord) as items
 from private.studio_v7_tasks t cross join lateral jsonb_array_elements(t.questions) with ordinality a(item,ord)
 join public.studio_questions s on s.q=item->>0 and s.status='published'
 where t.kind='practice' and t.original_questions is null and item->1='{}'::jsonb
 group by t.id having count(*)=jsonb_array_length(t.questions) and count(distinct ord)=count(*)
)
update private.studio_v7_tasks t set original_questions=t.questions,questions=r.items from restored r
 where t.id=r.id and t.started is null and t.submitted is null and t.draft_saved is null and t.original_questions is null;

create or replace function public.studio_delete_paper(p_kind text,p_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if public.studio_is_admin() is not true then raise exception 'Chỉ giáo viên được xóa đề';end if;
 if p_kind='draft' then
  delete from private.studio_v6_exams where id=p_id;
 elsif p_kind='batch' then
  perform pg_advisory_xact_lock(hashtextextended(p_id::text,0));
  perform 1 from private.studio_v7_tasks where coalesce(batch_id,id)=p_id and previous_id is null order by id for update;
  if exists(select from private.studio_v7_tasks where (coalesce(batch_id,id)=p_id or previous_id in
    (select id from private.studio_v7_tasks where coalesce(batch_id,id)=p_id))
    and (started is not null or submitted is not null or draft_saved is not null or answers is not null)) then
    raise exception 'Không thể xóa đề đã có học sinh bắt đầu làm bài';
  end if;
  delete from private.studio_v7_tasks where coalesce(batch_id,id)=p_id and previous_id is null;
 else raise exception 'Loại đề không hợp lệ';end if;
 if not found then raise exception 'Không tìm thấy đề';end if;
 return true;
end $$;
revoke all on function public.studio_delete_paper(text,uuid) from public,anon,authenticated;
grant execute on function public.studio_delete_paper(text,uuid) to authenticated;
commit;
