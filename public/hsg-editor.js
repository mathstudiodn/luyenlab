function hsgLeaves(chapters){
 return chapters.flatMap(c=>c.lessons.map(l=>({...l,track:'hsg',grade:c.grade,topic:c.name,path:'Lớp '+c.grade+' / '+c.name+' / '+l.name})));
}
async function hsgFormRows(f,refresh){
 if(f.hsgLoading||f.hsgRows)return;
 f.hsgLoading=true;
 const list=f.elements.topic||f.elements.leaf;
 list.innerHTML='<option value="">Đang tải danh mục HSG…</option>';
 try{
  f.hsgRows=hsgLeaves(await hsgCatalog());
  if(f.isConnected&&f.elements.track.value==='hsg')refresh();
 }catch{
  if(f.elements.track.value==='hsg')list.innerHTML='<option value="">Lỗi tải HSG. Chọn lại lộ trình để thử lại.</option>';
 }finally{f.hsgLoading=false;}
}
function hsgEditorFields(f){
 const active=f.elements.track.value==='hsg',extra=f.querySelector('[data-hsg-extra]');
 const level=f.elements.difficulty;
 if(!level.dataset.standard)level.dataset.standard=level.innerHTML;
 if(active!==level.hasAttribute('data-hsg')){
  level.toggleAttribute('data-hsg',active);
  level.innerHTML=active?'<option value="">Chưa chọn</option>'+[1,2,3,4,5].map(n=>'<option value="'+n+'">HSG '+n+'</option>').join(''):level.dataset.standard;
 }
 extra.hidden=extra.disabled=!active;
 if(active&&!f.hsgRows)void hsgFormRows(f,fields);
 return active?f.hsgRows||[]:catalogLeaves();
}
function hsgEditorExtra(){
 return '<fieldset data-hsg-extra hidden disabled><legend>Thông tin đề HSG</legend><div class="hsg-fields">'+
 [['exam','Kỳ thi / tên đề','required maxlength="240"'],['position','Câu số','type="number" min="1" max="9999" value="1" required'],['province','Tỉnh, thành'],['school','Trường'],['school_year','Năm học'],['points','Điểm gốc','type="number" step="any" min="0" max="100"'],['minutes','Phút tham khảo','type="number" min="1" max="600"'],['method','Phương pháp'],['rubric','Hướng dẫn chấm']].map(([k,label,a])=>'<label>'+label+'<input name="'+k+'" '+(a||'')+'></label>').join('')+
 '</div><div class="actions">'+hsgTopics.map(t=>'<label><input type="checkbox" name="topics" value="'+t+'">'+t+'</label>').join('')+'</div></fieldset>';
}
async function hsgSaveEditor(f,record){
 const data=hsgData(f);
 const row={...data,level:Number(record.difficulty),lesson_id:record.catalog_id,content:record};
 if(record.status==='published'&&record.review_flags.length)throw Error(record.review_flags.join(' · ')+' · Hãy lưu nháp để kiểm tra.');
 const {error}=await db.from('studio_hsg_questions').insert(row);
 if(error)throw Error(error.code==='23505'?'Câu đã có trong ngân hàng HSG.':error.message);
 if(f.isConnected){
  const next=Number(f.elements.position.value)+1;
  f.reset();f.elements.track.value='hsg';f.elements.grade.value=String(record.grade);fields();
  f.elements.topic.value=record.catalog_id;f.elements.exam.value=data.exam;f.elements.position.value=next;
  f.querySelector('#form-feedback').textContent='Đã lưu câu vào ngân hàng HSG.';
 }
}
function hsgImportOptions(f){
 const active=f.elements.track.value==='hsg';
 if(active&&!f.hsgRows)void hsgFormRows(f,()=>f.elements.track.dispatchEvent(new Event('change',{bubbles:true})));
 return active?f.hsgRows||[]:catalogLeaves();
}
async function hsgOpenImport(data){
 const host=document.querySelector('#tex-preview');
 const preview=document.createElement('div');
 preview.id='hsg-preview';
 host.replaceChildren(preview);
 preview.textContent='Đang kiểm tra tệp…';
 try{
  const [chapters,rows]=await Promise.all([hsgCatalog(),hsgRows('questions')]);
  if(!preview.isConnected)return;
  await hsgRead(preview,data.file,'',hsgLeaves(chapters),rows,data.leaf,count=>{
   preview.innerHTML='<p role="status">Đã lưu '+count+' câu HSG.</p>'+btn('Mở ngân hàng HSG','hsg');
   document.querySelector('#tex-import').elements.file.value='';
  });
 }catch{preview.textContent='Không tải được ngân hàng HSG. Hãy thử lại.';}
}
