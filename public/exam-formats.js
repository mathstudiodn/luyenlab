// Structure supplied in the teacher roadmap. Adaptive cut and per-domain quotas
// are TMath simulation choices, not a score conversion or College Board routing.
const satBlueprint={
  version:'sat-math-1',verified_at:'2026-12-17',
  source:['https://satsuite.collegeboard.org/sat/scores/understanding-scores/how-scores-calculated',
    'https://satsuite.collegeboard.org/sat/whats-on-the-test/structure',
    'https://satsuite.collegeboard.org/sat/whats-on-the-test/math/overview',
    'https://international.collegeboard.org/students/sat/what-to-expect'],
  readingWriting:{modules:2,scored:25,experimental:2,limit_sec:1920},
  break_sec:600,modules:2,limit_sec:2100,scored:20,experimental:2,short:[5,6],
  contextualRatio:.30,adaptiveCut:15,levels:['Easy','Medium','Hard'],
  domains:['Algebra','Advanced Math','Problem-Solving and Data Analysis','Geometry and Trigonometry'],
  quota:[7,7,3,3],ranges:[[13,15],[13,15],[5,7],[5,7]]
};
const vnFormats={45:{mc:12,tf:2,short:4},90:{mc:12,tf:4,short:6},94:{mc:12,tf:2,short:4,essay:4},190:{mc:12,tf:4,short:6}};
const vnLimits={45:2700,90:5400,94:5400,190:5400};

function satEligible(q,b){
  return q.track==='sat'&&q.id&&(!q.status||q.status==='published')&&
    b.domains.includes(q.topic)&&b.levels.includes(q.difficulty)&&
    (q.type==='short'||q.type==='mc'&&(!q.choices||q.choices.length===4));
}
function satCoverage(pool,b=satBlueprint){
  const rows=pool.filter(q=>q.track==='sat'&&(!q.status||q.status==='published'));
  return {unlabelled:rows.filter(q=>!satEligible(q,b)||!q.catalog_id).length,
    groups:b.domains.flatMap(topic=>b.levels.map(difficulty=>{
      const matched=rows.filter(q=>q.topic===topic&&q.difficulty===difficulty&&satEligible(q,b));
      return {topic,difficulty,mc:matched.filter(q=>q.type==='mc').length,short:matched.filter(q=>q.type==='short').length};
    }))};
}
function validateSatTest(test){
  const {blueprint:b=satBlueprint,sections=[],experimental=true}=test;
  const errors=[],seen=new Set(),totals=b.domains.map(()=>0);
  if(!sections.length||sections.length>b.modules||new Set(sections.map(s=>s.module)).size!==sections.length)errors.push('Invalid module count');
  for(const s of sections){
    const qs=s.questions,scored=qs.filter(q=>!q.experimental);
    if(!b.short[s.module-1]||s.limit_sec!==b.limit_sec)errors.push('Invalid module settings');
    if(scored.length!==b.scored||qs.length-scored.length!==(experimental?b.experimental:0))errors.push('Invalid question count');
    if(qs.filter(q=>q.type==='short').length!==b.short[s.module-1])errors.push('Invalid SPR count');
    b.domains.forEach((d,i)=>{
      const n=scored.filter(q=>q.topic===d).length;
      if(!n)errors.push('Missing '+d);
      totals[i]+=n;
    });
    qs.forEach((q,i)=>{
      if(seen.has(q.id)||!satEligible(q,b))errors.push('Invalid question '+q.id);
      seen.add(q.id);
      if(i&&b.levels.indexOf(q.difficulty)<b.levels.indexOf(qs[i-1].difficulty))errors.push('Difficulty order');
    });
  }
  if(sections.length===b.modules)b.ranges.forEach(([lo,hi],i)=>{
    if(totals[i]<lo||totals[i]>hi)errors.push('Out of range: '+b.domains[i]);
  });
  return errors;
}
function buildSatTest(blueprint,bank,options={}){
  const b=blueprint,experimental=options.experimental!==false,modules=options.module?[Number(options.module)]:[1,2];
  const trial=experimental?b.experimental:0;
  const src=[...new Map(bank.filter(q=>satEligible(q,b)).map(q=>[q.id,q])).values()];
  const shortages=[];
  // Reserve both modules together. The interval bounds guarantee a feasible
  // split of the student-produced responses even for sparse domain pools.
  const groups=b.domains.map((topic,i)=>{
    const rows=src.filter(q=>q.topic===topic),n=b.quota[i]*modules.length;
    if(rows.length<n)shortages.push(topic+': thiếu '+(n-rows.length));
    const short=rows.filter(q=>q.type==='short').length;
    return {topic,n,min:Math.max(0,n-rows.length+short),max:Math.min(short,n)};
  });
  const need=modules.reduce((n,m)=>n+b.short[m-1],0),total=(b.scored+trial)*modules.length;
  for(const [type,n] of [['short',need],['mc',total-need]]){
    const lack=n-src.filter(q=>q.type===type).length;
    if(lack>0)shortages.push(type+': thiếu '+lack);
  }
  const min=groups.reduce((n,g)=>n+g.min,0),max=groups.reduce((n,g)=>n+g.max,0);
  if(min>need)shortages.push('MC: thiếu '+(min-need)+' · '+groups.filter(g=>g.min).map(g=>g.topic).join(', '));
  if(max+trial*modules.length<need)shortages.push('SPR: thiếu '+(need-max-trial*modules.length)+' · '+groups.filter(g=>g.max<g.n).map(g=>g.topic).join(', '));
  if(shortages.length)throw Error(shortages.join('; '));
  const used=new Set(),sections=modules.map(module=>({id:'math-'+module,module,limit_sec:b.limit_sec,questions:[]}));
  const level=q=>b.levels.indexOf(q.difficulty);
  function choose(section,type,topic,isTrial){
    const target=section.module===2&&options.hard?b.levels.length-1:section.questions.length%b.levels.length;
    const pool=src.filter(q=>!used.has(q.id)&&q.type===type&&(!topic||topic===q.topic));
    const preferred=pool.filter(q=>level(q)===target);
    const candidates=preferred.length?preferred:pool;
    const q=candidates[Math.floor((options.random||Math.random)()*candidates.length)];
    used.add(q.id);
    section.questions.push({...q,experimental:isTrial});
  }
  // Partition feasible short counts per domain, then per section. Two
  // identical domain quotas allow floor/ceil halves, alternating the odd units.
  let remaining=Math.max(min,Math.min(max,need-(trial?modules.length:0)))-min,odd=0;
  for(const [i,g] of groups.entries()){
    const extra=Math.min(remaining,g.max-g.min),count=g.min+extra;
    remaining-=extra;
    const first=modules.length===1?count:Math.floor(count/2)+(count%2?odd++%2:0);
    sections.forEach((s,j)=>{
      const short=j?count-first:first;
      for(let k=0;k<b.quota[i];k++)choose(s,k<short?'short':'mc',g.topic,false);
    });
  }
  for(const s of sections){
    const n=b.short[s.module-1]-s.questions.filter(q=>q.type==='short').length;
    for(let i=0;i<trial;i++)choose(s,i<n?'short':'mc',null,true);
    s.questions.sort((a,c)=>level(a)-level(c));
  }
  const test={blueprint:b,experimental,sections};
  const errors=validateSatTest(test);
  if(errors.length)throw Error(errors.join('; '));
  return test;
}
function satHardVariant(test,pool){
  const b=test.blueprint,used=new Set(test.sections.flatMap(s=>s.questions.map(q=>q.id)));
  const second=test.sections[1];
  const questions=second.questions.map(q=>{
    if(q.difficulty==='Hard')return q;
    const candidate=pool.find(x=>!used.has(x.id)&&x.topic===q.topic&&x.type===q.type&&x.difficulty==='Hard'&&satEligible(x,b));
    if(!candidate)return q;
    used.add(candidate.id);
    return {...candidate,experimental:q.experimental};
  }).sort((a,c)=>b.levels.indexOf(a.difficulty)-b.levels.indexOf(c.difficulty));
  const errors=validateSatTest({...test,sections:[test.sections[0],{...second,questions}]});
  if(errors.length)throw Error(errors.join('; '));
  return questions;
}

