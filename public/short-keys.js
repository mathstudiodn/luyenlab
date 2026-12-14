// A semicolon separates SAT keys without conflicting with a Vietnamese decimal comma.
function shortKey(raw,route){
  const values=String(raw??'').split(';');
  if(route!=='sat'&&values.length!==1)throw new Error('Toán chỉ nhận một đáp án trả lời ngắn.');
  const normalized=values.map(item=>{
    const clean=item.trim().replace(/^\$([^$]+)\$$/,'$1').trim().replace(/^−/,'-');
    const fraction=/^(-?)\\(?:dfrac|tfrac|frac)\{(-?\d+)\}\{(-?\d+)\}$/.exec(clean);
    const key=fraction?(fraction[1]?String(-Number(fraction[2])):fraction[2])+'/'+fraction[3]:clean;
    if(!key||key.length>20||!Number.isFinite(numeric(key)))throw new Error('Mỗi đáp án phải là một số hoặc phân số hữu hạn.');
    return key;
  });
  return [...new Set(normalized)].join('; ');
}

// The Vietnamese format has four cells, with '-' and ',' occupying one cell.
function vnResponse(value){
  return typeof value==='string'&&value.length<=4&&/^-?\d+(?:[,.]\d+)?$/.test(value)&&Number.isFinite(numeric(value))?value:null;
}
function vnPrefix(value){return value.length<=4&&/^-?(?:\d+(?:,\d*)?)?$/.test(value);}
function answerPresence(q,a){
  if(q.type==='tf')return Array.isArray(a)&&a.slice(0,4).some(v=>typeof v==='boolean');
  if(q.type==='essay')return typeof a==='string'?!!a.trim():!!(a&&typeof a==='object'&&(String(a.text||'').trim()||String(a.drive||'').trim()));
  return typeof a==='string'&&!!a.trim();
}
function answerComplete(q,a,route=q.track){
  if(q.type==='tf')return Array.isArray(a)&&a.length===4&&a.every(x=>typeof x==='boolean');
  if(q.type==='short')return !!(route==='sat'?satResponse(a):vnResponse(a));
  if(q.type==='mc')return answerPresence(q,a)&&(!Array.isArray(q.choices)||q.choices.includes(a));
  return answerPresence(q,a);
}
