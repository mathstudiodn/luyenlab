const assert=require('node:assert/strict');
module.exports=async function skillBrowser(browser,url){
  const context=await browser.newContext({viewport:{width:360,height:640}});
  try{
    const p=await context.newPage();
    p.setDefaultTimeout(8000);
    await p.route(/^https:/,r=>r.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:'[]'}));
    await p.goto(url);
    await p.locator('.hero.study').waitFor();
    await p.evaluate(async()=>{
      studentSession={id:'sample',token:'mock'};
      loadCatalog=async()=>{};
      const domains=new Map();
      for(const leaf of catalogLeaves())if(leaf.track==='vn'&&!domains.has(leaf.topic))domains.set(leaf.topic,leaf.id);
      const rows=[...domains.values()].slice(0,3).flatMap((id,i)=>Array.from({length:10},(_,j)=>({
        skill_id:id,track:'vn',correct:j<i+6,mode:'free',active_ms:60000,answered_at:new Date().toISOString()
      })));
      studentRpc=async name=>name==='studio_my_answers'?rows:[];
      await go('skills');
    });
    await p.locator('.sk-list').waitFor();
    assert.deepEqual(await p.locator('.sk-cards strong').allTextContents(),['70%','30','0.50 h','1']);
    assert.deepEqual(await p.locator('.sk-radar td').allTextContents(),['60%','70%','80%']);
    assert.equal(await p.locator('.sk-radar svg').count(),1);
    for(const [width,height] of [[360,640],[390,844],[844,390],[768,1024],[1366,768],[1920,1080],[2560,1440]]){
      await p.setViewportSize({width,height});
      const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      assert.ok(overflow<=1,'Skills overflow '+overflow+'px at '+width);
      if(width<=390)assert.equal(await p.locator('.sk-list tbody tr').first().evaluate(row=>getComputedStyle(row).display),'block');
    }
    await p.selectOption('#skill-results select','sat');
    await p.click('.sk-demo');
    assert.match(await p.locator('.sk-view h3').textContent(),/minh họa|Demo/);
    assert.equal(await p.locator('.sk-view [data-train]').count(),0);
    await p.selectOption('#skill-results select','vn');
    const result=await p.evaluate(async()=>{
      const leaf=catalogLeaves().find(l=>l.track==='vn');
      const sample=Array.from({length:10},(_,i)=>({id:'new-'+i,track:'vn',grade:leaf.grade,topic:leaf.topic,catalog_id:leaf.id,difficulty:'Easy',type:'mc',q:'Q',choices:['A','B','C','D'],answer:'A'}));
      loadBank=async()=>{bank=sample;};
      v81Register=async()=>{};
      await trainSkill(leaf.id,'vn','test');
      return [run?.mode,run?.questions.length,run?.skillCheck?.eligible];
    });
    assert.deepEqual(result,['quick',8,true]);
    console.log('PASS skill dashboard across seven viewports, sample isolation and fresh test');
  }finally{await context.close();}
};
