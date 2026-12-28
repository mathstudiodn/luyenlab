// V8 additions; canonical vn/sat IDs and AI settings remain unchanged.
let v8English=false,v8Translations=new Map();
async function v8LoadTranslations(summary=false){let rows;if(summary){rows=[];for(let i=0;;i+=500){const {data,error}=await db.from('studio_v7_translations').select('question_id,source_version').order('question_id').range(i,i+499);if(error)throw error;rows.push(...data);if(data.length<500)break;}}else rows=await v7TranslationList();v8Translations=new Map(rows.map(t=>[t.question_id,t]));}
function v8TranslatedPool(pool){return pool.flatMap(q=>{const t=v8Translations.get(q.id);return q.track==='vn'&&t?.source_version===q.version?[{...q,...t.content,language:'en'}]:[];});}

const v8ImportMedia=new Set();
function v8ResetImportMedia(){for(const name of v8ImportMedia){const entry=pendingMedia.get(name);if(entry){URL.revokeObjectURL(entry.url);pendingMedia.delete(name);}}v8ImportMedia.clear();}
async function v8ImportImage(zip,path,cache){
 if(cache.has(path))return cache.get(path);
 const entry=zip.file(path);if(!entry||! /\.(png|jpe?g|webp|svg)$/i.test(path))return '⟦Thiếu hình vẽ⟧';
 try{const bytes=await entry.async('uint8array');if(bytes.length>4000000)throw Error('image too large');
 const item=await prepareImage(new File([bytes],path)),{blob,ext}=item;const name=crypto.randomUUID()+'.'+ext;
 pendingMedia.set(name,{blob,url:URL.createObjectURL(blob),stored:false});v8ImportMedia.add(name);
 const marker=imageMarker({...item,name});cache.set(path,marker);return marker;
 }catch{return '⟦Thiếu hình vẽ⟧';}
}
function v8ZipPath(base,target){if(!target||/^[a-z]+:|^\/|\\/i.test(target))return '';const parts=base.split('/').filter(Boolean);for(const p of target.split('/')){if(p==='..'){if(!parts.length)return '';parts.pop();}else if(p&&p!=='.')parts.push(p);}return parts.join('/');}
async function v8TexBundle(file){
 const zip=await JSZip.loadAsync(await file.arrayBuffer());const files=Object.values(zip.files).filter(f=>!f.dir&&!f.name.startsWith('__MACOSX/'));
 const tex=files.filter(f=>/\.tex$/i.test(f.name));if(tex.length!==1||files.length>100)throw Error('ZIP cần đúng 1 tệp TeX và tối đa 99 tệp ảnh.');
 const path=tex[0].name,base=path.split('/').slice(0,-1).join('/'),source=await tex[0].async('string');if(source.length>1000000)throw Error('TeX tối đa 1 MB.');
 const pattern=/\\includegraphics\*?(?:\[[^\]]*\])?\{([^{}]+)\}/g,cache=new Map();let out='',at=0;
 for(const m of source.matchAll(pattern)){const target=v8ZipPath(base,m[1].trim());out+=source.slice(at,m.index)+await v8ImportImage(zip,target,cache);at=m.index+m[0].length;}
 return out+source.slice(at);
}
// Read native DOCX tables, including gridSpan and vertical merges. Unsupported layouts are explicitly flagged.
async function v8WordBlocks(file){
 const zip=await JSZip.loadAsync(await file.arrayBuffer()),doc=zip.file('word/document.xml');if(!doc)throw Error('Tệp DOCX không hợp lệ.');
 const parse=s=>new DOMParser().parseFromString(s,'application/xml'),xml=parse(await doc.async('string'));if(xml.querySelector('parsererror'))throw Error('XML Word không hợp lệ.');
 const rels=new Map(),rel=zip.file('word/_rels/document.xml.rels');if(rel)for(const n of parse(await rel.async('string')).getElementsByTagNameNS('*','Relationship'))if(n.getAttribute('TargetMode')!=='External')rels.set(n.getAttribute('Id'),v8ZipPath('word',n.getAttribute('Target')));
 const cache=new Map(),images=new Map();for(const [id,path] of rels)if(/\.(png|jpe?g|webp|svg)$/i.test(path))images.set(id,await v8ImportImage(zip,path,cache));
 const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main',children=(n,k)=>[...n.children].filter(c=>c.localName===k),first=(n,k)=>children(n,k)[0],val=n=>n?.getAttributeNS(ns,'val')||n?.getAttribute('w:val');
 function table(n){
  try{const rows=children(n,'tr'),grid=children(first(n,'tblGrid')||n,'gridCol').length;if(!grid||grid>20||rows.length>60)throw Error();
  const matrix=[],active=new Map();
  for(const row of rows){let c=0;const cells=[],next=new Map();for(const td of children(row,'tc')){const pr=first(td,'tcPr')||td,span=Number(val(first(pr,'gridSpan'))||1),vm=first(pr,'vMerge');
   if(!Number.isInteger(span)||span<1||c+span>grid)throw Error();
   if(vm&&val(vm)!=='restart'){const old=active.get(c);if(!old||old.colspan!==span)throw Error();old.rowspan++;next.set(c,old);cells.push({skip:true,colspan:span});}
   else{const t=children(td,'p').map(read).join(' ').trim().replace(/\r?\n/g,' ').replace(/&/g,(_,i,s)=>s[i-1]==='\\'?'&':'\\&');const cell={text:t,rowspan:1,colspan:span};cells.push(cell);if(vm)next.set(c,cell);}c+=span;}
   if(c!==grid)throw Error();active.clear();for(const [k,v] of next)active.set(k,v);matrix.push(cells);}
  const lines=matrix.map(row=>row.map(cell=>{let t=cell.skip?'':cell.text;if(cell.rowspan>1)t='\\multirow{'+cell.rowspan+'}{*}{'+t+'}';if(cell.skip)return Array(cell.colspan).fill('').join(' & ');if(cell.colspan>1)t='\\multicolumn{'+cell.colspan+'}{c}{'+t+'}';return t;}).join(' & '));
  const result='\\begin{tabular}{'+Array(grid).fill('c').join('|')+'} '+lines.join(' \\\\ ')+' \\\\ \\end{tabular}';parseQuestionTable(result);return '\n'+result+'\n';
  }catch{return '\n⟦Bảng Word cần sửa⟧\n';}
 }
 function read(n){const k=n.localName;if(k==='oMath'||k==='oMathPara')return '⟦Công thức Word cần sửa⟧';if(k==='tbl')return table(n);
 if(['drawing','pict','object','AlternateContent'].includes(k)){const b=[...n.getElementsByTagNameNS('*','blip'),...n.getElementsByTagNameNS('*','imagedata')][0];const id=b?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','embed')||b?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');return images.get(id)||'⟦Thiếu hình vẽ⟧';}
 if(n.namespaceURI===ns){if(k==='t')return n.textContent;if(k==='tab')return ' ';if(k==='br')return '\n';}
 return [...n.children].map(read).join('')+(k==='p'?'\n':'');}
 return read(xml.documentElement).split(/^[ \t]*(?:Câu|Question)[ \t]+\d+[.):][ \t]*/gim).map(t=>t.trim()).filter(Boolean);
}

