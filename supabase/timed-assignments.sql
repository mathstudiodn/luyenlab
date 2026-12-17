-- After v84, before journal.sql. Each module is a task, with an independent
-- server clock, checkpoint, score, and idempotent submission.
begin;
alter table private.studio_v7_tasks
  add column if not exists kind text not null default 'practice' check(kind in ('practice','vn_timed','sat_timed')),
  add column if not exists format_key text,
  add column if not exists blueprint_version text,
  add column if not exists sections jsonb not null default '[]',
  add column if not exists section_no integer not null default 1,
  add column if not exists custom boolean not null default false,
  add column if not exists previous_id uuid references private.studio_v7_tasks(id) on delete cascade,
  add column if not exists hard_questions jsonb,
  add column if not exists adaptive_cut integer;
create unique index if not exists studio_next_section on private.studio_v7_tasks(previous_id) where previous_id is not null;

create or replace function public.studio_timed_assign(p_students uuid[],p_classes uuid[],p_title text,p_ids uuid[],p_language text,p_opens timestamptz,p_closes timestamptz,p_minutes integer,p_tf_rule text,p_shuffle boolean,p_batch uuid,p_plan jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 report jsonb; t private.studio_v7_tasks%rowtype; parts jsonb:=p_plan->'sections';
 part jsonb; qs jsonb; pos integer; branch jsonb; first_id uuid; is_hard boolean;
begin
 if not public.studio_is_admin() then raise exception 'Admin required'; end if;
 if coalesce(p_plan->>'kind','') not in ('sat_timed','vn_timed')
   or coalesce(jsonb_array_length(parts),0) not between 1 and 2
   or (p_plan->>'kind'='vn_timed' and jsonb_array_length(parts)<>1)
   or array(select v::uuid from jsonb_array_elements(parts) with ordinality a(el,i)
     cross join lateral jsonb_array_elements_text(el->'ids') with ordinality b(v,j) order by i,j) is distinct from p_ids
   then raise exception 'Invalid sections'; end if;
 report:=public.studio_v73_assign(p_students,p_classes,p_title,p_ids,p_language,p_opens,p_closes,p_minutes,p_tf_rule,p_shuffle,p_batch);
 for t in select * from private.studio_v7_tasks where batch_id=p_batch and kind='practice' and started is null for update loop
  pos:=0; first_id:=t.id;
  for part in select value from jsonb_array_elements(parts) loop
   if (part->>'limit_sec')::int is distinct from p_minutes*60 or jsonb_array_length(part->'ids')<1 then raise exception 'Invalid section time or count'; end if;
   select jsonb_agg(q||jsonb_build_object('experimental',(part->'trials') ? (q->>'id')) order by i) into qs
    from jsonb_array_elements(t.questions) with ordinality a(q,i) where i>pos and i<=pos+jsonb_array_length(part->'ids');
   if pos=0 then
    update private.studio_v7_tasks set kind=p_plan->>'kind',format_key=p_plan->>'format_key',blueprint_version=p_plan->>'blueprint_version',
     sections=parts,section_no=(part->>'module')::int,questions=qs,custom=(p_plan->>'custom')::boolean where id=t.id;
   else
    branch:=null;is_hard:=jsonb_typeof(p_plan->'hard')='object';
    if is_hard then
     select jsonb_agg((to_jsonb(q.*)-'source'-'review_flags')||jsonb_build_object('experimental',(p_plan->'hard'->'trials') ? (q.id::text)) order by i)
      into branch from jsonb_array_elements_text(p_plan->'hard'->'ids') with ordinality a(v,i)
      join public.studio_questions q on q.id=v::uuid and q.status='published' and q.track='sat'
      where not ((parts->0->'ids') ? v);
     if jsonb_array_length(branch) is distinct from jsonb_array_length(qs) then raise exception 'Missing adaptive questions'; end if;
    end if;
    insert into private.studio_v7_tasks(student,title,questions,opens,closes,minutes,tf_rule,kind,format_key,blueprint_version,sections,section_no,custom,previous_id,hard_questions,adaptive_cut)
      values(t.student,t.title,qs,t.opens,t.closes,t.minutes,t.tf_rule,p_plan->>'kind',p_plan->>'format_key',p_plan->>'blueprint_version',parts,(part->>'module')::int,(p_plan->>'custom')::boolean,first_id,branch,(p_plan->>'cut')::int);
   end if;
   pos:=pos+jsonb_array_length(qs);
  end loop;
 end loop;
 return report;
end $$;

create or replace function public.studio_v7_start(p_token text,p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare s uuid:=private.studio_student_from_token(p_token); t private.studio_v7_tasks%rowtype;
begin
 update private.studio_v7_tasks set started=coalesce(started,now()) where id=p_id and student=s and submitted is null and now()>=opens and now()<closes
  and (previous_id is null or started is not null) and (started is null or now()<started+make_interval(mins=>minutes)) returning * into t;
 if t.id is null then raise exception 'Assignment unavailable or expired'; end if;
 return jsonb_build_object('title',t.title,'kind',t.kind,'section_no',t.section_no,'minutes',t.minutes,'started',t.started,'server_time',now(),
 'next_id',(select id from private.studio_v7_tasks where previous_id=t.id and student=s),
 'deadline',least(t.closes,t.started+make_interval(mins=>t.minutes)),'draft',t.draft,'draft_saved',t.draft_saved,'tf_rule',t.tf_rule,
 'questions',(select jsonb_agg(q-'answer'-'why'-'experimental' order by ord) from jsonb_array_elements(t.questions) with ordinality x(q,ord)));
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
 if q->>'type'<>'essay' and not coalesce((q->>'experimental')::boolean,false) then g:=g||jsonb_build_object(i::text,jsonb_build_object('score',private.studio_v81_score(q||jsonb_build_object('tf_rule',t.tf_rule),a),'comment','')); end if;
 i:=i+1;
 end loop;
 update private.studio_v7_tasks set answers=actual,grades=g,submitted=now() where id=p_id;

 -- Late finalization never buys extra time on module 2.
 update private.studio_v7_tasks set started=least(now(),t.started+make_interval(mins=>t.minutes)),
  questions=case when hard_questions is not null and
    (select count(*) from jsonb_each(g) item where (item.value->>'score')::numeric=1)>=adaptive_cut
    then hard_questions else questions end, hard_questions=null
 where previous_id=t.id and student=s and started is null;
end $$;
create or replace function public.studio_v7_list(p_token text) returns jsonb language plpgsql security definer set search_path='' as $$
declare s uuid:=private.studio_student_from_token(p_token); expired uuid;
begin
 if s is null then raise exception 'Session expired'; end if;
 -- Recover a closed tab. Only already saved server drafts can be finalized.
 for expired in select id from private.studio_v7_tasks where student=s and kind<>'practice' and started is not null and submitted is null
    and now()>least(closes,started+make_interval(mins=>minutes))+interval '5 seconds' loop
   perform public.studio_v7_submit(p_token,expired,'{}'::jsonb);
 end loop;
 return coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',title,'opens',opens,'closes',closes,'minutes',minutes,'submitted',submitted,'grades',grades,'started',started,
  'kind',kind,'section_no',section_no,'count',jsonb_array_length(questions),'custom',custom,'server_time',now(),
  'total_minutes',minutes*greatest(1,jsonb_array_length(sections))) order by opens desc, section_no)
  from private.studio_v7_tasks where student=s and (previous_id is null or started is not null)),'[]');
