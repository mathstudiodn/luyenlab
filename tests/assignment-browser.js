const assert=require('node:assert/strict');
module.exports=async function assignmentBrowser(browser,url){
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 try{
  const p=await context.newPage(),errors=[];
  p.setDefaultTimeout(12000);
  async function keyboard(selector){
   await p.locator(selector).focus();
   await p.setViewportSize({width:390,height:480});
   await p.waitForFunction(()=>{
    const bar=document.querySelector('.exam-bottom').getBoundingClientRect(),v=visualViewport;
    return bar.bottom<=v.offsetTop+v.height+2&&bar.top>=v.offsetTop;
   });
   await p.locator(selector).scrollIntoViewIfNeeded();
   assert.ok(await p.locator(selector).evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=16));
   await p.setViewportSize({width:390,height:844});
  }
  p.on('pageerror',e=>errors.push(e.message));
  await p.route(/^https:/,r=>r.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:'[]'}));
  await p.goto(url);
  await p.locator('.hero').waitFor();
  await p.evaluate(async()=>{
   studentSession={id:'student',token:'mock',name:'Demo'};
   window.calls=[];
   studentRpc=async(name,args)=>{
    calls.push([name,args]);
    const now=Date.now(),deadline=new Date(now+600000).toISOString();
    if(name==='studio_v7_list')return [{id:'first',title:'SAT',minutes:10,count:2,opens:new Date(now-60000),closes:deadline}];
    if(name==='studio_v7_start'){
     const second=args.p_id==='second';
     return {title:'SAT',minutes:10,deadline,server_time:new Date(now),section_no:second?2:1,kind:'sat_timed',next_id:second?null:'second',
      questions:second?[{id:'3',track:'sat',type:'short',q:'Second part'}]:[
       {id:'1',track:'sat',type:'mc',q:'First question',choices:['A','B','C','D'],image:'/icon-192.png',image_alt:'Biểu đồ'},
       {id:'2',track:'sat',type:'short',q:'Next question'}]};
    }
    return [];
   };
   await go('home');
  });
  p.on('dialog',d=>d.accept());
  await p.locator('[data-v7-start]').first().click();
  await p.locator('.exam-bottom').waitFor();
  assert.equal(await p.locator('.number').count(),2);
  assert.ok(await p.locator('#sat-tools [data-calc-toggle]').isVisible());
  assert.equal(await p.locator('img.figure').getAttribute('alt'),'Biểu đồ');
  await p.locator('img.figure').click();
  await p.locator('#image-zoom[open]').waitFor();await p.keyboard.press('Escape');
  await p.locator('[data-sheet]').click();await p.locator('#sat-sheet[open]').waitFor();await p.keyboard.press('Escape');
  await p.locator('[data-go=flag]').click();
  await p.locator('.choice-button').first().click();
  await p.locator('[data-go="jump:1"]:visible').last().click();
  await keyboard('#short');
  await p.locator('#short').fill('3');
  await p.evaluate(()=>checkpointTask(run));
  const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem(v73DraftKey(run))));
  assert.equal(saved.answers[0],'A');assert.equal(saved.answers[1],'3');
  assert.ok(saved.flags[0]&&saved.journal.rows[0].active_ms>0&&saved.journal.rows[1]);
  await p.locator('[data-go=submit]').click();
  await p.getByText('Second part',{exact:true}).waitFor();
  assert.equal(await p.locator('.number').count(),1);
  assert.equal(await p.locator('#short').inputValue(),'');
  await p.evaluate(()=>{run.end=Date.now()-100;tick();});
  await p.locator('.hero').waitFor();
  assert.deepEqual(await p.evaluate(()=>calls.filter(([n])=>n==='studio_v7_submit').map(([,a])=>a.p_id)),['first','second']);
  await p.keyboard.press('Escape');
  await p.evaluate(async()=>{
   const mock=studentRpc;
   studentRpc=(name,args)=>name==='studio_v7_start'?Promise.resolve({
    title:'THPT',minutes:45,deadline:new Date(Date.now()+2700000),server_time:new Date(),kind:'vn_timed',
    questions:[{id:'tf',track:'vn',type:'tf',q:'Đúng sai',statements:['a','b','c','d']},
      {id:'essay',track:'vn',type:'essay',q:'Tự luận'}]
   }):mock(name,args);
   await openTask('vn');
  });
  assert.ok(await p.locator('#sat-tools').isHidden());
  await p.locator('.truth-box').first().click();
  await p.locator('.exam-actions [data-go="jump:1"]').click();
  await keyboard('#self-essay');
  await p.evaluate(async()=>{
   const rpc=studentRpc;
   studentRpc=async()=>{throw Error('test');};
   await checkpointTask(run);
   studentRpc=rpc;
  });
  await p.locator('.save-warning [data-retry-save]').click();
  await p.locator('.save-warning').waitFor({state:'hidden'});
  await p.locator('#self-essay').fill('Lời giải');
  await p.locator('#task-drive').fill('https://drive.google.com/file/example');
  await p.evaluate(async()=>{await go('home');await openTask('vn');});
  assert.equal(await p.locator('#self-essay').inputValue(),'Lời giải');
  await p.locator('[data-go=submit]').click();
  await p.locator('.hero').waitFor();
  const vn=await p.evaluate(()=>calls.filter(([n])=>n==='studio_v7_submit').at(-1)[1].p_answers);
  assert.equal(vn[0][0],true);
  assert.deepEqual(vn[1],{text:'Lời giải',drive:'https://drive.google.com/file/example'});
  console.log('PASS THPT true/false, essay and link after resume');
  assert.deepEqual(errors,[]);
  console.log('PASS assigned SAT on phone, zoom, tools, map, draft, timing, locked next part, auto-submit');
 }finally{await context.close();}
};
