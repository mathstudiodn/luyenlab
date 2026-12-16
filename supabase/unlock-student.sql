begin;
-- The existing limit is keyed by normalized name, not by student UUID.
create or replace function public.studio_unlock_student(p_student uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if public.studio_is_admin() is not true then
    raise exception 'Admin required' using errcode='42501';
  end if;
  delete from private.studio_student_login_limits as limits
  using private.studio_students as student
  where student.id=p_student and limits.name_key=student.name_key;
  return found;
end $$;
revoke all on function public.studio_unlock_student(uuid) from public, anon;
grant execute on function public.studio_unlock_student(uuid) to authenticated;
commit;
