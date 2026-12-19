// Scope history by actual question metadata; never mix SAT and THPT grades.
const learningScopes=[['hsg','HSG'],['sat','SAT Math'],['vn10','Toán · Lớp 10'],['vn11','Toán · Lớp 11'],['vn12','Toán · Lớp 12'],['en10','VietMath · Lớp 10'],['en11','VietMath · Lớp 11'],['en12','VietMath · Lớp 12']];
function questionScope(q,r={},leaves=[]){
 const leaf=leaves.find(l=>l.id===q.catalog_id);
 const route=q.track||r.track||leaf?.track;
 if(route==='sat'||route==='hsg')return route;
 if(route!=='vn')return '';
 const grade=Number(q.grade??leaf?.grade);
 return [10,11,12].includes(grade)?((q.language==='en'||r.language==='en')?'en':'vn')+grade:'';
}
function scopeEvidence(records,scope,leaves=catalogLeaves()){
 const result=[];
 for(const r of records||[]){
   if(r.verification==='unverified_legacy'||!Array.isArray(r.questions))continue;
   const samples=[];
   r.questions.forEach((q,i)=>{
     if(!q||q.type==='essay'||questionScope(q,r,leaves)!==scope)return;
     const a=r.answers?.[i];let correct=false;
     try{correct=(typeof resultPoints==='function'?resultPoints(r,i):points(q,a,scope==='sat'?'sat':'vn'))===1;}catch{}
     const leaf=leaves.find(l=>l.id===q.catalog_id&&questionScope(l,{},[])===scope.replace(/^en/,'vn'));
     samples.push({q,a,correct,attempted:typeof answerPresence==='function'?answerPresence(q,a):(q.type==='tf'?Array.isArray(a)&&a.some(v=>typeof v==='boolean'):a!==undefined&&a!==null&&String(a).trim()!==''),topic:leaf?.topic||q.topic||'Chưa phân loại',skill:leaf?.name||'Chưa xác định bài / kỹ năng',skillId:leaf?.id||null});
   });
   if(samples.length)result.push({samples,date:r.date||null});
 }
 return result;
}
function evidenceGroups(samples,key){
 const groups=new Map();
 for(const s of samples){
   const id=key==='topic'?s.topic:s.skillId||s.topic+' / '+s.skill;
   const g=groups.get(id)||{id,label:key==='topic'?s.topic:s.topic+' / '+s.skill,total:0,correct:0};
   if(s.attempted){g.total++;g.correct+=Number(s.correct);}groups.set(id,g);
 }
 return [...groups.values()].filter(g=>g.total>0).map(g=>({...g,accuracy:Math.round(100*g.correct/g.total),score:Math.round(100*(g.correct+2)/(g.total+4))})).sort((a,b)=>a.score-b.score);
}
function scopeSummary(records,scope,leaves=catalogLeaves()){
 const attempts=scopeEvidence(records,scope,leaves),samples=attempts.flatMap(r=>r.samples),correct=samples.filter(s=>s.attempted&&s.correct).length,done=samples.filter(s=>s.attempted).length;
 return {attempts,samples,correct,total:samples.length,done,accuracy:done?Math.round(correct/done*100):null,topics:evidenceGroups(samples,'topic'),skills:evidenceGroups(samples,'skill')};
}
const analyticsData=new WeakMap();
function scopeButtons(selected){return '<div class="scope-tabs" role="group" aria-label="Lộ trình phân tích">'+learningScopes.map(([k,l])=>'<button type="button" data-learning-scope="'+k+'" aria-pressed="'+(k===selected)+'">'+esc(l)+'</button>').join('')+'</div>';}
function evidenceBars(groups){return groups.map(g=>'<div class="ws-skill"><span>'+esc(g.label)+' <small>('+g.correct+'/'+g.total+' đúng)</small></span><strong>'+g.accuracy+'%</strong><progress max="100" value="'+g.accuracy+'"></progress></div>').join('')||'<p class="muted">Chưa có dữ liệu.</p>';}
function trendHtml(attempts){
 const recent=[...attempts].reverse().slice(-12);if(!recent.length)return '';
 return '<div class="trend-list">'+recent.map((r,i)=>{const n=r.samples.filter(s=>s.attempted).length,p=n?Math.round(100*r.samples.filter(s=>s.attempted&&s.correct).length/n):0;return '<div><strong>'+(n?p+'%':'—')+'</strong><div class="trend-track"><div style="height:'+p+'%"></div></div><small>'+esc(r.date?new Date(r.date).toLocaleDateString('vi-VN'):'Lượt '+(i+1))+'</small></div>';}).join('')+'</div>';
}
function scopedProfile(host,records,scope='sat',mode='mastery',size=10,page=1){
 if(!host?.isConnected)return;
 analyticsData.set(host,{records,mode,scope,size,page});const s=scopeSummary(records,scope);
 const title=learningScopes.find(x=>x[0]===scope)?.[1]||'';
 const cards=scopeButtons(scope)+'<h3>'+esc(title)+'</h3>';
 if(mode==='mistakes'){
   const missed=new Map();for(const x of s.samples){const id=x.q.id||canonicalQuestion(x.q);if(!missed.has(id))missed.set(id,x.correct?null:x.q);}
   const rows=[...missed.values()].filter(Boolean),p=mistakePage(rows,size,page);analyticsData.set(host,{records,mode,scope,size,page:p.page});
   host.innerHTML=cards+'<p>'+rows.length+' câu chưa khắc phục (lượt mới nhất sai hoặc bỏ trống).</p>'+ (rows.length?'<div class="mistake-toolbar"><button data-retry-scope="'+scope+'" class="primary">Luyện lại tối đa 10 câu</button><label>Câu mỗi trang <select data-mistake-size>'+[10,20,50,'all'].map(v=>'<option value="'+v+'" '+(String(size)===String(v)?'selected':'')+'>'+(v==='all'?'Toàn bộ':v)+'</option>').join('')+'</select></label><span>Hiển thị '+(p.start+1)+'–'+(p.start+p.rows.length)+' / '+rows.length+'</span></div>'+p.rows.map((q,i)=>'<article class="ws-hit"><small>Câu '+(p.start+i+1)+'</small><div>'+richText(q.q)+'</div></article>').join('')+'<div class="mistake-toolbar"><button data-mistake-page="'+(p.page-1)+'" '+(p.page<=1?'disabled':'')+'>Trước</button><span>Trang '+p.page+' / '+p.pages+'</span><button data-mistake-page="'+(p.page+1)+'" '+(p.page>=p.pages?'disabled':'')+'>Sau</button></div>':'<p>Chưa có câu sai trong lộ trình này.</p>');window.MathJax?.typesetPromise?.([host]).catch(()=>{});return;
 }
 host.innerHTML=cards+'<div class="ws-metrics">'+[['Lượt có câu thuộc phạm vi',s.attempts.length],['Câu đã làm / tổng số',s.done+' / '+s.total],['Câu đạt trọn điểm',s.correct],['Đúng / đã làm',s.accuracy===null?'—':s.correct+'/'+s.done+' ('+s.accuracy+'%)']].map(([l,v])=>'<article><small>'+esc(l)+'</small><strong>'+esc(v)+'</strong></article>').join('')+'</div>'+
 (!s.total?'<p class="ws-empty">Chưa có dữ liệu của lộ trình này. Không quy đổi từ lộ trình khác.</p>':'<div class="ws-analysis-grid"><section><h3>Tiến trình luyện tập</h3>'+trendHtml(s.attempts)+(typeof v8Monthly==='function'?v8Monthly(s.attempts):'')+'</section><section><h3>'+ (scope==='sat'?'Năng lực theo Domain':'Năng lực theo chương')+'</h3>'+evidenceBars(s.topics)+'</section></div><h3>Kết quả từng bài / kỹ năng</h3>'+evidenceBars(s.skills)+'<div class="ws-insight"><strong>Đề xuất củng cố</strong><p>'+esc(s.skills.filter(g=>g.total>=3&&g.accuracy<75).slice(0,3).map(g=>g.label).join(' · ')||'Chưa đủ bằng chứng để đề xuất kỹ năng yếu (tối thiểu 3 câu).')+'</p></div>')+'<p class="muted">Tỷ lệ câu đạt trọn điểm, không phải điểm SAT chính thức. Câu bỏ trống không tính vào mẫu số tỷ lệ đúng; mỗi lần làm là một quan sát. Lịch sử thiếu khối không được suy đoán.</p>';
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-learning-scope],[data-retry-scope],[data-mistake-page]');if(!b)return;
 let host=b.parentElement;while(host&&!analyticsData.has(host))host=host.parentElement;if(!host)return;
 const data=analyticsData.get(host);
 if(b.dataset.learningScope){scopedProfile(host,data.records,b.dataset.learningScope,data.mode,data.size,1);return;}if(b.dataset.mistakePage){scopedProfile(host,data.records,data.scope,data.mode,data.size,Number(b.dataset.mistakePage));return;}
 if(!studentSession||isAdmin)return;
 const scope=b.dataset.retryScope,s=scopeSummary(data.records,scope),qs=[...new Map([...s.samples].reverse().map(x=>[x.q.id||canonicalQuestion(x.q),x.correct?null:x.q])).values()].filter(Boolean).slice(0,10);
 if(!qs.length)return;const previous=track;track=scope==='hsg'?'hsg':scope==='sat'?'sat':'vn';orgBeginScoped(qs,previous);
});
function orgBeginScoped(qs,previous){beginQuick(qs);if(run?.questions!==qs)track=previous;}

