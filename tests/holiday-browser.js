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
  await brand.locator('img[alt*="Quốc khánh"]').waitFor();
  assert.ok(await brand.locator('.brand-name').isHidden());
  assert.ok(await p.locator("#season-paper").count());
  assert.match(await brand.locator("img").evaluate(el=>getComputedStyle(el).filter),/season-paper/);
  await p.emulateMedia({colorScheme:"dark"});
  const filter=await brand.locator("img").evaluate(el=>getComputedStyle(el).filter);
  assert.match(filter,/season-word/);
  assert.doesNotMatch(filter,/drop-shadow/);
  for(const width of [360,1366]){
   await p.setViewportSize({width,height:780});
   assert.ok(await p.locator('header').first().evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  }
  await p.clock.setFixedTime(new Date('2026-09-02T17:00:00Z'));
  await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  assert.ok(await brand.locator('.brand-name').isVisible());
  assert.match(await brand.locator('img').getAttribute('src'),/tmath.*svg/);
 }finally{await p.close()}
};