function v8Similarity(a,b){
 const norm=s=>String(s||'').normalize('NFC').toLowerCase().replace(/\s+/g,' ').trim();
 const gram=s=>{const t=norm(s);return new Set(Array.from({length:Math.max(t.length-2,0)},(_,i)=>t.slice(i,i+3)));};
 const jac=(x,y)=>{let n=0;for(const k of x)if(y.has(k))n++;return n/(x.size+y.size-n||1);};
 const text=norm(a.q)===norm(b.q)?1:.55*similarQuestion(a,b)+.45*jac(gram(a.q),gram(b.q));
 const opt=q=>[...(q.choices||[]),...(q.statements||[])].map(norm).sort().join('|');
 return opt(a)||opt(b)? .85*text+.15*(opt(a)===opt(b)?1:jac(gram(opt(a)),gram(opt(b)))):text;
}
function v8Library(){
 return `<section class="source-library">
 <section class="panel"><div class="lib-head"><h2>Nguồn đề</h2><button data-v8-sources title="Làm mới nguồn" aria-label="Làm mới nguồn" class="row-icon icon-btn">${rowIcon('swap')}</button></div>
 <div class="lib-search"><label>Tìm nguồn<input type="search" id="v8-source-search" placeholder="Tên nguồn hoặc mã đề"></label>
 <label>Trạng thái<select id="v8-source-status"><option value="">Tất cả</option><option value="published">Xuất bản</option><option value="draft">Nháp</option></select></label></div>
 <div id="v8-sources" role="status"></div></section>
 <section class="panel"><div class="lib-head"><h2>Bộ sưu tập</h2><button data-v8-collections class="row-icon icon-btn" title="Làm mới bộ sưu tập" aria-label="Làm mới bộ sưu tập">${rowIcon('swap')}</button></div>
 <details><summary>Tạo bộ sưu tập</summary><form id="v8-collection-create"><label>Tên bộ sưu tập<input name="name" required maxlength="120"></label><label>Mô tả<input name="description" maxlength="500"></label><button class="primary">Tạo bộ sưu tập</button></form></details>
 <div id="v8-collections" role="status"></div></section></section>`;
}
function paintSources(){
 const rows=v8SourceRows();
 document.querySelector('#v8-sources').innerHTML=rows.length?
 '<p class="muted">'+rows.length+' nguồn · '+rows.reduce((n,r)=>n+r[1],0)+' câu</p><div class="source-scroll">'+
 rows.map(([name,count])=>`<button class="source-item" data-v8-source-open="${esc(name)}" title="Xem trong ngân hàng"><span>${esc(name||'Chưa có nguồn')}</span><small>${count} câu</small>${rowIcon('view')}</button>`).join('')+'</div>':'<p>Không tìm thấy nguồn phù hợp.</p>';
}
document.addEventListener('input',e=>{if(isAdmin&&e.target.matches('#v8-source-search,#v8-source-status'))paintSources();});
function v8SourceRows(){const q=document.querySelector('#v8-source-search').value.toLowerCase(),status=document.querySelector('#v8-source-status').value,m=new Map();
 for(const x of bank){if(status&&x.status!==status)continue;const s=x.source||'';if(!s.toLowerCase().includes(q))continue;m.set(s,(m.get(s)||0)+1);}
 return [...m].sort((a,b)=>b[1]-a[1]);}
