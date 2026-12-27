const assert=require('node:assert/strict');
module.exports=async function review(browser,url){
 const p=await browser.newPage({viewport:{width:360,height:800},colorScheme:'dark'});
 p.setDefaultTimeout(4000);
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
 await p.route(/^https:/,r=>r.fulfill({headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:'[]'}));
 await p.goto(url+'/admin');await p.locator('#login').waitFor();
 await p.evaluate(async()=>{
  isAdmin=true;await v81LoadAdmin();page='admin';adminView='bank';
  bank=Array.from({length:14},(_,i)=>({id:String(i+1),version:1,q:'Demo '+i,why:'OK',source:'Quiz',track:'vn',grade:12,topic:'Test',catalog_id:'legacy',difficulty:'Easy',type:'mc',statements:[],choices:['a','b','c','d'],answer:'a',status:'published',created_at:new Date(2026,1,i+1).toISOString()}));
  admin();bankPage=2;bankSearchInput='Demo';bankFilters.search='demo';renderSavedBank();
  const from=db.from.bind(db);
  db.from=name=>{
   if(name!=='studio_questions')return from(name);
   return {update(record){return {eq(){return this},select(){return this},order(){return this},limit(){return this},single(){return {data:{...editingQuestion,...record}}}}}};
  };
 });
 const open=()=>p.locator('.bank-row-actions .icon-edit').first().click();
 await open();
 const dlg=p.locator('.bank-drawer'),q=dlg.locator('[name=q]');
 await q.waitFor();
 assert.ok(await dlg.evaluate(d=>d.scrollWidth<=d.clientWidth),'drawer overflow');
 assert.equal(await p.evaluate(()=>adminView),'bank');
 assert.equal(await dlg.locator('details.source-import').evaluate(d=>d.open),false);
 await q.fill('Demo changed');
 p.once('dialog',d=>d.dismiss());await p.keyboard.press('Escape');assert.ok(await dlg.isVisible());
 await dlg.getByText('Lưu & câu tiếp',{exact:true}).click();
 await p.waitForFunction(()=>document.querySelector('.bank-drawer header span')?.textContent==='12 / 14');
 await p.keyboard.press('Escape');await dlg.waitFor({state:'detached'});
 assert.deepEqual(await p.evaluate(()=>[bankPage,bankSearchInput,bank.some(q=>q.q==='Demo changed')]),[2,'Demo',true]);
 await p.setViewportSize({width:1440,height:900});await open();
 const link=await dlg.locator('header a').getAttribute('href');
 assert.equal(await dlg.evaluate(d=>d.offsetWidth),820);
 await dlg.locator('[name=option0]').fill('$x^2$');
 await dlg.locator('#option0-preview mjx-container').first().waitFor({timeout:15000});
 await dlg.locator('[name=option0]').fill('a');
 await q.fill('abc');
 await dlg.locator('header a').click();
 await p.locator('.bank-full').waitFor();
 assert.equal(await q.inputValue(),'abc');
 assert.equal(await p.evaluate(()=>performance.getEntriesByType('navigation').length),1);await q.selectText();
 await dlg.getByLabel('Phân số',{exact:true}).first().click();
 assert.equal(await q.inputValue(),'\\dfrac{abc}{}');
 await dlg.getByLabel('Hoàn tác').first().click();assert.equal(await q.inputValue(),'abc');
 await dlg.getByLabel('Làm lại').first().click();assert.equal(await q.inputValue(),'\\dfrac{abc}{}');
 await dlg.getByText('Lưu & đóng',{exact:true}).click();await dlg.waitFor({state:'detached'});
 await p.evaluate(()=>{window.nativeModal=HTMLDialogElement.prototype.showModal;HTMLDialogElement.prototype.showModal=()=>{throw Error('No modal')};});
 await open();await p.locator('.bank-full').waitFor();
 await p.locator('.bank-full [data-go="cancel-edit"]').click();
 await p.evaluate(()=>{HTMLDialogElement.prototype.showModal=window.nativeModal;});
 await p.evaluate(link=>{window.history.replaceState(null,'',link);bankPage=1;bankSearchInput='';admin();},link);
 await p.getByText('← Quay lại Ngân hàng',{exact:true}).click();
 assert.deepEqual(await p.evaluate(()=>[adminView,bankPage,bankSearchInput]),['bank',2,'Demo']);
 await p.evaluate(()=>{
  const from=db.from.bind(db);
  const row={id:'issue1',question_id:bank[0].id,reason:'formula_error',note:'<test>',created_at:new Date().toISOString(),status:'open'};
  db.from=name=>name!=='question_reports'?from(name):{
   select(){return this},order(){return this},eq(){return {count:1}},range(){return {data:[row]}}
  };
  showAdminView('reports');
 });
 await p.locator('.issue-card').getByText('Sửa câu',{exact:true}).click();
 assert.ok(await dlg.isVisible());await p.keyboard.press('Escape');
 await dlg.waitFor({state:'detached'});
 assert.equal(await p.evaluate(()=>adminView),'reports');
 await p.evaluate(()=>{
  isAdmin=false;studentSession={id:'demo',token:'fake'};page='exam';
  reviewResult={questions:[{id:'q'}],attemptId:'demo'};
  if(reportButton(reviewResult,0))throw Error('report during exam');
  page='results';app.innerHTML=reportButton(reviewResult,0);studentRpc=async(name,args)=>{window.sent=args;};
 });
 await p.locator('[data-issue]').click();
 await p.selectOption('#report-form select','formula_error');
 await p.locator('#report-form button').click();
 assert.ok(await p.locator('[data-issue]').isDisabled());
 assert.equal(await p.evaluate(()=>window.sent.p_attempt),'demo');
 assert.deepEqual(await p.evaluate(()=>{
  const mc={type:'mc',choices:['4','3','1','2']},tf={type:'tf',statements:['a','b','c','d']};
  run={eliminated:{}};
  const host=document.createElement('div');
  host.innerHTML=choiceControls(mc,0,null)+truthControls(tf,0,null)+reviewOptions(mc)+reviewOptions(tf);
  return [[...host.querySelectorAll('.choice-letter,tbody th,.review-option b')].map(el=>el.textContent.slice(0,2)).join(''),labelledAnswer(mc,'1')];
 }),['A.B.C.D.a)b)c)d)A.B.C.D.a)b)c)d)','C. 1']);
 assert.deepEqual(errors,[]);await p.close();
 console.log('PASS bank drawer, selection, undo/redo, post-submit report');
};
