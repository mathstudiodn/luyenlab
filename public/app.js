const app=document.querySelector('#app'), modal=document.querySelector('#modal');
const domains=satBlueprint.domains;
const topics={10:['Hàm số bậc hai','Hệ thức lượng','Xác suất'],11:['Lượng giác','Dãy số','Đạo hàm'],12:['Ứng dụng đạo hàm','Nguyên hàm','Xác suất có điều kiện']};
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
const save=(key,value)=>localStorage.setItem(key,JSON.stringify(value));
const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const math=value=>'\\('+value+'\\)';
const pick=(a,n)=>a.map(value=>({value,key:Math.random()})).sort((a,b)=>a.key-b.key).slice(0,n).map(x=>x.value);
const triangle=(a,b)=>'<svg viewBox="0 0 220 135" role="img" aria-label="Right triangle"><path d="M30 110V18L182 110Z M30 94H46V110" fill="#edf4ff" stroke="#414ba0" stroke-width="2"/><text x="10" y="65">'+a+'</text><text x="100" y="129">'+b+'</text><text x="113" y="55">x</text></svg>';
const scatter=(a,b)=>'<svg viewBox="0 0 220 140" role="img" aria-label="Scatterplot with a line of best fit"><path d="M28 18V112H198 M35 104L183 30" fill="none" stroke="#414ba0" stroke-width="2"/><g fill="#153d3b"><circle cx="46" cy="96" r="4"/><circle cx="78" cy="77" r="4"/><circle cx="120" cy="65" r="4"/><circle cx="151" cy="50" r="4"/></g><text x="150" y="131">x = '+a+'</text><text x="148" y="24">y = '+b+'</text></svg>';
const config=window.STUDIO_CONFIG||{};
const db=config.url&&config.key&&window.supabase?window.supabase.createClient(config.url,config.key):null;
const adminEmail='mathstudiodn@gmail.com';
let isAdmin=false, busy=false;
let bank=[], history=[], run=read('studio-run',null), page='home', track='vn', grade=12, tab='all';
const sat=()=>track==='sat';
const vnWeights={mc:3,tf:4,short:3};
let duration=45, domain='all', graduationChapter='', ordinaryTopics=null;
let catalog=structuredClone(studioCatalogSeed), revision=null, selectedClass='', selectedSkill='', pendingImport=[];
const hsgLeaves=()=> (catalog.hsg||[]).flatMap(g=>g.chapters.flatMap(c=>c.lessons.map(l=>({...l,track:'hsg',grade:g.grade,topic:c.name,path:g.name+' / '+c.name+' / '+l.name}))));
const catalogLeaves=()=>[
  ...catalog.grades.flatMap(g=>g.chapters.flatMap(c=>c.lessons.map(l=>({...l,track:'vn',grade:g.grade,topic:c.name,path:g.name+' / '+c.name+' / '+l.name})))),
  ...catalog.domains.flatMap(d=>d.skills.map(s=>({...s,track:'sat',grade:null,topic:d.name,path:d.name+' / '+s.name}))),...hsgLeaves()
];
// Translate only presentation labels. Keep IDs and canonical topics for bank filtering.
const satLabels=new Map(Object.entries({
  "Algebra": "Đại số",
  "Linear equations in one variable": "Phương trình bậc nhất một ẩn",
  "Linear functions": "Hàm số bậc nhất",
  "Linear equations in two variables": "Phương trình bậc nhất hai ẩn",
  "Systems of two linear equations in two variables": "Hệ hai phương trình bậc nhất hai ẩn",
  "Linear inequalities in one or two variables": "Bất phương trình bậc nhất một hoặc hai ẩn",
  "Advanced Math": "Toán nâng cao",
  "Nonlinear functions": "Hàm số phi tuyến",
  "Nonlinear equations in one variable and systems of equations in two variables": "Phương trình phi tuyến một ẩn và hệ phương trình hai ẩn",
  "Equivalent expressions": "Biểu thức tương đương",
  "Problem-Solving and Data Analysis": "Giải quyết vấn đề và phân tích dữ liệu",
  "Ratios, rates, proportional relationships, and units": "Tỉ số, tốc độ, quan hệ tỉ lệ và đơn vị",
  "Percentages": "Tỉ lệ phần trăm",
  "One-variable data: Distributions and measures of center and spread": "Dữ liệu một biến, phân phối, xu hướng trung tâm và độ phân tán",
  "Two-variable data: Models and scatterplots": "Dữ liệu hai biến, mô hình và biểu đồ phân tán",
  "Probability and conditional probability": "Xác suất và xác suất có điều kiện",
  "Inference from sample statistics and margin of error": "Suy luận từ mẫu và sai số",
  "Evaluating statistical claims: Observational studies and experiments": "Đánh giá nhận định thống kê qua quan sát và thực nghiệm",
  "Geometry and Trigonometry": "Hình học và lượng giác",
  "Area and volume": "Diện tích và thể tích",
  "Lines, angles, and triangles": "Đường thẳng, góc và tam giác",
  "Right triangles and trigonometry": "Tam giác vuông và lượng giác",
  "Circles": "Đường tròn"
}));
function uiTopic(value){
  if(typeof value!=='string')return value;
  return value.split(' / ').map(part=>satLabels.get(part)||part).join(' / ');
}
const optionsFor=(items,value,label)=>items.map(x=>'<option value="'+esc(value(x))+'">'+esc(uiTopic(label(x)))+'</option>').join('');
async function loadCatalog(){
  if(!db)return;
  const {data,error}=await db.from('studio_catalog').select('tree,revision').eq('id',1).maybeSingle();
  if(error)throw new Error('Không tải được danh mục. Kiểm tra migration supabase/catalog.sql.');
  catalog=data?.tree??structuredClone(studioCatalogSeed);
  revision=data?.revision??null;
}
async function writeCatalog(tree){
  const request=revision===null
    ? db.from('studio_catalog').insert({id:1,tree})
    : db.from('studio_catalog').update({tree,revision:revision+1}).eq('id',1).eq('revision',revision);
  const {data,error}=await request.select('revision').maybeSingle();
  if(error||!data)throw new Error('Không lưu được danh mục. Tải lại trang để đồng bộ và thử lại.');
  catalog=tree;
  revision=data.revision;
}
function catalogAdmin(){
  const scope=subjectScope('catalog',[...catalogLeaves(),...vmCatalog()].map(l=>({...l,catalog_id:l.id})));
  const grades=(rows,h)=>rows.map((g,i)=>{
   const k=h?'hsg,'+i:i;
   return '<details><summary>'+esc(g.name)+'</summary>'+btn('Bỏ lớp','catalog-delete:'+k)+g.chapters.map((c,j)=>'<details><summary>'+esc(c.name)+'</summary>'+btn('Bỏ chương','catalog-delete:'+k+','+j)+'<ul>'+c.lessons.map((l,n)=>'<li data-outline-id="'+esc(l.id)+'">'+esc(l.name)+' '+btn('Bỏ bài','catalog-delete:'+k+','+j+','+n)+'</li>').join('')+'</ul></details>').join('')+'</details>';
  }).join('');
  const group=(title,body)=>'<details><summary>'+title+'</summary>'+body+'</details>';
  const outline=group('THPT',grades(catalog.grades,false))+group('Học sinh giỏi',grades(catalog.hsg||[],true))+group('SAT',catalog.domains.map((d,i)=>'<details><summary>'+esc(d.name)+'</summary><ul>'+d.skills.map((s,j)=>'<li data-outline-id="'+esc(s.id)+'">'+esc(s.name)+' '+btn('Bỏ skill','catalog-delete:sat,'+i+','+j)+'</li>').join('')+'</ul></details>').join(''));
  return '<details class="panel"><summary>Quản lý danh mục lớp, chương, bài và skill</summary><div class="split"><div><form id="catalog-manual"><h3>Thêm thủ công</h3><label>Lộ trình <select name="track">'+trackOptions()+'</select></label><p data-catalog-track="vietmath" hidden>VietMath dùng chung mã bài với THPT. Thêm bài trong THPT để cập nhật cả hai danh mục.</p><div data-catalog-track="vn"><label>Khối <select name="grade"><option>10</option><option>11</option><option>12</option></select></label><label>Tên lớp <input name="className" maxlength="240" list="catalog-classes"></label><datalist id="catalog-classes">'+optionsFor(catalog.grades,g=>g.name,g=>g.name)+'</datalist><label>Tên chương <input name="chapter" maxlength="240" list="catalog-chapters"></label><datalist id="catalog-chapters">'+optionsFor([...new Set(catalog.grades.flatMap(g=>g.chapters.map(c=>c.name)))],x=>x,x=>x)+'</datalist><label>Tên bài <input name="lesson" maxlength="240"></label></div><div data-catalog-track="sat" hidden><label>Domain <select name="domain">'+optionsFor(catalog.domains,d=>d.name,d=>d.name)+'</select></label><label>Tên skill <input name="skill" maxlength="240"></label></div><button class="primary">Thêm vào danh mục</button></form><form id="catalog-file"><h3>Nhập danh mục từ tệp</h3><p><a href="templates/mau-danh-muc.json" download>Tải mẫu JSON</a> · <a href="templates/danh-muc-day-du.json" download>Tải danh mục đầy đủ (JSON)</a> · <button type="button" data-export-ai-catalog>Xuất 4 lộ trình hiện tại</button></p><label>Tệp JSON <input name="file" type="file" accept=".json" required></label><button>Gộp danh mục THPT và SAT</button></form></div><div><div id="catalog-filters">'+scope.html+'</div><div id="catalog-outline">'+outline+vmOutline(true)+'</div></div></div></details>';
}
function importChapterKey(leaf){return JSON.stringify([leaf.track,leaf.grade,leaf.topic]);}
function importChapterOptions(items=catalogLeaves(),english=false){
  const chapters=new Map(items.map(l=>[importChapterKey(l),(l.track==='hsg'?'HSG · ':'')+(l.grade?'Lớp '+l.grade:'SAT')+' · '+l.topic]));
  return optionsFor([...chapters],x=>x[0],x=>x[1]);
}
function importSkills(form){
  const choices=catalogLeaves().filter(l=>importChapterKey(l)===form.elements.chapter.value);
  form.elements.leaf.innerHTML='<option value="">Chọn bài / kỹ năng</option>'+optionsFor(choices,l=>l.id,l=>l.name);
  form.elements.leaf.disabled=!choices.length;
}
function texAdmin(){
  return '<details class="panel"><summary>Nhập câu hỏi từ LaTeX hoặc Word</summary><p><a href="templates/mau-cau-hoi.tex" download>Tải mẫu TeX có phân loại</a> · <a href="templates/mau-tex-co-anh.zip" download>Mẫu TeX + ảnh (ZIP)</a> · <a href="templates/mau-cau-hoi.docx" download>Tải mẫu Word có phân loại</a> · <button type="button" data-export-ai-catalog>Danh mục hiện tại cho ChatGPT</button> · <a href="templates/huong-dan-chatgpt.txt" download>Prompt ChatGPT</a></p><p>VietMath dùng chung mẫu. Chọn VietMath cho tệp tiếng Anh hoặc đặt track là vietmath trong dòng TMATH. <a href="templates/vietmath.json" download>Tải danh mục tiếng Anh</a></p><p>Cả bốn lộ trình dùng chung mẫu. Chọn HSG để phân loại câu theo danh mục HSG.</p><form id="tex-import"><div class="import-fields"><label>Lộ trình <select name="track"><option value="">Tất cả</option>'+trackOptions()+'</select></label><label hidden>Lớp <select name="grade"><option value="">Tất cả</option><option>10</option><option>11</option><option>12</option></select></label><label>Chương / chủ đề <select name="chapter"><option value="">Chọn chương / chủ đề</option>'+importChapterOptions()+'</select></label><label>Bài / kỹ năng <select name="leaf" disabled><option value="">Chọn chương trước</option></select></label><label>Mức độ <select name="difficulty"><option value="">Chưa chọn</option><option value="Easy">Dễ</option><option value="Medium">Trung bình</option><option value="Hard">Khó</option></select></label></div><label>Tệp .tex, .docx hoặc ZIP TeX + ảnh <input name="file" type="file" accept=".tex,.docx,.zip" required></label><button>Xem trước</button></form><div id="tex-preview"></div></details>';
}
let catalogNotice='';
async function adminImport(event){
  const form=event.target;
  if(!['catalog-manual','catalog-file','tex-import','tex-save'].includes(form.id))return;
  event.preventDefault();
  if(!isAdmin||busy)return;
  const data=Object.fromEntries(new FormData(form));
  const status=document.querySelector('#catalog-status');
  busy=true;
  const button=form.querySelector('button[type=submit]')||form.querySelector('button:not([type])')||form.querySelector('button');
  button.disabled=true;
  try{
    if(form.id==='tex-save'){
      if(form.querySelector('[data-editing]')){alert('Hoàn tất sửa câu hỏi trước khi nhập.');return;}
      const selected=new FormData(form).getAll('row').map(i=>pendingImport[Number(i)]).filter(Boolean);
      if(!selected.length)throw new Error('Chọn ít nhất một câu để nhập.');
      if(selected.some(q=>!q.catalog_id||!q.difficulty||!aiLeaf(q.catalog_id)))throw Error('Phân loại đầy đủ các câu đã chọn trước khi nhập.');
      if(selected.some(q=>{const r=aiImportResults.get(pendingImport.indexOf(q));return r&&aiNeeds(r);})&&!confirm('Một số đề xuất cần kiểm tra. Vẫn nhập các câu đã chọn?'))return;
      if(selected.some(q=>q.vietmath&&q.track!=='vn'))throw Error('Chọn bài THPT cho VietMath.');
      for(const q of selected)await storeMedia(q);
      const {error}=await db.from('studio_questions').insert(selected);
      if(error)throw new Error(error.message);
      const drafts=selected.filter(q=>q.status==='draft').length;
      const summary='Đã nhập '+selected.length+' câu hỏi, gồm '+drafts+' câu ở trạng thái Bản nháp.';
      pendingImport=[];
      form.remove();
      status.textContent=summary;
      await loadBank().catch(()=>{});
      catalogNotice=summary;
      if(page==='admin')admin();
      return;
    }
    if(form.id==='tex-import'){
      pendingImport=[];

      const preview=document.querySelector('#tex-preview');
      preview.innerHTML='';
      if(data.track==='hsg'&&!catalog.hsg?.length)throw Error('Chưa có danh mục HSG chung. Hãy kiểm tra migration shared-hsg.sql.');
      const leaf=catalogLeaves().find(x=>x.id===data.leaf);
      if(data.leaf && (!leaf || importChapterKey(leaf)!==data.chapter))throw new Error('Hãy chọn chương và bài hoặc kỹ năng tương ứng.');
      v8ResetImportMedia();const word=/\.docx$/i.test(data.file.name), bundle=/\.zip$/i.test(data.file.name);
      if(data.file.size>(bundle?20000000:word?10000000:1000000))throw new Error('Tệp vượt dung lượng cho phép (Word 10 MB, ZIP 20 MB, TeX 1 MB).');
      const source=word?await wordQuestionBlocks(data.file):bundle?await v8TexBundle(data.file):await data.file.text();
      if(!form.isConnected||form.elements.track.value!==data.track||form.elements.grade.value!==data.grade||form.elements.chapter.value!==data.chapter||form.elements.leaf.value!==(data.leaf||'')||
        form.elements.difficulty.value!==data.difficulty||form.elements.file.files[0]!==data.file)return;
      const chapter=data.chapter?JSON.parse(data.chapter):[];
      aiImportLocks={vietmath:data.track==='vietmath',track:data.track==='vietmath'?'vn':leaf?.track||chapter[0]||data.track||'',grade:leaf?.grade||chapter[1]||Number(data.grade)||null,topic:leaf?.topic||chapter[2]||''};
      aiImportResults.clear();
      preview.innerHTML=importPreview(source,leaf,data.difficulty,word);
      preview.querySelector('article')?.scrollIntoView({block:'start'});
      refreshImportAI();if(aiEnabled()&&pendingImport.some(q=>!q.catalog_id||!q.difficulty)&&!aiImportResults.size)void suggestImport();
      window.MathJax?.typesetPromise?.([preview]).catch(()=>{});
      status.textContent='';
      return;
    }

    let incoming;
    if(data.track==='vietmath')throw Error('VietMath dùng chung mã bài với THPT. Thêm bài trong THPT để cập nhật cả hai danh mục.');
    if(form.id==='catalog-file'){
      if(data.file.size>1000000)throw new Error('Tệp danh mục tối đa 1 MB.');
      incoming=JSON.parse((await data.file.text()).replace(/^\uFEFF/,''));
      if(Array.isArray(incoming))throw Error('Đây là danh mục tra cứu. Chọn tệp mẫu dạng cây để gộp THPT và SAT. Chỉnh danh mục HSG tại mục Danh mục HSG.');
    }else if(['vn','hsg'].includes(data.track)){
      if(data.lesson.trim()&&!data.chapter.trim())throw new Error('Nhập tên chương trước khi thêm bài.');
      incoming={grades:[{name:data.className||'Lớp '+data.grade,grade:Number(data.grade),chapters:data.chapter.trim()?[{name:data.chapter,lessons:data.lesson.trim()?[{name:data.lesson}]:[]}]:[]}],domains:[]};
    }else{
      if(!data.skill.trim())throw new Error('Nhập tên skill.');
      incoming={grades:[],domains:[{name:data.domain,skills:[{name:data.skill}]}]};
    }
    const updated=data.track==='hsg'?{...catalog,hsg:mergeCatalog({grades:catalog.hsg||[],domains:[]},incoming).grades}:mergeCatalog(catalog,incoming);
    if(incoming.remove?.length&&!confirm('Áp dụng '+incoming.remove.length+' yêu cầu bỏ mục? Câu hỏi vẫn được giữ trong ngân hàng.'))return;
    await writeCatalog(updated);
    catalogNotice='Đã lưu danh mục.';
    if(page==='admin')admin();
  }catch(error){status.textContent=error.message;}finally{busy=false;button.disabled=false;}
}
async function deleteCatalog(path){
  if(!isAdmin||busy||!confirm('Bỏ mục này và các mục con khỏi danh mục luyện tập? Câu hỏi vẫn được giữ trong ngân hàng.'))return;
  const tree=structuredClone(catalog);
  const hsg=path.startsWith('hsg,');const grades=hsg?tree.hsg:tree.grades;
  const [a,b,c]=path.replace(/^hsg,/,'').split(',');
  if(a==='sat')tree.domains[b].skills.splice(Number(c),1);
  else if(c!==undefined)grades[a].chapters[b].lessons.splice(Number(c),1);
  else if(b!==undefined)grades[a].chapters.splice(Number(b),1);
  else grades.splice(Number(a),1);
  busy=true;
  try{await writeCatalog(tree);catalogNotice='Đã bỏ mục khỏi danh mục.';if(page==='admin')admin();}
  catch(error){document.querySelector('#catalog-status').textContent=error.message;}
  finally{busy=false;}
}

