-- Only corrections to an existing answer key. Retain issued text, answers and manual marks.
begin;
create or replace function private.regrade_key() returns trigger
language plpgsql security definer set search_path='' as $$
declare rec record; q jsonb; k text; pts numeric; a jsonb; updated_key jsonb;
begin
 if new.type='essay' or new.type<>old.type or old.answer is not distinct from new.answer then return new;end if;
 updated_key:=to_jsonb(new.answer);
 for rec in
  select r.student_id sid,r.attempt_id aid,r.result payload,false task from private.studio_student_results r
  where r.result->>'verification' in ('server_snapshot','server_current_version')
    and r.result->'questions' @> jsonb_build_array(jsonb_build_object('id',new.id))
  union all
  select t.student,t.id,jsonb_build_object('questions',t.questions,'answers',t.answers,'tf_rule',t.tf_rule),true
  from private.studio_v7_tasks t where t.submitted is not null and t.questions @> jsonb_build_array(jsonb_build_object('id',new.id))
 loop
  for q,k in select value,(ord-1)::text from jsonb_array_elements(rec.payload->'questions') with ordinality x(value,ord)
   where value->>'id'=new.id::text and value->>'type'=new.type and value->'answer'=to_jsonb(old.answer)
    and not coalesce((value->>'experimental')::boolean,false)
    and not coalesce((rec.payload->'experimentalIds') ? new.id::text,false)
    and (new.vietmath or coalesce(value->>'language','vi')<>'en' and (value->>'q')=old.q)
    and (new.type<>'mc' or not (value ? 'choices') or (value->'choices') @> jsonb_build_array(updated_key))
  loop
   a:=rec.payload->'answers'->k;
   q:=q||jsonb_build_object('answer',updated_key,'tf_rule',coalesce(rec.payload->>'tf_rule',q->>'tf_rule','ladder'));
   pts:=private.studio_v81_score(q,a);
   if rec.task then
    update private.studio_v7_tasks set questions=jsonb_set(questions,array[k,'answer'],updated_key),
     grades=jsonb_set(grades,array[k,'score'],to_jsonb(pts)) where id=rec.aid;
   else
    update private.studio_student_results set result=jsonb_set(jsonb_set(jsonb_set(result,array['questions',k,'answer'],updated_key),
      array['scores',k],to_jsonb(pts)),array['fullCredit',new.id::text],to_jsonb(pts=1))
     where student_id=rec.sid and attempt_id=rec.aid;
   end if;
   update private.studio_student_answers set credit=pts,correct=pts=1
   where student_id=rec.sid and attempt_id=rec.aid and question_id=new.id;
  end loop;
 end loop;
 return new;
end $$;
revoke all on function private.regrade_key() from public,anon,authenticated;
drop trigger if exists regrade_key on public.studio_questions;
create trigger regrade_key after update of answer on public.studio_questions
 for each row when (old.answer is distinct from new.answer) execute function private.regrade_key();
commit;
