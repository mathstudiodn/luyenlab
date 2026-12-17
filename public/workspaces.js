// V6 workspace and practice tools. Existing bank/editor remain the source of truth.
const workspaceGroups=[
 ['questions','Quản lý câu hỏi','Ngân hàng câu hỏi',[['overview','Tổng quan'],['bank','Ngân hàng'],['v8library','Nguồn & bộ sưu tập'],['editor','Soạn câu hỏi'],['tex','Nhập TeX / Word'],['pdf','Nhập PDF'],['quality','Kiểm tra AI'],['catalog','Danh mục']]],
 ['exams','Quản lý đề','Thiết kế đề',[['examstudio','Tạo đề & giao bài'],['savedexams','Đề đã lưu']]],
 ['teacher','Quản lý lớp','Giảng dạy',[['students','Học sinh'],['classes','Lớp học & tiến độ'],['grading','Chấm bài tự luận']]],
 ['analytics','Kết quả học tập','Phân tích',[['analytics','Năng lực học sinh'],['v8quality','Chất lượng câu hỏi'],['coverage','Độ phủ'],['reports','Báo lỗi & chất lượng']]],
 ['admin','Quản trị','Quản trị',[['settings','Cài đặt AI'],['backup','Sao lưu ngân hàng']]]
];
const wsTabs=Object.fromEntries(workspaceGroups.flatMap(g=>g[3]));
function compactWorkspaceNav(){
  const groups=workspaceGroups.map(([,name,,tabs])=>{
    const options=tabs.map(([key,title])=>'<option value="'+key+'">'+title+'</option>');
    return '<optgroup label="'+name+'">'+options.join('')+'</optgroup>';
  });
  return '<select id="ws-page" aria-label="Chọn trang quản trị">'+groups.join('')+'</select>';
}
function workspaceNav(){const group=workspaceGroups.find(g=>g[3].some(t=>t[0]===adminView))||workspaceGroups[0];return '<aside class="ws-sidebar">'+compactWorkspaceNav()+'<label for="ws-switch">KHÔNG GIAN LÀM VIỆC</label><select id="ws-switch">'+workspaceGroups.map(g=>'<option value="'+g[0]+'" '+(g===group?'selected':'')+'>'+g[1]+'</option>').join('')+'</select><nav class="admin-nav" aria-label="Workspace">'+workspaceGroups.flatMap(g=>g[3].map(([k,l])=>'<button type="button" data-admin-tab="'+k+'" '+(g===group?'':'hidden')+'>'+l+'</button>')).join('')+'</nav></aside>';}
function syncWorkspace(key){const g=workspaceGroups.find(g=>g[3].some(t=>t[0]===key));if(!g)return;const select=document.querySelector('#ws-switch');if(select)select.value=g[0];const mobile=document.querySelector("#ws-page");if(mobile)mobile.value=key;app.querySelectorAll('.ws-sidebar [data-admin-tab]').forEach(b=>b.hidden=!g[3].some(t=>t[0]===b.dataset.adminTab));const heading=app.querySelector('#ws-title');if(heading)heading.textContent=g[1];}
function workspaceOverview(){
 const duplicates=bankDuplicates(),needs=bank.filter(q=>!q.catalog_id||(q.review_flags?.length||reviewFlags(q).length)).length;
 return '<h2>Ngân hàng câu hỏi</h2><p class="muted">Quản lý và kiểm duyệt chất lượng câu hỏi.</p><div class="ws-metrics">'+[['Tổng câu hỏi',bank.length],['Đang sử dụng',liveQuestions(true).length],['Cần kiểm tra',needs],['Nghi trùng lặp',duplicates.size]].map(([l,v])=>'<article><small>'+l+'</small><strong>'+v+'</strong></article>').join('')+'</div><div class="actions"><button data-admin-tab="editor" class="primary">Tạo câu hỏi</button><button data-admin-tab="tex">Nhập tài liệu</button></div><div class="ws-analysis-grid"><section class="panel"><h3>Phân bố câu hỏi</h3>'+learningScopes.filter(([k])=>!k.startsWith('en')).map(([k,l])=>{const n=bank.filter(q=>questionScope(q,{},catalogLeaves())===k).length;return '<div class="ws-skill"><span>'+l+'</span><strong>'+n+'</strong><progress max="'+Math.max(1,bank.length)+'" value="'+n+'"></progress></div>';}).join('')+'</section><section class="panel"><h3>Công việc cần xử lý</h3><button data-admin-tab="quality">Kiểm tra AI · '+needs+'</button></section></div>';
}
function canonicalQuestion(q){return String(q.q||'').normalize('NFC').replace(/\s+/g,' ').trim();}
function tokensQuestion(q){return new Set(String(q.q||'').normalize('NFC').toLowerCase().match(/[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu)||[]);}
function similarQuestion(a,b){if(canonicalQuestion(a)===canonicalQuestion(b))return 1;const x=tokensQuestion(a),y=tokensQuestion(b);let n=0;for(const k of x)if(y.has(k))n++;return n/(x.size+y.size-n||1);}
function qualityPanel(){return '<section class="panel"><h2>Kiểm tra đáp án và lời giải</h2><p>Gemini nhận xét độc lập; không sửa dữ liệu. Cần giáo viên xác nhận.</p><form id="ws-quality"><label>Câu hỏi <select name="id">'+optionsFor(bank,q=>q.id,q=>q.q.slice(0,75)+' · '+q.id.slice(-8))+'</select></label><button class="primary" '+(bank.length?'':'disabled')+'>Kiểm tra bằng AI</button></form><div id="ws-quality-result" role="status"></div></section>';}
let wsDraft=[],wsDraftTrack='',wsSavedId=null,wsDraftLanguage='vi';
function examStudio(){return '<section class="panel"><h2>Tạo đề luyện tập</h2><p>Chọn theo điều kiện hoặc nhập số câu theo từng mức độ. Không tự nới điều kiện nếu thiếu câu.</p>'+v73MatrixControls()+'<form id="ws-exam">'+assignmentOptions()+'<div class="ws-form-grid"><label>Lộ trình <select name="track"><option value="vn">THPT</option><option value="vietmath">VietMath</option><option value="sat">SAT Math</option></select></label><label>Ngôn ngữ đề<select name="examLanguage"><option value="vi">Gốc</option><option value="en">VietMath (đã duyệt)</option></select></label><label>Khối (THPT) <select name="grade"><option>10</option><option>11</option><option selected>12</option></select></label><label>Chương / chủ đề <select name="chapter"><option value="">Tất cả</option></select></label><label>Bài / kỹ năng <select name="leaf"><option value="">Tất cả</option>'+optionsFor(catalogLeaves(),l=>l.id,l=>l.path)+'</select></label><label>Loại <select name="type"><option value="">Tất cả</option><option value="mc">Trắc nghiệm</option><option value="tf">Đúng sai</option><option value="short">Trả lời ngắn</option><option value="essay">Tự luận</option></select></label><label>Chế độ <select name="mode"><option value="random">Ngẫu nhiên</option><option value="matrix">Ma trận độ khó một phạm vi</option><option value="multi">Ma trận nhiều bài / kỹ năng</option></select></label><label>Số câu ngẫu nhiên <input name="count" type="number" min="1" max="50" value="10" required></label>'+['Easy','Medium','Hard'].map(d=>'<label>'+difficultyLabel(d)+' <input name="'+d+'" type="number" min="0" max="50" value="3" required></label>').join('')+'</div><div id="ws-matrix" hidden><h3>Ma trận theo bài / kỹ năng và mức độ</h3><p>Mỗi ô là số câu nguyên vẹn; Đúng/Sai gồm 4 ý/câu. Không tự nới điều kiện.</p><div class="table-wrap"><table class="matrix-table"><thead><tr><th rowspan="2">TT</th><th rowspan="2">Chủ đề / Chương</th><th rowspan="2">Nội dung / Bài / kỹ năng</th><th colspan="3">Trắc nghiệm</th><th colspan="3">Đúng/Sai</th><th colspan="3">Trả lời ngắn</th><th colspan="3">Tự luận</th><th colspan="3">Tổng theo mức độ</th><th rowspan="2">Tổng câu</th><th rowspan="2">Tỉ lệ câu</th><th rowspan="2"></th></tr><tr><th>Biết</th><th>Hiểu</th><th>VD</th><th>Biết</th><th>Hiểu</th><th>VD</th><th>Biết</th><th>Hiểu</th><th>VD</th><th>Biết</th><th>Hiểu</th><th>VD</th><th>Biết</th><th>Hiểu</th><th>VD</th></tr></thead><tbody id="ws-matrix-rows"></tbody><tfoot><tr id="matrix-totals"></tr></tfoot></table></div><button type="button" data-ws-matrix-add>Thêm dòng</button><button type="button" data-v8-matrix-check>Kiểm tra nguồn câu</button><button type="button" data-v8-matrix-export>Xuất CSV ma trận</button><p id="v8-matrix-status" role="status"></p></div><button class="primary">Sinh đề</button></form><div id="ws-exam-result" role="status"></div></section>';}
function generateWorkspaceExam(pool,criteria){
if(criteria.mode==='multi'&&criteria.rows?.some(r=>Object.keys(r).some(k=>k.includes(':')))){
 const rows=criteria.rows, result=[];
 if(!rows.length||rows.some(r=>!r.leaf)||new Set(rows.map(r=>r.leaf)).size!==rows.length)throw Error('Chọn các bài/skill khác nhau.');
 const cells=rows.flatMap(r=>Object.entries(r).filter(([k])=>k.includes(':')).map(([k,n])=>({leaf:r.leaf,type:k.split(':')[0],difficulty:k.split(':')[1],n:Number(n)})));
 const total=cells.reduce((a,c)=>a+c.n,0);if(total<1||total>50||cells.some(c=>!Number.isInteger(c.n)||c.n<0))throw Error('Tổng ma trận phải từ 1–50 câu.');
 for(const c of cells.filter(c=>c.n)){try{result.push(...generateWorkspaceExam(pool.filter(q=>!result.some(x=>canonicalQuestion(x)===canonicalQuestion(q))),{...criteria,chapter:'',leaf:c.leaf,type:c.type,mode:'matrix',Easy:c.difficulty==='Easy'?c.n:0,Medium:c.difficulty==='Medium'?c.n:0,Hard:c.difficulty==='Hard'?c.n:0}));}catch(e){throw Error(c.leaf+' / '+c.type+' / '+c.difficulty+': '+e.message);}}return result;
}
if(criteria.mode==='multi'){
 const rows=criteria.rows||[];if(!rows.length||new Set(rows.map(r=>r.leaf)).size!==rows.length||rows.some(r=>!r.leaf))throw Error('Chọn các bài/skill khác nhau cho ma trận.');
 const count=rows.reduce((n,r)=>n+Number(r.Easy)+Number(r.Medium)+Number(r.Hard),0);if(!Number.isInteger(count)||count<1||count>50||rows.some(r=>['Easy','Medium','Hard'].some(k=>!Number.isInteger(Number(r[k]))||Number(r[k])<0)))throw Error('Tổng ma trận phải từ 1–50 câu.');
 let result=[];for(const row of rows){if(Number(row.Easy)+Number(row.Medium)+Number(row.Hard)===0)continue;result.push(...generateWorkspaceExam(pool.filter(q=>!result.some(x=>canonicalQuestion(x)===canonicalQuestion(q))),{...criteria,...row,mode:'matrix'}));}return result;
}
const eligible=pool.filter(q=>q.track===criteria.track&&(q.track==='sat'||q.grade===Number(criteria.grade))&&(!criteria.chapter||q.topic===criteria.chapter)&&(!criteria.leaf||q.catalog_id===criteria.leaf)&&(!criteria.type||q.type===criteria.type));const out=[],used=new Set();const quotas=criteria.mode==='matrix'?['Easy','Medium','Hard'].map(d=>[d,Number(criteria[d])]):[['',Number(criteria.count)]];if(quotas.some(([,n])=>!Number.isInteger(n)||n<0)||quotas.reduce((s,[,n])=>s+n,0)<1||quotas.reduce((s,[,n])=>s+n,0)>50)throw Error('Chọn tổng cộng 1–50 câu.');for(const [d,n] of quotas){const candidates=pick(eligible.filter(q=>!d||q.difficulty===d),eligible.length);let count=0;for(const q of candidates){if(count===n)break;const key=canonicalQuestion(q);if(!used.has(key)){out.push(q);used.add(key);count++;}}if(count<n)throw Error((d||'Ngân hàng')+' thiếu '+(n-count)+' câu khác nhau.');}return out;}
async function wsHistory(session){const rows=[];for(let i=0;;i+=10){const batch=await studentRpc('studio_student_history',{p_token:session.token,p_offset:i});rows.push(...batch.map(r=>({...r.result,date:r.saved_at||r.result.date})));if(batch.length<10)return rows;}}
function mastery(records){return skillGroups(records).map(g=>({...g,score:Math.round((g.correct+2)/(g.total+4)*100)}));}
function adaptivePick(pool,records,count=10){const groups=new Map(mastery(records).map(g=>[g.id,g.score]));return [...new Map(pool.map(q=>[canonicalQuestion(q),q])).values()].map(q=>{const score=groups.get(q.catalog_id||q.track+' / '+q.topic)??50;const target=score<45?'Easy':score<75?'Medium':'Hard';return {q,rank:100-score+(q.difficulty===target?20:0)+Math.random()*8};}).sort((a,b)=>b.rank-a.rank).slice(0,count).map(x=>x.q);}
function savedExamsPanel(){return '<section class="panel"><h2>Đề đã lưu và bài đã giao</h2><button data-ws-load-exams>Tải danh sách</button><div id="ws-saved-exams" role="status"></div></section>';}
function analyticsPanel(){return '<section class="panel"><h2>Năng lực học sinh</h2><div id="ws-analytics"></div></section>';}
function masteryHtml(records){const groups=mastery(records);return '<p>'+records.length+' lượt làm · Ước lượng năng lực có làm trơn, không phải điểm SAT chính thức.</p>'+groups.map(g=>'<div class="ws-skill"><span>'+esc(uiTopic(g.label))+' · '+g.correct+'/'+g.total+' đúng</span><strong>'+g.score+'%</strong><progress max="100" value="'+g.score+'"></progress></div>').join('')+(groups.length?'':'<p>Chưa có dữ liệu.</p>');}
function studentWorkspace(){return '<section class="panel ws-student"><h2>Không gian học tập</h2><nav class="student-tabs" aria-label="Theo dõi học tập">'+btn('Kết quả','records')+btn('Phân tích kỹ năng','skills')+btn('Kế hoạch tuần','weekly')+btn('Sổ lỗi sai','weekly-errors')+'</nav><p id="weekly-due" role="status"></p><div class="actions"><button data-v8-study="diagnostic">Chẩn đoán đầu vào</button><button data-v8-study="plan">Lộ trình cá nhân</button><button data-ws-student="adaptive" aria-pressed="false">Luyện tập thích ứng</button><button data-ws-student="assignments" aria-pressed="false">Bài tập được giao</button><button data-ws-student="mastery" aria-pressed="false">Năng lực của tôi</button><button data-v7-student="english">VietMath</button><button data-v7-student="timed">Bài tập có thời gian</button><button data-v73-export-local>Xuất bài làm lưu trên máy</button></div><div id="ws-student-output" role="status"></div></section>';}
async function wsRpc(name,args){return studentRpc(name,args);}
document.addEventListener('change',e=>{if(e.target.id==='ws-page'&&isAdmin)showAdminView(e.target.value);if(e.target.id==='ws-switch'&&isAdmin){const g=workspaceGroups.find(g=>g[0]===e.target.value);if(g)showAdminView(g[3][0][0]);}});
document.addEventListener('submit',async e=>{const f=e.target;if(!['ws-quality','ws-exam','ws-assign'].includes(f.id)||!isAdmin)return;e.preventDefault();const input=Object.fromEntries(new FormData(f));const b=e.submitter||f.querySelector('button');if(b.disabled)return;b.disabled=true;let host=document.querySelector(({ 'ws-quality':'#ws-quality-result','ws-exam':'#ws-exam-result','ws-assign':'#ws-assign-status'})[f.id]);try{
 if(f.id==='ws-quality'){if(!aiEnabled())throw Error('AI đang tắt.');const q=bank.find(q=>q.id===input.id);if(!q)throw Error('Chưa chọn câu.');host.textContent='Đang kiểm tra…';const {data}=await db.auth.getSession();const res=await fetch('/api/review-question',{method:'POST',headers:{authorization:'Bearer '+data.session.access_token,'content-type':'application/json'},body:JSON.stringify({id:q.id})});const r=await aiReadResponse(res);host.textContent=r.review+aiModelInfo(r);
 }else if(f.id==='ws-exam'){wsDraft=[];wsSavedId=null;if(input.kind!=='practice')input.track=f.elements.track.value;if(input.track==='vietmath'){input.track='vn';input.examLanguage='en';}input.rows=[...f.querySelectorAll('.ws-matrix-row')].map(row=>Object.fromEntries([...row.querySelectorAll('[data-matrix-field]')].map(el=>[el.dataset.matrixField,el.value])));let pool=scopeEligibleBank(bank).filter(q=>q.status==='published');wsDraftLanguage=input.track==='vn'&&input.examLanguage==='en'?'en':'vi';if(wsDraftLanguage==='en'){await v8LoadTranslations();pool=v8TranslatedPool(pool);}else pool=pool.filter(q=>!q.vietmath);const plan=input.kind==='practice'?null:timedPlan(pool,input);wsDraft=plan?plan.sections.flatMap(s=>s.questions):generateWorkspaceExam(pool,input);wsDraftTrack=input.track;await renderDraft(host,plan);
 }else if(f.dataset.edit){
   if(!confirm('Lưu lịch và danh sách mới? Học sinh bị bỏ chọn sẽ mất bài chưa mở. Bài đã bắt đầu được giữ nguyên.'))return;
   const count=await libraryRpc('edit',f.dataset.edit,paperData(f));
   showAdminView('savedexams');
   document.querySelector('#ws-saved-exams').insertAdjacentHTML('beforebegin','<p role="status">Đã cập nhật bài giao cho '+count+' học sinh.</p>');
 }else{if(!wsDraft.length)throw Error('Sinh đề trước.');if((!f.elements.student.selectedOptions.length&&!f.elements.classes.selectedOptions.length)||new Date(input.closes)<=new Date(input.opens)||new Date(input.closes)<=new Date())throw Error('Kiểm tra học sinh và thời gian giao bài.');const recipients=new FormData(f);const payload={p_students:recipients.getAll('student'),p_classes:recipients.getAll('classes'),p_title:input.title,p_ids:wsDraft.map(q=>q.id),p_language:input.language,p_opens:new Date(input.opens).toISOString(),p_closes:new Date(input.closes).toISOString(),p_minutes:Number(input.minutes),p_tf_rule:input.tf_rule,p_shuffle:recipients.has('shuffle')};const args=f.timedPlan?timedPayload(f.timedPlan,payload,!!input.custom):payload;const signature=JSON.stringify(args);if(f.dataset.batchSignature!==signature){f.dataset.batchSignature=signature;f.dataset.batchId=crypto.randomUUID();}const result=await wsRpc(f.timedPlan?'studio_timed_assign':'studio_v73_assign',{...args,p_batch:f.dataset.batchId});f.dataset.edit=result.batch;
 f.querySelector('button.primary').textContent='Lưu thay đổi';
 f.querySelector('[data-ws-save-exam]')?.remove();
 f.querySelector('[data-delete-paper]')?.remove();
 f.querySelector('.actions').insertAdjacentHTML('beforeend',deletePaperButton(result.batch,'batch'));
 for(const field of [f.elements.language,f.elements.tf_rule,f.elements.shuffle])field.closest('label').hidden=true;
 host.textContent='Đã giao cho '+result.count+' học sinh. Xem kết quả trong Đề đã lưu.';}
}catch(err){if(host)host.textContent=err.message||'Không xử lý được yêu cầu.';}finally{b.disabled=false;}});
let wsAnalyticsRequest=0,wsStudentRequest=0;
document.addEventListener('click',async e=>{const b=e.target.closest('[data-ws-student],[data-ws-analytics],[data-ws-assignment],[data-ws-student-id]');if(!b)return;b.disabled=true;const host=document.querySelector(b.hasAttribute('data-ws-student')||b.hasAttribute('data-ws-assignment')?'#ws-student-output':'#ws-analytics');if(!host){b.disabled=false;return;}try{
 if(b.hasAttribute('data-ws-analytics')&&isAdmin){++wsAnalyticsRequest;await rosterView(host,true);}
 else if(b.dataset.wsStudentId&&isAdmin){const req=++wsAnalyticsRequest;host.querySelectorAll('[data-ws-student-id]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));host.querySelector('#ws-person-name').textContent='Học sinh đang chọn: '+b.textContent;host.querySelector('#ws-person').textContent='Đang tải…';const records=[];for(let i=0;;i+=10){const batch=await wsRpc('studio_admin_student_history',{p_student:b.dataset.wsStudentId,p_offset:i});records.push(...batch.map(r=>({...r.result,date:r.saved_at||r.result.date})));if(batch.length<10)break;}if(req===wsAnalyticsRequest&&host.isConnected&&isAdmin)scopedProfile(host.querySelector('#ws-person'),records);}
 else if(studentSession&&!isAdmin){const s=studentSession,req=++wsStudentRequest;if(b.dataset.wsStudent){document.querySelectorAll('[data-ws-student],[data-v7-student],[data-v8-study]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));host.textContent='Đang tải…';}if(b.dataset.wsStudent==='assignments'){const lists=await Promise.allSettled([wsRpc('studio_v6_assignments',{p_token:s.token}),wsRpc('studio_v7_list',{p_token:s.token})]);if(s!==studentSession||req!==wsStudentRequest)return;const old=lists[0].status==='fulfilled'?lists[0].value:[],timed=lists[1].status==='fulfilled'?lists[1].value:[];host.innerHTML='<button data-ws-refresh>↻ Làm mới</button>'+lists.filter(x=>x.status==='rejected').map(x=>'<p role="alert">Không tải được một nguồn bài tập: '+esc(x.reason?.message||'Lỗi kết nối')+'</p>').join('')+timed.filter(recentHomework).map(timedTaskCard).join('')+old.map(r=>'<article class="ws-hit"><strong>'+esc(r.title)+'</strong><p>'+r.count+' câu · '+(r.done?'Đã làm':'Chưa làm')+'</p><button data-ws-assignment="'+esc(r.id)+'">Luyện tập</button></article>').join('')+(!old.length&&!timed.some(recentHomework)&&lists.every(x=>x.status==='fulfilled')?'<p>Chưa có bài tập.</p>':'');host.querySelector('[data-ws-refresh]').onclick=()=>document.querySelector('[data-ws-student=assignments]').click();}

 else if(b.dataset.wsAssignment){const r=await wsRpc('studio_v6_assignment',{p_token:s.token,p_id:b.dataset.wsAssignment});if(s!==studentSession||req!==wsStudentRequest)return;const previousTrack=track;track=r.track;beginQuick(r.questions);if(run?.questions!==r.questions)track=previousTrack;if(run?.questions===r.questions){run.assignmentId=b.dataset.wsAssignment;persist();}}
 else{const records=await wsHistory(s);if(s!==studentSession||req!==wsStudentRequest)return;if(['mastery','mistakes'].includes(b.dataset.wsStudent))scopedProfile(host,records,'sat',b.dataset.wsStudent);else{await loadBank();await v8LoadTranslations();if(s!==studentSession||req!==wsStudentRequest||!host.isConnected)return;host.innerHTML='<p>Chọn lộ trình thích ứng:</p><div class="scope-tabs">'+learningScopes.map(([k,l])=>'<button data-ws-adaptive="'+k+'">'+esc(l)+'</button>').join('')+'</div>';host.querySelectorAll('[data-ws-adaptive]').forEach(x=>x.onclick=()=>{if(s!==studentSession||req!==wsStudentRequest)return;const scope=x.dataset.wsAdaptive,previous=track;track=scope==='sat'?'sat':'vn';const pool=(scope.startsWith('en')?v8TranslatedPool(liveQuestions(true)):liveQuestions()).filter(q=>questionScope(q,{},catalogLeaves())===scope);const scoped=scopeEvidence(records,scope).map(r=>({track,questions:r.samples.map(x=>x.q),answers:Object.fromEntries(r.samples.map((x,i)=>[i,x.a]))}));const chosen=adaptivePick(pool,scoped);if(!chosen.length){track=previous;host.textContent='Chưa có câu hỏi phù hợp.';return;}orgBeginScoped(chosen,previous);});}}}
}catch(err){host.textContent=err.message||'Không tải được dữ liệu.';}finally{b.disabled=false;}});

const matrixTypes=['mc','tf','short','essay'],matrixLevels=['Easy','Medium','Hard'];
function wsExamSync(f,reset=false){
 if(!f)return;syncAssignment(f);const e=f.elements,satMode=e.track.value==='sat',mode=e.mode.value;
 const english=e.track.value==='vietmath';
 if(e.examLanguage){e.examLanguage.closest('label').hidden=true;e.examLanguage.value=english?'en':'vi';}e.grade.disabled=satMode;e.grade.closest('label').hidden=satMode;
 const leaves=catalogLeaves().filter(l=>l.track===(english?'vn':e.track.value)&&(satMode||String(l.grade)===e.grade.value));
 function replace(s,html){const old=s.value;s.innerHTML=html;if([...s.options].some(o=>o.value===old))s.value=old;}
 replace(e.chapter,'<option value="">Tất cả</option>'+optionsFor([...new Set(leaves.map(l=>l.topic))],x=>x,x=>x));
 replace(e.leaf,'<option value="">Tất cả</option>'+optionsFor(leaves.filter(l=>!e.chapter.value||l.topic===e.chapter.value),l=>l.id,l=>l.path));
 for(const o of e.type.options)o.hidden=satMode&&['tf','essay'].includes(o.value);
 if(e.type.selectedOptions[0]?.hidden)e.type.value='';
 for(const n of ['count','Easy','Medium','Hard','chapter','leaf','type']){const hide=n==='count'?mode!=='random':matrixLevels.includes(n)?mode!=='matrix':mode==='multi';e[n].closest('label').hidden=hide;e[n].disabled=hide;}
 const panel=f.querySelector('#ws-matrix');panel.hidden=mode!=='multi';
 syncAssignment(f);if(reset)f.querySelector('#ws-matrix-rows').innerHTML='';
 if(!panel.hidden&&!f.querySelector('.ws-matrix-row'))matrixRow();
 matrixTotals();
}
function matrixRow(){const host=document.querySelector('#ws-matrix-rows'),f=host?.closest('form');if(!host||host.children.length>=20)return;const satMode=f.elements.track.value==='sat',leaves=catalogLeaves().filter(l=>l.track===(satMode?'sat':'vn')&&(satMode||String(l.grade)===f.elements.grade.value));host.insertAdjacentHTML('beforeend','<tr class="ws-matrix-row"><td data-row-index></td><td data-row-chapter>—</td><td><select data-matrix-field="leaf"><option value="">Chọn bài</option>'+optionsFor(leaves,l=>l.id,l=>l.path)+'</select></td>'+matrixTypes.flatMap(t=>matrixLevels.map(d=>'<td><input aria-label="'+t+' '+d+'" data-matrix-field="'+t+':'+d+'" type="number" min="0" max="50" value="0" '+(satMode&&['tf','essay'].includes(t)?'readonly':'')+'></td>')).join('')+'<td data-row-level>0</td><td data-row-level>0</td><td data-row-level>0</td><td data-row-total>0</td><td data-row-percent>—</td><td><button type="button" data-ws-matrix-remove aria-label="Xóa dòng">×</button></td></tr>');matrixTotals();}
function matrixTotals(){const target=document.querySelector('#matrix-totals');if(!target)return;const sums=Array(12).fill(0),rows=[...document.querySelectorAll('.ws-matrix-row')],levels=a=>[0,1,2].map(i=>a.reduce((n,v,j)=>n+(j%3===i?v:0),0));const leaves=target.closest('form')?.elements.track.value==='vietmath'?vmCatalog():catalogLeaves();rows.forEach((r,i)=>{let n=0;const vals=[];r.querySelectorAll('input').forEach((x,j)=>{const v=Number(x.value)||0;sums[j]+=v;vals.push(v);n+=v;});r.querySelector('[data-row-index]').textContent=i+1;r.querySelector('[data-row-chapter]').textContent=leaves.find(l=>l.id===r.querySelector('select').value)?.topic||'—';r.querySelectorAll('[data-row-level]').forEach((el,j)=>el.textContent=levels(vals)[j]);r.querySelector('[data-row-total]').textContent=n;});const total=sums.reduce((a,b)=>a+b,0);rows.forEach(r=>r.querySelector('[data-row-percent]').textContent=total?(Number(r.querySelector('[data-row-total]').textContent)/total*100).toFixed(1)+'%':'—');target.innerHTML='<th colspan="3">Tổng số câu</th>'+sums.map(n=>'<td>'+n+'</td>').join('')+levels(sums).map(n=>'<th>'+n+'</th>').join('')+'<th>'+total+'</th><th>'+(total?'100%':'—')+'</th><td></td>';}
document.addEventListener('change',e=>{if(e.target.matches('.ws-matrix-row select')){matrixTotals();return;}if(e.target.matches('#ws-exam select'))wsExamSync(e.target.form,['track','grade'].includes(e.target.name));});
document.addEventListener('input',e=>{if(e.target.matches('.ws-matrix-row input'))matrixTotals();});
document.addEventListener('click',e=>{if(e.target.closest('[data-ws-matrix-add]'))matrixRow();const b=e.target.closest('[data-ws-matrix-remove]');if(b){b.closest('.ws-matrix-row').remove();matrixTotals();}});
function draftListHtml(){return '<div class="ws-analysis-grid"><section><ol class="ws-draft-list">'+wsDraft.map((q,i)=>'<li><p>'+richText(q.q)+'</p><small>'+esc(uiTopic(q.topic))+' · '+esc(difficultyLabel(q.difficulty))+'</small><div class="actions"><button data-draft-preview="'+i+'">Xem trước</button>'+(!wsSavedId?'<button data-draft-up="'+i+'" '+(i===0?'disabled':'')+'>↑</button><button data-draft-down="'+i+'" '+(i===wsDraft.length-1?'disabled':'')+'>↓</button><button data-draft-replace="'+i+'">Thay câu</button>':'')+'</div></li>').join('')+'</ol></section><section class="panel"><h3>Cấu trúc đề</h3>'+['Easy','Medium','Hard'].map(d=>'<p>'+difficultyLabel(d)+' · '+wsDraft.filter(q=>q.difficulty===d).length+' câu</p>').join('')+'</section></div>';}
document.addEventListener('click',e=>{const b=e.target.closest('[data-draft-preview],[data-draft-up],[data-draft-down],[data-draft-replace]');if(!b||!isAdmin)return;const i=Number(b.dataset.draftPreview??b.dataset.draftUp??b.dataset.draftDown??b.dataset.draftReplace),q=wsDraft[i];if(!q)return;if(b.hasAttribute('data-draft-preview')){fullPreview(q);return;}if(wsSavedId)return;if(b.hasAttribute('data-draft-replace')){const pool=(wsDraftLanguage==='en'?v8TranslatedPool(bank):bank.filter(x=>!x.vietmath)).filter(x=>x.status==='published'&&x.track===q.track&&x.grade===q.grade&&x.catalog_id===q.catalog_id&&x.topic===q.topic&&x.type===q.type&&x.difficulty===q.difficulty&&!wsDraft.some(y=>canonicalQuestion(y)===canonicalQuestion(x)));if(!pool.length){alert('Không còn câu tương đương trong ngân hàng.');return;}wsDraft[i]=pick(pool,1)[0];}else{const j=i+(b.hasAttribute('data-draft-up')?-1:1);if(j<0||j>=wsDraft.length)return;[wsDraft[i],wsDraft[j]]=[wsDraft[j],wsDraft[i]];}const host=document.querySelector('#ws-draft-list');if(host){host.innerHTML=draftListHtml();window.MathJax?.typesetPromise?.([host]).catch(()=>{});}});

function timedTaskCard(r){const now=Date.parse(r.server_time)||Date.now(),opens=Date.parse(r.opens),closes=Date.parse(r.closes),deadline=r.started?Math.min(closes,Date.parse(r.started)+r.minutes*60000):closes;const status=r.submitted?'Đã nộp':now<opens?'Chưa đến giờ mở':now>=deadline?'Đã hết hạn':r.started?'Đang làm':'Có thể làm';return '<article class="ws-hit"><h3>'+esc(r.title)+'</h3><p>'+(r.kind==='sat_timed'?'SAT Math · Phần '+Number(r.section_no):r.kind==='vn_timed'?'THPT':'Luyện tập')+(r.custom?' · Khác đề thật':'')+(r.count?' · '+Number(r.count)+' câu':'')+'</p><p>'+new Date(opens).toLocaleString('vi-VN')+' – '+new Date(closes).toLocaleString('vi-VN')+' · '+r.minutes+' phút</p><p>'+status+'</p>'+(r.submitted?Object.entries(r.grades||{}).map(([i,g])=>'<p>Câu '+(Number(i)+1)+': '+g.score+'/1 '+esc(g.comment||'')+'</p>').join(''):'<button data-v7-start="'+esc(r.id)+'" data-confirm-minutes="'+(r.started?0:Number(r.total_minutes||r.minutes))+'" '+(now<opens||now>=deadline?'disabled':'')+'>Bắt đầu / tiếp tục</button>')+'</article>';}

async function printPracticePaper(button){
  if(!isAdmin||!wsDraft.length||button.disabled)return;
  const paper=document.createElement('article');
  paper.id='print-paper';
  button.disabled=true;
  try{
    const title=document.querySelector('#ws-assign [name=title]')?.value.trim()||'TMath';
    paper.innerHTML='<h1>'+esc(title)+'</h1>'+wsDraft.map((q,i)=>{
      const choices=q.type==='tf'?q.statements:q.type==='mc'?q.choices:[];
      return '<section><strong>'+(wsDraftLanguage==='en'||q.track==='sat'?'Câu ':'Câu ')+(i+1)+'. </strong>'+
        richText(q.q)+questionFigure(q)+(choices.length?'<ol type="'+(q.type==='tf'?'a':'A')+'">'+
        choices.map(c=>'<li>'+richText(c)+'</li>').join('')+'</ol>':'<p>__________________________</p>')+'</section>';
    }).join('');
    document.body.append(paper);
    if(!window.MathJax?.typesetPromise)throw Error('Công thức chưa sẵn sàng. Vui lòng thử lại.');
    await window.MathJax.typesetPromise([paper]);
    await Promise.all([...paper.querySelectorAll('img')].map(img=>img.decode()));
    await document.fonts.ready;
    if(button.isConnected&&isAdmin)window.print();
  }catch(error){alert('Không thể in đủ đề. '+error.message);}
  finally{window.MathJax?.typesetClear?.([paper]);paper.remove();button.disabled=false;}
}
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-print-draft]');
  if(button)void printPracticePaper(button);
});

function recentHomework(r){
 const closes=Date.parse(r.closes);
 return !Number.isFinite(closes)||(Date.parse(r.server_time)||Date.now())-closes<=7*86400000;
}
function homeworkCard(r){
 const now=Date.parse(r.server_time)||Date.now(),open=Date.parse(r.opens),close=Date.parse(r.closes);
 const end=r.started?Math.min(close,Date.parse(r.started)+r.minutes*60000):close;
 const age=now-Date.parse(r.issued_at),fresh=age>=0&&age<86400000;
 const [tone,label]=r.submitted||r.done?['done','Đã làm']:end<=now?['closed','Đã hết hạn']:
   end-now<=86400000?['soon','Sắp hết hạn']:r.started?['active','Đang làm']:fresh?['new','Mới giao']:open>now?['closed','Chưa mở']:['active','Chưa làm'];
 const time=t=>new Date(t).toLocaleString('vi-VN',{dateStyle:'short',timeStyle:'short'});
 const action=r.legacy?'<button data-ws-assignment="'+esc(r.id)+'">Luyện tập</button>':
   r.submitted||end<=now?'':open>now?'<small>Mở lúc '+time(open)+'</small>':
   '<button class="primary" data-v7-start="'+esc(r.id)+'" data-confirm-minutes="'+(r.started?0:Number(r.total_minutes||r.minutes))+'">'+(r.started?'Tiếp tục':'Làm bài')+'</button>';
 return '<article class="home-task '+tone+'"><div><strong>'+label+'</strong><h3>'+esc(r.title)+(r.kind==='sat_timed'?' · Phần '+Number(r.section_no):'')+'</h3><p>'+Number(r.count)+' câu · '+(r.legacy?'Không giới hạn thời gian · Không có hạn nộp':Number(r.minutes)+' phút · Hạn nộp '+time(end))+'</p></div>'+action+'</article>';
}
async function homeTasks(session){
 const host=document.querySelector('#home-tasks');
 if(!host)return;
 host.textContent='Đang tải bài thầy giao…';
 const results=await Promise.allSettled(['studio_v7_list','studio_v6_assignments'].map(name=>wsRpc(name,{p_token:session.token})));
 if(!host.isConnected||session!==studentSession)return;
 const rows=results.flatMap((res,i)=>Array.isArray(res.value)?res.value.filter(recentHomework).map(r=>({...r,legacy:i===1})):[]);
 rows.sort((a,b)=>Number(!!(a.submitted||a.done))-Number(!!(b.submitted||b.done))||(Date.parse(a.closes)||Infinity)-(Date.parse(b.closes)||Infinity));
 const error=results.some(r=>r.status==='rejected');
 host.innerHTML='<h2>Bài thầy giao</h2>'+rows.map(homeworkCard).join('')+(error?'<p>Chưa tải đủ bài tập. <button data-retry-home>Thử lại</button></p>':rows.length?'':'<p>Em chưa có bài được giao.</p>');
 host.onclick=e=>{
   if(e.target.closest('[data-retry-home]'))void homeTasks(session);
   if(e.target.closest('[data-v7-start],[data-ws-assignment]'))document.querySelector('#ws-student-output')?.scrollIntoView({block:'center'});
 };
}
