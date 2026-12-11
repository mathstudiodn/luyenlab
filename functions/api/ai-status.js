import config from '../../server-config/supabase-public.mjs';
import {aiKinds,geminiModels,geminiCall,geminiMeta,geminiError} from '../_shared/gemini.mjs';
const reply=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function onRequest({request,env}){
 const token=request.headers.get('authorization')||'';
 if(!/^Bearer \S+$/i.test(token))return reply(401,{error:'Đăng nhập Admin.'});
 try{
 const auth=await fetch(new URL('/rest/v1/rpc/studio_is_admin',config.url),{method:'POST',headers:{authorization:token,apikey:config.key,'content-type':'application/json'},body:'{}',signal:AbortSignal.timeout(8000)});
 if(!auth.ok||await auth.json()!==true)return reply(403,{error:'Không có quyền Admin.'});
 const configured=Object.fromEntries(aiKinds.map(k=>{try{return [k,{models:geminiModels(env,k)}];}catch(e){return [k,{error:e.message,models:[]}];}}));
 if(request.method==='GET')return reply(200,{version:'7.4',configured,keyReady:!!env.GEMINI_API_KEY?.trim()});
 if(request.method!=='POST')return reply(405,{error:'GET hoặc POST.'});
 if(!env.GEMINI_API_KEY?.trim())return reply(503,{error:'Thiếu GEMINI_API_KEY.'});
 const {kind,model,action}=await request.json();
 if(action==='discover'){
 const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000',{headers:{'x-goog-api-key':env.GEMINI_API_KEY.trim()},signal:AbortSignal.timeout(10000)});
 if(!r.ok)return reply(424,{error:'Gemini models.list HTTP '+r.status});
 const data=await r.json();return reply(200,{models:(data.models||[]).filter(m=>m.supportedGenerationMethods?.includes('generateContent')).map(m=>({id:m.name.replace(/^models\//,''),name:m.displayName})),partial:!!data.nextPageToken});
 }
 if(!aiKinds.includes(kind)||!configured[kind].models.includes(model))return reply(400,{error:'Chọn model đã cấu hình.'});
 const parts=[{text:'Reply with JSON {"ok":true} if you can process the input.'}];
 // Probe actual PDF/image input, not merely text connectivity.
 if(kind==='pdf')parts.push({inlineData:{mimeType:'application/pdf',data:tinyPdf()}});
 if(kind==='ocr')parts.push({inlineData:{mimeType:'image/png',data:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRuoAAAAASUVORK5CYII='}});
 const call=await geminiCall(env,kind,{contents:[{parts}],generationConfig:{responseMimeType:'application/json'}},{only:model});
 if(!call.response.ok)return reply(call.response.status===429?429:424,{error:geminiError(call),...geminiMeta(call)});
 const c=(await call.response.json()).candidates?.[0];const output=c?.content?.parts?.filter(p=>!p.thought).map(p=>p.text||'').join('');
 if(!output)return reply(422,{error:'Gemini không trả nội dung.',...geminiMeta(call)});
 return reply(200,{ok:true,...geminiMeta(call)});
 }catch(e){return reply(503,{error:'Không kiểm tra được kết nối: '+e.message});}
}
function tinyPdf(){
 const stream='BT /F1 18 Tf 20 80 Td (TMATH TEST) Tj ET';
 const objs=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 120] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream'];
 let pdf='%PDF-1.4\n';const positions=[0];objs.forEach((obj,i)=>{positions.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';});const offset=pdf.length;pdf+='xref\n0 6\n0000000000 65535 f \n'+positions.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+offset+'\n%%EOF\n';return btoa(pdf);
}
