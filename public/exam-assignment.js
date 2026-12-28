// Admin-only editor. Only ids and timing metadata cross the assignment RPC.
function assignmentOptions(){
  const coverage=satCoverage(bank);
  return `<label>Loại bài giao<select name="kind">
    <option value="practice">Luyện tập</option><option value="vn_timed">Thi thử THPT tính giờ</option>
    <option value="hsg_timed">Thi thử HSG tính giờ</option><option value="sat_timed">SAT tính giờ</option></select></label>
    <fieldset hidden data-format="vn_timed"><legend>Thi thử THPT</legend>
    <label>Định dạng<select name="formatKey">${Object.entries(vnFormats).map(([key,f])=>'<option value="'+key+'">'+(key==='190'?'Tốt nghiệp · ':'')+vnLimits[key]/60+' phút · '+Object.values(f).join('/')+'</option>').join('')}</select></label>
    <label>Phạm vi tốt nghiệp<select name="cutoff">${graduationChapters().map(c=>'<option value="'+esc(c.key)+'">'+esc(c.name+' · '+c.chapter)+'</option>').join('')}</select></label></fieldset>
    <fieldset hidden data-format="hsg_timed"><legend>Thi thử HSG</legend>
    <label>Định dạng<select name="hsgFormat"><option value="90">90 phút · 12/4/6</option><option value="94">90 phút · 12/2/4/4</option></select></label></fieldset>
    <fieldset hidden disabled data-timed-scope></fieldset>
    <fieldset hidden data-format="sat_timed"><legend>SAT</legend>
    <label>Phần<select name="satSection"><option value="">Cả hai module</option><option value="1">Module 1</option><option value="2">Module 2</option></select></label>
    <label><input type="checkbox" name="experimental" checked> Kèm ${satBlueprint.experimental} câu thử nghiệm không tính điểm mỗi module</label>
    <label><input type="checkbox" name="adaptive" checked> Thích ứng khi giao cả hai module (xấp xỉ) · bỏ chọn để giao đề cố định</label>
    <details class="sat-coverage ${coverage.unlabelled?'warning':'complete'}"><summary>Độ phủ SAT · ${coverage.unlabelled} câu thiếu nhãn hoặc sai dạng</summary>
      <table><thead><tr><th>Nhóm</th><th>Độ khó</th><th>MC</th><th>SPR</th></tr></thead><tbody>${coverage.groups.map(r=>'<tr><td>'+esc(uiTopic(r.topic))+'</td><td>'+esc(difficultyLabel(r.difficulty))+'</td><td>'+r.mc+'</td><td>'+r.short+'</td></tr>').join('')}</tbody></table>
      <p>Chưa có nhãn ngữ cảnh để kiểm tra tỉ lệ bài toán thực tế.</p></details></fieldset>`;
}
function syncAssignment(f){
  const e=f.elements;
  if(!e.kind)return;
  const kind=e.kind.value,timed=kind!=='practice';
  for(const panel of f.querySelectorAll('[data-format]'))panel.hidden=panel.dataset.format!==kind;
  if(timed)e.track.value=kind==='sat_timed'?'sat':kind==='hsg_timed'?'hsg':'vn';
  const grid=f.querySelector('.ws-form-grid');
  const gradeLabel=e.grade.closest('label');
  const panel=f.querySelector('[data-format="'+kind+'"]');
  const parent=timed&&kind!=='sat_timed'?panel:grid;
  if(gradeLabel.parentElement!==parent){
    if(parent===grid)e.track.closest('label').after(gradeLabel);
    else parent.querySelector('label').after(gradeLabel);
  }
  grid.hidden=timed;
  e.track.closest('label').hidden=timed;
  syncTimedScope(f);
  e.track.disabled=timed;
  e.adaptive.disabled=!!e.satSection.value;
  e.cutoff.closest('label').hidden=e.formatKey.value!=='190';
  for(const k of ['mode','type','count','Easy','Medium','Hard','chapter','leaf']){
    if(!timed&&k!=='mode')continue;
    e[k].closest('label').hidden=timed;
    e[k].disabled=timed;
  }
  if(timed)f.querySelector('#ws-matrix').hidden=true;
}
function syncTimedScope(f){
 const e=f.elements,host=f.querySelector('[data-timed-scope]');
 const active=e.kind.value==='hsg_timed'||(e.kind.value==='vn_timed'&&e.formatKey.value!=='190');
 host.hidden=host.disabled=!active;
 if(!active)return;
 const key=e.track.value+':'+e.grade.value;
 if(host.dataset.key===key)return;
 host.dataset.key=key;
 const chapters=new Map();
 for(const l of catalogLeaves()){
  if(l.track!==e.track.value||String(l.grade)!==e.grade.value)continue;
  if(!chapters.has(l.topic))chapters.set(l.topic,[]);
  chapters.get(l.topic).push(l);
 }
 host.innerHTML=`<legend>Phạm vi ra đề</legend>
  <label><input type="checkbox" data-scope-all checked> Tất cả chương và bài <small></small></label>
  ${[...chapters].map(([topic,lessons])=>`<div class="timed-chapter">
    <label><input type="checkbox" data-scope-chapter checked> ${esc(topic)}</label>
    <details><summary>Chọn bài (${lessons.length})</summary>
     ${lessons.map(l=>`<label><input type="checkbox" name="timedLesson" checked value="${esc(l.id)}"> ${esc(l.name||l.path)}</label>`).join('')}
    </details></div>`).join('')||'<p>Chưa có bài trong khối lớp này.</p>'}`;
 const all=host.querySelector('[data-scope-all]');
 function update(box,group){
  const items=group.querySelectorAll('[name=timedLesson]');
  const count=group.querySelectorAll('[name=timedLesson]:checked').length;
  box.checked=items.length>0&&count===items.length;
  box.indeterminate=count>0&&count<items.length;
  if(box===all)box.nextElementSibling.textContent=count+'/'+items.length+' bài';
 }
 function refresh(){
  host.querySelectorAll('[data-scope-chapter]').forEach(box=>update(box,box.closest('.timed-chapter')));
  update(all,host);
 }
 host.onchange=({target})=>{
  if(target===all||target.hasAttribute('data-scope-chapter')){
   const group=target===all?host:target.closest('.timed-chapter');
   group.querySelectorAll('[name=timedLesson]').forEach(box=>box.checked=target.checked);
  }
  refresh();
 };
 refresh();
}
function timedPlan(pool,input){
  const sat=input.kind==='sat_timed';
  let sections,hard=null;
  if(sat){
    const test=buildSatTest(satBlueprint,pool,{module:input.satSection,experimental:!!input.experimental});
    sections=test.sections;
    if(input.adaptive&&sections.length===2)hard=satHardVariant(test,pool);
  }else{
    const hsg=input.kind==='hsg_timed',route=hsg?'hsg':'vn';
    const key=Number(hsg?input.hsgFormat:input.formatKey),grade=Number(input.grade);
    if(!vnFormats[key]||(hsg&&![90,94].includes(key)))throw Error('Định dạng không hợp lệ.');
    const leaves=catalogLeaves().filter(l=>l.track===route&&Number(l.grade)===grade);
    const selected=leaves.filter(l=>!input.lessons||input.lessons.includes(l.id)).map(l=>l.id);
    if(key!==190&&!selected.length)throw Error('Chọn ít nhất một bài trong phạm vi ra đề.');
    const all=selected.length===leaves.length;
    // Legacy questions without a lesson cannot safely match a partial selection.
    const scoped=key===190||all?pool:pool.filter(q=>selected.includes(q.catalog_id));
    const questions=buildVnTest(scoped,key,grade,selected,all,input.cutoff,route);
    if(!questions||questions.some(q=>!q)){
      if(key===190)throw Error(graduationBuild(pool,input.cutoff).missing.join('; '));
      const missing=Object.entries(vnFormats[key]).map(([type,n])=>{
        const found=new Set(scoped.filter(q=>q.track===route&&Number(q.grade)===grade&&q.type===type&&
          (selected.includes(q.catalog_id)||(!q.catalog_id&&all&&!hsg))).map(q=>q.id)).size;
        return found<n?(n-found)+' '+bankTypes[type]:'';
      }).filter(Boolean);
      throw Error('Thiếu câu trong phạm vi đã chọn. '+missing.join(', '));
    }
    sections=[{id:route+'-'+key,module:1,limit_sec:vnLimits[key],questions}];
    // The RPC uses vn_timed for single-section papers. The question track and format distinguish HSG.
    return {kind:'vn_timed',format_key:hsg?'hsg-'+key:String(key),blueprint_version:route+'-1',sections,hard};
  }
  return {kind:input.kind,format_key:'math',blueprint_version:satBlueprint.version,sections,hard};
}
function showTimedDraft(form,plan){
  form.timedPlan=plan;
  form.elements.minutes.value=plan.sections[0].limit_sec/60;
  form.elements.minutes.readOnly=true;
  form.elements.minutes.closest('label').insertAdjacentHTML('beforebegin','<label><input type="checkbox" name="custom"> Tùy chỉnh · khác đề thật (phút mỗi phần)</label>');
  form.elements.custom.onchange=()=>{
    form.elements.minutes.readOnly=!form.elements.custom.checked;
    if(!form.elements.custom.checked)form.elements.minutes.value=plan.sections[0].limit_sec/60;
  };
  const host=form.parentElement;
  host.querySelector('h3').textContent=(plan.kind==='sat_timed'?'SAT':String(plan.format_key).startsWith('hsg-')?'HSG':'THPT')+' · '+plan.sections.length+' × '+form.elements.minutes.value+' phút · '+wsDraft.length+' câu'+(plan.hard?' · thích ứng (xấp xỉ)':' · cố định');
  for(const el of host.querySelectorAll('[data-draft-up],[data-draft-down]'))el.remove();
  form.querySelector('button.primary').textContent='Giao đề tính giờ';
}
function timedPayload(plan,payload,custom){
  const section=(s,questions=s.questions)=>({id:s.id,module:s.module,limit_sec:custom?payload.p_minutes*60:s.limit_sec,ids:questions.map(q=>q.id),trials:questions.filter(q=>q.experimental).map(q=>q.id)});
  return {...payload,p_plan:{kind:plan.kind,format_key:plan.format_key,blueprint_version:plan.blueprint_version,
    custom,cut:satBlueprint.adaptiveCut,sections:plan.sections.map(s=>section(s)),hard:plan.hard?section(plan.sections[1],plan.hard):null}};
}
