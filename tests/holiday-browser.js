const assert=require('node:assert/strict');
module.exports=async function checkBrand(browser,url){
 const p=await browser.newPage({viewport:{width:360,height:780}});
 try{
  await p.route(/^https:/,r=>r.fulfill({json:[]}));
  await p.route("**/*.css",r=>r.abort());
  await p.clock.setFixedTime(new Date('2026-09-02'));
  await p.goto(url);
  const brand=p.locator('header .brand');
  assert.equal(await p.locator(".hero").first().evaluate(el=>getComputedStyle(el).display),"grid");
  await brand.locator("img").evaluate(img=>img.decode());
  const banner=p.locator('.season-banner[alt*="Quốc khánh"]');
  await banner.evaluate(img=>img.decode());
  assert.match(await brand.locator('img').getAttribute('src'),/tmath.*svg/);
  assert.ok((await banner.boundingBox()).height>=96);
  assert.ok(await brand.locator('.brand-name').isVisible());
  assert.equal(await brand.locator("img").evaluate(el=>getComputedStyle(el).filter),"none");
  await p.emulateMedia({colorScheme:"dark"});
  const filter=await banner.evaluate(el=>getComputedStyle(el).filter);
  assert.match(filter,/season-word/);
  assert.doesNotMatch(filter,/drop-shadow/);
  for(const width of [360,375,768,1024,1440]){
   await p.setViewportSize({width,height:780});
   const left=await p.evaluate(()=>['body>header','main','body>footer'].map(selector=>{
    const node=document.querySelector(selector);
    return Math.round(node.getBoundingClientRect().left+parseFloat(getComputedStyle(node).paddingLeft));
   }));
   assert.equal(new Set(left).size,1,'aligned at '+width+'px '+left);
   assert.ok(await p.locator('header').first().evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  }
  await p.clock.setFixedTime(new Date('2026-09-02T17:00:00Z'));
  await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  assert.equal(await p.locator('.season-banner').count(),0);
  assert.ok(await brand.locator('.brand-name').isVisible());
  assert.match(await brand.locator('img').getAttribute('src'),/tmath.*svg/);
 }finally{await p.close()}
};
