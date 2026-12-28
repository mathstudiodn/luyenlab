const {chromium}=require('playwright');
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve('dist');
const rules=[];for(const line of fs.readFileSync(path.join(root,'_headers'),'utf8').split('\n')){if(!line.trim())continue;if(!line.startsWith(' ')){rules.push({pattern:line,headers:[]});continue;}rules.at(-1).headers.push(line.trim());}
const types={'.js':'application/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.woff2':'font/woff2','.webp':'image/webp','.png':'image/png','.json':'application/json'};
const server=http.createServer((req,res)=>{const pathname=new URL(req.url,'http://localhost').pathname;let filename=path.join(root,pathname);if(!filename.startsWith(root))return res.writeHead(403).end();if(fs.existsSync(filename)&&fs.statSync(filename).isDirectory())filename=path.join(filename,'index.html');if(!fs.existsSync(filename))filename=path.join(root,'index.html');for(const rule of rules){if(rule.pattern.endsWith('*')?pathname.startsWith(rule.pattern.slice(0,-1)):pathname===rule.pattern){for(const h of rule.headers){if(h.startsWith('! '))res.removeHeader(h.slice(2));else{const i=h.indexOf(': ');res.setHeader(h.slice(0,i),h.slice(i+2));}}}}res.setHeader('Content-Type',types[path.extname(filename)]||'application/octet-stream');res.end(fs.readFileSync(filename));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});const url='http://127.0.0.1:'+server.address().port;
await require("./motion-browser.js")(browser,url);
await require("./review-browser.js")(browser,url);
await require("./control-browser.js")(browser,url);
await require('./holiday-browser.js')(browser,url);
await require("./ui-guide.js")(browser,url);
const offlineContext=await browser.newContext({colorScheme:'dark',viewport:{width:390,height:844},hasTouch:true});
const offline=await offlineContext.newPage();
offline.setDefaultTimeout(8000);
await offline.route(/^https:/,r=>r.abort());
await offline.goto(url);
await offline.waitForFunction(()=>navigator.serviceWorker.controller);
await offline.waitForFunction(()=>document.querySelector('link[rel=prefetch]'));
assert.equal(await offline.locator('#math-engine').count(),0);
assert.equal(await offline.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('sat-reference'))),false);
assert.equal(await offline.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),'dark');
const cached=await offline.evaluate(async()=>{
 const cache=await caches.open((await caches.keys()).find(key=>key.startsWith('tmath-shell-')));
 return (await cache.keys()).map(r=>new URL(r.url).pathname);
});
assert.ok(cached.includes('/')&&!cached.some(p=>p.includes('admin')||p.startsWith('/api/')));
await offlineContext.setOffline(true);
await offline.reload();
await offline.locator('.routes').waitFor();
await offline.locator('#offline-message').waitFor();
assert.equal(await offline.locator('.routes button').count(),4);
await offlineContext.close();
console.log('PASS offline shell, dark mode, idle math hint, lazy SAT sheet');
const journalContext=await browser.newContext({serviceWorkers:'block'});
const journalPage=await journalContext.newPage();
let journalPayloadSent=null;
await journalPage.route(/^https:/,route=>{
  if(route.request().url().endsWith('/studio_record_answers')&&route.request().method()==='POST')journalPayloadSent=route.request().postDataJSON();
  return route.fulfill({status:200,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','content-type':'application/json'},body:'true'});
});
await journalPage.goto(url);
await journalContext.setOffline(true);
const journalTest=await journalPage.evaluate(()=>{
  studentSession={id:crypto.randomUUID(),token:'test'};
  const q={id:crypto.randomUUID(),type:'mc'};
  const r={studentId:studentSession.id,attemptId:crypto.randomUUID(),questions:[q],answers:{},index:0,mode:'quick'};
  journalTrack(r);
  journalTick(performance.now()+310000);
  r.answers[0]='A';journalTrack(r);
  r.answers[0]='B';journalTrack(r);
  journalSubmitted(r);
  return Object.keys(localStorage).filter(k=>k.startsWith('tmath-journal-')).length;
});
assert.equal(journalTest,1);
await journalContext.setOffline(false);
await journalPage.evaluate(async()=>{await journalFlush();});
assert.equal(journalPayloadSent.p_answers[0].changes,1);
assert.equal(journalPayloadSent.p_answers[0].idle_capped,true);
assert.equal(journalPayloadSent.p_answers[0].sections[0].limit_sec,null);
await journalContext.close();
console.log('PASS offline journal, idle cap and measurement retry');
const q=(i,long=false)=>({id:'00000000-0000-4000-8000-00000000000'+i,version:1,type:i===1?'tf':i===2?'short':'mc',track:'vn',grade:12,topic:'Ứng dụng đạo hàm',q:long?('Một câu hỏi rất dài để kiểm tra cuộn. '.repeat(180)):'Tính \\(2+2\\).',answer:i===1?[true,false,true,false]:'4',choices:i===1?[]:['2','3','4','5'],statements:i===1?['Mệnh đề 1','Mệnh đề 2','Mệnh đề 3','Mệnh đề 4']:[],why:'Lời giải'});
for(const [width,height] of [[360,640],[390,844],[844,390],[768,1024],[1366,768],[1920,1080],[2560,1440]]){
 const context=await browser.newContext({viewport:{width,height}});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('https://*.supabase.co/**',async route=>{const u=route.request().url();const body=u.includes('/rpc/studio_exam_session')?JSON.stringify('00000000-0000-4000-8000-000000000099'):JSON.stringify([]);await route.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json','access-control-allow-headers':'*'},body});});
 await page.addInitScript(({r,id})=>{sessionStorage.setItem('studio-student-session',JSON.stringify({id,name:'Học sinh thử nghiệm',token:'test'}));localStorage.setItem('studio-run',JSON.stringify(r));},{id:'00000000-0000-4000-8000-000000000099',r:{attemptId:'00000000-0000-4000-8000-000000000088',studentId:'00000000-0000-4000-8000-000000000099',track:'vn',duration:90,vnFormat:90,index:0,module:1,end:Date.now()+3600000,questions:[q(0),q(1,true),q(2)],answers:{},flags:{},eliminated:{},notes:{},highlights:{}}});
 await page.goto(url);
 await page.locator(".practice-picker").waitFor({timeout:5000});
 assert.equal(await page.locator('#practice-route option').count(),4);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.equal(await page.locator('#math-engine').count(),0);
 await page.getByRole('button',{name:'Tiếp tục bài đang làm'}).click();await page.locator('.exam-scroll').waitFor({timeout:10000});await page.locator('.exam-bottom').waitFor();await page.locator('.exam-scroll mjx-container').first().waitFor({timeout:8000});
 assert.equal(await page.locator('.question-position').getAttribute('value'),'1');
 if(width===1366){
   await page.keyboard.press('Alt+PageDown');
   await page.waitForFunction(()=>run.index===1);
   await page.keyboard.press('Alt+PageUp');
   await page.waitForFunction(()=>run.index===0);
 }
 if(width===844||width===1366)assert.ok((await page.locator('.exam-scroll').boundingBox()).height>height/2);
 if(width===844||width===1366)console.log('Exam height',width,height,(await page.locator('.exam-scroll').boundingBox()).height);
 const before=await page.locator('.exam-bottom').boundingBox();
 const navActions=()=>page.locator('.exam-actions button').allTextContents();
 assert.deepEqual(await navActions(),['Câu tiếp']);
 assert.equal(await page.locator('.toolbar [data-go="clock"] + [data-go="home"]').count(),1);
 const center=async()=>{const nav=await page.locator('.exam-navigator summary').boundingBox(),footer=await page.locator('.exam-bottom').boundingBox();if(width>height)assert.ok(Math.abs(nav.x+nav.width/2-(footer.x+footer.width/2))<1.1,JSON.stringify({width,height,nav,footer}));if(width<600&&width<height)assert.ok(nav.width>footer.width-25)};
 await center();
 await page.getByRole('button',{name:'Câu tiếp',exact:true}).click();await page.locator('.truth-table').waitFor();assert.deepEqual(await navActions(),['Câu trước','Câu tiếp']);await center();assert.match(await page.locator('.truth-table').innerText(),/a\)/);await page.locator('.exam-scroll').evaluate(e=>e.scrollTop=e.scrollHeight);const after=await page.locator('.exam-bottom').boundingBox();assert.ok(Math.abs(before.y-after.y)<=2,JSON.stringify({width,height,before,after}));assert.ok(after.y+after.height<=height+1);assert.ok(await page.locator('.exam-scroll').evaluate(e=>e.clientHeight>0&&e.scrollHeight>e.clientHeight));await page.locator('.exam-navigator summary').click();
 const numbers=page.locator('.exam-navigator .number'),boxes=await Promise.all([numbers.nth(0).boundingBox(),numbers.nth(1).boundingBox(),numbers.nth(2).boundingBox()]);
 assert.ok(Math.abs(boxes[0].y-boxes[1].y)<2&&boxes[1].x>boxes[0].x,'Map must be arranged horizontally');
 await numbers.first().click();assert.equal(await page.locator('.exam-navigator').evaluate(e=>e.open),false);assert.equal(await page.locator('.exam-navigator summary').innerText().then(x=>x.includes('1 / 3')),true);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);if(width===390){await context.setOffline(true);await page.locator('[data-go="jump:1"]').count();await page.getByRole('button',{name:'Câu tiếp',exact:true}).click();await page.locator('.truth-table').waitFor();await page.locator('.truth-table [data-truth]').first().check();assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('studio-run')).answers[1][0]),true);await context.setOffline(false);console.log('PASS browser offline answer persistence');}// Jump to the final question and check the four-box answer lock.
 await page.locator('.exam-navigator summary').click();await page.locator('.exam-navigator .number').last().click();
 assert.deepEqual(await navActions(),['Câu trước','Nộp bài']);await center();
 const cells=page.locator('[data-short-cell]');assert.equal(await cells.nth(0).isEnabled(),true);assert.equal(await cells.nth(1).isDisabled(),true);assert.equal(await cells.nth(3).isDisabled(),true);
 await cells.nth(0).press('1');assert.equal(await cells.nth(1).isEnabled(),true);assert.equal(await cells.nth(2).isDisabled(),true);
 await cells.nth(1).press('2');await cells.nth(2).press('3');
 assert.equal(await cells.nth(3).isEnabled(),true);
 await cells.nth(1).fill('');assert.deepEqual(await cells.evaluateAll(es=>es.map(e=>e.value)),['1','3','','']);
 assert.equal(await cells.nth(3).isDisabled(),true);assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('studio-run')).answers[2]),'13');
 // paste multi-character decimal into enabled first cell; no interior gaps
 await cells.nth(0).evaluate(el=>{const data=new DataTransfer();data.setData('text/plain','-2,5');el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));});
 assert.deepEqual(await cells.evaluateAll(es=>es.map(e=>e.value)),['-','2',',','5']);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('studio-run')).answers[2]),'-2,5');
 await cells.nth(3).fill('');await cells.nth(3).press('Backspace');assert.deepEqual(await cells.evaluateAll(es=>es.map(e=>e.value)),['-','2','','']);
 assert.equal(await cells.nth(3).isDisabled(),true);
 assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource').some(x=>/\/assets\/admin\./.test(x.name))),false);console.log('PASS browser',width,height,'fixed bar, centered landscape, horizontal map, conditional controls, sequential short input, TF, student-only bundle');await context.close();
}
// Phone-only safety: simulate touch devices, changing viewport height and
// an offset reported by VisualViewport. Desktop/tablet retain the V8.3 shell.
for(const [width,height,mobile,expected] of [[390,844,true,true],[430,932,true,true],[844,390,true,true],[768,1024,true,false],[1366,768,false,false]]){
 const context=await browser.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:mobile?3:1});
 const page=await context.newPage();
 await page.route('https://*.supabase.co/**',route=>route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:route.request().url().includes('/rpc/studio_exam_session')?JSON.stringify('00000000-0000-4000-8000-000000000072'):'[]'}));
 await page.addInitScript(r=>{if(window!==window.top)return;sessionStorage.setItem('studio-student-session',JSON.stringify({id:r.studentId,name:'Mobile test',token:'test'}));localStorage.setItem('studio-run',JSON.stringify(r));},{attemptId:'00000000-0000-4000-8000-000000000071',studentId:'00000000-0000-4000-8000-000000000072',track:'vn',duration:90,vnFormat:90,index:0,module:1,end:Date.now()+3600000,questions:[q(0),q(1,true),q(2)],answers:{},flags:{},eliminated:{},notes:{},highlights:{}});
 await page.goto(url);await page.getByRole('button',{name:'Tiếp tục bài đang làm'}).click();await page.locator('.exam-bottom').waitFor();
 await page.waitForFunction(expected=>document.documentElement.classList.contains('tmath-mobile-exam')===expected,expected);
 if(expected){
  const bounds=()=>page.evaluate(()=>{const v=window.visualViewport, header=document.querySelector('body>header').getBoundingClientRect(), toolbar=document.querySelector('.toolbar').getBoundingClientRect(), bottom=document.querySelector('.exam-bottom').getBoundingClientRect();return {header:header.top,tools:toolbar.top,bottom:bottom.bottom,visibleTop:v.offsetTop,visibleBottom:v.offsetTop+v.height,minHeight:getComputedStyle(document.body).minHeight,rootOverflow:getComputedStyle(document.documentElement).overflow};});
  let b=await bounds();assert.equal(b.minHeight,'0px');assert.equal(b.rootOverflow,'hidden');assert.ok(b.header>=b.visibleTop-2&&b.tools>=b.visibleTop-2&&b.bottom<=b.visibleBottom+2,JSON.stringify(b));
  await page.setViewportSize({width,height:height-65});await page.waitForFunction(()=>Math.abs(parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue('--tmath-exam-visible-height'))-window.visualViewport.height)<3);
  b=await bounds();assert.ok(b.header>=b.visibleTop-2&&b.bottom<=b.visibleBottom+2,JSON.stringify(b));
  await page.getByRole('button',{name:'Tạm dừng',exact:true}).click();await page.waitForFunction(()=>!document.documentElement.classList.contains('tmath-mobile-exam'));
 }
 console.log('PASS phone viewport '+width+'x'+height+' '+(expected?'phone correction':'large layout unchanged'));await context.close();
}
// SAT phone: both separate Calculator/Reference-sheet row and exam toolbar
// must be inside the visible viewport before and after it is reduced.
{
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});
 const page=await context.newPage();
 await page.route('https://*.supabase.co/**',route=>route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:route.request().url().includes('/rpc/studio_exam_session')?JSON.stringify('00000000-0000-4000-8000-000000000082'):'[]'}));
 const questions=Array.from({length:22},(_,i)=>({...q(i%3),type:'short',track:'sat',id:null,answer:'2'}));
 await page.addInitScript(r=>{if(window!==window.top)return;sessionStorage.setItem('studio-student-session',JSON.stringify({id:r.studentId,name:'Mobile SAT test',token:'test'}));localStorage.setItem('studio-run',JSON.stringify(r));},{attemptId:'00000000-0000-4000-8000-000000000081',studentId:'00000000-0000-4000-8000-000000000082',track:'sat',index:0,module:1,end:Date.now()+3600000,questions,second:[questions,questions],answers:{},flags:{},eliminated:{},notes:{},highlights:{}});
 await page.goto(url);await page.getByRole('button',{name:'Tiếp tục bài đang làm'}).click();await page.waitForFunction(()=>document.documentElement.classList.contains('tmath-mobile-exam'));
 for(const height of [844,700,530]){
  await page.setViewportSize({width:390,height});
  await page.waitForFunction(()=>Math.abs(parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue('--tmath-exam-visible-height'))-window.visualViewport.height)<3);
  for(const selector of ['body>header','#sat-tools','.toolbar','.exam-bottom']){
   assert.equal(await page.locator(selector).evaluate(e=>{const r=e.getBoundingClientRect(),v=window.visualViewport;return r.top>=v.offsetTop-2&&r.bottom<=v.offsetTop+v.height+2;}),true,selector+' height '+height);
  }
 }
 console.log('PASS SAT phone toolbars within visible viewport');await context.close();
}
// SAT uses module-relative boundaries; mock the Desmos API to test the exact integration.
const satContext=await browser.newContext({viewport:{width:1366,height:768}});
const satPage=await satContext.newPage();const satErrors=[];satPage.on('pageerror',e=>satErrors.push(e.message));
await satPage.route('https://*.supabase.co/**',route=>route.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json','access-control-allow-headers':'*'},body:route.request().url().includes('/rpc/studio_exam_session')?JSON.stringify('00000000-0000-4000-8000-000000000099'):'[]'}));
let desmosRequests=0;
await satPage.route('https://www.desmos.com/api/v1.12/calculator.js?apiKey=*',route=>{desmosRequests++;return route.fulfill({status:200,contentType:'application/javascript',body:'window.Desmos={GraphingCalculator:function(el){el.dataset.mockCalculator=new Function("return 1")()?"ready":"failed";try{parent.document;el.dataset.isolation="failed"}catch{el.dataset.isolation="isolated"};return {resize(){},destroy(){delete el.dataset.mockCalculator}}}}'});});
const satQuestions=Array.from({length:22},(_,i)=>({...q(i%3),type:'short',track:'sat',id:null,answer:'2'}));
await satPage.addInitScript(r=>{if(window!==window.top)return;sessionStorage.setItem('studio-student-session',JSON.stringify({id:r.studentId,name:'Student SAT test',token:'test'}));localStorage.setItem('studio-run',JSON.stringify(r));},{attemptId:'00000000-0000-4000-8000-000000000089',studentId:'00000000-0000-4000-8000-000000000099',track:'sat',index:0,module:1,end:Date.now()+3600000,questions:satQuestions,second:[satQuestions,satQuestions],answers:{},flags:{},eliminated:{},notes:{},highlights:{}});
await satPage.goto(url);await satPage.getByRole('button',{name:'Tiếp tục bài đang làm'}).click();
await satPage.locator('.exam-bottom').waitFor();assert.deepEqual(await satPage.locator('.exam-actions button').allTextContents(),['Câu tiếp']);
await satPage.locator('[data-sheet]').click();
await satPage.waitForFunction(()=>document.querySelector('#sat-sheet img').naturalWidth>0);
assert.equal(await satPage.locator("#sat-sheet figure").count(),11);await satPage.locator("#sat-sheet figcaption mjx-container").first().waitFor();
await satPage.keyboard.press('Escape');
assert.equal(desmosRequests,0);await satPage.getByRole('button',{name:'Máy tính',exact:true}).click();await satPage.frameLocator('#sat-calculator iframe').locator('[data-mock-calculator="ready"][data-isolation="isolated"]').waitFor();assert.equal(desmosRequests,1);assert.equal(await satPage.evaluate(()=>typeof window.Desmos),"undefined");assert.equal(await satPage.locator('#sat-calculator iframe').getAttribute("sandbox"),"allow-scripts"); const meta=await satPage.request.get(url+"/version.json");assert.equal((await meta.json()).version,"8.3.1");const host=await satPage.request.get(url);assert.ok(!host.headers()["content-security-policy"].includes(" 'unsafe-eval'")); const frame=await satPage.request.get(url+"/calculator/");assert.ok(frame.headers()["content-security-policy"].includes(" 'unsafe-eval'"));
await satPage.getByRole('button',{name:'Đóng máy tính',exact:true}).click();
await satPage.locator('#short').fill('1/2');assert.equal(await satPage.locator('#short').inputValue(),'1/2');
await satPage.locator('.exam-navigator summary').click();assert.equal(await satPage.locator('.exam-navigator .number').count(),22);
await satPage.locator('.exam-navigator .number').last().click();assert.deepEqual(await satPage.locator('.exam-actions button').allTextContents(),['Câu trước','Nộp bài']);
satPage.once('dialog',d=>d.accept());await satPage.getByRole('button',{name:'Nộp bài',exact:true}).click();await satPage.waitForFunction(()=>document.querySelector('.toolbar strong')?.textContent==='Phần 2');
assert.deepEqual(await satPage.locator('.exam-actions button').allTextContents(),['Câu tiếp']);assert.match(await satPage.locator('.exam-navigator summary').innerText(),/Câu 1 \/ 22/);
assert.deepEqual(satErrors,[]);await satContext.close();console.log('PASS SAT navigation across modules and Desmos lazy load (mock API)');
// Admin login never needs the admin bundle; an authenticated workspace loads it.
const adminContext=await browser.newContext({viewport:{width:1440,height:900}});const adminPage=await adminContext.newPage();const adminErrors=[];adminPage.on('pageerror',e=>adminErrors.push(e.message));
await adminPage.route('https://*.supabase.co/**',route=>route.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json','access-control-allow-headers':'*'},body:'[]'}));
await adminPage.goto(url+'/admin');await adminPage.locator('#login').waitFor();assert.equal(await adminPage.evaluate(()=>performance.getEntriesByType('resource').some(x=>/\/assets\/admin\./.test(x.name))),false);
await adminPage.evaluate(async()=>{isAdmin=true;await v81LoadAdmin();admin();});await adminPage.locator('.ws-shell').waitFor();assert.equal(await adminPage.evaluate(()=>performance.getEntriesByType('resource').some(x=>/\/assets\/admin\./.test(x.name))),true);assert.deepEqual(adminErrors,[]);console.log('PASS browser admin login and lazy workspace');await adminPage.setViewportSize({width:360,height:780});
await adminPage.waitForFunction(()=>window.MathJax?.typesetPromise);
const printed=await adminPage.evaluate(async()=>{
  wsDraft=[{q:'Solve \\(x+1=3\\)',type:'mc',choices:['1','2'],answer:'SECRET ANSWER',why:'SECRET KEY'}];
  const b=document.createElement('button');
  document.body.append(b);
  let result;
  window.print=()=>{result=document.querySelector('#print-paper').textContent;};
  await printPracticePaper(b);
  b.remove();
  return result;
});
assert.ok(printed.includes('Solve')&&!printed.includes('SECRET'));
const groups=await adminPage.evaluate(()=>{
  const q={track:'vn',topic:'A',type:'tf'};
  const record={track:'vn',questions:[q,q,{...q,type:'essay'}],answers:[[true]],verification:'server_snapshot',scores:[.5,0,0]};
  return [skillGroups([record],true),skillGroups([record])].map(([g])=>[g.earned,g.total,g.correct]);
});
assert.deepEqual(groups,[[.5,2,0],[.5,1,0]]);
const images=await adminPage.evaluate(async()=>{
  const canvas=document.createElement('canvas');
  canvas.width=3200;canvas.height=1800;
  const options=pictureOptions(new File([], 'scan.png'));
  const input=document.querySelector('dialog[open] input[name=png]');
  input.checked=true;
  input.form.querySelector('button[value=insert]').click();
  if(!(await options)?.lossless)throw Error('PNG selection failed');
  const photo=await prepareImage(await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg')));
  const svg=extra=>new File(['<svg xmlns="http://www.w3.org/2000/svg" width="100" height="50">'+extra+'</svg>'],'a.svg',{type:'image/svg+xml'});
  const safe=await prepareImage(svg('<circle r="10"/>'));
  const risky=await prepareImage(svg('<script>alert(1)</script>'));
  const name=crypto.randomUUID()+'.webp',alt='Đồ thị "x" <test>';
  const div=document.createElement('div');
  div.innerHTML=renderMediaText(imageMarker({...photo,name,alt})+'[[hinh:'+name+']]');
  return [photo.ext,photo.width,photo.height,safe.ext,risky.ext,risky.width,div.children.length,div.firstChild.alt===alt,div.firstChild.width];
});
assert.deepEqual(images,['webp',1600,900,'svg','png',300,2,true,1600]);
const picker=adminPage.locator('#ws-page');
assert.ok(await picker.isVisible());
assert.equal(await picker.locator('optgroup[label="Quản lý câu hỏi"] option').count(),10);
assert.equal(await adminPage.evaluate(()=>{showAdminView('duplicates');return adminView;}),'overview');
await adminPage.route('**/rpc/studio_question_quality*',route=>route.fulfill({status:200,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'authorization,apikey,x-client-info,content-type,content-profile,accept-profile','content-type':'application/json'},body:JSON.stringify([{
 question_id:'00000000-0000-0000-0000-000000000001',version:1,difficulty:'Easy',shown:31,total:30,fully_correct:10,
 rate:1/3,free_sec:45,timed_sec:20,expected_sec:30,discrimination:-.4,suspect_option:2,flags:['key','negative']
}])}));
await picker.selectOption('v8quality');
await adminPage.locator('[data-v8-quality]').click();
await adminPage.locator('#v8-quality td').filter({hasText:'nhóm cao chọn C'}).waitFor({timeout:5000});
await picker.selectOption('bank');
assert.ok(await adminPage.locator('[data-view="bank"]').isVisible());
await adminPage.setViewportSize({width:1440,height:900});
assert.equal(await adminPage.locator('.ws-sidebar [data-admin-tab="bank"]').getAttribute('aria-pressed'),'true');
assert.ok(await picker.isHidden());
adminPage.setDefaultTimeout(6000);
const first=JSON.parse(fs.readFileSync('public/templates/vietmath.json','utf8'))[0];
const sample=fs.readFileSync('public/templates/mau-cau-hoi.tex','utf8').split('\\end{ex}')[0]+'\\end{ex}';
const englishMeta={...first,type:'mc',difficulty:'Easy'};
const parsed=await adminPage.evaluate(source=>{
  const preview=importPreview(source,null,'');
  if(!pendingImport.length)throw Error(preview.slice(-500));
  return pendingImport[0];
},sample.replace(/% TMATH:.*/,'% TMATH: '+JSON.stringify(englishMeta)));
assert.equal(parsed.vietmath,true);
assert.equal(parsed.catalog_id,first.id);
assert.equal(parsed.track,'vn');
await adminPage.evaluate(()=>showAdminView('tex'));
const tex=adminPage.locator('#tex-import');
await tex.locator('[name=track]').selectOption('vietmath');
await tex.locator('[name=grade]').selectOption('10');
assert.match(await tex.locator('[name=chapter]').innerText(),/Mệnh đề và tập hợp/);
await tex.locator('[name=file]').setInputFiles({name:'shared.tex',mimeType:'text/plain',buffer:Buffer.from(sample)});
await tex.locator('button').click();
await adminPage.locator('#tex-save').waitFor();
assert.equal(await adminPage.evaluate(()=>pendingImport[0]?.vietmath),true);
await adminPage.evaluate(()=>showAdminView('examstudio'));
const assignmentKind=adminPage.locator('#ws-exam [name=kind]');
for(const kind of ['vn_timed','sat_timed','practice']){
  await assignmentKind.selectOption(kind);
  if(kind==="sat_timed")for(const field of ["adaptive","experimental"])assert.equal(await adminPage.locator("#ws-exam [name="+field+"]").isChecked(),true);
  assert.equal(await adminPage.locator('#ws-exam [name=track]').isDisabled(),kind!=='practice');
  if(kind!=='practice')assert.equal(await adminPage.locator('#ws-exam [data-format="'+kind+'"]').isVisible(),true);
}
const draftSettings=await adminPage.evaluate(()=>{
  const satPool=satBlueprint.domains.flatMap(topic=>Array.from({length:24},(_,i)=>({
    id:topic+i,track:'sat',topic,type:i%4?'mc':'short',difficulty:satBlueprint.levels[i%3]
  })));
  const vnPool=Object.entries(vnFormats[94]).flatMap(([type,n])=>Array.from({length:n},(_,i)=>({
    id:type+i,track:'vn',type,grade:12,topic:'topic'
  })));
  const sat=timedPlan(satPool,{kind:'sat_timed',adaptive:true,experimental:true});
  const vn=timedPlan(vnPool,{kind:'vn_timed',formatKey:'94',grade:12});
  return [sat.sections.length,sat.hard.length,sat.sections[0].limit_sec,vn.sections[0].questions.length,vn.sections[0].limit_sec];
});
assert.deepEqual(draftSettings,[2,22,2100,22,5400]);
await adminPage.locator('#ws-exam [name=track]').selectOption('vietmath');
await adminPage.locator('#ws-exam [name=grade]').selectOption('10');
assert.match(await adminPage.locator('#ws-exam [name=leaf]').innerText(),/Bài 1. Mệnh đề/);
assert.equal(await adminPage.locator('#ws-exam [name=examLanguage]').inputValue(),'en');

await adminPage.evaluate(()=>{
  showAdminView('students');
  studentRpc=async(name,args)=>{
    if(name==='studio_list_students'||name==='studio_teacher_names')return [{id:'a1',name:'Nguyễn An'},{id:'b2',name:'Bình'}];
    if(name==='studio_import_roster')return args.p_rows.map(r=>({...r,id:'new',pin:'0012'}));
    throw Error(name);
  };
  v73Query=async table=>table==='studio_v73_classes'?[{id:'c',name:'10A'}]:[{student_id:'a1',class_id:'c'}];
  document.querySelector('#roster-upload').closest('details').open=true;
});
await adminPage.locator('#roster-upload').setInputFiles({name:'demo.csv',mimeType:'text/csv',buffer:Buffer.from('Họ và tên,Lớp\nNguyễn An,10A')});
await adminPage.locator('#roster-preview strong').waitFor();
adminPage.once('dialog',d=>d.accept());
const nextDownload=adminPage.waitForEvent('download');
await adminPage.locator('#roster-preview button').first().click();
const downloaded=await nextDownload;
assert.equal(downloaded.suggestedFilename(),'TMath-PIN.xlsx');
const excel=await adminPage.evaluate(async base64=>{
  const file=new Blob([Uint8Array.from(atob(base64),c=>c.charCodeAt(0))]);
  return rosterExcel(file);
},fs.readFileSync(await downloaded.path()).toString('base64'));
assert.deepEqual(excel[1],['Nguyễn An','10A','0012','new']);
for(const [tab,host] of [['students','#student-list'],['analytics','#ws-analytics']]){
  await adminPage.evaluate(async ([tab,host])=>{showAdminView(tab);await rosterView(document.querySelector(host),tab==='analytics');},[tab,host]);
  const list=adminPage.locator(host);
  await list.locator('input[type=search]').fill('nguyen');
  assert.equal(await list.locator('li').count(),1);
  await list.locator('[data-all]').check();
  await list.locator('select[name=room]').selectOption('none');
  assert.equal(await list.locator('input:checked').count(),0);
}
await adminPage.evaluate(()=>{
  const existing=studentRpc;
  studentRpc=async(name,args)=>{
    if(name==='studio_teacher_class')return {total:2,rooms:[],rows:[2009,2010].map((birth_year,i)=>({id:'t'+i,name:'Thiện',birth_year,classes:'10A',pos:i+1,started:0,submitted:0,week_ms:0,active:false})),errors:[],slow:[],idle:2};
    if(name==='studio_teacher_profile')return {answers:[],attempts:[],sections:[]};
    return existing(name,args);
  };
  showAdminView('analytics');
});
for(const [width,height] of [[360,640],[390,844],[844,390],[768,1024],[1366,768],[1920,1080]]){
  await adminPage.setViewportSize({width,height});
  await adminPage.locator('[data-profile="t0"]').click();
  const panel=adminPage.locator('#ws-analytics .tp-profile');
  assert.ok(await adminPage.locator("#ws-analytics .tp-list").isHidden());
  await panel.getByRole('heading',{name:'Thiện (2009)'}).waitFor();
  await panel.locator('[data-step="1"]').click();
  await panel.getByRole('heading',{name:'Thiện (2010)'}).waitFor();
  await panel.locator('[data-profile-tab=skills]').click();
  assert.ok(await panel.evaluate(el=>el.getBoundingClientRect().right<=innerWidth+1));
  await panel.locator('[data-back]').click();
  assert.ok(await adminPage.locator("#ws-analytics .tp-list").isVisible());
}
console.log('PASS teacher profile at six viewport sizes');
await require('./library-browser.js')(adminPage);
const preview=await adminPage.evaluate(id=>{
  const leaf=catalogLeaves().find(l=>l.id===id);
  const q={...leaf,catalog_id:id,version:1,vietmath:true,id:'english',type:'mc',q:'Original'};
  bank=[q];v8Translations.set(q.id,{source_version:1});
  track='vn';page='setup';studentSession={name:'Demo'};v8English=true;
  setup();
  const text=document.querySelector('#app').textContent;
  return [liveQuestions().length,quickChoices().size,text.includes('Chương I. Mệnh đề và tập hợp'),text.includes('Bài 1. Mệnh đề')];
},first.id);
assert.deepEqual(preview,[0,1,true,true]);
assert.deepEqual(adminErrors,[]);
console.log('PASS VietMath standalone import, scope isolation, roster filters and XLSX PIN round trip');
await adminPage.goto(url+'/gioi-thieu');
await adminPage.getByText('Thử ngay không cần tài khoản').waitFor();
await adminContext.close();
await require('./skill-browser.js')(browser,url);
await require('./weekly-browser.js')(browser,url);
await require('./assignment-browser.js')(browser,url);
await require('./profile-records.js')(browser,url);
await require('./teacher-recovery.js')(browser,url);
await require('./hsg-browser.js')(browser,url);
await require('./experience-browser.js')(browser,url);
await browser.close();server.close();})().catch(e=>{console.error(e);server.close();process.exit(1)});
