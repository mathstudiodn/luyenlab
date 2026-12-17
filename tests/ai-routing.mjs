import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {geminiModels,geminiCall,aiKinds} from '../functions/_shared/gemini.mjs';
const env={GEMINI_API_KEY:'secret',GEMINI_MODEL:'gemini-global',GEMINI_FALLBACK_MODEL:'gemini-backup'};
for(const k of aiKinds){env['GEMINI_'+k.toUpperCase()+'_MODEL']='gemini-'+k;env['GEMINI_'+k.toUpperCase()+'_FALLBACK_MODEL']='gemini-'+k+'-backup';}
assert.deepEqual(geminiModels(env,'pdf'),['gemini-pdf','gemini-pdf-backup']);
assert.deepEqual(geminiModels({...env,GEMINI_PDF_FALLBACK_MODEL:'gemini-pdf, gemini-pdf-backup, gemini-pdf-backup'},'pdf'),['gemini-pdf','gemini-pdf-backup']);
assert.deepEqual(geminiModels({...env,GEMINI_PDF_FALLBACK_MODEL:'none'},'pdf'),['gemini-pdf']);
assert.throws(()=>geminiModels({...env,GEMINI_PDF_MODEL:'Gemini 3.8 Live'},'pdf'));
let hits=[],statuses=[429,200],admin=true;
const tree={grades:[],domains:[]};
globalThis.fetch=async(url,opts)=>{
 const u=String(url);
 if(u.includes('studio_is_admin'))return Response.json(admin);
 if(u.includes('studio_catalog'))return Response.json([{tree,revision:1}]);
 if(u.includes('studio_questions'))return Response.json([{q:'2+2?',why:'',answer:'4'}]);
 const model=u.match(/models\/([^:]+):/)[1];const body=JSON.parse(opts.body);
 hits.push({model,body});assert.equal(opts.headers['x-goog-api-key'],'secret');
 const status=statuses.shift()??200;
 return Response.json(status===200?{candidates:[{finishReason:'STOP',content:{parts:[{text:model.includes('classify')?'[]':'{"ok":true}'}]}}]}:{error:{status:'RESOURCE_EXHAUSTED'}},{status});
};
let call=await geminiCall(env,'pdf',{contents:[]});assert.equal(call.model,'gemini-pdf-backup');assert.equal(call.fallbackUsed,true);assert.deepEqual(call.attempts.map(x=>x.status),[429,200]);
statuses=[429,429];call=await geminiCall(env,'pdf',{});assert.equal(call.response.status,429);
hits=[];statuses=[400,200];call=await geminiCall(env,'pdf',{});assert.equal(call.response.status,400);assert.equal(hits.length,1);
const worker=(await import('data:text/javascript;base64,'+Buffer.from(readFileSync('dist/_worker.js','utf8')).toString('base64'))).default;
const req=(path,body,headers={})=>worker.fetch(new Request('https://test'+path,{method:body===undefined?'GET':'POST',headers:{authorization:'Bearer token','content-type':'application/json',...headers},...(body===undefined?{}:{body:typeof body==='string'?body:JSON.stringify(body)})}),env);
hits=[];
assert.equal((await req('/api/content-ai',{mode:'translate',question:{q:'test'}})).status,400);
assert.equal(hits.length,0);
const cases=[
 ['classify','/api/classify-questions',{questions:[{q:'test'}],revision:1}],
 ['pdf','/api/content-ai',{mode:'pdf',pdf:'JVBERg=='}],
 ['ocr','/api/anh-sang-tex','test',{'content-type':'image/png'}],
 ['review','/api/review-question',{id:'12345678-1234-1234-1234-123456789abc'}]
];
for(const [kind,path,body,headers] of cases){hits=[];statuses=[429,200];const r=await req(path,body,headers);assert.equal(r.status,200);const data=await r.json();assert.equal(data.model,'gemini-'+kind+'-backup');assert.equal(data.fallbackUsed,true);assert.deepEqual(hits.map(x=>x.model),['gemini-'+kind,'gemini-'+kind+'-backup']);}
hits=[];statuses=[];const config=await (await req('/api/ai-status')).json();assert.equal(config.version,'8.2');assert.equal(hits.length,0);assert.equal(config.configured.pdf.models[0],'gemini-pdf');
for(const k of aiKinds){hits=[];statuses=[200];const r=await req('/api/ai-status',{kind:k,model:'gemini-'+k+'-backup'});assert.equal(r.status,200);assert.deepEqual(hits.map(x=>x.model),['gemini-'+k+'-backup']);if(k==='pdf'||k==='ocr')assert.equal(hits[0].body.contents[0].parts[1].inlineData.mimeType,k==='pdf'?'application/pdf':'image/png');}
hits=[];statuses=[429,200];assert.equal((await req('/api/ai-status',{kind:'pdf',model:'gemini-pdf'})).status,429);assert.equal(hits.length,1);
assert.equal((await req('/api/ai-status',{kind:'pdf',model:'gemini-unknown'})).status,400);
admin=false;hits=[];assert.equal((await req('/api/ai-status')).status,403);assert.equal(hits.length,0);
hits=[];statuses=[503,200];call=await geminiCall({...env,GEMINI_PDF_MODEL:'gemini-transient',GEMINI_PDF_FALLBACK_MODEL:'gemini-transient-backup'},'pdf',{});assert.equal(call.model,'gemini-transient-backup');assert.equal(call.attempts[0].status,503);
hits=[];statuses=[404,200];call=await geminiCall({...env,GEMINI_PDF_MODEL:'gemini-missing',GEMINI_PDF_FALLBACK_MODEL:'gemini-valid'},'pdf',{});assert.equal(call.model,'gemini-valid');
console.log('PASS: four routes, primary/fallback, exhausted quota, no fallback for 400, independent probes, PDF/image payloads, admin access, direct worker');
