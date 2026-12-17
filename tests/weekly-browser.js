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
    await p.locator('.weekly-start').waitFor();
    assert.equal(await p.locator('[data-go^="weekly-trial:"]').count(),3);
    await p.evaluate(async()=>{
      studentSession={id:'sample',token:'mock'};
      const leaf=catalogLeaves().find(l=>l.track==='vn');
      const row={skill_id:leaf.id,track:'vn',question_id:'a',correct:false,answered_at:'2026-04-01'};
      const rpc=studentRpc;
      studentRpc=async(name,args)=>name==='studio_weekly_goal'?(args.p_goal?{...args.p_goal,updated_at:new Date().toISOString()}:null)
        :name==='studio_course_counts'?[{route:'vn',lessons:4,questions:20}]
        :name==='studio_my_answers'?[row]:name==='studio_due_reviews'?[{...row,box:1}]:name==='studio_my_sessions'?[]:rpc(name,args);
      loadCatalog=async()=>{};
      await go('home');
    });
    await p.getByText('4 bài · 20 câu').waitFor();
    await p.getByText('Đến hạn hôm nay: 1').waitFor();
    await p.getByRole('button',{name:'3 việc của tuần'}).click();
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
    assert.deepEqual(errors,[]);
    console.log('PASS weekly plan, goals, home course counts and mistake review on mobile');
  }finally{await context.close();}
};
