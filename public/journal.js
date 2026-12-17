// The clock is client-reported guidance, independent of server exam deadlines.
const journalConfig={idle:300000,cap:3600000};
const journalRead=(name,args={})=>studentSession?studentRpc(name,{p_token:studentSession.token,...args}):Promise.resolve([]);
const journalAnswers=(skill=null,limit=2000,offset=0)=>journalRead('studio_my_answers',{p_skill:skill,p_limit:limit,p_offset:offset});
const journalDue=()=>journalRead('studio_due_reviews');
const journalSessions=()=>journalRead('studio_my_sessions');
let journalCursor=null,journalStudy=null;
const journalSeen=new WeakMap();
function journalTick(now=performance.now()){
  const c=journalCursor;
  if(!c)return;
  const delta=Math.max(0,now-c.at);
  const key=c.review?'review_ms':'active_ms';
  c.row[key]=Math.min(journalConfig.cap,c.row[key]+Math.min(delta,journalConfig.idle));
  if(delta>journalConfig.idle)c.row.idle_capped=true;
  c.at=now;
}
function journalTrack(r,i=r.index){
  journalTick();
  journalCursor=null;
  if(!studentSession||!r||r.studentId!==studentSession.id||!r.questions[i])return;
  const m=r.journal??={start:Date.now(),rows:{},sections:{},resumes:0};
  const part=String(r.section_no??r.module??1);
  const section=m.sections[part]??={section_id:part,offset_ms:Date.now()-m.start,
    limit_sec:r.mode==='quick'?null:r.limit_sec??(r.track==='sat'&&typeof satBlueprint!=='undefined'?satBlueprint.limit_sec:r.duration*60)};
  const row=m.rows[i]??={section:part,question_id:r.questions[i].id,active_ms:0,review_ms:0,changes:0};
  row.flagged=Boolean(r.flags?.[i]);
  const value=JSON.stringify(r.answers[i]);
  if(journalSeen.has(row)&&journalSeen.get(row)!==value&&row.first_answer_ms!=null)row.changes++;
  if(answered(r.questions[i],r.answers[i]))row.first_answer_ms??=row.active_ms;
  journalSeen.set(row,value);
  section.wall_ms=Math.max(0,Date.now()-m.start-section.offset_ms);
  section.time_left_sec=section.limit_sec?Math.max(0,Math.round((r.end-Date.now())/1000)):null;
  if(!document.hidden)journalCursor={row,at:performance.now(),review:Boolean(r.checked?.[i])};
}
function journalPayload(r){
  const m=r.journal;
  if(!m)return [];
  const sections=Object.values(m.sections);
  const rows=r.questions.map((q,i)=>m.rows[i]||{question_id:q.id,section:sections[r.track==='sat'&&sections.length>1&&i>=r.questions.length/2?1:0].section_id});
  for(const section of sections){
    section.unanswered_at_end=0;
    rows.forEach((row,i)=>{
      if(row.section!==section.section_id)return;
      if(!answered(r.questions[i],r.answers[i]))section.unanswered_at_end++;
    });
  }
  const data=rows.map(row=>({...row,active_ms:Math.round(row.active_ms||0),review_ms:Math.round(row.review_ms||0),
    first_answer_ms:row.first_answer_ms==null?null:Math.round(row.first_answer_ms)}));
  for(const section of sections)section.active_ms=data.reduce((n,row)=>n+(row.section===section.section_id?row.active_ms+row.review_ms:0),0);
  if(data.length)Object.assign(data[0],{wall_ms:Math.max(0,(r.date||Date.now())-m.start),resumes:m.resumes,sections});
  return data;
}
function journalPending(id,args){
  if(!studentSession)return;
  const key='tmath-journal-'+studentSession.id+'-'+id;
  try{localStorage.setItem(key,JSON.stringify(args));}catch{}
  void journalSend(key,args);
}
async function journalSend(key,args){
  if(!studentSession||!navigator.onLine||!key.startsWith('tmath-journal-'+studentSession.id+'-'))return;
  try{
    if(await journalRead(args.p_session?'studio_record_lesson':'studio_record_answers',args))localStorage.removeItem(key);
  }catch{} // Retain the measurements until the next online flush.
}
async function journalFlush(){
  if(!studentSession)return;
  try{
    for(const k of Object.keys(localStorage))if(k.startsWith('tmath-journal-'+studentSession.id+'-'))await journalSend(k,read(k,null));
  }catch{}
}
function journalSubmitted(r){
  const id=r.attemptId||r.id;
  if(r.studentId&&r.studentId!==studentSession?.id)return;
  const rows=r.measurements||journalPayload(r);
  if(rows.length&&r.questions?.some(q=>q.id&&q.type!=='essay')!==false)journalPending(id,{p_attempt_id:id,p_answers:rows});
}
function journalTask(form,s,saved){
  Object.assign(s,{studentId:studentSession.id,index:0,journal:saved?.journal,answers:v73Answers(form,s),
    end:Date.parse(s.deadline),limit_sec:s.limit_sec??s.minutes*60});
  if(s.journal)s.journal.resumes++;
  const focus=e=>{
    const n=e.target.name?.match(/^[ad](\d+)/);
    if(n&&form.isConnected){s.index=Number(n[1]);journalTrack(s);}
  };
  form.addEventListener('focusin',focus);
  form.addEventListener('input',focus);
  journalTrack(s);
}
function journalTaskDraft(f,s){
  s.answers=v73Answers(f,s);journalTrack(s);
  return {journal:s.journal,measurements:journalPayload(s)};
}
function journalLesson(skill,route,question=null){
  if(journalStudy){
    journalTick();journalCursor=null;
    const {studentId,row,args}=journalStudy;
    const ms=Math.round(row.active_ms);
    if(ms&&studentSession?.id===studentId)journalPending(args.p_session,{...args,p_ms:ms});
    journalStudy=null;
  }
  if(studentSession&&(skill||question)&&!document.hidden){
    const row={active_ms:0};
    journalStudy={studentId:studentSession.id,row,args:{p_session:crypto.randomUUID(),p_skill:skill,p_track:route,p_question:question}};
    journalCursor={row,at:performance.now()};
  }
}
document.addEventListener('toggle',e=>{
  if(!e.target.matches?.('[data-review-index]'))return;
  const q=reviewResult?.questions[e.target.dataset.reviewIndex];
  if(q&&e.target.open)journalLesson(q.catalog_id,q.track==='vn'&&q.language==='en'?'vietmath':q.track,q.id);
  else if(journalStudy?.args.p_question===q?.id)journalLesson(null);
},true);
function journalPause(){
  journalLesson(null);journalTick();
  if(page==='exam'&&run)persist();
  const form=document.querySelector('#v7-submit');
  if(form&&v7Session)v73StoreDraft(form,v7Session);
  journalCursor=null;
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)journalPause();
  else if(page==='exam'&&run)journalTrack(run);
  else if(document.querySelector('#v7-submit')&&v7Session)journalTrack(v7Session);
});
window.addEventListener('pagehide',journalPause);
window.addEventListener('offline',()=>{
  journalPause();
  if(page==='exam'&&run)journalTrack(run);
  else if(document.querySelector('#v7-submit')&&v7Session)journalTrack(v7Session);
});
