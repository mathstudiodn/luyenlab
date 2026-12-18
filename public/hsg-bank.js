const hsgTypes={mc:'Trắc nghiệm',tf:'Đúng/Sai',short:'Trả lời ngắn',essay:'Tự luận'};
const hsgTopics=['Đại số','Bất đẳng thức','Số học','Tổ hợp','Hình học phẳng','Hình học không gian','Giải tích','Phương trình hàm','Xác suất'];
function hsgParse(source,word,lessons){
 const blocks=word?source:source.replace(/^[ \t]*%[ \t]*(TMATH:.*)$/gm,'$1').split(/(?=\\begin\{ex\})/).filter(s=>s.startsWith('\\begin{ex}'));
 if(!blocks.length||blocks.length>300)throw Error('Chọn tệp có từ 1 đến 300 câu theo mẫu.');
 return blocks.map((block,i)=>{
  try{
   const meta=sourceMetadata(block,[...catalogLeaves(),...lessons.map(l=>({...l,track:'hsg'}))]);

   const q=word?recognizeQuestion(meta.raw,'vn',true):parseExamTex(meta.raw,'vn',true)[0];
   if(meta.meta&&meta.meta.type!==q.type)throw Error('Dạng câu không khớp metadata.');
   if(word){
    if(q.type==='mc')q.answer=formatQuestionMath(q.answer);
    q.q=formatQuestionMath(q.q);q.why=formatQuestionMath(q.why||'');
    q.choices=q.choices.map(formatQuestionMath);q.statements=q.statements.map(formatQuestionMath);
   }
   const flags=importReviewReasons(meta.raw);
   const link=meta.meta?.track==='hsg'?meta.meta:meta.meta?.hsg;
   const leaf=link?lessons.find(l=>l.id===link.id||l.path===link.path):meta.meta?.track==='vn'&&lessons.find(l=>l.source_id&&l.source_id===meta.leaf?.id);
   if(link&&!leaf)flags.push('Kiểm tra lại bài HSG trong danh mục');
   const level=Number(link?.level);
   return {content:q,level,lesson_id:leaf?.id,position:i+1,flags};
  }catch(e){return {error:e.message,position:i+1};}
 });
}
function hsgFields(row,lessons){
 const input=(key,label,attrs='')=>'<label>'+label+'<input name="'+key+'" '+attrs+' value="'+esc(row[key]??'')+'"></label>';
 return '<div class="hsg-fields"><label>Chương và bài<select name="lesson_id" required><option value="">Chọn bài</option>'+
  lessons.map(l=>'<option value="'+esc(l.id)+'" '+(l.id===row.lesson_id?'selected':'')+'>'+esc(l.path)+'</option>').join('')+'</select></label>'+
  '<label>Mức độ<select name="level">'+[1,2,3,4,5].map(i=>'<option value="'+i+'" '+(row.level===i?'selected':'')+'>HSG '+i+'</option>').join('')+'</select></label>'+
  input('exam','Tên kỳ thi / đề gốc','required maxlength="240"')+input('province','Tỉnh, thành')+input('school','Trường')+input('school_year','Năm học','placeholder="2025–2026"')+
  input('position','Câu số','type="number" required min="1" max="9999"')+input('points','Điểm gốc','type="number" min="0" max="100" step="any"')+
  input('minutes','Phút tham khảo','type="number" min="1" max="600"')+input('method','Phương pháp')+
  '<label>Hướng dẫn chấm<textarea name="rubric">'+esc(row.rubric||'')+'</textarea></label>'+
  '<label>Trạng thái<select name="status">'+[['draft','Bản nháp'],['published','Đã duyệt'],['archived','Lưu trữ']].map(([k,v])=>'<option value="'+k+'" '+(row.status===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label></div>'+
  '<fieldset><legend>Chuyên đề</legend><div class="actions">'+hsgTopics.map(t=>'<label><input type="checkbox" name="topics" value="'+t+'" '+(row.topics?.includes(t)?'checked':'')+'>'+t+'</label>').join('')+'</div></fieldset>';
}
function hsgAnswerFields(q){
 if(q.type==='essay')return '';
 if(q.type==='short')return '<label>Đáp số<input name="key" required value="'+esc(q.answer)+'"></label>';
 const mc=q.type==='mc',values=mc?q.choices:q.statements;
 return values.map((v,i)=>'<label>'+ (mc?'Phương án ':'Mệnh đề ')+'ABCD'[i]+'<textarea name="part'+i+'" required>'+esc(v)+'</textarea></label>'+
  (mc?'<label><input type="radio" name="key" required value="'+i+'" '+(q.answer===v?'checked':'')+'>Đáp án đúng</label>':
   '<label><select name="truth'+i+'"><option value="1">Đúng</option><option value="0" '+(!q.answer[i]?'selected':'')+'>Sai</option></select></label>')).join('');
}
function hsgEdited(f,content){
 const q={...content,q:f.elements.stem.value.trim(),why:f.elements.why.value};
 if(!q.q)throw Error('Thiếu đề bài.');
 if(q.type==='short')q.answer=shortKey(f.elements.key.value,'vn');
 if(['mc','tf'].includes(q.type)){
  const parts=[0,1,2,3].map(i=>f.elements['part'+i].value.trim());
  if(parts.includes('')||new Set(parts).size!==4)throw Error('Cần bốn nội dung khác nhau.');
  if(q.type==='mc'){q.choices=parts;q.answer=parts[Number(f.elements.key.value)];}
  else{q.statements=parts;q.answer=parts.map((_,i)=>f.elements['truth'+i].value==='1');}
 }
 return q;
}
function hsgData(form){
 const data=new FormData(form),row={};
 for(const k of ['exam','province','school','school_year','lesson_id','method','rubric','status'])row[k]=String(data.get(k)||'').trim();
 for(const k of ['level','position','points','minutes'])row[k]=data.get(k)?Number(data.get(k)):null;
 row.topics=data.getAll('topics');
 if(!row.exam)throw Error('Nhập tên đề gốc.');
 return row;
}
async function hsgBank(host,chapters){
 const lessons=chapters.flatMap(c=>c.lessons.map(l=>({...l,grade:c.grade,path:'Lớp '+c.grade+' / '+c.name+' / '+l.name})));
 const path=id=>lessons.find(l=>l.id===id)?.path||'';
 const panel=document.createElement('section');
 host.prepend(panel);
 panel.className='panel';
 panel.innerHTML='<h2>Ngân hàng HSG</h2><p role="status">Đang tải…</p>';
 let rows;
 try{rows=await hsgRows('questions');}catch{panel.querySelector('p').textContent='Không tải được ngân hàng HSG. Kiểm tra quyền và migration hsg-bank.sql.';return;}
 if(!panel.isConnected)return;
 panel.innerHTML=`<h2>Ngân hàng HSG</h2>
 <details><summary>Thêm câu hỏi hoặc nhập hàng loạt</summary>
 <p>Dùng mẫu HSG hoặc mẫu chung THPT. <a href="/templates/mau-hsg.tex" download>Tải TeX</a> · <a href="/templates/mau-hsg.docx" download>Tải Word</a> · <a href="/templates/mau-hsg.zip" download>ZIP kèm hình</a></p>
 <form id="hsg-input"><label>Tệp Word, TeX hoặc ZIP<input type="file" accept=".docx,.tex,.zip"></label>
 <label>Hoặc dán câu hỏi theo mẫu TeX<textarea rows="4" placeholder="\\begin{ex} ... \\end{ex}"></textarea></label>
 <button class="primary">Đọc và kiểm tra</button></form><div id="hsg-preview"></div></details>
 <p role="status"></p><div class="hsg-fields"><label>Tìm câu, nguồn đề, trường, tỉnh, năm học<input type="search"></label>
 <label>Chuyên đề<select data-tag><option value="">Tất cả</option>${hsgTopics.map(t=>'<option>'+t+'</option>').join('')}</select></label>
 <label>Dạng câu<select data-kind><option value="">Tất cả</option>${optionsFor(Object.keys(hsgTypes),x=>x,x=>hsgTypes[x])}</select></label></div>
 <div id="hsg-results"></div><div id="hsg-edit"></div>`;
 const el=s=>panel.querySelector(s),message=el('[role=status]'),preview=el('#hsg-preview'),editor=el('#hsg-edit'),results=el('#hsg-results');
 function render(){
  const key=el('input[type=search]').value.toLowerCase().trim(),tag=el('[data-tag]').value,kind=el('[data-kind]').value;
  const filtered=rows.filter(r=>(!tag||r.topics.includes(tag))&&(!kind||kind===r.content.type)&&
    [r.exam,r.province,r.school,r.school_year,r.content.q,r.content.source,path(r.lesson_id),'HSG '+r.level].join(' ').toLowerCase().includes(key)).sort((a,b)=>a.exam.localeCompare(b.exam,'vi')||a.school_year.localeCompare(b.school_year)||a.position-b.position);
  const drafts=filtered.filter(r=>r.status==='draft');
  results.innerHTML='<div class="actions"><strong>'+filtered.length+' câu · '+filtered.filter(r=>r.status==='published').length+' đã duyệt</strong>'+
   (drafts.length?'<button data-publish>Duyệt câu đã chọn</button>':'')+'<span role="status"></span></div>'+filtered.map(r=>'<article class="hsg-card"><div>'+(r.status==='draft'?'<label><input type="checkbox" data-draft="'+esc(r.id)+'"> Chọn duyệt</label>':'')+'<small>'+esc([r.exam,r.province,r.school,r.school_year,'Câu '+r.position].filter(Boolean).join(' · '))+'</small>'+hsgContent(r.content)+'<p>'+esc(path(r.lesson_id))+'</p><p>'+esc(['HSG '+r.level,hsgTypes[r.content.type],...r.topics,{draft:'Nháp',published:'Đã duyệt',archived:'Lưu trữ'}[r.status]].join(' · '))+'</p></div><div class="actions"><button data-show="'+esc(r.id)+'">Xem</button><button data-change="'+esc(r.id)+'">Sửa</button></div></article>').join('');
  window.MathJax?.typesetPromise?.([results]).catch(()=>{});
  const publish=results.querySelector('[data-publish]');
  if(publish)publish.onclick=async()=>{
   const ids=[...results.querySelectorAll('[data-draft]:checked')].map(x=>x.dataset.draft);
   const note=results.querySelector('[role=status]');
   if(!ids.length){note.textContent='Chọn bản nháp đã kiểm tra trước khi duyệt.';return;}
   if(!confirm('Công bố '+ids.length+' câu đã kiểm tra cho học sinh luyện tập?'))return;
   publish.disabled=true;
   try{
    const {data,error}=await db.from('studio_hsg_questions').update({status:'published'}).eq('status','draft').in('id',ids).select('id');
    if(error)throw error;
    for(const row of data)rows.find(r=>r.id===row.id).status='published';
    render();message.textContent='Đã duyệt '+data.length+' câu.';
   }catch{note.textContent='Không duyệt được. Hãy thử lại.';}finally{publish.disabled=false;}
  };
 }
 for(const field of panel.querySelectorAll('input[type=search],[data-tag],[data-kind]'))field.oninput=render;
 render();
 results.onclick=e=>{
  const d=e.target.dataset,r=rows.find(r=>r.id===(d.show||d.change));
  if(!r)return;
  if(d.show)return fullPreview({...r.content,status:r.status,topic:path(r.lesson_id),difficulty:'HSG '+r.level,source:[r.exam,r.province,r.school,r.school_year,'Câu '+r.position,r.content.source].filter(Boolean).join(' · ')});
  editor.innerHTML='<form><h3>Sửa câu '+r.position+'</h3>'+hsgFields(r,lessons)+'<label>Đề bài<textarea name="stem" required>'+esc(r.content.q)+'</textarea></label>'+hsgAnswerFields(r.content)+'<label>Lời giải<textarea name="why">'+esc(r.content.why)+'</textarea></label><button class="primary">Lưu thay đổi</button><button type="button">Hủy</button><p role="status"></p></form>';
  editor.scrollIntoView({block:'start'});
  editor.querySelector('[type=button]').onclick=()=>editor.replaceChildren();
  editor.querySelector('form').onsubmit=async event=>{
   event.preventDefault();
   const f=event.target;
   try{
    const update={...hsgData(f),content:hsgEdited(f,r.content)};
    const {error}=await db.from('studio_hsg_questions').update(update).eq('id',r.id).select('id').single();
    if(error)throw error;
    Object.assign(r,update);editor.replaceChildren();render();message.textContent='Đã lưu thay đổi.';
   }catch(err){f.querySelector('[role=status]').textContent=err.code==='23505'?'Câu hỏi bị trùng.':err.message;}
  };
 };
 el('#hsg-input input').onchange=ev=>{
  if(ev.target.files.length&&!ev.target.form.querySelector('textarea').value.trim())ev.target.form.requestSubmit();
 };
 el('#hsg-input').onsubmit=async e=>{
  e.preventDefault();
  const f=e.target,file=f.querySelector('input').files[0],text=f.querySelector('textarea').value.trim();
  f.querySelector('button').disabled=true;
  try{
   await hsgRead(preview,file,text,lessons,rows,'',count=>{
    render();preview.replaceChildren();f.reset();message.textContent='Đã lưu '+count+' câu HSG.';
   });
  }finally{f.querySelector('button').disabled=false;}
 };
}
function hsgContent(q){
 const choices=[...q.choices,...q.statements].map((x,i)=>'<div class="hsg-option"><b>'+'ABCD'[i]+'.</b> '+richText(x)+'</div>').join('');
 return '<div class="question-content">'+richText(q.q)+'</div>'+questionFigure(q)+choices+
 '<div class="hsg-answer"><strong>'+(q.type==='essay'?'Tự luận':'Đáp án · '+richText(hsgKey(q)))+'</strong><div>'+richText(q.why||'Chưa có lời giải.')+'</div></div>';
}
async function hsgRead(preview,file,text,lessons,rows,leaf,done){
  preview.textContent='Đang kiểm tra…';
  v8ResetImportMedia();
  try{
   if(!!file===!!text)throw Error('Chọn một tệp hoặc dán nội dung TeX.');
   const word=/\.docx$/i.test(file?.name),zip=/\.zip$/i.test(file?.name);
   if((file?.size||text.length)>(zip?20000000:word?10000000:1000000))throw Error('Tệp quá lớn. Giới hạn Word 10 MB, TeX 1 MB, ZIP 20 MB.');
   const source=text||(word?await wordQuestionBlocks(file):zip?await v8TexBundle(file):await file.text());
   if(!catalog?.grades?.length)await loadCatalog();
   if(!preview.isConnected)return;
   const parsed=hsgParse(source,word,lessons);
   const add=duplicateIndex();
   rows.filter(r=>r.status!=='archived').forEach(r=>add(r.content,r.exam+' · '+r.position));
   preview.innerHTML='<form><p>Đã đọc '+parsed.length+' câu · Chọn “Đã duyệt” để học sinh có thể luyện tập.</p>'+hsgFields({position:1,exam:file?.name.replace(/\.[^.]+$/,'')},lessons)+
    '<div class="actions"><button type="button" data-ai>Gợi ý bài bằng AI</button> <button type="button" data-all>Chọn câu hợp lệ</button> <button type="button" data-none>Bỏ chọn</button></div><div data-items></div><button class="primary">Lưu câu đã chọn</button><p role="status"></p></form>';
   const form=preview.querySelector('form'),status=form.querySelector('[role=status]');
   form.elements.lesson_id.required=false;
   if(leaf)form.elements.lesson_id.value=leaf;
   const more=document.createElement('details');
   more.innerHTML='<summary>Nguồn đề, chuyên đề và hướng dẫn chấm</summary><div class="hsg-fields"></div>';
   for(const key of ['province','school','school_year','position','points','minutes','method','rubric']){
    more.querySelector('div').append(form.elements[key].closest('label'));
   }
   more.append(form.querySelector('fieldset'));
   form.querySelector('.hsg-fields').after(more);
   more.addEventListener('invalid',()=>more.open=true,true);
   form.elements.position.closest('label').firstChild.textContent='Bắt đầu từ câu';
   const items=form.querySelector('[data-items]');
   items.innerHTML=parsed.map((item,i)=>{
    if(item.error)return '<p role="alert">Câu '+(i+1)+' · '+esc(item.error)+'</p>';
    const duplicate=add(item.content,'câu '+(i+1)),warning=[...item.flags,duplicate?duplicateCaption(duplicate):''].filter(Boolean).join(' · ');
    return '<article class="hsg-card" data-item="'+i+'"><label><input type="checkbox" data-pick '+(warning?'':'checked')+'>Câu '+(i+1)+' · '+hsgTypes[item.content.type]+'</label><p>'+esc(warning)+'</p>'+hsgContent(item.content)+'<div class="hsg-fields"><label>Bài<select data-leaf><option value="">Theo lựa chọn chung</option>'+lessons.map(l=>'<option value="'+esc(l.id)+'" '+(!leaf&&l.id===item.lesson_id?'selected':'')+'>'+esc(l.path)+'</option>').join('')+'</select></label><label>Mức<select data-level><option value="">Theo mức chung</option>'+[1,2,3,4,5].map(n=>'<option value="'+n+'" '+(n===item.level?'selected':'')+'>HSG '+n+'</option>').join('')+'</select></label><label>Điểm<input data-score type="number" min="0" max="100" step="any"></label></div></article>';
   }).join('');
   const cards=[...items.querySelectorAll('[data-item]')];
   const selected=()=>cards.filter(c=>c.querySelector('[data-pick]').checked);
   form.querySelector('[data-all]').onclick=()=>cards.forEach(c=>c.querySelector('[data-pick]').checked=!c.querySelector('p').textContent);
   const counter=()=>{form.querySelector('button.primary').textContent='Lưu '+selected().length+' câu đã chọn';};
   form.addEventListener('change',counter);
   form.addEventListener('click',ev=>{if(ev.target.matches('[data-all],[data-none]'))counter();});
   counter();
   form.querySelector('[data-none]').onclick=()=>cards.forEach(c=>c.querySelector('[data-pick]').checked=false);
   window.MathJax?.typesetPromise?.([items]).catch(()=>{});
   items.scrollIntoView({block:'start'});
   form.querySelector('[data-ai]').onclick=async ev=>{
    const button=ev.target;button.disabled=true;
    try{
     const chosen=selected();
     if(!chosen.length)throw Error('Chọn câu cần phân loại.');
     status.textContent='Đang gợi ý…';
     const hints=await classifyBatch(chosen.map(c=>aiPayload(parsed[c.dataset.item].content,{track:'vn'})));
     let count=0;
     hints.forEach((hint,i)=>{
      const l=lessons.find(x=>x.source_id&&x.source_id===hint?.id);
      if(l){chosen[i].querySelector('[data-leaf]').value=l.id;count++;}
     });
     status.textContent='Đã gợi ý '+count+' bài tương ứng với THPT. Hãy kiểm tra trước khi lưu.';
    }catch(err){status.textContent=err.message;}finally{button.disabled=false;}
   };
   form.onsubmit=async ev=>{
    ev.preventDefault();
    const button=form.querySelector('.primary');button.disabled=true;
    try{
     const common=hsgData(form);
     const batch=selected().map(card=>{
      const i=Number(card.dataset.item),item=parsed[i],lesson_id=card.querySelector('[data-leaf]').value||common.lesson_id;
      if(!lesson_id)throw Error('Câu '+(i+1)+' chưa chọn bài.');
      if(item.flags.length&&common.status==='published')throw Error('Câu '+(i+1)+' cần lưu nháp để kiểm tra.');
      return {...common,lesson_id,content:item.content,level:Number(card.querySelector('[data-level]').value)||common.level,
       position:common.position+i,points:card.querySelector('[data-score]').value===''?common.points:Number(card.querySelector('[data-score]').value)};
     });
     if(!batch.length)throw Error('Chưa chọn câu nào.');
     for(const r of batch)await storeMedia(r.content);
     const {data,error}=await db.from('studio_hsg_questions').insert(batch).select('*');
     if(error)throw error;
     rows.push(...data);done(data.length);
    }catch(err){status.textContent=err.code==='23505'?'Có câu trùng. Bỏ chọn câu trùng rồi lưu lại.':err.message;}
    finally{button.disabled=false;}
   };
  }catch(err){preview.textContent=err.message;}
}
