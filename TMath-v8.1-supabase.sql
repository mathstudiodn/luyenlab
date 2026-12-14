-- Non-destructive V8.1 migration. Run AFTER v8.sql. Existing results are retained.
begin;
create index if not exists studio_v81_question_scope on public.studio_questions(track,grade,status,type,difficulty,catalog_id);
create index if not exists studio_v81_public_track on public.studio_questions(track,id) where status='published';
create table if not exists private.studio_v81_attempts(
 student_id uuid not null references private.studio_students(id) on delete cascade,
 attempt_id uuid not null, started_at timestamptz not null default now(),
 snapshot jsonb not null, primary key(student_id,attempt_id)
);
alter table private.studio_v81_attempts enable row level security;
revoke all on private.studio_v81_attempts from public,anon,authenticated;

-- Only server content from a published question at the same version/language.
create or replace function private.studio_v81_question(item jsonb) returns jsonb
language plpgsql stable set search_path='' as $$
declare q jsonb; t jsonb; lang text:=coalesce(item->>'language','vi'); c jsonb;
begin
 if coalesce(item->>'id','') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
 or coalesce(item->>'version','') !~ '^[0-9]{1,10}$' or lang not in ('vi','en') then return null;end if;
 select to_jsonb(s) into q from public.studio_questions s
 where s.id=(item->>'id')::uuid and s.version::text=item->>'version' and s.status='published';
 if q is null then return null;end if;
 if lang='en' then
  select content into t from public.studio_v7_translations where question_id=(item->>'id')::uuid and source_version::text=item->>'version';
  if t is null or q->>'track'<>'vn' then return null;end if;
  q:=q||jsonb_build_object('q',t->'q','why',t->'why','choices',t->'choices','statements',t->'statements','answer',t->'answer','language','en');
 end if;
 if q->>'type'='mc' and jsonb_typeof(item->'choices')='array' then
  -- Accept permutation only; never trust a client answer key.
  select jsonb_agg(value order by value) into c from jsonb_array_elements(q->'choices');
  if c=(select jsonb_agg(value order by value) from jsonb_array_elements(item->'choices')) then q:=jsonb_set(q,'{choices}',item->'choices');end if;
 end if;
 return q||jsonb_build_object('tf_rule',case when item->>'tf_rule'='equal' then 'equal' else 'ladder' end);
end $$;

