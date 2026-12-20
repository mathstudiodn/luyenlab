// Isolated sample page. No session, network data or browser storage.
function esc(value){
 const node=document.createElement('span');
 node.textContent=value;
 return node.innerHTML;
}
const guide=document.querySelector('main');
guide.innerHTML='<h1>Thành phần giao diện TMath</h1><p>Dữ liệu minh họa · Học sinh và giáo viên</p>'+
 '<section class="panel record-history">'+uiHeading('Bài tập được giao')+
 '<div class="bank-filters">'+assignmentFilter()+'<label>Lộ trình<select data-route><option value="">Tất cả</option>'+trackOptions()+'</select></label></div>'+
 '<p class="record-count" role="status"></p><div class="record-list"></div></section>';
function showSamples(){
 const route=guide.querySelector('[data-route]').value;
 const mode=guide.querySelector('[data-assignment-kind]').value;
 const samples=trackIds.flatMap(id=>['practice','timed'].map(kind=>({id,kind})))
  .filter(row=>(!route||route===row.id)&&(!mode||mode===row.kind));
 guide.querySelector('.record-count').textContent=samples.length+' bài phù hợp';
 guide.querySelector('.record-list').innerHTML=samples.map(({id,kind},i)=>
  recordCard(i,trackLabels[id]+' · '+(kind==='practice'?'Luyện tập':'Có giờ'),'10 câu · 30 phút','Điểm 80%')).join('');
}
guide.onchange=showSamples;
guide.onclick=e=>{
 const button=e.target.closest('.record-open');
 if(!button)return;
 const body=button.nextElementSibling;
 body.hidden=!body.hidden;
 button.setAttribute('aria-expanded',String(!body.hidden));
 body.textContent='Đúng 8/10 câu · Thời gian làm bài 22 phút';
};
showSamples();
