function splitSource(text){
  const q=text.trim();
  const tag=/^\[([^\[\]\r\n]+)\]\s*/u.exec(q);
  if(!tag||!tag[1].trim())return {source:'',q};
  return {source:tag[1].trim(),q:q.slice(tag[0].length)};
}
function searchText(text){
  return String(text??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/đ/g,'d').replace(/\s+/g,' ').trim();
}
const bankOrder={key:'date',direction:'desc'};
const dateLabel=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'medium',timeZone:'Asia/Ho_Chi_Minh'});
function sortBankRows(rows,leaves,order){
  const leafRank=new Map(leaves.map((l,i)=>[l.id,i]));
  const chapterKey=q=>JSON.stringify([q.track,q.grade??null,q.topic]);
  const chapterRank=new Map([...new Set(leaves.map(chapterKey))].map((k,i)=>[k,i]));
  const compareText=new Intl.Collator('vi',{numeric:true,sensitivity:'base'}).compare;
  function compare(a,b){
    if(order.key==='date')return Date.parse(a.created_at)-Date.parse(b.created_at);
    const rank=q=>order.key==='grade'?(q.track==='sat'?100:Number(q.grade)):order.key==='chapter'?chapterRank.get(chapterKey(q)):leafRank.get(q.catalog_id);
    return (rank(a)??1e9)-(rank(b)??1e9)||compareText(order.key==='grade'?'':a.topic,order.key==='grade'?'':b.topic);
  }
  return rows.sort((a,b)=>(order.direction==='asc'?1:-1)*compare(a,b)||Date.parse(b.created_at)-Date.parse(a.created_at)||compareText(a.id,b.id));
}

// The classification prefix follows the current catalog; the UUID suffix is permanent.
function internalQuestionId(q,leaf){
  const words=value=>searchText(value).match(/[a-z0-9]+/g)||[];
  function part(name,pattern,fallback){
    const tokens=words(name),number=pattern.exec(tokens.join(' '));
    return number?number[1].toUpperCase():tokens.map(t=>/^\d+$/.test(t)?t:t[0]).join('').toUpperCase()||fallback;
  }
  const topic=part(leaf?.topic||q.topic,/^chuong ([ivxlcdm]+|\d+)\b/,'0');
  const lesson=part(leaf?.name,/^bai (\d+)\b/,'0');
  const suffix=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(q.id)
    ?BigInt('0x'+q.id.replaceAll('-','')).toString(36).toUpperCase():q.id;
  return [q.track==='sat'?'SAT':'L'+q.grade,(q.track==='sat'?'D':'C')+topic,
    (q.track==='sat'?'S':'B')+lesson,({mc:'MC',tf:'TF',short:'SA',essay:'ES'})[q.type],
    ({Easy:'E',Medium:'M',Hard:'H'})[q.difficulty],suffix].join('-');
}
