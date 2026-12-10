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
export async function geminiCall(env,kind,body,{only,timeout=55000}={}){
 const configured=geminiModels(env,kind);
 if(only&&!configured.includes(only))throw Error('Model không thuộc cấu hình.');
 const models=only?[only]:configured;const attempts=[];const started=Date.now();
 for(const model of models){
   const remaining=timeout-(Date.now()-started);
   if(remaining<=0)throw Error('Hết thời gian xử lý Gemini.');
   const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent',{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':env.GEMINI_API_KEY.trim()},body:JSON.stringify(body),signal:AbortSignal.timeout(remaining)});
   attempts.push({model,status:response.status});
   if(response.status!==429||model===models.at(-1))return {response,model,attempts,fallbackUsed:model!==configured[0]};
   console.log(JSON.stringify({service:'tmath-ai',kind,model,status:429,nextModel:models[attempts.length]}));
   try{await response.body?.cancel();}catch{}
 }
}
export function geminiMeta(call){return {model:call.model,attempts:call.attempts,fallbackUsed:call.fallbackUsed};}
