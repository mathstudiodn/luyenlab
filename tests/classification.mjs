import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// Load Pages ESM without changing existing project module conventions.
const source=readFileSync(new URL('../functions/api/classify-questions.js',import.meta.url),'utf8').replace("import config from '../../server-config/supabase-public.mjs';","const config={url:'https://example.invalid',key:'test'};");
const shared=readFileSync('functions/_shared/gemini.mjs','utf8').replace(/^export /gm,'');
const {onRequest}=await import('data:text/javascript;base64,'+Buffer.from(shared+'\n'+source.replace(/^import .*;\n/gm,'')).toString('base64'));
const tree={grades:[{grade:12,chapters:[{name:'Tích phân',lessons:[{id:'vn1',name:'Diện tích'}]}]}],domains:[{name:'Algebra',skills:[{id:'sat1',name:'Linear equations'}]}]};
let admin=true, calls=0, results=[];
globalThis.fetch=async (url,opts)=>{
  if(String(url).includes('studio_is_admin'))return Response.json(admin);
  if(String(url).includes('studio_catalog'))return Response.json([{tree,revision:3}]);
  calls++;assert.equal(opts.headers['x-goog-api-key'],'test-secret');
  return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(results)}]}}]});
};
const call=(questions,revision=3,auth=true)=>onRequest({request:new Request('https://local/api/classify-questions',{method:'POST',headers:auth?{authorization:'Bearer test'}:{},body:JSON.stringify({questions,revision})}),env:{GEMINI_API_KEY:'test-secret'}});
assert.equal((await call([],3,false)).status,401);
admin=false;assert.equal((await call([{q:'x'}])).status,403);assert.equal(calls,0);admin=true;
assert.equal((await call([{q:'x'}],2)).status,409);assert.equal(calls,0);
results=[{i:0,id:'sat1',type:'mc',difficulty:'Hard',confidence:.9,reason:'test'},{i:1,id:'sat1',type:'mc',difficulty:'Easy',confidence:.7,reason:'wrong route'},{i:2,id:'bogus',type:'short',difficulty:'nonsense',confidence:2,reason:'bad id'}];
const response=await call([{q:'x',type:'short',difficulty:'Medium'},{q:'x',track:'vn',type:'tf'},{q:'x'}]);assert.equal(response.status,200);const {results:r}=await response.json();assert.equal(r[0].id,'sat1');assert.equal(r[0].type,'short');assert.equal(r[0].difficulty,'Medium');assert.equal(r[1].id,'');assert.equal(r[1].type,'tf');assert.equal(r[2].id,'');assert.equal(r[2].difficulty,'');assert.equal(r[2].confidence,1);
console.log('PASS: authentication, catalog revision, locked fields, forbidden route, invalid IDs, invalid difficulty');
const originalFetch=globalThis.fetch;
globalThis.fetch=async (url,opts)=>String(url).includes('googleapis.com')?Response.json({error:{status:'NOT_FOUND'}},{status:404}):originalFetch(url,opts);
const failed=await call([{q:'x'}]);assert.equal(failed.status,424);assert.equal((await failed.json()).upstreamStatus,404);
const probe=()=>onRequest({request:new Request('https://local/api/classify-questions?probe=1',{headers:{authorization:'Bearer test'}}),env:{GEMINI_API_KEY:'test-secret'}});
assert.equal((await probe()).status,424);
globalThis.fetch=async (url,opts)=>String(url).includes('googleapis.com')?Response.json({candidates:[{content:{parts:[{text:'OK'}]}}]}):originalFetch(url,opts);
assert.equal((await (await probe()).json()).probe,true);
console.log('PASS: upstream status and real probe');
