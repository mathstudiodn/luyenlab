// No persistence or DOM dependencies. Dates in journal rows are ISO timestamps.
const SKILL=Object.freeze({
  WINDOW:40, MIN_SAMPLE:8, WEAK:.60, SOLID:.80, Z:1.96,
  COMPLETION:.8, DECAY:.75, TRIM:.1, HASTY_MS:5000,
  PRACTICE:10, TEST:8, PASS:6
});
function skillBand(rate,n){
  return n<SKILL.MIN_SAMPLE?'insufficient':rate<SKILL.WEAK?'weak':rate<SKILL.SOLID?'review':'solid';
}
function skillState(answers){
  const sample=answers.slice().sort((a,b)=>Date.parse(b.answered_at)-Date.parse(a.answered_at)).slice(0,SKILL.WINDOW);
  const n=sample.length,correct=sample.filter(a=>a===true||a.correct===true).length;
  if(!n)return {n,correct,rate:null,ci:[0,1],state:'insufficient'};
  const rate=correct/n,z=SKILL.Z,k=z*z/n;
  const center=(rate+k/2)/(1+k),radius=z*Math.sqrt((rate*(1-rate)+k/4)/n)/(1+k);
  const state=skillBand(rate,n);
  return {n,correct,rate,ci:[correct?center-radius:0,correct===n?1:center+radius],state};
}
function skillsByLeaf(answers){
  const map=new Map();
  for(const a of answers){
    const id=a.skill_id||null;
    if(!map.has(id))map.set(id,{rows:[]});
    map.get(id).rows.push(a);
  }
  for(const g of map.values()){
    g.rows.sort((a,b)=>Date.parse(b.answered_at)-Date.parse(a.answered_at));
    Object.assign(g,skillState(g.rows));
  }
  return map;
}
// Roll up the same per-leaf windows shown in the table, not averages of percentages.
function skillOverview(answers,leaves){
  const catalogMap=new Map(leaves.map(l=>[l.id,l])),groups=new Map();
  const skills=skillsByLeaf(answers);
  let n=0,correct=0,solid=0,active=0;
  for(const [id,g] of skills){
    const leaf=catalogMap.get(id);
    const key=leaf?.topic||null;
    if(!groups.has(key))groups.set(key,{n:0,correct:0});
    const group=groups.get(key);
    group.n+=g.n;group.correct+=g.correct;
    n+=g.n;correct+=g.correct;
    if(leaf&&g.state==='solid')solid++;
    for(const row of g.rows.slice(0,g.n))active+=row.active_ms||0;
  }
  return {skills,groups,n,correct,solid,active};
}
function estimateSkillScore(exams){
  const seen=new Set(),scores=[];
  for(const exam of exams.slice().sort((a,b)=>new Date(a.date)-new Date(b.date))){
    if(!exam.id||seen.has(exam.id)||!Number.isFinite(+new Date(exam.date)))continue;
    seen.add(exam.id);
    if(exam.total>0&&exam.answered/exam.total>=SKILL.COMPLETION&&Number.isFinite(exam.score))scores.push(exam.score);
  }
  if(!scores.length)return null;
  let sum=0,weight=0;
  for(const score of scores){sum=sum*SKILL.DECAY+score;weight=weight*SKILL.DECAY+1;}
  return {n:scores.length,score:sum/weight,range:[Math.min(...scores),Math.max(...scores)]};
}
function skillTimes(answers,mode='free'){
  const rows=answers.filter(a=>a.mode===mode&&!a.idle_capped&&Number.isFinite(a.active_ms)&&a.active_ms>0);
  const times=rows.map(a=>a.active_ms).sort((a,b)=>a-b),n=times.length;
  function quantile(p){
    if(!n)return null;
    const pos=(n-1)*p,i=Math.floor(pos);
    return times[i]+(times[Math.ceil(pos)]-times[i])*(pos-i);
  }
  const median=quantile(.5),cut=Math.floor(n*SKILL.TRIM),middle=times.slice(cut,n-cut);
  const quadrants={fastCorrect:0,slowCorrect:0,fastWrong:0,slowWrong:0};
  for(const a of rows){
    const fast=a.active_ms<=(a.expected_sec>0?a.expected_sec*1000:median);
    quadrants[(fast?'fast':'slow')+(a.correct?'Correct':'Wrong')]++;
  }
  const ratios=rows.filter(a=>a.expected_sec>0).map(a=>a.active_ms/(a.expected_sec*1000)).sort((a,b)=>a-b);
  const relative=ratios.length?(ratios[Math.floor((ratios.length-1)/2)]+ratios[Math.floor(ratios.length/2)])/2:null;
  return {n,median,relative,q25:quantile(.25),q75:quantile(.75),quadrants,
    trimmed:n?middle.reduce((s,t)=>s+t,0)/middle.length:null,
    hasty:n?rows.filter(r=>r.active_ms<SKILL.HASTY_MS||r.unanswered_at_end===true).length/n:null};
}
function chooseSkillSet(pool,answers,test=false,rng=Math.random){
  const history=new Map();
  for(const a of answers){
    const item=history.get(a.question_id)||{count:0};
    item.count++;
    if(!item.latest||Date.parse(item.latest.answered_at)<Date.parse(a.answered_at))item.latest=a;
    history.set(a.question_id,item);
  }
  const candidates=[...new Map(pool.filter(q=>q.id).map(q=>[q.id,q])).values()].map(q=>{
    const h=history.get(q.id);
    return {q,tier:!h?0:test?1:h.latest.correct?2:1,
      order:test?h?.count||0:h&&!h.latest.correct?Date.parse(h.latest.answered_at):0,random:rng()};
  });
  const fresh=candidates.filter(c=>!c.tier).length,target=test?SKILL.TEST:SKILL.PRACTICE;
  const questions=[],counts=new Map(),used=c=>counts.get(c.q.difficulty)||0;
  while(candidates.length&&questions.length<target){
    candidates.sort((a,b)=>a.tier-b.tier||a.order-b.order||used(a)-used(b)||a.random-b.random);
    const chosen=candidates.shift();
    questions.push(chosen.q);
    counts.set(chosen.q.difficulty,used(chosen)+1);
  }
  return {questions,fresh,target,eligible:test&&fresh>=target};
}
function passedSkillCheck(check,correct,count){
  return !!check?.eligible&&count===SKILL.TEST&&correct>=SKILL.PASS;
}

function lastSkillCheck(rows){
  const ordered=rows.filter(r=>r.skill_check).sort((a,b)=>Date.parse(b.answered_at)-Date.parse(a.answered_at));
  if(!ordered.length)return null;
  const last=ordered.filter(r=>r.attempt_id===ordered[0].attempt_id);
  const unique=new Set(last.map(r=>r.question_id));
  const correct=last.filter(r=>r.correct).length;
  return {correct,passed:passedSkillCheck({eligible:unique.size===SKILL.TEST},correct,last.length)};
}
