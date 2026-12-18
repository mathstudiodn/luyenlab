function hsgManage(host,chapters){
 const control=(row,table)=>'<button type="button" data-rename="'+table+'" data-id="'+esc(row.id)+'">Đổi tên</button>';
 host.innerHTML=btn('Quay lại quản trị','admin')+'<p>Chỉnh sửa tại đây chỉ áp dụng cho HSG.</p><p role="status"></p>'+
 [10,11,12].map(grade=>'<details><summary>Lớp '+grade+'</summary>'+chapters.filter(c=>c.grade===grade).map(c=>
 '<section><h3>'+esc(c.name)+'</h3>'+control(c,'chapters')+'<ul>'+c.lessons.map(l=>'<li>'+esc(l.name)+' '+control(l,'lessons')+'</li>').join('')+'</ul><button data-chapter="'+esc(c.id)+'">Thêm bài</button></section>').join('')+'<button data-grade="'+grade+'">Thêm chương</button></details>').join('');
 const ready=hsgBank(host,chapters);
 host.onclick=async e=>{
  const b=e.target.closest('[data-rename],[data-grade],[data-chapter]');
  if(!b||!isAdmin)return;
  const {rename,grade,chapter,id}=b.dataset,table=rename||(grade?'chapters':'lessons');
  const siblings=grade?chapters.filter(c=>c.grade===Number(grade)):chapters.find(c=>c.id===chapter)?.lessons||[];
  const current=[...chapters,...chapters.flatMap(c=>c.lessons)].find(x=>x.id===id);
  const name=prompt(table==='chapters'?'Tên chương':'Tên bài',current?.name||'')?.trim();
  if(!name)return;
  const position=Math.max(0,...siblings.map(x=>x.position))+1;
  const dbTable=db.from('studio_hsg_'+table);
  b.disabled=true;
  try{
   const req=rename?dbTable.update({name}).eq('id',id):dbTable.insert({name,position,...(grade?{grade:Number(grade)}:{chapter_id:chapter})});
   const {error}=await req.select('id').single();
   if(error)throw error;
   const opened=[...host.querySelectorAll('details')].map(d=>d.open);
   const rows=await hsgCatalog();
   if(host.isConnected){hsgManage(host,rows);host.querySelectorAll('details').forEach((d,i)=>d.open=opened[i]);}
  }catch(err){host.querySelector('[role=status]').textContent=err.code==='23505'?'Tên đã tồn tại.':'Không lưu được thay đổi. Kiểm tra quyền và độ dài tên.';}
  finally{b.disabled=false;}
 };
 return ready;
}
