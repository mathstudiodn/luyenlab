const assert=require('node:assert/strict');
module.exports=async function controls(browser,url){
 const p=await browser.newPage({viewport:{width:360,height:800},hasTouch:true,colorScheme:'dark'});
 p.setDefaultTimeout(6000);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route(/^https:/,r=>r.fulfill({headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:'[]'}));
 await p.goto(url);
 await p.locator('.routes').waitFor();
 assert.equal(new Set(await p.locator('.routes button').allTextContents()).size,4);
 await p.locator('[data-go=choose-route]').click();
 await p.evaluate(()=>{
  studentSession={name:'Demo',token:'test',id:'test'};
  studentRpc=async()=>[];
  home();
 });
 await p.selectOption('#practice-route','sat');
 await p.evaluate(()=>home());
 assert.equal(await p.locator('.practice-picker button').getAttribute('data-go'),'sat');
 assert.equal(await p.locator('.routes').count(),0);
 const fits=()=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
 assert.ok(await fits(),'practice picker overflow');
 await p.evaluate(async()=>{
  window.requests=[];
  studentRpc=async(name,args)=>{
   if(name!=='studio_student_history')return [];
   requests.push(args.p_offset);
   return Array.from({length:args.p_offset?1:10},(_,i)=>({attempt_id:i+args.p_offset,saved_at:new Date().toISOString(),result:{mode:'quick',track:'vn',questions:[{track:'vn',type:'mc'}],scores:[1]}}));
  };
  await studentRecords();
 });
 assert.equal(await p.locator('#history-panel .record-card').count(),10);
 assert.deepEqual(await p.evaluate(()=>requests),[0]);
 await p.locator('[data-more-history]').click();
 assert.equal(await p.locator('#history-panel .record-card').count(),11);
 await p.evaluate(()=>{app.innerHTML=essayControls('',{},0);});
 await p.locator('[aria-label="Phân số"]').click();
 assert.equal(await p.locator('#self-essay').evaluate(el=>el.selectionStart),7);
 await p.locator('#self-essay').fill('$x^2$');
 await p.locator('[data-self-preview]').click();
 await p.locator('#self-essay-preview mjx-container').first().waitFor();
 await p.locator('#task-drive').fill('https://example.com/');
 await p.locator('#task-drive').blur();
 assert.equal(await p.locator('#task-drive').getAttribute('aria-invalid'),'true');
 assert.ok(await fits(),'essay overflow');
 await p.goto(url+'/admin');
 await p.locator('#login').waitFor();
 await p.evaluate(async()=>{isAdmin=true;await v81LoadAdmin();admin();});
 for(const width of [360,1440]){
  await p.setViewportSize({width,height:850});
  await p.evaluate(()=>showAdminView('examstudio'));
  await p.selectOption('#ws-exam [name=kind]','sat_timed');
  for(const field of ['adaptive','experimental']){
   const styles=await p.locator('#ws-exam [name='+field+']').evaluate(el=>[el.offsetWidth,el.offsetHeight,getComputedStyle(el.parentElement).flexDirection]);
   assert.deepEqual(styles,[18,18,'row']);
  }
  assert.ok(await fits(),'sat overflow '+width);
  await p.evaluate(()=>{showAdminView('bank');renderSavedBank();});
  const counts=await p.locator('#saved-bank>.bank-filters').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
  assert.equal(counts,width===360?1:4);
  const heights=await p.locator('#bank-search :is(input,button),#saved-bank>.bank-filters select,.bank-pagination :is(select,button)').evaluateAll(nodes=>[...new Set(nodes.map(n=>n.offsetHeight))]);
  assert.deepEqual(heights,[44]);
  assert.ok(await fits(),'bank overflow '+width);
  await p.evaluate(()=>showAdminView('editor'));
  assert.ok(await fits(),'editor overflow '+width);
 }
 assert.deepEqual(errors,[]);
 await p.close();
 console.log('PASS controls, practice picker, progressive results, essay, SAT and bank at 360/1440');
};
