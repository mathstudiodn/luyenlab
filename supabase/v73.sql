begin;
create table if not exists public.studio_v73_matrices(id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name)) between 1 and 120), config jsonb not null check(jsonb_typeof(config)='object' and pg_column_size(config)<100000), updated_at timestamptz not null default now());
create table if not exists public.studio_v73_classes(id uuid primary key default gen_random_uuid(), name text not null unique check(length(trim(name)) between 1 and 120), grade integer check(grade in(10,11,12)));
create table if not exists public.studio_v73_members(class_id uuid references public.studio_v73_classes on delete cascade,student_id uuid references private.studio_students on delete cascade,primary key(class_id,student_id));
do $$ declare t text; begin foreach t in array array['studio_v73_matrices','studio_v73_classes','studio_v73_members'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select,insert,update,delete on public.%I to authenticated',t);
 execute format('drop policy if exists admin_only on public.%I',t);
 execute format('create policy admin_only on public.%I for all to authenticated using ((select public.studio_is_admin())) with check ((select public.studio_is_admin()))',t);
end loop; end $$;
alter table private.studio_v7_tasks add column if not exists tf_rule text not null default 'ladder' check(tf_rule in ('ladder','equal')), add column if not exists shuffle_mc boolean not null default false, add column if not exists draft jsonb not null default '{}', add column if not exists draft_saved timestamptz, add column if not exists batch_id uuid;
create unique index if not exists studio_v73_batch_student on private.studio_v7_tasks(batch_id,student) where batch_id is not null;
create or replace function public.studio_v73_assign(p_students uuid[],p_classes uuid[],p_title text,p_ids uuid[],p_language text,p_opens timestamptz,p_closes timestamptz,p_minutes integer,p_tf_rule text,p_shuffle boolean,p_batch uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare s uuid; task uuid; total integer:=0; targets uuid[];
begin
 if not public.studio_is_admin() then raise exception 'Admin required'; end if;
 if p_tf_rule not in ('ladder','equal') or p_batch is null or p_shuffle is null then raise exception 'Invalid settings'; end if;
 select array_agg(distinct id) into targets from (select unnest(coalesce(p_students,'{}')) id union select student_id from public.studio_v73_members where class_id=any(coalesce(p_classes,'{}'))) z;
 if coalesce(cardinality(targets),0) not between 1 and 300 then raise exception 'Select 1–300 students'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_batch::text,0));
 foreach s in array targets loop
  if not exists(select 1 from private.studio_v7_tasks where batch_id=p_batch and student=s) then
   task:=public.studio_v7_assign(s,p_title,p_ids,p_language,p_opens,p_closes,p_minutes);
   update private.studio_v7_tasks set tf_rule=p_tf_rule,shuffle_mc=p_shuffle,batch_id=p_batch,
    questions=case when p_shuffle then (select jsonb_agg(case when q->>'type'='mc' then jsonb_set(q,'{choices}',(select jsonb_agg(c order by random()) from jsonb_array_elements(q->'choices') c)) else q end order by ord) from jsonb_array_elements(questions) with ordinality x(q,ord)) else questions end where id=task;
  end if;
  total:=total+1;
 end loop;
 return jsonb_build_object('count',total,'batch',p_batch);
end $$;
create or replace function private.studio_v73_valid_answers(a jsonb,qs jsonb) returns boolean language sql immutable set search_path='' as $$
 select jsonb_typeof(a)='object' and pg_column_size(a)<=250000 and not exists(select 1 from jsonb_object_keys(a) k where case when k ~ '^[0-9]{1,2}$' then k::integer>=jsonb_array_length(qs) else true end)
$$;
create or replace function public.studio_v73_checkpoint(p_token text,p_id uuid,p_answers jsonb) returns timestamptz language plpgsql security definer set search_path='' as $$
declare s uuid:=private.studio_student_from_token(p_token); t private.studio_v7_tasks%rowtype;
begin
 select * into t from private.studio_v7_tasks where id=p_id and student=s for update;
 if t.id is null or t.started is null or t.submitted is not null or now()>least(t.closes,t.started+make_interval(mins=>t.minutes)) then raise exception 'Assignment unavailable or expired'; end if;
 if not coalesce(private.studio_v73_valid_answers(p_answers,t.questions),false) then raise exception 'Invalid answers'; end if;
 update private.studio_v7_tasks set draft=p_answers,draft_saved=now() where id=p_id returning draft_saved into t.draft_saved;return t.draft_saved;
