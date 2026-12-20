const assert=require('node:assert/strict');
module.exports=async function guideTest(browser,url){
 const page=await browser.newPage();
 try{
  await page.goto(url+'/styleguide/');
  await page.locator('[data-assignment-kind]').selectOption('timed');
  for(const width of [360,1366]){
   await page.setViewportSize({width,height:800});
   for(const route of ['vn','vietmath','sat','hsg']){
    await page.locator('[data-route]').selectOption(route);
    assert.equal(await page.locator('.record-open').count(),1);
    await page.locator('.record-open').click();
    assert.ok(await page.locator('.record-body').isVisible());
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   }
   await page.locator('[data-route]').selectOption('');
   const boxes=await page.locator(".bank-filters select").evaluateAll(fields=>fields.map(f=>f.getBoundingClientRect().top));
   if(width>=768)assert.equal(boxes[0],boxes[1]);
   await page.mouse.move(0,0);
   if(process.env.UI_SNAPSHOTS)await page.screenshot({path:process.env.UI_SNAPSHOTS+'/guide-'+width+'.png',fullPage:true});
  }
 }finally{await page.close();}
};
