function skillPercentage(n){return Math.round(n*100)+'%';}
function skillDuration(ms){return ms==null?'—':Math.round(ms/1000)+' s';}
function skillHours(ms){return (ms/3600000).toFixed(2)+' h';}
function skillRoute(a){return a.track==='vn'&&a.language==='en'?'vietmath':a.track;}
function skillRadar(groups){
  const rows=[...groups].map(([name,g])=>({name:name||say('Chưa phân loại','Unclassified'),rate:g.correct/g.n}));
  const coordinates=(i,r)=>{
    const a=i*2*Math.PI/rows.length;
    return [120+90*r*Math.sin(a),120-90*r*Math.cos(a)];
  };
  const polygon=values=>values.map((r,i)=>coordinates(i,r).join(',')).join(' ');
  const plot=rows.length<3?'':`<svg viewBox="0 0 240 240" aria-hidden="true">
    <polygon points="${polygon(rows.map(()=>1))}" stroke="currentColor" opacity=".35" fill="none"/>
    <polygon points="${polygon(rows.map(()=>SKILL.SOLID))}" stroke="currentColor" stroke-dasharray="4 3" fill="none"/>
    ${rows.map((v,i)=>{const [x,y]=coordinates(i,1.15);return `<path d="M120,120 L${coordinates(i,1)}" stroke="currentColor" opacity=".25"/><text x="${x}" y="${y+4}" fill="currentColor" text-anchor="middle" font-size="11">${i+1}</text>`;}).join('')}
    <polygon points="${polygon(rows.map(r=>r.rate))}" fill="var(--blue)" fill-opacity=".28" stroke="var(--blue)" stroke-width="2"/>
  </svg>`;
  return `<div class="sk-radar">${plot}<div><table><thead><tr><th scope="col">${say('Nhóm kiến thức','Domain')}</th><th scope="col">%</th></tr></thead><tbody>${rows.map((r,i)=>`<tr><th scope="row">${i+1}. ${esc(r.name)}</th><td>${skillPercentage(r.rate)}</td></tr>`).join('')}</tbody></table>
    ${plot?'<small>'+say('Vòng nét đứt','Dashed ring')+' · '+skillPercentage(SKILL.SOLID)+'</small>':''}</div></div>`;
}
function skillTiming(rows,mode){
  const t=skillTimes(rows,mode);
  if(!t.n)return '';
  const q=t.quadrants;
  return `<details><summary>${mode==='free'?say('Tự do','Free'):say('Tính giờ','Timed')} · ${skillDuration(t.median)}</summary>
    P25–75 · ${skillDuration(t.q25)} – ${skillDuration(t.q75)}<br>
    ${say('Trung bình cắt đuôi','Trimmed mean')} · ${skillDuration(t.trimmed)}<br>
    ${say('Nhanh đúng / sai','Fast right / wrong')} · ${q.fastCorrect} / ${q.fastWrong}<br>
    ${say('Chậm đúng / sai','Slow right / wrong')} · ${q.slowCorrect} / ${q.slowWrong}<br>
    ${t.relative==null?'':say('So với thời gian tham chiếu','Relative to reference')+' · '+t.relative.toFixed(2)+'×<br>'}
    &lt;${skillDuration(SKILL.HASTY_MS)} · ${skillPercentage(t.hasty)}
  </details>`;
}
function skillPanel(answers,{readOnly=false,route=skillRoute(answers[0]||{})}={}){
  if(!answers.length)return '<p>'+say('Chưa đủ mẫu','Insufficient data')+'</p>';
  const leaves=route==='vietmath'?vmCatalog():catalogLeaves();
  const labels=new Map(leaves.map(l=>[l.id,l.name]));
  const {n,correct,solid,active,groups,skills}=skillOverview(answers,leaves);
  const states={weak:say('Cần luyện','Weak'),review:say('Cần ôn','Review'),solid:say('Đã vững','Solid'),insufficient:say('Chưa đủ mẫu','Insufficient data')};
  const cards=[[say('Độ chính xác','Accuracy'),skillPercentage(correct/n)],[say('Số câu','Questions'),n],[say('Thời gian luyện','Practice time'),skillHours(active)],[say('Kỹ năng đã vững','Solid skills'),solid]];
  const rows=[...skills].sort(([,a],[,b])=>a.rate-b.rate).map(([id,g])=>{
    const sample=g.rows.slice(0,g.n);
    const actions=readOnly||!labels.has(id)?'':`<div class="actions" data-leaf="${esc(id)}" data-route="${esc(route)}">
      <button data-train="lesson">${say('Học bài','Lesson')}</button>
      <button data-train="practice">${say('Luyện','Practice')} · ${SKILL.PRACTICE}</button>
      <button data-train="test">${say('Kiểm tra','Test')} · ${SKILL.TEST} ${say('câu mới','new questions')}</button>
    </div>`;
    const interval=g.ci.map(skillPercentage).join(' – ');
    const past=skillState(g.rows.slice(SKILL.TEST,2*SKILL.TEST)),now=skillState(g.rows.slice(0,SKILL.TEST));
    const check=lastSkillCheck(g.rows);
    const dropped=past.n===SKILL.TEST&&now.rate<past.rate;
    return `<tr><th scope="row">${esc(labels.get(id)||say('Chưa phân loại','Unclassified'))}${skillBadge(route,labels.get(id),g)}${actions}</th>
      <td><details><summary title="Wilson 95% · ${interval}"><span class="sk-chip">${id?states[g.state]:'—'} · ${skillPercentage(g.rate)}</span></summary>Wilson 95% · ${interval}</details>
      ${g.correct}/${g.n} ${say('câu đúng','correct')}
      ${check?'<p>'+(check.passed?say('Đã hoàn thành','Completed'):say('Cần luyện thêm','Keep practicing'))+' · '+check.correct+'/'+SKILL.TEST+'</p>':''}
      ${dropped?'<p>'+say('Kết quả gần đây giảm. Kiểm tra lại bằng câu mới.','Recent accuracy decreased. Try a fresh test.')+'</p>':''}</td>
      <td>${skillTiming(sample,'free')+skillTiming(sample,'timed')||'—'}</td></tr>`;
  }).join('');
  return `<div class="sk-panel"><div class="sk-cards">${cards.map(([label,value])=>`<div><small>${label}</small><strong>${value}</strong></div>`).join('')}</div>
    <p class="muted">${say('Tối đa '+SKILL.WINDOW+' lượt gần nhất mỗi kỹ năng. Không tính thời gian nhàn rỗi vào trung vị.','Up to '+SKILL.WINDOW+' latest responses per skill. Idle-capped responses excluded from medians.')}</p>
    ${skillRadar(groups)}
    <table class="sk-list"><thead><tr><th scope="col">${say('Kỹ năng','Skill')}</th><th scope="col">${say('Mức thành thạo','Mastery')}</th><th scope="col">${say('Trung vị / câu','Median per question')}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
function skillStudyHours(sessions){
  const day=t=>Math.floor((+new Date(t)+7*3600000)/86400000);
  const age=s=>day(Date.now())-day(s.ended_at||s.started_at);
  const time=(min,max)=>skillHours(sessions.reduce((sum,s)=>sum+(age(s)>=min&&age(s)<max?Number(s.active_ms)||0:0),0));
  return `<p>${say('Tự học mọi lộ trình · Hôm nay','All study · Today')} ${time(0,1)} · ${say('7 ngày','7 days')} ${time(0,7)} · ${say('7 ngày trước đó','Previous 7 days')} ${time(7,14)}</p>`;
}
async function skillHistory(id,session){
  const answers=[];
  for(let offset=0;session===studentSession;){
    const part=await journalAnswers(id,500,offset);
    answers.push(...part);
    if(part.length<500)break;
    offset+=part.length;
  }
  return answers;
}
async function showSkills(){
  const session=studentSession;
  if(!session)return go('student');
  page='skills';track='vn';v8English=false;
  draw(studentTabs('skills')+'<section class="panel sk-panel"><h2>'+say('Phân tích kỹ năng','Skill analysis')+'</h2><div id="skill-results" role="status">'+say('Đang tải…','Loading…')+'</div></section>');
  const host=document.querySelector('#skill-results');
  try{
    const [answers,sessions]=await Promise.all([skillHistory(null,session),journalSessions(),loadCatalog()]);
    if(!host.isConnected||studentSession!==session)return;
    host.innerHTML='<label>'+say('Lộ trình','Course')+'<select><option value="vn">THPT</option><option value="vietmath">VietMath · Tiếng Anh</option><option value="sat">SAT Math</option><option value="hsg">HSG</option></select></label>'+skillStudyHours(sessions)+'<div class="sk-view"></div>';
    const select=host.querySelector('select'),view=host.querySelector('.sk-view');
    select.value=skillRoute(answers[0]||{})||'vn';
    select.onchange=()=>{
      const route=select.value,rows=answers.filter(a=>skillRoute(a)===route);
      view.innerHTML=rows.length?skillPanel(rows,{route}):`<p>${say('Hãy nộp bài đầu tiên để xem phân tích từ kết quả thật.','Submit your first attempt for personal insights.')}</p>${btn(say('Luyện ngay','Practice'),route,'primary')} <button class="sk-demo">${say('Xem dữ liệu minh họa','Show sample data')}</button>`;
      const demo=view.querySelector('.sk-demo');
      if(demo)demo.onclick=()=>{
        const topics=new Set(),sample=[];
        for(const leaf of route==='vietmath'?vmCatalog():catalogLeaves().filter(l=>l.track===route)){
          if(topics.has(leaf.topic))continue;
          topics.add(leaf.topic);
          for(let i=0;i<10;i++)sample.push({skill_id:leaf.id,track:route,correct:i<3+topics.size,active_ms:10000+2000*i,mode:'free'});
          if(topics.size===5)break;
        }
        view.innerHTML='<h3>'+say('Dữ liệu minh họa · Không phải kết quả của bạn','Demo only · Not your results')+'</h3>'+skillPanel(sample,{readOnly:true,route});
      };
    };
    select.onchange();
    // Reference values are optional. Personal medians remain available without them.
    const ids=[...new Set(answers.map(a=>a.question_id).filter(Boolean))],expected=new Map();
    try{
      for(let i=0;i<ids.length&&host.isConnected&&session===studentSession;i+=500){
        const times=await studentRpc('studio_expected_times',{p_token:session.token,p_ids:ids.slice(i,i+500)});
        for(const t of times||[])expected.set(t.question_id,t.expected_sec);
      }
      if(expected.size&&host.isConnected&&studentSession===session){
        for(const row of answers)row.expected_sec=expected.get(row.question_id);
        if(!view.querySelector('details[open]')&&!view.contains(document.activeElement)&&answers.some(a=>skillRoute(a)===select.value))select.onchange();
      }
    }catch{}
  }catch{host.textContent=say('Không tải được nhật ký. Hãy thử lại.','Cannot load journal. Please try again.');}
}
async function trainSkill(id,route,action){
  const session=studentSession,context=page,english=route==='vietmath',target=english?'vn':route;
  const current=()=>page===context&&studentSession===session;
  if(!session)return go('student');
  if(busy)return;
  busy=true;
  try{
    const [history]=await Promise.all([skillHistory(id,session),loadBank({summary:true,route:target}),loadCatalog(),english?v8LoadTranslations(true):null]);
    if(!current())return;
    const pool=(english?v8TranslatedPool(liveQuestions(true)):liveQuestions()).filter(q=>q.track===target&&q.catalog_id===id);
    if(!pool.length){alert(say('Chưa có câu hỏi cho kỹ năng này.','No questions for this skill yet.'));return;}
    if(action==='lesson'){
      // Prefer examples already seen so the learner retains novel test material.
      const attempted=new Set(history.map(a=>a.question_id));
      const examples=pool.slice().sort((a,b)=>Number(attempted.has(b.id))-Number(attempted.has(a.id)));
      let example;
      for(let i=0;i<examples.length&&!example&&current();i+=10)
        example=(await v81Hydrate(examples.slice(i,i+10))).find(q=>q.why?.trim());
      if(!current())return;
      if(!example){alert(say('Chưa có ví dụ kèm lời giải.','No worked example available.'));return;}
      popup('<h2>'+say('Ví dụ có lời giải','Worked example')+'</h2><p>'+richText(example.q)+'</p>'+questionFigure(example)+
        ((example.type==='tf'?example.statements:example.choices)||[]).map((c,i)=>'<p>'+String.fromCharCode(65+i)+'. '+richText(c)+'</p>').join('')+
        '<h3>'+say('Lời giải','Solution')+'</h3>'+richText(example.why));
      journalLesson(id,route);
      modal.addEventListener('close',()=>journalLesson(null),{once:true});
      return;
    }
    const check=action==='test';
    const set=chooseSkillSet(pool,history,check);
    const message=shortage([],false,{...set,check});
    if(message&&!confirm(message))return;
    const questions=await v81Hydrate(set.questions);
    if(!current())return;
    const previous=track,previousLanguage=v8English;
    track=target;v8English=english;
    if(!beginQuick(questions,check?{eligible:set.eligible,id}:null)){track=previous;v8English=previousLanguage;}
  }catch{if(current())alert(say('Không tải được bài hoặc nhật ký. Thử lại sau.','Unable to load questions or journal. Please retry.'));}
  finally{busy=false;}
}
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-train]'),group=button?.closest('[data-leaf][data-route]');
  if(group)void trainSkill(group.dataset.leaf,group.dataset.route,button.dataset.train);
});
function skillBadge(route,name,group){
 if(!name||group.state!=='solid')return '';
 const symbol=/hình|geometry|góc|tam giác/i.test(name)?'△':/xác suất|thống kê|data/i.test(name)?'Σ':/hàm|function/i.test(name)?'ƒ':/số|đại số|algebra/i.test(name)?'x²':'✦';
 const label={vn:'THPT',sat:'SAT',vietmath:'VietMath',hsg:'HSG'}[route];
 if(!label)return '';
 return '<span class="skill-master" title="Đúng từ 80% với ít nhất 8 lượt trong 40 lượt gần nhất"><b aria-hidden="true">'+symbol+'</b> Master · '+label+'<span class="sr-only"> '+esc(name)+'</span></span>';
}
