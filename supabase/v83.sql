-- TMath V8.3: unify automatic grading of NEW submissions only.
-- Requires prior v73.sql and v81.sql. No table or existing result is changed.
begin;
create or replace function private.studio_v81_score(q jsonb,a jsonb) returns numeric
language plpgsql immutable set search_path='' as $$
declare n integer; v text; key text; x numeric; y numeric; precision integer; scale numeric; whole text;
begin
 if q->>'type'='essay' or a is null or a='null'::jsonb then return 0;end if;
 if q->>'type'='tf' then
  if jsonb_typeof(a)<>'array' then return 0;end if;
  select count(*)::integer into n from generate_series(0,3) j where jsonb_typeof(a->j)='boolean' and a->j=q->'answer'->j;
  return (case when q->>'tf_rule'='equal' then array[0,.25,.5,.75,1] else array[0,.1,.25,.5,1] end)[n+1];
 elsif q->>'type'='mc' then return case when a=q->'answer' then 1 else 0 end;
 elsif q->>'type'='short' then
  if jsonb_typeof(a)<>'string' then return 0;end if;
  v:=a#>>'{}'; if v<>trim(v) then return 0; end if; x:=private.studio_v81_number(v);if x is null then return 0;end if;
  if q->>'track' is distinct from 'sat' then if length(v)>4 or v !~ '^-?[0-9]+([,.][0-9]+)?$' then return 0;end if; y:=private.studio_v81_number(q->>'answer');return case when y is not null and abs(x-y)<0.00000001 then 1 else 0 end;end if;
  if length(v)>(case when left(v,1)='-' then 6 else 5 end) or v !~ '^-?([0-9]+(\.[0-9]+)?|\.[0-9]+|[0-9]+/[0-9]+)$' then return 0;end if;
  foreach key in array string_to_array(q->>'answer',';') loop
   y:=private.studio_v81_number(key);if y is null then continue;end if;
   if abs(x-y)<0.0000000001 then return 1;end if;
   if strpos(v,'.')=0 then continue;end if;
   -- SAT accepts rounded/truncated responses when an exact decimal will not fit.
   if length(regexp_replace(trim_scale(abs(y))::text,'^0\.','.'))<=5 then continue;end if;
   whole:=split_part(regexp_replace(v,'^-',''),'.',1);
   precision:=least(4,4-length(whole));if precision<1 then continue;end if;
   scale:=power(10::numeric,precision);
   if abs(x-sign(y)*trunc(abs(y)*scale)/scale)<0.0000000001 or abs(x-sign(y)*round(abs(y)*scale)/scale)<0.0000000001 then return 1;end if;
  end loop;
 end if;
 return 0;
end $$;

create or replace function public.studio_v7_submit(p_token text,p_id uuid,p_answers jsonb) returns void language plpgsql security definer set search_path='' as $$
declare s uuid:=private.studio_student_from_token(p_token); t private.studio_v7_tasks%rowtype; g jsonb:='{}'; q jsonb; a jsonb; i integer:=0; actual jsonb;
begin
 select * into t from private.studio_v7_tasks where id=p_id and student=s for update;
 if t.id is null or t.started is null then raise exception 'Assignment unavailable'; end if;
 if t.submitted is not null then return; end if;
 -- Late clients can finalize only the last server checkpoint; never accept late edits.
 actual:=case when now()>least(t.closes,t.started+make_interval(mins=>t.minutes))+interval '5 seconds' then t.draft else p_answers end;
 if not coalesce(private.studio_v73_valid_answers(actual,t.questions),false) then raise exception 'Invalid answers'; end if;
 for q in select value from jsonb_array_elements(t.questions) loop
 a:=actual->i::text;
 if q->>'type'<>'essay' then g:=g||jsonb_build_object(i::text,jsonb_build_object('score',private.studio_v81_score(q||jsonb_build_object('tf_rule',t.tf_rule),a),'comment','')); end if;
 i:=i+1;
 end loop;
 update private.studio_v7_tasks set answers=actual,grades=g,submitted=now() where id=p_id;
end $$;

revoke all on function private.studio_v81_score(jsonb,jsonb) from public,anon,authenticated;
revoke all on function public.studio_v7_submit(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.studio_v7_submit(text,uuid,jsonb) to anon,authenticated;
commit;
