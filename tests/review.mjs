import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync('functions/api/review-question.js','utf8').replace(/^import .*;\n/,"const config={url:'https://example.invalid',key:'test'};\n");
const shared=readFileSync('functions/_shared/gemini.mjs','utf8').replace(/^export /gm,'');
const {onRequest}=await import('data:text/javascript;base64,'+Buffer.from(shared+'\n'+src.replace(/^import .*;\n/gm,'')).toString('base64'));
let admin=true,calls=0;
globalThis.fetch=async(url,opts)=>{
 if(String(url).includes('studio_is_admin'))return Response.json(admin);
 if(String(url).includes('studio_questions'))return Response.json([{q:'2+2?',why:'4',answer:'4'}]);
 calls++;assert.equal(opts.headers['x-goog-api-key'],'secret');return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:'Đáp án phù hợp.'}]}}]});
};
const call=(auth=true,model='gemini-2.5-flash')=>onRequest({request:new Request('https://example.invalid/api/review-question',{method:'POST',headers:auth?{authorization:'Bearer test'}:{},body:JSON.stringify({id:'12345678-1234-1234-1234-123456789abc'})}),env:{GEMINI_API_KEY:'secret',GEMINI_MODEL:model}});
assert.equal((await call(false)).status,401);
admin=false;assert.equal((await call()).status,403);admin=true;
assert.equal((await call(true,'Gemini 3.8 Live')).status,400);assert.equal(calls,0);
assert.equal((await (await call()).json()).review,'Đáp án phù hợp.');assert.equal(calls,1);
console.log('PASS: review API authorization, model validation, response');
