function v7PDF(){return '<section class="panel"><h2>Nhập ngân hàng PDF</h2><p>Tối đa 5 MB, 30 câu mỗi lượt. Tách PDF dài; kiểm tra hình và đáp án. Chỉ lưu bản nháp.</p><form id="v7-pdf"><label>Tệp PDF<input type="file" name="file" accept="application/pdf,.pdf" required></label><button class="primary">Trích xuất và phân loại AI</button></form><p data-v7-pdf-model role="status"></p><div id="v7-pdf-result"></div></section>';}
function v7Grading(){return '<section class="panel"><h2>Chấm bài có thời gian</h2><button data-v7-grades>Tải bài nộp</button><div id="v7-grades"></div></section>';}
async function v7AI(body){if(!aiEnabled())throw Error('AI đang tắt.');const {data}=await db.auth.getSession();if(!data.session)throw Error('Đăng nhập Admin.');const response=await aiReadResponse(await fetch('/api/content-ai',{method:'POST',headers:{authorization:'Bearer '+data.session.access_token,'content-type':'application/json'},body:JSON.stringify(body)}));const label=document.querySelector('[data-v7-pdf-model]');if(label)label.textContent='Model đã dùng'+aiModelInfo(response);return response.result;}
async function v7TranslationList(){return v73Query('studio_v7_translations');}
let v7Session=null,v7Timer=null;
let taskOpening=false;
function taskAnswers(s){
 const out={};
 s.questions.forEach((q,i)=>{
  const a=s.answers[i];
  out[i]=q.type==='essay'?{text:a||'',drive:s.drives[i]||''}:q.type==='tf'?a||[null,null,null,null]:a??'';
 });
 return out;
}
function saveTask(s){
 if(s.studentId!==studentSession?.id)return;
 try{
  const {index,flags,highlights,notes,eliminated,journal,id,deadline}=s;
  localStorage.setItem(v73DraftKey(s),JSON.stringify({id,index,flags,highlights,notes,eliminated,journal,deadline,answers:taskAnswers(s),measurements:journalPayload(s),at:Date.now(),pending:!!s.pending}));
  v81SaveError=false;
 }catch{v81SaveError=true;}
}
async function checkpointTask(s){
 if(!s||s!==run||s.syncing||s.busy||!navigator.onLine||s.studentId!==studentSession?.id||Date.now()>=s.end)return;
 s.syncing=true;
 try{
  await wsRpc('studio_v73_checkpoint',{p_token:studentSession.token,p_id:s.id,p_answers:taskAnswers(s)});
  if(run===s&&document.querySelector('#exam-save-status'))document.querySelector('#exam-save-status').textContent='Đã đồng bộ';
 }catch{if(run===s&&document.querySelector('#exam-save-status'))document.querySelector('#exam-save-status').textContent='Chưa đồng bộ';}
 finally{s.syncing=false;}
}
async function openTask(id){
 const session=studentSession;
 const r=await wsRpc('studio_v7_start',{p_token:session.token,p_id:id});
 if(session!==studentSession)return;
 if(!r?.questions?.length)throw Error('Bài giao chưa có câu hỏi.');
 const saved=read(v73DraftKey({id}),null),local=saved&&(!r.draft_saved||saved.at>=Date.parse(r.draft_saved));
 const source=local?saved.answers:r.draft||{};
 const answers={},drives={};
 r.questions.forEach((q,i)=>{
  const a=source[i];
  if(q.type==='essay'){answers[i]=a?.text||'';drives[i]=a?.drive||'';}
  else if(a!=null)answers[i]=a;
 });
 const remaining=Date.parse(r.deadline)-(Date.parse(r.server_time)||Date.now());
 const s={...r,id,attemptId:id,studentId:session.id,mode:'assignment',track:r.kind==='sat_timed'?'sat':r.questions[0].track,
  end:Date.now()+remaining,limit_sec:r.minutes*60,module:r.section_no||1,duration:r.minutes,
  index:r.questions[saved?.index]?saved.index:0,answers,drives,journal:saved?.journal,
  flags:saved?.flags||{},notes:saved?.notes||{},highlights:saved?.highlights||{},eliminated:saved?.eliminated||{}};
 if(s.journal)s.journal.resumes++;
 run=v7Session=s;
 clearInterval(v7Timer);v7Timer=setInterval(()=>void checkpointTask(s),15000);
 exam();if(run===s)persist();
}
async function submitTask(s){
 if(s.busy||s!==run||s.studentId!==studentSession?.id)return;
 const bad=Object.keys(s.drives).find(i=>s.drives[i]&&!/^https:\/\/(drive|docs)\.google\.com\//i.test(s.drives[i]));
 if(bad!==undefined&&Date.now()<s.end){s.index=Number(bad);exam();alert('Kiểm tra liên kết Google Drive ở câu '+(s.index+1));return;}
 s.busy=true;s.pending=true;persist();
 const key=v73DraftKey(s);
 try{
  await wsRpc('studio_v7_submit',{p_token:studentSession.token,p_id:s.id,p_answers:taskAnswers(s)});
 }catch(e){
  s.busy=false;s.retryAt=Date.now()+10000;
  const status=document.querySelector('#exam-save-status');
  if(status)status.textContent='Chưa nộp được. '+e.message;
  return;
 }
 clearInterval(v7Timer);
 journalSubmitted(s);
 const expired=Date.now()>s.end+5000;
 try{if(expired)localStorage.setItem(key,JSON.stringify({...read(key,{}),finalized:true}));else localStorage.removeItem(key);}catch{}
 if(run!==s)return;
 page='home';
 v7Session=null;run=read('studio-run',null);
 if(s.next_id){
  try{await openTask(s.next_id);return;}catch{alert('Đã nộp phần này. Mở Bài tập có thời gian để tiếp tục phần sau.');}
 }
 page='home';home();
 popup('<h2>Đã nộp bài</h2><p>'+esc(s.title)+'</p>'+(expired?'<p>Đã quá hạn. Máy chủ chấm bản đồng bộ gần nhất.</p>':''));
}
function v7Controls(q,i,drives={}){return '<div class="actions">'+['\\frac{}{}','\\sqrt{}','^{}','_{}','\\int'].map(v=>'<button type="button" data-v7-math="'+esc(v)+'">'+esc(v)+'</button>').join('')+'</div><label>Link Google Drive (tùy chọn)<input type="url" id="task-drive" value="'+esc(drives[i]||'')+'"></label>';}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-v7-student],[data-v7-start],[data-v7-math]');if(!b)return;const host=document.querySelector('#ws-student-output');if(b.hasAttribute('data-v7-math')){const a=document.querySelector('#self-essay');a.setRangeText(b.dataset.v7Math,a.selectionStart,a.selectionEnd,'end');a.focus();a.dispatchEvent(new Event('input',{bubbles:true}));return;}if(!host)return;try{
 if(b.dataset.v7Student&&studentSession){document.querySelectorAll('[data-ws-student],[data-v7-student],[data-v8-study]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));host.textContent='Đang tải…';if(b.dataset.v7Student==='english'){await loadBank();const translations=await v7TranslationList();const rows=bank.filter(q=>!q.vietmath&&q.track==='vn'&&q.status==='published'&&q.type!=='essay').flatMap(q=>{const t=translations.find(x=>x.question_id===q.id&&x.source_version===q.version);return t?[{...q,...t.content,language:'en'}]:[]});host.innerHTML='<h3>VietMath</h3>'+[10,11,12].map(g=>'<button data-v7-grade-practice="'+g+'">Grade '+g+' ('+rows.filter(q=>q.grade===g).length+')</button>').join(' ');host.querySelectorAll('[data-v7-grade-practice]').forEach(x=>x.onclick=()=>{const q=rows.filter(q=>q.grade===Number(x.dataset.v7GradePractice));if(!q.length)return;track='vn';beginQuick(pick(q,Math.min(10,q.length)));});}else{const rows=await wsRpc('studio_v7_list',{p_token:studentSession.token});host.innerHTML=rows.map(timedTaskCard).join('')||'Chưa có bài tập.';}}
 if(b.dataset.v7Start&&studentSession){if(Number(b.dataset.confirmMinutes)&&!confirm('Bài này tính giờ '+Number(b.dataset.confirmMinutes)+' phút, không thể tạm dừng. Hạn nộp có thể kết thúc bài sớm. Bắt đầu?'))return;if(taskOpening)return;taskOpening=true;try{await openTask(b.dataset.v7Start);}finally{taskOpening=false;}}

 }catch(err){host.textContent=err.message||'Không thực hiện được.';}});
