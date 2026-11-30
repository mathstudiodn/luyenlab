function plainPrompt(value){return String(value??'').replace(/\[\[\/?(?:bold|italic|underline|normal|left|center)\]\]/g,'');}
const promptStyles={bold:'strong',italic:'em',underline:'u',normal:'span',left:'span',center:'span'};
function formattedText(value){
  const source=String(value??''),tokens=/\[\[(\/?)(bold|italic|underline|normal|left|center)\]\]/g;
  const stack=[],parts=[];
  let start=0;
  for(const token of source.matchAll(tokens)){
    const [,close,name]=token;
    parts.push(renderQuestionTables(source.slice(start,token.index),renderMediaText));
    if(!close){parts.push('<'+promptStyles[name]+' class="fmt-'+name+'">');stack.push(name);}
    else if(stack.at(-1)===name){parts.push('</'+promptStyles[stack.pop()]+'>');}
    else parts.push(esc(token[0]));
    start=token.index+token[0].length;
  }
  parts.push(renderQuestionTables(source.slice(start),renderMediaText));
  while(stack.length)parts.push('</'+promptStyles[stack.pop()]+'>');
  return parts.join('');
}
function formatBar(){
  return '<div class="format-bar" role="group" aria-label="Định dạng phần đề đã chọn">'+Object.entries({left:'Căn trái',center:'Căn giữa',bold:'Đậm',italic:'Nghiêng',underline:'Gạch chân',normal:'Bình thường'}).map(([key,label])=>'<button type="button" data-format-prompt="'+key+'">'+label+'</button>').join('')+'</div>';
}
document.addEventListener('click',event=>{
  const key=event.target.closest('[data-format-prompt]')?.dataset.formatPrompt;
  if(!Object.hasOwn(promptStyles,key))return;
  const form=event.target.closest('form'),field=form.elements.q;
  let start=field.selectionStart,end=field.selectionEnd;
  if(start===end){start=0;end=field.value.length;}
  const open='[['+key+']]',close='[[/'+key+']]';
  let text=field.value.slice(start,end);
  if(key==='normal')text=text.replace(/\[\[\/?(?:bold|italic|underline|normal)\]\]/g,'');
  if(field.value.length-(end-start)+open.length+text.length+close.length>field.maxLength)return;
  field.setRangeText(open+text+close,start,end,'end');field.focus();
  field.setSelectionRange(start+open.length,start+open.length+text.length);
});
const subjectScopes=new Map();
function subjectScope(name,items){
  const state=subjectScopes.get(name)||{};
  subjectScopes.set(name,state);
  let rows=items;
  const selects=[];
  for(const [key,label] of [['track','Lộ trình'],['grade','Lớp'],['topic','Chương / Domain'],['catalog_id','Tên bài / Skill']]){
    if(key==='grade'&&state.track!=='vn'){state.grade='';continue;}
    const names=new Map(catalogLeaves().map(l=>[l.id,l.name]));
    const values=key==='track'?['vn','sat']:key==='grade'?['10','11','12']:[...new Set(rows.map(r=>String(r[key]??'')).filter(Boolean))];
    if(!values.includes(state[key]))state[key]='';
    selects.push('<label>'+label+'<select data-scope="'+name+'" data-key="'+key+'"><option value="">Tất cả</option>'+values.map(v=>'<option value="'+esc(v)+'" '+(state[key]===v?'selected':'')+'>'+esc(key==='track'?(v==='vn'?'THPT':'SAT'):key==='catalog_id'?names.get(v)||v:v)+'</option>').join('')+'</select></label>');
    if(state[key])rows=rows.filter(r=>String(r[key])===state[key]);
  }
  return {rows,html:'<div class="bank-filters">'+selects.join('')+'</div>'};
}
function scopeMatch(name,row){
  return Object.entries(subjectScopes.get(name)||{}).every(([k,v])=>!v||String(row?.[k])===v);
}
function filterOutline(){
  const leaves=catalogLeaves().map(l=>({...l,catalog_id:l.id})),scope=subjectScope('catalog',leaves);
  const ids=new Set(scope.rows.map(l=>l.id)),root=document.querySelector('#catalog-outline');
  if(!root)return;
  document.querySelector('#catalog-filters').innerHTML=scope.html;
  const active=Object.values(subjectScopes.get('catalog')).some(Boolean);
  root.querySelectorAll('[data-outline-id]').forEach(el=>el.hidden=active&&!ids.has(el.dataset.outlineId));
  root.querySelectorAll('details').forEach(el=>el.hidden=active&&!el.querySelector('[data-outline-id]:not([hidden])'));
}
function filterAdminResults(pageNumber=1){
  const first=document.querySelector('[data-scope="adminRecords"]');
  if(!first)return;
  const scope=subjectScope('adminRecords',adminRecords.flatMap(x=>x.result.questions.map(q=>({...q,track:x.result.track}))));
  first.closest('.bank-filters').outerHTML=scope.html;
  const rows=[...document.querySelectorAll('[data-record-row]')];
  const matches=rows.filter(el=>{
    const r=adminRecords[Number(el.dataset.recordRow)].result;
    return r.questions.some(q=>scopeMatch('adminRecords',{...q,track:r.track}));
  });
  const visible=new Set(matches.slice((pageNumber-1)*10,pageNumber*10));
  rows.forEach(el=>el.hidden=!visible.has(el));
  document.querySelector('#record-count').textContent=matches.length+' bài phù hợp';
  document.querySelector('#record-pages').innerHTML=(pageNumber>1?'<button data-record-page="'+(pageNumber-1)+'">Trang trước</button>':'')+(matches.length>pageNumber*10?'<button data-record-page="'+(pageNumber+1)+'">Trang sau</button>':'');

}
document.addEventListener('change',event=>{
  const t=event.target;
  if(t.id==='bank-size'){bankSize=Number(t.value);bankPage=1;renderSavedBank();return;}
  if(t.matches('#quick-form [name=grade]')){
    const groups=[...quickChoices(t.value).values()],form=t.form;
    form.elements.chapter.innerHTML=optionsFor(groups,g=>g.key,g=>g.label);
    form.elements.leaf.innerHTML=quickLessons(groups[0]);form.querySelector('button').disabled=!groups.length;
    form.querySelector('[role=status]').textContent=groups.length?'':'Chưa có câu phù hợp.';
  }
  if(!t.dataset.scope)return;
  const name=t.dataset.scope,state=subjectScopes.get(name),key=t.dataset.key;
  state[key]=t.value;
  const keys=['track','grade','topic','catalog_id'];
  keys.slice(keys.indexOf(key)+1).forEach(k=>state[k]='');
  if(name==='bank'){bankPage=1;bankSelection.clear();renderSavedBank();}
  if(name==='coverage')t.closest('.panel').innerHTML=coveragePanel();
  if(name==='reports')void loadReports(t.closest('[data-view]'));
  if(name==='catalog')filterOutline();
  if(name==='adminRecords'){filterAdminResults();document.querySelector('#admin-detail').replaceChildren();}
});
document.addEventListener('click',event=>{
  const recordPage=event.target.closest('[data-record-page]');
  if(recordPage){filterAdminResults(Number(recordPage.dataset.recordPage));document.querySelector('#admin-detail').replaceChildren();return;}
  const turn=event.target.closest('[data-turn]');if(!turn)return;
  bankPage+=Number(turn.dataset.turn);renderSavedBank();
});
