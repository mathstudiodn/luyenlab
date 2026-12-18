/* V5: classification is a suggestion, never a background database write. */
const aiEnabled=()=>read('tmath-ai-enabled',true);
const aiCache=()=>read('tmath-ai-cache-v7',{});
const aiReview=new Map();
const aiLeaf=id=>catalogLeaves().find(l=>l.id===id);
const aiLabel=r=>r?.source==='file'?r.reason:r?`${r.confidence===undefined?'':Math.round(r.confidence*100)+'% (AI tự đánh giá) · '}${r.reason||''}${aiModelInfo(r)}`:'';
const aiNeeds=r=>!r||!r.id||!r.difficulty||r.confidence<.8;
async function aiReadResponse(res){
  const contentType=res.headers.get('content-type')||'';
  if(!contentType.toLowerCase().includes('application/json'))throw Error(`API AI trả về ${contentType||'phản hồi không rõ kiểu'} (HTTP ${res.status}). Xem Runtime Logs và so sánh tên miền pages.dev với tên miền riêng.`);
  let body;try{body=await res.json();}catch{throw Error('API AI trả về JSON không hợp lệ. Kiểm tra nhật ký Functions.');}
  if(!res.ok)throw Error((body?.error?body.error+aiModelInfo(body)+(body.attempts?.length?' · Các lượt: '+body.attempts.map(a=>a.model+' HTTP '+a.status+(a.code?' '+a.code:'')).join(' → '):''):'')||`Lỗi API (HTTP ${res.status}).`);
  return body;
}
const aiFunctionLabels={classify:'Phân loại câu hỏi',pdf:'Nhập PDF',ocr:'Ảnh / OCR',review:'Kiểm tra đáp án và lời giải'};
function aiModelInfo(body){return body?.model?' · '+body.model+(body.fallbackUsed?' (dự phòng)':''):'';}
async function checkAIConnection(button){
 const notice=document.querySelector('[data-ai-setting-status]'),host=document.querySelector('[data-ai-models]');
 button.disabled=true;notice.textContent='Đang tải cấu hình…';
 try{const {data}=await db.auth.getSession();if(!data.session)throw Error('Phiên Admin đã hết hạn.');
 const headers={Authorization:'Bearer '+data.session.access_token,'Content-Type':'application/json'};
 const body=await aiReadResponse(await fetch('/api/ai-status',{headers,cache:'no-store'}));
 if(body.version!=='7.4')throw Error('API chưa cập nhật V7.4.');
 notice.textContent=body.keyReady?'API V7.4 hoạt động; có API key. Chưa gọi Gemini.':'Thiếu GEMINI_API_KEY.';
 host.innerHTML='';
 for(const [kind,label] of Object.entries(aiFunctionLabels)){
 const group=document.createElement('section');group.className='ws-hit';
 const cfg=body.configured[kind];group.innerHTML='<h3>'+esc(label)+'</h3>';
 if(cfg.error)group.insertAdjacentHTML('beforeend','<p>'+esc(cfg.error)+'</p>');
 cfg.models.forEach((model,i)=>{const row=document.createElement('div');row.className='ai-model-row';row.innerHTML='<span>'+esc(i?'Dự phòng '+i:'Chính')+' · <strong>'+esc(model)+'</strong></span><button type="button">Kiểm thử</button><span role="status">Chưa thử</span>';
 const b=row.querySelector('button'),result=row.querySelector('[role=status]');b.disabled=!body.keyReady;b.onclick=async()=>{b.disabled=true;result.textContent='Đang gọi Gemini…';try{const r=await aiReadResponse(await fetch('/api/ai-status',{method:'POST',headers,body:JSON.stringify({kind,model})}));result.textContent='Hoạt động · '+r.model;}catch(e){result.textContent=e.message;}finally{b.disabled=false;}};group.append(row);});
 host.append(group);}
 }catch(e){notice.textContent=e.message;}finally{button.disabled=false;}
}
async function classifyBatch(questions){
  if(!aiEnabled())throw Error('AI đang tắt trong Cài đặt Admin.');
  if(!isAdmin)throw Error('Cần đăng nhập Admin.');
  await loadCatalog();
  if(revision===null)throw Error('Cần lưu danh mục vào Supabase trước khi dùng AI.');
  const {data}=await db.auth.getSession();if(!data.session)throw Error('Phiên Admin đã hết hạn.');
  const cache=aiCache(),keys=await Promise.all(questions.map(async q=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([config.url,revision,q]))))).map(b=>b.toString(16).padStart(2,'0')).join('')));
  const catalogRevision=revision;const out=keys.map(k=>cache[k]?.until>Date.now()?cache[k].result:null);
  for(let start=0;start<questions.length;start+=8){
    const indices=questions.map((_,i)=>i).slice(start,start+8).filter(i=>!out[i]);if(!indices.length)continue;
    if(!aiEnabled()||!isAdmin||revision!==catalogRevision)throw Error('Đã dừng phân loại.');
    const res=await fetch('/api/classify-questions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({revision:catalogRevision,questions:indices.map(i=>questions[i])})});
    const body=await aiReadResponse(res);
    if(body.results?.length!==indices.length)throw Error('Kết quả AI không đầy đủ.');
    indices.forEach((i,j)=>{out[i]={...body.results[j],...(body.model?{model:body.model,fallbackUsed:body.fallbackUsed}:{})};cache[keys[i]]={until:Date.now()+7*86400000,result:out[i]};});
    try{save('tmath-ai-cache-v7',Object.fromEntries(Object.entries(cache).filter(([,v])=>v.until>Date.now()).slice(-300)));}catch{}
  }
  return out;
}
function aiPayload(q,locks={}){return {q:String(q.q||'').slice(0,12000),why:String(q.why||'').slice(0,5000),choices:(q.choices||[]).map(v=>String(v).slice(0,2000)),statements:(q.statements||[]).map(v=>String(v).slice(0,2000)),type:q.type||'',...locks};}
const aiEditorState=new WeakMap();let aiTimer;
function editorAIState(f){if(!aiEditorState.has(f))aiEditorState.set(f,{locks:new Set(),seq:0,last:''});return aiEditorState.get(f);}
function editorAIInput(f){const s=editorAIState(f),e=f.elements;const choices=e.type.value==='mc'?Array.from({length:4},(_,i)=>e['option'+i].value).filter(Boolean):[],statements=e.type.value==='tf'?Array.from({length:4},(_,i)=>e['statement'+i].value).filter(Boolean):[];const type=s.locks.has('type')||editingQuestion?e.type.value:statements.length?'tf':choices.length?'mc':e.type.value==='short'&&e.answer.value?'short':e.type.value==='essay'?'essay':'';return aiPayload({q:e.q.value,why:e.why.value,choices,statements,type},{track:e.track.value,grade:e.track.value!=='sat'?e.grade.value:'',topic:e.chapter.value,catalog_id:e.topic.value==='existing'?'':e.topic.value,difficulty:e.difficulty.value});}
async function suggestEditor(f,manual=false){
  if(!f?.isConnected||editingQuestion)return;
  if(!aiEnabled()){if(manual)f.querySelector('[data-ai-editor-status]').textContent='AI đang tắt trong Cài đặt Admin.';return;}
  const s=editorAIState(f),payload=editorAIInput(f),key=JSON.stringify(payload),notice=f.querySelector('[data-ai-editor-status]');
  if(f.elements.track.value==='hsg'){
    if(!manual)return;
    const e=f.elements,seq=++s.seq;
    notice.textContent='Đang tìm bài HSG tương ứng…';
    try{
      const [r]=await classifyBatch([{...payload,track:'vn',catalog_id:'',difficulty:'',topic:''}]);
      if(!f.isConnected||s.seq!==seq||e.track.value!=='hsg')return;
      const leaf=f.hsgRows?.find(l=>l.source_id&&l.source_id===r.id);
      if(leaf&&!e.topic.value&&(!e.grade.value||Number(e.grade.value)===leaf.grade)&&(!e.chapter.value||e.chapter.value===leaf.topic)){
        e.grade.value=leaf.grade;fields();e.chapter.value=leaf.topic;fields();e.topic.value=leaf.id;
      }
      notice.textContent=leaf?'Bài gợi ý · '+leaf.path+' · Thầy chọn mức HSG 1–5.':'Chưa có bài tương ứng. Hãy chọn thủ công.';
    }catch(err){notice.textContent=err.message;}
    return;
  }
  if(payload.q.trim().length<8||(!manual&&s.last===key))return;
  if(payload.catalog_id&&payload.difficulty&&payload.type)return;
  const seq=++s.seq;s.last=key;notice.textContent='Đang phân tích…';
  try{const [r]=await classifyBatch([payload]);if(!isAdmin||!f.isConnected||seq!==s.seq||JSON.stringify(editorAIInput(f))!==key||!aiEnabled())return;
    const e=f.elements,l=aiLeaf(r.id);if(l&&(!e.track.value||e.track.value===l.track)&&(!e.grade.value||l.track==='sat'||Number(e.grade.value)===l.grade)&&(!e.chapter.value||e.chapter.value===l.topic)){if(!e.track.value)e.track.value=l.track;if(!e.grade.value&&l.grade)e.grade.value=l.grade;fields();if(!e.chapter.value)e.chapter.value=l.topic;fields();if(!e.topic.value)e.topic.value=l.id;}
    if(!e.difficulty.value&&r.difficulty)e.difficulty.value=r.difficulty;
    if(!s.locks.has('type')&&!payload.type&&r.type&&!(r.type==='tf'&&e.track.value==='sat')){e.type.value=r.type;updateAnswerFields(f);}
    notice.textContent=(aiNeeds(r)?'Cần kiểm tra · ':'AI gợi ý · ')+aiLabel(r);s.last=JSON.stringify(editorAIInput(f));
  }catch(e){if(f.isConnected&&seq===s.seq){notice.textContent=e.message;s.last='';}}
}
function scheduleEditorAI(f){clearTimeout(aiTimer);const s=editorAIState(f);s.seq++;if(aiEnabled())aiTimer=setTimeout(()=>suggestEditor(f),2500);}
function aiSettings(){return `<section class="panel"><h2>Cài đặt AI</h2><p class="muted">TMath V8.3</p><label><input type="checkbox" data-ai-enabled ${aiEnabled()?'checked':''}> Bật AI phân loại (trình duyệt này)</label><p>Gửi nội dung câu hỏi và danh mục tới Gemini khi bật. Không gửi tài khoản học sinh. Điểm chắc chắn là tự đánh giá của AI.</p><button type="button" data-ai-check>Tải cấu hình model AI</button><p>Kiểm thử riêng model chính và dự phòng (mỗi lần kiểm thử dùng một lượt API). Tự chuyển model khi hết hạn mức, lỗi tạm thời hoặc model không tồn tại.</p><button type="button" data-ai-discover>Danh sách model Gemini thực tế</button><pre data-ai-discovery></pre><div data-ai-models></div><button type="button" data-ai-sync>Đồng bộ danh mục</button><button type="button" data-ai-clear> Xóa bộ nhớ đệm AI </button><p data-ai-setting-status role="status"></p></section>`;}
let aiImportLocks={},aiImportResults=new Map();
function importAIControls(){return `<div class="ai-panel"><button type="button" data-ai-import>AI gợi ý các câu còn thiếu</button><label><input type="checkbox" data-ai-filter> Chỉ hiện câu cần kiểm tra</label><label>Bài/Skill cho các câu đã chọn <select data-ai-bulk-leaf><option value="">Giữ hiện tại</option>${optionsFor(catalogLeaves(),l=>l.id,l=>l.path)}</select></label><label>Mức độ <select data-ai-bulk-difficulty><option value="">Giữ hiện tại</option><option value="Easy">Dễ</option><option value="Medium">Trung bình</option><option value="Hard">Khó</option></select></label><button type="button" data-ai-bulk>Áp dụng phân loại hàng loạt</button><p data-ai-import-status role="status"></p></div>`;}
function importRowAI(i){const q=pendingImport[i];return `<div class="ai-row" data-ai-row="${i}"><label>Bài/Skill <select data-ai-row-leaf><option value="">Chưa phân loại</option>${optionsFor(catalogLeaves().filter(l=>(!q.vietmath&&!['tf','essay'].includes(q.type))||l.track==='vn'),l=>l.id,l=>q.vietmath?vmLeaf(l).path:l.path)}</select></label><label>Mức độ <select data-ai-row-difficulty><option value="">Chưa chọn</option><option value="Easy">Dễ</option><option value="Medium">Trung bình</option><option value="Hard">Khó</option></select></label><p data-ai-row-status></p></div>`;}
function refreshImportAI(){for(const el of document.querySelectorAll('[data-ai-row]')){const i=Number(el.dataset.aiRow),q=pendingImport[i],r=aiImportResults.get(i);if(!q)continue;el.querySelector('[data-ai-row-leaf]').value=q.catalog_id||'';el.querySelector('[data-ai-row-difficulty]').value=q.difficulty||'';const need=!q.catalog_id||!q.difficulty||!!q.review_flags?.length||(r&&aiNeeds(r));el.querySelector('[data-ai-row-status]').textContent=(need?'Cần kiểm tra · ':'')+aiLabel(r);el.closest('article').hidden=!!document.querySelector('[data-ai-filter]')?.checked&&!need;}}
function applyImportLeaf(q,l){if(!l){q.catalog_id=null;q.track=aiImportLocks.track||'';q.grade=aiImportLocks.grade||null;q.topic=aiImportLocks.topic||'';return;}if(['tf','essay'].includes(q.type)&&l.track==='sat')throw Error('SAT không hỗ trợ Đúng/Sai.');if(q.type==='short'&&q.status!=='draft')shortKey(q.answer,l.track);Object.assign(q,{track:l.track,grade:l.grade,topic:l.topic,catalog_id:l.id});}
async function suggestImport(){const form=document.querySelector('#tex-save');if(!form)return;if(!aiEnabled()){form.querySelector('[data-ai-import-status]').textContent='AI đang tắt trong Cài đặt Admin.';return;}const btn=form.querySelector('[data-ai-import]'),notice=form.querySelector('[data-ai-import-status]'),rows=pendingImport;btn.disabled=true;try{const indices=rows.map((q,i)=>i).filter(i=>!rows[i].catalog_id||!rows[i].difficulty);for(let start=0;start<indices.length;start+=8){const chunk=indices.slice(start,start+8),inputs=chunk.map(i=>{const q=rows[i];return aiPayload(q,{track:q.track,grade:q.grade,topic:q.topic,catalog_id:q.catalog_id,difficulty:q.difficulty});});const results=await classifyBatch(inputs);if(!form.isConnected||rows!==pendingImport||!aiEnabled()||!isAdmin)return;chunk.forEach((i,j)=>{const q=rows[i],r=results[j];if(JSON.stringify(aiPayload(q,{track:q.track,grade:q.grade,topic:q.topic,catalog_id:q.catalog_id,difficulty:q.difficulty}))!==JSON.stringify(inputs[j]))return;aiImportResults.set(i,r);try{if(!q.catalog_id&&aiLeaf(r.id)){const l=aiLeaf(r.id);if((!q.track||l.track===q.track)&&(!q.grade||l.grade===q.grade)&&(!q.topic||l.topic===q.topic))applyImportLeaf(q,l);}if(!q.difficulty)q.difficulty=r.difficulty;}catch(e){aiImportResults.set(i,{...r,id:'',reason:e.message});}});refreshImportAI();notice.textContent=`Đã xử lý ${Math.min(start+8,indices.length)}/${indices.length} câu.`;}if(!indices.length)notice.textContent='Không có trường còn thiếu.';}catch(e){notice.textContent=e.message;}finally{btn.disabled=false;}}
function missingBankClass(q){return !q.catalog_id||!aiLeaf(q.catalog_id);}
async function oldAI(){if(!aiEnabled())return alert('AI đang tắt.');const rows=bank.filter(q=>missingBankClass(q)&&(!bankSelection.size||bankSelection.has(q.id)));if(!rows.length)return alert('Không có câu cũ thiếu bài/skill trong phạm vi chọn.');popup(`<h2>Gợi ý phân loại câu cũ</h2><p>Giữ nguyên lộ trình, lớp, chương, loại và mức độ hiện có. Chỉ lưu khi xác nhận.</p><p id="old-ai-status" role="status"></p><div id="old-ai-rows"></div><button type="button" id="old-ai-save" disabled>Lưu các đề xuất đã chọn</button>`);const host=document.querySelector('#old-ai-rows'),status=document.querySelector('#old-ai-status'),button=document.querySelector('#old-ai-save');const proposals=[];button.onclick=async()=>{button.disabled=true;let count=0;try{for(const input of host.querySelectorAll('input:checked')){const {q,r}=proposals[Number(input.value)],l=aiLeaf(r.id);if(!l||!missingBankClass(q)||l.track!==q.track||l.grade!==q.grade||l.topic!==q.topic)continue;const {error}=await db.from('studio_questions').update({catalog_id:l.id}).eq('id',q.id).eq('version',q.version).select('id').single();if(error)throw error;count++;input.checked=false;input.disabled=true;aiReview.delete(q.id);}status.textContent=`Đã lưu ${count} câu.`;await loadBank();renderSavedBank();}catch{status.textContent=`Đã lưu ${count} câu; có lỗi hoặc phiên bản đã thay đổi. Tải lại trước khi thử lại.`;}finally{button.disabled=false;}};
  try{for(let i=0;i<rows.length;i+=8){const chunk=rows.slice(i,i+8),results=await classifyBatch(chunk.map(q=>aiPayload(q,{track:q.track,grade:q.grade,topic:q.topic,difficulty:q.difficulty})));if(!host.isConnected||!modal.open||!isAdmin||!aiEnabled())return;chunk.forEach((q,j)=>{const r=results[j],l=aiLeaf(r.id),n=proposals.push({q,r})-1;aiReview.set(q.id,r);host.insertAdjacentHTML('beforeend',`<article><label><input type="checkbox" value="${n}" ${l?'':'disabled'} ${l&&!aiNeeds(r)?'checked':''}> ${esc(q.q.slice(0,100))}</label><p>${esc(l?.path||'Chưa xác định')} · ${esc(aiLabel(r))}</p></article>`);});status.textContent=`Đã phân tích ${Math.min(i+8,rows.length)}/${rows.length}`;button.disabled=false;}}catch(e){status.textContent=e.message;}}