async function loadBank({summary=false,route=null,legacy=false}={}){
  if(!db){
    if(config.url)throw new Error('Không thể tải thư viện Supabase.');
    return;
  }
  const all=[];
  const withNotes=isAdmin;
  const batch=summary?500:100;
  for(let offset=0;;offset+=batch){
    let query=db.from('studio_questions').select('id,source,created_at,status,version,track,grade,topic,catalog_id,difficulty,type,q'+(legacy?'':',vietmath')+(summary?'':',answer,choices,statements,why,image')+(withNotes&&!summary?',review_flags,studio_bank_notes(note),studio_question_versions(saved_at)':'')).order('id').range(offset,offset+batch-1);
    if(summary)query=query.eq('status','published');
    if(route)query=query.eq('track',route);
    if(withNotes&&!summary)query=query.order('saved_at',{referencedTable:'studio_question_versions',ascending:false}).limit(1,{referencedTable:'studio_question_versions'});
    const {data,error}=await query;
    if(!legacy&&error?.code==='42703'&&error.message.includes('vietmath'))return loadBank({summary,route,legacy:true});
    if(error)throw error;
    all.push(...data);
    if(data.length<batch)break;
  }
  if(withNotes&&!summary)manualBankNotes.clear();
  for(const row of all){
    if(withNotes&&!summary&&row.studio_bank_notes)manualBankNotes.set(row.id,row.studio_bank_notes.note);
    row.lastEdit=row.studio_question_versions?.[0]?.saved_at;
    delete row.studio_question_versions;delete row.studio_bank_notes;
  }
  bank=all.map(row=>row.source==null?{...row,...splitSource(row.q)}:row);
}
// Pull heavy content only for questions selected from the lightweight index.
async function v81Hydrate(rows){
  if(!db||!rows.length||rows.every(q=>!q.id||Object.hasOwn(q,'answer')))return rows;
  const ids=[...new Set(rows.filter(q=>q.id).map(q=>q.id))];
  const {data,error}=await db.from('studio_questions').select('id,source,created_at,status,version,track,grade,topic,catalog_id,difficulty,type,q,answer,choices,statements,why,image').eq('status','published').in('id',ids);
  if(error)throw error;
  const byId=new Map(data.map(q=>[q.id,q]));
  const enIds=rows.filter(q=>q.language==='en').map(q=>q.id);
  let translations=new Map();
  if(enIds.length){const {data,error}=await db.from('studio_v7_translations').select('question_id,source_version,content').in('question_id',enIds);if(error)throw error;translations=new Map(data.map(t=>[t.question_id,t]));}
  return rows.map(q=>{if(!q.id)return q;const row=byId.get(q.id);if(!row||row.version!==q.version||['track','grade','topic','catalog_id','type','difficulty'].some(k=>(row[k]??null)!==(q[k]??null))||scopeMetadataIssue(row,catalogLeaves()))throw Error('Ngân hàng hoặc danh mục vừa thay đổi. Vui lòng tạo lại lượt luyện.');if(q.language==='en'){const t=translations.get(q.id);if(!t||t.source_version!==row.version)throw Error('Bản dịch đã thay đổi.');return {...row,...t.content,language:'en'};}return q.experimental?{...row,experimental:true}:row;});
}
async function accessCheck(request){
  let timer;
  try{
    return await Promise.race([request,new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('Kiểm tra đăng nhập quá thời gian. Vui lòng thử lại.')),8000);
    })]);
  }finally{clearTimeout(timer);}
}
async function adminStatus(){
  if(!db)return false;
  const {data:{session}}=await db.auth.getSession();
  if(!session)return false;
  const {data,error}=await db.rpc('studio_is_admin');
  if(error)throw error;
  return data===true;
}

const say=vi=>vi;
const difficultyLabel=value=>({Easy:'Dễ',Medium:'Trung bình',Hard:'Khó'})[value]||value;
const btn=(label,action,css='')=>'<button class="'+css+'" data-go="'+action+'">'+label+'</button>';
let v81LastQuestion='';
function updateOfflineStatus(){
  const message=document.getElementById('offline-message');
  if(message)message.hidden=navigator.onLine||document.body.dataset.page!=='home';
}
window.addEventListener('online',updateOfflineStatus);
window.addEventListener('offline',updateOfflineStatus);
window.addEventListener('load',()=>{
  if('serviceWorker' in navigator&&document.querySelector('link[rel=manifest]')){
    navigator.serviceWorker.register('/sw.js').catch(()=>console.warn('Chưa thể dùng ngoại tuyến'));
  }
  const warmMath=()=>{
    const connection=navigator.connection;
    const source=document.querySelector('meta[name="mathjax-src"]');
    if(!source||page!=='home'||document.hidden||!navigator.onLine||connection?.saveData||
       ['slow-2g','2g','3g'].includes(connection?.effectiveType)||document.getElementById('math-engine'))return;
    const link=document.createElement('link');
    link.rel='prefetch';
    link.as='script';
    link.href=source.content;
    document.head.append(link);
  };
  setTimeout(()=>{
    if(window.requestIdleCallback)window.requestIdleCallback(warmMath);
    else warmMath();
  },1800);
},{once:true});

// MathJax typesets the current document automatically on startup.
function loadMathForPage(){
  const source=document.querySelector('meta[name="mathjax-src"]');
  if(!source||document.getElementById('math-engine'))return;
  const script=document.createElement('script');
  const notice=document.createElement('div');
  notice.className='math-status';
  notice.setAttribute('role','status');
  notice.textContent='Đang tải công thức…';
  const host=modal.open?modal:document.body;
  const timer=setTimeout(()=>host.append(notice),300);
  function failed(){
    clearTimeout(timer);
    script.remove();
    notice.textContent='Không tải được công thức. ';
    const retry=document.createElement('button');
    retry.textContent='Thử lại';
    retry.onclick=()=>{notice.remove();loadMathForPage();};
    const close=document.createElement('button');
    close.textContent='Đóng';
    close.onclick=()=>notice.remove();
    notice.append(retry,close);
    host.append(notice);
  }
  script.id='math-engine';
  script.src=source.content;
  script.onerror=failed;
  script.onload=async()=>{
    try{
      await window.MathJax?.startup?.promise;
      if(!window.MathJax?.typesetPromise)throw Error('MathJax unavailable');
      clearTimeout(timer);
      notice.remove();
      document.querySelectorAll(mathSelector).forEach(field=>queueEssayPreview(field,0));
    }catch{failed();}
  };
  document.head.append(script);
}
function draw(html){
  if(page!=='exam'){journalLesson(null);journalTick();journalCursor=null;}
  if(page!=='home')loadMathForPage();
  const oldScroll=app.querySelector('.exam-scroll'),oldTop=oldScroll?.scrollTop||0,oldMap=app.querySelector('.exam-navigator')?.open,oldKey=v81LastQuestion;v81LastQuestion=page==='exam'&&run?run.attemptId+':'+run.index:'';document.body.dataset.page=page;updateAccount();syncSatTools();resetMedia();document.querySelectorAll('header [data-go]').forEach(b=>{const current=b.dataset.go===page||(b.dataset.go==='student'&&page==='results');if(current)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});app.className=sat()?'sat':'';app.innerHTML=html;const scroll=app.querySelector('.exam-scroll');if(scroll&&oldKey===v81LastQuestion){scroll.scrollTop=oldTop;if(oldMap)app.querySelector('.exam-navigator').open=true;}window.MathJax?.typesetPromise?.([app]).catch(()=>{});}

function updateAccount(){
  const name=document.querySelector('#account-name'),button=document.querySelector('#account-button');
  if(!name||!button)return;
  name.textContent=isAdmin?'Giáo viên':studentSession?.name||'';
  button.textContent=isAdmin||studentSession?'Đăng xuất':'Đăng nhập';
  if(isAdmin||studentSession)button.removeAttribute('aria-haspopup');else button.setAttribute('aria-haspopup','dialog');
}
async function restoreAccount(){
  try{if(db){isAdmin=await accessCheck(adminStatus());if(studentSession){const session=studentSession;const id=await accessCheck(studentRpc('studio_exam_session',{p_token:session.token}));if(studentSession===session&&id!==session.id)setStudentSession(null);}}}catch{}finally{updateAccount();}
}
document.addEventListener('click',e=>{
  if(e.target.closest('[data-account]')){
    if(isAdmin||studentSession)return go(isAdmin?'logout':'student-logout');
    const dialog=document.querySelector('#account-dialog');
    document.querySelector('#account-options').innerHTML='<p class="muted">Chọn loại tài khoản để tiếp tục.</p><div class="role-options">'+btn('Học sinh','student')+btn('Giáo viên','admin')+'</div>';
    dialog.showModal();
  }else if(e.target.closest('#account-dialog [data-go]'))document.querySelector('#account-dialog').close();
});

