const assert=require('node:assert/strict');
module.exports=async function recovery(browser,url){
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true});
 p.setDefaultTimeout(10000);
 try{
  await p.route(/^https:.*supabase.co/,r=>r.fulfill({json:[]}));
  await p.goto(url+'/admin');
  await p.locator('#login').waitFor();
  await p.evaluate(async()=>{
   window.TMATH_ADMIN_ASSET='/assets/admin.0000000000000000.js';
   window.TMATH_LEARNING_ASSET='/assets/learning.0000000000000000.js';
   adminStatus=async()=>true;
   loadCatalog=async()=>{};
   loadBank=async()=>{};
   await openAdmin();
  });
  await p.locator('.ws-shell').waitFor();
  await p.evaluate(async()=>{loadBank=async()=>{throw Error()};await openAdmin()});
  assert.match(await p.locator('[role=alert]').first().innerText(),/tải danh sách câu hỏi/);
  await p.evaluate(()=>{loadBank=async()=>{};});
  await p.locator('[data-go=admin]').filter({hasText:'Thử lại'}).click();
  await p.locator('.ws-shell').waitFor();
  await p.evaluate(async()=>{adminStatus=async()=>{throw Error()};await openAdmin()});
  assert.match(await p.locator('[role=alert]').first().innerText(),/xác minh quyền/);
  assert.equal(await p.locator('.ws-shell').count(),0);
  // A tab left open across deployments must not mix incompatible bundles.
  await p.reload();
  await p.locator('#login').waitFor();
  await p.evaluate(()=>{
   document.querySelector('meta[name=tmath-build]').content='8.3.1 0000000000000000';
   window.TMATH_ADMIN_ASSET='/assets/admin.0000000000000000.js';
   adminStatus=async()=>true;
   void openAdmin();
  });
  await p.waitForURL(/tmath-update=[a-f0-9]{16}/);
  await p.locator('#login').waitFor();
  console.log('PASS teacher stale asset recovery, retry and permission failure');
 }finally{await p.close();}
};