function initAI(){
 app.addEventListener('input',e=>{if(e.target.form?.id==='question-form'&&['q','why','answer',...Array.from({length:4},(_,i)=>['option'+i,'statement'+i]).flat()].includes(e.target.name))scheduleEditorAI(e.target.form);});
 app.addEventListener('change',e=>{const t=e.target,f=t.form;if(f?.id==='question-form'&&['track','grade','chapter','topic','difficulty','type'].includes(t.name)){const s=editorAIState(f);s.locks.add(t.name);if(t.name==='topic'&&aiLeaf(t.value)){const l=aiLeaf(t.value);f.elements.track.value=l.track;f.elements.grade.value=l.grade||'';fields();f.elements.chapter.value=l.topic;fields();f.elements.topic.value=l.id;}scheduleEditorAI(f);}if(t.hasAttribute('data-ai-enabled')){save('tmath-ai-enabled',t.checked);clearTimeout(aiTimer);}if(t.hasAttribute('data-ai-filter'))refreshImportAI();if(t.matches('[data-ai-row-leaf],[data-ai-row-difficulty]')){const i=Number(t.closest('[data-ai-row]').dataset.aiRow),q=pendingImport[i];try{if(t.hasAttribute('data-ai-row-leaf'))applyImportLeaf(q,aiLeaf(t.value));else q.difficulty=t.value;aiImportResults.delete(i);}catch(e){alert(e.message);}refreshImportAI();}if(t.hasAttribute('data-ai-bank-filter')){bankFilters.ai=t.checked;bankPage=1;renderSavedBank();}});
 app.addEventListener('click',e=>{const t=e.target.closest('button');if(!t||!isAdmin)return;if(t.hasAttribute('data-ai-editor')){clearTimeout(aiTimer);void suggestEditor(t.form,true);}if(t.hasAttribute('data-ai-check')||t.hasAttribute('data-ai-probe'))void checkAIConnection(t);if(t.hasAttribute('data-ai-sync')){const n=document.querySelector('[data-ai-setting-status]');t.disabled=true;void (async()=>{try{await loadCatalog();if(revision===null){if(!confirm('Supabase chưa có danh mục. Lưu danh mục mặc định hiện tại?'))return;await writeCatalog(catalog);}n.textContent='Đã đồng bộ danh mục, revision '+revision;}catch(e){n.textContent=e.message;}finally{t.disabled=false;}})();}if(t.hasAttribute('data-ai-clear')){localStorage.removeItem('tmath-ai-cache-v7');document.querySelector('[data-ai-setting-status]').textContent='Đã xóa cache.';}if(t.hasAttribute('data-ai-import'))void suggestImport();if(t.hasAttribute('data-ai-old'))void oldAI();if(t.hasAttribute('data-ai-bulk')){const l=aiLeaf(document.querySelector('[data-ai-bulk-leaf]').value),d=document.querySelector('[data-ai-bulk-difficulty]').value;let failures=0;for(const el of document.querySelectorAll('#tex-save [name=row]:checked')){const i=Number(el.value),q=pendingImport[i];try{if(l)applyImportLeaf(q,l);if(d)q.difficulty=d;aiImportResults.delete(i);}catch{failures++;}}refreshImportAI();document.querySelector('[data-ai-import-status]').textContent=failures?`${failures} câu không tương thích.`:'Đã cập nhật các câu đã chọn.';}});
}

document.addEventListener('click',async e=>{const b=e.target.closest('[data-ai-discover]');if(!b||!isAdmin)return;const h=document.querySelector('[data-ai-discovery]');b.disabled=true;try{const {data}=await db.auth.getSession();const r=await aiReadResponse(await fetch('/api/ai-status',{method:'POST',headers:{Authorization:'Bearer '+data.session.access_token,'Content-Type':'application/json'},body:JSON.stringify({action:'discover'})}));h.textContent=r.models.map(m=>m.id).join('\n')+(r.partial?'\nDanh sách chưa đầy đủ.':'');}catch(e){h.textContent=e.message;}finally{b.disabled=false;}});
