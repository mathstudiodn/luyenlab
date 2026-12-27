function v7PDF(){return '<section class="panel"><h2>Nhập ngân hàng PDF</h2><p>Tối đa 5 MB, 30 câu mỗi lượt. Tách PDF dài; kiểm tra hình và đáp án. Chỉ lưu bản nháp.</p><form id="v7-pdf"><label>Tệp PDF<input type="file" name="file" accept="application/pdf,.pdf" required></label><button class="primary">Trích xuất và phân loại AI</button></form><p data-v7-pdf-model role="status"></p><div id="v7-pdf-result"></div></section>';}
function v7Grading(){return '<section class="panel"><h2>Chấm bài tự luận</h2><button data-v7-grades>Tải bài nộp</button><div id="v7-grades"></div></section>';}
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
  failedCheckpoints.delete(s);updateSaveWarning(s);
  if(run===s&&document.querySelector('#exam-save-status'))document.querySelector('#exam-save-status').textContent='Đã đồng bộ';
 }catch{failedCheckpoints.add(s);updateSaveWarning(s);if(run===s&&document.querySelector('#exam-save-status'))document.querySelector('#exam-save-status').textContent='Chưa đồng bộ';}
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
 const bad=Object.keys(s.drives).find(i=>!validDrive(s.drives[i]));
 if(bad!==undefined&&Date.now()<s.end){s.index=Number(bad);exam();const field=document.getElementById('task-drive');validateDrive(field);field.focus();return;}
 s.busy=true;s.pending=true;persist();
 const key=v73DraftKey(s);
 try{
  await wsRpc('studio_v7_submit',{p_token:studentSession.token,p_id:s.id,p_answers:taskAnswers(s)});
 }catch(e){
  s.busy=false;s.retryAt=Date.now()+10000;updateSaveWarning(s);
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
  try{await openTask(s.next_id);return;}catch{alert('Đã nộp phần này. Mở Bài tập được giao để tiếp tục phần sau.');}
 }
 page='home';home();
 popup('<h2>Đã nộp bài</h2><p>'+esc(s.title)+'</p>'+(expired?'<p>Đã quá hạn. Máy chủ chấm bản đồng bộ gần nhất.</p>':''));
}
function validDrive(value){
 return !value||/^https:\/\/(drive|docs)\.google\.com\//i.test(value);
}
function validateDrive(input){
 const valid=validDrive(input.value);
 input.setAttribute('aria-invalid',String(!valid));
 document.getElementById('drive-error').textContent=valid?'':'Dùng liên kết https://drive.google.com/ hoặc https://docs.google.com/.';
 return valid;
}
function essayMarkup(value){
 // MathJax uses parentheses for inline TeX. Keep the saved answer unchanged.
 return richText((value||'').replace(/(^|[^\\$])\$([^$\n]+)\$(?!\$)/g,(_,prefix,tex)=>prefix+'\\('+tex+'\\)'));
}
const mathHistory=new WeakMap();
function mathBar(name,locked=false){
 const core=[['a/b','\\dfrac{}{}','Phân số'],['xⁿ','^{}'],['xₙ','_{}'],['√','\\sqrt{}'],['|x|','||'],['( )','()'],['≤','\\le '],['≥','\\ge '],['≠','\\neq '],['π','\\pi '],['∞','\\infty '],['⇒','\\Rightarrow '],['$…$','$$']];
 const groups=[
  ['Giải tích',[['lim','\\lim\\limits_{}'],['∫','\\int_{}^{}'],['Σ','\\sum_{}^{}']]],
  ['Hình học / Vector',[['v⃗','\\vec{}'],['Â','\\widehat{}'],['∥','\\parallel '],['⊥','\\perp '],['∠','\\angle '],['△','\\triangle ']]],
  ['Hàm / Khác',[...['sin','cos','tan','log','ln'].map(x=>[x,'\\'+x+' ']),['Hệ','\\begin{cases}{} \\\\ {}\\end{cases}'],['⇔','\\Leftrightarrow '],['∈','\\in ']]]
 ];
 const buttons=list=>list.map(([label,code,title=label])=>`<button type="button" aria-label="${title}" title="${title}" data-v7-math="${esc(code)}">${label}</button>`).join('');
 return `<div class="math-tools" data-math-field="${name}" ${locked?'hidden':''}><div class="math-strip"><button type="button" data-step="undo" aria-label="Hoàn tác">↶</button><button type="button" data-step="redo" aria-label="Làm lại">↷</button><button type="button" aria-expanded="false" data-fx aria-label="Thêm ký hiệu">fx</button>${buttons(core)}</div><div class="math-extra" hidden>${groups.map(([title,list])=>'<div><strong>'+title+'</strong>'+buttons(list)+'</div>').join('')}</div></div>`;
}
function mathPreview(name,value){
 return `<section class="essay-preview"><strong>Xem trước</strong> <button type="button" data-self-preview="${name}">Xem công thức</button> <button type="button" data-hide-math="${name}" aria-expanded="true">Ẩn</button>
 <small role="status"></small><div id="${name}-preview">${essayMarkup(value)}</div></section>`;
}
function teacherMath(name){return mathBar(name)+mathPreview(name,'');}
function mathField(name){return name==='self-essay'?document.getElementById(name):document.querySelector('#question-form textarea[name="'+name+'"]');}
function rememberMath(a,key){
 const recordEdit=!key;key=key||'undo';
 if(!mathHistory.has(a))mathHistory.set(a,{undo:[],redo:[]});
 const h=mathHistory.get(a);
 h[key].push([a.value,a.selectionStart,a.selectionEnd]);
 if(h[key].length>60)h[key].shift();
 if(recordEdit)h.redo=[];
}
const mathSelector='#self-essay,#question-form textarea[name=q],#question-form textarea[name=why],#question-form .answer-text input,#question-form [name=answer],#question-form [name=essayAnswer]';
document.addEventListener('beforeinput',e=>{if(e.target.matches(mathSelector))rememberMath(e.target);});
document.addEventListener('input',e=>{if(e.target.matches(mathSelector))queueEssayPreview(e.target);});
function mathUnbalanced(value){
 let braces=0,parens=0,dollars=0;
 for(const token of value.match(/\\.|[{}$]/g)||[]){
  if(token==='{')braces++;
  if(token==='}'&&--braces<0)return true;
  if(token==='\\(')parens++;
  if(token==='\\)'&&--parens<0)return true;
  if(token==='$')dollars++;
 }
 return !!(braces||parens||dollars%2);
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button'),tools=b?.closest('.math-tools');
 document.querySelectorAll('[data-fx][aria-expanded=true]').forEach(x=>{
  if(x!==b){x.setAttribute('aria-expanded','false');x.closest('.math-tools').querySelector('.math-extra').hidden=true;}
 });
 if(!b)return;
 const name=b.dataset.hideMath||b.dataset.selfPreview||tools?.dataset.mathField;
 if(!name)return;
 const a=mathField(name);
 if(!a)return;
 if(!tools){
  const box=document.getElementById(name+'-preview');
  box.hidden=b.hasAttribute('data-hide-math')&&!box.hidden;
  const toggle=b.parentElement.querySelector('[data-hide-math]');
  toggle.textContent=box.hidden?'Hiện':'Ẩn';toggle.setAttribute('aria-expanded',String(!box.hidden));
  queueEssayPreview(a,0);return;
 }
 if(b.hasAttribute('data-fx')){
  const extra=tools.querySelector('.math-extra');extra.hidden=!extra.hidden;b.setAttribute('aria-expanded',String(!extra.hidden));return;
 }
 if(a.readOnly)return;
 if(b.dataset.v7Math){rememberMath(a);insertEssaySymbol(a,b.dataset.v7Math);}
 if(b.dataset.step){
  const key=b.dataset.step,snapshot=mathHistory.get(a)?.[key].pop();
  if(!snapshot)return;
  rememberMath(a,key==='undo'?'redo':'undo');
  a.value=snapshot[0];a.focus();a.setSelectionRange(snapshot[1],snapshot[2]);a.dispatchEvent(new Event('input',{bubbles:true}));
 }
});
function essayControls(answer,drives,i,locked=false){
 return `<div class="essay-editor">${mathBar('self-essay',locked)}
 <label>Lời giải<textarea id="self-essay" rows="7" ${locked?'readonly':''} placeholder="Bọc công thức trong $...$, ví dụ $x^2+1$">${esc(answer||'')}</textarea></label>
 ${mathPreview('self-essay',answer)}
 ${drives?`<label>Link Google Drive (tùy chọn)<input type="url" id="task-drive" aria-describedby="drive-error drive-help" placeholder="https://drive.google.com/..." value="${esc(drives[i]||'')}"></label>
 <small id="drive-error" role="alert"></small><small id="drive-help">Mở quyền “Ai có liên kết đều xem được”.</small>`:''}</div>`;
}
function queueEssayPreview(field,delay=150){
 clearTimeout(field.previewTimer);
 field.previewTimer=setTimeout(async()=>{
  if(!field.isConnected)return;
  const box=document.getElementById((field.id||field.name)+'-preview');
  if(!box||box.hidden)return;
  if(box.parentElement.classList.contains('answer-preview'))box.parentElement.hidden=!field.value.trim();
  const status=box.previousElementSibling;
  const content=document.createElement('div');
  window.MathJax?.typesetClear?.([box]);
  content.innerHTML=essayMarkup(field.value);
  box.replaceChildren(content);
  status.textContent=mathUnbalanced(field.value)?'Kiểm tra cặp ngoặc hoặc dấu công thức.':'';
  if(status.textContent||!/\$|\\[(\[]/.test(field.value))return;
  if(!window.MathJax?.typesetPromise){
   status.textContent='Đang tải công thức…';
   loadMathForPage();
   return;
  }
  try{await window.MathJax.typesetPromise([content]);}
  catch{if(content.isConnected)status.textContent='Chưa hiển thị được công thức. Hãy thử lại.';}
 },delay);
}
document.addEventListener('focusout',e=>{if(e.target.id==='task-drive')validateDrive(e.target);});
function insertEssaySymbol(a,code){
 if(a.readOnly)return;
 const start=a.selectionStart,selected=a.value.slice(start,a.selectionEnd);
 const stop=['$$','||','()'].includes(code)?1:code.indexOf('{}')+1;
 const offset=stop||code.length;
 const text=code.slice(0,offset)+selected+code.slice(offset);
 a.setRangeText(text,start,a.selectionEnd,'end');
 a.focus();
 const caret=start+offset+selected.length;
 a.setSelectionRange(caret,caret);
 a.dispatchEvent(new Event('input',{bubbles:true}));
}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-v7-student],[data-v7-start]');if(!b)return;const host=document.querySelector('#ws-student-output');if(!host)return;try{
 if(b.dataset.v7Student&&studentSession){document.querySelectorAll('[data-ws-student],[data-v7-student],[data-v8-study]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));host.textContent=uiLoading();if(b.dataset.v7Student==='english'){await loadBank();const translations=await v7TranslationList();const rows=bank.filter(q=>!q.vietmath&&q.track==='vn'&&q.status==='published'&&q.type!=='essay').flatMap(q=>{const t=translations.find(x=>x.question_id===q.id&&x.source_version===q.version);return t?[{...q,...t.content,language:'en'}]:[]});host.innerHTML='<h3>VietMath</h3>'+[10,11,12].map(g=>'<button data-v7-grade-practice="'+g+'">Grade '+g+' ('+rows.filter(q=>q.grade===g).length+')</button>').join(' ');host.querySelectorAll('[data-v7-grade-practice]').forEach(x=>x.onclick=()=>{const q=rows.filter(q=>q.grade===Number(x.dataset.v7GradePractice));if(!q.length)return;track='vn';beginQuick(pick(q,Math.min(10,q.length)));});}else await studentAssignments(host,studentSession);}
 if(b.dataset.v7Start&&studentSession){if(Number(b.dataset.confirmMinutes)&&!confirm('Bài này tính giờ '+Number(b.dataset.confirmMinutes)+' phút, không thể tạm dừng. Hạn nộp có thể kết thúc bài sớm. Bắt đầu?'))return;if(taskOpening)return;taskOpening=true;try{await openTask(b.dataset.v7Start);}finally{taskOpening=false;}}

 }catch(err){host.textContent=err.message||'Không thực hiện được.';}});
