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
const recordFilters={track:'',grade:'',topic:'',skill:''};
function historyPanel(){
  const names=new Map(catalogLeaves().map(l=>[l.id,l.name]));
  const route=r=>vmScopeRow({...r,...r.questions[0],language:r.language||r.questions[0]?.language}).track;
  const flat=history.flatMap(r=>r.questions.map(q=>({...q,track:route(r)})));
  const keys=['track','grade','topic','skill'];
  const value=(q,k)=>String(k==='skill'?q.catalog_id??'':q[k]??'');
  const matches=(q,n)=>keys.slice(0,n).every(k=>!recordFilters[k]||value(q,k)===recordFilters[k]);
  const filters=keys.map((k,i)=>{
    if(k==='grade'&&!['vn','hsg'].includes(recordFilters.track)){recordFilters.grade='';return '';}
    const values=[...new Set(flat.filter(q=>matches(q,i)).map(q=>value(q,k)).filter(Boolean))].sort();
    if(!values.includes(recordFilters[k]))recordFilters[k]=k==='track'?flat[0]?.track||'':'';
    return '<label>'+['Lộ trình','Lớp','Chương / chủ đề','Bài / kỹ năng'][i]+'<select data-record-filter="'+k+'">'+(k==='track'?'':'<option value="">Tất cả</option>')+values.map(v=>'<option value="'+esc(v)+'" '+(recordFilters[k]===v?'selected':'')+'>'+esc(k==='track'?(v==='sat'?'SAT':v==='hsg'?'HSG':v==='vietmath'?'VietMath':'THPT'):k==='skill'?names.get(v)||v:v)+'</option>').join('')+'</select></label>';
  }).join('');
  const rows=history.flatMap((r,i)=>r.questions.some(q=>matches({...q,track:route(r)},4))?[{r,i}]:[]);
  return '<h2>Kết quả đã lưu</h2><div class="bank-filters">'+filters+'</div><p>'+rows.length+' lượt làm phù hợp</p>'+rows.map(({r,i})=>'<p>'+btn((r.track==='sat'?'SAT Math':r.track==='hsg'?'HSG':route(r)==='vietmath'?'VietMath':'THPT')+' · '+(r.assignmentId?'Bài được giao · '+esc(r.title||''):r.mode==='quick'?'Luyện nhanh':'Thi thử')+' · '+new Date(r.date).toLocaleString('vi-VN')+' · '+accuracyText(r),'result:'+i)+'</p>').join('')+(rows.length?progressTable(rows.map(x=>x.r)):'');
}
async function studentRecords(){
  page='student';track='vn';
  if(!studentSession){await openStudent();return;}
  const req=++studentPageRequest,session=studentSession;
  draw(studentTabs('records')+'<p role="status">Đang tải kết quả…</p>');
  try{
    await loadCatalog();
    const all=[];
    for(let offset=0;;offset+=10){
      const rows=await studentRpc('studio_student_history',{p_token:session.token,p_offset:offset});
      if(page!=='student'||req!==studentPageRequest||session!==studentSession)return;
      all.push(...rows);if(rows.length<10)break;
    }
    history=[...new Map(all.map(x=>[x.attempt_id,x])).values()].map(x=>({...x.result,date:new Date(x.saved_at).getTime()}));
    draw('<h1>'+esc(session.name)+'</h1>'+studentTabs('records')+'<section class="panel" id="history-panel">'+historyPanel()+'</section>');
  }catch(e){
    if(page!=='student'||req!==studentPageRequest)return;
    if(e.code==='28000'){setStudentSession(null);history=[];await openStudent();return;}
    draw(studentTabs('records')+'<p>Không tải được lịch sử.</p>'+btn('Thử lại','records'));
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
  const answer=r.answers?.[i],display=a=>Array.isArray(a)?a.map((v,j)=>'abcd'[j]+') '+(v===true?'Đúng':v===false?'Sai':'—')).join(' / '):a??'—';
  const state=stateLabels[questionState(r,i,true)][0];
  popup('<h2>'+say('Câu ','Question ')+(i+1)+' / '+r.questions.length+'</h2><p>'+esc(state)+'</p><p>'+richText(q.q)+'</p>'+(/^data:image\/(?:png|jpeg|webp);base64,/.test(q.image||'')?'<img class="figure" src="'+esc(q.image)+'" alt="Hình câu hỏi">':'')+'<ol>'+[...(q.choices||[]),...(q.statements||[])].map(v=>'<li>'+richText(v)+'</li>').join('')+'</ol><p>'+say('Đã chọn','Your answer')+' · '+richText(display(answer))+'</p><p>'+say('Đáp án','Answer')+' · '+richText(display(q.answer))+'</p><p>'+richText(q.why)+'</p>');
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
    const title=(teacherTracks[route]||'Toán')+' · '+mode+(r.assignmentId&&r.title?' · '+r.title:'');
    const percent=teacherRecordPercent(r,info);
    const html='<article class="record-card"><button class="record-open" data-review-row="'+i+'" aria-expanded="false">'+
     '<span><strong>'+esc(title)+'</strong><small>Nộp '+teacherDate(x.saved_at)+' · '+r.questions.length+' câu</small></span>'+
     '<span class="record-score">'+(percent==null?'Chưa có điểm':'Điểm '+percent.toLocaleString('vi-VN')+'%')+'</span><span aria-hidden="true">⌄</span></button>'+
     '<div class="record-body" hidden></div></article>';
    rows.push({r,items,html,info});
   }
   if(batch.length<10||(!container&&!offset))break;
  }
  subjectScopes.delete(scopeName);
  host.historyData={rows,scopeName};
  host.innerHTML=(name?'<h3>Kết quả · '+esc(name)+'</h3>':'')+
   '<div class="record-filters"></div><p tabindex="-1" class="record-count" role="status"></p><div class="record-list"></div><div class="record-pages actions"></div>'+otherAttempts();
  if(container||offset)filterAdminResults(host);
  else{
   const list=host.querySelector('.record-list');
   list.innerHTML=rows.slice(0,3).map(x=>x.html).join('')||'Chưa có bài đã làm.';
   if(rows.length>3){
    const more=document.createElement('button');more.textContent='Xem thêm';more.className='record-more';
    more.onclick=()=>{more.remove();if(rows.length===10)showStudentRecords(id,1);else filterAdminResults(host);};list.after(more);
   }
  }
  host.onclick=e=>{
   if(!isAdmin)return;
   const b=e.target.closest('button');
   if(!b)return;
   const card=b.closest('.record-card');
   if(!card)return;
   const toggle=card.querySelector('[data-review-row]'),row=rows[Number(toggle.dataset.reviewRow)];
   if(b===toggle)showAdminReview(card,row);
   else if(b.hasAttribute('data-record-question'))inspectAnswer(row.r,Number(b.dataset.recordQuestion));
  };
 }catch{
  if(!host.isConnected||!isAdmin)return;
  host.innerHTML='<p role="alert">Chưa tải được bài đã làm.</p><button>Thử lại</button>';
  host.querySelector('button').onclick=()=>{if(!container)target.closest('li')?.querySelector('[aria-expanded]')?.setAttribute('aria-expanded','false');showStudentRecords(id,0,container,attempts);};
 }
}
function showAdminReview(card,{r,info}){
 const body=card.querySelector('.record-body'),button=card.querySelector('.record-open');
 body.hidden=!body.hidden;
 button.setAttribute('aria-expanded',String(!body.hidden));
 if(body.hidden||body.childElementCount)return;
 const a=resultAccuracy(r);
 const points=r.questions.reduce((s,q,i)=>q.type==='essay'?s:s+resultPoints(r,i),0);
 const total=r.questions.filter(q=>q.type!=='essay').length;
 const grade=r.track==='vn'&&r.mode!=='quick'&&!r.assignmentId?vnScore(r).toFixed(2)+' / '+(r.vnFormat===94?7:10):Number(points.toFixed(2))+' / '+total;
 body.innerHTML=(info?.started?'<p>Bắt đầu '+teacherDate(info.started)+'</p>':'')+
  (total?'<p>Điểm bài làm · '+grade.replace('.',',')+'</p>':'')+
  (total?'<p>Đúng hoàn toàn · '+a.correct+'/'+a.done+' câu đã trả lời</p>':'')+
  '<p>Chọn số câu để xem bài làm, đáp án và lời giải.</p>'+
  questionMap(r,true).replaceAll('data-go="inspect:','data-record-question="');
}
async function wordQuestionBlocks(file){return v8WordBlocks(file);}
