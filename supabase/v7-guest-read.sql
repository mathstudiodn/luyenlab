-- Existing installations. v7_write already grants admins SELECT via FOR ALL.
alter policy v7_read on public.studio_v7_translations
using (exists (
  select 1 from public.studio_questions q
  where q.id = question_id and q.version = source_version and q.status = 'published'
));
