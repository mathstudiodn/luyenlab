import './build.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
const config=readFileSync('server-config/supabase-public.mjs','utf8').replace('export default ','const config=');
const classify=readFileSync('functions/api/classify-questions.js','utf8').replace(/^import .*;\n/,'').replace('export async function onRequest','async function onRequest');
const ocr=readFileSync('functions/api/anh-sang-tex.js','utf8').replace(/^import .*;\n/,'const supabasePublic=config;\n').replace('export async function onRequest','async function onRequest');
const review=readFileSync('functions/api/review-question.js','utf8').replace(/^import .*;\n/,'').replace('export async function onRequest','async function onRequest');
const content=readFileSync('functions/api/content-ai.js','utf8').replace(/^import .*;\n/,'').replace('export async function onRequest','async function onRequest');
writeFileSync('dist/_worker.js',config+'\nconst classify=(()=>{'+classify+'\nreturn onRequest;})();\nconst ocr=(()=>{'+ocr+'\nreturn onRequest;})();\nconst review=(()=>{'+review+'\nreturn onRequest;})();\nconst content=(()=>{'+content+'\nreturn onRequest;})();\n'+`export default {async fetch(request,env){const path=new URL(request.url).pathname.replace(/\\/$/,'');const handler=path==='/api/classify-questions'?classify:path==='/api/anh-sang-tex'?ocr:path==='/api/review-question'?review:path==='/api/content-ai'?content:null;if(handler)return handler({request,env});if(path.startsWith('/api/'))return Response.json({error:'API not found'},{status:404});return env.ASSETS.fetch(request);}};`);