// Inferred from Đà Nẵng 1001 (24/03/2026). Slots follow the printed order.
const cityTopics={
 opt:[12,/Ứng dụng đạo hàm/i,'Ứng dụng đạo hàm'],
 trig:[11,/lượng giác/i,'Lượng giác'],
 integral:[12,/tích phân/i,'Tích phân'],
 derivative:[11,/đạo hàm/i,'Đạo hàm'],
 space:[11,/vuông góc/i,'Quan hệ vuông góc và thể tích'],
 series:[11,/cấp số/i,'Dãy số'],
 exp:[11,/hàm số mũ/i,'Mũ và lôgarit'],
 vector:[12,/vectơ/i,'Vectơ trong không gian'],
 xyz:[12,/phương pháp (tọa|toạ) độ/i,'Tọa độ trong không gian'],
 stats:[12,/phân tán/i,'Thống kê ghép nhóm'],
 probability:[11,/xác suất/i,'Quy tắc xác suất']
};
const cityMatrix={
 mc:'opt trig integral derivative space series exp vector exp integral xyz space',
 tf:'opt xyz stats integral',
 short:'probability space opt xyz xyz integral'
};
function hsgPlan(pool,format,chosen,grade,leaves){
 const index=new Map(leaves.map(l=>[l.id,l]));
 const groups=new Map(),missing=[];
 for(const q of pool){
  if(q.track!=='hsg'||(q.status??'published')!=='published'||!q.id)continue;
  const leaf=index.get(q.catalog_id);
  if(!leaf)continue;
  let key=q.type;
  if(format===290){
   const topic=Object.keys(cityTopics).find(k=>{
    const [g,pattern]=cityTopics[k];
    return g===Number(leaf.grade)&&pattern.test(leaf.topic.normalize('NFC'));
   });
   if(!topic)continue;
   key+=':'+topic;
  }else if(Number(leaf.grade)!==grade||!chosen.includes(leaf.id))continue;
  if(!groups.has(key))groups.set(key,new Map());
  groups.get(key).set(q.id,q);
 }
 const slots=format===290?Object.entries(cityMatrix).flatMap(([type,topics])=>topics.split(' ').map(t=>type+':'+t)):
   Object.entries(vnFormats[format]).flatMap(([type,n])=>Array(n).fill(type));
 const counts=new Map();
 for(const key of slots)counts.set(key,(counts.get(key)||0)+1);
 for(const [key,count] of counts){
  const [type,topic]=key.split(':'),n=count-(groups.get(key)?.size||0);
  if(n>0)missing.push(n+' câu '+({mc:'nhiều lựa chọn',tf:'đúng/sai',short:'trả lời ngắn',essay:'tự luận'})[type]+(topic?' · '+cityTopics[topic][2]:''));
 }
 return {missing,draw(){
  if(missing.length)return [];
  const queues=new Map([...counts].map(([key,count])=>[key,pick([...groups.get(key).values()],count)]));
  return slots.map(key=>queues.get(key).pop());
 }};
}