function mistakePage(rows,size,page){const n=size==='all'?Math.max(1,rows.length):[10,20,50].includes(Number(size))?Number(size):10;const pages=Math.max(1,Math.ceil(rows.length/n));page=Math.max(1,Math.min(pages,Number(page)||1));const start=(page-1)*n;return {page,pages,start,rows:rows.slice(start,start+n)};}
document.addEventListener('change',e=>{if(!e.target.matches('[data-mistake-size]'))return;let host=e.target.parentElement;while(host&&!analyticsData.has(host))host=host.parentElement;if(!host)return;const d=analyticsData.get(host);scopedProfile(host,d.records,d.scope,d.mode,e.target.value,1);});
function resultAccuracy(r){let done=0,correct=0;for(const [i,q] of r.questions.entries()){if(q.type==='essay'||q.experimental||r.experimentalIds?.includes(q.id))continue;const a=r.answers?.[i];if(typeof answerPresence==='function'?answerPresence(q,a):(q.type==='tf'?Array.isArray(a)&&a.some(v=>typeof v==='boolean'):a!==undefined&&a!==null&&String(a).trim()!=='')){done++;if((typeof resultPoints==='function'?resultPoints(r,i):points(q,a,r.track))===1)correct++;}}return {done,correct,total:r.questions.length,ratio:done?Math.round(correct/done*100):null};}
function accuracyText(r){const a=resultAccuracy(r);return a.correct+'/'+a.done+' câu đúng'+(a.done?' ('+a.ratio+'%)':' · chưa trả lời')+' · Tổng '+a.total+' câu';}
