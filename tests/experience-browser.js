// No live accounts or external requests. CI budget is a local lab check.
const assert=require('node:assert/strict');
const fs=require('node:fs');
module.exports=async function experience(browser,url){
  fs.mkdirSync('test-results',{recursive:true});
  const context=await browser.newContext({serviceWorkers:'block',reducedMotion:'reduce'});
  await context.route(/^https:/,route=>route.abort());
  const page=await context.newPage();
  page.setDefaultTimeout(7000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    new PerformanceObserver(entries=>{window.lastPaint=entries.getEntries().at(-1).startTime;})
      .observe({type:'largest-contentful-paint',buffered:true});
  });
  const times=[];
  for(const [width,height] of [[360,640],[390,844],[844,390],[768,1024],[1366,768],[1920,1080]]){
    await page.setViewportSize({width,height});
    await page.goto(url);
    await page.locator('.hero').waitFor();
    await page.waitForFunction(()=>window.lastPaint>0);
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForTimeout(300);
    const target='test-results/home-'+width+'.png';
    const first=await page.screenshot({path:target,animations:'disabled'});
    assert.ok(first.length>4000);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'overflow at '+width);
    times.push(await page.evaluate(()=>window.lastPaint));
    await page.locator('footer [data-go=privacy]').click();
    await page.locator('#privacy-status').waitFor({state:'attached'});
    assert.equal(await page.locator('[data-go=privacy-export]').count(),0);
    assert.equal(new URL(page.url()).pathname,'/quyen-rieng-tu');
  }
  console.log('Local LCP (ms)',times);
  assert.ok(Math.max(...times)<=2500,'Home LCP exceeds 2500 ms');
  assert.deepEqual(errors,[]);
  await context.close();
};