create or replace function public.studio_v81_begin(p_token text,p_attempt uuid,p_items jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
declare s uuid:=private.studio_student_from_token(p_token); item jsonb; q jsonb; snap jsonb:='{}'; k text;
begin
 if s is null then raise exception 'Student session expired' using errcode='28000';end if;
 if p_attempt is null or jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 150 or pg_column_size(p_items)>1000000 then raise exception 'Invalid attempt';end if;
 -- Idempotent: never overwrite a snapshot on a retry.
 perform pg_advisory_xact_lock(hashtextextended(s::text||p_attempt::text,0));
 if exists(select 1 from private.studio_v81_attempts where student_id=s and attempt_id=p_attempt) then return true;end if;
 if exists(select 1 from private.studio_student_results where student_id=s and attempt_id=p_attempt) then return false;end if;
 if (select count(*) from private.studio_v81_attempts where student_id=s and started_at>now()-interval '24 hours')>=100 then return false;end if;
 for item in select value from jsonb_array_elements(p_items) loop
  q:=private.studio_v81_question(item);if q is null then return false;end if;
  k:=(q->>'id')||':'||(q->>'version')||':'||coalesce(q->>'language','vi');
  snap:=snap||jsonb_build_object(k,q);
 end loop;
 if pg_column_size(snap)>15000000 then return false;end if;
 insert into private.studio_v81_attempts(student_id,attempt_id,snapshot) values(s,p_attempt,snap);
 return true;
end $$;

create or replace function private.studio_v81_number(v text) returns numeric
language plpgsql immutable set search_path='' as $$
declare s text:=replace(trim(v),',','.'); a numeric; b numeric;
begin
 if s is null or length(s)>100 or s !~ '^[+-]?([0-9]+(\.[0-9]*)?|\.[0-9]+)(/[+-]?([0-9]+(\.[0-9]*)?|\.[0-9]+))?$' then return null;end if;
 a:=split_part(s,'/',1)::numeric;
 if strpos(s,'/')=0 then return a;end if;
 b:=split_part(s,'/',2)::numeric;if b=0 then return null;end if;
 return a/b;
exception when others then return null;
end $$;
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
  v:=trim(a#>>'{}');x:=private.studio_v81_number(v);if x is null then return 0;end if;
  if q->>'track'<>'sat' then y:=private.studio_v81_number(q->>'answer');return case when y is not null and abs(x-y)<0.00000001 then 1 else 0 end;end if;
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

-- Verify using the snapshot when available; otherwise current version at submit.
-- Unverifiable legacy/offline attempts are kept and explicitly labelled, never
-- treated as verified scores. Issued/closed formal assignments use v73/v7.
create or replace function public.studio_v81_save_result(p_token text,p_attempt uuid,p_result jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s uuid:=private.studio_student_from_token(p_token); snap jsonb; old jsonb;
 item jsonb; q jsonb; a jsonb; qs jsonb:='[]'; scores jsonb:='{}'; full_credit jsonb:='{}'; result jsonb;
 k text; i integer:=0; score numeric; level text:='server_snapshot'; seen text[]:='{}'; all_valid boolean:=true;
begin
 if s is null then raise exception 'Student session expired' using errcode='28000';end if;
 if p_attempt is null or p_result is null or pg_column_size(p_result)>15000000 or jsonb_typeof(p_result) is distinct from 'object'
 or coalesce(p_result->>'track','') not in ('vn','sat') or jsonb_typeof(p_result->'questions') is distinct from 'array'
 or jsonb_array_length(p_result->'questions') not between 1 and 100 or jsonb_typeof(p_result->'answers') is distinct from 'object' then raise exception 'Invalid practice result';end if;
 perform pg_advisory_xact_lock(hashtextextended(s::text||p_attempt::text,0));
 select r.result into old from private.studio_student_results r where student_id=s and attempt_id=p_attempt;
 if old is not null then return old;end if;
 select snapshot into snap from private.studio_v81_attempts where student_id=s and attempt_id=p_attempt;
 if snap is null then level:='server_current_version';end if;
 for item in select value from jsonb_array_elements(p_result->'questions') loop
  k:=coalesce(item->>'id','')||':'||coalesce(item->>'version','')||':'||coalesce(item->>'language','vi');
  q:=case when snap is null then private.studio_v81_question(item) else snap->k end;
  if q is null or q->>'track'<>p_result->>'track' or k=any(seen) then all_valid:=false;exit;end if;
  seen:=array_append(seen,k);
  if q->>'type'='mc' and jsonb_typeof(item->'choices')='array' and
   (select jsonb_agg(value order by value) from jsonb_array_elements(q->'choices'))=(select jsonb_agg(value order by value) from jsonb_array_elements(item->'choices')) then q:=jsonb_set(q,'{choices}',item->'choices');end if;
  a:=p_result->'answers'->i::text;score:=private.studio_v81_score(q,a);
  qs:=qs||jsonb_build_array(q);
  if q->>'type'<>'essay' then scores:=scores||jsonb_build_object(i::text,score);full_credit:=full_credit||jsonb_build_object(q->>'id',score=1);end if;
  i:=i+1;
 end loop;
 if all_valid then
  result:=(p_result-'questions'-'fullCredit'-'scores'-'verification')||jsonb_build_object('questions',qs,'scores',scores,'fullCredit',full_credit,'verification',level);
 else
  result:=(p_result-'scores'-'fullCredit'-'verification')||jsonb_build_object('verification','unverified_legacy');
 end if;
 insert into private.studio_student_results(student_id,attempt_id,result) values(s,p_attempt,result);
 -- Snapshot no longer needed once immutable result is stored.
 delete from private.studio_v81_attempts where student_id=s and attempt_id=p_attempt;
 return result;
end $$;
-- Old releases continue to work with the same RPC signature; server recomputes.
create or replace function public.studio_save_student_result(p_token text,p_attempt uuid,p_result jsonb) returns void
language plpgsql security definer set search_path='' as $$
begin perform public.studio_v81_save_result(p_token,p_attempt,p_result);end $$;
revoke all on function private.studio_v81_question(jsonb),private.studio_v81_number(text),private.studio_v81_score(jsonb,jsonb) from public,anon,authenticated;
revoke all on function public.studio_v81_begin(text,uuid,jsonb),public.studio_v81_save_result(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.studio_v81_begin(text,uuid,jsonb),public.studio_v81_save_result(text,uuid,jsonb) to anon,authenticated;
commit;
