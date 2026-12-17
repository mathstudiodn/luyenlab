// Strictly structured locations. Never log request bodies, URLs, error messages or headers.
let bucket=-1,count=0;
export async function onRequest({request,env}){
  const reply=status=>new Response(null,{status,headers:{'Cache-Control':'no-store'}});
  if(request.method!=='POST')return reply(405);
  if(request.headers.get('origin')!==new URL(request.url).origin)return reply(403);
  if(request.headers.get('content-type')!=='application/json')return reply(415);
  const minute=Math.floor(Date.now()/60000);
  if(bucket!==minute){bucket=minute;count=0;}
  if(++count>30)return reply(429);
  if(env.ERROR_LIMITER&&!(await env.ERROR_LIMITER.limit({key:'tmath-errors'})).success)return reply(429);
  const size=Number(request.headers.get('content-length'));
  if(!(size>0&&size<=1024))return reply(413);
  const data=await request.json().catch(()=>null);
  if(!data||Object.keys(data).sort().join()!=='build,path,stack'||
     typeof data.build!=='string'||!/^[0-9a-f]{16}$/.test(data.build)||
     !['/','/thpt','/sat','/vietmath','/hoc-sinh','/admin','/analytics','/exams','/teacher','/questions','/practice','/student'].includes(data.path)||
     !Array.isArray(data.stack)||!data.stack.length||data.stack.length>6||
     !data.stack.every(frame=>typeof frame==='string'&&/^(student|admin|study):[0-9]{1,7}:[0-9]{1,7}$/.test(frame)))return reply(400);
  if(env.ERROR_LOGGING==='true')console.warn(JSON.stringify({build:data.build,path:data.path,stack:data.stack}));
  return reply(204);
}
