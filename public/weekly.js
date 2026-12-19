// Same group allocation as vnScore. Never fill missing metadata from the
// number of questions alone (the 94 format also has 18 objective items).
function weeklyVnModel(settings,rows){
  const groups=new Map(),bySkill=new Map();
  const score=items=>{
    const key=String(items[0]?.format_key);
    if(!settings.formats?.includes(key)||!Object.hasOwn(vnFormats,key)||vnFormats[key].essay)return null;
    const counts=vnFormats[key];
    if(items.some(r=>String(r.format_key)!==key||!Object.hasOwn(vnWeights,r.type)||
      !Number.isFinite(r.credit)||r.credit<0||r.credit>1))return null;
    if(Object.entries(counts).some(([type,n])=>items.filter(r=>r.type===type).length!==n))return null;
    return items.reduce((n,r)=>n+vnWeights[r.type]*r.credit/counts[r.type],0);
  };
  for(const row of rows){
    if(!weeklyIsExam(row))continue;
    if(!groups.has(row.attempt_id))groups.set(row.attempt_id,[]);
    groups.get(row.attempt_id).push(row);
  }
  const seen=new Set();
  for(const items of [...groups.values()].sort((a,b)=>Date.parse(a[0].answered_at)-Date.parse(b[0].answered_at))){
    const id=items.map(r=>r.question_id).sort().join(',');
    if(seen.has(id))continue;
    seen.add(id);
    if(score(items)===null||items.filter(r=>r.answered).length/items.length<SKILL.COMPLETION)continue;
    for(const r of items){
      if(!r.skill_id)continue;
      const skill=bySkill.get(r.skill_id)||{points:0,count:0};
      skill.points+=vnWeights[r.type]/vnFormats[r.format_key][r.type];
      skill.count++;
      bySkill.set(r.skill_id,skill);
    }
  }
  return {score,max:10,weight:id=>bySkill.has(id)?bySkill.get(id).points/bySkill.get(id).count:null};
}
function weeklyIsExam(row){return row.mode==='timed'&&['exam','assignment'].includes(row.source);}
// The ranking works without a score model. Explicit teacher configuration is
// required before displaying scaled scores, gains or a forecast.
function weeklyModel(route,settings,rows=[]){
  if(route==='hsg')return null;
  const satMath=route==='sat',model=settings[satMath?'sat':'vn10'];
  if(!satMath&&model?.source==='vnWeights')return weeklyVnModel(model,rows);
  if(!model||!model.perQuestion||!Number.isInteger(model.total)||model.total<1)return null;
  if(satMath&&(!Array.isArray(model.scaled)||model.scaled.length!==model.total+1||
    !model.scaled.every((x,i,a)=>Number.isFinite(x)&&x>=200&&x<=800&&(!i||x>=a[i-1]))))return null;
  const weight=id=>model.perQuestion[id];
  const valid=rows=>rows.length===model.total&&rows.every(r=>Number.isFinite(weight(r.skill_id))&&weight(r.skill_id)>0);
  return {
    weight,max:satMath?800:10,
    score(rows){
      if(!valid(rows))return null;
      if(satMath)return model.scaled[rows.filter(r=>r.correct).length];
      if(Math.abs(rows.reduce((n,r)=>n+weight(r.skill_id),0)-10)>.001)return null;
      return rows.reduce((n,r)=>n+(r.correct?weight(r.skill_id):0),0);
    }
  };
}
function weeklyExams(rows,model){
  const sets=new Map();
  for(const r of rows){
    if(!weeklyIsExam(r))continue;
    if(!sets.has(r.attempt_id))sets.set(r.attempt_id,[]);
    sets.get(r.attempt_id).push(r);
  }
  return [...sets.values()].map(group=>({
    id:group.map(r=>r.question_id).sort().join(','),date:group[0].answered_at,
    answered:group.filter(r=>r.answered).length,total:group.length,
    correct:group.filter(r=>r.correct).length,score:model?.score(group)??null
  }));
}
function weeklyRank(rows,settings,model,sessions=[]){
  const byLeaf=skillsByLeaf(rows),list=[];
  for(const [id,g] of byLeaf){
    if(!id||!g.n||g.n===g.correct)continue;
    const latestCheck=g.rows.find(r=>r.skill_check);
    if(lastSkillCheck(g.rows)?.passed&&!g.rows.some(r=>!r.correct&&r.answered_at>latestCheck.answered_at))continue;
    const sample=g.rows.slice(0,g.n).filter(r=>!r.idle_capped&&r.active_ms>0);
    const lessons=sessions.filter(r=>r.skill_id===id&&r.lesson_ms>0);
    const lesson=lessons.reduce((n,r)=>n+r.lesson_ms,0)/Math.max(1,lessons.length);
    const hours=sample.length>=SKILL.MIN_SAMPLE&&lesson>0
      ?(lesson+sample.reduce((n,r)=>n+r.active_ms+(r.review_ms||0),0)*(SKILL.PRACTICE+SKILL.TEST)/sample.length)/3600000
      :(settings.lessonMinutes+settings.practiceMinutes)/60;
    const misses=g.n-g.correct;
    const value=model?.weight(id);
    const deficits=g.rows.slice(0,g.n).reduce((n,r)=>n+1-(r.credit??Number(r.correct)),0);
    const potential=Number.isFinite(value)&&value>0?deficits*value:null;
    list.push({id,misses,hours,potential,priority:(potential??misses)*settings.repair/hours});
  }
  // Never mix points/hour with mistakes/hour.
  if(list.some(g=>g.potential===null))for(const g of list){g.potential=null;g.priority=g.misses/g.hours;}
  return list.sort((a,b)=>b.priority-a.priority);
}
function weeklySchedule(list,hours,weeks){
  const out=[];
  let start=1;
  for(const row of list){
    const span=row.hours>hours?2:1;
    if(start>weeks)break;
    out.push({...row,start,end:start+span-1,feasible:start+span-1<=weeks&&row.hours<=span*hours});
    start+=span;
  }
  return out;
}
function weeklyForecast(estimate,schedule,maximum,repair){
  let full=0;
  const path=[{x:0,score:estimate.score,low:estimate.range[0],high:estimate.range[1]}];
  for(const row of schedule){
    if(!row.feasible||row.potential===null)continue;
    full+=row.potential;
    path.push({x:row.end,score:Math.min(maximum,estimate.score+full*repair),
      low:estimate.range[0],high:Math.min(maximum,estimate.range[1]+full)});
  }
  return path;
}
function weeklyMistakes(rows){
  const latest=new Map(),missed=new Map();
  for(const row of rows){
    if(!latest.has(row.question_id))latest.set(row.question_id,row);
    if(!row.correct&&!missed.has(row.question_id))missed.set(row.question_id,row);
  }
  return [...missed.values()].map(r=>({...r,fixed:latest.get(r.question_id).correct}));
}
const weeklyTracks={vn:'THPT',vietmath:'VietMath',sat:'SAT Math',hsg:'HSG'};
function weeklyChooser(route,action){
  return '<div class="actions">'+Object.entries(weeklyTracks).map(([id,title])=>btn(title,action+':'+id,route===id?'primary':'')).join('')+'</div>';
}
function weeklyStart(){
  return '<section class="panel weekly-start"><h2>Bắt đầu từ đâu?</h2><ol>'+
    '<li><b>Đánh giá đầu vào</b><p>Thử miễn phí tối đa 12 câu.</p>'+weeklyChooser('', 'weekly-trial')+'</li>'+
    '<li><b>Chọn mục tiêu</b><p>Ưu tiên kỹ năng còn sai.</p>'+btn('3 việc của tuần','weekly')+'</li>'+
    '<li><b>Học và luyện</b><p>Học bài, luyện 10 câu rồi thử 8 câu mới.</p>'+btn('Ôn câu sai','weekly-errors')+
    '<span id="weekly-due" role="status"></span></li></ol><div class="actions">'+btn('Quyền riêng tư','privacy')+btn('Thông tin lớp học · Hỏi đáp','weekly-info')+'</div></section>';
}
async function weeklyCounts(){
  if(!db)return;
  const session=studentSession,host=document.getElementById('weekly-due');
  if(session)journalDue().then(rows=>{
    if(host?.isConnected&&session===studentSession)host.textContent='Đến hạn hôm nay: '+rows.length;
  }).catch(()=>{});
  try{
    const counts=await studentRpc('studio_course_counts',{});
    if(!host?.isConnected||!Array.isArray(counts))return;
    for(const el of document.querySelectorAll('[data-weekly-count]')){
      const row=counts.find(c=>c.route===el.dataset.weeklyCount);
      el.textContent=(row?.lessons||0)+' bài · '+(row?.questions||0)+' câu';
    }
  }catch{} // Older deployments retain the existing course cards.
}
function weeklyChart(points,max,target){
  const last=points.at(-1),fmt=n=>String(+n.toFixed(2));
  const xy=(p,k)=>10+p.x*300/Math.max(1,last.x)+','+(110-p[k]*100/max);
  const line=k=>points.map(p=>xy(p,k)).join(' ');
  const band=line('low')+' '+[...points].reverse().map(p=>xy(p,'high')).join(' ');
  const gap=target-last.score;
  return '<figure class="weekly-chart"><svg viewBox="0 0 320 120" role="img" aria-label="'+say('Khoảng điểm ước tính theo tuần','Estimated range by week')+'">'+
    '<polygon points="'+band+'" fill="currentColor" opacity=".14"/><polyline points="'+line('score')+'" stroke="currentColor" stroke-width="2" fill="none"/>'+
    '<path d="M10 '+(110-target*100/max)+'h300" stroke="currentColor" stroke-dasharray="4 4"/></svg><figcaption>'+
    say('Ước tính hiện tại','Current estimate')+': '+fmt(points[0].score)+' ('+fmt(points[0].low)+'–'+fmt(points[0].high)+'). '+
    say('Tuần ','Week ')+last.x+': '+fmt(last.score)+' ('+fmt(last.low)+'–'+fmt(last.high)+'). '+
    (gap>0?say('Còn thiếu ','Short by ')+fmt(gap)+say(' điểm',' points')+' ('+fmt(Math.max(0,target-last.high))+'–'+fmt(Math.max(0,target-last.low))+'). ':'')+
    say('Đường đứt là mục tiêu.','Dashed line shows goal.')+'</figcaption></figure>';
}
function weeklyDemo(){
  return '<details><summary>'+say('Minh họa · không phải dữ liệu của bạn','Example · not your data')+'</summary><ol><li>'+
    say('Học lại phương trình bậc hai','Review quadratic equations')+'</li><li>'+say('Luyện 10 câu','Practise 10 questions')+'</li><li>'+
    say('Kiểm tra 8 câu mới','Try 8 fresh questions')+'</li></ol></details>';
}
function weeklyPlan(route,rows,goal,settings,names,sessions){
  const model=weeklyModel(route,settings,rows),exams=weeklyExams(rows,model);
  const list=weeklyRank(rows,settings,model,sessions).filter(g=>names.has(g.id));
  const elapsed=goal?Math.max(0,Math.floor((Date.now()-Date.parse(goal.updated_at))/604800000)):0;
  const schedule=weeklySchedule(list,goal?.hours||5,goal?goal.weeks-elapsed:1);
  const valid=exams.filter(r=>r.score!==null);
  const estimate=valid.length?estimateSkillScore(valid):null;
  let html='<h2>'+say('3 việc của tuần','This week’s three tasks')+'</h2>';
  if(!rows.length){
    html+='<p>'+say('Chưa đủ mẫu. Làm bài đầu vào để nhận gợi ý.','Take a diagnostic for your first suggestions.')+'</p>'+btn(say('Làm bài đầu vào','Start diagnostic'),'weekly-trial:'+route)+weeklyDemo();
  }else if(!schedule.length){
    html+='<p>'+(goal&&elapsed>=goal.weeks?say('Hãy đặt mục tiêu mới.','Set a new goal.'):say('Chưa có lỗi được gắn kỹ năng.','No errors linked to a skill.'))+'</p>'+btn(say('Luyện tiếp','Continue'),route);
  }else{
    const top=schedule[0],labels=[say('Học bài','Study'),say('Luyện 10 câu','Practise 10'),say('Kiểm tra 8 câu mới','Test 8 fresh questions')];
    html+='<h3>'+esc(names.get(top.id))+'</h3><div class="actions">'+['lesson','practice','test'].map((kind,i)=>btn((i+1)+' · '+labels[i],'weekly-do:'+route+':'+esc(top.id)+':'+kind,i?'':'primary')).join('')+'</div>'+
      '<ol>'+schedule.map(g=>'<li>'+say('Tuần ','Week ')+g.start+(g.end>g.start?'–'+g.end:'')+' · '+esc(names.get(g.id))+' · '+g.misses+say(' câu sai',' missed')+
      (g.feasible?'':' · '+say('Cần thêm thời gian','More time needed'))+'</li>').join('')+'</ol>';
  }
  html+='<h3>'+say('Ước tính điểm','Score estimate')+'</h3>';
  if(route==='sat'&&exams.length)html+='<p>'+say('Bài gần nhất','Most recent test')+' · '+exams[0].correct+'/'+exams[0].total+'</p>';
  if(!model)html+='<p>'+(route==='sat'?say('Chưa có bảng quy đổi và trọng số SAT hợp lệ.','No valid SAT conversion and weights.'):say('Chưa có ma trận trọng số.','No scoring weights configured.'))+'</p>';
  else if(!estimate||schedule.some(g=>g.potential===null))html+='<p>'+say('Chưa đủ mẫu hoặc thiếu trọng số.','Not enough samples or missing weights.')+'</p>';
  else if(goal)html+=weeklyChart(weeklyForecast(estimate,schedule,model.max,settings.repair),model.max,goal.target);
  else html+='<p>'+say('Lưu mục tiêu để xem khoảng điểm.','Save a goal to view the range.')+'</p>';
  const pct=Math.round(settings.repair*100);
  return html+'<details><summary>'+say('Cách tính','Method')+'</summary><p>'+
    say('Ước tính để tự học, không phải dự báo. Lấy lần đầu mỗi đề trả lời ít nhất 80%, giảm trọng số ×0,75 cho mỗi đề cũ hơn. Điểm mỗi câu lấy từ định dạng đề theo nhóm câu trên các đề hợp lệ. Cơ hội bằng phần điểm đã mất gần đây × '+pct+'% × điểm mỗi câu, chia cho giờ học để xếp ưu tiên. Dải từ không sửa được đến sửa hết trên khoảng điểm đã đạt. Thiếu trọng số thì xếp theo số lỗi mỗi giờ.','For self-study only. First attempts with at least 80% answered, weighted by 0.75 per older exam. Rank lost credit × '+pct+'% × points per item per hour. The range covers zero to all corrections on past score bounds. Without weights, rank misses per hour.')+
    '</p><p>'+say('Thời gian lấy từ bài học và ít nhất 8 câu có bấm giờ, gồm xem lại. Thiếu mẫu dùng số phút học và luyện trong cấu hình','Uses lesson time and at least 8 active questions, including review. Otherwise uses configured lesson and practice minutes')+' ('+settings.lessonMinutes+' + '+settings.practiceMinutes+').</p></details>';
}
async function weeklyPool(route){
  const base=route==='vietmath'?'vn':route;
  await Promise.all([loadCatalog(),loadBank({summary:true,route:base}),route==='vietmath'?v8LoadTranslations(true):null]);
  return (route==='vietmath'?v8TranslatedPool(liveQuestions(true)):liveQuestions()).filter(q=>q.track===base);
}
async function weeklyBegin(route,questions,host,session){
  if(!questions.length)throw Error(say('Chưa có câu phù hợp.','No questions available.'));
  const hydrated=await v81Hydrate(questions);
  if(host.isConnected&&session===studentSession){
    const previous=track,previousLanguage=v8English;
    track=route==='vietmath'?'vn':route;v8English=route==='vietmath';
    if(!beginQuick(hydrated)){track=previous;v8English=previousLanguage;}
  }
}
function weeklyErrors(host,route,answers,due,names,pool,session){
  const index=new Map(pool.map(q=>[q.id,q]));
  const errors=weeklyMistakes(answers);
  host.innerHTML='<p>'+say('Ôn sau 1, 3, 7 rồi 14 ngày. Tối đa 15 câu đến hạn mỗi ngày theo giờ Việt Nam.','Review after 1, 3, 7 and 14 days. Up to 15 due questions per day in Vietnam time.')+'</p>'+
    '<label>'+say('Bộ câu','Question set')+'<select><option value="due">'+say('Đến hạn','Due')+' ('+due.length+')</option><option value="open">'+say('Chưa sửa','Unresolved')+'</option><option value="all">'+say('Từng sai','All mistakes')+'</option></select></label><div></div>';
  const selector=host.querySelector('select'),list=host.querySelector('div');
  selector.value=due.length?'due':errors.some(e=>!e.fixed)?'open':'all';
  selector.onchange=()=>{
    const groups=new Map();
    const items=selector.value==='due'?due:errors.filter(q=>selector.value==='all'||!q.fixed);
    for(const item of items){
      if(!groups.has(item.skill_id))groups.set(item.skill_id,[]);
      groups.get(item.skill_id).push(item);
    }
    list.replaceChildren();
    if(!items.length)list.textContent=say('Chưa có câu trong mục này.','No questions here.');
    function retry(rows,label){
      const button=document.createElement('button');
      button.type='button';button.textContent=label;
      const questions=rows.map(r=>index.get(r.question_id)).filter(Boolean).slice(0,15);
      button.disabled=!questions.length;
      button.onclick=async()=>{
        button.disabled=true;
        try{await weeklyBegin(route,questions,button,session);}
        catch(e){alert(e.message);}
        finally{button.disabled=false;}
      };
      return button;
    }
    if(items.length)list.append(retry(items,say('Làm lại tối đa 15 câu','Retry up to 15 questions')));
    for(const [id,rows] of groups){
      const group=document.createElement('details');
      group.innerHTML='<summary>'+esc(names.get(id)||say('Chưa phân loại','Unclassified'))+' · '+rows.length+'</summary>';
      group.append(retry(rows,say('Luyện theo kỹ năng','Practise skill')));
      for(const item of rows){
        const q=index.get(item.question_id),entry=document.createElement('p');
        entry.innerHTML=(item.box?say('Hộp ','Box ')+Number(item.box)+' · ':'')+
          (q?richText(q.q):say('Câu đã ngừng xuất bản.','No longer available.'));
        if(q)entry.append(' ',retry([item],say('Làm lại','Retry')));
        group.append(entry);
      }
      group.ontoggle=()=>{if(group.open)window.MathJax?.typesetPromise?.([group]).catch(()=>{});};
      list.append(group);
    }
  };
  selector.onchange();
}
function weeklyGoalForm(route,goal){
  return '<form class="weekly-goal"><label>'+say('Điểm đích','Target score')+
    '<input type="number" name="target" required '+(route==='sat'?'min="200" max="800" step="10"':'min=".1" max="10" step=".1"')+' value="'+esc(goal?.target)+'"></label><label>'+
    say('Số tuần','Weeks')+'<input name="weeks" type="number" min="1" max="104" value="'+esc(goal?.weeks)+'" required></label><label>'+
    say('Giờ mỗi tuần','Hours/week')+'<input name="hours" type="number" min="5" max="20" value="'+esc(goal?.hours)+'" required></label><button class="primary">'+say('Lưu mục tiêu','Save goal')+'</button></form>';
}
async function weeklyGo(action,pane=null){
  const [key,requested,id,kind]=action.split(':'),session=studentSession;
  const route=Object.hasOwn(weeklyTracks,requested)?requested:'vn';
  if(key==='weekly-info'){
    page='weekly-info';
    draw(btn('Trang chủ','home')+'<section class="panel"><h1>TMath - Lớp Toán của thầy Tiến</h1><p>Thầy tạo TMath để các em luyện Toán, làm bài thầy giao và xem lại những câu còn vướng. Nếu chưa hiểu lời giải, em hãy ghi lại câu hỏi để cùng thầy trao đổi trong buổi học tới.</p>'+
      '<h2>Câu hỏi thường gặp</h2><details><summary>Có cần tài khoản để thử?</summary>Không. Chọn một bộ đầu vào ở trang chủ. Bài khách không có trong lịch sử.</details><details><summary>Vì sao chưa thấy điểm SAT?</summary>Chỉ quy đổi khi có bảng từ giáo viên và bài làm phù hợp. Điểm ước tính không phải kết quả chính thức.</details><details><summary>Ai xem dữ liệu học tập?</summary>Em xem được bài làm của mình. Thầy xem báo cáo để chọn nội dung em cần ôn.</details>'+btn('Quyền riêng tư','privacy')+'</section>');
    return;
  }
  if(key==='weekly-trial'){
    if(busy)return;
    const host=document.getElementById('weekly-main')||document.getElementById('weekly-due');
    if(!host)return;
    busy=true;
    try{await weeklyBegin(route,v8Diagnostic(await weeklyPool(route)),host,session);}
    catch(e){if(host.isConnected)alert(e.message);}
    finally{busy=false;}
    return;
  }
  if(!session)return go('student');
  if(key==='weekly-do')return trainSkill(id,route,kind);
  page=key;track=route==='vietmath'?'vn':route;v8English=route==='vietmath';
  const errors=key==='weekly-errors';
  studyDraw(pane,key,'<section class="panel weekly-view"><h1>'+(errors?say('Sổ lỗi sai','Mistake notebook'):say('Kế hoạch tuần','Weekly plan'))+'</h1>'+
    weeklyChooser(route,key)+'<div id="weekly-main">'+say('Đang tải…','Loading…')+'</div><p role="status" id="weekly-status"></p></section>');
  const host=document.getElementById('weekly-main'),notice=document.getElementById('weekly-status');
  const rpc=p_goal=>studentRpc('studio_weekly_goal',{p_token:session.token,p_track:route,p_goal});
  try{
    const [answers,data,extra,sessions]=await Promise.all([skillHistory(null,session),errors?journalDue():rpc(null),
      errors?weeklyPool(route):fetch('/weekly-models.json',{cache:'no-cache'}).then(r=>r.json()),errors?null:journalSessions(),errors?null:loadCatalog()]);
    if(!host.isConnected||studentSession!==session)return;
    const names=new Map((route==='vietmath'?vmCatalog():catalogLeaves().filter(l=>l.track===route)).map(l=>[l.id,l.name]));
    const rows=answers.filter(r=>r.track===route);
    if(errors)return weeklyErrors(host,route,rows,data.filter(r=>r.track===route),names,extra,session);
    if(!Number.isFinite(extra.repair)||extra.repair<0||extra.repair>1||![extra.lessonMinutes,extra.practiceMinutes].every(n=>Number.isFinite(n)&&n>0))
      throw Error(say('Kiểm tra tệp cấu hình lộ trình.','Check plan settings.'));
    const render=goal=>{
      host.innerHTML=weeklyGoalForm(route,goal)+weeklyPlan(route,rows,goal,extra,names,sessions.filter(r=>r.track===route));
      const form=host.querySelector('form');
      form.onsubmit=async e=>{
        e.preventDefault();
        const button=form.querySelector('button');button.disabled=true;
        try{
          const saved=await rpc(Object.fromEntries(new FormData(form)));
          if(host.isConnected&&session===studentSession){render(saved);notice.textContent=say('Đã lưu mục tiêu.','Goal saved.');}
        }catch{notice.textContent=say('Chưa lưu được mục tiêu.','Could not save goal.');}
        finally{button.disabled=false;}
      };
    };
    render(data);
  }catch{
    host.textContent=say('Chưa tải được dữ liệu. Kiểm tra kết nối hoặc liên hệ giáo viên.','Could not load data. Check your connection or contact your teacher.');
    if(!errors)host.insertAdjacentHTML('beforeend',weeklyDemo());
  }
}
