const assert=require('node:assert/strict');
module.exports=async function(browser,url){
 const p=await browser.newPage({viewport:{width:360,height:820},colorScheme:'dark',reducedMotion:'no-preference'});
 const errors=[];
 p.on('pageerror',err=>errors.push(err.message));
 p.setDefaultTimeout(10000);
 await p.route(/^https:/,r=>r.fulfill({headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:'[]'}));
 await p.goto(url+'/admin');await p.locator('#login').waitFor();
 await p.evaluate(async()=>{
  isAdmin=true;await v81LoadAdmin();adminView='examstudio';admin();
  const original=catalog;
  const grade=prefix=>[{grade:12,chapters:[0,2].map(k=>({name:'Chương '+k,lessons:[1,2].map(i=>({id:prefix+(k+i),name:'Bài '+(k+i)}))}))}];
  catalog={...original,grades:grade('vn'),hsg:grade('hsg')};
  window.restoreLeaves=()=>{catalog=original;};
 });
 const f=p.locator('#ws-exam');
 for(const kind of ['vn_timed','hsg_timed']){
  await f.locator('[name=kind]').selectOption(kind);
  const all=f.locator('[data-scope-all]');
  await all.uncheck();
  await f.locator('[data-scope-chapter]').first().check();
  await f.locator('.timed-chapter summary').last().click();
  await f.locator('[name=timedLesson]').nth(2).check();
  assert.equal(await f.locator('[name=timedLesson]:checked').count(),3);
  await f.evaluate(form=>{
   const saved=v73MatrixConfig(form);
   form.querySelector('[data-scope-all]').click();
   v73LoadMatrix(form,saved);
  });
  assert.equal(await f.locator('[name=timedLesson]:checked').count(),3);
  assert.equal(await all.evaluate(el=>el.indeterminate),true);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 await p.evaluate(()=>{restoreLeaves();showAdminView('editor')});
 for(const type of ['mc','tf']){
  await p.selectOption('#question-form [name=type]',type);
  const labels=p.locator('#question-form fieldset:not([hidden]) .answer-text>span');
  assert.deepEqual(await labels.allTextContents(),type==='mc'?['A.','B.','C.','D.']:['a)','b)','c)','d)']);
  assert.ok(await labels.evaluateAll(nodes=>nodes.every(el=>{const r=document.createRange();r.selectNodeContents(el);return r.getClientRects().length===1})));
 }
 async function animated(page){
  return p.evaluate(async page=>{
   document.body.dataset.page=page;
   const el=document.createElement('div');el.className='bank-toast';app.append(el);
   await Promise.resolve();
   const active=el.getAnimations().length>0;el.remove();return active;
  },page);
 }
 assert.equal(await animated('admin'),true);
 assert.equal(await animated('exam'),false);
 await p.emulateMedia({reducedMotion:'reduce'});
 await p.waitForFunction(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
 await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
 assert.equal(await animated('admin'),false);
 assert.deepEqual(errors,[]);
 await p.close();console.log('PASS scoped THPT/HSG, option prefixes and Motion safeguards');
};
