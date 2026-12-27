const portalRoutes={hsg:'/hsg',home:'/',intro:'/gioi-thieu',privacy:'/quyen-rieng-tu',skills:'/hoc-sinh/ky-nang',weekly:'/hoc-sinh/tuan','weekly-errors':'/hoc-sinh/on-tap',vn:'/thpt',vietmath:'/vietmath',sat:'/sat',student:'/hoc-sinh',records:'/hoc-sinh/ket-qua',admin:'/admin',questions:'/questions',exams:'/exams',teacher:'/teacher',analytics:'/analytics',practice:'/practice',studentwork:'/student'};
function navigatePath(action){
  const path=portalRoutes[action];
  if(path&&location.pathname!==path)window.history.pushState(null,'',path);
}
function enterPath(){
  const path=location.pathname.replace(/\/$/,'')||'/';
  return go(Object.keys(portalRoutes).find(k=>portalRoutes[k]===path)||'home');
}
function studentTabs(active){
  return '<nav class="student-tabs" aria-label="Học sinh">'+[['student','Luyện tập'],['records',say('Kết quả','Results')],['skills',say('Phân tích kỹ năng','Skill analysis')],['weekly',say('Kế hoạch tuần','Weekly plan')],['weekly-errors',say('Sổ lỗi sai','Review mistakes')]].map(([k,title])=>'<button data-go="'+k+'" '+(active===k?'aria-current="page"':'')+'>'+title+'</button>') .join('')+btn('Đăng xuất','student-logout')+'</nav>';
}
function canResume(r){
  if(!r)return false;
  if(r.studentId)return r.studentId===studentSession?.id;
  return r.mode==='quick';
}
async function verifyExam(){
  if(!studentSession){await go('student');return false;}
  const session=studentSession;
  try{
    const id=await studentRpc('studio_exam_session',{p_token:session.token});
    if(studentSession!==session)return false;
    if(id===session.id)return true;
    setStudentSession(null);history=[];await go('student');
    const status=document.querySelector('#student-status');if(status)status.textContent='Phiên đã hết hạn. Đăng nhập lại để thi thử.';
  }catch{alert('Không xác minh được phiên thi thử. Kiểm tra kết nối và thử lại.');}
  return false;
}
function recordRoute(r){
 const first=r.questions?.[0]||{};
 return vmScopeRow({...first,track:first.track||r.track,language:first.language||r.language}).track;
}
function recordDate(value){
 return value?new Date(value).toLocaleString('vi-VN',{dateStyle:'short',timeStyle:'short'}):'—';
}
function recordScored(r,q){
 return q.type!=='essay'&&!q.experimental&&!r.experimentalIds?.includes(q.id);
}
function recordMark(r){
 const scores=r.questions.flatMap((q,i)=>recordScored(r,q)&&Number.isFinite(r.scores?.[i])?[r.scores[i]]:[]);
 return scores.length?'Điểm '+(scores.reduce((a,b)=>a+b,0)*100/scores.length).toLocaleString('vi-VN',{maximumFractionDigits:1})+'%':'Chưa có điểm';
}
function recordList(host,rows,assigned){
 host.classList.add('record-history');
 const scopeName=assigned?'studentAssignments':'studentPractice';
 if(!host.historyData)subjectScopes.delete(scopeName);
 host.innerHTML='<div class="record-header">'+uiHeading(assigned?'Bài tập được giao':'Kết quả bài đã làm')+
  (assigned?'<button data-ws-refresh>↻ Làm mới</button>':'')+'</div>'+(assigned?assignmentFilter():'')+'<div class="record-filters"></div><p class="record-count" tabindex="-1" role="status"></p><div class="record-list"></div><div class="record-pages actions"></div>';
 if(assigned)host.querySelector('[data-assignment-kind]').onchange=()=>filterRecordRows(host);
 const list=host.querySelector('.record-list');
 host.historyData={scopeName,rows:rows.map(({r,title,route,stamp,status},i)=>{
  const items=r?.questions?.map(q=>({...q,track:route}))||[{track:route}];
  const html=recordCard(i,[trackLabels[route],title].filter(Boolean).join(' · '),stamp,status||recordMark(r));
  return {items,html,kind:rows[i].kind};
 })};
 filterRecordRows(host);
 list.onclick=e=>{
  const card=e.target.closest('.record-card');if(!card)return;
  const toggle=card.querySelector('.record-open'),row=rows[Number(toggle.dataset.reviewRow)];
  if(e.target.closest('[data-record-question]'))return inspectAnswer(row.r,Number(e.target.closest('[data-record-question]').dataset.recordQuestion));
  if(!toggle.contains(e.target))return;
  if(row.r)return toggleRecordReview(card,row);
  const body=card.querySelector('.record-body');
  body.hidden=!body.hidden;toggle.setAttribute('aria-expanded',String(!body.hidden));
  body.innerHTML=row.action;
 };
}
function joinSections(records){
 if(records.length===1)return records[0];
 const combined={...records[0],questions:[],answers:{},scores:{}};
 for(const r of records)for(const [i,q] of r.questions.entries()){
  const k=combined.questions.length;
  combined.questions.push({...q,reportAttempt:r.attemptId});combined.answers[k]=r.answers?.[i];combined.scores[k]=r.scores?.[i];
 }
 return combined;
}
async function studentAssignments(host,session){
 const args={p_token:session.token};
 const [timed,legacy,index]=await Promise.all([studentRpc('studio_v7_list',args),studentRpc('studio_v6_assignments',args),studentRpc('studio_assignment_index',args).catch(()=>null)]);
 if(!host.isConnected||studentSession!==session)return;
 const saved=await wsHistory(session).catch(()=>[]);

 if(!host.isConnected||studentSession!==session)return;
 const byId=new Map(),groups=new Map();
 for(const r of saved)if(r.assignmentId&&!byId.has(r.assignmentId))byId.set(r.assignmentId,r);
 for(const item of [...timed,...legacy.map(x=>({...x,legacy:true}))]){
  const root=index?.[item.id]?.root||item.id;
  if(!groups.has(root))groups.set(root,[]);
  groups.get(root).push(item);
 }
 const rows=[...groups.values()].map(items=>{
  items.sort((a,b)=>a.section_no-b.section_no);
  const first=items[0],meta=index?.[first.id],last=items.at(-1);
  const complete=first.legacy?first.done:items.length===(meta?.parts||items.length)&&items.every(t=>t.submitted);
  const records=items.map(t=>byId.get(t.id)).filter(Boolean);
  const r=complete&&records.length===items.length?joinSections(records):null;
  const route=meta?.track||first.track||(records[0]&&recordRoute(records[0]))||(first.kind==='sat_timed'?'sat':first.kind==='vn_timed'?'vn':'');
  const now=Date.parse(last.server_time)||Date.now();
  const status=complete?'Đã nộp':first.legacy?'Chưa làm':now<Date.parse(last.opens)?'Chưa mở':now>=Date.parse(last.closes)?'Hết hạn':last.started?'Đang làm':'Chưa làm';
  const action=complete?'<p>Chưa tải được chi tiết bài nộp.</p>':first.legacy?'<button data-ws-assignment="'+esc(first.id)+'">Làm bài</button>':timedTaskCard(last);
  const stamp=(meta?.count||first.count)+' câu'+(first.legacy?'':' · '+(first.total_minutes||first.minutes)+' phút · Hạn '+recordDate(first.closes))+
    (r?' · Nộp '+recordDate(last.submitted||r.date):'');
  return {r,kind:first.legacy||first.kind==='practice'?'practice':'timed',title:first.title,route,stamp,status:r?'':status,action,info:{started:first.started}};
 });
 host.innerHTML=(!index?'<p>Chưa tải đủ thông tin lộ trình. Em có thể làm mới danh sách.</p>':'')+'<div class="assigned-list panel"></div>';
 recordList(host.querySelector('.assigned-list'),rows,true);
 host.querySelector('[data-ws-refresh]').onclick=()=>document.querySelector('[data-ws-student=assignments]').click();
}
async function studentRecords(pane=null){
  page='student';track='vn';
  if(!studentSession){await openStudent();return;}
  const req=++studentPageRequest,session=studentSession;
  studyDraw(pane,'records','<p role="status">Đang tải kết quả…</p>');
  try{
    await loadCatalog();
    const seen=new Set(),records=[];
    let offset=0;
    if(page!=='student'||req!==studentPageRequest||session!==studentSession)return;
    studyDraw(pane,'records','<section class="panel" id="history-panel"><p role="status">Đang tải kết quả…</p></section>'+localBackup());
    const host=document.querySelector('#history-panel');
    async function more(){
      const button=host.querySelector('[data-more-history]');
      if(button){button.disabled=true;button.textContent='Đang tải…';}
      try{
        const rows=await studentRpc('studio_student_history',{p_token:session.token,p_offset:offset});
        if(!host.isConnected||page!=='student'||req!==studentPageRequest||session!==studentSession)return;
        offset+=rows.length;
        for(const x of rows){
          if(seen.has(x.attempt_id)||x.result.assignmentId||x.result.mode==='assignment')continue;
          seen.add(x.attempt_id);
          const r={...x.result,attemptId:x.attempt_id,date:new Date(x.saved_at).getTime()};
          records.push({r,route:recordRoute(r),title:r.mode==='quick'?'Luyện nhanh':'Thi thử',
            stamp:'Nộp '+recordDate(r.date)+' · '+r.questions.length+' câu',info:{started:r.started||r.start}});
        }
        history=records.map(x=>x.r);
        recordList(host,records,false);
        if(rows.length===10){
          const next=document.createElement('button');
          next.dataset.moreHistory='';next.textContent='Xem thêm';next.onclick=more;
          host.append(next);
          if(!records.length)host.querySelector('.record-list').textContent='Chưa thấy bài tự luyện trong các lượt vừa tải.';
        }
      }catch(e){
        if(!host.isConnected||req!==studentPageRequest||session!==studentSession)return;
        if(e.code==='28000'){setStudentSession(null);history=[];await openStudent();return;}
        if(!button)throw e;
        button.disabled=false;button.textContent='Chưa tải được · Thử lại';
      }
    }
    await more();
  }catch(e){
    if(page!=='student'||req!==studentPageRequest)return;
    if(e.code==='28000'){setStudentSession(null);history=[];await openStudent();return;}
    studyDraw(pane,'records','<p>Không tải được lịch sử.</p>'+btn('Thử lại','records')+localBackup());
  }
}
const stateLabels={pending:['Chờ chấm','Pending grading'],empty:['Chưa làm','Unanswered'],started:['Đang làm dở','Incomplete'],done:['Đã làm','Answered'],correct:['Đúng','Correct'],partial:['Đúng một phần','Partial credit'],wrong:['Sai','Incorrect']};
function questionState(r,i,review){
  const q=r.questions[i],a=r.answers?.[i];
  if(!answered(q,a))return 'empty';
  if(review&&q.type==='essay')return 'pending';
  if(review){const score=resultPoints(r,i);return score===1?'correct':score>0?'partial':'wrong';}
  return answerComplete(q,a,r.track)?'done':'started';
}
function questionMap(r,review=false){
  const moduleOnly=!review&&r.mode!=='assignment'&&r.track==='sat'&&r.mode!=='quick';
  const lo=moduleOnly?(r.module-1)*22:0,hi=moduleOnly?lo+22:r.questions.length;
  const label=k=>stateLabels[k][0];
  const buttons=r.questions.slice(lo,hi).map((q,j)=>{
    const i=lo+j,state=questionState(r,i,review),current=!review&&i===r.index;
    return '<button data-go="'+(review?'inspect:':'jump:')+i+'" class="number '+state+(current?' current':'')+(r.flags?.[i]?' marked':'')+'" '+(current?'aria-current="step"':'')+' aria-label="'+(j+1)+' · '+label(state)+'" title="'+label(state)+'">'+(j+1)+'</button>';
  }).join('');
  const legend=(review?['correct','partial','wrong','empty','pending']:['empty','started','done']).map(s=>'<span class="'+s+'">'+label(s)+'</span>').join('');
  const legendHtml='<p class="map-legend">'+(!review?'<span class="current">'+(r.track==='sat'?'Đang xem':'Đang xem')+'</span>':'')+legend+(!review?'<span class="map-marked">'+(r.track==='sat'?'Đánh dấu xem lại':'Đánh dấu xem lại')+'</span>':'')+'</p>';
  const heading=moduleOnly?'Phần '+r.module+' · Danh sách câu hỏi':r.track==='sat'?'Danh sách câu hỏi':'Danh sách câu hỏi';
  return '<nav class="question-map" aria-label="'+(r.track==='sat'?'Điều hướng câu hỏi':'Điều hướng câu hỏi')+'">'+(!review?'<header class="map-heading"><strong>'+heading+'</strong><button type="button" data-map-close aria-label="'+(r.track==='sat'?'Đóng danh sách câu hỏi':'Đóng danh sách câu hỏi')+'">×</button></header>'+legendHtml:'')+'<div class="map-numbers">'+buttons+'</div>'+(review?legendHtml:'')+'</nav>';
}
function inspectAnswer(r,i){
  const q=r?.questions[i];if(!q)return;
  const answer=r.answers?.[i],display=a=>Array.isArray(a)?a.map((v,j)=>'abcd'[j]+') '+(v===true?'Đúng':v===false?'Sai':'—')).join(' / '):typeof a==='object'&&a?a.text||a.drive||'—':a??'—';
  const state=stateLabels[questionState(r,i,true)][0];
  modal.reportResult=r;
  popup('<h2>'+say('Câu ','Question ')+(i+1)+' / '+r.questions.length+'</h2><p>'+esc(state)+'</p><p>'+richText(q.q)+'</p>'+(/^data:image\/(?:png|jpeg|webp);base64,/.test(q.image||'')?'<img class="figure" src="'+esc(q.image)+'" alt="Hình câu hỏi">':'')+'<ol>'+[...(q.choices||[]),...(q.statements||[])].map(v=>'<li>'+richText(v)+'</li>').join('')+'</ol><p>'+say('Đã chọn','Your answer')+' · '+richText(display(answer))+'</p><p>'+say('Đáp án','Answer')+' · '+richText(display(q.answer))+'</p><p>'+richText(q.why)+'</p>'+reportButton(r,i));
}
async function showStudentRecords(id,offset,container=null,attempts=[]){
 let target=container;
 if(!container&&isAdmin){
  const button=app.querySelector('[data-go="admin-records:'+id+':0"]'),li=button?.closest('li');
  if(!li)return;
  const close=!offset&&button.getAttribute('aria-expanded')==='true';
  app.querySelectorAll('[data-go^="admin-records:"]').forEach(b=>b.setAttribute('aria-expanded','false'));
  document.querySelector('#admin-records')?.remove();
  if(close)return;
  target=document.createElement('section');target.id='admin-records';li.append(target);
  button.setAttribute('aria-expanded','true');
 }
 if(!isAdmin||!target)return;
 if(!container)app.querySelectorAll('[data-go^="admin-records:"]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.go==='admin-records:'+id+':0')));
 const host=document.createElement('div');
 host.className='record-history';
 host.innerHTML='<p role="status">Đang tải bài đã làm…</p>';
 target.replaceChildren(host);
 const scopeName=container?'profileRecords':'adminRecords';
 const name=container?'':app.querySelector('[data-go="admin-records:'+id+':0"]')?.closest('li')?.querySelector('label')?.textContent.trim();
 const known=new Map(attempts.map(a=>[a.attempt_id,a]));
 function otherAttempts(){
  return known.size?'<details class="record-other"><summary>Lượt khác và bài chưa nộp ('+known.size+')</summary>'+
   [...known.values()].map(a=>'<p>Bắt đầu '+teacherDate(a.started)+' · '+(a.submitted?'Nộp '+teacherDate(a.submitted)+' · Điểm '+(a.score==null?'—':a.score+'%'):'Chưa nộp')+'</p>').join('')+'</details>':'';
 }
 try{
  const rows=[];
  for(let start=0;;start+=10){
   const batch=await studentRpc('studio_admin_student_history',{p_student:id,p_offset:start});
   if(!isAdmin||!host.isConnected)return;
   for(const x of batch){
    const r=x.result,info=known.get(x.attempt_id),i=rows.length;
    known.delete(x.attempt_id);
    const items=r.questions.map(q=>({...q,track:q.track||r.track,language:q.language||r.language}));
    const route=vmScopeRow(items[0]||r).track;
    const mode=r.assignmentId?'Bài được giao':r.mode==='quick'?'Luyện nhanh':'Thi thử';
    const title=(trackLabels[route]||'Toán')+' · '+mode+(r.assignmentId&&r.title?' · '+r.title:'');
    const percent=teacherRecordPercent(r,info);
    const html=recordCard(i,title,'Nộp '+teacherDate(x.saved_at)+' · '+r.questions.length+' câu',
     percent==null?'Chưa có điểm':'Điểm '+percent.toLocaleString('vi-VN')+'%');
    rows.push({r,items,html,info});
   }
   if(batch.length<10||(!container&&!offset))break;
  }
  subjectScopes.delete(scopeName);
  host.historyData={rows,scopeName};
  host.innerHTML=(name?'<h3>Kết quả · '+esc(name)+'</h3>':'')+
   '<div class="record-filters"></div><p tabindex="-1" class="record-count" role="status"></p><div class="record-list"></div><div class="record-pages actions"></div>'+otherAttempts();
  if(container||offset)filterRecordRows(host);
  else{
   const list=host.querySelector('.record-list');
   list.innerHTML=rows.slice(0,3).map(x=>x.html).join('')||'Chưa có bài đã làm.';
   if(rows.length>3){
    const more=document.createElement('button');more.textContent='Xem thêm';more.className='record-more';
    more.onclick=()=>{more.remove();if(rows.length===10)showStudentRecords(id,1);else filterRecordRows(host);};list.after(more);
   }
  }
  host.onclick=e=>{
   if(!isAdmin)return;
   const b=e.target.closest('button');
   if(!b)return;
   const card=b.closest('.record-card');
   if(!card)return;
   const toggle=card.querySelector('[data-review-row]'),row=rows[Number(toggle.dataset.reviewRow)];
   if(b===toggle)toggleRecordReview(card,row);
   else if(b.hasAttribute('data-record-question'))inspectAnswer(row.r,Number(b.dataset.recordQuestion));
  };
 }catch{
  if(!host.isConnected||!isAdmin)return;
  host.innerHTML='<p role="alert">Chưa tải được bài đã làm.</p><button>Thử lại</button>';
  host.querySelector('button').onclick=()=>{if(!container)target.closest('li')?.querySelector('[aria-expanded]')?.setAttribute('aria-expanded','false');showStudentRecords(id,0,container,attempts);};
 }
}
function toggleRecordReview(card,{r,info}){
 const body=card.querySelector('.record-body'),button=card.querySelector('.record-open');
 body.hidden=!body.hidden;
 button.setAttribute('aria-expanded',String(!body.hidden));
 if(body.hidden||body.childElementCount)return;
 const a=resultAccuracy(r);
 const points=r.questions.reduce((s,q,i)=>recordScored(r,q)?s+resultPoints(r,i):s,0);
 const total=r.questions.filter(q=>recordScored(r,q)).length;
 const grade=(r.track==='vn'||(r.track==='hsg'&&r.vnFormat))&&r.mode!=='quick'&&!r.assignmentId?vnScore(r).toFixed(2)+' / '+(r.vnFormat===94?7:10):Number(points.toFixed(2))+' / '+total;
 body.innerHTML=(info?.started?'<p>Bắt đầu '+recordDate(info.started)+'</p>':'')+
  (total?'<p>Điểm bài làm · '+grade.replace('.',',')+'</p>':'')+
  (total?'<p>Đúng hoàn toàn · '+a.correct+'/'+a.done+' câu đã trả lời</p>':'')+
  '<p>Chọn số câu để xem bài làm, đáp án và lời giải.</p>'+
  questionMap(r,true).replaceAll('data-go="inspect:','data-record-question="');
}
async function wordQuestionBlocks(file){return v8WordBlocks(file);}
