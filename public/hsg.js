// Compatibility for attempts saved before the shared bank migration.
function hsgRpc(p_action,p_data={}){
 return studentRpc('studio_hsg_practice',{p_action,p_data,p_token:studentSession.token});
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