async function v8Collections(){return v73Query('studio_v8_collections');}
async function v8AdminHistory(id){const out=[];for(let i=0;;i+=10){const rows=await wsRpc('studio_admin_student_history',{p_student:id,p_offset:i});out.push(...rows.map(r=>({...r.result,date:r.saved_at||r.result.date})));if(rows.length<10)return out;}}
function v8Band(s){return s.done<10?'new':s.accuracy<50?'weak':s.accuracy<80?'mid':'strong';}
function v8MatrixRows(f){return [...f.querySelectorAll('.ws-matrix-row')].map(row=>Object.fromEntries([...row.querySelectorAll('[data-matrix-field]')].map(el=>[el.dataset.matrixField,el.value])));}
function v8Download(name,rows){const csv=rows.map(row=>row.map(x=>'"'+String(x??'').replace(/^[=+@-]/,"'$&").replace(/"/g,'""')+'"').join(',')).join('\r\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
function v8Diagnostic(pool,count=12){const groups=new Map();for(const q of pool){const k=q.catalog_id||q.topic;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(q);}const queues=[...groups.values()].map(a=>pick(a,a.length)),out=[];while(out.length<count&&queues.some(a=>a.length))for(const a of queues){if(out.length>=count)break;if(a.length)out.push(a.shift());}return out;}
function v8Plan(records,scope){const s=scopeSummary(records,scope),all=catalogLeaves().filter(l=>questionScope(l)===scope.replace(/^en/,'vn')),seen=new Map(s.skills.map(g=>[g.id,g]));return all.map(l=>({id:l.id,label:l.path,...(seen.get(l.id)||{total:0,accuracy:null})})).sort((a,b)=>(a.total<3?1:0)-(b.total<3?1:0)||(a.accuracy??100)-(b.accuracy??100));}
async function v8RenderCollections(){
 const host=document.querySelector('#v8-collections');
 host.textContent=uiLoading();
 const rows=await v8Collections();
 if(!host.isConnected)return;
 host.innerHTML=rows.map(c=>`<article class="lib-item"><div><strong>${esc(c.name)}</strong><small>${c.question_ids.length} câu</small>${c.description?'<p>'+esc(c.description)+'</p>':''}</div>
 <button class="row-icon icon-btn" data-v8-open-collection="${esc(c.id)}" title="Mở bộ sưu tập" aria-label="Mở ${esc(c.name)}">${rowIcon('view')}</button>
 <button class="row-icon icon-btn" data-v8-remove-collection="${esc(c.id)}" title="Xóa bộ sưu tập" aria-label="Xóa ${esc(c.name)}">${rowIcon('trash')}</button></article>`).join('')||'<p>Chưa có bộ sưu tập. Sau khi tạo, thầy có thể thêm câu hỏi từ ngân hàng.</p>';
}
document.addEventListener('submit',async e=>{const f=e.target;if(f.id!=='v8-collection-create'||!isAdmin)return;e.preventDefault();const h=document.querySelector('#v8-collections'),b=e.submitter;b.disabled=true;try{await v73Write(db.from('studio_v8_collections').insert({name:f.elements.name.value.trim(),description:f.elements.description.value.trim()}));f.reset();f.closest("details").open=false;await v8RenderCollections();}catch(err){h.textContent=err.message;}finally{b.disabled=false;}});
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-v8-sources],[data-v8-source-open],[data-v8-collections],[data-v8-open-collection],[data-v8-remove-collection],[data-v8-bank-source],[data-v8-bank-collection],[data-v8-quality],[data-v8-matrix-check],[data-v8-matrix-export],[data-v8-study]');if(!b)return;
 const adminAction=!b.hasAttribute('data-v8-study');if(adminAction&&!isAdmin||!adminAction&&(!studentSession||isAdmin))return;
 b.disabled=true;let h=null;
 try{
 if(b.hasAttribute('data-v8-sources'))paintSources();
 else if(b.hasAttribute('data-v8-source-open')){bankFilters.source=b.dataset.v8SourceOpen||'__missing__';bankFilters.status=document.querySelector('#v8-source-status').value;bankFilters.search='';bankFilters.topic='';bankFilters.lesson='';bankFilters.difficulty='';bankFilters.ai=false;bankSelection.clear();bankPage=1;showAdminView('bank');renderSavedBank();}
 else if(b.hasAttribute('data-v8-collections')){h=document.querySelector('#v8-collections');await v8RenderCollections();}
 else if(b.dataset.v8RemoveCollection){if(confirm('Xóa bộ sưu tập? Không xóa câu hỏi.')){await v73Write(db.from('studio_v8_collections').delete().eq('id',b.dataset.v8RemoveCollection));await v8RenderCollections();}}
 else if(b.dataset.v8OpenCollection){const c=(await v8Collections()).find(x=>x.id===b.dataset.v8OpenCollection);if(!c)return;popup('<h2>'+esc(c.name)+'</h2>'+bank.filter(q=>c.question_ids.includes(q.id)).map(q=>'<article class="ws-hit"><p>'+richText(q.q)+'</p>'+btn('Xem câu','bank-preview:'+q.id)+' '+btn('Lịch sử','versions:'+q.id)+' <button data-v8-uncollect="'+q.id+'">Bỏ khỏi bộ</button></article>').join(''));document.querySelectorAll('[data-v8-uncollect]').forEach(x=>x.onclick=async()=>{try{const ids=c.question_ids.filter(id=>id!==x.dataset.v8Uncollect);await v73Write(db.from('studio_v8_collections').update({question_ids:ids}).eq('id',c.id).eq('updated_at',c.updated_at).select().single());modal.close();await v8RenderCollections();}catch(err){alert(err.message);}});}
 else if(b.hasAttribute('data-v8-bank-source')||b.hasAttribute('data-v8-bank-collection')){const rows=bank.filter(q=>matchesBankFilters(q)&&bankSelection.has(q.id));if(!rows.length)return;if(rows.length>200)throw Error('Tối đa 200 câu.');
 if(b.hasAttribute('data-v8-bank-source')){popup('<h2>Cập nhật nguồn · '+rows.length+' câu</h2><label>Nguồn mới<input id="v8-new-source" maxlength="500"></label><button id="v8-source-apply" class="primary">Áp dụng</button>');document.querySelector('#v8-source-apply').onclick=async()=>{const value=document.querySelector('#v8-new-source').value.trim();if(!value)return;modal.close();await patchBankRows(rows,{source:value});};}
 else{const cs=await v8Collections();if(!cs.length)throw Error('Tạo bộ sưu tập trong Nguồn & bộ sưu tập trước.');popup('<h2>Thêm '+rows.length+' câu vào bộ sưu tập</h2><select id="v8-col-id">'+optionsFor(cs,c=>c.id,c=>c.name)+'</select><button id="v8-col-apply" class="primary">Thêm</button><p id="v8-col-message"></p>');document.querySelector('#v8-col-apply').onclick=async()=>{try{const c=cs.find(x=>x.id===document.querySelector('#v8-col-id').value);await v73Write(db.from('studio_v8_collections').update({question_ids:[...new Set([...c.question_ids,...rows.map(q=>q.id)])]}).eq('id',c.id).eq('updated_at',c.updated_at).select().single());modal.close();}catch(err){document.querySelector('#v8-col-message').textContent=err.message;}};}}
 else if(b.hasAttribute('data-v8-quality'))await loadQuestionQuality(document.querySelector('#v8-quality'));
 else if(b.hasAttribute('data-v8-matrix-check')||b.hasAttribute('data-v8-matrix-export')){const f=b.closest('form'),rows=v8MatrixRows(f),leaves=f.elements.track.value==='vietmath'?vmCatalog():catalogLeaves();h=f.querySelector('#v8-matrix-status');let matrixPool=scopeEligibleBank(bank).filter(q=>!q.vietmath||f.elements.examLanguage?.value==='en');if(f.elements.examLanguage?.value==='en'&&f.elements.track.value!=='sat'){await v8LoadTranslations();matrixPool=v8TranslatedPool(scopeEligibleBank(bank));}const cells=rows.flatMap(r=>Object.entries(r).filter(([k,n])=>k.includes(':')&&Number(n)).map(([k,n])=>{const [type,difficulty]=k.split(':'),pool=matrixPool.filter(q=>q.status==='published'&&q.catalog_id===r.leaf&&q.type===type&&q.difficulty===difficulty);return [leaves.find(l=>l.id===r.leaf)?.path||'Chưa chọn bài',type,difficulty,Number(n),new Set(pool.map(canonicalQuestion)).size];}));if(b.hasAttribute('data-v8-matrix-export'))v8Download('TMath-ma-tran.csv',[['Bài','Loại','Mức','Cần','Có'],...cells]);else{const missing=cells.filter(c=>c[3]>c[4]);h.textContent=missing.length?missing.map(c=>c.slice(0,3).join(' / ')+' thiếu '+(c[3]-c[4])).join(' · '):cells.length?'Đủ số lượng từng ô; sinh đề kiểm tra trùng giữa các ô.':'Nhập số câu trong ma trận.';}}
 else if(b.dataset.v8Study){h=document.querySelector('#ws-student-output');const session=studentSession,mode=b.dataset.v8Study;document.querySelectorAll('[data-v8-study],[data-ws-student],[data-v7-student]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));h.textContent=uiLoading();const records=await wsHistory(session);await loadBank();await v8LoadTranslations();if(!h.isConnected||session!==studentSession)return;h.innerHTML='<h3>'+(mode==='diagnostic'?'Kiểm tra chẩn đoán':'Lộ trình học cá nhân')+'</h3>'+scopeButtons('sat').replaceAll('data-learning-scope','data-v8-study-scope')+'<div id="v8-study-content"></div>';const out=h.querySelector('#v8-study-content');function show(scope){const pool=(scope.startsWith('en')?v8TranslatedPool(liveQuestions(true)):liveQuestions()).filter(q=>questionScope(q,{},catalogLeaves())===scope);for(const x of h.querySelectorAll('[data-v8-study-scope]'))x.setAttribute('aria-pressed',String(x.dataset.v8StudyScope===scope));if(mode==='diagnostic'){out.innerHTML='<p>Tối đa 12 câu, lấy luân phiên qua các bài có dữ liệu. Kết quả lưu như lượt luyện, không phải điểm chuẩn hóa.</p><button id="v8-start-diagnostic" class="primary">Bắt đầu ('+Math.min(pool.length,12)+' câu)</button>';out.querySelector('button').onclick=()=>{const old=track;track=scope==='sat'?'sat':'vn';orgBeginScoped(v8Diagnostic(pool),old);};return;}const plan=v8Plan(records,scope);out.innerHTML='<p>Ưu tiên kỹ năng yếu có ít nhất 3 quan sát; kỹ năng ít dữ liệu cần khảo sát thêm.</p>'+plan.map(l=>'<article class="ws-hit"><strong>'+esc(l.label)+'</strong><p>'+(l.total<3?'Cần khảo sát':l.accuracy+'% đúng')+' · '+l.total+' câu đã làm</p><button data-v8-study-leaf="'+esc(l.id)+'">Luyện 5 câu</button></article>').join('');out.querySelectorAll('[data-v8-study-leaf]').forEach(x=>x.onclick=()=>{const qs=pool.filter(q=>q.catalog_id===x.dataset.v8StudyLeaf);if(!qs.length){alert('Chưa có câu phù hợp.');return;}const old=track;track=scope==='sat'?'sat':'vn';orgBeginScoped(pick(qs,Math.min(5,qs.length)),old);});}h.querySelectorAll('[data-v8-study-scope]').forEach(x=>x.onclick=()=>show(x.dataset.v8StudyScope));show('sat');}
 }catch(err){if(h)h.textContent=err.message;else alert(err.message);}finally{b.disabled=false;}
});
function v8Monthly(attempts){const m=new Map();for(const r of attempts){if(!r.date||!Number.isFinite(new Date(r.date).getTime()))continue;const k=new Date(r.date).toISOString().slice(0,7),a=m.get(k)||{n:0,c:0};for(const s of r.samples)if(s.attempted){a.n++;a.c+=Number(s.correct);}m.set(k,a);}return '<h3>Tiến bộ theo tháng</h3>'+[...m].sort((a,b)=>a[0].localeCompare(b[0])).map(([k,a])=>'<div class="ws-skill"><span>'+k+' · '+a.c+'/'+a.n+' đúng</span><strong>'+(a.n?Math.round(a.c/a.n*100)+'%':'—')+'</strong><progress max="100" value="'+(a.n?a.c/a.n*100:0)+'"></progress></div>').join('');}
