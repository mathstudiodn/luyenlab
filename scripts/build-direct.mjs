import './build.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const config=read('server-config/supabase-public.mjs').replace('export default ','const config=');
const shared=read('functions/_shared/gemini.mjs').replace(/^export /gm,'');
const handlers=[['log-error','logError'],['classify-questions','classify'],['anh-sang-tex','ocr'],['review-question','review'],['content-ai','content'],['ai-status','status']];
const modules=handlers.map(([file,name])=>{const code=read('functions/api/'+file+'.js').replace(/^import .*;\n/gm,'').replace('export async function onRequest','async function onRequest');return 'const '+name+'=(()=>{'+(name==='ocr'?'const supabasePublic=config;\n':'')+code+'\nreturn onRequest;})();';}).join('\n');
const routes=handlers.map(([file,name])=>JSON.stringify('/api/'+file)+':'+name).join(',');
writeFileSync('dist/_worker.js',config+'\n'+shared+'\n'+modules+'\nconst handlers={'+routes+'};\n'+`export default {async fetch(request,env){const path=new URL(request.url).pathname.replace(/\\/$/,'');const handler=handlers[path];if(handler){const r=await handler({request,env});const headers=new Headers(r.headers);headers.set('Cache-Control','private, no-store');headers.set('X-Content-Type-Options','nosniff');headers.set('Referrer-Policy','no-referrer');headers.set('X-Frame-Options','DENY');headers.set('Permissions-Policy','camera=(), microphone=(), geolocation=()');headers.set('Strict-Transport-Security','max-age=31536000');headers.set('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'");return new Response(r.body,{status:r.status,statusText:r.statusText,headers});}if(path.startsWith('/api/'))return Response.json({error:'API not found'},{status:404});return env.ASSETS.fetch(request);}};`);
