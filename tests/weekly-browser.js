const assert=require('node:assert/strict');
module.exports=async function weeklyBrowser(browser,url){
  const context=await browser.newContext({viewport:{width:360,height:640}});
  try{
    const p=await context.newPage();
    p.setDefaultTimeout(8000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route(/^https:/,r=>r.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:'[]'}));
    await p.goto(url);
    await p.locator('[data-go=hsg]').first().waitFor();assert.equal(await p.locator('.weekly-start').count(),0);
    await p.evaluate(async()=>{
      studentSession={id:'sample',token:'mock'};
      const leaf=catalogLeaves().find(l=>l.track==='vn');
      const row={skill_id:leaf.id,track:'vn',question_id:'a',correct:false,answered_at:'2026-04-01'};
      const rpc=studentRpc;
      studentRpc=async(name,args)=>name==='studio_weekly_goal'?(args.p_goal?{...args.p_goal,updated_at:new Date().toISOString()}:null)
        :name==='studio_v6_assignments'?[]:name==='studio_v7_list'?[1,2,3,4].map(i=>({id:String(i),kind:i===1?'practice':'vn_timed',count:12,title:'Bài '+i,minutes:30,issued_at:new Date().toISOString(),opens:new Date().toISOString(),closes:new Date(Date.now()+(i===4?-8*86400000:i*78000000)).toISOString(),submitted:i===3?'done':null}))
        :name==='studio_podium'?{rooms:[{name:'A',id:'a'}],papers:[{id:'b',title:'Test'}],boards:{score:{rows:[{name:'A',score:99},{name:'B',score:90},{name:'C',score:85}]}}}
        :name==='studio_course_counts'?[{route:'vn',lessons:4,questions:20}]
        :name==='studio_my_answers'?[row]:name==='studio_due_reviews'?[{...row,box:1}]:name==='studio_my_sessions'?[]:rpc(name,args);
      loadCatalog=async()=>{};
      await go('home');
    });
    await p.locator('.hero + #home-tasks .soon').waitFor();
    assert.match(await p.locator('.home-task.new').innerText(),/12 câu · 30 phút · Hạn nộp/);
    assert.match(await p.locator('.home-task.done').innerText(),/Đã làm/);
    assert.equal(await p.locator('[data-weekly-count]').count(),0);
    assert.equal(await p.locator('#weekly-due').count(),0);
    assert.equal(await p.locator('.hero [data-go="student"]').count(),0);
    assert.equal(await p.locator('.ws-student nav button').count(),10);
    assert.equal(await p.locator('.home-task').count(),3);
    await p.locator('.hero [data-go="student-guide"]').click();
    await p.locator('dialog[open] h2').waitFor();
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('[data-v7-student]').count(),0);
    await p.locator('[data-ws-student="assignments"]').click();
    const kind=p.locator('[data-assignment-kind]');
    await kind.selectOption('timed');
    await p.locator('.record-open').filter({hasText:'Bài 4'}).waitFor();
    assert.equal(await p.locator('.record-open').count(),3);
    await kind.selectOption('practice');
    assert.equal(await p.locator('.record-open').count(),1);
    await kind.selectOption('');
    assert.equal(await p.locator('.record-open').count(),4);
    await p.locator('.ws-student [data-go="weekly"]').click();
    const form=p.locator('.weekly-goal');
    await form.locator('[name="target"]').fill('9');
    await form.locator('[name="weeks"]').fill('6');
    await form.locator('[name="hours"]').fill('5');
    await form.locator('button').click();
    await p.getByText('Đã lưu mục tiêu.').waitFor();
    assert.equal(await p.locator('[data-go^="weekly-do:"]').count(),3);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await p.locator('[data-go="weekly-errors"]').first().click();
    await p.locator('#weekly-main details summary').first().click();
    await p.getByText(/Câu đã ngừng xuất bản/).waitFor();
    assert.equal(await p.locator('.study-grid button').count(),10);
    await p.locator('[data-go=ranking]').click();
    await p.locator('.podium').waitFor();
    await p.locator('[data-period=paper]').click();
    await p.locator('#rank-paper').waitFor();
    assert.equal(await p.locator('.podium div').count(),3);
    assert.equal(await p.locator('.study-grid button').count(),10);
    await p.locator('[data-go=badges]').click();
    await p.locator('#ws-student-output .medal-table').waitFor();
    assert.ok(await p.locator('.medal-table [data-tier="Chưa đạt"]').count()>0);
    const badge=await p.evaluate(()=>{
     const rows=Array.from({length:12},(_,i)=>({skill_id:'a',question_id:String(i%5),correct:true,answered_at:new Date().toISOString()}));
     const g=awardGroups(rows).get('a');
     return [medalTier(g),awardProgress(g),awardProgress(skillState(Array(8).fill(true)))];
    });
    assert.deepEqual(badge,['Chưa đạt','5/8 câu khác nhau','Đã đạt hạng cao nhất']);
    await p.locator('.study-grid [data-go=skills]').click();
    await p.locator('#ws-student-output .sk-view').waitFor();
    await p.locator('.study-grid [data-go=records]').click();
    await p.locator('#ws-student-output #history-panel').waitFor();
    await p.evaluate(()=>{loadBank=async()=>{};v8LoadTranslations=async()=>{};});
    for(const [button,content] of [['v8-study=diagnostic','#v8-start-diagnostic'],['v8-study=plan','#v8-study-content'],['ws-student=adaptive','[data-ws-adaptive]'],['ws-student=assignments','[data-ws-refresh]']]){
      await p.locator('.study-grid [data-'+button+']').click();
      await p.locator('#ws-student-output '+content).first().waitFor();
      assert.equal(await p.locator('.study-grid [aria-pressed=true]').count(),1);
    }
    await p.evaluate(()=>{
      const demo={track:'vn',mode:'quick',answers:{0:'A'},scores:{0:1},verification:'server_snapshot',questions:[{type:'mc',q:'Ví dụ',answer:'A',choices:['A','B']}]};
      studentRpc=async name=>name==='studio_student_history'?[{attempt_id:'a',saved_at:new Date().toISOString(),result:demo},{attempt_id:'b',saved_at:new Date().toISOString(),result:{...demo,assignmentId:'b',track:'hsg'}}]:
       name==='studio_v7_list'?[{title:'Đề lớp',id:'b',submitted:true,count:1,minutes:30}]:name==='studio_assignment_index'?{b:{track:'hsg',root:'b',parts:1}}:[];
    });
    for(const [selector,route] of [['data-go=records','vn'],['data-ws-student=assignments','hsg']]){
     await p.locator('.study-grid ['+selector+']').click();
     await p.locator('.record-open').waitFor();
     assert.equal(await p.locator('[data-v73-export-local]').count(),route==='vn'?1:0);
     if(route==="vn"){
      const download=p.waitForEvent("download");
      await p.locator("[data-v73-export-local]").click();
      assert.equal((await download).suggestedFilename(),"TMath-bai-lam-cuc-bo.json");
     }
     assert.deepEqual(await p.locator('#ws-student-output [data-key=track] option').allTextContents(),['Tất cả','THPT','VietMath','SAT','HSG']);
     assert.equal(await p.locator('.record-open').count(),1);
     await p.locator('#ws-student-output [data-key=track]').selectOption('sat');
     assert.equal(await p.locator('.record-open').count(),0);
     await p.locator('#ws-student-output [data-key=track]').selectOption(route);
     await p.locator('.record-open').click();
     await p.locator('[data-record-question="0"]').click();
     await p.locator('dialog[open]').getByText('Ví dụ').waitFor();
     await p.keyboard.press('Escape');
    }
    assert.equal(new URL(p.url()).pathname,'/');
    assert.equal(await p.locator('#account-button').textContent(),'Đăng xuất');
    await p.locator('#account-button').click();
    await p.locator('#account-button').filter({hasText:'Đăng nhập'}).waitFor();
    assert.deepEqual(errors,[]);
    console.log('PASS weekly plan, goals, medals, logout and mistake review on mobile');
  }finally{await context.close();}
};
