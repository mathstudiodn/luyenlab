function plainPrompt(value){return String(value??'').replace(/\[\[\/?(?:bold|italic|underline|normal|left|center|right|justify)\]\]/g,'');}
const promptStyles={bold:'strong',italic:'em',underline:'u',normal:'span',left:'span',center:'span',right:'span',justify:'span'};
function formattedText(value){
  const source=String(value??''),tokens=/\[\[(\/?)(bold|italic|underline|normal|left|center|right|justify)\]\]/g;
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
const formatLabels={bold:'In đậm',italic:'In nghiêng',underline:'Gạch chân',left:'Căn trái',center:'Căn giữa',right:'Căn phải',justify:'Căn đều hai bên',normal:'Xóa định dạng chữ',clearAlign:'Xóa căn lề'};
const formatAlign=['left','center','right','justify'];
const formatInline=['bold','italic','underline'];
function formatIcon(key){
  if(formatAlign.includes(key)){
    const starts=key==='left'?[3,3,3,3]:key==='center'?[3,6,3,6]:key==='right'?[3,9,3,9]:[3,3,3,3];
    const ends=key==='left'?[21,15,21,15]:key==='center'?[21,18,21,18]:[21,21,21,21];
    return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">'+starts.map((x,i)=>'<path d="M'+x+' '+(5+i*4.5)+'H'+ends[i]+'"/>').join('')+'</svg>';
  }
  if(key==='clearAlign')return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M3 5h18M3 10h18M3 15h9M3 20h9M15 15l6 6M21 15l-6 6"/></svg>';
  return {bold:'<b>B</b>',italic:'<i>I</i>',underline:'<u>U</u>',normal:'Tx'}[key];
}
function formatBar(){
  const button=key=>'<button type="button" data-format-prompt="'+key+'" title="'+formatLabels[key]+'" aria-label="'+formatLabels[key]+'" '+(['normal','clearAlign'].includes(key)?'':'aria-pressed="false"')+'>'+formatIcon(key)+'</button>';
  return '<div class="format-bar" role="toolbar" aria-label="Định dạng đề bài"><div role="group" aria-label="Kiểu chữ">'+formatInline.map(button).join('')+'</div><div role="group" aria-label="Căn lề">'+formatAlign.map(button).join('')+button('clearAlign')+'</div><div role="group" aria-label="Xóa định dạng">'+button('normal')+'</div></div>';
}
function formatRange(field){
  let start=field.selectionStart,end=field.selectionEnd;
  if(start===end){start=0;end=field.value.length;}
  // Expand a selection around immediately enclosing paired markers to avoid crossing tags.
  let match;
  while((match=field.value.slice(0,start).match(/\[\[(bold|italic|underline|normal|left|center|right|justify)\]\]$/))){
    const close='[[/'+match[1]+']]';if(!field.value.startsWith(close,end))break;
    start-=match[0].length;end+=close.length;
  }
  return {start,end,text:field.value.slice(start,end)};
}
function formatActive(text,key){return text.includes('[['+key+']]')&&text.includes('[[/'+key+']]');}
function syncFormat(field){
  if(!field?.matches('#question-form [name=q]'))return;
  const {text}=formatRange(field);const alignment=formatAlign.find(k=>formatActive(text,k));
  field.form.querySelectorAll('[data-format-prompt][aria-pressed]').forEach(b=>{const k=b.dataset.formatPrompt;b.setAttribute('aria-pressed',String(formatAlign.includes(k)?alignment===k:formatActive(text,k)));});
}
document.addEventListener('pointerdown',event=>{if(event.target.closest('[data-format-prompt]'))event.preventDefault();});
for(const name of ['select','input','keyup','focusin','pointerup'])document.addEventListener(name,event=>syncFormat(event.target));
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-format-prompt]');if(!button)return;
  const key=button.dataset.formatPrompt,field=button.closest('form')?.elements.q;if(!field)return;
  const {start,end,text}=formatRange(field);if(!text)return;
  const remove=(value,keys)=>value.replace(new RegExp('\\[\\[/?(?:'+keys.join('|')+')\\]\\]','g'),'');
  let next=text;
  if(key==='normal')next=remove(text,[...formatInline,'normal']);
  else if(key==='clearAlign')next=remove(text,formatAlign);
  else if(formatAlign.includes(key)){next='[['+key+']]'+remove(text,formatAlign)+'[[/'+key+']]';}
  else if(formatActive(text,key))next=remove(text,[key]);
  else next='[['+key+']]'+text+'[[/'+key+']]';
  if(field.maxLength>=0&&field.value.length-(end-start)+next.length>field.maxLength)return;
  field.setRangeText(next,start,end,'end');field.focus();field.setSelectionRange(start,start+next.length);syncFormat(field);
  field.dispatchEvent(new Event('input',{bubbles:true}));
});
const subjectScopes=new Map();
function subjectScope(name,items){
  const state=subjectScopes.get(name)||{};
  subjectScopes.set(name,state);
  let rows=items.map(vmScopeRow);
  const selects=[];
  for(const [key,label] of [['track','Lộ trình'],['grade','Lớp'],['topic','Chương / chủ đề'],['catalog_id','Tên bài / kỹ năng']]){
    if(key==='grade'&&!['vn','vietmath'].includes(state.track)){state.grade='';continue;}
    const names=new Map(catalogLeaves().map(l=>[l.id,state.track==='vietmath'?vmLeaf(l).name:l.name]));
    const values=key==='track'?(name==='bank'?['vn','vietmath','sat','hsg']:['bank','reports','adminRecords','coverage'].includes(name)?['vn','vietmath','sat']:['vn','sat']):key==='grade'?['10','11','12']:[...new Set(rows.map(r=>String(r[key]??'')).filter(Boolean))];
    if(!values.includes(state[key]))state[key]='';
    selects.push('<label>'+label+'<select data-scope="'+name+'" data-key="'+key+'"><option value="">Tất cả</option>'+values.map(v=>'<option value="'+esc(v)+'" '+(state[key]===v?'selected':'')+'>'+esc(key==='track'?(v==='vn'?'THPT':v==='vietmath'?'VietMath':v==='hsg'?'Học sinh giỏi (HSG)':'SAT'):key==='catalog_id'?names.get(v)||v:v)+'</option>').join('')+'</select></label>');
    if(state[key])rows=rows.filter(r=>String(r[key])===state[key]);
  }
  return {rows,html:'<div class="bank-filters">'+selects.join('')+'</div>'};
}
function scopeMatch(name,row){
  row=vmScopeRow(row);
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
    form.querySelector('[role=status]').textContent=groups.length?'':say('Chưa có câu phù hợp.','No matching questions.');
  }
  if(!t.dataset.scope)return;
  const name=t.dataset.scope,state=subjectScopes.get(name),key=t.dataset.key;
  if(name==='bank'&&key==='track'&&t.value==='hsg'){void go('hsg');return;}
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