function popup(html){loadMathForPage();modal.querySelectorAll('[data-preview-action]').forEach(x=>x.remove());document.querySelector('#modalbody').innerHTML=html;if(!modal.open)modal.showModal();window.MathJax?.typesetPromise?.([modal]).catch(()=>{});}
function rememberTrack(id){
  try{localStorage.setItem('tmath-last-track',id);}catch{}
}
function practicePicker(){
  let last;
  try{last=localStorage.getItem('tmath-last-track');}catch{}
  const id=trackIds.includes(last)?last:'vn';
  return `<section class="panel practice-picker">
    <label>Chọn lộ trình luyện tập<select id="practice-route">${trackOptions(id)}</select></label>
    ${btn('Bắt đầu',id,'primary')}
    <p aria-live="polite"></p>
  </section>`;
}
function syncPracticePicker(){
  const select=document.querySelector('#practice-route');
  if(!select)return;
  const panel=select.closest('.practice-picker');
  const hints={vn:'Luyện theo chương hoặc thi thử THPT trong 45 hoặc 90 phút.',vietmath:'Luyện Toán lớp 10–12 bằng tiếng Anh.',sat:'Luyện từng kỹ năng hoặc thi thử SAT với hai phần, mỗi phần 22 câu.',hsg:'Luyện Toán nâng cao theo chương và bồi dưỡng đội tuyển.'};
  function update(){
    panel.querySelector('p').textContent=hints[select.value];
    panel.querySelector('button').dataset.go=select.value;
  }
  select.onchange=()=>{rememberTrack(select.value);update();};
  update();
}
function home(){
  draw(`<p id="offline-message" role="status" hidden>Đang ngoại tuyến. Kết nối mạng để đăng nhập, tải bài mới hoặc đồng bộ kết quả.</p><section class="hero study">
    <div class="hero-content">
      <span class="eyebrow">TMath - Lớp Toán của thầy Tiến</span>
      <h1>${studentSession?'Chào '+esc(studentSession.name)+'!':'Hôm nay em<br>luyện gì?'}</h1>
      <p>${studentSession?'Em có thể làm bài thầy giao, luyện thêm hoặc xem lại kết quả.':'Em có thể luyện ngay hoặc đăng nhập để làm bài thầy giao và theo dõi tiến bộ.'}</p>
      ${canResume(run) ? btn('Tiếp tục bài đang làm','resume','primary') : ''}
      ${studentSession?'<div class="actions">'+btn('Hướng dẫn sử dụng web','student-guide')+'</div>':'<div class="actions">'+btn('Chọn lộ trình','choose-route',canResume(run)?'':'primary')+btn('Tìm hiểu về TMath','intro')+'</div>'}
    </div>
    <svg class="solids" viewBox="0 0 460 270" aria-hidden="true" fill="none">
      <defs>
        <radialGradient id="ball" cx=".3" cy=".23" r=".82"><stop stop-color="#ffffff"/><stop offset=".65" stop-color="#b8d9ff"/><stop offset="1" stop-color="#5589ce"/></radialGradient>
        <linearGradient id="cone"><stop stop-color="#dfefff"/><stop offset=".48" stop-color="#86b8ef"/><stop offset="1" stop-color="#3464a3"/></linearGradient>
      </defs>
      <g stroke="#91bafa" stroke-dasharray="4 5" opacity=".7">
        <path d="M30 208 406 39M54 62l362 162M221 10v249"/>
        <ellipse cx="232" cy="139" rx="209" ry="83" transform="rotate(-12 232 139)"/>
      </g>
      <path fill="#9dcaff" d="m221 34 86 44-86 46-86-46z"/>
      <path fill="#447fce" d="m135 78 86 46v100l-86-45z"/>
      <path fill="#2858a1" d="m307 78-86 46v100l86-45z"/>
      <path stroke="#e4f1ff" stroke-opacity=".7" d="m135 78 86 46 86-46m-86 46v100"/>
      <path fill="url(#cone)" d="M334 65 264 203a70 25 0 0 0 140 0z"/>
      <path stroke="#284f88" stroke-dasharray="5 4" d="M264 203a70 25 0 0 1 140 0m-70-138v138"/>
      <circle cx="128" cy="168" r="68" fill="url(#ball)"/>
      <ellipse cx="128" cy="168" rx="68" ry="19" stroke="#ffffff" transform="rotate(25 128 168)"/>
      <path stroke="#cbe2ff" stroke-width="3" d="M75 48v22M64 59h22m322 49v18m-9-9h18"/>
      <g fill="#e6f2ff" font-family="Georgia,serif" font-style="italic" font-size="21"><text x="92" y="93">πr²</text><text x="352" y="53">√x</text></g>
    </svg>
  </section>
  ${studentSession?'<section id="home-tasks" aria-label="Bài được giao"></section>':''}
  ${studentSession?practicePicker():`<h2 class="route-title" id="route-title" tabindex="-1">Chọn lộ trình</h2>
  <section class="tracks routes" aria-label="Lộ trình ôn tập">
    <article class="card">
      <div class="route-meta"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 27 16 5l12 22ZM16 5v22M16 23h4v4"/></svg>Lớp 10–12</div>
      <h2>${trackLabels.vn}</h2>
      <p>Luyện theo từng chương và bài học trong chương trình phổ thông.${studentSession?' Thi thử 45 hoặc 90 phút.':''}</p>

      ${btn('Luyện THPT','vn','primary')}
    </article>
    <article class="card">
      <div class="route-meta"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M3 7q7-3 13 2 6-5 13-2v19q-7-3-13 1-6-4-13-1ZM16 9v18"/></svg>Toán tiếng Anh</div>
      <h2>${trackLabels.vietmath}</h2>
      <p>Luyện Toán lớp 10–12 bằng tiếng Anh với ngân hàng câu hỏi riêng.</p>

      ${btn('Practice VietMath','vietmath','primary')}
    </article>
    <article class="card">
      <div class="route-meta"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 4v23h23M9 21l6-7 4 3 9-11m-7 0h7v7"/></svg>Digital SAT</div>
      <h2>${trackLabels.sat}</h2>
      <p>Luyện Toán SAT theo chủ đề và kỹ năng.${studentSession?' Thi thử hai phần, mỗi phần 22 câu.':''}</p>

      ${btn('Luyện SAT','sat','primary')}
    </article>
    <article class="card"><div class="route-meta"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3 29 13 24 28H8L3 13Z M16 3 8 28 29 13H3L24 28Z"/></svg>Lớp 10–12</div><h2>${trackLabels.hsg}</h2><p>Toán nâng cao và bồi dưỡng đội tuyển theo chương, bài.</p>${btn('Bồi dưỡng HSG','hsg','primary')}</article>
  </section>`}${studentSession?studentWorkspace():isAdmin?'<section class="panel"><h2>Không gian giáo viên</h2>'+btn('Quản lý lớp và đề','admin','primary')+'</section>':''}`);
  paintSeason(tmathOccasion(new Date()));
  updateOfflineStatus();

  if(studentSession){syncPracticePicker();void homeTasks(studentSession);}
}
function setup(){
  const hsg=track==='hsg';
  if(hsg&&![94,90,290].includes(duration))duration=94;
  if(!hsg&&duration===290)duration=90;
  const practiceTitle = '<div class="practice-heading"><span class="eyebrow">'+trackLabels[hsg?'hsg':v8English?'vietmath':sat()?'sat':'vn']+'</span><h1>'+say('Thiết lập bài luyện','Practice settings')+'</h1></div>';
  const routePicker='<label>'+say('Lộ trình','Track')+' <select data-practice-track>'+trackOptions(hsg?'hsg':v8English?'vietmath':sat()?'sat':'vn')+'</select></label>';
  const classList=hsg?catalog.hsg||[]:db?catalog.grades:Object.keys(topics).map(k=>({grade:Number(k),name:'Lớp '+k}));
  const current=classList.find(g=>g.name===selectedClass)??classList.find(g=>g.grade===grade)??classList[0];
  selectedClass=current?.name??'';
  grade=current?.grade??12;
  if(!studentSession){draw(btn('Trang chủ','home')+practiceTitle+routePicker+'<p>'+say('Chế độ Khách · Kết quả không lưu.','Guest mode · Results are not saved.')+'</p>'+quickPanel()+btn(say('Đăng nhập để thi thử','Sign in for a timed test'),'student')+(v8English?vmOutline():''));return;}
  const choices=db?(current?.chapters??[]).map(ch=>'<fieldset data-chapter><legend><label><input type="checkbox" data-chapter-all checked> '+esc(ch.name)+'</label></legend><button type="button" data-only-chapter>Chỉ chọn chương này</button>'+ch.lessons.map(l=>'<label><input type="checkbox" name="topic" value="'+esc(l.id)+'" checked> '+esc(l.name)+'</label>').join('')+'</fieldset>').join('')
    :topics[grade].map(t=>'<label><input type="checkbox" name="topic" value="'+esc(t)+'" checked> '+esc(t)+'</label>').join('');
  const classOptions=classList.map(g=>'<option value="'+esc(uiTopic(g.name))+'" '+(g.name===selectedClass?'selected':'')+'>'+esc(uiTopic(g.name))+'</option>').join('');
  const format=vnFormats[duration===290?90:duration];
  const settings=sat()
    ? '<p>'+satBlueprint.modules+' phần, '+(satBlueprint.scored+satBlueprint.experimental)+' câu trong '+satBlueprint.limit_sec/60+' phút mỗi phần. '+satBlueprint.experimental+' câu thử nghiệm không tính điểm mỗi phần. Độ khó phần sau được điều chỉnh theo kết quả phần trước. Để luyện theo chủ đề, em hãy chọn Luyện nhanh.</p>'

    :  '<label>Định dạng đề <select id="duration">'+(hsg?[[94,'90 phút · 12/2/4 + 4 tự luận'],[90,'90 phút · 12/4/6'],[290,'Ôn thi HSG thành phố · 90 phút · 12/4/6']]:[[90,'90 phút · 12/4/6'],[45,'45 phút · 12/2/4'],[94,'90 phút · 12/2/4 + 4 tự luận'],[190,'Ôn thi tốt nghiệp THPT · 90 phút']]).map(([m,l])=>'<option value="'+m+'" '+(m===duration?'selected':'')+'>'+l+'</option>').join('')+'</select></label><p>'+format.mc+' nhiều lựa chọn · '+format.tf+' đúng/sai (4 ý/câu) · '+format.short+' trả lời ngắn'+(format.essay?' · 4 tự luận. Điểm: 3/2/2/3.':' · Điểm: 3/4/3.')+'</p>'+(duration===290?'<p>Ma trận tham khảo theo đề Đà Nẵng mã 1001, ngày 24/3/2026. Tự chọn câu lớp 11 và 12 theo từng chủ đề của đề gốc.</p>':duration===190?graduationDescription():'<label>Khối lớp <select id="grade">'+classOptions+'</select></label><div class="actions"><button data-topics="all">Chọn tất cả</button><button data-topics="none">Bỏ chọn tất cả</button></div>'+choices);
  draw(practiceTitle+routePicker+'<div class="learning-grid">'+quickPanel()+'<section class="panel"><h2>'+say('Thi thử có tính giờ','Timed practice test')+'</h2>'+(settings)+(!sat()?'<label>Chấm Đúng/Sai<select id="self-tf-rule"><option value="ladder">Bậc thang</option><option value="equal">Chia đều</option></select></label>':'')+'<label><input type="checkbox" id="self-shuffle"> '+say('Đảo phương án trắc nghiệm','Shuffle answer choices')+'</label>'+(!config.url?'<p class="muted">'+say('Chế độ xem thử với câu mẫu.','Preview mode with sample questions.')+'</p>':'')+'<p id="availability" role="status"></p>'+btn(say('Bắt đầu làm bài','Start Practice'),'start','primary')+'<p class="muted" role="status" id="setup-error"></p></section></div>');updateAvailability();
}
function makeSat(d,n,hard=false,spr=false){const a=n+2,b=n%7+2;let q='',answer,why,figure='';switch(d){case 0:q=hard?'If '+math(a+'(x-'+b+')+'+b+'='+ (a*a+b))+', what is '+math('x')+'?':'If '+math(a+'x+'+b+'='+(a*b+b))+', what is '+math('x')+'?';answer=hard?a+b:b;why='Isolate the expression containing x, then solve for x.';break;
case 1:q='The function '+math('f(x)=(x-'+a+')^2+'+b)+' is defined for all real x. What is the '+(hard?'value of '+math('f('+ (a+2)+')'):'minimum value of f')+'?';answer=hard?4+b:b;why=hard?'Substitute the given x-value. The squared term equals 4.':'The squared term is zero at '+math('x='+a)+'.';break;
case 2:q=hard?'A value of '+(a*10)+' increases by 20%. What is the new value?':'A line of best fit is given by '+math('y=2x+3')+'. What value of y does it predict when '+math('x='+a)+'?';answer=hard?a*12:2*a+3;why=hard?'Multiply the initial value by 1.2.':'Substitute the given x-value into the equation.';if(!hard)figure=scatter(a,answer);break;
default:q='The right triangle shown has legs of lengths '+(3*b)+' and '+(4*b)+'. What is the length x of its hypotenuse?';answer=5*b;why='Apply the Pythagorean theorem. The side lengths form a scaled 3–4–5 triangle.';figure=triangle(3*b,4*b);}
return makeQuestion(q,answer,why,domains[d],spr?'short':'mc',figure);}
function makeQuestion(q,a,why,topic,type='mc',figure=''){const choices=type==='mc'?pick([a,a+1,a+2,a+3],4).map(String):[];return {q,answer:type==='tf'?a:String(a),why,topic,type,figure,choices};}
function makeVn(g,t,n,type){const a=n+2,b=n%5+2;let q,ans,why,figure='';switch(t){
case 'Hàm số bậc hai': q='Cho hàm số '+math('f(x)=(x-'+a+')^2+'+b)+'. Tìm giá trị nhỏ nhất.';ans=b;why='Bình phương không âm và bằng 0 khi x = '+a+'.';break;
case 'Hệ thức lượng':q='Cho tam giác vuông có hai cạnh góc vuông dài '+(3*b)+' và '+(4*b)+'. Tính cạnh huyền x.';ans=5*b;why='Áp dụng định lý Pythagore.';figure=triangle(3*b,4*b);break;
case 'Lượng giác':q='Tính '+math(a+'\\sin(\\pi/2)+'+b)+'.';ans=a+b;why='Giá trị của sin tại π/2 bằng 1.';break;
case 'Dãy số':q='Cấp số cộng có '+math('u_1='+a)+', công sai '+math('d='+b)+'. Tính '+math('u_5')+'.';ans=a+4*b;why='Dùng công thức '+math('u_5=u_1+4d')+'.';break;
case 'Đạo hàm':q='Cho '+math('f(x)=x^2+'+b+'x')+'. Tính '+math("f'("+a+")")+'.';ans=2*a+b;why=math("f'(x)=2x+"+b)+'.';break;
case 'Ứng dụng đạo hàm':q='Cho '+math('f(x)=-(x-'+a+')^2+'+b)+'. Tìm giá trị lớn nhất trên '+math('[0,'+(2*a)+']')+'.';ans=b;why='Bình phương bằng 0 tại x = '+a+', thuộc đoạn đã cho.';break;
case 'Nguyên hàm':q='Tính '+math('\\int_0^'+a+' 2x\\,dx')+'.';ans=a*a;why='Thay cận vào nguyên hàm '+math('x^2')+'.';break;
default:q=t==='Xác suất có điều kiện'?'Biết kết quả xúc xắc là số chẵn. Có bao nhiêu giá trị có thể xảy ra?':'Gieo một xúc xắc. Có bao nhiêu kết quả là số chẵn?';ans=3;why='Các giá trị chẵn là 2, 4 và 6.';}
const item=makeQuestion(q,ans,why,t,type,figure);if(type==='tf'){item.statements=[ans,ans+1,ans+2,ans].map((x,i)=>i===3?'Kết quả là số nguyên.':'Kết quả bằng '+x+'.');item.answer=[true,false,false,true];}return item;}
function buildVnTest(examBank,duration,grade,chosen,allSelected,cutoff,route='vn'){
  const used=new Set();
  const leaves=catalogLeaves();
  const chosenChapters=new Set(leaves.filter(x=>chosen.includes(x.id)).map(x=>x.topic));

  return duration===190?graduationPick(examBank,cutoff):Object.entries(vnFormats[duration]).flatMap(([type,count])=>Array.from({length:count},(_,i)=>{
    const topic=chosen[i%chosen.length];
    const candidates=examBank.filter(x=>(x.status??'published')==='published'&&x.track===route&&Number(x.grade)===grade&&(x.catalog_id?chosen.includes(x.catalog_id):(route==='vn'&&(allSelected||chosenChapters.has(x.topic)||chosen.includes(x.topic))))&&x.type===type&&!used.has(x.id));
    const preferred=candidates.filter(x=>(x.catalog_id??x.topic)===topic);
    const q=pick(preferred.length?preferred:candidates,1)[0];
    if(q)used.add(q.id);
    return q||(db||route!=='vn'?null:makeVn(grade,topic,i,type));
  }));
}
async function start(){
  if(!studentSession||page!=='setup')return;
  const session=studentSession;
  const chosen=[...document.querySelectorAll('[name=topic]:checked')].map(x=>x.value);
  const notice=document.querySelector('#setup-error');
  if(!sat()&&duration===190&&!graduationScope(catalog,graduationChapter)){notice.textContent='Chọn chương cuối đã học.';return;}
  if(!sat()&&duration!==190&&duration!==290&&!chosen.length){notice.textContent='Chọn ít nhất một chương.';return;}
  const settings={track,grade,duration,domain,selectedClass,selectedSkill,graduationChapter};const rule=document.querySelector('#self-tf-rule')?.value||'ladder',shuffle=!!document.querySelector('#self-shuffle')?.checked,english=v8English;
  if(busy)return;
  busy=true;
  notice.textContent=say('Đang tải ngân hàng câu hỏi…','Loading question bank…');
  try{if(!await verifyExam())return;await loadBank({summary:true,route:track});}catch{notice.textContent=say('Không tải được ngân hàng. Hãy thử lại.','Could not load the question bank. Try again.');return;}finally{busy=false;}
  if(session!==studentSession||page!=='setup'||track!==settings.track||grade!==settings.grade||duration!==settings.duration||domain!==settings.domain||selectedClass!==settings.selectedClass||selectedSkill!==settings.selectedSkill||graduationChapter!==settings.graduationChapter)return;
  let examBank=scopeEligibleBank(bank).filter(q=>!q.vietmath);if(english&&!sat()){try{await v8LoadTranslations(true);examBank=v8TranslatedPool(scopeEligibleBank(bank));}catch(e){notice.textContent='Không tải được bản dịch: '+e.message;return;}}
  if(session!==studentSession||page!=='setup'||duration!==settings.duration||graduationChapter!==settings.graduationChapter)return;
  let questions,second=null;
  if(sat()){
    try{
      const pool=examBank.filter(q=>q.track==='sat');
      const test=buildSatTest(satBlueprint,pool);
      questions=test.sections[0].questions;
      second=[test.sections[1].questions,satHardVariant(test,pool)];
    }catch(error){notice.textContent=error.message;return;}
  }else if(track==='hsg'){
    const plan=hsgPlan(examBank,duration,chosen,grade,hsgLeaves());
    if(plan.missing.length){notice.textContent='Còn thiếu '+plan.missing.join(', ')+'.';return;}
    questions=duration===290?plan.draw():buildVnTest(examBank,duration,grade,chosen,false,null,'hsg');
  }else questions=buildVnTest(examBank,duration,grade,chosen,document.querySelectorAll('[name=topic]').length===chosen.length,graduationChapter);
  if(!questions||questions.some(q=>!q)||(sat()&&(!second||second.some(module=>!module)))){
    notice.textContent=(english?'Chưa đủ câu hỏi tiếng Anh trong phạm vi đã chọn. ':'' )+((!sat()&&duration===190?graduationShortage(examBank):shortage(chosen,chosen.length===document.querySelectorAll("[name=topic]").length))||say('Ngân hàng chưa đủ câu theo loại và chương đã chọn. Chọn thêm chương hoặc thử cấu hình ngắn hơn.','The bank does not have enough questions of each type for this scope. Try a different scope or ask the administrator to add questions.'));
    return;
  }
  try{
    questions=await v81Hydrate(questions);
    if(second){
      second=await Promise.all(second.map(v81Hydrate));
      for(const next of second){
        const sections=[questions,next].map((items,i)=>({module:i+1,questions:items,limit_sec:satBlueprint.limit_sec}));
        const violations=validateSatTest({sections});
        if(violations.length)throw Error(violations.join('; '));
      }
    }
  }catch(e){notice.textContent=e.message;return;}
  if(session!==studentSession||page!=='setup'||track!==settings.track||grade!==settings.grade||duration!==settings.duration||domain!==settings.domain||selectedClass!==settings.selectedClass||selectedSkill!==settings.selectedSkill||graduationChapter!==settings.graduationChapter)return;
  run={attemptId:crypto.randomUUID(),studentId:studentSession?.id??null,track,domain,skill:selectedSkill,duration:track==='hsg'?90:sat()?satBlueprint.limit_sec/60:vnLimits[duration]/60,vnFormat:sat()?null:duration===290?90:duration,graduationChapter:duration===190&&!sat()?graduationChapter:null,second:second?.map(qs=>configureQuestions(qs,rule,shuffle)),questions:configureQuestions(questions,rule,shuffle),language:english?'en':'vi',index:0,module:1,end:Date.now()+(track==='hsg'?5400:sat()?satBlueprint.limit_sec:vnLimits[duration])*1000,answers:{},flags:{},eliminated:{},notes:{},highlights:{},hidden:false};
  persist();void v81Register(run);exam();
}
const graduationPlan=[[10,'mc','Easy',1],[11,'mc','Easy',1],[11,'mc','Medium',1],[11,'short','Medium',1],[12,'mc','Easy',5],[12,'mc','Medium',3],[12,'mc','Hard',1],[12,'tf','Easy',1],[12,'tf','Medium',2],[12,'tf','Hard',1],[12,'short','Medium',2],[12,'short','Hard',3]];
function graduationChapters(tree=catalog){return (tree.grades||[]).filter(g=>Number(g.grade)===12).flatMap(g=>(g.chapters||[]).map((ch,i)=>({key:JSON.stringify([g.name,ch.name]),name:g.name,chapter:ch.name,chapters:g.chapters.slice(0,i+1)})));}
function graduationScope(tree,cutoff){const item=graduationChapters(tree).find(c=>c.key===cutoff);if(!item)return null;const ids=new Set(),topics=new Set();for(const ch of item.chapters){topics.add(ch.name);for(const l of ch.lessons||[])ids.add(l.id);}return {item,ids,topics};}
function graduationEligible(q,scope){if(!scope||q.track!=='vn'||(q.status??'published')!=='published')return false;const g=Number(q.grade);if(g===10||g===11)return true;if(g!==12)return false;return q.catalog_id?scope.ids.has(q.catalog_id):scope.topics.has(q.topic);}
function graduationBuild(pool,cutoff=graduationChapter,tree=catalog){const scope=graduationScope(tree,cutoff);if(!scope)return {questions:[],missing:['Chọn chương lớp 12 đã học đến.']};const eligible=pool.filter(q=>graduationEligible(q,scope));const used=new Set(),questions=[],missing=[];for(const [g,t,d,n] of graduationPlan){const candidates=pick(eligible.filter(q=>Number(q.grade)===g&&q.type===t&&q.difficulty===d),eligible.length);let count=0;for(const q of candidates){if(count===n)break;const key=canonicalQuestion(q);if(used.has(key))continue;used.add(key);questions.push(q);count++;}if(count<n)missing.push('Lớp '+g+' · '+bankTypes[t]+' · '+d+': thiếu '+(n-count));}return {questions,missing};}
function graduationPick(pool,cutoff=graduationChapter,tree=catalog){const r=graduationBuild(pool,cutoff,tree);return r.missing.length?null:r.questions.sort((a,b)=>['mc','tf','short'].indexOf(a.type)-['mc','tf','short'].indexOf(b.type));}
function graduationShortage(pool){return graduationBuild(pool).missing.join('; ');}
function graduationDescription(){const list=graduationChapters();
if(!list.some(c=>c.key===graduationChapter))graduationChapter='';const scope=graduationScope(catalog,graduationChapter);return '<label>Đã học đến chương nào của lớp 12? <select id="graduation-chapter"><option value="">Chọn chương cuối đã học</option>'+list.map(c=>'<option value="'+esc(c.key)+'" '+(c.key===graduationChapter?'selected':'')+'>'+esc(c.name+' / '+c.chapter)+'</option>').join('')+'</select></label><p id="graduation-scope">'+graduationScopeText(scope)+'</p><p>Ma trận luyện tập TMath: lớp 10 (1 câu), lớp 11 (3 câu), lớp 12 (18 câu). Cấu trúc 12 trắc nghiệm, 4 đúng/sai, 6 trả lời ngắn · 90 phút. Phân bổ đề xuất, không phải ma trận chính thức cố định.</p>';}
function graduationScopeText(scope){return scope?'Phạm vi: toàn bộ lớp 10, 11 và '+esc(scope.item.name)+' từ '+esc(scope.item.chapters[0].name)+' đến '+esc(scope.item.chapter)+'. Không lấy câu ngoài phạm vi.':'Chọn chương cuối đã học để giới hạn phạm vi đề.';}
let v81SaveError=false;
// Sync failures belong to a specific attempt, never the next exam.
const failedCheckpoints=new WeakSet();
function saveWarning(r){
 if(r.pending&&r.retryAt&&!r.busy)return 'Chưa nộp được bài.';
 if(v81SaveError)return 'Chưa lưu được trên thiết bị.';
 if(!navigator.onLine)return 'Mất kết nối mạng.';
 return failedCheckpoints.has(r)?'Chưa đồng bộ bài làm.':'';
}
function updateSaveWarning(r){
 if(run!==r||!r)return;
 const notice=document.querySelector('.save-warning');
 if(!notice)return;
 const text=saveWarning(r);
 notice.hidden=!text;
 if(notice.firstElementChild.textContent!==text)notice.firstElementChild.textContent=text;
}
function v81DraftStatus(){return v81SaveError?'Không lưu được trên thiết bị':!navigator.onLine?'Đã lưu trên thiết bị · offline':'Đã lưu trên thiết bị';}
function persist(){if(page==='exam'&&run)journalTrack(run);if(run?.mode==='assignment')saveTask(run);else try{save('studio-run',run);v81SaveError=false;}catch{v81SaveError=true;}const status=document.querySelector('#exam-save-status');if(status)status.textContent=v81DraftStatus();updateSaveWarning(run);}
document.addEventListener('click',async event=>{
 if(!event.target.closest('[data-retry-save]')||page!=='exam'||!run)return;
 const r=run;
 persist();
 if(r.mode==='assignment'&&navigator.onLine){
  if(r.pending&&r.retryAt)await submitTask(r);
  else await checkpointTask(r);
 }
 updateSaveWarning(r);
});
window.addEventListener('online',()=>{if(run){persist();if(run.mode!=='assignment'&&!run.hsg)void v81Register(run);}});window.addEventListener('offline',()=>{if(run)persist();});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&run)persist();});
window.addEventListener('pagehide',()=>{if(run)persist();});
function answered(q,a){return answerPresence(q,a);}
function numeric(value){const v=String(value).trim().replace(',','.');if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:\/[+-]?(?:\d+(?:\.\d*)?|\.\d+))?$/.test(v))return NaN;const [p,d=1]=v.split('/');return Number(p)/Number(d);}
function points(q,a,route=q.track||track){if(q.type==='essay'||!answered(q,a))return 0;if(q.type==='tf')return tfCredit(q.answer.filter((v,i)=>v===a[i]).length,q.tf_rule);if(q.type==='short'&&route==='sat')return String(q.answer).split(';').some(key=>satMatches(a,key))?1:0;if(q.type==='short')return !!vnResponse(a)&&!String(q.answer).includes(';')&&Number.isFinite(numeric(a))&&Math.abs(numeric(a)-numeric(q.answer))<1e-8?1:0;return a===q.answer?1:0;}
function resultPoints(r,i){const verified=r.verification==='server_snapshot'||r.verification==='server_current_version';return verified&&Number.isFinite(r.scores?.[i])?r.scores[i]:points(r.questions[i],r.answers?.[i],r.track);}
function verificationText(r){return r.verification==='server_snapshot'?'Đã chấm theo bản lưu trên máy chủ':r.verification==='server_current_version'?'Đã chấm theo phiên bản ngân hàng khi nộp':r.studentId||r.verification?'Kết quả cũ hoặc chưa được máy chủ xác thực':'Kết quả luyện tập trên thiết bị';}
const part=q=>q.type==='mc'?'I':q.type==='tf'?'II':q.type==='essay'?'IV':'III';
function satResponse(value){
  if(typeof value!=='string')return null;
  const text=value;
  const limit=text.startsWith('-')?6:5;
  if(text.length>limit||! /^-?(?:\d+(?:\.\d+)?|\.\d+|\d+\/\d+)$/.test(text))return null;
  const number=numeric(text);
  return Number.isFinite(number)?{text,number}:null;
}
function satMatches(value,expected){
  const response=satResponse(value);
  const exact=numeric(expected);
  if(!response||!Number.isFinite(exact))return false;
  const equal=(a,b)=>Math.abs(a-b)<1e-10;
  if(equal(response.number,exact))return true;
  if(!response.text.includes('.'))return false;
  const magnitude=Math.abs(exact);
  const full=String(magnitude);
  if(!full.includes('e')&&full.replace(/^0\./,'.').length<=5)return false;
  const whole=response.text.replace(/^-/,'').split('.')[0];
  const precision=Math.min(4,4-whole.length);
  if(precision<1)return false;
  const factor=10**precision;
  const scaled=magnitude*factor;
  return [Math.floor(scaled+1e-9),Math.round(scaled)].some(n=>equal(response.number,Math.sign(exact)*n/factor));
}
function optionPrefix(type,index){
 return type==='tf'?('abcd'[index]+')'):('ABCD'[index]+'.');
}
function reviewOptions(q){
 const items=q.type==='tf'?q.statements:q.type==='mc'?q.choices:null;
 return (items||[]).map((value,i)=>'<p class="review-option"><b>'+optionPrefix(q.type,i)+'</b> '+richText(value)+'</p>').join('');
}
function labelledAnswer(q,value){
 const i=q.type==='mc'&&value!=null?q.choices?.indexOf(value):-1;
 return i>=0?optionPrefix('mc',i)+' '+value:value;
}
function choiceControls(q,i,answer){
  return q.choices.map((value,j)=>{
    const letter='ABCD'[j];
    const eliminated=run.eliminated[i]?.includes(j)??false;
    const label=eliminated?say('Khôi phục phương án ','Restore option '):say('Loại phương án ','Eliminate option ');
    return `<div class="option">
      <button data-go="answer:${j}" class="choice-button ${answer===value?'selected':''} ${eliminated?'eliminated':''}" aria-pressed="${answer===value}" ${eliminated?'disabled':''}><span class="choice-letter">${optionPrefix(q.type,j)}</span><span class="choice-value">${richText(value)}</span></button>
      <button data-go="eliminate:${j}" class="choice-eliminator" aria-pressed="${eliminated}" aria-label="${label+letter}" title="${label+letter}"><s aria-hidden="true">${letter}</s></button>
    </div>`;
  }).join('');
}
function truthControls(q,i,answer){
  const rows=q.statements.map((statement,j)=>`<tr><th scope="row">${optionPrefix('tf',j)} ${richText(statement)}</th>${[true,false].map(value=>`<td><label class="truth-box"><input type="radio" name="truth-${i}-${j}" data-truth="${j}" value="${value}" aria-label="Ý ${'abcd'[j]}, ${value?'Đúng':'Sai'}" ${answer?.[j]===value?'checked':''}><span aria-hidden="true">✓</span></label></td>`).join('')}</tr>`).join('');
  return '<table class="truth-table"><thead><tr><th scope="col">Mệnh đề</th><th scope="col">Đúng</th><th scope="col">Sai</th></tr></thead><tbody>'+rows+'</tbody></table>';
}
function shortControls(answer){
  if(!sat()){
    const legacy=String(Array.isArray(answer)?answer.join(''):answer??'').replace(/\s/g,'').replace(/[−–]/g,'-').replace(/\./g,',');
    const chars=vnPrefix(legacy)?legacy:'';
    if(answer!=null&&String(answer)!==chars&&run&&!run.checked?.[run.index]){run.answers[run.index]=chars;persist();}
    return '<fieldset class="short-grid"><legend>Đáp số</legend><div>'+Array.from({length:4},(_,i)=>`<input data-short-cell="${i}" maxlength="1" inputmode="text" autocomplete="off" spellcheck="false" aria-label="Ô ${i+1}" value="${esc(chars[i]??'')}" ${i>chars.length?'disabled':''}>`).join('')+'</div><p class="muted">Điền từ trái sang phải. Dấu trừ và dấu phẩy mỗi dấu chiếm một ô.</p></fieldset>';
  }
  return `<label>Câu trả lời của em <input id="short" maxlength="6" autocomplete="off" spellcheck="false" value="${esc(answer)}" aria-describedby="answer-preview sat-format"></label>
    <div class="answer-preview"><strong>Xem trước đáp án</strong> <output id="answer-preview" for="short" aria-live="polite"></output></div>
    <p id="sat-format" class="muted" role="status"></p>
    <details class="spr-directions"><summary>Hướng dẫn nhập đáp án</summary>
      <ul><li>Nhập một đáp án, tối đa 5 ký tự với số không âm hoặc 6 ký tự nếu có dấu trừ.</li><li>Use an integer, a decimal, or a fraction. For a mixed number, use an improper fraction or a decimal.</li><li>If a fraction does not fit, enter the decimal. If the decimal does not fit, round or truncate using the available digits.</li><li>Không nhập khoảng trắng, dấu phẩy, ký hiệu tiền tệ hay phần trăm.</li></ul>
      <table><thead><tr><th>Đáp án</th><th>Ví dụ hợp lệ</th><th>Ví dụ không được điểm</th></tr></thead><tbody><tr><td>3.5</td><td>3.5, 3.50, 7/2</td><td>3 1/2</td></tr><tr><td>2/3</td><td>2/3, .6666, .6667, 0.666, 0.667</td><td>.66, .67</td></tr><tr><td>−1/3</td><td>-1/3, -.3333, -0.333</td><td>-.33, -0.33</td></tr></tbody></table>
    </details>`;
}
function writeShortCells(){
  const cells=[...app.querySelectorAll('[data-short-cell]')];
  const previous=String(run.answers[run.index]??'');
  let text=cells.map(cell=>cell.value).join('');
  if(!vnPrefix(text))text=vnPrefix(previous)?previous:'';
  // A deleted character shifts the remaining digits left; no interior blank can be saved.
  cells.forEach((cell,i)=>{cell.value=text[i]??'';cell.disabled=i>text.length;});
  run.answers[run.index]=text;
  persist();
  return cells;
}
function examNavigation(r,i,lo,hi,quick=false){
 const previous=i>lo?btn(say('Câu trước','Previous'),'jump:'+(i-1)):'';
 const next=i+1<hi?btn(say('Câu tiếp','Next'),'jump:'+(i+1)):'';
 const action=quick?(r.checked[i]?btn(r.questions.every((_,j)=>r.checked[j])?say('Xem kết quả','View results'):say('Câu tiếp','Next'),'quick-next','primary'):btn(say('Kiểm tra','Check answer'),'quick-check','primary')):(i===hi-1?btn(say('Nộp bài','Submit Module'),'submit','primary'):'');
 const warning=saveWarning(r);
 return '<div class="save-warning" '+(warning?'':'hidden')+'><span role="alert">'+warning+'</span><button type="button" data-retry-save>Thử lại</button></div><div class="exam-bottom"><span class="exam-save" role="status" id="exam-save-status">'+v81DraftStatus()+'</span><details class="exam-navigator"><summary>'+say('Câu ','Question ')+(i-lo+1)+' / '+(hi-lo)+' <span aria-hidden="true">⌃</span></summary>'+questionMap(r)+'</details><div class="exam-actions">'+(quick?'':previous+next)+action+'</div></div>';
}
function questionFigure(q){return (q.figure?'<div class="figure">'+q.figure+'</div>':'')+(q.image?'<img class="figure" src="'+esc(q.image)+'" loading="lazy" decoding="async" alt="'+esc(q.image_alt||q.alt||'Hình minh họa toán học')+'">':'');}
function positionBar(position,total){
  return '<progress class="question-position" aria-label="'+say('Vị trí câu hỏi','Question position')+'" value="'+position+'" max="'+total+'"></progress>';
}
function exam(){page='exam';journalTrack(run);track=run.track;if(run.mode==='quick'){quickQuestion();return;}const i=run.index,q=run.questions[i],a=run.answers[i],lo=sat()&&run.mode!=='assignment'?(run.module-1)*22:0,hi=sat()&&run.mode!=='assignment'?lo+22:run.questions.length;let controls='';
if(q.type==='mc')controls=choiceControls(q,i,a);
if(q.type==='tf')controls=truthControls(q,i,a);
if(q.type==='short')controls=shortControls(a);if(q.type==='essay')controls=essayControls(a,run.mode==='assignment'?run.drives:null,i);
draw('<div class="toolbar"><strong>'+(sat()?'Phần '+run.module:'Phần '+part(q))+'</strong><span id="timer" role="timer"></span>'+btn(run.hidden?say('Hiện giờ','Show timer'):say('Ẩn giờ','Hide timer'),'clock')+(run.mode==='assignment'?'':btn(say('Tạm dừng','Exit'),'home'))+(sat()?btn('Ghi chú','note')+btn('Đánh dấu','highlight')+btn('Đọc từng dòng','reader'):'')+'<span id="warning" aria-live="polite"></span></div><div class="exam-scroll">'+(sat()?'':'<div class="actions exam-sections">'+[...new Set(run.questions.map(part))].map(p=>btn('Phần '+p,'jump:'+run.questions.findIndex(x=>part(x)===p))).join('')+'</div>')+'<section class="panel question">'+positionBar(i-lo+1,hi-lo)+'<div class="actions"><strong>'+say('Câu '+(i+1)+' / '+hi,'Question '+(i-lo+1)+' / 22')+'</strong>'+btn(run.flags[i]?say('Đã đánh dấu','Marked for review'):say('Đánh dấu','Mark for Review'),'flag',run.flags[i]?'marked':'')+'</div><div id="prompt" class="question-content" style="margin-top:15px">'+(run.highlights[i]?'<mark>'+richText(q.q)+'</mark>':richText(q.q))+'</div>'+questionFigure(q)+controls+'</section></div>'+examNavigation(run,i,lo,hi));tick();preview();}
function preview(){
  const input=document.querySelector('#short'),out=document.querySelector('#answer-preview');
  if(!input||!out)return;
  const value=input.value,response=satResponse(value);
  input.setAttribute('aria-invalid',String(Boolean(value&&!response)));
  document.querySelector('#sat-format').textContent=value&&!response?'Nhập số nguyên, số thập phân hoặc phân số trong giới hạn ký tự.':'';
  out.textContent=response?response.text:'—';
  if(response?.text.includes('/')){
    const [numerator,denominator]=response.text.replace(/^-/,'').split('/');
    out.textContent=math((response.text.startsWith('-')?'-':'')+'\\frac{'+numerator+'}{'+denominator+'}');
    window.MathJax?.typesetPromise?.([out]).catch(()=>{});
  }
}
function tick(){if(page!=='exam'||!run||run.mode==='quick')return;const left=Math.max(0,Math.ceil((run.end-Date.now())/1000));if(!document.querySelector('#timer'))return;document.querySelector('#timer').textContent=run.hidden?'':Math.floor(left/60)+':'+String(left%60).padStart(2,'0');document.querySelector('#warning').textContent=left<=300?say('Còn không quá 5 phút','5 minutes or less remaining'):'';if(!left&&!(run.retryAt>Date.now()))submit();}
setInterval(tick,1000);
function submit(){journalTrack(run);if(modal.open)modal.close();if(run.hsg)return hsgGrade(run);if(run.mode==='assignment')return submitTask(run);if(run.mode!=='quick'&&sat()&&run.module===1){const correct=run.questions.reduce((s,q,i)=>s+(q.experimental?0:points(q,run.answers[i])),0);run.questions.push(...(run.second?.[correct>=satBlueprint.adaptiveCut?1:0]??[]));delete run.second;run.module=2;run.index=22;run.end=Math.min(run.end,Date.now())+satBlueprint.limit_sec*1000;persist();exam();return;}const result={...run,date:Date.now(),experimentalIds:run.questions.filter(q=>q.experimental).map(q=>q.id)};if(!v73QueueResult(result))return;lastResult=result;run=null;persist();tab='all';results(-1);void persistStudentResult(result);}
function vnScore(r){
  return Object.entries(r.vnFormat===94?{mc:3,tf:2,short:2}:vnWeights).reduce((total,[type,weight])=>{
    const group=r.questions.map((q,i)=>({q,i})).filter(({q})=>q.type===type);
    return total+(group.length?weight*group.reduce((sum,{q,i})=>sum+resultPoints(r,i),0)/group.length:0);
  },0);
}
function results(index){page='results';const r=index===-1?lastResult:studentSession?history[index]:null;if(!r){go('student');return;}reviewResult=r;track=r.track;v8English=track==='vn'&&(r.language==='en'||r.questions.some(q=>q.language==='en'));const counts=q=>(r.track!=='hsg'||q.type!=='essay')&&!q.experimental&&!r.experimentalIds?.includes(q.id);
const scored=r.questions.filter(counts).length;
const score=r.questions.reduce((s,q,i)=>s+(counts(q)?resultPoints(r,i):0),0);const groups=new Map();r.questions.forEach((q,i)=>{if(q.type==='essay'||!counts(q))return;for(const k of [q.topic,...(sat()&&r.mode!=='quick'?['Phần '+(i<22?1:2)]:[])]){const v=groups.get(k)||[0,0];v[0]+=resultPoints(r,i)===1;v[1]+=Number(answered(q,r.answers[i]));groups.set(k,v);}});
draw((studentSession?studentTabs('records'):btn('Trang chủ','home'))+(index===-1?'<p id="result-save-status" role="status">'+(r.saved?'Đã lưu vào Bài đã làm.':r.studentId?(r.saveFailed?'Chưa lưu được kết quả. '+btn('Thử lưu lại','retry-result'):''):say('Bài luyện khách không lưu vào lịch sử.','Guest practice is not saved.'))+'</p>':'')+'<div class="split"><section class="panel result-summary"><h2>'+say('Kết quả','Score Breakdown')+'</h2><div class="score">'+(r.track==='hsg'&&!scored?'Tự luận · Đối chiếu lời giải':sat()||(r.track==='hsg'&&!r.vnFormat)||r.mode==='quick'?Number(score.toFixed(2))+' / '+scored+(scored<r.questions.length?' · '+(r.questions.length-scored)+' câu không tính điểm':''):vnScore(r).toFixed(2)+(r.vnFormat===94?' / 7 · tự luận chờ chấm':' / 10'))+'</div><p class="muted">'+esc(verificationText(r))+'</p><p>'+say('Tỷ lệ câu đạt trọn điểm','Overall accuracy')+' · '+Math.round(r.questions.filter((q,i)=>counts(q)&&q.type!=='essay'&&resultPoints(r,i)===1).length/scored*100)+'%</p></section><section class="panel"><table><thead><tr><th>'+say('Nội dung','Group')+'</th><th>'+say('Đúng','Correct')+'</th><th>%</th></tr></thead><tbody>'+[...groups].map(([k,[a,b]])=>'<tr><td>'+esc(uiTopic(k))+'</td><td>'+a+' / '+b+'</td><td>'+(b?Math.round(a/b*100)+'%':'—')+'</td></tr>').join('')+'</tbody></table></section></div>'+questionMap(r,true)+resultPractice(r)+'<section class="panel" style="margin-top:18px"><h2>'+say('Xem lại từng câu','Review Questions')+'</h2><div class="actions">'+[['all',say('Tất cả','All')],['correct',say('Đúng','Correct')],['wrong',say('Sai hoặc đúng một phần','Incorrect or partial')],['blank',say('Bỏ trống','Unanswered')]].map(([k,v])=>btn(v,'filter:'+index+':'+k,tab===k?'selected':'')).join('')+'</div>'+r.questions.map((q,i)=>{const a=r.answers[i],p=resultPoints(r,i),status=q.type==='essay'?'pending':!answered(q,a)?'blank':p===1?'correct':'wrong';if(tab!=='all'&&tab!==status)return '';const format=v=>Array.isArray(v)?v.map((x,j)=>'abcd'[j]+') '+(x===true?say('Đúng','True'):x===false?say('Sai','False'):'–')).join(' · '):richText(labelledAnswer(q,v)??'–');return '<details data-review-index="'+i+'" class="'+status+'"><summary>'+say('Câu ','Question ')+(i+1)+' · '+esc(uiTopic(q.topic))+'</summary><p>'+richText(q.q)+'</p>'+(q.figure?'<div class="figure">'+q.figure+'</div>':'')+(q.image?'<img class="figure" src="'+esc(q.image)+'" alt="Question diagram">':'')+reviewOptions(q)+'<p>'+say('Đã chọn','Your answer')+' · '+format(a)+'<br>'+say('Đáp án','Correct answer')+' · '+format(q.answer)+'</p><p>'+richText(q.why)+'</p>'+reportButton(r,i)+'</details>';}).join('')+'</section>');}
let editingQuestion=null;
let deletingQuestions=false;
const bankFilters={search:'',topic:'',lesson:'',difficulty:'',status:''};
let bankSearchInput='';
const bankSelection=new Set();
const bankTypes={mc:'Nhiều lựa chọn',tf:'Đúng/Sai',short:'Trả lời ngắn',essay:'Tự luận'};
const bankTopic=q=>JSON.stringify([q.track,q.grade,q.topic]);
const editIcon='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15z"/></svg>';
const trashIcon='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7"/></svg>';
let bankPage=1,bankSize=10;
let bankCodes=new Map();
function matchesBankFilters(q){
  const query=bankFilters.search;
  return (!bankFilters.source||(bankFilters.source==='__missing__'?!q.source:(q.source||'')===bankFilters.source))&&(!bankFilters.ai||missingBankClass(q)||aiNeeds(aiReview.get(q.id))&&aiReview.has(q.id))&&scopeMatch('bank',q)&&(!query||searchText(bankCodes.get(q.id)).includes(query)||searchText(q.source).includes(query)||searchText(plainPrompt(q.q)).includes(query))&&(bankFilters.status?q.status===bankFilters.status:q.status!=='archived')&&(!bankFilters.topic||bankTopic(q)===bankFilters.topic)
    &&(!bankFilters.lesson||(q.catalog_id??'legacy')===bankFilters.lesson)
    &&(!bankFilters.difficulty||q.difficulty===bankFilters.difficulty);
}
function bankSelectionStatus(){
  const section=document.querySelector('#saved-bank');
  if(!section)return;
  const rows=bank.filter(matchesBankFilters);
  const count=rows.filter(q=>bankSelection.has(q.id)).length;
  const all=section.querySelector('#bank-all');
  all.checked=rows.length>0&&count===rows.length;
  all.indeterminate=count>0&&count<rows.length;
  all.disabled=!rows.length||deletingQuestions;
  const actions=section.querySelector('#bulk-actions');actions.hidden=!count;actions.querySelector('#bulk-count').textContent='Đã chọn '+count+' câu';
}
function renderSavedBank(message=''){
  const section=document.querySelector('#saved-bank');
  if(!section)return;
  const leaves=catalogLeaves();
  const paths=new Map(leaves.map(x=>[x.id,x.path]));
  const topics=new Map(bank.map(q=>[bankTopic(q),q.track==='vn'?'Lớp '+q.grade+' / '+q.topic:q.topic]));
  const topicRows=bank.filter(q=>!bankFilters.topic||bankTopic(q)===bankFilters.topic);
  const lessons=new Map(topicRows.map(q=>[q.catalog_id??'legacy',paths.get(q.catalog_id)??(q.catalog_id?'Mục đã bỏ · '+q.topic:'Chưa gắn bài/skill')]));
  if(!topics.has(bankFilters.topic))bankFilters.topic='';
  if(!lessons.has(bankFilters.lesson))bankFilters.lesson='';
  const options=(items,selected)=>[...items].map(([value,label])=>'<option value="'+esc(value)+'" '+(selected===value?'selected':'')+'>'+esc(label)+'</option>').join('');
  const leafById=new Map(leaves.map(l=>[l.id,l]));
  bankCodes=new Map(bank.map(q=>[q.id,internalQuestionId(q,leafById.get(q.catalog_id))]));
  const scope=subjectScope('bank',bank);
  const duplicates=bankDuplicates();
  const rows=sortBankRows(bank.filter(matchesBankFilters),leaves,bankOrder);
  section.filteredIds=rows.map(q=>q.id);
  const pages=Math.max(1,Math.ceil(rows.length/bankSize));
  bankPage=Math.min(bankPage,pages);
  const visible=rows.slice((bankPage-1)*bankSize,bankPage*bankSize);
  section.innerHTML=`<h2>Câu đã lưu <small>(${rows.length}/${bank.length})</small></h2>
    <form id="bank-search"><label>Tìm kiếm <input type="search" name="query" value="${esc(bankSearchInput)}" placeholder="ID nội bộ, nguồn, ID SAT hoặc nội dung đề..."></label><button class="primary">Tìm kiếm</button><button type="button" data-go="clear-search">Xóa tìm kiếm</button></form>
    <div class="bank-filters">
      <label>Sắp xếp theo <select data-bank-order="key">${options([['grade','Lớp'],['chapter','Chương / chủ đề'],['lesson','Bài / kỹ năng'],['date','Thời gian nhập']],bankOrder.key)}</select></label>
      <label>Thứ tự <select data-bank-order="direction">${options([['asc',bankOrder.key==='date'?'Cũ nhất trước':'Tăng dần'],['desc',bankOrder.key==='date'?'Mới nhất trước':'Giảm dần']],bankOrder.direction)}</select></label>
      <label>Nguồn <select data-bank-filter="source"><option value="">Tất cả</option>${options([...new Set(bank.map(q=>q.source).filter(Boolean))].sort().map(s=>[s,s]).concat([['__missing__','Chưa có nguồn']]),bankFilters.source)}</select></label><label>Trạng thái <select data-bank-filter="status"><option value="">Tất cả</option>${options(Object.entries(statusNames),bankFilters.status)}</select></label>${scope.fields.track}${scope.fields.topic}${scope.fields.catalog_id}<label>Mức độ <select data-bank-filter="difficulty"><option value="">Tất cả</option>${options(['Easy','Medium','Hard'].map(x=>[x,difficultyLabel(x)]),bankFilters.difficulty)}</select></label>
    </div>
    <div class="bank-extra">${scope.fields.grade||''}<label><input type="checkbox" data-ai-bank-filter ${bankFilters.ai?'checked':''}> Cần kiểm tra phân loại</label></div>
    <div class="actions bank-pagination"><label>Câu mỗi trang <select id="bank-size">${[10,20,50].map(n=>'<option '+(n===bankSize?'selected':'')+'>'+n+'</option>').join('')}</select></label><button data-turn="-1" ${bankPage===1?'disabled':''}>Trước</button><span>Trang ${bankPage} / ${pages}</span><button data-turn="1" ${bankPage===pages?'disabled':''}>Sau</button></div>${bulkPanel()}<p id="bank-feedback" role="status">${esc(message)}</p><div class="bank-toolbar"><label><input id="bank-all" type="checkbox"> Chọn tất cả câu đang lọc</label><button type="button" data-ai-old>AI phân loại câu cũ</button></div>`+
    (rows.length?'<div class="bank-head" aria-hidden="true"><span></span><b>Câu hỏi</b><b>ID nội bộ</b><b>Nguồn</b><b>Thời gian nhập</b><b>Thời gian sửa</b><b>Thao tác</b></div>'+visible.map(q=>`<article class="bank-row">
      <input type="checkbox" data-bank-select="${esc(q.id)}" aria-label="Chọn câu hỏi" ${bankSelection.has(q.id)?'checked':''} ${deletingQuestions?'disabled':''}>
      <details><summary>${esc(plainPrompt(q.q).replace(mediaPattern,'[Hình]').slice(0,110))}</summary><p>${esc(q.vietmath?'VietMath · '+(vmIndex.get(q.catalog_id)?.path||q.topic):(paths.get(q.catalog_id)??q.topic))} · ${esc(statusNames[q.status])} · ${esc(difficultyLabel(q.difficulty))} · ${esc(bankTypes[q.type]??q.type)}</p><p class="bank-question">${richText(q.q)}</p></details>
      <code class="bank-code">${esc(bankCodes.get(q.id))}</code><span class="bank-source">${esc(q.source||"—")}</span><time datetime="${esc(q.created_at)}">${Number.isFinite(Date.parse(q.created_at))?esc(dateLabel.format(new Date(q.created_at))):"—"}</time>
      <time class="edit-time">${q.lastEdit?esc(dateLabel.format(new Date(q.lastEdit))):"—"}</time><div class="bank-row-actions">${notesCell(q,duplicates)}
        ${adminIcon('preview','Xem trước câu hỏi','data-go','bank-preview:'+q.id)}
        ${adminIcon('edit','Sửa câu hỏi','data-go','edit-question:'+q.id,deletingQuestions)}
        ${adminIcon('remove','Đưa vào thùng rác','data-go','remove:'+q.id,deletingQuestions)}
        <details class="roster-more"><summary class="icon-btn" title="Xem thêm" aria-label="Xem thêm">${rowIcon('more')}</summary><div>
         <button data-go="versions:${esc(q.id)}"><svg aria-hidden="true" viewBox="0 0 24 24">${adminGlyphs.history}</svg>Lịch sử chỉnh sửa</button>
         <button data-go="bank-note:${esc(q.id)}"><svg aria-hidden="true" viewBox="0 0 24 24">${adminGlyphs.note}</svg>Ghi chú quản trị</button>
        </div></details>
      </div></article>`).join(''):'<p>Không có câu hỏi phù hợp.</p>');
  bankSelectionStatus();
  window.MathJax?.typesetPromise?.([section]).catch(()=>{});
}
function openQuestionEditor(id){
  const q=bank.find(row=>row.id===id);
  const f=document.querySelector('#question-form');
  if(isAdmin&&q&&!f?.closest('.bank-drawer'))showAdminView('editor');
  if(!isAdmin||!q||!f||f.querySelector('button[type="submit"]').disabled)return;
  resetMedia();
  editingQuestion=q;
  f.reset();
  f.elements.status.value=q.status;
  f.elements.track.value=q.vietmath?'vietmath':q.track;
  if(q.grade)f.elements.grade.value=q.grade;
  f.elements.type.value=q.type;
  f.elements.difficulty.value=q.difficulty;
  f.elements.chapter.value='';fields();
  f.elements.chapter.value=q.topic;if(f.elements.chapter.value)fields();
  const target=f.elements.topic;
  if([...target.options].some(option=>option.value===q.catalog_id))target.value=q.catalog_id;
  else {
    const old=document.createElement('option');
    old.value='existing';
    old.textContent=q.topic+' (phân loại hiện có)';
    target.prepend(old);
    target.value='existing';
  }
  f.elements.source.value=q.source||'';
  f.elements.q.value=q.q;
  f.elements.why.value=q.why??'';
  q.choices?.forEach((choice,i)=>{if(f.elements['option'+i])f.elements['option'+i].value=choice;});
  if(q.type==='mc')f.elements.correct.value=String(q.choices.indexOf(q.answer));
  if(q.type==='tf')q.statements.forEach((statement,i)=>{
    if(!f.elements['statement'+i])return;
    f.elements['statement'+i].value=statement;
    f.elements['truth'+i].value=String(q.answer[i]);
  });
  if(q.type==='short')f.elements.answer.value=q.answer;if(q.type==='essay')f.elements.essayAnswer.value=q.answer;
  f.querySelector('h2').textContent='Chỉnh sửa câu hỏi';
  f.querySelector('button[type="submit"]').textContent='Lưu thay đổi';
  f.querySelector('[data-go="cancel-edit"]').hidden=false;
  f.querySelector('#legacy-image').hidden=!q.image;
  f.querySelector('#form-feedback').textContent='';
  prepareEdit(f);
  if(!f.closest('.bank-drawer'))f.scrollIntoView({block:'start'});
  if(!f.closest('dialog:not([open])'))f.elements.q.focus({preventScroll:true});
}
async function deleteBankQuestions(ids){
  if(!isAdmin||deletingQuestions||!ids.length)return;
  if(!confirm('Xóa vĩnh viễn '+ids.length+' câu hỏi khỏi ngân hàng?'))return;
  deletingQuestions=true;
  renderSavedBank('Đang xóa…');
  const removed=new Set();
  let failed=false;
  try{
    for(let offset=0;offset<ids.length;offset+=100){
      const batch=ids.slice(offset,offset+100);
      const {data,error}=await db.from('studio_questions').delete().in('id',batch).select('id');
      if(error)throw error;
      for(const row of data)removed.add(row.id);
      if(data.length!==batch.length)failed=true;
    }
  }catch{failed=true;}
  finally{
    deletingQuestions=false;
    bank=bank.filter(q=>!removed.has(q.id));
    removed.forEach(id=>bankSelection.delete(id));
    if(editingQuestion&&removed.has(editingQuestion.id))admin();
    renderSavedBank('Đã xóa '+removed.size+'/'+ids.length+' câu.'+(failed?' Một số câu chưa xóa được. Hãy tải lại ngân hàng trước khi thử lại.':''));
  }
}
app.addEventListener('change',event=>{
  const target=event.target;
  if(target.dataset.bankFilter){
    const filter=target.dataset.bankFilter;
    bankPage=1;bankFilters[filter]=target.value;
    if(filter==='topic')bankFilters.lesson='';
    bankSelection.clear();
    renderSavedBank();
    document.querySelector('[data-bank-filter="'+filter+'"]')?.focus();
  }else if(target.id==='bank-all'){
    for(const q of bank.filter(matchesBankFilters)){
      if(target.checked)bankSelection.add(q.id);
      else bankSelection.delete(q.id);
    }
    renderSavedBank();
    document.querySelector('#bank-all')?.focus();
  }else if(target.dataset.bankSelect){
    if(target.checked)bankSelection.add(target.dataset.bankSelect);
    else bankSelection.delete(target.dataset.bankSelect);
    bankSelectionStatus();
  }
});
function questionEditor(){
  const rows=Array.from({length:4},(_,i)=>{
    const letter='ABCD'[i];
    return `<div class="answer-row">
      <label class="answer-pick" title="Chọn ${letter} là đáp án đúng">
        <input type="radio" name="correct" value="${i}" required aria-label="Chọn ${letter} là đáp án đúng">
        <span aria-hidden="true">✓</span>
      </label>
      <label class="answer-text"><span>${letter}.</span><input name="option${i}" placeholder="Phương án ${letter}" required aria-label="Phương án ${letter}"></label>${imageButton("option"+i,"phương án "+letter)}
    </div>${answerPreview('option'+i)}`;
  }).join('');
  const statements=Array.from({length:4},(_,i)=>{
    const letter='abcd'[i];
    return `<div class="statement-row">
      <label class="answer-text"><span>${letter})</span><input name="statement${i}" placeholder="Mệnh đề ${letter}" required aria-label="Mệnh đề ${letter}"></label>${imageButton("statement"+i,"mệnh đề "+letter)}
      <label><span class="visually-hidden">Đáp án mệnh đề ${letter}</span><select name="truth${i}" required><option value="">Chọn</option><option value="true">Đúng</option><option value="false">Sai</option></select></label>
    </div>${answerPreview('statement'+i)}`;
  }).join('');
  return `<form id="question-form" class="question-editor">
    <h2>Soạn câu hỏi</h2>
    <details class="source-import" open><summary>Nhập lại từ nguồn</summary>${ocrPanel()}
    <section class="editor-content"><label>Dán một câu từ Word hoặc LaTeX<textarea name="pastedQuestion" rows="5" placeholder="Dán đề bài, phương án, đáp án và lời giải"></textarea></label>
      <p class="muted">Với Word, đặt từng phương án và dòng Lời giải ở đầu dòng riêng. Với LaTeX, có thể dán trực tiếp đoạn ex_test.</p>
      <div class="actions editor-tools"><button type="button" data-go="recognize">Nhận diện</button><button type="button" data-ai-editor>AI gợi ý</button></div>
      <p role="status" id="recognize-status"></p><p data-ai-editor-status role="status"></p></section>
    </details><div class="editor-settings">
      <label>Lộ trình <select name="track"><option value="">Chưa chọn</option>${trackOptions()}</select></label>
      <label>Khối lớp <select name="grade"><option value="">Chưa chọn</option><option>10</option><option>11</option><option>12</option></select></label>
      <label>Chương / chủ đề <select name="chapter"></select></label>
      <label class="editor-topic">Bài hoặc kỹ năng <select name="topic" required></select></label>
      <label>Dạng câu <select name="type"><option value="mc">Nhiều lựa chọn</option><option value="tf">Đúng/Sai</option><option value="short">Trả lời ngắn</option><option value="essay">Tự luận</option></select></label>
      <label>Mức độ <select name="difficulty"><option value="">Chưa chọn</option><option value="Easy">Dễ</option><option value="Medium">Trung bình</option><option value="Hard">Khó</option></select></label>
      <label>Trạng thái <select name="status">${optionsFor(Object.entries(statusNames),x=>x[0],x=>x[1])}</select></label>
    </div>

    <div class="editor-content">
      <label class="editor-source">Nguồn / ID SAT <input name="source" placeholder="93954cfa hoặc tên nguồn"></label><label>Đề bài <textarea name="q" rows="3" maxlength="12000" placeholder="Nhập đề bài" required></textarea></label>
      ${teacherMath('q')}${formatBar()}${imageButton('q','đề bài')}<p class="muted editor-hint">Đề bài tối đa 3 hình. Đặt con trỏ trong đề, phương án hoặc lời giải rồi nhấn Ctrl+V (Mac: ⌘V) để dán ảnh.</p>
      <p class="muted editor-hint">Dùng <code>$...$</code> cho công thức toán. Nhập giá tiền bằng <code>\\$10</code>.</p>
      <fieldset data-answer-type="mc"><legend>Phương án</legend><p class="muted editor-hint">Chọn vòng tròn cạnh phương án đúng.</p>${rows}</fieldset>
      <fieldset data-answer-type="tf" hidden disabled><legend>Mệnh đề và đáp án</legend>${statements}</fieldset>
      <fieldset data-answer-type="essay" hidden disabled><legend>Đáp án tham khảo / hướng dẫn chấm</legend><textarea name="essayAnswer" rows="4"></textarea>${answerPreview('essayAnswer')}</fieldset><fieldset data-answer-type="short" hidden disabled><legend>Đáp số</legend><label><span class="visually-hidden">Đáp số</span><input name="answer" aria-describedby="short-key-hint" placeholder="Ví dụ: -3/2" required></label><p id="short-key-hint" class="muted"></p></fieldset>
      <label>Lời giải <textarea name="why" rows="2" placeholder="Nhập lời giải"></textarea></label>${teacherMath('why')}${formatBar('why')}
      ${imageButton('why','lời giải')}
      <label id="legacy-image" hidden><input type="checkbox" name="removeLegacy"> Bỏ hình minh họa cũ ở cuối đề bài</label>
    </div>
    <div class="editor-footer"><button type="button" data-go="preview-editor">Xem trước</button><button type="submit" class="primary">Lưu câu hỏi</button><button type="button" data-go="cancel-edit" hidden>Hủy sửa</button><p id="form-feedback" role="status"></p></div>
  </form>`;
}
function updateAnswerFields(form){
  form.querySelector('#short-key-hint').textContent=form.elements.track.value==='sat'
    ? 'SAT: một giá trị chấp nhận các cách viết tương đương (3.5 và 7/2). Nếu đề có nhiều nghiệm đúng, ngăn cách bằng dấu chấm phẩy, ví dụ -2; 5.'
    : 'Toán: nhập một đáp án duy nhất, ví dụ -3,5.';
  for(const group of form.querySelectorAll('[data-answer-type]')){
    group.hidden=group.disabled=group.dataset.answerType!==form.elements.type.value;
  }
}
function editorAnswers(data){
 if(data.type==='essay')return {answer:data.essayAnswer||'',choices:[],statements:[]};
  const four=Array.from({length:4},(_,i)=>i);
  if(data.type==='mc'){
    const choices=four.map(i=>formatQuestionMath(data['option'+i]??''));
    if(choices.some(x=>!x)||new Set(choices).size!==4)throw new Error('Nhập bốn phương án khác nhau.');
    const answer=choices[data.correct];
    if(!answer)throw new Error('Chọn một phương án đúng.');
    return {answer,choices,statements:[]};
  }
  if(data.type==='tf'){
    const statements=four.map(i=>formatQuestionMath(data['statement'+i]??''));
    const values=four.map(i=>data['truth'+i]);
    if(statements.some(x=>!x)||values.some(x=>!['true','false'].includes(x)))throw new Error('Nhập bốn mệnh đề và chọn Đúng hoặc Sai cho từng ý.');
    return {answer:values.map(x=>x==='true'),choices:[],statements};
  }
  const answer=shortKey(data.answer,data.track);
  return {answer,choices:[],statements:[]};
}
function fields(){const f=document.querySelector('#question-form'),isSat=f.elements.track.value==='sat',g=Number(f.elements.grade.value);const routes=catalogLeaves();f.hsgRows=hsgLeaves();f.elements.grade.disabled=isSat;f.elements.grade.parentElement.hidden=isSat;
const leaves=routes.filter(x=>(!f.elements.track.value||x.track===(f.elements.track.value==='vietmath'?'vn':f.elements.track.value))&&(isSat||!g||x.grade===g));
const chapters=[...new Set(leaves.map(l=>l.topic))], previous=f.elements.chapter.value,prevLeaf=f.elements.topic.value;
f.elements.chapter.innerHTML='<option value="">Tất cả</option>'+optionsFor(chapters,x=>x,x=>x);
if(chapters.includes(previous))f.elements.chapter.value=previous;
f.elements.topic.innerHTML='<option value="">Chưa chọn</option>'+optionsFor(leaves.filter(l=>!f.elements.chapter.value||l.topic===f.elements.chapter.value),x=>x.id,x=>x.path);if([...f.elements.topic.options].some(o=>o.value===prevLeaf))f.elements.topic.value=prevLeaf;f.elements.type.querySelector('[value=tf]').disabled=isSat;f.elements.type.querySelector('[value=essay]').disabled=isSat;if(isSat&&['tf','essay'].includes(f.elements.type.value))f.elements.type.value='mc';updateAnswerFields(f);}
let v81AdminPromise;
let learningPromise;
function loadWorkspaceScript(src,ready){
 return new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  function fail(){
   script.remove();
   reject(Error('Không tải được thành phần giao diện.'));
  }
  script.src=src;
  script.onload=()=>ready()?resolve():fail();
  script.onerror=fail;
  document.head.append(script);
 });
}
async function workspaceAsset(name,src,ready){
 if(ready())return;
 try{await loadWorkspaceScript(src,ready);return;}
 catch{
  // A tab may still reference a deleted asset after a deployment.
  const response=await fetch('/version.json',{cache:'no-store'});
  if(!response.ok)throw Error('Không đọc được phiên bản.');
  const version=await response.json();
  const current=document.querySelector('meta[name="tmath-build"]')?.content.split(' ').pop();
  if(!current||!/^[0-9a-f]{16}$/.test(version.build))throw Error('Thiếu phiên bản.');
  if(version.build!==current){
   const url=new URL(location.href);
   if(page==='admin'&&!url.searchParams.has('tmath-update')){
    url.searchParams.set('tmath-update',version.build);
    location.replace(url.href);
   }
   throw Error('Cần cập nhật trang.');
  }
  const file=version[name];
  if(!new RegExp('^/assets/'+name+'[.][0-9a-f]{16}[.]js$').test(file))throw Error('Thiếu tệp.');
  if(!ready())await loadWorkspaceScript(file+'?build='+version.build,ready);
 }
}
function loadLearning(){
 return learningPromise??=workspaceAsset('learning',window.TMATH_LEARNING_ASSET,()=>typeof showSkills==='function')
  .catch(()=>{learningPromise=null;throw Error('Không tải được phần học tập. Hãy kiểm tra kết nối và thử lại.');});
}
async function v81LoadAdmin(){
 await loadLearning();
 return v81AdminPromise??=workspaceAsset('admin',window.TMATH_ADMIN_ASSET||'/admin-bundle.js',()=>typeof initAI==='function')
  .then(()=>initAI()).catch(error=>{v81AdminPromise=null;throw error;});
}
async function openAdmin(){
  page='admin';
  let step='xác minh quyền giáo viên';
  draw('<h1>Ngân hàng câu hỏi</h1><div class="access-check" role="status">Đang kiểm tra quyền truy cập…</div>');
  try{
    isAdmin=await accessCheck(adminStatus());
    if(page!=='admin')return;
    if(isAdmin){
      step='tải giao diện giáo viên';
      await v81LoadAdmin();
      if(page!=='admin')return;
      step='tải danh mục';
      await loadCatalog();
      step='tải danh sách câu hỏi';
      await loadBank();
    }
    if(page==='admin'){
      step='hiển thị giao diện giáo viên';
      admin();
    }
  }catch{
    if(page!=='admin')return;
    draw('<h1>Ngân hàng câu hỏi</h1><p role="alert">Không thể '+step+'.</p><div class="actions">'+btn('Thử lại','admin')+'<button id="teacher-reload">Tải lại trang</button></div>');
    document.querySelector('#teacher-reload').onclick=()=>location.reload();
  }
}
function admin(){
  if(!db){draw('<h1>Ngân hàng câu hỏi</h1><p>Hãy cấu hình Supabase để đăng nhập quản trị và lưu câu hỏi.</p>');return;}
  if(!isAdmin){
    draw('<section class="panel access"><h1>Đăng nhập quản trị</h1><form id="login"><label>Email <input type="email" autocomplete="username" value="'+adminEmail+'" readonly></label><label>Mật khẩu <input name="password" type="password" autocomplete="current-password" required></label><button class="primary">Đăng nhập</button><p id="login-status" role="status"></p></form></section>');
    return;
  }
  if(typeof adminWorkspace==='function')adminWorkspace();else void v81LoadAdmin().then(()=>{if(page==='admin'&&isAdmin)adminWorkspace();}).catch(()=>draw('<p>Không tải được mô-đun quản trị.</p>'+btn('Thử lại','admin')));
}
function adminWorkspace(){
  pendingImport=[];
  editingQuestion=null;
  const panels={bank:'<section class="panel" id="saved-bank"></section>',editor:'<section class="panel">'+questionEditor()+'</section>',tex:texAdmin(),coverage:'<section class="panel">'+coveragePanel()+'</section>',reports:'',catalog:catalogAdmin(),students:studentAdminPanel(),settings:aiSettings(),overview:workspaceOverview(),v8library:v8Library(),v8quality:v8QualityPanel(),examstudio:examStudio(),assigned:assignedPanel(),gradebook:'',savedexams:savedExamsPanel(),analytics:analyticsPanel(),classoutcomes:'',pdf:v7PDF(),grading:v7Grading(),classes:v73Teacher(),backup:v73BackupPanel()};
  draw('<div class="ws-shell">'+workspaceNav()+'<section class="ws-content"><div class="ws-heading"><div><small>TMath / Không gian làm việc</small><h1 id="ws-title">Quản lý câu hỏi</h1></div></div><p id="catalog-status" role="status">'+esc(catalogNotice)+'</p>'+Object.entries(panels).map(([key,html])=>'<div data-view="'+key+'" hidden>'+html+'</div>').join('')+'</section></div>');
  showAdminView(adminView);wsExamSync(document.querySelector('#ws-exam'));
  fields();
  restoreBankLink();renderSavedBank();void reportCount();filterOutline();void checkTeacherBuild();
}
app.addEventListener('submit',event=>{if(isAdmin)void adminImport(event);});
app.addEventListener('submit',studentForms);
app.addEventListener('change',e=>{if(e.target.dataset.truth!==undefined&&run&&page==='exam'){const values=run.answers[run.index]||[null,null,null,null];values[Number(e.target.dataset.truth)]=e.target.value==='true';run.answers[run.index]=values;persist();const button=app.querySelector('.palette [data-go="jump:'+run.index+'"]');button?.classList.add('selected');return;}if(e.target.form?.id==='tex-import'){const f=e.target.form;
if(e.target.name==='file'&&e.target.files.length)queueMicrotask(()=>f.requestSubmit());
if(['track','grade'].includes(e.target.name)){

  f.elements.grade.parentElement.hidden=!gradeTracks.includes(f.elements.track.value);
  if(!gradeTracks.includes(f.elements.track.value))f.elements.grade.value='';
  const items=catalogLeaves().filter(l=>(!f.elements.track.value||(f.elements.track.value==='vietmath'?'vn':f.elements.track.value)===l.track)&&(!f.elements.grade.value||String(l.grade)===f.elements.grade.value));
  f.elements.chapter.innerHTML='<option value="">Chọn chương / chủ đề</option>'+importChapterOptions(items,f.elements.track.value==='vietmath');
}
if(['track','grade','chapter'].includes(e.target.name))importSkills(f);pendingImport=[];document.querySelector('#tex-preview').innerHTML='';}if(e.target.form?.id==='catalog-manual'&&e.target.name==='track')e.target.form.querySelectorAll('[data-catalog-track]').forEach(x=>x.hidden=x.dataset.catalogTrack!==(e.target.value==='hsg'?'vn':e.target.value));if(e.target.hasAttribute('data-practice-track')){void go(e.target.value);return;}if(e.target.id==='graduation-chapter'){graduationChapter=e.target.value;document.querySelector('#graduation-scope').innerHTML=graduationScopeText(graduationScope(catalog,graduationChapter));updateAvailability();return;}if(e.target.id==='grade'){selectedClass=e.target.value;setup();}if(e.target.id==='duration'){if(duration!==190&&duration!==290)ordinaryTopics=[...document.querySelectorAll('[name=topic]:checked')].map(x=>x.value);const opts=['self-tf-rule','self-shuffle'].map(id=>[id,document.getElementById(id)?.value,document.getElementById(id)?.checked]);duration=Number(e.target.value);setup();for(const [id,v,c] of opts){const el=document.getElementById(id);if(el){el.value=v;if(el.type==='checkbox')el.checked=c;}}if(duration!==190&&duration!==290&&ordinaryTopics!==null){document.querySelectorAll('[name=topic]').forEach(x=>x.checked=ordinaryTopics.includes(x.value));updateAvailability();}}if(e.target.id==='domain'){domain=e.target.value;selectedSkill='';setup();}if(e.target.id==='skill')selectedSkill=e.target.value;if(e.target.form?.id==='question-form'&&['track','grade','chapter'].includes(e.target.name))fields();if(e.target.form?.id==='question-form'&&e.target.name==='type')updateAnswerFields(e.target.form);});
app.addEventListener('input',event=>{
  if(!run||page!=='exam')return;
  const field=event.target;
  if(field.id==='task-drive'){run.drives[run.index]=field.value;validateDrive(field);persist();}
  if(field.id==='self-essay'){run.answers[run.index]=field.value;persist();}
  if(field.id==='short'){
    field.maxLength=field.value.startsWith('-')?6:5;
    run.answers[run.index]=field.value;
    persist();
    preview();
  }
  if(field.dataset.shortCell!==undefined){
    if(field.disabled)return;
    const index=Number(field.dataset.shortCell);
    field.value=field.value.replace(/[−–]/g,'-').replace(/\./g,',').replace(/[^0-9,-]/g,'').slice(0,1);
    const inserted=field.value;
    const cells=writeShortCells();
    if(inserted&&cells[index].value===inserted&&!cells[index+1]?.disabled)cells[index+1]?.focus();
  }
});
app.addEventListener('focusin',event=>{
  if(event.target.hasAttribute('data-short-cell')&&!event.target.disabled)event.target.select();
});
app.addEventListener('keydown',event=>{
  if(event.target.dataset.shortCell===undefined||event.target.disabled)return;
  const field=event.target;
  if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
    const next=event.key==='ArrowLeft'?field.previousElementSibling:field.nextElementSibling;
    if(next&&!next.disabled){event.preventDefault();next.focus();}
  }
  if(event.key==='Backspace'&&!field.value&&field.previousElementSibling){
    event.preventDefault();
    const previous=field.previousElementSibling;
    previous.value='';writeShortCells();refreshMap();previous.focus();
  }
});
app.addEventListener('paste',event=>{
  if(event.target.dataset.shortCell===undefined||event.target.disabled)return;
  event.preventDefault();
  const text=event.clipboardData.getData('text').trim().replace(/[−–]/g,'-').replace(/\./g,',');
  if(!vnResponse(text))return;
  const cells=[...app.querySelectorAll('[data-short-cell]')];
  const start=text.length>1?0:Number(event.target.dataset.shortCell);
  if(text.length>1)cells.forEach(cell=>cell.value='');
  [...text].forEach((char,i)=>cells[start+i].value=char);
  writeShortCells();
  cells[Math.min(3,start+text.length)].focus();
});
app.addEventListener('submit',async e=>{if(e.target.id==='login'){
  e.preventDefault();
  const form=e.target,status=form.querySelector('#login-status');
  const button=form.querySelector('button');
  button.disabled=true;
  try{
    status.classList.add('access-check');
    status.textContent='Đang đăng nhập…';
    const {error}=await db.auth.signInWithPassword({email:adminEmail,password:form.elements.password.value});
    form.reset();
    if(error){status.textContent='Email hoặc mật khẩu không hợp lệ.';return;}
    await openAdmin();
  }catch{status.textContent='Không thể kết nối. Hãy thử lại.';}finally{status.classList.remove('access-check');button.disabled=false;}
  return;
}
if(e.target.id!=='question-form')return;
e.preventDefault();
if(!isAdmin)return;
const f=e.target,data=Object.fromEntries(new FormData(f)),status=f.querySelector('#form-feedback');
const prefix=splitSource(data.q);
if(prefix.source&&data.source.trim()&&data.source.trim()!==prefix.source){status.textContent='Nguồn trong đề và ô Nguồn / ID SAT khác nhau. Kiểm tra lại trước khi lưu.';return;}
data.source=prefix.source||data.source.trim();data.q=prefix.q;
if(!data.q.trim()){status.textContent='Nhập đề bài.';return;}
let answers;
try{answers=editorAnswers(data);}catch(error){status.textContent=error.message;return;}
const original=editingQuestion;
const image=retainedImage(f);
if(promptImageCount(data.q,image)>3){status.textContent='Đề bài chứa tối đa 3 hình.';return;}
const leaf=data.topic==='existing'&&original?{track:original.track,grade:original.grade,topic:original.topic,id:original.catalog_id}:catalogLeaves().find(x=>x.id===data.topic);
if(!leaf||!data.difficulty){status.textContent='Hãy chọn bài/skill và mức độ.';return;}
if(leaf.track==='sat'&&['tf','essay'].includes(data.type)){status.textContent='SAT không hỗ trợ Đúng/Sai hoặc tự luận.';return;}
if(data.type==='short'){try{answers.answer=shortKey(data.answer,leaf.track);}catch(e){status.textContent=e.message;return;}}
if(!original&&f.querySelector('[data-ai-editor-status]').textContent.startsWith('Cần kiểm tra')&&!confirm('AI chưa chắc chắn. Xác nhận phân loại trước khi lưu?'))return;
const record={source:data.source,status:data.status,track:leaf.track,grade:leaf.grade,topic:leaf.topic,catalog_id:leaf.id,difficulty:data.difficulty,type:data.type,q:formatQuestionMath(data.q),why:formatQuestionMath(data.why),...answers,image};
const saveButton=f.querySelector('button[type=submit],button:not([type])');
if(saveButton.disabled)return;
saveButton.disabled=true;
try{
  if(data.track==='vietmath'||original?.vietmath)record.vietmath=data.track==='vietmath';
  record.review_flags=reviewFlags(record);
  try{await storeMedia(record);}catch(error){status.textContent=error.message;return;}
  const table=db.from('studio_questions');
  const query=original?table.update(record).eq('id',original.id).eq('version',original.version):table.insert(record);
  const resultQuery=original?query.select('*,studio_question_versions(saved_at)').order('saved_at',{referencedTable:'studio_question_versions',ascending:false}).limit(1,{referencedTable:'studio_question_versions'}):query.select();
  const {data:saved,error}=await resultQuery.single();
  if(error)throw error;
  if(original){saved.lastEdit=saved.studio_question_versions?.[0]?.saved_at;delete saved.studio_question_versions;bank=bank.map(q=>q.id===saved.id?saved:q);}
  else bank=[...bank,saved];
  if(page==='admin'&&isAdmin&&f.isConnected){
    if(f.afterSave){saveButton.disabled=false;f.afterSave();return;}
    adminView='editor';catalogNotice='Đã lưu câu hỏi.';admin();
    const next=app.querySelector('#question-form');
    // V5: new question starts unclassified.
    next.elements.track.value='';
    next.elements.grade.value='';next.elements.difficulty.value='';fields();
    next.elements.pastedQuestion.focus();
  }
}catch{status.textContent='Không lưu được câu hỏi. Tải lại ngân hàng để kiểm tra phiên bản mới nhất.';}finally{saveButton.disabled=false;}});
async function go(action){
 if(run?.mode==='assignment'&&page==='exam'){
  if(run.busy)return;
  if(Object.hasOwn(portalRoutes,action)||action==='student-logout'){
   if(!confirm('Rời bài đang làm? Đồng hồ vẫn tiếp tục chạy.'))return;
   persist();void checkpointTask(run);clearInterval(v7Timer);v7Session=null;run=read('studio-run',null);
  }
 }
 const [key,arg,extra]=action.split(':');
 const pane=['records','skills','weekly','weekly-errors','badges','ranking'].includes(key)?studyPane(key):null;
 if(!pane)navigatePath(action);
 if(key==='clear-search'&&isAdmin){bankSearchInput=bankFilters.search='';bankSelection.clear();renderSavedBank();return;}
if(key==='records'){await studentRecords(pane);return;}
if(key==='inspect'){inspectAnswer(reviewResult,Number(arg));return;}
if(key==='admin-records'){await showStudentRecords(arg,Number(extra)||0);return;}
if(key==='recognize'&&isAdmin){recognizeIntoEditor(document.querySelector('#question-form'));return;}if(key==='bank-preview'&&isAdmin){const q=bank.find(row=>row.id===arg);if(q)fullPreview(q);return;}if(key==='preview-editor'){previewEditor();return;}
if(key==='bank-note'&&isAdmin){editBankNote(arg);return;}
if(key==='versions'&&isAdmin){await questionVersions(arg);return;}
if(key==='report'){reportQuestion(Number(arg));return;}
if(key==='quick-retry'&&reviewResult){beginQuick(reviewResult.questions.filter((q,i)=>points(q,reviewResult.answers[i],reviewResult.track)<1));return;}
if(key==='quick-skill'){await startSkill(arg,5,document.querySelector('#review-notice'));return;}
if(run?.mode==='quick'&&page==='exam'){
  if(key==='quick-check'){checkQuick();return;}
  if(key==='quick-next'&&run.checked[run.index]){if(run.questions.every((_,i)=>run.checked[i]))submit();else{const next=run.questions.findIndex((_,i)=>i>run.index&&!run.checked[i]);run.index=next>=0?next:run.questions.findIndex((_,i)=>!run.checked[i]);persist();exam();}return;}
}

if(action==='student-guide')return popup(`<h2>Hướng dẫn sử dụng web</h2>
  <ol><li><b>Làm bài thầy giao</b><p>Ngay dưới lời chào, kiểm tra số câu, thời lượng và hạn nộp. Chọn Làm bài khi đã sẵn sàng. Đồng hồ vẫn chạy khi em rời trang.</p></li>
  <li><b>Bài tập được giao</b><p>Lọc theo lộ trình và loại bài. Mở từng dòng để bắt đầu hoặc xem lại bài đã nộp, kể cả bài hết hạn hơn 7 ngày.</p></li>
  <li><b>Tự luyện</b><p>Bấm Luyện tập trong thẻ THPT, VietMath, SAT hoặc HSG. Chọn Luyện nhanh theo bài hoặc Thi thử có tính giờ. VietMath dùng câu tiếng Anh. HSG có hai dạng đề 90 phút và một đề ôn theo cấu trúc Đà Nẵng.</p></li>
  <li><b>Trong khi làm bài</b><p>Chọn số câu trên bản đồ để chuyển câu. SAT có máy tính và bảng công thức. Chỉ câu nhiều lựa chọn được đảo phương án. Bấm logo TMath để về trang chủ và tiếp tục bài dở.</p></li>
  <li><b>Xem lại và ôn tập</b><p>Kết quả bài đã làm chỉ gồm bài tự luyện. Mở từng dòng và chọn số câu để xem chi tiết. Em có thể tải bản sao lưu cục bộ ở cuối mục này. Dùng Phân tích kỹ năng, Sổ lỗi sai và Kế hoạch tuần để chọn bài cần ôn.</p></li>
  <li><b>Huy hiệu</b><p>Chọn lộ trình để xem huy hiệu từng bài. Mỗi câu chỉ tính lần làm gần nhất. Tiêu chí nằm phía trên bảng.</p></li></ol>
  <p>Nhớ bấm Đăng xuất ở đầu trang nếu em dùng máy chung.</p>`);
if(key==='privacy')return privacyPage();
if(key==='privacy-delete'||key==='privacy-export')return privacyAction(key==='privacy-delete');
if(['skills','badges','ranking'].includes(key)||key.startsWith('weekly')){
 const session=studentSession;
 try{await loadLearning();}catch(e){alert(e.message);return;}
 if(session!==studentSession||pane&&!pane.isConnected)return;
}
if(key==='ranking')return showRanking(pane);
if(key==='skills'||key==='badges')return showSkills(key==='badges',pane);
if(key.startsWith('weekly'))return weeklyGo(action,pane);
if(key==='intro'){
  page='intro';
  draw(btn('Trang chủ','home')+`<section class="panel">
    <span class="eyebrow">TMath · Luyện Toán miễn phí</span>
    <h1>Chọn kỹ năng bạn muốn cải thiện</h1>
    <p>Chọn một chương hoặc kỹ năng để luyện nhanh. Sau khi nộp bài, xem lời giải từng câu và chọn “Luyện điểm yếu” để luyện thêm kỹ năng có điểm thấp nhất.</p>
    <h2>Thử ngay không cần tài khoản</h2>
    <div class="actions">${trackIds.map(id=>btn(trackLabels[id],id,id==='vn'?'primary':'')).join('')}</div>
    <p class="muted">Bài làm của khách không lưu vào lịch sử. Đăng nhập bằng tài khoản học sinh để thi thử và theo dõi tiến bộ.</p>
    ${btn('Đăng nhập học sinh','student')}
  </section>`);
  return;
}
if(key==='home'){page='home';track='vn';v8English=false;home();return;}if(key==='choose-route'){const title=document.getElementById('route-title');title?.focus();title?.scrollIntoView({block:'center'});return;}
if(trackIds.includes(key)){rememberTrack(key);page='setup';v8English=key==='vietmath';track=v8English?'vn':key;const route=track;draw('<p role="status">'+(sat()?'Đang tải bài luyện…':'Đang tải bài luyện…')+'</p>'+btn('Trang chủ','home'));try{await Promise.all([loadCatalog(),loadBank({summary:true,route})]);if(v8English)await v8LoadTranslations(true);}catch(error){if(page==='setup'&&track===route)draw('<p>'+esc(error.message)+'</p>'+btn('Thử lại',key)+btn('Trang chủ','home'));return;}if(page==='setup'&&track===route)setup();return;}if(key==='catalog-delete'){await deleteCatalog(arg);return;}if(['student','studentwork','practice'].includes(key)){if(isAdmin){alert('Vui lòng đăng xuất Admin trước khi đăng nhập học sinh.');return;}await openStudent(Number(arg)||0);return;}
if(key==='student-logout'){
  if(!studentSession){await go('home');return;}
  try{await studentRpc('studio_student_logout',{p_token:studentSession.token});}
  catch{alert('Không thể kết nối để đăng xuất. Hãy thử lại.');return;}
  setStudentSession(null);history=[];lastResult=null;await go('home');return;
}
if(key==='retry-result'){
  if(studentSession?.id===lastResult?.studentId){await persistStudentResult(lastResult);return;}
  await openStudent();return;
}
if(key==='student-list'){await listStudents();return;}
if(key==='reset-pin'){
  if(isAdmin&&confirm('Cấp PIN mới và kết thúc các phiên đăng nhập của học sinh này?'))await issuePin(null,arg);
  return;
}if(['questions','exams','teacher','analytics','admin'].includes(key)){if(studentSession&&!isAdmin){alert('Vui lòng đăng xuất học sinh trước khi đăng nhập Admin.');return;}adminView=({questions:'overview',exams:'examstudio',teacher:'students',analytics:'analytics',admin:'overview'})[key]||'overview';await openAdmin();return;}if(key==='logout'){const {error}=await db.auth.signOut();if(error){alert('Không thể đăng xuất. Hãy thử lại.');return;}isAdmin=false;bankSelection.clear();await go('home');return;}if(key==='result'){tab='all';results(Number(arg));return;}if(key==='filter'){tab=extra;results(Number(arg));return;}if(key==='edit-question'){if(isAdmin)bankDrawer(arg);return;}
if(key==='cancel-edit'){if(editingQuestion)admin();return;}
if(key==='remove'){await patchBankRows(bank.filter(q=>q.id===arg),{status:'archived'});return;}
if(key==='bank-delete'){await patchBankRows(bank.filter(q=>matchesBankFilters(q)&&bankSelection.has(q.id)),{status:'archived'});return;}
if(key==='start'){if(!run||confirm(say('Thay bài đang làm bằng bài mới?','Replace the current practice attempt?')))start();return;}if(!run)return;if(key==='resume'){const candidate=run;if(canResume(candidate)&&(candidate.hsg||candidate.mode==='quick'||!navigator.onLine||await verifyExam())&&run===candidate){if(run.journal)run.journal.resumes++;exam();}return;}const i=run.index,q=run.questions[i],j=Number(arg);
switch(key){
case 'answer':if(!run.eliminated[i]?.includes(j))run.answers[i]=q.choices[j];break;
case 'jump':{const lo=sat()&&run.mode!=='quick'&&run.mode!=='assignment'?(run.module-1)*22:0;if(j>=lo&&j<(sat()&&run.mode!=='quick'&&run.mode!=='assignment'?lo+22:run.questions.length))run.index=j;break;}
case 'flag':run.flags[i]=!run.flags[i];break;
case 'eliminate':{const a=run.eliminated[i]||[];run.eliminated[i]=a.includes(j)?a.filter(x=>x!==j):[...a,j];if(run.eliminated[i].includes(j)&&run.answers[i]===q.choices[j])delete run.answers[i];persist();exam();app.querySelector('[data-go="eliminate:'+j+'"]')?.focus();return;}
case 'clock':run.hidden=!run.hidden;break;
case 'highlight':run.highlights[i]=!run.highlights[i];break;
case 'note':popup('<h2>Ghi chú câu hỏi</h2><label>Ghi chú riêng<textarea id="note-text">'+esc(run.notes[i])+'</textarea></label>');document.querySelector('#note-text').oninput=e=>{run.notes[i]=e.target.value;persist();};return;
case 'reader':popup('<h2>Đọc từng dòng</h2><p>'+richText(q.q)+'</p>');return;
case 'reference':satReference();return;
case 'figure':popup('<div class="large">'+(q.figure||'<img id="zoom-img" style="max-width:100%" src="'+esc(q.image)+'" alt="Question diagram">')+'</div><label>Phóng to <input id="zoom" type="range" min="35" max="100" value="72"></label>');document.querySelector('#zoom').oninput=e=>{document.querySelector('.large svg,.large img').style.width=e.target.value+'vw';};return;
case 'submit':if(confirm(say('Nộp bài ngay?','Submit this module?'))){submit();}return;
default:return;}
persist();exam();}
document.addEventListener('click',e=>{
 const nav=app.querySelector('.exam-navigator[open]');
 if(nav&&(e.target.closest('[data-map-close],.question-map [data-go]')||!nav.contains(e.target))){
   nav.open=false;
   if(e.target.closest('[data-map-close]'))nav.querySelector('summary').focus();
 }
 const b=e.target.closest('[data-go]');if(b)go(b.dataset.go);
});
document.addEventListener('keydown',e=>{
 const nav=app.querySelector('.exam-navigator[open]');
 if(page==='exam'&&run&&e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.repeat&&
    !document.querySelector('dialog[open]')&&!e.target.closest('input,textarea,select,[contenteditable]')&&
    ['PageUp','PageDown'].includes(e.key)){
   const next=run.index+(e.key==='PageDown'?1:-1);
   const control=app.querySelector('.exam-actions [data-go="jump:'+next+'"]');
   if(control){
     e.preventDefault();
     control.click();
     requestAnimationFrame(()=>{
       const prompt=app.querySelector('#prompt');
       if(prompt){prompt.tabIndex=-1;prompt.focus();}
     });
   }
 }
 if(nav&&e.key==='Escape'){e.preventDefault();nav.open=false;nav.querySelector('summary').focus();}
});
window.addEventListener('popstate',enterPath);
void (async()=>{
  const landing=location.pathname==='/'&&!studentSession;
  if(landing)await enterPath();
  await restoreAccount();
  if(!landing)await enterPath();
  else if(isAdmin&&page==='home')home();
  void v73FlushResults();void v73FlushTimed();
})();
app.addEventListener('submit',async event=>{
  const f=event.target;
  if(f.id==='quick-form'){event.preventDefault();await startSkill(f.elements.leaf.value,Number(f.elements.count.value),f.querySelector('[role=status]'),f.elements.chapter.value);}
  if(f.id==='bulk-edit'){event.preventDefault();if(isAdmin)await bulkEdit(f);}
});
app.addEventListener('click',async event=>{
  const tab=event.target.closest('[data-admin-tab]');
  if(tab)showAdminView(tab.dataset.adminTab);
  const b=event.target.closest('[data-resolve]');
  if(!b||!isAdmin)return;
  b.disabled=true;
  const {error}=await db.from('studio_question_reports').update({resolved:true}).eq('question_id',b.dataset.resolve).eq('student_id',b.dataset.student).eq('reason',b.dataset.reason);
  if(error){b.textContent='Thử lại';b.disabled=false;}else if(page==='admin'&&adminView==='reports')showAdminView('reports');
});

