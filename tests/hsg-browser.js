const assert=require('node:assert/strict');
module.exports=async function hsgBrowser(browser,url){
 const p=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(6500);
 try{
  await p.route(/^https:/,r=>r.fulfill({json:[]}));
  await p.goto(url);
  await p.locator('.hero').waitFor();
  const rows=require('../public/templates/hsg.json');
  await p.evaluate(rows=>{
   catalog.hsg=[];
   for(const {grade,path,id} of rows){
    const [name,chapter,lesson]=path.split(' / ');
    let g=catalog.hsg.find(x=>x.grade===grade);
    if(!g)catalog.hsg.push(g={name,grade,chapters:[]});
    let c=g.chapters.find(x=>x.name===chapter);
    if(!c)g.chapters.push(c={name:chapter,lessons:[]});
    c.lessons.push({id,name:lesson});
   }
   loadCatalog=async()=>{};
   loadBank=async()=>{};
   bank=[];
  },rows);
  await p.locator('[data-go=hsg]').click();
  assert.equal(await p.locator('[data-practice-track]').inputValue(),'hsg');
  assert.match(await p.locator('#quick-form').innerText(),/đổi lớp/);
  await p.evaluate(async()=>{
   const l=hsgLeaves()[0];
   bank=[{id:'q',catalog_id:l.id,topic:l.topic,grade:l.grade,track:'hsg',type:'mc',statements:[],why:'',difficulty:'Easy',choices:['1','2','3','4'],answer:'2',status:'published',q:'1+1'}];
   studentSession={id:'s',name:'HS'};
   verifyExam=async()=>true;v81Register=()=>{};
   await go('hsg');
  });
  await p.setViewportSize({width:1366,height:768});
  const tops=await p.locator('.learning-grid>.panel').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().top));
  assert.equal(tops.length,2);assert.equal(tops[0],tops[1]);
  await p.setViewportSize({width:390,height:844});
  await p.locator('#quick-form button').click();
  await p.locator('.choice-button').first().waitFor();
  await p.evaluate(async()=>{run=null;await go('hsg')});
  await p.locator('#grade').selectOption({index:0});
  assert.equal(await p.locator('#duration option').count(),3);
  assert.equal(await p.locator('.student-tabs,#self-language,.session-state,.setup-help').count(),0);
  await p.locator('#duration').selectOption('290');
  await p.locator('[data-go=start]').click();
  await p.locator('#setup-error').filter({hasText:'Còn thiếu'}).waitFor();
  await p.locator('#duration').selectOption('94');
  await p.evaluate(()=>{
   bank=Object.entries(vnFormats[94]).flatMap(([type,n])=>Array.from({length:n},(_,i)=>({...bank[0],type,id:type+i})));
  });
  await p.locator('[data-go=start]').click();
  await p.locator('#timer').waitFor();
  assert.equal(await p.evaluate(()=>run.track),'hsg');
  assert.deepEqual(await p.evaluate(()=>[run.duration,run.vnFormat,run.questions.length]),[90,94,22]);
  await p.evaluate(async()=>{
   run=null;studentSession=null;isAdmin=true;page='admin';await v81LoadAdmin();admin();showAdminView('tex');
  });
  assert.equal(await p.evaluate(()=>skillBadge('hsg','Đại số',skillState(Array(8).fill(true))).includes('Master · HSG')),true);
  assert.equal(await p.evaluate(()=>skillBadge('vn','Đại số',skillState(Array(7).fill(true)))),'');
  const imp=p.locator('#tex-import');
  for(const track of ['vn','vietmath','hsg']){
   await imp.locator('[name=track]').selectOption(track);
   await imp.locator('[name=chapter]').selectOption({index:1});
   await imp.locator('[name=leaf]').selectOption({index:1});
   for(const file of track==='hsg'?['mau-cau-hoi.docx','mau-tex-co-anh.zip','mau-cau-hoi.tex']:['mau-cau-hoi.tex']){
    await imp.locator("[name=file]").setInputFiles([]);
    await imp.locator('[name=file]').setInputFiles('public/templates/'+file);
    await p.locator('#tex-save article').first().waitFor();
    assert.equal(await p.locator('#tex-save article').count(),4);
    assert.ok(await p.locator('#tex-save .key-yes').count()>=1);
    assert.ok(await p.locator('#tex-save .key-no').count()>=1);
    assert.equal(await p.locator('#tex-save output').count(),1);

    assert.ok(await p.evaluate(t=>pendingImport.every(q=>q.track===(t==='vietmath'?'vn':t)&&q.catalog_id),track));
   }
  }
  const first=p.locator('#tex-save article').first();
  await first.locator('[data-edit-import]').click();
  await first.locator('[name=stem]').fill('Đề đã hiệu chỉnh');
  await first.locator('[data-apply-import]').click();
  assert.equal(await first.locator('.question-content').innerText(),'Đề đã hiệu chỉnh');
  assert.equal(await p.evaluate(()=>pendingImport[0].q),'Đề đã hiệu chỉnh');
  await p.evaluate(()=>{
   db.from=name=>({select:()=>({eq:async()=>({count:0})}),insert:async rows=>{window.imported={name,rows};return {error:null};}});
  });
  p.on('dialog',dialog=>dialog.accept());
  await p.locator('#tex-save button[type=submit]').click();
  await p.waitForFunction(()=>window.imported);
  const saved=await p.evaluate(()=>window.imported);
  assert.equal(saved.name,'studio_questions');
  assert.equal(saved.rows[0].q,'Đề đã hiệu chỉnh');
  assert.ok(saved.rows.every(q=>q.track==='hsg'));
  await p.evaluate(()=>showAdminView('tex'));
  await imp.locator('[name=track]').selectOption('sat');
  await imp.locator('[name=chapter]').selectOption({index:1});
  await imp.locator('[name=leaf]').selectOption({index:1});
  const sample=require('node:fs').readFileSync('public/templates/mau-cau-hoi.tex','utf8').split('\\end{ex}')[0]+'\\end{ex}';
  await imp.locator('[name=file]').setInputFiles({name:'sat.tex',mimeType:'text/plain',buffer:Buffer.from(sample)});
  await p.locator('#tex-save .key-yes').first().waitFor();
  assert.equal(await p.evaluate(()=>pendingImport[0].track),'sat');
  await p.evaluate(()=>{showAdminView('bank')});
  await p.locator('[data-scope=bank][data-key=track]').selectOption('hsg');
  assert.equal(await p.locator('[data-scope=bank][data-key=track]').inputValue(),'hsg');
  assert.deepEqual(errors,[]);
  console.log('PASS shared HSG practice, timer, Master, bank, imports and editing');
 }finally{await p.close();}
};
