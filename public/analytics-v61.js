// Scope history by actual question metadata; never mix SAT and THPT grades.
const learningScopes=[['sat','SAT Math'],['vn10','Toán THPT · Lớp 10'],['vn11','Toán THPT · Lớp 11'],['vn12','Toán THPT · Lớp 12']];
function questionScope(q,r={},leaves=[]){
 const leaf=leaves.find(l=>l.id===q.catalog_id);
 const route=q.track||r.track||leaf?.track;
 if(route==='sat')return 'sat';
 if(route!=='vn')return '';
 const grade=Number(q.grade??leaf?.grade);
 return [10,11,12].includes(grade)?'vn'+grade:'';
}
function scopeEvidence(records,scope,leaves=catalogLeaves()){
 const result=[];
 for(const r of records||[]){
   if(!Array.isArray(r.questions))continue;
   const samples=[];
   r.questions.forEach((q,i)=>{
     if(!q||questionScope(q,r,leaves)!==scope)return;
     const a=r.answers?.[i];let correct=false;
     try{correct=points(q,a,scope==='sat'?'sat':'vn')===1;}catch{}
     const leaf=leaves.find(l=>l.id===q.catalog_id&&questionScope(l,{},[])===scope);
     samples.push({q,a,correct,topic:leaf?.topic||q.topic||'Chưa phân loại',skill:leaf?.name||'Chưa xác định bài / Skill',skillId:leaf?.id||null});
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
   g.total++;g.correct+=Number(s.correct);groups.set(id,g);
 }
 return [...groups.values()].map(g=>({...g,accuracy:Math.round(100*g.correct/g.total),score:Math.round(100*(g.correct+2)/(g.total+4))})).sort((a,b)=>a.score-b.score);
}
function scopeSummary(records,scope,leaves=catalogLeaves()){
 const attempts=scopeEvidence(records,scope,leaves),samples=attempts.flatMap(r=>r.samples),correct=samples.filter(s=>s.correct).length;
 return {attempts,samples,correct,total:samples.length,accuracy:samples.length?Math.round(correct/samples.length*100):null,topics:evidenceGroups(samples,'topic'),skills:evidenceGroups(samples,'skill')};
}
const analyticsData=new WeakMap();
function scopeButtons(selected){return '<div class="scope-tabs" role="group" aria-label="Lộ trình phân tích">'+learningScopes.map(([k,l])=>'<button type="button" data-learning-scope="'+k+'" aria-pressed="'+(k===selected)+'">'+esc(l)+'</button>').join('')+'</div>';}
function evidenceBars(groups){return groups.map(g=>'<div class="ws-skill"><span>'+esc(g.label)+' <small>('+g.correct+'/'+g.total+' đúng)</small></span><strong>'+g.accuracy+'%</strong><progress max="100" value="'+g.accuracy+'"></progress></div>').join('')||'<p class="muted">Chưa có dữ liệu.</p>';}
function trendHtml(attempts){
 const recent=[...attempts].reverse().slice(-12);if(!recent.length)return '';
 return '<div class="trend-list">'+recent.map((r,i)=>{const n=r.samples.length,p=Math.round(100*r.samples.filter(s=>s.correct).length/n);return '<div><strong>'+p+'%</strong><div class="trend-track"><div style="height:'+p+'%"></div></div><small>'+esc(r.date?new Date(r.date).toLocaleDateString('vi-VN'):'Lượt '+(i+1))+'</small></div>';}).join('')+'</div>';
}
function scopedProfile(host,records,scope='sat',mode='mastery'){
 if(!host?.isConnected)return;
 analyticsData.set(host,{records,mode});const s=scopeSummary(records,scope);
 const title=learningScopes.find(x=>x[0]===scope)?.[1]||'';
 const cards=scopeButtons(scope)+'<h3>'+esc(title)+'</h3>';
 if(mode==='mistakes'){
   const missed=new Map();for(const x of s.samples){if(x.correct)continue;const id=x.q.id||canonicalQuestion(x.q);if(!missed.has(id))missed.set(id,x.q);}
   const rows=[...missed.values()];host.innerHTML=cards+'<p>'+rows.length+' câu từng làm sai hoặc bỏ trống.</p>'+ (rows.length?'<button data-retry-scope="'+scope+'" class="primary">Luyện lại tối đa 10 câu</button>'+rows.slice(0,30).map(q=>'<article class="ws-hit">'+richText(q.q)+'</article>').join(''):'<p>Chưa có câu sai trong lộ trình này.</p>');window.MathJax?.typesetPromise?.([host]).catch(()=>{});return;
 }
 host.innerHTML=cards+'<div class="ws-metrics">'+[['Lượt có câu thuộc phạm vi',s.attempts.length],['Câu đã làm / được giao',s.total],['Câu đạt trọn điểm',s.correct],['Độ chính xác',s.accuracy===null?'—':s.accuracy+'%']].map(([l,v])=>'<article><small>'+esc(l)+'</small><strong>'+esc(v)+'</strong></article>').join('')+'</div>'+
 (!s.total?'<p class="ws-empty">Chưa có dữ liệu của lộ trình này. Không quy đổi từ lộ trình khác.</p>':'<div class="ws-analysis-grid"><section><h3>Tiến trình luyện tập</h3>'+trendHtml(s.attempts)+'</section><section><h3>'+ (scope==='sat'?'Năng lực theo Domain':'Năng lực theo chương')+'</h3>'+evidenceBars(s.topics)+'</section></div><h3>Kết quả từng bài / Skill</h3>'+evidenceBars(s.skills)+'<div class="ws-insight"><strong>Đề xuất củng cố</strong><p>'+esc(s.skills.filter(g=>g.total>=3&&g.accuracy<75).slice(0,3).map(g=>g.label).join(' · ')||'Chưa đủ bằng chứng để đề xuất kỹ năng yếu (tối thiểu 3 câu).')+'</p></div>')+'<p class="muted">Tỷ lệ câu đạt trọn điểm, không phải điểm SAT chính thức. Câu bỏ trống được tính không đạt; mỗi lần làm là một quan sát. Lịch sử thiếu khối không được suy đoán.</p>';
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-learning-scope],[data-retry-scope]');if(!b)return;
 let host=b.parentElement;while(host&&!analyticsData.has(host))host=host.parentElement;if(!host)return;
 const data=analyticsData.get(host);
 if(b.dataset.learningScope){scopedProfile(host,data.records,b.dataset.learningScope,data.mode);return;}
 if(!studentSession||isAdmin)return;
 const scope=b.dataset.retryScope,s=scopeSummary(data.records,scope),qs=[...new Map(s.samples.filter(x=>!x.correct).map(x=>[x.q.id||canonicalQuestion(x.q),x.q])).values()].slice(0,10);
 if(!qs.length)return;const previous=track;track=scope==='sat'?'sat':'vn';orgBeginScoped(qs,previous);
});
function orgBeginScoped(qs,previous){beginQuick(qs);if(run?.questions!==qs)track=previous;}
