const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('public/app.js','utf8');
const ctx=vm.createContext({track:'vn',tfCredit:(n,r)=>(r==='equal'?[0,.25,.5,.75,1]:[0,.1,.25,.5,1])[n]});
for(const file of ['public/routes.js','public/question-bank.js','public/short-keys.js'])vm.runInContext(fs.readFileSync(file,'utf8'),ctx);
vm.runInContext(source.slice(source.indexOf('function answered('),source.indexOf('function choiceControls(')),ctx);
const run=s=>vm.runInContext(s,ctx);
for(const value of ['0','-2,5','12,3','1.5','-123'])assert.ok(run('vnResponse('+JSON.stringify(value)+')'));
for(const value of ['-', '1,','1-2','1 2','1,,2','12345','1/2',' 2','2 '])assert.equal(run('vnResponse('+JSON.stringify(value)+')'),null);
for(const value of ['','-','1,','-2,','-2,5'])assert.ok(run('vnPrefix('+JSON.stringify(value)+')'));
assert.equal(run("vnPrefix('1-')"),false);
assert.equal(run("answerComplete({type:'short',track:'vn'},'1,')"),false);
assert.equal(run("answerPresence({type:'short'},'1,')"),true);
assert.equal(run("points({type:'short',track:'vn',answer:'1,5'},'1.5')"),1);
assert.equal(run("points({type:'short',track:'vn',answer:'1'},'1,')"),0);
assert.equal(run("points({type:'short',track:'sat',answer:'2/3'},'.6667')"),1);
assert.equal(run("points({type:'short',track:'sat',answer:'2/3'},' .6667')"),0);
const leaves=[{id:'l1',track:'vn',grade:12,topic:'Ứng dụng đạo hàm'},{id:'l2',track:'vn',grade:12,topic:'Nguyên hàm và tích phân'},{id:'s1',track:'sat',grade:null,topic:'Algebra'}];
ctx.leaves=leaves;ctx.qs=[{id:'1',track:'vn',grade:12,topic:leaves[0].topic,catalog_id:'l1',q:'Tính \\int x dx',type:'short'},{id:'2',track:'vn',grade:11,topic:leaves[0].topic,catalog_id:'l1',type:'mc'},{id:'3',track:'sat',grade:null,topic:'Algebra',catalog_id:'s1',type:'mc'},{id:'4',track:'sat',grade:12,topic:'Algebra',catalog_id:'s1',type:'mc'},{id:'5',track:'vn',grade:12,topic:leaves[1].topic,catalog_id:'missing',type:'mc'}];
assert.equal(run("scopeEligibleBank(qs,leaves).map(q=>q.id).join(',')"),'1,3');
assert.ok(run('scopeContentHint(qs[0])'));assert.equal(run('scopeMetadataIssue(qs[0],leaves)'),'');
const headers=fs.readFileSync('dist/_headers','utf8');assert.ok(headers.includes("frame-src 'self'"));assert.ok(!headers.split('/assets/*')[0].includes(" 'unsafe-eval'"));assert.ok(headers.includes("sandbox allow-scripts; script-src"));assert.match(headers,/\/calculator\/\n  ! Content-Security-Policy/);
assert.equal(JSON.parse(fs.readFileSync('dist/version.json','utf8')).version,'8.3.1');
console.log('PASS V8.3: answer validity, client scoring, scope quarantine, content warning, calculator CSP, build marker');

// Smoke-test the hashed calculator bootstrap and runtime callbacks with a DOM stub.
const crypto=require('node:crypto');
const calc=fs.readFileSync('public/calculator/calculator.js','utf8');
const calcHash=crypto.createHash('sha256').update(calc).digest('base64');
assert.ok(headers.includes("'sha256-"+calcHash+"'"));
assert.ok(fs.readFileSync('dist/calculator/index.html','utf8').includes('<script>'+calc+'</script>'));
function calcTest(failure){
 const messages=[],status={hidden:false,textContent:''},host={},scripts=[];
 let resized=0;
 const c=vm.createContext({document:{querySelector:s=>s==='#status'?status:host,createElement:()=>({}),head:{append:s=>scripts.push(s)}},parent:{postMessage:m=>messages.push(m.state)},window:{Desmos:{GraphingCalculator:()=>({resize:()=>resized++})}},ResizeObserver:class{constructor(fn){this.fn=fn}observe(){this.fn()}},setTimeout:()=>1,clearTimeout(){}});
 vm.runInContext(calc,c);
 assert.equal(scripts.length,1);failure?scripts[0].onerror():scripts[0].onload();
 assert.equal(messages.join(','),failure?'error':'ready');
 assert.equal(status.hidden,!failure);assert.equal(resized,failure?0:1);
}
calcTest(false);calcTest(true);
console.log('PASS V8.3 calculator bootstrap hash, mock ready/resize and failure signaling');
