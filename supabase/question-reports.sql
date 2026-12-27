-- Apply after students, learning, v7 and v81. PIN accounts live in private.studio_students.
create table if not exists public.question_reports (
 id uuid primary key default gen_random_uuid(),
 question_id uuid not null references public.studio_questions(id) on delete cascade,
 attempt_id uuid,
 assignment_id uuid,
 reporter_id uuid not null references private.studio_students(id) on delete cascade,
 reason text not null check(reason in ('missing_image','wrong_answer','formula_error','unclear_question','other')),
 note text not null default '' check(char_length(note)<=300),
 status text not null default 'open' check(status in ('open','in_progress','resolved','dismissed')),
 question_version text, question_updated_at timestamptz, track text, grade text, url text,
 created_at timestamptz not null default now(), resolved_at timestamptz,
 unique(question_id,attempt_id,reporter_id)
);
create index if not exists question_reports_queue on public.question_reports(status,created_at desc);
alter table public.question_reports enable row level security;
revoke all on public.question_reports from public,anon,authenticated;
grant select,update(status) on public.question_reports to authenticated;
drop policy if exists manage_reports on public.question_reports;
create policy manage_reports on public.question_reports for all to authenticated
 using(public.studio_is_admin()) with check(public.studio_is_admin());

create or replace function private.stamp_question_report() returns trigger language plpgsql set search_path='' as $$
begin
 new.resolved_at:=case when new.status in ('resolved','dismissed') then now() end;
 return new;
end $$;
revoke all on function private.stamp_question_report() from public,anon,authenticated;
drop trigger if exists report_status on public.question_reports;
create trigger report_status before update of status on public.question_reports
 for each row execute function private.stamp_question_report();

create or replace function public.studio_submit_report(p_token text,p_attempt uuid,p_question uuid,p_reason text,p_note text,p_url text)
returns boolean language plpgsql security definer set search_path='' as $$
declare
 student_key uuid:=private.studio_student_from_token(p_token);
 item jsonb; paper uuid; current_q jsonb;
begin
 if student_key is null then raise exception 'Invalid session' using errcode='28000';end if;
 if exists(select from private.studio_v7_tasks where id=p_attempt) then
  select q,coalesce(t.previous_id,t.id) into item,paper
  from private.studio_v7_tasks t cross join lateral jsonb_array_elements(t.questions) q
  where t.student=student_key and t.id=p_attempt and t.submitted is not null and t.deleted_at is null
    and q->>'id'=p_question::text and not exists(
      select from private.studio_v7_tasks sibling where sibling.student=student_key
      and coalesce(sibling.previous_id,sibling.id)=coalesce(t.previous_id,t.id)
      and sibling.submitted is null and sibling.deleted_at is null) limit 1;
 else
  select q,nullif(r.result->>'assignmentId','')::uuid into item,paper
  from private.studio_student_results r cross join lateral jsonb_array_elements(r.result->'questions') q
  where r.student_id=student_key and r.attempt_id=p_attempt and q->>'id'=p_question::text limit 1;
 end if;
 if item is null then raise exception 'Submitted question required' using errcode='42501';end if;
 select to_jsonb(b) into current_q from public.studio_questions b where b.id=p_question;
 insert into public.question_reports(question_id,attempt_id,assignment_id,reporter_id,reason,note,question_version,question_updated_at,track,grade,url)
 values(p_question,p_attempt,paper,student_key,p_reason,trim(p_note),left(coalesce(item->>'version',current_q->>'version'),64),
 (current_q->>'updated_at')::timestamptz,case when current_q->>'vietmath'='true' then 'vietmath' else current_q->>'track' end,
 current_q->>'grade',left(split_part(split_part(p_url,'?',1),'#',1),300))
 on conflict(question_id,attempt_id,reporter_id) do nothing;
 return found;
end $$;
revoke all on function public.studio_submit_report(text,uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.studio_submit_report(text,uuid,uuid,text,text,text) to anon,authenticated;
do $$begin
 if to_regprocedure('public.studio_report_question(text,uuid,text)') is not null then
  revoke execute on function public.studio_report_question(text,uuid,text) from public,anon,authenticated;
 end if;
end$$;
