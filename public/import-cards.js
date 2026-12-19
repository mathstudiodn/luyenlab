function importAnswerFields(q){
 if(q.type==='essay')return '';
 if(q.type==='short')return '<label>Đáp số<input name="key" required value="'+esc(q.answer)+'"></label>';
 const mc=q.type==='mc',values=mc?q.choices:q.statements;
 return values.map((v,i)=>'<label>'+ (mc?'Phương án ':'Mệnh đề ')+'ABCD'[i]+'<textarea name="part'+i+'" required>'+esc(v)+'</textarea></label>'+
  (mc?'<label><input type="radio" name="key" required value="'+i+'" '+(q.answer===v?'checked':'')+'>Đáp án đúng</label>':
   '<label><select name="truth'+i+'"><option value="1">Đúng</option><option value="0" '+(!q.answer?.[i]?'selected':'')+'>Sai</option></select></label>')).join('');
}
function editedImport(f,content){
 const q={...content,q:f.elements.stem.value.trim(),why:f.elements.why.value};
 if(!q.q)throw Error('Thiếu đề bài.');
 if(q.type==='short')q.answer=shortKey(f.elements.key.value,q.track);
 if(['mc','tf'].includes(q.type)){
  const parts=[0,1,2,3].map(i=>f.elements['part'+i].value.trim());
  if(parts.includes('')||new Set(parts).size!==4)throw Error('Cần bốn nội dung khác nhau.');
  if(q.type==='mc'){q.choices=parts;q.answer=parts[Number(f.elements.key.value)];}
  else{q.statements=parts;q.answer=parts.map((_,i)=>f.elements['truth'+i].value==='1');}
 }
 return q;
}
function importContent(q){
 const options=q.type==='tf'?q.statements:q.choices;
 return '<small>'+esc(q.source||'')+'</small><div class="question-content">'+richText(q.q)+'</div>'+questionFigure(q)+
 (options||[]).map((x,i)=>{
  const correct=q.type==='tf'?q.answer?.[i]:x===q.answer;
  const label=correct?'✓ Đúng':q.type==='tf'?(correct===false?'✕ Sai':'Chưa rõ'):'';
  return '<div class="hsg-option '+(correct?'key-yes':q.type==='tf'&&correct===false?'key-no':'')+'"><b>'+'ABCD'[i]+'.</b> '+richText(x)+(label?' <strong>'+label+'</strong>':'')+'</div>';
 }).join('')+(q.type==='short'?'<p>Đáp án <output>'+richText(q.answer)+'</output></p>':'')+
 '<div class="hsg-answer"><strong>Lời giải</strong>'+richText(q.why||'Chưa có lời giải.')+'</div>';
}
document.addEventListener('click',event=>{
 const button=event.target.closest('[data-edit-import],[data-cancel-import],[data-apply-import]');
 const card=button?.closest('[data-import-index]');
 if(!card)return;
 const i=Number(card.dataset.importIndex),q=pendingImport[i],host=card.querySelector('[data-question]');
 if(!q)return;
 if(button.hasAttribute('data-edit-import')){
  if(card.closest('form').querySelector('[data-editing]')){alert('Hãy áp dụng hoặc hủy câu đang sửa trước.');return;}
  card.dataset.editing='';
  host.innerHTML='<fieldset><legend>Sửa câu hỏi</legend><label>Nguồn<input name="origin" value="'+esc(q.source||'')+'"></label><label>Đề bài<textarea name="stem" required>'+esc(q.q)+'</textarea></label>'+importAnswerFields(q)+'<label>Lời giải<textarea name="why">'+esc(q.why||'')+'</textarea></label><div class="actions"><button type="button" data-apply-import>Áp dụng</button><button type="button" data-cancel-import>Hủy</button></div><p role="alert"></p></fieldset>';
  host.querySelector('[name=stem]').focus();
  button.hidden=true;
  return;
 }
 if(button.hasAttribute('data-apply-import')){
  try{
   const fields=[...host.querySelectorAll('input,textarea,select')];
   if(fields.some(x=>!x.reportValidity()))return;
   const elements=Object.fromEntries(fields.filter(x=>x.type!=='radio'||x.checked).map(x=>[x.name,x]));
   const next=editedImport({elements},q);
   next.source=elements.origin.value.trim();
   if(promptImageCount(next.q,next.image)>3)throw Error('Đề bài có quá 3 hình.');
   next.review_flags=reviewFlags(next);
   if(next.review_flags.length)next.status='draft';
   const add=duplicateIndex();
   bank.forEach(r=>add(r,questionLabel(r)));
   pendingImport.forEach((r,j)=>{if(j!==i)add(r,'câu '+(j+1));});
   const duplicate=add(next,'');
   if(duplicate)card.querySelector('[name=row]').checked=false;
   card.querySelector('[data-import-alert]').textContent=[...next.review_flags,duplicate?duplicateCaption(duplicate):'',next.status==='draft'?'Bản nháp':''].filter(Boolean).join(' · ');
   Object.assign(q,next);
  }catch(e){host.querySelector('[role=alert]').textContent=e.message;return;}
 }
 delete card.dataset.editing;
 card.querySelector('[data-edit-import]').hidden=false;
 host.innerHTML=importContent(q);
 window.MathJax?.typesetPromise?.([host]).catch(()=>{});
});