end $$;
create or replace function public.studio_v7_start(p_token text,p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare s uuid:=private.studio_student_from_token(p_token); t private.studio_v7_tasks%rowtype;
begin
 update private.studio_v7_tasks set started=coalesce(started,now()) where id=p_id and student=s and submitted is null and now()>=opens and now()<closes and (started is null or now()<started+make_interval(mins=>minutes)) returning * into t;
 if t.id is null then raise exception 'Assignment unavailable or expired'; end if;
 return jsonb_build_object('title',t.title,'deadline',least(t.closes,t.started+make_interval(mins=>t.minutes)),'draft',t.draft,'draft_saved',t.draft_saved,'tf_rule',t.tf_rule,'questions',(select jsonb_agg(q-'answer'-'why' order by ord) from jsonb_array_elements(t.questions) with ordinality x(q,ord)));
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
 if q->>'type'<>'essay' then g:=g||jsonb_build_object(i::text,jsonb_build_object('score',case when q->>'type'='tf' and jsonb_typeof(a)='array' then (case when t.tf_rule='equal' then array[0,.25,.5,.75,1] else array[0,.1,.25,.5,1] end)[(select count(*)::integer+1 from generate_series(0,3) j where jsonb_typeof(a->j)='boolean' and a->j=q->'answer'->j)] when a=q->'answer' then 1 else 0 end,'comment','')); end if;
 i:=i+1;
 end loop;
 update private.studio_v7_tasks set answers=actual,grades=g,submitted=now() where id=p_id;
end $$;
create or replace function public.studio_v73_progress() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not public.studio_is_admin() then raise exception 'Admin required'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'student',s.full_name,'student_id',s.id,'title',t.title,'opens',t.opens,'closes',t.closes,'started',t.started,'submitted',t.submitted,'deadline',case when t.started is null then t.closes else least(t.closes,t.started+make_interval(mins=>t.minutes)) end,'saved',t.draft_saved,'count',jsonb_array_length(t.questions),'answered',(select count(*) from jsonb_each(coalesce(t.answers,t.draft)) x(k,v) where case jsonb_typeof(v) when 'array' then exists(select 1 from jsonb_array_elements(v) a where jsonb_typeof(a)='boolean') when 'object' then coalesce(v->>'text','')<>'' or coalesce(v->>'drive','')<>'' when 'string' then trim(v#>>'{}')<>'' else false end)) order by t.opens desc) from private.studio_v7_tasks t join private.studio_students s on s.id=t.student),'[]');
end $$;
revoke all on function public.studio_v73_assign(uuid[],uuid[],text,uuid[],text,timestamptz,timestamptz,integer,text,boolean,uuid),public.studio_v73_progress(),public.studio_v73_checkpoint(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.studio_v73_assign(uuid[],uuid[],text,uuid[],text,timestamptz,timestamptz,integer,text,boolean,uuid),public.studio_v73_progress() to authenticated;
grant execute on function public.studio_v73_checkpoint(text,uuid,jsonb) to anon,authenticated;

create or replace function public.studio_v73_update_class(p_id uuid,p_name text,p_grade integer,p_students uuid[]) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.studio_is_admin() then raise exception 'Admin required';end if;
 update public.studio_v73_classes set name=p_name,grade=p_grade where id=p_id;
 if not found then raise exception 'Class not found';end if;
 delete from public.studio_v73_members where class_id=p_id and not(student_id=any(coalesce(p_students,'{}')));
 insert into public.studio_v73_members select p_id,unnest(coalesce(p_students,'{}')) on conflict do nothing;
end $$;
create or replace function public.studio_v73_restore(p_questions jsonb,p_notes jsonb,p_translations jsonb) returns integer language plpgsql security definer set search_path='' as $$
declare q public.studio_questions%rowtype; n integer:=0; ids uuid[]:='{}'; item jsonb;
begin
 if not public.studio_is_admin() then raise exception 'Admin required';end if;
 if jsonb_typeof(p_questions)<>'array' or jsonb_array_length(p_questions)>50 then raise exception 'Invalid backup batch';end if;
 for item in select value from jsonb_array_elements(p_questions) loop
  q:=jsonb_populate_record(null::public.studio_questions,item);
  insert into public.studio_questions select q.* on conflict(id) do nothing;
  if found then ids:=array_append(ids,q.id);n:=n+1;end if;
 end loop;
 insert into public.studio_bank_notes select x.* from jsonb_populate_recordset(null::public.studio_bank_notes,p_notes) x where x.question_id=any(ids) on conflict do nothing;
 insert into public.studio_v7_translations select x.* from jsonb_populate_recordset(null::public.studio_v7_translations,p_translations) x where x.question_id=any(ids) on conflict do nothing;
 return n;
end $$;
revoke all on function public.studio_v73_update_class(uuid,text,integer,uuid[]),public.studio_v73_restore(jsonb,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.studio_v73_update_class(uuid,text,integer,uuid[]),public.studio_v73_restore(jsonb,jsonb,jsonb) to authenticated;
commit;