app.addEventListener('change',event=>{if(page==='setup'&&(event.target.name==='topic'||['skill','duration'].includes(event.target.id)))updateAvailability();});

app.addEventListener('click',event=>{
  const tableButton=event.target.closest('[data-table-field]');
  if(tableButton && isAdmin) openTableEditor(tableButton);
  const tikz=event.target.closest('[data-tikz]');if(tikz&&isAdmin)openTikzEditor(tikz);
  const b=event.target.closest('[data-picture]');if(b&&isAdmin)choosePictures(b);
});
app.addEventListener('change',event=>{
  const key=event.target.dataset.coverage;
  if(!key)return;
  coverageFilters[key]=event.target.value;
  if(key==='level')coverageFilters.topic='';
  const panel=event.target.closest('.panel');
  panel.innerHTML=coveragePanel();
  panel.querySelector('[data-coverage="'+key+'"]').focus();
});

function syncChapters(){
  for(const group of app.querySelectorAll('[data-chapter]')){
    const boxes=[...group.querySelectorAll('[name=topic]')],parent=group.querySelector('[data-chapter-all]');
    parent.checked=boxes.length>0&&boxes.every(b=>b.checked);
    parent.indeterminate=!parent.checked&&boxes.some(b=>b.checked);
  }
}
app.addEventListener('click',e=>{
  if(e.target.hasAttribute('data-only-chapter')){const chapter=e.target.closest('[data-chapter]');app.querySelectorAll('[name=topic]').forEach(b=>b.checked=chapter.contains(b));syncChapters();updateAvailability();}
  if(e.target.dataset.topics){app.querySelectorAll('[name=topic]').forEach(b=>b.checked=e.target.dataset.topics==='all');syncChapters();updateAvailability();}
});
app.addEventListener('change',e=>{
  if(e.target.hasAttribute('data-chapter-all'))e.target.closest('fieldset').querySelectorAll('[name=topic]').forEach(b=>b.checked=e.target.checked);
  if(page==='setup'){syncChapters();updateAvailability();}
});
function refreshMap(){
  const nav=app.querySelector('.question-map');
  if(page==='exam'&&run&&nav)nav.outerHTML=questionMap(run);
}
app.addEventListener('input',e=>{if(e.target.id==='short'||e.target.hasAttribute('data-short-cell'))refreshMap();});
app.addEventListener('paste',e=>{if(e.target.hasAttribute('data-short-cell'))refreshMap();});
app.addEventListener('change',e=>{if(e.target.hasAttribute('data-truth'))refreshMap();});

app.addEventListener('submit',event=>{
  if(event.target.id!=='bank-search')return;
  event.preventDefault();bankSearchInput=event.target.elements.query.value.trim();
  bankPage=1;bankFilters.search=searchText(bankSearchInput.replace(/^\[([^\]]+)\]$/,'$1'));
  bankSelection.clear();renderSavedBank();app.querySelector('#bank-search input')?.focus();
});
app.addEventListener('change',event=>{
  const key=event.target.dataset.bankOrder;
  if(!key)return;
  bankPage=1;bankOrder[key]=event.target.value;
  if(key==='key')bankOrder.direction=bankOrder.key==='date'?'desc':'asc';
  renderSavedBank();app.querySelector('[data-bank-order="'+key+'"]').focus();
});




document.addEventListener('click',async e=>{if(!e.target.closest('[data-export-ai-catalog]')||!isAdmin)return;try{await loadCatalog();const blob=new Blob([JSON.stringify([...catalogLeaves().filter(l=>l.track!=='hsg'),...vmCatalog(),...hsgLeaves()].map(({track,grade,path,id})=>({track,grade:grade??null,path,id})),null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='TMath-danh-muc-hien-tai.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}catch(e){alert(e.message);}});
