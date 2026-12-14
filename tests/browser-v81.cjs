const {chromium}=require('playwright');
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve('dist');const headers=fs.readFileSync(path.join(root,'_headers'),'utf8').split('\n').filter(x=>x.startsWith('  ')&&!x.trim().startsWith('!')).slice(0,7).map(x=>x.trim().split(/: (.+)/).slice(0,2));
const types={'.js':'application/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'};
const server=http.createServer((req,res)=>{let filename=path.join(root,new URL(req.url,'http://localhost').pathname);if(!filename.startsWith(root))return res.writeHead(403).end();if(!fs.existsSync(filename)||fs.statSync(filename).isDirectory())filename=path.join(root,'index.html');for(const [k,v] of headers)res.setHeader(k,v);res.setHeader('Content-Type',types[path.extname(filename)]||'application/octet-stream');res.end(fs.readFileSync(filename));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});const url='http://127.0.0.1:'+server.address().port;
const q=(i,long=false)=>({id:'00000000-0000-4000-8000-00000000000'+i,version:1,type:i===1?'tf':i===2?'short':'mc',track:'vn',grade:12,topic:'Ứng dụng đạo hàm',q:long?('Một câu hỏi rất dài để kiểm tra cuộn. '.repeat(180)):'Tính \\(2+2\\).',answer:i===1?[true,false,true,false]:'4',choices:i===1?[]:['2','3','4','5'],statements:i===1?['Mệnh đề 1','Mệnh đề 2','Mệnh đề 3','Mệnh đề 4']:[],why:'Lời giải'});
for(const [width,height] of [[360,640],[390,844],[844,390],[768,1024],[1366,768],[1920,1080],[2560,1440]]){
 const context=await browser.newContext({viewport:{width,height}});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('https://*.supabase.co/**',async route=>{const u=route.request().url();const body=u.includes('/rpc/studio_exam_session')?JSON.stringify('00000000-0000-4000-8000-000000000099'):JSON.stringify([]);await route.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json','access-control-allow-headers':'*'},body});});
 await page.addInitScript(({r,id})=>{sessionStorage.setItem('studio-student-session',JSON.stringify({id,name:'Học sinh thử nghiệm',token:'test'}));localStorage.setItem('studio-run',JSON.stringify(r));},{id:'00000000-0000-4000-8000-000000000099',r:{attemptId:'00000000-0000-4000-8000-000000000088',studentId:'00000000-0000-4000-8000-000000000099',track:'vn',duration:90,vnFormat:90,index:0,module:1,end:Date.now()+3600000,questions:[q(0),q(1,true),q(2)],answers:{},flags:{},eliminated:{},notes:{},highlights:{}}});
 await page.goto(url);await page.getByRole('button',{name:'Tiếp tục bài đang làm'}).click();await page.locator('.exam-scroll').waitFor({timeout:10000});await page.locator('.exam-bottom').waitFor();const before=await page.locator('.exam-bottom').boundingBox();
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
// SAT uses module-relative boundaries; mock the Desmos API to test the exact integration.
const satContext=await browser.newContext({viewport:{width:1366,height:768}});
const satPage=await satContext.newPage();const satErrors=[];satPage.on('pageerror',e=>satErrors.push(e.message));
await satPage.route('https://*.supabase.co/**',route=>route.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json','access-control-allow-headers':'*'},body:route.request().url().includes('/rpc/studio_exam_session')?JSON.stringify('00000000-0000-4000-8000-000000000099'):'[]'}));
let desmosRequests=0;
await satPage.route('https://www.desmos.com/api/v1.12/calculator.js?apiKey=*',route=>{desmosRequests++;return route.fulfill({status:200,contentType:'application/javascript',body:'window.Desmos={GraphingCalculator:function(el){el.dataset.mockCalculator="ready";return {resize(){},destroy(){delete el.dataset.mockCalculator}}}}'});});
const satQuestions=Array.from({length:22},(_,i)=>({...q(i%3),type:'short',track:'sat',id:null,answer:'2'}));
await satPage.addInitScript(r=>{sessionStorage.setItem('studio-student-session',JSON.stringify({id:r.studentId,name:'Student SAT test',token:'test'}));localStorage.setItem('studio-run',JSON.stringify(r));},{attemptId:'00000000-0000-4000-8000-000000000089',studentId:'00000000-0000-4000-8000-000000000099',track:'sat',index:0,module:1,end:Date.now()+3600000,questions:satQuestions,second:[satQuestions,satQuestions],answers:{},flags:{},eliminated:{},notes:{},highlights:{}});
await satPage.goto(url);await satPage.getByRole('button',{name:'Tiếp tục bài đang làm'}).click();
await satPage.locator('.exam-bottom').waitFor();assert.deepEqual(await satPage.locator('.exam-actions button').allTextContents(),['Next']);
assert.equal(desmosRequests,0);await satPage.getByRole('button',{name:'Calculator',exact:true}).click();await satPage.locator('[data-mock-calculator="ready"]').waitFor();assert.equal(desmosRequests,1);
await satPage.getByRole('button',{name:'Close calculator',exact:true}).click();
await satPage.locator('#short').fill('1/2');assert.equal(await satPage.locator('#short').inputValue(),'1/2');
await satPage.locator('.exam-navigator summary').click();assert.equal(await satPage.locator('.exam-navigator .number').count(),22);
await satPage.locator('.exam-navigator .number').last().click();assert.deepEqual(await satPage.locator('.exam-actions button').allTextContents(),['Previous','Submit Module']);
satPage.once('dialog',d=>d.accept());await satPage.getByRole('button',{name:'Submit Module',exact:true}).click();await satPage.waitForFunction(()=>document.querySelector('.toolbar strong')?.textContent==='Module 2');
assert.deepEqual(await satPage.locator('.exam-actions button').allTextContents(),['Next']);assert.match(await satPage.locator('.exam-navigator summary').innerText(),/Question 1 \/ 22/);
assert.deepEqual(satErrors,[]);await satContext.close();console.log('PASS SAT navigation across modules and Desmos lazy load (mock API)');
// Admin login never needs the admin bundle; an authenticated workspace loads it.
const adminContext=await browser.newContext({viewport:{width:1440,height:900}});const adminPage=await adminContext.newPage();const adminErrors=[];adminPage.on('pageerror',e=>adminErrors.push(e.message));
await adminPage.route('https://*.supabase.co/**',route=>route.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json','access-control-allow-headers':'*'},body:'[]'}));
await adminPage.goto(url+'/admin');await adminPage.locator('#login').waitFor();assert.equal(await adminPage.evaluate(()=>performance.getEntriesByType('resource').some(x=>/\/assets\/admin\./.test(x.name))),false);
await adminPage.evaluate(async()=>{isAdmin=true;await v81LoadAdmin();admin();});await adminPage.locator('.ws-shell').waitFor();assert.equal(await adminPage.evaluate(()=>performance.getEntriesByType('resource').some(x=>/\/assets\/admin\./.test(x.name))),true);assert.deepEqual(adminErrors,[]);console.log('PASS browser admin login and lazy workspace');await adminContext.close();
await browser.close();server.close();})().catch(e=>{console.error(e);server.close();process.exit(1)});
