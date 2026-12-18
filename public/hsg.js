async function hsgRows(table){
 const rows=[];
 for(let start=0;;start+=500){
  const {data,error}=await db.from('studio_hsg_'+table).select('*').order('position').order('id').range(start,start+499);
  if(error)throw error;
  rows.push(...data);
  if(data.length<500)return rows;
 }
}
async function hsgCatalog(){
 const [chapters,lessons]=await Promise.all(['chapters','lessons'].map(hsgRows));
 return chapters.map(c=>({...c,lessons:lessons.filter(l=>l.chapter_id===c.id)}));
}
async function hsgPage(){
 page='hsg';
 draw(btn('Trang chủ','home')+'<section class="panel"><span class="eyebrow">Bồi dưỡng đội tuyển</span><h1>Học sinh giỏi</h1><div id="hsg-outline">Đang tải chương và bài…</div></section>');
 const host=document.querySelector('#hsg-outline');
 try{
  const chapters=await hsgCatalog();
  if(!host.isConnected)return;
  if(isAdmin){await v81LoadAdmin();if(host.isConnected)await hsgManage(host,chapters);return;}
  host.innerHTML=[10,11,12].map(grade=>'<h2>Lớp '+grade+'</h2>'+chapters.filter(c=>c.grade===grade).map(c=>
   '<details><summary>'+esc(c.name)+' · '+c.lessons.length+' bài</summary><ul>'+c.lessons.map(l=>'<li>'+esc(l.name)+'</li>').join('')+'</ul></details>').join('')).join('');
 }catch{host.innerHTML='<p>Chưa tải được danh mục HSG.</p>'+btn('Thử lại','hsg');}
}
