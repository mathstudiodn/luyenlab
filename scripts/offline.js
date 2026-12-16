// Build injects the exact asset list. Never cache API traffic or user records.
const cacheName='tmath-shell-'+BUILD_ID;
const shell=new Set(SHELL_PATHS);
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    const home=await fetch('/',{cache:'reload'});
    if(!home.ok||!(await home.clone().text()).includes(BUILD_ID))throw Error('Shell version mismatch');
    await cache.addAll([...shell]);
    await cache.put('/',home);
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys()){
      if(key.startsWith('tmath-shell-')&&key!==cacheName)await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  const url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==location.origin||url.search)return;
  const home=request.mode==='navigate'&&['/','/index.html'].includes(url.pathname);
  if(!home&&!shell.has(url.pathname))return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    if(!home&&url.pathname!=='/config.js'){
      const hit=await cache.match(request);
      if(hit)return hit;
    }
    try{return await fetch(request);}
    catch(error){
      const stored=await cache.match(home?'/':request);
      if(stored)return stored;
      throw error;
    }
  })());
});
