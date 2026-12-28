-- Run after timed-assignments.sql and soft deletion. New submissions already
-- use this same scorer in studio_v7_submit. Only repair missing objective marks.
begin;
with missing as (
 select t.id,jsonb_object_agg((ord-1)::text,jsonb_build_object(
  'score',private.studio_v81_score(item||jsonb_build_object('tf_rule',t.tf_rule),t.answers->((ord-1)::text)),
  'comment',coalesce(t.grades->((ord-1)::text)->>'comment',''))) marks
 from private.studio_v7_tasks t
 cross join lateral jsonb_array_elements(t.questions) with ordinality q(item,ord)
 where t.submitted is not null and t.deleted_at is null and jsonb_typeof(t.answers)='object'
 and not (t.questions @> '[{"type":"essay"}]'::jsonb)
 and item->>'type' in ('mc','tf','short') and item->>'answer' is not null
 and not coalesce((item->>'experimental')::boolean,false)
 and t.grades->((ord-1)::text)->>'score' is null
 group by t.id
)
update private.studio_v7_tasks t set grades=t.grades||missing.marks
from missing where t.id=missing.id and t.deleted_at is null;
commit;
