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
  const errors=[];p.on("pageerror",e=>errors.push(e.message));
  const all=require('../public/templates/hsg.json');
  const chapters=[];
  for(const {grade,path,id} of all){
   const [,topic,name]=path.split(' / ');
   let c=chapters.find(x=>x.grade===grade&&x.name===topic);
   if(!c){c={grade,name:topic,id:'c'+chapters.length,lessons:[]};chapters.push(c);}
   c.lessons.push({id,name,chapter_id:c.id});
  }
  await p.evaluate(data=>{
   hsgCatalog=async()=>data;hsgRows=async()=>[];
   admin();showAdminView('editor');
   db.from=name=>({insert:row=>{window.savedHsg={name,row};return Promise.resolve({error:null});}});
  },chapters);
  const form=p.locator('#question-form');
  await form.locator('[name=track]').selectOption('hsg');
  await form.locator('[name=grade]').selectOption('11');
  assert.equal(await form.locator('[name=topic] option').count(),34);
  assert.equal(await form.locator('[name=chapter] option').count(),10);
  await form.locator('[name=chapter]').selectOption({index:2});
  const seq=all.find(x=>x.path.endsWith('Bài 5. Dãy số'));
  await form.locator('[name=topic]').selectOption(seq.id);
  await form.locator('[name=difficulty]').selectOption('3');
  await form.locator('[name=exam]').fill('HSG minh họa');
  await form.locator('[name=type]').selectOption('short');
  await form.locator('[name=q]').fill('Tính 3+4');
  await form.locator('[name=answer]').fill('7');
  await form.locator('button[type=submit]').click();
  await p.waitForFunction(()=>window.savedHsg);
  const saved=await p.evaluate(()=>savedHsg);
  assert.equal(saved.name,'studio_hsg_questions');
  assert.equal(saved.row.lesson_id,seq.id);
  assert.equal(saved.row.level,3);
  assert.equal(saved.row.content.answer,'7');
  await form.locator('[name=track]').selectOption('vn');
  assert.equal(await form.locator('[name=difficulty] option').count(),4);
  await p.evaluate(()=>showAdminView('tex'));
  const imp=p.locator('#tex-import');
  await p.evaluate(()=>{loadCatalog=async()=>{};});
  const downloading=p.waitForEvent('download');
  await p.locator('[data-export-ai-catalog]:visible').first().click();
  const file=await downloading;
  assert.equal(file.suggestedFilename(),'TMath-danh-muc-hien-tai.json');
  const exported=JSON.parse(require('node:fs').readFileSync(await file.path(),'utf8'));
  assert.deepEqual(exported,require('../public/templates/TMath-danh-muc-hien-tai.json'));
  assert.deepEqual(exported.filter(l=>l.track==='hsg'),all);
  console.log('PASS exported catalog matches all four routes');
  await imp.locator('[name=track]').selectOption('hsg');
  await imp.locator('[name=grade]').selectOption('11');
  await imp.locator('[name=chapter]').selectOption({index:2});
  await imp.locator('[name=leaf]').selectOption(seq.id);
  await imp.locator('[name=file]').setInputFiles('public/templates/mau-hsg.tex');
  await imp.locator('button').click();
  await p.locator('[data-leaf]').first().waitFor();
  for(const ext of ['zip','docx','tex']){
   await p.locator('#hsg-input input').setInputFiles('public/templates/mau-hsg.'+ext);
   await p.locator('#hsg-input button').click();
   await p.locator('[data-leaf]').first().waitFor();
   assert.equal(await p.locator('[data-leaf]').count(),4);
   assert.equal(await p.locator('[data-leaf]').last().inputValue(),seq.id);
   assert.equal(await p.locator('[data-level]').last().inputValue(),'3');
  }
  console.log('PASS HSG grade 11 editor, dedicated save, native TeX, Word and ZIP');
  await p.evaluate(rows=>{hsgCatalog=async()=>rows;},fixture);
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
  assert.deepEqual(errors,[]);
  console.log('PASS HSG Word and TeX templates, classification, save, filter and preview');
 }finally{await p.close();}
};
