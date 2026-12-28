const statusNames={published:'Xuất bản',draft:'Nháp',archived:'Thùng rác'};
const reportNames={answer:'Đáp án',wording:'Đề bài',image:'Hình vẽ',solution:'Lời giải'};
let adminView='overview';
let reviewResult=null;
const liveQuestions=(english=false)=>scopeEligibleBank(bank).filter(q=>(english||!q.vietmath)&&(q.status??'published')==='published'&&(q.type!=='essay'||q.track==='hsg'));
function quickChapter(q,leaf){
  return JSON.stringify([q.track,q.track!=='sat'?String(q.grade):'',leaf?.topic||q.topic]);
}
function quickChoices(selectedGrade=''){
  const leaves=new Map(catalogLeaves().map(l=>[l.id,l]));
  const groups=new Map();
  for(const q of v8English?v8TranslatedPool(liveQuestions(true)):liveQuestions()){
    if(q.track!==track||(selectedGrade&&String(q.grade)!==selectedGrade))continue;
    const leaf=leaves.get(q.catalog_id),key=quickChapter(q,leaf);
    const group=groups.get(key)||{key,label:(q.track!=='sat'?'Lớp '+q.grade+' / ':'')+(leaf?.topic||q.topic),total:0,skills:new Map()};
    group.total++;
    if(leaf){
      const skill=group.skills.get(leaf.id)||{id:leaf.id,name:leaf.name,count:0};
      skill.count++;group.skills.set(leaf.id,skill);
    }
    groups.set(key,group);
  }
  const ranks=new Map(),skills=new Map();
  catalogLeaves().forEach((l,i)=>{const k=quickChapter(l,l);if(!ranks.has(k))ranks.set(k,i);skills.set(l.id,i);});
  const collator=new Intl.Collator('vi',{numeric:true});
  const ordered=[...groups].sort(([a,x],[b,y])=>(ranks.get(a)??1e9)-(ranks.get(b)??1e9)||collator.compare(x.label,y.label));
  for(const [,g] of ordered)g.skills=new Map([...g.skills].sort(([a,x],[b,y])=>(skills.get(a)??1e9)-(skills.get(b)??1e9)||collator.compare(x.name,y.name)));
  return new Map(ordered);
}
function quickLessons(group){
  return '<option value="">'+(v8English?'Toàn bộ chương':say('Toàn bộ chương','Entire domain'))+(group?' ('+group.total+')':'')+'</option>'+
    optionsFor([...(group?.skills.values()||[])],l=>l.id,l=>l.name+' ('+l.count+')');
}
document.addEventListener('change',event=>{
  if(event.target.matches('#quick-form [name=chapter]'))
    event.target.form.elements.leaf.innerHTML=quickLessons(quickChoices(event.target.form.elements.grade?.value).get(event.target.value));
});
function quickPanel(){
  const groups=[...quickChoices().values()];
  return '<section class="panel quick-panel"><h2>'+say('Luyện nhanh','Quick practice')+'</h2><form id="quick-form">'+(sat()?'':'<label>'+say('Lớp','Grade')+' <select name="grade"><option value="">'+say('Tất cả','All')+'</option><option>10</option><option>11</option><option>12</option></select></label>')+'<label>'+(v8English?'Chương':say('Chương','Domain'))+'<select name="chapter" required>'+optionsFor(groups,g=>g.key,g=>g.label)+'</select></label><label>'+(v8English?'Bài học':say('Bài học','Skill'))+'<select name="leaf">'+quickLessons(groups[0])+'</select></label><label>'+say('Số câu tối đa','Maximum questions')+'<select name="count"><option>5</option><option>10</option></select></label><button class="primary" '+(groups.length?'':'disabled')+'>'+say('Luyện ngay','Start quick practice')+'</button><p role="status">'+(groups.length?'':say('Chưa có câu đã xuất bản. Hãy đổi lớp hoặc chọn lộ trình khác ở trên.','No published questions yet.'))+'</p></form></section>';
}
function beginQuick(questions,skillCheck=null){
  if(!questions.length||run&&!confirm(say('Thay bài đang làm bằng lượt luyện này?','Replace the current attempt?')))return;
  run={mode:'quick',track,skillCheck,language:questions.every(q=>q.language==='en')?'en':'vi',attemptId:crypto.randomUUID(),studentId:studentSession?.id??null,questions,index:0,answers:{},checked:{},eliminated:{},flags:{},notes:{},highlights:{}};
  persist();void v81Register(run);exam();return true;
}
function quickQuestion(){
  const i=run.index,q=run.questions[i],a=run.answers[i],checked=run.checked[i];
  const controls=q.type==='mc'?choiceControls(q,i,a):q.type==='tf'?truthControls(q,i,a):q.type==='essay'?essayControls(a,null,i,checked):shortControls(a);
  const key=run.hsg?hsgKey(q):Array.isArray(q.answer)?q.answer.map((x,j)=>'abcd'[j]+') '+(x?'Đ':'S')).join(' · '):q.answer;
  draw('<div class="toolbar"><strong>'+say('Luyện nhanh','Quick practice')+'</strong>'+btn(say('Tạm dừng','Exit'),'home')+'</div><div class="exam-scroll"><section class="panel question">'+positionBar(i+1,run.questions.length)+'<p>'+say('Luyện nhanh','Quick practice')+' · '+(i+1)+' / '+run.questions.length+'</p><h2>'+esc(q.language==='en'?(vmIndex.get(q.catalog_id)?.topic||q.topic):q.topic)+'</h2><div class="question-content">'+richText(q.q)+'</div>'+questionFigure(q)+'<fieldset class="quick-controls" '+(checked&&q.type!=='essay'?'disabled':'')+'>'+controls+'</fieldset><div role="status" id="quick-status">'+(checked?'<h3>'+ (q.type==='essay'?'Tự đối chiếu lời giải':(run.hsg?q.credit:points(q,a))===1?say('Chính xác','Correct'):say('Xem lại đáp án','Review the answer'))+'</h3><p>'+say('Đáp án','Answer')+' · '+richText(labelledAnswer(q,key))+'</p><p>'+richText(q.why||'')+'</p>':'')+'</div></section></div>'+examNavigation(run,i,0,run.questions.length,true));
  preview();
}
function checkQuick(){
  const q=run.questions[run.index],a=run.answers[run.index];
  if(!answerComplete(q,a,run.track)){
    document.querySelector('#quick-status').textContent=say('Hãy điền đủ đáp án hợp lệ.','Enter a complete, valid answer.');return;
  }
  if(run.hsg)return hsgGrade(run,true);
  run.checked[run.index]=true;persist();exam();
}
function skillGroups(records,includeBlanks=false){
  const map=new Map(),leaves=new Map(catalogLeaves().map(l=>[l.id,l]));
  for(const r of records)r.questions.forEach((q,i)=>{
    if(q.type==='essay')return;
    const id=q.catalog_id||r.track+' / '+q.topic;
    const leaf=leaves.get(id);
    const label=leaf?.name||q.topic;
    const g=map.get(id)||{id,label,correct:0,total:0,earned:0};
    const done=answered(q,r.answers[i]);
    if(!done&&!includeBlanks)return;
    const score=done?resultPoints(r,i):0;
    g.total++;
    g.earned+=score;
    if(score===1)g.correct++;
    map.set(id,g);
  });
  const metric=includeBlanks?"earned":"correct";
  return [...map.values()].sort((a,b)=>a[metric]/a.total-b[metric]/b.total||b.total-a.total);
}
function progressTable(records){
  return '<table><thead><tr><th>'+say('Bài / kỹ năng','Skill')+'</th><th>'+say('Câu đạt trọn điểm','Fully correct')+'</th></tr></thead><tbody>'+skillGroups(records).map(g=>'<tr><td>'+esc(uiTopic(g.label))+'</td><td>'+g.correct+' / '+g.total+'</td></tr>').join('')+'</tbody></table>';
}
function resultPractice(r){
  const missed=r.questions.filter((q,i)=>q.type!=='essay'&&resultPoints(r,i)<1);
  const skills=skillGroups([r],true);
  const table='<table><thead><tr><th>'+say('Kỹ năng','Skill')+'</th><th>'+say('Trọn điểm','Fully correct')+'</th><th>'+say('Điểm đạt','Credit')+'</th></tr></thead><tbody>'+
    skills.map(g=>'<tr><td>'+esc(uiTopic(g.label))+'</td><td>'+g.correct+' / '+g.total+'</td><td>'+Math.round(100*g.earned/g.total)+'%</td></tr>').join('')+
    '</tbody></table><p class="muted">'+say('Tính cả điểm từng phần. Câu bỏ trống tính 0 điểm.','Includes partial credit. Skipped questions count as zero.')+'</p>';
  const weak=skills.find(g=>g.correct<g.total&&catalogLeaves().some(l=>l.id===g.id));
  let outcome='';
  if(r.skillCheck){
    const n=r.questions.length,correct=n-missed.length;
    const verdict=!r.skillCheck.eligible?say('Lượt luyện có câu cũ, không xét hoàn thành','Practice only, includes repeats'):
      passedSkillCheck(r.skillCheck,correct,n)?say('Đã hoàn thành','Completed'):say('Cần luyện thêm','Keep practicing');
    outcome='<p><strong>'+verdict+'</strong> · '+correct+'/'+n+' · '+say('Mục tiêu','Target')+' '+SKILL.PASS+'/'+SKILL.TEST+'</p>';
  }
  return '<section class="panel">'+outcome+'<h2>'+say('Luyện tiếp','Practice next')+'</h2>'+table+'<div class="actions">'+(missed.length?btn(say('Làm lại câu chưa trọn điểm','Retry missed questions')+' ('+missed.length+')','quick-retry'):'')+(weak?btn(say('Luyện điểm yếu','Practice weakest skill')+' · '+esc(weak.label),'quick-skill:'+esc(weak.id)):'')+'</div><p id="review-notice" role="status"></p></section>';
}
async function startSkill(id,count,status,chapter=null){
  const context=page,route=track,english=v8English;
  if(busy)return;
  busy=true;
  try{
    await loadBank({summary:true,route});
    if(page!==context||track!==route||v8English!==english||!status.isConnected)return;
    const leaves=new Map(catalogLeaves().map(l=>[l.id,l]));
    if(v8English)await v8LoadTranslations(true);
    const pool=(v8English?v8TranslatedPool(liveQuestions(true)):liveQuestions()).filter(q=>q.track===track&&(!chapter||quickChapter(q,leaves.get(q.catalog_id))===chapter)&&(id?q.catalog_id===id:!!chapter));
    if(!pool.length){status.textContent=say('Bài này chưa có câu đang dùng. Hãy chọn bài khác.','No published questions for this skill yet. Choose another skill.');return;}
    const qs=await v81Hydrate(pick(pool,count));if(page===context&&track===route&&v8English===english&&status.isConnected)beginQuick(qs);
  }catch{if(status.isConnected)status.textContent=say('Không tải được câu hỏi. Hãy thử lại.','Could not load questions. Please retry.');}
  finally{busy=false;}
}
function shortage(chosen,allSelected,training=null){
  if(training){
    const {check,questions,fresh,target}=training;
    if(check&&fresh<target)return say('Chỉ có '+fresh+'/'+target+' câu mới. Luyện '+questions.length+' câu, bổ sung câu ít gặp nhất và không xét hoàn thành?', 'Only '+fresh+'/'+target+' fresh questions. Practice '+questions.length+' with least-seen repeats, without completion credit?');
    return questions.length<target?say('Chỉ có '+questions.length+'/'+target+' câu. Tiếp tục?', 'Only '+questions.length+'/'+target+' questions. Continue?'):'';
  }
  const leaves=catalogLeaves(),items=scopeEligibleBank(bank).filter(q=>!q.vietmath&&(q.status??'published')==='published'),chapters=new Set(leaves.filter(x=>chosen.includes(x.id)).map(x=>x.topic));
  const scopes=sat()?(domain==='all'?domains:[domain]):['THPT'];
  return scopes.flatMap((scope,i)=>{
    const pool=items.filter(q=>sat()?q.track==='sat'&&q.topic===scope&&(!selectedSkill||selectedSkill===q.catalog_id)&&(!q.catalog_id||leaves.some(l=>l.id===q.catalog_id)):q.track==='vn'&&q.grade===grade&&(q.catalog_id?chosen.includes(q.catalog_id):allSelected||chapters.has(q.topic)||chosen.includes(q.topic)));
    const need=sat()?(domain==='all'?[{mc:13,short:3},{mc:12,short:4},{mc:4,short:2},{mc:4,short:2}][i]:{mc:33,short:11}):vnFormats[duration];
    return Object.entries(need).flatMap(([type,n])=>{const lack=n-pool.filter(q=>q.type===type).length;return lack>0?[scope+' · '+(sat()?({mc:'trắc nghiệm',short:'tự điền'})[type]:bankTypes[type])+' '+say('thiếu','short by')+' '+lack]:[];});
  }).join(' · ');
}
const coverageFilters={level:'',topic:''};
function coveragePanel(){
  const scope=subjectScope('coverage',[...catalogLeaves(),...vmCatalog()].map(l=>({...l,catalog_id:l.id})));
  const visible=scope.rows,controls=scope.html;
  const items=liveQuestions(true);
  return scopeAuditHtml(bank)+'<h2>Độ phủ ngân hàng</h2><p>Số câu đang dùng theo từng bài hoặc kỹ năng.</p>'+controls+'<div class="table-wrap"><table><thead><tr><th>Bài / kỹ năng</th><th>Trắc nghiệm</th><th>Đúng/Sai</th><th>Trả lời ngắn</th></tr></thead><tbody>'+visible.map(l=>{const rows=items.filter(q=>q.catalog_id===l.id&&Boolean(q.vietmath)===(l.track==='vietmath'));return '<tr><th>'+esc(uiTopic(l.path))+'</th>'+['mc','tf','short'].map(t=>'<td>'+(l.track==='sat'&&t==='tf'?'—':rows.filter(q=>q.type===t).length)+'</td>').join('')+'</tr>';}).join('')+'</tbody></table></div>';
}
const adminTabs={bank:'Ngân hàng',editor:'Soạn câu hỏi',tex:'Nhập TeX / Word',coverage:'Độ phủ',reports:'Báo cáo lỗi',catalog:'Danh mục',students:'Học sinh',settings:'Cài đặt AI'};
function showAdminView(key,resume=false){
  if(!isAdmin)return;
  if(!Object.hasOwn(wsTabs,key))key='overview';
  adminView=key;syncWorkspace(key);
  app.querySelectorAll('[data-view]').forEach(el=>el.hidden=el.dataset.view!==key);
  app.querySelectorAll('[data-admin-tab]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.adminTab===key)));
  const pane=app.querySelector('[data-view="'+key+'"]');if(!pane)return;
  const detail=pane.querySelector(':scope > details');if(detail)detail.open=true;
  if(key==='gradebook')void openGradebook(pane);
  if(key==='savedexams'||key==='assigned')void loadPapers();
  if(key==='v8library'){
    pane.querySelector('[data-v8-sources]').click();
    pane.querySelector('[data-v8-collections]').click();
  }
  if(key==='reports')void loadReports(pane);
  if(key==='classoutcomes'&&(!resume||!pane.firstElementChild))void openClassOutcomes(pane);
  if(key==='analytics')void openTeacherClass(pane.querySelector('#ws-analytics'));
}
let reportRequest=0;
async function loadReports(pane){
  const request=++reportRequest;
  pane.textContent='Đang tải báo lỗi…';
  const {data,error}=await db.from('studio_question_reports').select('question_id,student_id,reason,reported_at').eq('resolved',false).order('reported_at');
  if(!pane.isConnected||request!==reportRequest)return;
  const scope=subjectScope('reports',bank),ids=new Set(scope.rows.map(q=>q.id));
  pane.innerHTML=scope.html+'<section data-reports></section><h2>Báo lỗi cũ cần xử lý</h2>'+(error?'Không tải được báo lỗi.':data.some(x=>ids.has(x.question_id))?data.filter(x=>ids.has(x.question_id)).map(x=>'<article><p>'+esc(reportNames[x.reason])+' · '+esc(bank.find(q=>q.id===x.question_id)?.q)+'</p>'+btn('Mở câu hỏi','edit-question:'+esc(x.question_id))+' <button data-resolve="'+esc(x.question_id)+'" data-student="'+esc(x.student_id)+'" data-reason="'+esc(x.reason)+'">Đánh dấu đã xử lý</button></article>').join(''):'<p>Chưa có báo lỗi đang mở.</p>');
  pane.insertAdjacentHTML('beforeend','<h2>Cảnh báo tự động cần rà soát</h2><p>Chỉ xét phiên bản hiện tại có ít nhất 30 lượt trả lời. Mở câu hỏi để kiểm tra.</p><div data-quality-queue role="status"></div>');
  void reportQueue(pane.querySelector('[data-reports]'),ids);
  await loadQuestionQuality(pane.querySelector('[data-quality-queue]'),[...ids]);
}
function importPreview(source,leaf,difficulty,word=false){
  const clean=word?null:source.replace(/^[ \t]*%[ \t]*(TMATH:.*)$/gm,'$1').replace(/(?:\\.|%[^\r\n]*)/g,v=>v.startsWith('%')?'':v);
  const blocks=word?source:clean.split(/(?=\\begin\{ex\})/).filter(s=>s.startsWith('\\begin{ex}'));
  if(!blocks.length||blocks.length>300)throw new Error('Chọn tệp có từ 1 đến 300 câu.');
  const addDuplicate=duplicateIndex();
  for(const q of bank)addDuplicate(q,questionLabel(q));
  pendingImport=[];
  const rows=blocks.map((block,i)=>{
    try{
      const md=sourceMetadata(block,catalogLeaves());block=md.raw;
      const locked=aiImportLocks.track;
      const selected=locked||md.meta?.track||leaf?.track;
      const hsg=selected==='hsg';
      const native=aiImportLocks.vietmath||(!locked&&selected==='vietmath');
      const target=native?'vn':selected;
      const link=md.meta?.hsg||md.meta;
      let actualLeaf=leaf||md.leaf;
      if(hsg&&!leaf)actualLeaf=hsgLeaves().find(l=>l.id===link?.id||l.path===link?.path||l.source_id&&l.source_id===md.leaf?.id);
      if(actualLeaf&&(actualLeaf.track!==target||aiImportLocks.grade&&Number(aiImportLocks.grade)!==actualLeaf.grade||aiImportLocks.topic&&aiImportLocks.topic!==actualLeaf.topic))actualLeaf=null;
      const route=hsg?'vn':target||'sat';
      const input=word?block:block.match(/^[\s\S]*?\\end\{ex\}/)?.[0]??block;
      const reasons=importReviewReasons(input);
      let q;
      try { q=word?recognizeQuestion(block,route,true):parseExamTex(block,route,true)[0]; }
      catch(error){
        if(!reasons.length)throw error;
        q=recoverImportDraft(block,route);
      }
      if(native)q.vietmath=true;
      q.review_flags=reasons;
      q.status=reasons.length?'draft':'published';
      if(promptImageCount(q.q,'')>3)throw Error('Đề bài có quá 3 hình; chia câu hoặc chỉnh sửa thủ công.');
      if(word){
        if(q.type==='mc')q.answer=formatQuestionMath(q.answer);
        q.q=formatQuestionMath(q.q);q.why=formatQuestionMath(q.why);
        q.choices=q.choices.map(formatQuestionMath);q.statements=q.statements.map(formatQuestionMath);
      }
      if(route==='sat'&&['tf','essay'].includes(q.type))throw new Error('SAT không hỗ trợ dạng câu này.');
      if(md.meta&&md.meta.type!==q.type)throw Error('Loại câu trong metadata không khớp nội dung.');
      Object.assign(q,{track:target||'',grade:actualLeaf?.grade??aiImportLocks.grade??null,topic:actualLeaf?.topic||aiImportLocks.topic||'',catalog_id:actualLeaf?.id||null,difficulty:difficulty||md.meta?.difficulty||(hsg&&['Easy','Easy','Medium','Hard','Hard'][link?.level-1])||'',image:''});
      if(md.meta)aiImportResults.set(pendingImport.length,{source:'file',reason:actualLeaf?'Phân loại từ tệp':'Chọn lại bài cho lộ trình này',confidence:actualLeaf?1:0,id:actualLeaf?.id,difficulty:q.difficulty});
      const duplicate=addDuplicate(q,'Câu '+(i+1)+' trong tệp');
      const index=pendingImport.push(q)-1;
      return '<article class="hsg-card" data-import-index="'+index+'"><div class="actions"><label><input type="checkbox" name="row" value="'+index+'" '+(duplicate&&!reasons.length?'':'checked')+'> Câu '+(i+1)+' · '+esc(bankTypes[q.type])+'</label><button type="button" data-edit-import>Sửa</button></div><p data-import-alert>'+esc([...reasons,duplicate?duplicateCaption(duplicate):''].filter(Boolean).join(' · '))+'</p><div data-question>'+importContent(q)+'</div>'+importRowAI(index)+'</article>';
    }catch(e){return '<p>Câu '+(i+1)+' · '+esc(e.message.replace(/^Câu 1: /,''))+'</p>';}
  });
  return '<form id="tex-save"><h3>'+blocks.length+' câu · '+esc(leaf?.path||'Phân loại từng câu')+' · '+esc(difficulty||'Chưa chọn mức độ')+'</h3>'+importAIControls()+rows.join('')+'<button type="submit" class="primary">Nhập câu đã chọn</button></form>';
}
function bulkPanel(){return '<section id="bulk-actions" class="bank-toolbar bulk-actions" hidden><strong id="bulk-count"></strong><button data-bulk="draft" class="bulk-draft">◷ Chuyển nháp</button><button data-bulk="published" class="bulk-publish">✓ Xuất bản</button><button data-bulk="archived" class="bulk-trash">⌫ Đưa vào thùng rác</button><button data-bulk="clear">× Bỏ chọn</button><button data-bulk="leaf">↪ Chuyển bài/skill</button><button data-bulk="difficulty">↕ Chuyển mức độ</button><button data-v8-bank-source>Chuyển nguồn</button><button data-v8-bank-collection>Thêm bộ sưu tập</button></section>';}
async function patchBankRows(rows,patch){
 if(!isAdmin||deletingQuestions||!rows.length)return false;
 if(rows.length>200){alert('Chọn tối đa 200 câu mỗi lần.');return false;}
 if(!confirm('Cập nhật '+rows.length+' câu?'))return false;
 deletingQuestions=true;let count=0;
 try{for(const q of rows){const {error}=await db.from('studio_questions').update(patch).eq('id',q.id).eq('version',q.version).select('id').single();if(error)throw error;count++;}}
 catch(e){alert('Đã cập nhật '+count+'/'+rows.length+' câu; '+e.message);}
 finally{deletingQuestions=false;try{await loadBank();}catch{}bankSelection.clear();renderSavedBank('Đã cập nhật '+count+'/'+rows.length+' câu.');}
 return count===rows.length;
}
async function bulkEdit(f){return;}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-bulk]');if(!b||!isAdmin)return;
 const rows=bank.filter(q=>matchesBankFilters(q)&&bankSelection.has(q.id)),action=b.dataset.bulk;
 if(action==='clear'){bankSelection.clear();renderSavedBank();return;}
 if(['draft','published','archived'].includes(action)){await patchBankRows(rows,{status:action});return;}
 if(!rows.length)return;
 const choices=action==='leaf'?catalogLeaves().filter(l=>rows.every(q=>q.track===l.track)).map(l=>[l.id,l.path]):['Easy','Medium','Hard'].map(d=>[d,d]);
 popup('<h2>'+esc(b.textContent)+'</h2><label>Chọn giá trị<select id="bulk-target">'+optionsFor(choices,x=>x[0],x=>x[1])+'</select></label><button id="bulk-apply" class="primary">Áp dụng</button>');
 document.querySelector('#bulk-apply').onclick=async()=>{const v=document.querySelector('#bulk-target').value,l=catalogLeaves().find(x=>x.id===v);if(action==='leaf'&&!l)return;modal.close();await patchBankRows(rows,action==='leaf'?{catalog_id:l.id,topic:l.topic,grade:l.grade}:{difficulty:v});};
});
async function questionVersions(id){
  const {data,error}=await db.from('studio_question_versions').select('version,snapshot,saved_at').eq('question_id',id).order('version',{ascending:false});
  popup('<h2>Phiên bản trước</h2>'+(error?'Không tải được lịch sử.':data.length?data.map(v=>'<details><summary>Bản '+v.version+' · '+esc(new Date(v.saved_at).toLocaleString('vi-VN'))+'</summary><p>'+richText(v.snapshot.q)+'</p><p>'+richText(v.snapshot.why)+'</p><p>'+richText([...(v.snapshot.choices||[]),...(v.snapshot.statements||[])].join(' / '))+'</p><p>Đáp án · '+richText(v.snapshot.answer)+'</p><p>'+esc(v.snapshot.topic)+' · '+esc(statusNames[v.snapshot.status])+'</p></details>').join(''):'Chưa có lần chỉnh sửa trước.'));
}
function reportQuestion(index,r=reviewResult,button){
 const ctx=reportContext(r,index);
 if(!ctx||sentReports.has(ctx.key))return;
 const session=studentSession;
 const reasons={missing_image:say('Thiếu / hỏng hình vẽ','Missing or broken image'),wrong_answer:say('Sai đáp án hoặc thang điểm','Incorrect answer or scoring'),formula_error:say('Lỗi hiển thị công thức','Formula display error'),unclear_question:say('Đề khó hiểu / thiếu dữ kiện','Unclear or incomplete question'),other:say('Khác','Other')};
 popup('<h2>'+say('Báo lỗi câu hỏi','Report a question')+'</h2><form id="report-form"><label>'+say('Lý do','Reason')+'<select required name="reason"><option value="">'+say('Chọn lý do','Choose a reason')+'</option>'+optionsFor(Object.keys(reasons),x=>x,x=>reasons[x])+'</select></label><label>'+say('Ghi chú (tùy chọn, tối đa 300 ký tự)','Optional note, up to 300 characters')+'<textarea rows="3" name="note" maxlength="300"></textarea></label><button class="primary">'+say('Gửi báo cáo','Send report')+'</button><p role="status"></p></form>');
 const f=document.querySelector('#report-form');
 f.onsubmit=async e=>{
  e.preventDefault();
  const b=f.querySelector('button');
  if(session!==studentSession||page==='exam'||b.disabled)return;
  b.disabled=true;
  try{
   await studentRpc('studio_submit_report',{p_token:session.token,p_question:ctx.q.id,p_attempt:ctx.attempt,p_reason:f.elements.reason.value,p_note:f.elements.note.value.trim(),p_url:location.origin+location.pathname});
   sentReports.add(ctx.key);
   if(button){button.disabled=true;button.textContent=say('Đã báo lỗi','Reported');}
   if(f.isConnected){if(r===modal.reportResult&&button&&!button.isConnected)inspectAnswer(r,index);else modal.close();}
  }catch{b.disabled=false;f.querySelector('p').textContent=say('Chưa gửi được. Hãy thử lại sau khi bài đã lưu.','Try again after the submission is saved.');}
 };
}
const sentReports=new Set();
function reportContext(r,i){
 const q=r?.questions?.[i],attempt=q?.reportAttempt||r?.attemptId;
 if(page==='exam'||isAdmin||!studentSession||!attempt||!q?.id)return null;
 return {attempt,q,key:[studentSession.id,attempt,q.id].join(':')};
}
function reportButton(r,i){
 const ctx=reportContext(r,i);
 if(!ctx)return '';
 const sent=sentReports.has(ctx.key);
 return '<button type="button" data-issue="'+i+'" '+(sent?'disabled':'')+'>'+ (sent?say('Đã báo lỗi','Reported'):say('Báo lỗi','Report'))+'</button>';
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-issue]');
 if(b)reportQuestion(Number(b.dataset.issue),b.closest('#modal')?modal.reportResult:reviewResult,b);
});
function updateAvailability(){
  const notice=document.querySelector('#availability');
  if(!db||!notice)return;
  if(track==='hsg'){
    const ids=new Set([...app.querySelectorAll('[name=topic]:checked')].map(x=>x.value));
    const plan=hsgPlan(scopeEligibleBank(bank),duration,[...ids],grade,hsgLeaves());
    notice.textContent=plan.missing.length?'Còn thiếu '+plan.missing.join(', ')+'.':'Đủ câu cho định dạng đã chọn.';
    return;
  }
  if(v8English&&!sat()){notice.textContent='VietMath sử dụng câu hỏi tiếng Anh và bản dịch đã duyệt.';return;}
  const boxes=[...app.querySelectorAll('[name=topic]')],chosen=boxes.filter(x=>x.checked).map(x=>x.value);
  const missing=!sat()&&duration===190?graduationShortage(bank.filter(q=>!q.vietmath)):shortage(chosen,chosen.length===boxes.length);
  notice.textContent=!sat()&&duration!==190&&!chosen.length?'Chọn ít nhất một bài.':missing||say('Đã đủ câu cho cấu hình này.','Enough questions for this test.');
}
