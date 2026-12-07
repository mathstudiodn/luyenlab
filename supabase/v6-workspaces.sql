-- Additive migration: run after existing V5.3 migrations. No deletion or replacement of existing data.
begin;
create table if not exists private.studio_v6_assignments(
 id uuid primary key default gen_random_uuid(),
 student_id uuid not null references private.studio_students(id) on delete cascade,
 title text not null check(length(trim(title)) between 1 and 120),
 track text not null check(track in ('vn','sat')),
 questions jsonb not null,
 created_at timestamptz not null default now()
);
alter table private.studio_v6_assignments enable row level security;
revoke all on private.studio_v6_assignments from public,anon,authenticated;
create index if not exists studio_v6_assignment_student on private.studio_v6_assignments(student_id,created_at desc);
create or replace function public.studio_v6_assign(p_student uuid,p_title text,p_ids uuid[])
returns uuid language plpgsql security definer set search_path='' as $$
declare snapshot jsonb; route text; n integer; routes integer; assignment uuid;
begin
 if not public.studio_is_admin() then raise exception 'Admin required' using errcode='42501'; end if;
 if coalesce(cardinality(p_ids),0) not between 1 and 50 then raise exception 'Invalid question count'; end if;
 if not exists(select 1 from private.studio_students s where s.id=p_student) then raise exception 'Student not found'; end if;
 select jsonb_agg(jsonb_build_object('id',q.id,'track',q.track,'grade',q.grade,'topic',q.topic,'catalog_id',q.catalog_id,'difficulty',q.difficulty,'type',q.type,'q',q.q,'answer',q.answer,'choices',q.choices,'statements',q.statements,'why',q.why,'image',q.image) order by u.ord),min(q.track),count(*),count(distinct q.track)
 into snapshot,route,n,routes from unnest(p_ids) with ordinality u(id,ord)
 join public.studio_questions q on q.id=u.id where q.status='published';
 if n<>cardinality(p_ids) or routes<>1 or cardinality(p_ids)<>(select count(distinct x) from unnest(p_ids) x) then raise exception 'Question list invalid or changed'; end if;
 if pg_column_size(snapshot)>12000000 then raise exception 'Assignment exceeds size limit'; end if;
 insert into private.studio_v6_assignments(student_id,title,track,questions) values(p_student,trim(p_title),route,snapshot) returning id into assignment;
 return assignment;
end $$;
create or replace function public.studio_v6_assignments(p_token text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare student uuid:=private.studio_student_from_token(p_token);
begin
 if student is null then raise exception 'Student session expired' using errcode='28000'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'title',a.title,'count',jsonb_array_length(a.questions),'done',exists(select 1 from private.studio_student_results r where r.student_id=student and r.result->>'assignmentId'=a.id::text)) order by a.created_at desc) from private.studio_v6_assignments a where a.student_id=student),'[]'::jsonb);
end $$;
create or replace function public.studio_v6_assignment(p_token text,p_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare student uuid:=private.studio_student_from_token(p_token); output jsonb;
begin
 if student is null then raise exception 'Student session expired' using errcode='28000'; end if;
 select jsonb_build_object('track',a.track,'questions',a.questions) into output from private.studio_v6_assignments a where a.student_id=student and a.id=p_id;
 if output is null then raise exception 'Assignment not found' using errcode='42501'; end if;
 return output;
end $$;
revoke all on function public.studio_v6_assign(uuid,text,uuid[]),public.studio_v6_assignments(text),public.studio_v6_assignment(text,uuid) from public,anon,authenticated;
grant execute on function public.studio_v6_assign(uuid,text,uuid[]) to authenticated;
grant execute on function public.studio_v6_assignments(text),public.studio_v6_assignment(text,uuid) to anon,authenticated;

create table if not exists private.studio_v6_exams(
 id uuid primary key default gen_random_uuid(),
 title text not null check(length(trim(title)) between 1 and 120),
 track text not null check(track in ('vn','sat')),
 questions jsonb not null,
 created_at timestamptz not null default now()
);
alter table private.studio_v6_exams enable row level security;
revoke all on private.studio_v6_exams from public,anon,authenticated;
create or replace function public.studio_v6_save_exam(p_title text,p_ids uuid[])
returns uuid language plpgsql security definer set search_path='' as $$
declare snapshot jsonb; route text; n integer; routes integer; exam uuid;
begin
 if not public.studio_is_admin() then raise exception 'Admin required' using errcode='42501'; end if;
 if coalesce(cardinality(p_ids),0) not between 1 and 50 then raise exception 'Invalid question count'; end if;
 select jsonb_agg(jsonb_build_object('id',q.id,'track',q.track,'grade',q.grade,'topic',q.topic,'catalog_id',q.catalog_id,'difficulty',q.difficulty,'type',q.type,'q',q.q,'answer',q.answer,'choices',q.choices,'statements',q.statements,'why',q.why,'image',q.image) order by u.ord),min(q.track),count(*),count(distinct q.track)
 into snapshot,route,n,routes from unnest(p_ids) with ordinality u(id,ord)
 join public.studio_questions q on q.id=u.id where q.status='published';
 if n<>cardinality(p_ids) or routes<>1 or cardinality(p_ids)<>(select count(distinct x) from unnest(p_ids) x) then raise exception 'Question list invalid or changed'; end if;
 if pg_column_size(snapshot)>12000000 then raise exception 'Exam exceeds size limit'; end if;
 insert into private.studio_v6_exams(title,track,questions) values(trim(p_title),route,snapshot) returning id into exam;
 return exam;
end $$;
create or replace function public.studio_v6_list_exams()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.studio_is_admin() then raise exception 'Admin required' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'title',e.title,'track',e.track,'count',jsonb_array_length(e.questions)) order by e.created_at desc) from private.studio_v6_exams e),'[]'::jsonb);
end $$;
create or replace function public.studio_v6_get_exam(p_exam uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare output jsonb;
begin
 if not public.studio_is_admin() then raise exception 'Admin required' using errcode='42501'; end if;
 select jsonb_build_object('title',e.title,'track',e.track,'questions',e.questions) into output from private.studio_v6_exams e where e.id=p_exam;
 if output is null then raise exception 'Exam not found'; end if;
 return output;
end $$;
create or replace function public.studio_v6_assign_saved(p_student uuid,p_exam uuid,p_title text)
returns uuid language plpgsql security definer set search_path='' as $$
declare assignment uuid;
begin
 if not public.studio_is_admin() then raise exception 'Admin required' using errcode='42501'; end if;
 insert into private.studio_v6_assignments(student_id,title,track,questions)
 select p_student,trim(p_title),e.track,e.questions from private.studio_v6_exams e where e.id=p_exam returning id into assignment;
 if assignment is null then raise exception 'Exam not found'; end if;
 return assignment;
end $$;
revoke all on function public.studio_v6_save_exam(text,uuid[]),public.studio_v6_list_exams(),public.studio_v6_get_exam(uuid),public.studio_v6_assign_saved(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.studio_v6_save_exam(text,uuid[]),public.studio_v6_list_exams(),public.studio_v6_get_exam(uuid),public.studio_v6_assign_saved(uuid,uuid,text) to authenticated;
commit;
