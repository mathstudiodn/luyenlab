// The question ID and content are independent. Only syllabus IDs and scoring are shared.
const vmIndex=new Map(vietmathPaths.map(entry=>{
  const [grade,topic,name]=entry.path.split(' / ');
  return [entry.id,{...entry,gradeLabel:grade,topic,name}];
}));
function vmLeaf(leaf){
  const en=vmIndex.get(leaf.id);
  return en?{...leaf,...en}:{...leaf,track:'vietmath'};
}
function vmCatalog(){
  return catalogLeaves().filter(l=>l.track==='vn').map(vmLeaf);
}
function vmChapter(chapter){
  return vmIndex.get(chapter.lessons[0]?.id)?.topic||chapter.name;
}
function vmOutline(compact=false){
  return '<details class="panel"><summary>VietMath'+(compact?'':' · Lớp 10–12')+'</summary>'+
    catalog.grades.map(g=>'<details><summary>Lớp '+esc(g.grade)+'</summary>'+
      g.chapters.map(c=>'<details><summary>'+esc(c.name)+'</summary><ul>'+
        c.lessons.map(l=>'<li data-outline-id="vm:'+esc(l.id)+'">'+esc(l.name)+'</li>').join('')+'</ul></details>').join('')+'</details>').join('')+'</details>';
}
function vmSettings(html){
  const replacements=[
    ['Định dạng đề','Test format'],['Ôn thi tốt nghiệp THPT','Graduation exam practice'],
    ['phút','minutes'],['nhiều lựa chọn','multiple choice'],['đúng/sai (4 ý/câu)','true/false (4 statements each)'],
    ['trả lời ngắn','short answer'],['tự luận','written response'],['Điểm','Points'],
    ['Khối lớp','Grade'],['Bỏ chọn tất cả','Deselect all'],['Chọn tất cả','Select all'],
    ['Chỉ chọn chương này','Select only this chapter']
  ];
  return replacements.reduce((s,[vi,en])=>s.replaceAll(vi,en),html);
}
function vmScopeRow(row){
  if(!row.vietmath&&!(row.track==='vn'&&row.language==='en'))return row;
  return {...row,track:'vietmath',topic:vmIndex.get(row.catalog_id)?.topic||row.topic};
}
function vmTopicLabel(topic,leaves){
  const l=leaves.find(item=>item.topic===topic);
  return l?vmLeaf(l).topic:topic;
}
