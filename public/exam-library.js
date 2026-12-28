const libraryRpc=(action,id=null,data={})=>wsRpc('studio_exam_library',{p_action:action,p_id:id,p_data:data});
const examLocal=stamp=>new Date(new Date(stamp).getTime()-new Date(stamp).getTimezoneOffset()*60000).toISOString().slice(0,16);
const examTime=stamp=>stamp?new Date(stamp).toLocaleString('vi-VN',{dateStyle:'short',timeStyle:'short'}):'Chưa ghi nhận';
function examReference(kind,format,count,parts=1){
  if(kind==='sat_timed')return satBlueprint.limit_sec/60*parts+' phút theo cấu trúc SAT';
  if(String(format).startsWith('hsg-'))return '90 phút theo cấu trúc HSG';
  if(vnLimits[format])return vnLimits[format]/60+' phút theo cấu trúc THPT';
  return count*2+' phút (ước tính 2 phút/câu)';
}
function deletePaperButton(id,kind){
  return `<button type="button" data-delete-paper="${esc(id)}" data-kind="${kind}" title="Xóa đề" aria-label="Xóa đề" class="row-icon icon-btn">${rowIcon('trash')}</button>`;
}
function libraryRow(r){
  const draft=r.kind==='draft',count=r.count_per_part*r.parts;
  const results=(r.results||[]).map(s=>{
    const seconds=s.started&&s.submitted?Math.max(0,Math.round((Date.parse(s.submitted)-Date.parse(s.started))/1000)):null;
    return '<tr>'+[esc(s.name)+(r.kind==='sat_timed'?' · Phần '+s.part:''),s.submitted?(s.scored?Number(s.points.toFixed(2))+' / '+s.scored:'Chờ chấm'):s.started?'Đang làm':'Chưa làm',examTime(s.issued),examTime(s.opens),examTime(s.closes),s.minutes+' phút',s.started?examTime(s.started):'—',s.submitted?examTime(s.submitted):'—',seconds===null?'—':Math.floor(seconds/60)+' phút '+seconds%60+' giây'].map(v=>'<td>'+v+'</td>').join('')+'</tr>';
  }).join('');
  return `<article class="paper-row"><div><small>${draft?'Đề mẫu · Lưu '+examTime(r.created_at):(Date.parse(r.opens)>Date.now()?'Sắp mở':Date.parse(r.closes)<Date.now()?'Đã đóng':'Đang mở')+' · Giao '+examTime(r.created_at)}</small>
    <h3>${esc(r.title)}</h3><p>${count} câu · ${r.minutes?'Thời lượng '+(r.parts>1?r.parts+' × ':'')+r.minutes+' phút':'Chưa đặt thời lượng'} · Tham khảo ${examReference(r.plan_kind||r.kind,r.format_key,count,r.parts)}</p>
    <p>Mở ${examTime(r.opens)} · Đóng ${examTime(r.closes)}</p></div>
    <div class="paper-controls">${draft?'':'<button data-view-grades="'+esc(r.id)+'">Xem điểm</button>'}<button data-paper="${esc(r.id)}" data-kind="${draft?'draft':'batch'}" title="Sửa" aria-label="Sửa" class="row-icon icon-btn">${rowIcon('edit')}</button>${deletePaperButton(r.id,draft?'draft':'batch')}</div>
    ${results?'<details><summary>Kết quả từng học sinh</summary><div class="paper-scroll"><table><thead><tr>'+['Học sinh','Điểm','Giao','Mở','Đóng','Thời lượng','Bắt đầu','Nộp','Thời gian từ mở bài làm đến nộp'].map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+results+'</tbody></table></div></details>':''}</article>`;
}
async function loadPapers(){
  const assigned=adminView==='assigned';
  const host=document.querySelector(assigned?'#ws-assigned':'#ws-saved-exams');
  host.textContent='Đang tải…';
  try{
    const rows=(await libraryRpc('list')).filter(r=>(r.kind!=='draft')===assigned);
    host.innerHTML=rows.map(libraryRow).join('')||(assigned?'Chưa giao bài nào.':'Chưa có đề đã lưu.');
  }catch(e){host.textContent=e.message;}
}
function recipientBox(key,label){
  return `<fieldset class="recipient"><legend>${label}</legend><input type="search" placeholder="Tìm kiếm" aria-label="Tìm ${label.toLowerCase()}">
    <select hidden multiple name="${key}"></select><div class="pick-list"></div>
    <button type="button" data-clear>Bỏ chọn tất cả</button> <output></output></fieldset>`;
}
function setupRecipients(form){
  for(const box of form.querySelectorAll('.recipient')){
    const select=box.querySelector('select'),list=box.querySelector('.pick-list'),search=box.querySelector('input');
    const refresh=()=>{
      box.querySelector('output').textContent='Đã chọn '+select.selectedOptions.length;
      for(const input of list.querySelectorAll('input'))input.checked=select.options[input.value].selected;
    };
    list.innerHTML=[...select.options].map((opt,i)=>'<label><input type="checkbox" value="'+i+'">'+esc(opt.text)+'</label>').join('')||'Chưa có dữ liệu';
    list.onchange=e=>{select.options[e.target.value].selected=e.target.checked;refresh();};
    search.oninput=()=>{for(const l of list.querySelectorAll('label'))l.hidden=!rosterKey(l.textContent).includes(rosterKey(search.value));};
    box.querySelector('[data-clear]').onclick=()=>{select.selectedIndex=-1;refresh();};
    select.onchange=refresh;refresh();
  }
}
async function renderDraft(host,plan=null,saved=null){
  const settings=saved?.settings||{},batch=saved?.batch;
  host.innerHTML=`<h3>${batch?'Sửa bài đã giao':saved?'Sửa đề đã lưu':'Đề vừa tạo'} · ${wsDraft.length} câu</h3>
    <form id="ws-assign"><label>Tên đề<input name="title" required maxlength="120"></label>
    <div class="ws-form-grid"><label>Mở bài<input type="datetime-local" name="opens" required></label>
    <label>Đóng bài<input type="datetime-local" name="closes" required></label>
    <label>Thời lượng (phút${saved?.kind==='sat_timed'?' mỗi phần':''})<input type="number" name="minutes" min="1" max="300" value="45" required></label>
    ${v73Options()}<label>Ngôn ngữ câu hỏi<select name="language"><option value="vi">Bản gốc</option><option value="en">VietMath</option></select></label></div>
    <p>Thời lượng tham khảo · ${examReference(plan?.kind||saved?.kind,plan?.format_key||saved?.format_key,wsDraft.length,plan?.sections.length||saved?.parts)}</p>
    <div class="recipients">${recipientBox('student','Học sinh')}${recipientBox('classes','Lớp')}</div>
    <p class="muted">Mỗi học sinh chỉ nhận một lượt. ${batch?'Danh sách hiện tại hiển thị từng học sinh. Chọn lớp để thêm cả lớp. Lịch mới chỉ áp dụng cho học sinh chưa bắt đầu.':'Có thể chọn cá nhân và lớp cùng lúc.'}</p>
    <div class="actions">${batch?'':'<button type="button" data-ws-save-exam>Lưu đề</button>'}<button type="submit" class="primary" disabled>${batch?'Lưu thay đổi':'Giao bài'}</button>
    ${saved?deletePaperButton(wsSavedId,batch?'batch':'draft'):''}
    ${saved?'<button type="button" data-admin-tab="'+(batch?'assigned':'savedexams')+'">Quay lại</button>':''}</div></form>
    <p id="ws-assign-status" role="status"></p><button type="button" data-print-draft>In đề không kèm đáp án</button><div id="ws-draft-list">${draftListHtml(!!batch)}</div>`;
  const f=host.querySelector('#ws-assign'),e=f.elements;
  if(plan){
    showTimedDraft(f,plan);
    if(settings.plan?.custom){e.custom.checked=true;e.custom.onchange();}
  }
  e.opens.value=examLocal(settings.opens||Date.now());e.closes.value=examLocal(settings.closes||Date.now()+86400000);
  e.title.defaultValue=saved?.title||'';e.title.value=e.title.defaultValue;e.minutes.value=settings.minutes||e.minutes.value;
  e.language.value=wsDraftLanguage;e.language.options[1].disabled=wsDraftTrack==='sat'||wsDraftTrack==='hsg';
  e.tf_rule.value=settings.tf_rule||'ladder';e.shuffle.checked=!!settings.shuffle;
  if(batch){
    f.dataset.edit=batch;
    for(const field of [e.language,e.tf_rule,e.shuffle])field.closest('label').hidden=true;
  }
  try{
    await v73Recipients(f);
    if(!f.isConnected)return;
    for(const key of ['student','classes'])for(const o of e[key].options)o.selected=settings[key]?.includes(o.value)||false;
    setupRecipients(f);
    f.querySelector('button.primary').disabled=false;
    window.MathJax?.typesetPromise?.([host]).catch(()=>{});
  }catch(err){host.querySelector('#ws-assign-status').textContent=err.message;}
}
function paperData(f){
  const d=new FormData(f);
  return {title:d.get('title'),opens:new Date(d.get('opens')).toISOString(),closes:new Date(d.get('closes')).toISOString(),
    minutes:Number(d.get('minutes')),student:d.getAll('student'),classes:d.getAll('classes'),language:d.get('language'),
    shuffle:d.has('shuffle'),tf_rule:d.get('tf_rule'),ids:wsDraft.map(q=>q.id)};
}
document.addEventListener('click',async event=>{
  const b=event.target.closest('[data-ws-load-exams],[data-ws-save-exam],[data-paper],[data-delete-paper]');
  if(!b||!isAdmin)return;
  b.disabled=true;
  const notice=document.querySelector(b.form?'#ws-assign-status':adminView==='assigned'?'#ws-assigned':'#ws-saved-exams');
  try{
    if(b.hasAttribute('data-ws-load-exams'))return await loadPapers();
    if(b.dataset.deletePaper){
      const title=b.form?b.form.elements.title.defaultValue||b.form.elements.title.value:b.closest('article').querySelector('h3').textContent;
      if(!confirm('Xóa '+(b.dataset.kind==='batch'?'bài giao của tất cả học sinh':'đề đã lưu')+' “'+title+'”? Không thể hoàn tác.'))return;
      await wsRpc('studio_delete_paper',{p_kind:b.dataset.kind,p_id:b.dataset.deletePaper});
      if(b.form||wsSavedId===b.dataset.deletePaper){
        wsSavedId=null;wsDraft=[];
        document.querySelector('#ws-exam-result')?.replaceChildren();
      }
      if(b.form){showAdminView(b.dataset.kind==='batch'?'assigned':'savedexams');return;}
      return await loadPapers();
    }
    if(b.form){
      if(!b.form.reportValidity())return;
      const data=paperData(b.form);
      if(b.form.timedPlan)data.plan=timedPayload(b.form.timedPlan,{p_minutes:data.minutes},!!b.form.elements.custom.checked).p_plan;
      wsSavedId=wsSavedId&&b.form.dataset.modified
        ?await wsRpc('studio_change_draft',{p_id:wsSavedId,p_data:data})
        :await libraryRpc('save',wsSavedId,data);
      delete b.form.dataset.modified;
      if(!b.form.querySelector('[data-delete-paper]'))b.insertAdjacentHTML('afterend',deletePaperButton(wsSavedId,'draft'));
      notice.textContent='Đã lưu đề và lịch dự kiến.';
      return;
    }
    const saved=await libraryRpc(b.dataset.kind,b.dataset.paper);
    if(!saved||adminView!==(b.dataset.kind==='batch'?'assigned':'savedexams'))return;
    if(!saved.questions?.length||saved.questions.some(q=>!q?.id||typeof q.q!=='string'))throw Error('Không đọc được đầy đủ câu hỏi. Đề gốc vẫn được giữ nguyên.');
    if(b.dataset.kind==='batch')saved.batch=b.dataset.paper;
    wsSavedId=b.dataset.paper;wsDraft=saved.questions;wsDraftTrack=saved.track;wsDraftLanguage=saved.settings.language||'vi';
    if(!saved.batch&&wsDraftLanguage==='en'){await v8LoadTranslations();wsDraft=wsDraft.map(q=>({...q,...v8Translations.get(q.id)?.content}));}
    let plan=null;
    if(saved.settings.plan){
      const spec=saved.settings.plan;
      const pool=new Map([...bank,...wsDraft].map(q=>[q.id,q]));
      const restore=part=>part.ids.map(id=>{
        if(!pool.has(id))throw Error('Thiếu câu hỏi trong đề đã lưu. Hãy kiểm tra lại ngân hàng.');
        return {...pool.get(id),experimental:part.trials.includes(id)};
      });
      plan={...spec,sections:spec.sections.map(part=>({...part,questions:restore(part),limit_sec:spec.kind==='sat_timed'?satBlueprint.limit_sec:vnLimits[String(spec.format_key).replace(/^hsg-/,'')]})),hard:spec.hard?restore(spec.hard):null};
      wsDraft=plan.sections.flatMap(part=>part.questions);
    }
    showAdminView('examstudio');
    const host=document.querySelector('#ws-exam-result');
    await renderDraft(host,plan,saved);host.scrollIntoView({block:'start'});
  }catch(err){
    if(b.form)notice.textContent=err.message;
    else{
      notice.querySelector('[role=alert]')?.remove();
      const msg=document.createElement('p');msg.role='alert';msg.textContent=err.message;b.closest('article')?.prepend(msg);
    }
  }finally{b.disabled=false;}
});
