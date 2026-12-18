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
 page='hsg';track='vn';v8English=false;
 draw(btn('Trang chủ','home')+'<section class="panel"><span class="eyebrow">Bồi dưỡng đội tuyển</span><h1>Học sinh giỏi</h1><div id="hsg-outline">Đang tải chương và bài…</div></section>');
 const host=document.querySelector('#hsg-outline');
 try{
  const chapters=await hsgCatalog();
  if(!host.isConnected)return;
  if(isAdmin){await v81LoadAdmin();if(host.isConnected)await hsgManage(host,chapters);return;}
  host.innerHTML='<div id="hsg-study"><p>Đăng nhập học sinh để luyện nhanh hoặc thi thử tính giờ.</p>'+btn('Đăng nhập','student','primary')+'</div>'+[10,11,12].map(grade=>'<h2>Lớp '+grade+'</h2>'+chapters.filter(c=>c.grade===grade).map(c=>
   '<details><summary>'+esc(c.name)+' · '+c.lessons.length+' bài</summary><ul>'+c.lessons.map(l=>'<li>'+esc(l.name)+'</li>').join('')+'</ul></details>').join('')).join('');
  if(studentSession){
   const study=host.querySelector('#hsg-study');
   try{await hsgStudy(study,chapters);}
   catch{study.innerHTML='<p>Chưa tải được câu luyện tập. Hãy kiểm tra kết nối hoặc đăng nhập lại.</p>'+btn('Thử lại','hsg');}
  }
 }catch{host.innerHTML='<p>Chưa tải được danh mục HSG.</p>'+btn('Thử lại','hsg');}
}
function hsgRpc(p_action,p_data={}){
 return studentRpc('studio_hsg_practice',{p_action,p_data,p_token:studentSession.token});
}
function hsgSource(r){return [r.exam,r.school,r.province,r.school_year].filter(Boolean).join(' · ');}
function hsgSelection(rows,chapters,f){
 const allowed=new Set(chapters.filter(c=>(!f.grade||String(c.grade)===f.grade)&&(!f.chapter||c.id===f.chapter)).flatMap(c=>c.lessons.map(l=>l.id)));
 return rows.filter(r=>allowed.has(r.lesson_id)&&(!f.lesson||r.lesson_id===f.lesson)&&(!f.level||String(r.level)===f.level)&&
  (!f.kind||r.type===f.kind)&&(!f.topic||r.topics.includes(f.topic))&&(!f.source||hsgSource(r)===f.source));
}
async function hsgStudy(host,chapters){
 host.textContent='Đang tải câu đã duyệt…';
 const session=studentSession;
 const {rows,history}=await hsgRpc('list');
 if(!host.isConnected||session!==studentSession)return;
 const options=items=>[...new Set(items)].map(x=>'<option>'+esc(x)+'</option>').join('');
 const field=(label,key,values='')=>'<label>'+label+'<select name="'+key+'"><option value="">Tất cả</option>'+values+'</select></label>';
 host.innerHTML='<form class="hsg-study"><div class="actions"><button type="button" data-mode="quick">Luyện nhanh</button><button type="button" data-mode="timed">Thi thử có tính giờ</button></div>'+
 '<p data-hint></p><div class="hsg-fields">'+field('Lớp','grade',options([10,11,12]))+field('Chương','chapter')+field('Bài','lesson')+
 '</div><details><summary>Lọc theo chuyên đề, dạng câu, mức và đề gốc</summary><div class="hsg-fields">'+
 field('Chuyên đề','topic',options(rows.flatMap(r=>r.topics)))+field('Dạng câu','kind','<option value="mc">Trắc nghiệm</option><option value="tf">Đúng / Sai</option><option value="short">Trả lời ngắn</option><option value="essay">Tự luận</option>')+
 field('Mức HSG','level',options([1,2,3,4,5]))+field('Đề gốc','source',options(rows.map(hsgSource)))+
 '</div></details><div class="hsg-fields hsg-size"><label>Số câu tối đa<input name="amount" type="number" value="10" required min="1" max="100"></label><label>Thời lượng (phút)<input type="number" name="minutes" value="45" min="1" max="600" required></label></div>'+
 '<div class="actions"><button class="primary" type="submit">Bắt đầu</button><button type="reset">Xóa bộ lọc</button><strong role="status"></strong></div></form>'+
 (history.length?'<details><summary>Kết quả HSG gần đây</summary>'+history.map(h=>'<p>'+new Date(h.submitted).toLocaleString('vi-VN')+' · '+(h.mode==='quick'?'Luyện nhanh':'Thi thử')+' · '+h.size+' câu · '+(h.graded?h.earned+'/'+h.graded+' điểm tự động':'Tự đối chiếu')+'</p>').join('')+'</details>':'')+'<h2>Danh mục ôn tập</h2>';
 const form=host.querySelector('form'),e=form.elements,status=form.querySelector('[role=status]'),start=form.querySelector('[type=submit]');
 let mode='quick',pool=[],loading=false;
 function update(){
  const populate=(select,items)=>{
   const old=select.value;
   select.innerHTML='<option value="">Tất cả</option>'+items.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('');
   if(items.some(x=>x.id===old))select.value=old;
  };
  const list=chapters.filter(c=>!e.grade.value||String(c.grade)===e.grade.value);
  populate(e.chapter,list);
  populate(e.lesson,list.filter(c=>!e.chapter.value||e.chapter.value===c.id).flatMap(c=>c.lessons));
  pool=hsgSelection(rows,chapters,Object.fromEntries(new FormData(form)));
  for(const b of form.querySelectorAll('[data-mode]')){
   b.classList.toggle('primary',mode===b.dataset.mode);b.setAttribute('aria-pressed',String(mode===b.dataset.mode));
  }
  e.minutes.disabled=e.minutes.parentElement.hidden=mode==='quick';
  form.querySelector('[data-hint]').textContent=(mode==='quick'?'Kiểm tra từng câu ngay sau khi trả lời.':'Xem đáp án sau khi nộp bài. Đồng hồ vẫn chạy khi thoát.')+' Tự luận tự đối chiếu với lời giải.'+(e.source.value?' Giữ thứ tự câu trong đề.':'');
  status.textContent=pool.length?pool.length+' câu phù hợp · Sẽ làm '+Math.min(pool.length,Number(e.amount.value))+' câu':rows.length?'Không có câu phù hợp. Hãy đổi bộ lọc.':'Thầy chưa công bố câu HSG.';
  start.disabled=loading||!pool.length;
 }
 form.onchange=update;e.amount.oninput=update;
 form.onreset=()=>queueMicrotask(update);
 form.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;update();});
 update();
 form.onsubmit=async ev=>{
  ev.preventDefault();
  if(loading||!pool.length||run&&!confirm('Thay bài đang làm bằng bài HSG mới?'))return;
  loading=true;start.disabled=true;
  const selected=e.source.value?pool.slice(0,+e.amount.value):pick(pool,+e.amount.value);
  const duration=+e.minutes.value,chosen=mode;
  try{
   const questions=await hsgRpc('start',{ids:selected.map(x=>x.id)});
   if(!host.isConnected||session!==studentSession)return;
   run={hsg:true,track:'hsg',language:'vi',mode:chosen,attemptId:crypto.randomUUID(),studentId:session.id,
    questions:questions.map((q,i)=>({...q,track:'hsg',topic:hsgSource(selected[i])})),index:0,module:1,answers:{},flags:{},checked:{},notes:{},highlights:{},eliminated:{},duration,end:Date.now()+duration*60000};
   persist();exam();
  }catch{status.textContent='Không mở được bài. Hãy tải lại danh mục HSG.';}
  finally{loading=false;start.disabled=!pool.length;}
 };
}
function hsgKey(q){
 return q.type==='essay'?'Tự đối chiếu':Array.isArray(q.answer)?q.answer.map((a,i)=>'abcd'[i]+') '+(a==null?'–':a?'Đ':'S')).join(' · '):String(q.answer??'');
}
const hsgPending=new WeakSet();
async function hsgGrade(r,check=false){
 if(hsgPending.has(r)||!canResume(r))return;
 const i=r.index,qs=check?[r.questions[i]]:r.questions;
 hsgPending.add(r);
 const answers=structuredClone(qs.map((_,j)=>r.answers[check?i:j]??null));
 try{
  const results=await hsgRpc(check?'check':'finish',{ids:qs.map(q=>q.id),answers,attempt:r.attemptId,mode:r.mode});
  if(run!==r||!canResume(r))return;
  qs.forEach((q,j)=>Object.assign(q,results[j]));
  if(check){r.answers[i]=answers[0];r.checked[i]=true;persist();if(page==='exam')exam();return;}
  const graded=qs.filter(q=>q.credit!=null);
  run=null;persist();if(page!=='exam')return;page='hsg-review';
  draw(btn('Luyện tiếp','hsg')+btn('Trang chủ','home')+'<section class="panel"><h1>Kết quả HSG</h1><p>'+
   (graded.length?'Điểm tự động · '+Number(graded.reduce((s,q)=>s+q.credit,0).toFixed(2))+' / '+graded.length:'')+' · Tự luận tự đối chiếu, không tính điểm.</p>'+
   qs.map((q,j)=>'<article class="hsg-card"><h3>Câu '+(j+1)+' · '+(q.credit==null?'Tự luận':q.credit+' / 1 điểm')+'</h3>'+richText(q.q)+questionFigure(q)+
   (q.choices||[]).concat(q.statements||[]).map((x,k)=>'<p>'+'ABCD'[k]+'. '+richText(x)+'</p>').join('')+
   '<p>Em trả lời · '+richText(hsgKey({answer:answers[j]})||'Chưa trả lời')+'</p><p>Đáp án · '+richText(hsgKey(q))+'</p>'+richText(q.why||'Chưa có lời giải.')+'</article>').join('')+'</section>');
 }catch{r.retryAt=Date.now()+30000;const el=document.querySelector('#quick-status,#warning');if(el)el.textContent='Chưa chấm được. Kiểm tra kết nối và thử lại.';}
 finally{hsgPending.delete(r);}
}
