const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=name=>fs.readFileSync('public/'+name+'.js','utf8');
const app=read('app');
const leaves=['vn','hsg'].flatMap(track=>[1,2,3].map(n=>({track,grade:12,id:track+n,topic:'Chương '+n})));
const ctx=vm.createContext({catalogLeaves:()=>leaves,db:true,pick:rows=>rows.slice(0,1),bankTypes:{mc:'MC'}});
vm.runInContext(read('exam-formats')+'\n'+app.slice(app.indexOf('function buildVnTest('),app.indexOf('async function start()'))+'\n'+read('exam-assignment')+'\nthis.formats=vnFormats;',ctx);
for(const route of ['vn','hsg']){
 for(const key of route==='vn'?[45,90,94]:[90,94]){
  const items=leaves.flatMap(l=>Object.entries(ctx.formats[key]).flatMap(([type,n])=>Array.from({length:n},(_,i)=>({
   ...l,id:l.id+type+i,catalog_id:l.id,type,status:'published'
  }))));
  const input={kind:route+'_timed',grade:12,lessons:[route+1,route+3],formatKey:key,hsgFormat:key};
  const plan=ctx.timedPlan(items,input),part=plan.sections[0];
  assert.equal(part.limit_sec,key===45?2700:5400);
  assert.equal(plan.format_key,(route==='hsg'?'hsg-':'')+key);
  const qs=part.questions;
  assert.equal(new Set(qs.map(q=>q.id)).size,qs.length);
  assert.deepEqual(new Set(qs.map(q=>q.catalog_id)),new Set(input.lessons));
  for(const [type,n] of Object.entries(ctx.formats[key]))assert.equal(qs.filter(q=>q.type===type).length,n);
  assert.throws(()=>ctx.timedPlan(items,{...input,lessons:[]}),/Chọn ít nhất/);
  assert.throws(()=>ctx.timedPlan(items.filter(q=>q.type!=='mc'||!input.lessons.includes(q.catalog_id)),input),/12 MC/);
 }
}
console.log('PASS scoped 3 THPT and 2 HSG formats, shortages, time and unique IDs');
