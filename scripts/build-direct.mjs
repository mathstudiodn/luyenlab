import './build.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const config=read('server-config/supabase-public.mjs').replace('export default ','const config=');
const shared=read('functions/_shared/gemini.mjs').replace(/^export /gm,'');
const handlers=[['classify-questions','classify'],['anh-sang-tex','ocr'],['review-question','review'],['content-ai','content'],['ai-status','status']];
const modules=handlers.map(([file,name])=>{const code=read('functions/api/'+file+'.js').replace(/^import .*;\n/gm,'').replace('export async function onRequest','async function onRequest');return 'const '+name+'=(()=>{'+(name==='ocr'?'const supabasePublic=config;\n':'')+code+'\nreturn onRequest;})();';}).join('\n');
const routes=handlers.map(([file,name])=>JSON.stringify('/api/'+file)+':'+name).join(',');
writeFileSync('dist/_worker.js',config+'\n'+shared+'\n'+modules+'\nconst handlers={'+routes+'};\n'+`export default {async fetch(request,env){const path=new URL(request.url).pathname.replace(/\\/$/,'');const handler=handlers[path];if(handler)return handler({request,env});if(path.startsWith('/api/'))return Response.json({error:'API not found'},{status:404});return env.ASSETS.fetch(request);}};`);
