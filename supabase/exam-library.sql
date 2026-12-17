begin;
alter table private.studio_v7_tasks add column if not exists issued_at timestamptz;
-- Old assignments have no creation timestamp. Never substitute the opening date.
alter table private.studio_v7_tasks alter column issued_at set default now();
alter table private.studio_v6_exams add column if not exists settings jsonb not null default '{}';

create or replace function public.studio_exam_library(p_action text,p_id uuid default null,p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 t private.studio_v7_tasks%rowtype; second_part private.studio_v7_tasks%rowtype;
 targets uuid[]; person uuid; root uuid; result jsonb; qs jsonb;
 label text:=btrim(p_data->>'title'); opening timestamptz:=(p_data->>'opens')::timestamptz;
 closing timestamptz:=(p_data->>'closes')::timestamptz; duration int:=(p_data->>'minutes')::int;
begin
 if public.studio_is_admin() is not true then raise exception 'Chỉ giáo viên được quản lý đề'; end if;
 if p_action in ('save','edit') then
  if coalesce(length(label),0) not between 1 and 120 or duration is null or duration not between 1 and 300
    or opening is null or closing is null or closing<=opening then raise exception 'Kiểm tra tên đề, lịch và thời lượng';end if;
  if p_action='save' then
   if p_id is null then
    p_id:=public.studio_v6_save_exam(label,array(select jsonb_array_elements_text(p_data->'ids')::uuid));
   end if;
   update private.studio_v6_exams set title=label,settings=p_data-'ids' where id=p_id;
   if not found then raise exception 'Không tìm thấy đề';end if;
   return to_jsonb(p_id);
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_id::text,0));
  select array_agg(distinct s.id) into targets from private.studio_students s where
   (p_data->'student') ? s.id::text or exists(select from public.studio_v73_members m where m.student_id=s.id and (p_data->'classes') ? m.class_id::text);
  if coalesce(cardinality(targets),0) not between 1 and 300 then raise exception 'Chọn từ 1 đến 300 học sinh';end if;
  perform 1 from private.studio_v7_tasks a where coalesce(a.batch_id,a.id)=p_id or a.previous_id in
   (select id from private.studio_v7_tasks where coalesce(batch_id,id)=p_id) order by a.id for update;
  select * into t from private.studio_v7_tasks where previous_id is null and coalesce(batch_id,id)=p_id order by started nulls first limit 1;
  if not found then raise exception 'Không tìm thấy bài giao';end if;
  select * into second_part from private.studio_v7_tasks where previous_id=t.id;
  if second_part.id is not null and t.started is not null and exists(select from unnest(targets) u where not exists
    (select from private.studio_v7_tasks where coalesce(batch_id,id)=p_id and student=u)) then
    raise exception 'Hãy giao lượt mới vì tất cả học sinh đã mở đề hai phần';end if;
  if exists(select from private.studio_v7_tasks a where coalesce(a.batch_id,a.id)=p_id and
    (a.started is not null or a.submitted is not null or a.draft_saved is not null) and not (a.student=any(targets))) then
   raise exception 'Không thể bỏ học sinh đã bắt đầu làm bài';end if;
  if t.started is not null and (duration<>t.minutes or date_trunc('minute',opening)<>date_trunc('minute',t.opens) or date_trunc('minute',closing)<>date_trunc('minute',t.closes)) then
    raise exception 'Tất cả học sinh đã bắt đầu. Hãy tạo lượt giao mới để đổi lịch.';end if;
  if closing<=now() and (date_trunc('minute',closing)<>date_trunc('minute',t.closes) or date_trunc('minute',opening)<>date_trunc('minute',t.opens) or duration<>t.minutes) then raise exception 'Hạn nộp mới phải ở tương lai';end if;
  update private.studio_v7_tasks set batch_id=p_id where id=p_id and batch_id is null;
  foreach person in array targets loop
   if not exists(select from private.studio_v7_tasks where batch_id=p_id and student=person) then
    if closing<=now() then raise exception 'Hãy cập nhật hạn nộp trước khi thêm học sinh';end if;
    insert into private.studio_v7_tasks(student,title,questions,opens,closes,minutes,tf_rule,shuffle_mc,batch_id,kind,format_key,blueprint_version,sections,section_no,custom)
    values(person,label,t.questions,opening,closing,duration,t.tf_rule,t.shuffle_mc,p_id,t.kind,t.format_key,t.blueprint_version,t.sections,t.section_no,t.custom or duration<>t.minutes) returning id into root;
    if second_part.id is not null then
     insert into private.studio_v7_tasks(student,title,questions,opens,closes,minutes,tf_rule,kind,format_key,blueprint_version,sections,section_no,custom,previous_id,hard_questions,adaptive_cut)
     values(person,label,second_part.questions,opening,closing,duration,t.tf_rule,t.kind,t.format_key,t.blueprint_version,t.sections,second_part.section_no,t.custom or duration<>t.minutes,root,second_part.hard_questions,second_part.adaptive_cut);
    end if;
   end if;
  end loop;
  delete from private.studio_v7_tasks where batch_id=p_id and not(student=any(targets)) and started is null and submitted is null and draft_saved is null;
  update private.studio_v7_tasks a set title=label where a.batch_id=p_id or a.previous_id in (select id from private.studio_v7_tasks where batch_id=p_id);
  update private.studio_v7_tasks a set opens=opening,closes=closing,minutes=duration,custom=a.custom or duration<>a.minutes,
    sections=coalesce((select jsonb_agg(jsonb_set(v,'{limit_sec}',to_jsonb(duration*60)) order by i) from jsonb_array_elements(a.sections) with ordinality z(v,i)),'[]')
    where a.started is null and a.submitted is null and a.draft_saved is null and (a.batch_id=p_id or a.previous_id in
    (select id from private.studio_v7_tasks where batch_id=p_id and started is null));
  return to_jsonb(cardinality(targets));
 end if;
 if p_action='draft' then
  select to_jsonb(e) into result from private.studio_v6_exams e where id=p_id;
  return result;
 end if;
 if p_action='batch' then
  select * into t from private.studio_v7_tasks where previous_id is null and coalesce(batch_id,id)=p_id order by started nulls first limit 1;
  if not found then raise exception 'Không tìm thấy bài giao';end if;
  select questions into qs from private.studio_v7_tasks where previous_id=t.id;
  return jsonb_build_object('title',t.title,'questions',t.questions||coalesce(qs,'[]'),'track',t.questions->0->>'track',
    'kind',t.kind,'format_key',t.format_key,'parts',greatest(1,jsonb_array_length(t.sections)),'settings',jsonb_build_object('opens',t.opens,'closes',t.closes,'minutes',t.minutes,'tf_rule',t.tf_rule,'shuffle',t.shuffle_mc,
    'student',(select jsonb_agg(student) from private.studio_v7_tasks where coalesce(batch_id,id)=p_id)));
 end if;
 if p_action<>'list' or p_action is null then raise exception 'Thao tác không hợp lệ';end if;
 with tasks as (
  select coalesce(parent.batch_id,parent.id,a.batch_id,a.id) batch,a.*,s.full_name,
    (select sum((v->>'score')::numeric) from jsonb_each(a.grades) g(k,v)) points,
    (select count(*) from jsonb_each(a.grades) g where g.value->>'score' is not null) scored
  from private.studio_v7_tasks a left join private.studio_v7_tasks parent on parent.id=a.previous_id
  join private.studio_students s on s.id=a.student
 ), batches as (
  select batch id,min(title) title,min(issued_at) created_at,min(opens) opens,max(closes) closes,max(minutes) minutes,
   min(kind) kind,max(format_key) format_key,max(jsonb_array_length(questions)) count_per_part,count(distinct section_no) parts,
   jsonb_agg(jsonb_build_object('name',full_name,'part',section_no,'issued',issued_at,'opens',opens,'closes',closes,'minutes',minutes,
    'started',started,'submitted',submitted,'points',points,'scored',scored) order by full_name,student,section_no) results
  from tasks group by batch
 ), items as (
  select created_at,to_jsonb(b) item from batches b union all
  select created_at,jsonb_build_object('id',id,'title',title,'created_at',created_at,'count_per_part',jsonb_array_length(questions)/greatest(1,jsonb_array_length(settings->'plan'->'sections')),
    'parts',greatest(1,jsonb_array_length(settings->'plan'->'sections')),'plan_kind',settings->'plan'->>'kind','format_key',settings->'plan'->>'format_key','kind','draft','minutes',settings->>'minutes','opens',settings->>'opens','closes',settings->>'closes') from private.studio_v6_exams
 ) select coalesce(jsonb_agg(item order by created_at desc nulls last),'[]') into result from items;
 return result;
end $$;
revoke all on function public.studio_exam_library(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.studio_exam_library(text,uuid,jsonb) to authenticated;
commit;
