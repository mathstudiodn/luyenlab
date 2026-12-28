const assert=require('node:assert/strict');
module.exports=async function profileRecords(browser,url){
 const p=await browser.newPage({viewport:{width:390,height:844}});
 p.setDefaultTimeout(7000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.route(/^https:/,r=>r.fulfill({json:[]}));
  await p.goto(url+'/admin');
  await p.locator('#login').waitFor();
  await p.evaluate(async()=>{
   isAdmin=true;await v81LoadAdmin();admin();
   const old=studentRpc;
   const stamp='2026-12-19T03:16:00Z';
   studentRpc=async(name,args)=>{
    if(name==='studio_teacher_names')return [{id:'t1',name:'An'}];
    if(name==='studio_teacher_class')return {total:1,rooms:[],rows:[{id:'t1',name:'An',classes:'10A',pos:1,started:12,submitted:11,week_ms:0,active:false}],errors:[],slow:[],idle:1};
    if(name==='studio_teacher_profile')return {answers:[],attempts:[{attempt_id:'a0',started:stamp,submitted:stamp,score:75},{attempt_id:'b',started:stamp}],sections:[]};
    if(name==='studio_admin_student_history')return Array.from({length:11},(_,i)=>({
     attempt_id:'a'+i,saved_at:stamp,result:{track:i===10?'hsg':'vn',mode:'quick',verification:'server_snapshot',answers:{0:'A',1:[true,true,true,false]},scores:{0:1,1:.5},
     questions:[{grade:10,type:'mc',q:'Câu minh họa',answer:'A',choices:['A','B','C','D'],why:'Lời giải mẫu'},{grade:10,type:'tf',q:'Đúng hay sai?',answer:[true,true,true,true],statements:['Một','Hai','Ba','Bốn'],why:'Bốn ý đúng'}]}
    })).slice(args.p_offset,args.p_offset+10);
    return old(name,args);
   };
   v73Query=async()=>[];showAdminView('analytics');
  });
  await p.locator('[data-profile=t1]').click();
  await p.locator('[data-profile-tab=papers]').click();
  for(const selector of ['.tp-papers','#admin-records']){
   if(selector==='#admin-records'){
    await p.setViewportSize({width:1366,height:768});
    await p.evaluate(async()=>{showAdminView('students');document.querySelector('#admin-records').closest('details').open=true;await rosterView(document.querySelector('#student-list'));});
    const boxes=await p.locator(".roster-filters :is(input,select)").evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect()).map(r=>[r.top,r.height]));
    assert.equal(boxes.length,3);
    assert.deepEqual(boxes,[boxes[0],boxes[0],boxes[0]]);
    assert.ok((await p.locator("#student-list li").first().boundingBox()).height<=64);
    const more=p.locator('#student-list .roster-more');
    if(await more.count()){
     assert.ok(await more.locator('[data-unlock-student]').isHidden());
     await more.locator('summary').click();
     assert.ok(await more.locator('[data-unlock-student]').isVisible());
    }
    const eye=p.locator('[data-go="admin-records:t1:0"]');
    assert.equal(await eye.locator('svg').count(),1);
    await eye.click();
    assert.equal(await p.locator('#student-list li > #admin-records').count(),1);
   }
   const panel=p.locator(selector);
   await panel.locator('.record-open').first().waitFor();
   if(selector==='#admin-records'){assert.equal(await panel.locator('.record-open').count(),3);await panel.locator('.record-more').click();}
   assert.equal(await panel.locator('.record-open').count(),10);
   assert.match(await panel.locator('.record-score').first().innerText(),/75%/);
   if(selector==='.tp-papers')assert.match(await panel.locator('.record-other').textContent(),/Chưa nộp/);
   await panel.locator('.record-open').first().click();
   const q=panel.locator('[data-record-question="1"]');
   await q.waitFor();
   assert.match(await q.getAttribute('aria-label'),/Đúng một phần/);
   for(const width of [360,390,844,1366]){
    await p.setViewportSize({width,height:844});
    assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   }
   await q.click();
   await p.locator('dialog[open]').getByText('Bốn ý đúng').waitFor();
   await p.keyboard.press('Escape');
   await panel.locator('[data-record-page="2"]').click();
   assert.equal(await panel.locator('.record-open').count(),1);
   await panel.locator('[data-key=track]').selectOption('vn');
   assert.equal(await panel.locator('.record-open').count(),10);
   if(selector==='.tp-papers'){
    const widths=()=>panel.locator('.record-filters select').evaluateAll(xs=>xs.map(x=>x.offsetWidth));
    const before=await widths();
    assert.equal(before.length,4);
    assert.ok(Math.max(...before)-Math.min(...before)<=1);
    await panel.locator('[data-key=grade]').selectOption('12');
    assert.deepEqual(await widths(),before);
   }
   await panel.locator('[data-key=track]').selectOption('hsg');
   assert.match(await panel.locator('.record-open').innerText(),/HSG/);
   await p.setViewportSize({width:390,height:844});
  }
  await p.evaluate(()=>{bank=[{source:'Đề A',status:'published'},{source:'Đề B',status:'draft'}];showAdminView('v8library');});
  await p.locator('#v8-source-search').fill('Đề B');
  assert.equal(await p.locator('.source-item').count(),1);
  assert.match(await p.locator('.source-item').innerText(),/Đề B/);
  await p.evaluate(()=>showAdminView('editor'));
  const editor=p.locator('#question-form'),why=editor.locator('[name=why]');
  await why.fill('Lời giải');await why.selectText();
  await editor.locator('[data-field=why] [data-format-prompt=bold]').click();
  assert.equal(await why.inputValue(),'[[bold]]Lời giải[[/bold]]');
  assert.equal((await why.boundingBox()).height,(await editor.locator('[name=q]').boundingBox()).height);
  await p.evaluate(()=>showAdminView('catalog'));
  assert.equal(await p.locator('#catalog-outline > details').count(),4);
  await p.locator('[data-scope=catalog][data-key=track]').selectOption('vietmath');
  assert.ok(await p.locator('#catalog-outline [data-outline-id^="vm:"]:not([hidden])').count());
  await p.evaluate(()=>{
   v73Query=async()=>[{id:'c',name:'11A'}];
   studentRpc=async()=>({boards:{score:{rows:[{name:'An',score:80},{name:'B',score:70},{name:'C',score:60}]}},students:[{name:'An',id:'a',birth_year:2010,practice:2,total:3,completed:1,best:90,average:80}]});
   showAdminView('classoutcomes');
  });
  await p.locator('[data-class-stats]').click();
  await p.locator('.class-report table').waitFor();
  assert.equal(await p.locator('.class-podium .podium').count(),1);
  assert.match(await p.locator('.class-report tbody').innerText(),/1\/3/);
  await p.locator('.class-report [data-period=month]').click();
  await p.locator('.class-report input').fill('2010');
  await p.setViewportSize({width:360,height:780});
  await p.locator('[data-open-profile]').waitFor();
  assert.ok(await p.locator('.class-roster').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await p.evaluate(()=>{
   const old=studentRpc;
   studentRpc=async(name,args)=>{
    if(name==='studio_class_gradebook')return {tasks:[],students:[]};
    if(name==='studio_class_papers')return {batch:'k',papers:[{id:'k',title:'KTTX'}],boards:{score:{rows:[{name:'An',score:80}]}}};
    if(name==='studio_v7_grade_list')return [{id:'x',name:'X',title:'Trắc nghiệm',questions:[{type:'mc'}]},
      {id:'y',name:'Y',title:'Viết',questions:[{type:'mc'},{type:'essay',q:'Viết',answer:'OK'},{type:'essay',q:'Giải',answer:'OK'}],answers:{},grades:{}}];
    if(name==='studio_v7_grade'){window.savedMark=args;return null;}
    return old(name,args);
   };
  });
  await p.locator('.class-report [data-grade-room]').click();
  await p.locator('.gradebook').getByText('← Quay lại Theo dõi lớp').click();
  assert.equal(await p.locator('.class-report input').inputValue(),'2010');
  assert.equal(await p.locator('.class-report [data-period=month]').getAttribute('aria-pressed'),'true');
  await p.locator('.class-report [data-period=paper]').click();
  await p.locator('[data-class-paper]').waitFor();
  assert.equal(await p.locator('[data-class-paper]').inputValue(),'k');
  await p.evaluate(()=>showAdminView('grading'));
  await p.locator('[data-v7-grades]').click();
  const forms=p.locator('[data-essay-grade]');
  await forms.first().waitFor();
  assert.equal(await forms.count(),2);
  assert.equal(await p.locator('#v7-grades article').count(),1);
  await forms.last().locator('input[name=score]').fill('0.75');
  await forms.last().locator('textarea').fill('Tốt');
  await forms.last().getByText('Lưu điểm').click();
  await forms.last().getByText('Đã lưu điểm.').waitFor();
  assert.deepEqual(await p.evaluate(()=>window.savedMark),{p_id:'y',p_index:2,p_score:.75,p_comment:'Tốt'});
  assert.deepEqual(errors,[]);
  console.log('PASS shared teacher history, filter, paging, partial score and inspection');
 }finally{await p.close();}
};
