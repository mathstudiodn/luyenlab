begin;
create or replace function public.studio_delete_student(p_student uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not public.studio_is_admin() then raise exception 'Admin required' using errcode='42501'; end if;
 delete from private.studio_students where id=p_student;
 return found;
end $$;
revoke all on function public.studio_delete_student(uuid) from public,anon,authenticated;
grant execute on function public.studio_delete_student(uuid) to authenticated;
commit;
