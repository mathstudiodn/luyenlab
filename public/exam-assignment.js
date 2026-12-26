// Admin-only editor. Only ids and timing metadata cross the assignment RPC.
function assignmentOptions(){
  const coverage=satCoverage(bank);
  return `<label>Loại bài giao<select name="kind">
    <option value="practice">Luyện tập</option><option value="vn_timed">Thi thử THPT tính giờ</option>
    <option value="sat_timed">SAT tính giờ</option></select></label>
    <fieldset hidden data-format="vn_timed"><legend>Thi thử THPT</legend>
    <label>Định dạng<select name="formatKey">${Object.entries(vnFormats).map(([key,f])=>'<option value="'+key+'">'+(key==='190'?'Tốt nghiệp · ':'')+vnLimits[key]/60+' phút · '+Object.values(f).join('/')+'</option>').join('')}</select></label>
    <label>Phạm vi tốt nghiệp<select name="cutoff">${graduationChapters().map(c=>'<option value="'+esc(c.key)+'">'+esc(c.name+' · '+c.chapter)+'</option>').join('')}</select></label></fieldset>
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
  if(timed)e.track.value=kind==='sat_timed'?'sat':'vn';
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
function timedPlan(pool,input){
  const sat=input.kind==='sat_timed';
  let sections,hard=null;
  if(sat){
    const test=buildSatTest(satBlueprint,pool,{module:input.satSection,experimental:!!input.experimental});
    sections=test.sections;
    if(input.adaptive&&sections.length===2)hard=satHardVariant(test,pool);
  }else{
    const key=Number(input.formatKey),grade=Number(input.grade);
    const leaves=catalogLeaves().filter(l=>l.track==='vn'&&Number(l.grade)===grade);
    const questions=buildVnTest(pool,key,grade,leaves.map(l=>l.id),true,input.cutoff);
    if(!questions||questions.some(q=>!q))throw Error(key===190?graduationBuild(pool,input.cutoff).missing.join('; '):'Thiếu câu hỏi trong khối đã chọn. Cần '+Object.entries(vnFormats[key]).map(([t,n])=>n+' '+t).join(', '));
    sections=[{id:'vn-'+key,module:1,limit_sec:vnLimits[key],questions}];
  }
  return {kind:input.kind,format_key:sat?'math':input.formatKey,blueprint_version:sat?satBlueprint.version:'vn-1',sections,hard};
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
  host.querySelector('h3').textContent=(plan.kind==='sat_timed'?'SAT':'THPT')+' · '+plan.sections.length+' × '+form.elements.minutes.value+' phút · '+wsDraft.length+' câu'+(plan.hard?' · thích ứng (xấp xỉ)':' · cố định');
  for(const el of host.querySelectorAll('[data-draft-up],[data-draft-down]'))el.remove();
  form.querySelector('button.primary').textContent='Giao đề tính giờ';
}
function timedPayload(plan,payload,custom){
  const section=(s,questions=s.questions)=>({id:s.id,module:s.module,limit_sec:custom?payload.p_minutes*60:s.limit_sec,ids:questions.map(q=>q.id),trials:questions.filter(q=>q.experimental).map(q=>q.id)});
  return {...payload,p_plan:{kind:plan.kind,format_key:plan.format_key,blueprint_version:plan.blueprint_version,
    custom,cut:satBlueprint.adaptiveCut,sections:plan.sections.map(s=>section(s)),hard:plan.hard?section(plan.sections[1],plan.hard):null}};
}
