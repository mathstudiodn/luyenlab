// Only share the explicit full-page link. Routine filters stay out of browsing history.
function bankLink(id){
 const url=new URL('/admin',location.origin);
 url.searchParams.set('edit',id);
 url.searchParams.set('bank',JSON.stringify([bankFilters,bankOrder,bankSearchInput,bankPage,bankSize,subjectScopes.get('bank'),scrollY]));
 return url.href;
}
function restoreBankLink(){
 const params=new URLSearchParams(location.search),id=params.get('edit');
 if(!id)return;
 window.history.replaceState(null,'',location.pathname);
 let top=0;
 try{
  const [filters,order,query,n,size,scope,y]=JSON.parse(params.get('bank'));
  for(const key of ['search','topic','lesson','difficulty','status','source','ai']){
   if(typeof filters[key]==='string'||key==='ai'&&typeof filters.ai==='boolean')bankFilters[key]=filters[key];
  }
  if(['grade','chapter','lesson','date'].includes(order.key))bankOrder.key=order.key;
  if(['asc','desc'].includes(order.direction))bankOrder.direction=order.direction;
  if(typeof query==='string')bankSearchInput=query;
  if(Number.isSafeInteger(n)&&n>0)bankPage=n;
  if([10,20,50].includes(size))bankSize=size;
  if(scope)subjectScopes.set('bank',Object.fromEntries(Object.entries(scope).filter(([k,v])=>['track','grade','topic','catalog_id'].includes(k)&&typeof v==='string')));
  top=Number(y)||0;
 }catch{/* Direct links may omit filters. */}
 showAdminView('bank');
 if(!bank.some(q=>q.id===id))return;
 openQuestionEditor(id);
 const form=app.querySelector('#question-form');
 const back=document.createElement('button');
 back.type='button';back.textContent='← Quay lại Ngân hàng';
 form.prepend(back);
 form.querySelector('[data-go="cancel-edit"]').onclick=e=>{e.stopPropagation();back.click();};
 back.onclick=()=>{if(canLeaveQuestion(form)){adminView='bank';admin();window.scrollTo(0,top);}};
 form.afterSave=()=>{form.initial=questionSnapshot(form);resetMedia();back.click();bankToast();};
}
function questionSnapshot(f){return JSON.stringify([...new FormData(f)]);}
function canLeaveQuestion(f){
 return !f.querySelector('[type=submit]').disabled&&((!pendingMedia.size&&questionSnapshot(f)===f.initial)||confirm('Bỏ thay đổi chưa lưu?'));
}
function answerPreview(name){
 return `<div class="answer-preview" hidden><small role="status"></small><div id="${name}-preview"></div></div>`;
}
function prepareEdit(f){
 f.querySelector('.source-import').open=false;
 for(const a of f.querySelectorAll(mathSelector)){mathHistory.delete(a);queueEssayPreview(a,0);}
 f.initial=questionSnapshot(f);
}
function bankToast(){
 const toast=document.createElement('div');
 toast.className='bank-toast';toast.role='status';toast.textContent='Đã lưu thay đổi';
 (app.querySelector('.bank-drawer')||app).append(toast);
 setTimeout(()=>toast.remove(),2200);
}
function bankDrawer(id){
 const section=app.querySelector('#saved-bank');
 let form=app.querySelector('#question-form');
 if(!form||!bank.some(q=>q.id===id)||form.closest('dialog')||form.querySelector('[type=submit]').disabled)return;
 const ids=adminView==='bank'&&section.filteredIds.includes(id)?section.filteredIds:[id];
 const draft=form,original=draft.parentNode,top=scrollY,dlg=document.createElement('dialog');
 const draftQuestion=editingQuestion,draftMedia=new Map(pendingMedia);
 pendingMedia.clear();draft.remove();
 let index=ids.indexOf(id),fullPage;
 dlg.className='bank-drawer';
 dlg.setAttribute('aria-label','Chỉnh sửa câu hỏi');
 dlg.innerHTML='<header><button aria-label="Câu trước">←</button><span></span><button aria-label="Câu sau">→</button><a>Mở trang riêng</a></header>';
 app.append(dlg);dlg.insertAdjacentHTML('beforeend',questionEditor());form=dlg.querySelector('form');
 const [prev,next]=dlg.querySelectorAll('header button'),footer=form.querySelector('.editor-footer');
 const submit=footer.querySelector('[type=submit]'),cancel=footer.querySelector('[data-go="cancel-edit"]');
 const more=document.createElement('button');
 more.type='button';more.textContent='Lưu & câu tiếp';submit.after(more);
 function display(){
  openQuestionEditor(ids[index]);
  const header=(fullPage||dlg).querySelector('header');
  header.querySelector('span').textContent=(index+1)+' / '+ids.length;
  prev.disabled=index===0;more.disabled=next.disabled=index===ids.length-1;
  header.querySelector('a').href=bankLink(ids[index]);
  if(fullPage)window.scrollTo(0,0);
  submit.textContent='Lưu & đóng';cancel.textContent='Hủy';dlg.scrollTop=0;
 }
 function close(){
  if(dlg.open)dlg.close();
  if(fullPage){fullPage.remove();app.querySelector('.ws-shell').hidden=false;}
  dlg.remove();resetMedia();editingQuestion=draftQuestion;
  draftMedia.forEach((value,key)=>pendingMedia.set(key,value));
  original.append(draft);window.scrollTo(0,top);
 }
 dlg.oncancel=e=>{e.preventDefault();if(canLeaveQuestion(form))close();};
 cancel.onclick=e=>{e.stopPropagation();if(canLeaveQuestion(form))close();};
 // Move the same form to preserve pending edits and media without reloading /admin.
 function expand(){
  if(fullPage)return;
  if(dlg.open)dlg.close();
  fullPage=document.createElement('section');
  fullPage.className='bank-drawer bank-full panel';
  const header=dlg.querySelector('header'),back=document.createElement('button');
  back.textContent=adminView==='reports'?'← Quay lại Báo cáo lỗi':'← Quay lại Ngân hàng';
  back.onclick=()=>{if(canLeaveQuestion(form))close();};
  header.querySelector('a').hidden=true;header.prepend(back);
  fullPage.append(header,form);dlg.remove();
  app.querySelector('.ws-shell').hidden=true;app.append(fullPage);
  window.scrollTo(0,0);back.focus({preventScroll:true});
 }
 dlg.querySelector('a').onclick=e=>{
  if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  e.preventDefault();expand();
 };
 prev.onclick=()=>{if(canLeaveQuestion(form)){index--;display();}};
 next.onclick=()=>{if(canLeaveQuestion(form)){index++;display();}};
 more.onclick=()=>{form.nextSave=true;form.requestSubmit(submit);form.nextSave=false;};
 form.onsubmit=()=>{if(!submit.disabled)form.advance=form.nextSave;};
 form.afterSave=()=>{
  renderSavedBank();
  if(adminView==='reports')void loadReports(app.querySelector('[data-view=reports]'));
  if(form.advance){index++;display();}else close();
  bankToast();
 };
 display();
 try{dlg.showModal();}
 catch{expand();return;}
 requestAnimationFrame(()=>{
  if(dlg.open&&(!dlg.offsetWidth||!dlg.offsetHeight))expand();
 });
}
const issueLabels={missing_image:'Thiếu / hỏng hình vẽ',wrong_answer:'Sai đáp án hoặc thang điểm',formula_error:'Lỗi hiển thị công thức',unclear_question:'Đề khó hiểu / thiếu dữ kiện',other:'Khác'};
const issueStates={open:'Mới',in_progress:'Đang xử lý',resolved:'Đã sửa',dismissed:'Đã bỏ qua'};
async function reportCount(){
 const {count,error}=await db.from('question_reports').select('id',{count:'exact',head:true}).eq('status','open');
 if(error||!isAdmin)return;
 app.querySelectorAll('[data-admin-tab=reports],#ws-page option[value=reports]').forEach(b=>b.textContent='Báo cáo lỗi ('+count+')');
}
async function reportQueue(host,ids){
 const data=[];
 for(let offset=0;host.isConnected;offset+=500){
  const result=await db.from('question_reports').select('id,question_id,reason,note,status,created_at')
   .order('created_at',{ascending:false}).order('id').range(offset,offset+499);
  if(!host.isConnected)return;
  if(result.error){host.textContent='Không tải được báo cáo. Kiểm tra migration question-reports.sql.';return;}
  data.push(...result.data);
  if(result.data.length<500)break;
 }
 const totals=new Map(),questions=new Map(bank.map(q=>[q.id,q]));
 for(const r of data)totals.set(r.question_id,(totals.get(r.question_id)||0)+1);
 host.innerHTML='<h2>Báo cáo lỗi</h2>'+data.filter(r=>ids.has(r.question_id)).map(r=>{
  const q=questions.get(r.question_id);
  return `<article class="issue-card"><strong>${esc(bankCodes.get(q.id))} · ${totals.get(q.id)} báo cáo</strong>
   <p>${esc(plainPrompt(q.q).slice(0,200))}</p><b>${esc(issueLabels[r.reason])}</b> · ${esc(dateLabel.format(new Date(r.created_at)))} · ${issueStates[r.status]}
   <p>${esc(r.note)}</p><div class="actions">${btn('Sửa câu','edit-question:'+esc(q.id))}
   ${Object.entries({in_progress:'Đang xử lý',resolved:'Đánh dấu đã sửa',dismissed:'Bỏ qua'}).filter(([key])=>key!==r.status).map(([key,label])=>`<button data-report-id="${esc(r.id)}" data-state="${key}">${label}</button>`).join('')}</div></article>`;
 }).join('')||'';
 if(!host.querySelector('article'))host.insertAdjacentHTML('beforeend','<p>Chưa có báo cáo.</p>');
 host.onclick=async e=>{
  const b=e.target.closest('[data-report-id]');if(!b||!isAdmin)return;
  b.disabled=true;
  const {error}=await db.from('question_reports').update({status:b.dataset.state}).eq('id',b.dataset.reportId).select('id').single();
  if(error){b.disabled=false;b.textContent='Thử lại';return;}
  void reportCount();if(host.isConnected)void reportQueue(host,ids);
 };
}
