const assert=require('node:assert/strict');
module.exports=async function hsgBrowser(browser,url){
 const p=await browser.newPage({viewport:{width:390,height:844}});
 p.setDefaultTimeout(6000);
 try{
  await p.route(/^https:/,r=>r.fulfill({json:[]}));
  await p.goto(url);
  await p.locator('.hero').waitFor();
  const fixture=[{id:'chapter',grade:10,name:'Chương I',lessons:[{id:'lesson',name:'Mệnh đề',source_id:'vn-id'}]}];
  await p.evaluate(rows=>{hsgCatalog=async()=>rows;},fixture);
  assert.equal(await p.locator('.tracks.routes article').count(),4);
  await p.locator('[data-go=hsg]').click();
  await p.locator('#hsg-outline summary').click();
  assert.equal(await p.locator('#hsg-outline li').innerText(),'Mệnh đề');
  assert.equal(await p.locator('#hsg-outline button').count(),0);
  await p.evaluate(async()=>{isAdmin=true;await hsgPage()});
  await p.locator('#hsg-outline summary').first().click();
  assert.equal(await p.locator('[data-rename]').count(),2);
  console.log('PASS HSG route, public catalog and teacher controls');
 }finally{await p.close();}
};
