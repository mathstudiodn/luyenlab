begin;
-- A teacher-only bank. No student role can read keys or solutions directly.
create table if not exists public.studio_hsg_questions (
 id uuid primary key default gen_random_uuid(),
 lesson_id uuid not null references public.studio_hsg_lessons(id),
 level smallint not null check(level between 1 and 5),
 topics text[] not null default '{}' check(cardinality(topics)<=30),
 exam text not null check(length(btrim(exam)) between 1 and 240),
 province text not null default '', school text not null default '', school_year text not null default '',
 position integer not null check(position between 1 and 9999),
 points numeric check(points>=0 and points<=100), minutes integer check(minutes between 1 and 600),
 method text not null default '', rubric text not null default '',
 status text not null default 'draft' check(status in ('draft','published','archived')),
 content jsonb not null check(jsonb_typeof(content)='object' and content ?& array['q','type','answer','choices','statements']
   and length(btrim(content->>'q'))>0 and content->>'type' in ('mc','tf','short','essay')
   and jsonb_typeof(content->'choices')='array' and jsonb_typeof(content->'statements')='array'),
 created_at timestamptz not null default now()
);
create index if not exists hsg_exam_order on public.studio_hsg_questions(exam,school_year,position);
create index if not exists hsg_lesson on public.studio_hsg_questions(lesson_id,status);
create unique index if not exists hsg_duplicate on public.studio_hsg_questions
 (md5(regexp_replace(btrim(content->>'q'),'[[:space:]]+',' ','g')||(content->>'type')||(content->'choices')::text||(content->'statements')::text))
 where status<>'archived';
alter table public.studio_hsg_questions enable row level security;
revoke all on public.studio_hsg_questions from public,anon,authenticated;
grant select,insert,update on public.studio_hsg_questions to authenticated;
drop policy if exists hsg_teacher on public.studio_hsg_questions;
create policy hsg_teacher on public.studio_hsg_questions for all to authenticated
 using(public.studio_is_admin()) with check(public.studio_is_admin());
commit;
