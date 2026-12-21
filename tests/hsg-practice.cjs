const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({pick:(items,n)=>items.slice(0,n)});
vm.runInContext(fs.readFileSync('public/exam-formats.js','utf8'),ctx);
const leaves=require('../public/templates/hsg.json').map(x=>({...x,topic:x.path.split(' / ')[1]}));
const pool=leaves.flatMap(l=>['mc','tf','short','essay'].flatMap(type=>Array.from({length:12},(_,i)=>({type,track:'hsg',catalog_id:l.id,id:l.id+type+i}))));
for(const [format,counts] of [[290,[12,4,6,0]],[90,[12,4,6,0]],[94,[12,2,4,4]]]){
 const plan=ctx.hsgPlan(pool,format,[leaves[0].id],10,leaves);
 assert.equal(plan.missing.length,0,plan.missing.join(', '));
 const test=plan.draw();
 assert.deepEqual(['mc','tf','short','essay'].map(type=>test.filter(q=>q.type===type).length),counts);
 assert.equal(new Set(test.map(q=>q.id)).size,22);
 assert.ok(ctx.hsgPlan(test.slice(1),format,[leaves[0].id],10,leaves).missing.length);
}
