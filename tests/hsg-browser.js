const assert=require('node:assert/strict');
module.exports=async function hsgBrowser(browser,url){
 const p=await browser.newPage({viewport:{width:390,height:844}});
 p.setDefaultTimeout(6000);
 try{
  await p.route(/^https:/,r=>r.fulfill({json:[]}));
  await p.goto(url);
  await p.locator('.hero').waitFor();
  const fixture=[{id:'chapter',grade:10,name:'Chương I',lessons:[{id:'lesson',name:'Mệnh đề',source_id:'vn-id'}]}];
  await p.evaluate(rows=>{hsgCatalog=async()=>rows;},fixture);
  assert.equal(await p.locator('.tracks.routes article').count(),4);
  await p.locator('[data-go=hsg]').click();
  await p.locator('#hsg-outline summary').click();
  assert.equal(await p.locator('#hsg-outline li').innerText(),'Mệnh đề');
  assert.equal(await p.locator('#hsg-outline button').count(),0);
  await p.evaluate(async()=>{isAdmin=true;await hsgPage()});
  await p.locator('#hsg-outline summary').first().click();
  assert.equal(await p.locator('[data-rename]').count(),2);
  console.log('PASS HSG route, public catalog and teacher controls');
  await p.evaluate(async()=>{
   window.testSaved=[];
   hsgRows=async()=>[];
   db.from=()=>({insert:batch=>({select:async()=>{testSaved=batch.map((r,i)=>({...r,id:'q'+i}));return {data:testSaved};}})});
   await hsgPage();
  });
  await p.locator('#hsg-outline .panel summary').first().click();
  for(const ext of ['zip','docx','tex']){
   await p.locator('#hsg-input input').setInputFiles(ext==='zip'?'public/templates/mau-tex-co-anh.zip':'public/templates/mau-cau-hoi.'+ext);
   await p.locator('#hsg-input button').click();
   await p.locator('#hsg-preview [data-item]').first().waitFor();
   assert.equal(await p.locator('#hsg-preview [data-item]').count(),4,await p.locator('#hsg-preview [role=alert]').allTextContents().then(a=>a.join(' ')));
  }
  await p.locator('#hsg-preview [name=lesson_id]').selectOption('lesson');
  await p.locator('#hsg-preview [name=topics]').first().check();
  for(const input of await p.locator('[data-pick]').all())await input.check();
  await p.locator('#hsg-preview button.primary').click();
  await p.waitForFunction(()=>testSaved.length===4);
  const rows=await p.evaluate(()=>testSaved);
  assert.deepEqual(rows.map(r=>r.content.type),['mc','tf','short','essay']);
  assert.ok(rows.every((r,i)=>r.position===i+1&&r.topics[0]==='Đại số'&&r.lesson_id==='lesson'));
  await p.locator('[data-kind]').selectOption('essay');
  assert.equal(await p.locator('#hsg-results article').count(),1);
  await p.locator('[data-show]').first().click();
  await p.locator('dialog[open]').waitFor();
  console.log('PASS HSG Word and TeX templates, classification, save, filter and preview');
 }finally{await p.close();}
};
