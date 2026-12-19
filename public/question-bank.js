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
  return [q.track==='sat'?'SAT':(q.track==='hsg'?'HSG-L':'L')+q.grade,(q.track==='sat'?'D':'C')+topic,
    (q.track==='sat'?'S':'B')+lesson,({mc:'MC',tf:'TF',short:'SA',essay:'ES'})[q.type],
    ({Easy:'E',Medium:'M',Hard:'H'})[q.difficulty],suffix].join('-');
}

function scopeIndex(leaves){return {ids:new Map(leaves.map(l=>[l.id,l])),topics:new Set(leaves.map(l=>JSON.stringify([l.track,Number(l.grade??0),l.topic])))};}
function scopeMetadataIssue(q,leaves,index=scopeIndex(leaves)){
  if(!q||!['vn','sat','hsg'].includes(q.track))return 'Lộ trình không hợp lệ';
  if(q.track!=='sat'&&![10,11,12].includes(Number(q.grade)))return 'Khối lớp không hợp lệ';
  if(q.track==='sat'&&(!['mc','short'].includes(q.type)||q.grade!=null&&q.grade!==''&&Number(q.grade)!==0))return 'Loại câu hoặc lớp không phù hợp SAT';
  if(q.catalog_id){
    const leaf=index.ids.get(q.catalog_id);
    if(!leaf)return 'Bài / kỹ năng không còn trong danh mục';
    if(leaf.track!==q.track||Number(leaf.grade??0)!==Number(q.grade??0)||leaf.topic!==q.topic)return 'Lộ trình, lớp hoặc chương không khớp bài / kỹ năng';
  }else if(!index.topics.has(JSON.stringify([q.track,Number(q.grade??0),q.topic])))return 'Chương / chủ đề không có trong danh mục';
  return '';
}
function scopeEligibleBank(rows,leaves=catalogLeaves()){
  const index=scopeIndex(leaves);return rows.filter(q=>!scopeMetadataIssue(q,leaves,index));
}
function scopeContentHint(q){
  // Conservative warning only; mixed-topic questions can legitimately use an integral.
  if(q.track!=='vn'||Number(q.grade)!==12)return '';
  const topic=searchText(q.topic);
  if(topic.includes('dao ham')&&!topic.includes('nguyen ham')&&(/\\(?:int|iint|oint)\b/.test(q.q||'')||/(?:nguyen ham|tich phan)/.test(searchText(q.q))))return 'Nội dung có dấu hiệu nguyên hàm/tích phân trong chương đạo hàm; cần giáo viên xác nhận';
  return '';
}
function scopeAuditHtml(rows){
 const leaves=catalogLeaves(),index=scopeIndex(leaves),issues=rows.filter(q=>(q.status??'published')==='published').flatMap(q=>{
 const hard=scopeMetadataIssue(q,leaves,index),hint=scopeContentHint(q);
 return hard||hint?[{q,hard,hint}]:[];
 });
 return '<details class="scope-audit"><summary>Rà soát phân loại · '+issues.length+' câu cần xem lại</summary><p>Không sửa dữ liệu tự động. Sai cấu trúc bị loại khỏi lượt luyện/đề mới; dấu hiệu nội dung chỉ cảnh báo.</p><p>'+issues.filter(x=>x.hard).length+' sai cấu trúc · '+issues.filter(x=>!x.hard).length+' cảnh báo nội dung</p><ul>'+issues.slice(0,100).map(({q,hard,hint})=>'<li>'+esc(q.topic)+' · '+esc(hard||hint)+' · '+esc(String(q.q||'').slice(0,100))+' '+btn('Mở câu hỏi','edit-question:'+esc(q.id))+'</li>').join('')+'</ul>'+(issues.length>100?'<p>Hiển thị 100 câu đầu; rà soát rồi tải lại để cập nhật danh sách.</p>':'')+'</details>';
}
