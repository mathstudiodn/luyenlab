const kinds=['classify','translate','pdf','ocr','review'];
export const aiKinds=kinds;
const defaults={classify:'gemini-3.5-flash-lite',translate:'gemini-3.5-flash-lite',pdf:'gemini-3.8-flash',ocr:'gemini-3.8-flash',review:'gemini-3.8-flash'};
const backups={classify:'gemini-3.1-flash-lite',translate:'gemini-3.1-flash-lite',pdf:'gemini-4-hydrogen',ocr:'gemini-4-hydrogen',review:'gemini-4-hydrogen'};
export function geminiModels(env,kind){
 if(!kinds.includes(kind))throw Error('Unknown AI function');
 const key='GEMINI_'+kind.toUpperCase();
 const primary=(env[key+'_MODEL']||env.GEMINI_MODEL||defaults[kind]).trim().replace(/^models\//,'');
 const fallback=(env[key+'_FALLBACK_MODEL']||env.GEMINI_FALLBACK_MODEL||backups[kind]).trim();
 const models=[primary,...(fallback.toLowerCase()==='none'?[]:fallback.split(',').map(x=>x.trim().replace(/^models\//,'')).filter(Boolean))];
 if(models.some(x=>!/^gemini-[a-z0-9.-]+$/.test(x)||/(live|tts|embedding|image|native-audio)/.test(x)))throw Error('Model ID không hợp lệ cho generateContent. Không dùng Live/TTS/Image.');
 return [...new Set(models)].slice(0,3);
}
const retryable=new Set([404,408,429,500,502,503,504]);
const cooldown=new Map();
export async function geminiCall(env,kind,body,{only,timeout=55000}={}){
 const configured=geminiModels(env,kind);
 if(only&&!configured.includes(only))throw Error('Model không thuộc cấu hình.');
 const models=only?[only]:configured;const attempts=[];const started=Date.now();
 let last;
 const active=models.filter(m=>only||!(cooldown.get(m)>Date.now()));
 for(const [i,model] of (active.length?active:models).entries()){
   const remaining=timeout-(Date.now()-started);
   if(remaining<=0)break;
   let response;
   try{response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent',{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':env.GEMINI_API_KEY.trim()},body:JSON.stringify(body),signal:AbortSignal.timeout(Math.max(1, Math.min(remaining,only?remaining:Math.floor(remaining/Math.max(1,(active.length||models.length)-i)))))});}
   catch(e){response=Response.json({error:{status:e.name==='TimeoutError'?'DEADLINE_EXCEEDED':'NETWORK_ERROR'}},{status:504});}
   let code='',type=response.headers.get('content-type')||'';
   if(!response.ok&&type.includes('json'))try{code=String((await response.clone().json())?.error?.status||'').replace(/[^A-Z_]/g,'').slice(0,60);}catch{}
   attempts.push({model,status:response.status,code});
   last={response,model,attempts,fallbackUsed:model!==configured[0],upstreamStatus:response.status,upstreamCode:code,upstreamType:type};
   console.log(JSON.stringify({service:'tmath-ai',kind,model,status:response.status,code}));
   if(response.ok||!retryable.has(response.status)||only)return last;
   if(response.status>=500)cooldown.set(model,Date.now()+15000);
 }
 return last||{response:Response.json({error:{status:'DEADLINE_EXCEEDED'}},{status:504}),model:models[0],attempts,upstreamStatus:504,upstreamCode:'DEADLINE_EXCEEDED'};
}
export function geminiMeta(call){return {model:call.model,attempts:call.attempts,fallbackUsed:call.fallbackUsed,upstreamStatus:call.upstreamStatus,upstreamCode:call.upstreamCode,upstreamType:call.upstreamType};}
export function geminiError(call){return 'Gemini HTTP '+call.response.status+(call.upstreamCode?' '+call.upstreamCode:'')+' ('+call.model+'; '+(call.upstreamType||'unknown')+')';}
