begin;
alter table private.studio_v7_tasks add column if not exists deleted_at timestamptz;

-- A batch is set after the first INSERT. Validate the final identities at commit.
create or replace function private.check_assignment_title() returns trigger
language plpgsql security definer set search_path='' as $$
declare batch uuid; normalized text;
begin
 if new.previous_id is not null then return null;end if;
 select coalesce(batch_id,id),lower(btrim(regexp_replace(title,'[[:space:]]+',' ','g')))
 into batch,normalized from private.studio_v7_tasks where id=new.id and deleted_at is null;
 if not found then return null;end if;
 if tg_op='UPDATE' and normalized=lower(btrim(regexp_replace(old.title,'[[:space:]]+',' ','g'))) then return null;end if;
 if normalized='' then raise exception 'Hãy nhập tên đề';end if;
 perform pg_advisory_xact_lock(hashtextextended(normalized,1));
 if exists(select from private.studio_v7_tasks t where t.previous_id is null and t.deleted_at is null
   and coalesce(t.batch_id,t.id)<>batch and lower(btrim(regexp_replace(t.title,'[[:space:]]+',' ','g')))=normalized)
 then raise exception 'Tên đề đã được giao. Hãy chọn tên khác.' using errcode='23505';end if;
 return null;
end $$;
revoke all on function private.check_assignment_title() from public,anon,authenticated;
drop trigger if exists enforce_assignment_title on private.studio_v7_tasks;
create constraint trigger enforce_assignment_title after insert or update of title on private.studio_v7_tasks
 deferrable initially deferred for each row execute function private.check_assignment_title();

create or replace function public.studio_delete_paper(p_kind text,p_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare ids uuid[];
begin
 if public.studio_is_admin() is not true then raise exception 'Chỉ giáo viên được xóa đề';end if;
 if p_kind='draft' then
  delete from private.studio_v6_exams where id=p_id;
 elsif p_kind='batch' then
  perform pg_advisory_xact_lock(hashtextextended(p_id::text,0));
  select array_agg(id) into ids from (select id from private.studio_v7_tasks
    where deleted_at is null and ((previous_id is null and coalesce(batch_id,id)=p_id)
     or previous_id in (select id from private.studio_v7_tasks where coalesce(batch_id,id)=p_id and previous_id is null))
    order by section_no,id for update) locked;
  if exists(select from private.studio_v7_tasks where id=any(ids) and started is not null and submitted is null
    and clock_timestamp()<least(closes,started+make_interval(mins=>minutes))) then
   raise exception 'Chưa thể xóa đề vì có học sinh đang làm bài.';end if;
  update private.studio_v7_tasks set deleted_at=now() where id=any(ids);
 else raise exception 'Loại đề không hợp lệ';end if;
 if not found then raise exception 'Không tìm thấy đề';end if;
 return true;
end $$;
revoke all on function public.studio_delete_paper(text,uuid) from public,anon,authenticated;
grant execute on function public.studio_delete_paper(text,uuid) to authenticated;

-- Preserve existing grading, timing and snapshot logic, including issued_at.
do $patch$
declare src text;
begin
 src:=pg_get_functiondef('public.studio_exam_library(text,uuid,jsonb)'::regprocedure);
 if position('a.deleted_at' in src)=0 then
  src:=replace(src,'s.id=a.student','s.id=a.student where a.deleted_at is null');
  src:=replace(src,'where previous_id is null and coalesce(batch_id,id)=p_id','where deleted_at is null and previous_id is null and coalesce(batch_id,id)=p_id');
  if position('where a.deleted_at is null' in src)=0 or position('where deleted_at is null' in src)=0 then raise exception 'Unexpected library';end if;
  execute src;
 end if;
 src:=pg_get_functiondef('public.studio_v7_list(text)'::regprocedure);
 if position('deleted_at' in src)=0 then
  src:=replace(src,'where student=s and','where deleted_at is null and student=s and');
  if position('deleted_at is null and student=s and (previous_id' in src)=0 then raise exception 'Unexpected list';end if;
  execute src;
 end if;
 src:=pg_get_functiondef('public.studio_v7_start(text,uuid)'::regprocedure);
 if position('deleted_at' in src)=0 then
  src:=replace(src,'where id=p_id and student=s','where deleted_at is null and id=p_id and student=s');
  if position('deleted_at' in src)=0 then raise exception 'Unexpected start';end if;
  execute src;
 end if;
end $patch$;
commit;
