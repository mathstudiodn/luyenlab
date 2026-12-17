const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync('public/exam-formats.js','utf8')+';this.b=satBlueprint;',ctx);
const {b,buildSatTest,validateSatTest,satHardVariant}=ctx;
const pool=b.domains.flatMap(topic=>Array.from({length:24},(_,i)=>({
  id:topic+i,track:'sat',topic,type:i%4?'mc':'short',difficulty:b.levels[i%3]
})));
for(let i=0;i<1000;i++){
  const test=buildSatTest(b,pool,{experimental:i%2===0});
  assert.equal(validateSatTest(test).length,0);
  assert.equal(test.sections[0].questions.length,i%2===0?22:20);
  assert.equal(test.sections[0].questions.filter(q=>q.experimental).length,i%2===0?2:0);
  assert.equal(test.sections[1].questions.filter(q=>q.type==='short').length,6);
  if(!i)assert.equal(satHardVariant(test,pool).length,22);
}
for(const module of [1,2]){
  const test=buildSatTest(b,pool,{module});
  assert.equal(test.sections.length,1);
  assert.equal(test.sections[0].module,module);
  test.sections[0].questions.pop();
  assert.ok(validateSatTest(test).length);
}
assert.throws(()=>buildSatTest(b,pool.slice(24)),/Algebra: thiếu 14/);
assert.throws(()=>buildSatTest(b,pool.filter(q=>q.type==='mc')),/short: thiếu 11/);
console.log('PASS 1,000 SAT tests, single modules, routing and shortages');
