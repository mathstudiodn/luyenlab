begin;
-- Native English originals share the THPT syllabus and scoring format, never a parent question.
alter table public.studio_questions add column if not exists vietmath boolean default false
  check (vietmath is not true or track='vn');

-- Existing exam snapshots and assignments read English content from this table.
create or replace function private.sync_vietmath_original() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.vietmath is true then
    insert into public.studio_v7_translations(question_id,source_version,content)
    values(new.id,new.version,jsonb_build_object('q',new.q,'choices',new.choices,'statements',new.statements,'answer',new.answer,'why',new.why))
    on conflict(question_id) do update set source_version=excluded.source_version,content=excluded.content;
  elsif tg_op='UPDATE' and old.vietmath is true then
    delete from public.studio_v7_translations where question_id=new.id;
  end if;
  return new;
end $$;
drop trigger if exists sync_vietmath_original on public.studio_questions;
create trigger sync_vietmath_original after insert or update on public.studio_questions
  for each row execute function private.sync_vietmath_original();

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
    if title is not null then
      insert into public.studio_v73_classes(name) values(title) on conflict(name) do nothing;
      select id into strict room from public.studio_v73_classes where name=title;
      insert into public.studio_v73_members(class_id,student_id) values(room,(issued->>'id')::uuid);
    end if;
    result:=result||jsonb_build_array(issued||jsonb_build_object('class',title));
  end loop;
  return result;
end $$;

create or replace function public.studio_delete_roster(p_ids uuid[]) returns integer
language plpgsql security definer set search_path='' as $$
declare n integer;
begin
  if public.studio_is_admin() is not true then raise exception 'Admin required'; end if;
  if coalesce(cardinality(p_ids),0)=0 then raise exception 'Chưa chọn học sinh'; end if;
  delete from private.studio_students where id=any(p_ids);
  get diagnostics n=row_count;
  if n<>cardinality(p_ids) then raise exception 'Danh sách đã thay đổi. Hãy tải lại.'; end if;
  return n;
end $$;
revoke all on function public.studio_import_roster(jsonb), public.studio_delete_roster(uuid[]) from public,anon;
grant execute on function public.studio_import_roster(jsonb), public.studio_delete_roster(uuid[]) to authenticated;
commit;
