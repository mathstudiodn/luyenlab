import fs from 'node:fs';
import assert from 'node:assert/strict';
const {onRequest}=await import('data:text/javascript;base64,'+fs.readFileSync('functions/api/log-error.js').toString('base64'));
const data={path:'/thpt',stack:['student:1:43'],build:'a'.repeat(16)};
async function send(payload){
  const body=JSON.stringify(payload);
  return (await onRequest({env:{},request:new Request('https://example.test/api/log-error',{method:'POST',body,headers:{origin:'https://example.test','content-type':'application/json','content-length':String(Buffer.byteLength(body))}})})).status;
}
assert.equal(await send(data),204);
for(const changes of [{path:'/thpt?token=123'},{name:'Test'},{token:1},{answer:2},{stack:['Error: private text']}]){
  assert.equal(await send({...data,...changes}),400);
}
for(let i=0;i<30;i++)await send(data);
assert.equal(await send(data),429);