end $$;
create or replace function public.studio_v73_progress() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not public.studio_is_admin() then raise exception 'Admin required'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'student',s.full_name,'student_id',s.id,'title',t.title||case when t.kind='sat_timed' then ' · Module '||t.section_no else '' end,
 'elapsed',extract(epoch from least(t.submitted,t.closes,t.started+make_interval(mins=>t.minutes))-t.started),
 'credit',(select sum((value->>'score')::numeric) from jsonb_each(t.grades)),
 'scored',(select count(*) from jsonb_each(t.grades)),'opens',t.opens,'closes',t.closes,'started',t.started,'submitted',t.submitted,'deadline',case when t.started is null then t.closes else least(t.closes,t.started+make_interval(mins=>t.minutes)) end,'saved',t.draft_saved,'count',jsonb_array_length(t.questions),'answered',(select count(*) from jsonb_each(coalesce(t.answers,t.draft)) x(k,v) where case jsonb_typeof(v) when 'array' then exists(select 1 from jsonb_array_elements(v) a where jsonb_typeof(a)='boolean') when 'object' then coalesce(v->>'text','')<>'' or coalesce(v->>'drive','')<>'' when 'string' then trim(v#>>'{}')<>'' else false end)) order by t.opens desc) from private.studio_v7_tasks t join private.studio_students s on s.id=t.student),'[]');
end $$;
revoke all on function public.studio_timed_assign(uuid[],uuid[],text,uuid[],text,timestamptz,timestamptz,integer,text,boolean,uuid,jsonb), public.studio_v73_progress(), public.studio_v7_list(text), public.studio_v7_start(text,uuid), public.studio_v7_submit(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.studio_timed_assign(uuid[],uuid[],text,uuid[],text,timestamptz,timestamptz,integer,text,boolean,uuid,jsonb), public.studio_v73_progress() to authenticated;
grant execute on function public.studio_v7_list(text), public.studio_v7_start(text,uuid), public.studio_v7_submit(text,uuid,jsonb) to anon,authenticated;
commit;
