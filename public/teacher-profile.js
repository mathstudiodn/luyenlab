// Only loaded after teacher authentication. Class RPCs return aggregates, not
// the answer sheets for every student. Never put names or birth years in URLs.
const teacherColumns={
  name:'Họ và tên',birth_year:'Năm sinh',started:'Đã bắt đầu',submitted:'Bài đã nộp',
  average:'Điểm TB (%)',best:'Cao nhất (%)',last_at:'Gần nhất',week_ms:'Giờ học 7 ngày',weakest:'Kỹ năng yếu nhất'
};
const teacherTabs={summary:'Tổng quan',skills:'Kỹ năng',papers:'Bài đã làm',timing:'Thời gian',errors:'Lỗi sai'};
function teacherRecordPercent(result,attempt){
  if(Number.isFinite(attempt?.score))return attempt.score;
  if(!['server_snapshot','server_current_version'].includes(result.verification))return null;
  const scores=Object.values(result.scores||{}).filter(v=>Number.isFinite(v)&&v>=0&&v<=1);
  return scores.length?Number((100*scores.reduce((a,b)=>a+b,0)/scores.length).toFixed(1)):null;
}
function teacherDate(value){
  return value?new Date(value).toLocaleString('vi-VN',{dateStyle:'short',timeStyle:'short'}):'—';
}
function teacherTable(headers,rows){
  return '<div class="tp-scroll" tabindex="0"><table><thead><tr>'+headers.map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>';
}
function teacherAssignmentLabel(track,id,labels){
  return (trackLabels[track]||'')+' · '+(labels.get(id)||id||'Chưa phân loại');
}
async function teacherDraft(trackName,id,student,room){
  let pool=scopeEligibleBank(bank).filter(q=>q.status==='published'&&q.catalog_id===id&&q.type!=='essay');
  if(trackName==='vietmath'){
    await v8LoadTranslations();
    pool=v8TranslatedPool(pool);
  }else pool=pool.filter(q=>!q.vietmath&&q.track===trackName);
  if(!pool.length)throw Error('Chưa có câu đã xuất bản cho kỹ năng này.');
  if(!isAdmin||adminView!=='analytics')return;
  wsDraft=pick(pool,Math.min(10,pool.length));
  wsDraftTrack=trackName==='vietmath'?'vn':trackName;
  wsDraftLanguage=trackName==='vietmath'?'en':'vi';
  wsSavedId=null;
  showAdminView('examstudio');
  const host=document.querySelector('#ws-exam-result');
  await renderDraft(host);
  const form=host.querySelector('#ws-assign');
  if(!form)return;
  form.elements.title.value='Luyện kỹ năng · '+(catalogLeaves().find(l=>l.id===id)?.name||id).slice(0,100);
  const target=student?form.elements.student:form.elements.classes;
  target.value=student||room;
  target.dispatchEvent(new Event('change'));
  form.scrollIntoView({block:'start'});
  form.elements.title.focus();
}
function teacherHeatmap(report,labels,questionMap){
  const keys=new Map();
  const body=report.rows.map(row=>{
    const stats=new Map();
    for(const s of row.matrix||[]){
      const key=s.track+':'+s.skill;
      keys.set(key,teacherAssignmentLabel(s.track,s.skill,labels));
      stats.set(key,s);
    }
    return [row,stats];
  });
  const heat=keys.size?teacherTable(['Học sinh',...[...keys.values()].map(esc)],body.map(([s,stats])=>
    '<tr><th scope="row">'+esc(rosterLabel(s))+'</th>'+[...keys.keys()].map(key=>{
      const v=stats.get(key);
      if(!v)return '<td>—</td>';
      const level=v.n<SKILL.MIN_SAMPLE?'few':v.rate<SKILL.WEAK?'weak':v.rate<SKILL.SOLID?'review':'solid';
      return '<td class="tp-'+level+'">'+(level==='few'?'Chưa đủ mẫu':skillPercentage(v.rate))+' · '+v.n+' câu</td>';
    }).join('')+'</tr>')):'<p>Chưa có dữ liệu kỹ năng.</p>';
  const list=items=>items.length?teacherTable(['Câu hỏi','Sai / lượt','Trung vị'],items.map(q=>
    '<tr><th scope="row">'+esc(questionMap.get(q.question_id)?.q?.slice(0,130)||q.question_id)+'</th><td>'+q.errors+' / '+q.n+'</td><td>'+skillDuration(q.typical)+'</td></tr>')):'<p>Chưa đủ mẫu.</p>';
  return '<h3>Lớp · '+report.total+' học sinh</h3><p>7 ngày qua · '+skillHours(report.week_ms||0)+' tự học · '+report.idle+' học sinh chưa hoạt động. Trung vị mỗi câu · '+skillDuration(report.median_ms)+'</p>'+
    '<h4>Kỹ năng theo học sinh trên trang</h4>'+heat+
    '<h4>Câu sai nhiều nhất</h4>'+list(report.errors)+
    '<h4>Câu có thời gian trung vị trên 1,5 lần trung vị chung (từ 8 lượt)</h4>'+list(report.slow);
}
function teacherSummary(row,detail,labels){
  const ranked=(row.matrix||[]).filter(s=>s.n>=SKILL.MIN_SAMPLE&&s.rate<SKILL.SOLID).slice(0,3);
  const recent=detail.attempts.filter(a=>a.submitted).slice(0,8);
  return '<h3>Xu hướng điểm</h3>'+
    (recent.length?'<ol class="tp-trend">'+recent.slice().reverse().map(a=>'<li><small>'+teacherDate(a.submitted)+'</small> <strong>'+(a.score==null?'—':a.score+'%')+'</strong>'+(a.score==null?'':'<progress max="100" value="'+a.score+'"></progress>')+'</li>').join('')+'</ol>':'<p>Chưa có bài nộp.</p>')+
    '<h3>Ưu tiên ôn tập</h3>'+(ranked.length?ranked.map((s,i)=>'<p>'+esc(teacherAssignmentLabel(s.track,s.skill,labels))+' · '+skillPercentage(s.rate)+' <button data-coach="'+i+'">Giao bài luyện kỹ năng yếu</button></p>').join(''):'<p>Chưa có kỹ năng dưới 80% với ít nhất 8 lượt.</p>')+
    '<h3>Hoạt động gần đây</h3>'+(detail.answers.slice(0,5).map(a=>'<p>'+teacherDate(a.answered_at)+' · '+esc(teacherAssignmentLabel(a.track,a.skill_id,labels))+' · '+(a.correct?'Đúng':'Chưa trọn điểm')+'</p>').join('')||'<p>Chưa có dữ liệu.</p>');
}
function teacherDetails(tab,row,detail,route,labels,questions){
  const answers=detail.answers.filter(a=>a.track===route);
  if(tab==='skills')return skillPanel(answers,{readOnly:true,route});
  if(tab==='papers')return '<section class="tp-papers"></section>';
  if(tab==='timing')return '<h3>Trung vị mỗi câu</h3>'+(['timed','free'].map(mode=>skillTiming(answers,mode)).join('')||'Chưa đủ mẫu.')+
    '<h3>Thời gian các phần · mọi lộ trình</h3>'+teacherTable(['Bắt đầu','Phần','Hoạt động','Giới hạn','Còn lại','Bỏ trống'],detail.sections.map(s=>'<tr><th scope="row">'+teacherDate(s.started_at)+'</th><td>'+esc(s.section_id)+'</td><td>'+skillDuration(s.active_ms)+'</td><td>'+(s.limit_sec==null?'—':s.limit_sec+' s')+'</td><td>'+(s.time_left_sec==null?'—':s.time_left_sec+' s')+'</td><td>'+s.unanswered_at_end+'</td></tr>'));
  if(tab==='errors'){
    const latest=new Map();
    for(const a of answers)if(!latest.has(a.question_id))latest.set(a.question_id,a);
    return [...latest.values()].filter(a=>!a.correct).map(a=>'<article><strong>'+esc(labels.get(a.skill_id)||'Chưa phân loại')+'</strong> · '+teacherDate(a.answered_at)+'<p>'+esc(questions.get(a.question_id)?.q||a.question_id)+'</p></article>').join('')||'Chưa có lỗi sai cần ôn.';
  }
  return teacherSummary(row,detail,labels);
}
async function openTeacherClass(host){
  if(!isAdmin||!host)return;
  const root=document.createElement('div');
  host.replaceChildren(root);
  const labels=new Map(catalogLeaves().map(l=>[l.id,l.name])),questions=new Map(bank.map(q=>[q.id,q]));
  const state={room:'',query:'',filter:'',sort:'name',desc:false,offset:0,id:null,tab:'summary',heat:false,...window.history.state?.teacherClass};
  let page,selected,detail,route,request=0,profileRequest=0,debounce;
  root.innerHTML=`<div class="tp-grid">
    <section class="tp-list" aria-label="Bảng lớp">
      <div class="tp-filters">
        <label>Tìm tên, lớp hoặc mã<input type="search" maxlength="120" placeholder="Ví dụ Thiện"></label>
        <label>Lớp<select name="room"><option value="">Tất cả</option></select></label>
        <label>Hoạt động<select name="activity"><option value="">Tất cả</option><option value="none">Chưa nộp bài</option><option value="idle">Không hoạt động 7 ngày</option></select></label>
      </div>
      <div class="actions"><button data-heat>Lớp</button><button data-export>Xuất CSV</button><button data-remove disabled>Xóa đã chọn</button></div>
      <p class="tp-status" role="status"></p>
      <div class="tp-table"></div>
    </section>
    <article class="tp-profile" hidden></article>
  </div>`;
  const get=q=>root.querySelector(q);
  const grid=get('.tp-grid'),list=get('.tp-table'),profile=get('.tp-profile'),status=get('.tp-status');
  const search=get('[type=search]'),room=get('[name=room]'),filter=get('[name=activity]');
  search.value=state.query;filter.value=state.filter;
  const live=()=>root.isConnected&&isAdmin&&adminView==='analytics';
  function remember(){window.history.replaceState({...window.history.state,teacherClass:{...state}},'');}
  function query(offset){
    return studentRpc('studio_teacher_class',{p_class:state.room,p_search:state.query,p_filter:state.filter,p_sort:state.sort,p_desc:state.desc,p_offset:offset,p_limit:25});
  }
  function close(){
    ++profileRequest;selected=null;detail=null;state.id=null;profile.hidden=true;profile.replaceChildren();
    grid.classList.remove('tp-selected');grid.querySelector('.tp-list').hidden=false;remember();
  }
  function renderDetail(){
    const row=selected;
    const routeSelect=['skills','timing','errors'].includes(state.tab)?'<label>Lộ trình <select data-route>'+trackOptions(route)+'</select></label>':'';
    profile.innerHTML='<div class="tp-head"><div class="actions"><button data-back>Quay lại</button><button data-step="-1" '+(row.pos<=1?'disabled':'')+'>Học sinh trước</button><button data-step="1" '+(row.pos>=page.total?'disabled':'')+'>Học sinh sau</button><button data-print>In hồ sơ</button></div>'+
      '<h3>'+esc(rosterLabel(row))+'</h3><p>Năm sinh · '+(row.birth_year||'Chưa cập nhật')+' &nbsp; Lớp · '+esc(row.classes||'Chưa xếp lớp')+' · '+esc([...new Set(detail.answers.map(a=>trackLabels[a.track]))].join(', ')||'Chưa rõ lộ trình')+'</p>'+
      '<div class="tp-metrics">'+['started','submitted','average','best'].map(k=>'<div><small>'+teacherColumns[k]+'</small><strong>'+(row[k]??'—')+'</strong></div>').join('')+'</div>'+
      '<div class="actions">'+Object.entries(teacherTabs).map(([k,v])=>'<button data-profile-tab="'+k+'" aria-pressed="'+(k===state.tab)+'">'+v+'</button>').join('')+'</div></div>'+
      routeSelect+teacherDetails(state.tab,row,detail,route,labels,questions);
    if(state.tab==='papers')void showStudentRecords(row.id,0,profile.querySelector('.tp-papers'),detail.attempts);
    profile.scrollTop=0;
  }
  async function show(row,tab='summary'){
    const n=++profileRequest;
    state.id=row.id;state.tab=tab;selected=row;detail=null;
    remember();
    grid.classList.add('tp-selected');grid.querySelector('.tp-list').hidden=true;profile.hidden=false;
    profile.innerHTML='<button data-back>Quay lại</button><p role="status">Đang tải hồ sơ…</p>';
    profile.querySelector('button').focus({preventScroll:true});
    try{
      const result=await studentRpc('studio_teacher_profile',{p_student:row.id});
      if(!live()||n!==profileRequest)return;
      detail=result;route=detail.answers[0]?.track||'vn';
      renderDetail();
      get('[data-back]').focus({preventScroll:true});
      if(profile.getBoundingClientRect().top<0||matchMedia('(max-width:900px)').matches)profile.scrollIntoView({block:'start'});
    }catch(e){if(n===profileRequest)profile.querySelector('p').textContent=e.message;}
  }
  function renderList(){
    get('[data-remove]').disabled=true;
    get('[data-heat]').setAttribute('aria-pressed',String(state.heat));
    const head=['<input type="checkbox" data-all aria-label="Chọn trang">','STT',...Object.entries(teacherColumns).filter(([k])=>k!=='birth_year').map(([k,v])=>'<button data-sort="'+k+'">'+v+(state.sort===k?(state.desc?' ↓':' ↑'):'')+'</button>'),'Bài làm'];
    const rows=page.rows.map(s=>'<tr><td><input type="checkbox" data-select="'+s.id+'" aria-label="'+esc(rosterLabel(s))+'"></td><td>'+s.pos+'</td><th scope="row"><button data-profile="'+s.id+'"><span aria-label="'+(s.active?'Hoạt động 7 ngày':'Chưa hoạt động')+'">'+(s.active?'●':'○')+'</span> '+esc(s.name)+'</button></th><td>'+s.started+'</td><td>'+s.submitted+'</td><td>'+(s.average??'—')+'</td><td>'+(s.best??'—')+'</td><td class="tp-date">'+teacherDate(s.last_at)+'</td><td>'+skillHours(s.week_ms)+'</td><td>'+esc(labels.get(s.weakest)||s.weakest||'Chưa đủ mẫu')+'</td><td><button class="row-icon icon-btn" title="Xem bài làm" aria-label="Xem bài làm" data-result="'+s.id+'">'+rowIcon('view')+'</button></td></tr>');
    const canAssign=page.weak&&state.room&&state.room!=='none'&&!state.query&&!state.filter;
    list.innerHTML=(state.heat?teacherHeatmap(page,labels,questions)+(canAssign?'<button data-group>Giao bài từ kỹ năng yếu của lớp · '+esc(teacherAssignmentLabel(page.weak.track,page.weak.skill_id,labels))+'</button>':'<p>Chọn một lớp và bỏ bộ lọc để giao bài khi có kỹ năng cần ôn.</p>'):'')+
      (rows.length?teacherTable(head,rows):'<p>Không có học sinh phù hợp.</p>')+
      '<div class="actions"><button data-page="-25" '+(!state.offset?'disabled':'')+'>Trước</button><span>'+page.total+' học sinh · Trang '+(1+state.offset/25)+'</span><button data-page="25" '+(state.offset+25>=page.total?'disabled':'')+'>Sau</button></div>'+
      '<small>Điểm % theo từng bài có chấm tự động, không bao gồm tự luận. ● Hoạt động trong 7 ngày.</small>';
  }
  async function load(step=0){
    const n=++request;
    status.textContent='Đang tải bảng lớp…';
    list.replaceChildren();page=null;get('[data-remove]').disabled=true;
    try{
      const data=await query(state.offset);
      if(!live()||n!==request)return;
      page=data;
      room.innerHTML='<option value="">Tất cả</option><option value="none">Chưa xếp lớp</option>'+optionsFor(page.rooms,c=>c.id,c=>c.name);
      room.value=state.room;
      if(!room.selectedOptions.length){state.room='';state.offset=0;close();return load();}
      if(!page.rows.length&&state.offset){state.offset=0;return load();}
      status.textContent='';
      renderList();
      const row=step?page.rows.at(step>0?0:-1):page.rows.find(s=>s.id===state.id);
      if(row)await show(row,state.tab);else close();
    }catch(e){if(n===request)status.textContent='Chưa tải được bảng lớp. Kiểm tra teacher-profile.sql. '+e.message;}
  }
  function reset(){close();state.offset=0;remember();void load();}
  search.oninput=()=>{clearTimeout(debounce);debounce=setTimeout(()=>{if(live()){state.query=rosterKey(search.value);reset();}},250);};
  room.onchange=()=>{state.room=room.value;reset();};
  filter.onchange=()=>{state.filter=filter.value;reset();};
  root.onchange=e=>{
    if(e.target.matches('[data-route]')){route=e.target.value;renderDetail();return;}
    if(e.target.matches('[data-all]'))list.querySelectorAll('[data-select]').forEach(x=>x.checked=e.target.checked);
    get('[data-remove]').disabled=!list.querySelector('[data-select]:checked');
  };
  root.onclick=async e=>{
    const button=e.target.closest('button');
    if(!button||!live()||button.disabled||!page)return;
    const d=button.dataset;
    try{
      if(d.back!==undefined){const id=state.id;close();get('[data-profile="'+id+'"]')?.focus();}
      else if(d.heat!==undefined){close();state.heat=!state.heat;remember();renderList();}
      else if(d.sort){
        state.desc=state.sort===d.sort?!state.desc:false;
        state.sort=d.sort;reset();
      }else if(d.page){close();state.offset+=Number(d.page);remember();await load();}
      else if(d.profile||d.result)await show(page.rows.find(r=>r.id===(d.profile||d.result)),d.result?'papers':'summary');
      else if(d.step){
        const step=Number(d.step),index=page.rows.indexOf(selected)+step;
        if(page.rows[index])await show(page.rows[index],state.tab);
        else{state.offset+=25*step;remember();await load(step);}
      }else if(d.profileTab){state.tab=d.profileTab;remember();renderDetail();}
      else if(d.print!==undefined)window.print();
      else if(d.coach!==undefined){
        const skill=selected.matrix.filter(s=>s.n>=SKILL.MIN_SAMPLE&&s.rate<SKILL.SOLID)[Number(d.coach)];
        await teacherDraft(skill.track,skill.skill,selected.id);
      }else if(d.group!==undefined)await teacherDraft(page.weak.track,page.weak.skill_id,null,state.room);
      else if(d.remove!==undefined){
        const ids=[...list.querySelectorAll('[data-select]:checked')].map(x=>x.dataset.select);
        if(!ids.length||!confirm('Xóa vĩnh viễn '+ids.length+' học sinh, bài giao và kết quả?\n'+page.rows.filter(r=>ids.includes(r.id)).map(rosterLabel).join('\n')))return;
        button.disabled=true;
        await studentRpc('studio_delete_roster',{p_ids:ids});
        if(live()){refreshRoster();await openTeacherClass(host);}
      }else if(d.export!==undefined){
        button.disabled=true;
        const n=request,rows=[],total=page.total;
        for(let offset=0;offset<total;offset+=25){
          const data=offset===state.offset?page:await query(offset);
          if(!live()||request!==n)return;
          rows.push(...data.rows);
        }
        const csv=[['STT',...Object.values(teacherColumns),'Lớp','Hoạt động 7 ngày'],
          ...rows.map(r=>[r.pos,r.name,r.birth_year,r.started,r.submitted,r.average,r.best,teacherDate(r.last_at),(r.week_ms/3600000).toFixed(2),labels.get(r.weakest)||r.weakest,r.classes,r.active?'Có':'Không'])];
        if(state.heat){
          csv.push([],['Học sinh','Năm sinh','Kỹ năng','Số câu','Tỉ lệ đúng']);
          for(const r of rows)for(const s of r.matrix||[])csv.push([r.name,r.birth_year,teacherAssignmentLabel(s.track,s.skill,labels),s.n,skillPercentage(s.rate)]);
          csv.push([],['Tổng giờ 7 ngày','Trung vị (ms)'],[(page.week_ms/3600000).toFixed(2),page.median_ms]);
          for(const [name,items] of [['Sai nhiều',page.errors],['Làm lâu',page.slow]]){
            csv.push([],[name,'Lượt sai','Lượt làm','Trung vị (ms)']);
            for(const q of items)csv.push([q.question_id,q.errors,q.n,q.typical]);
          }
        }
        v8Download('TMath-lop.csv',csv);
      }
    }catch(error){alert(error.message);}
    finally{if(button.isConnected&&('export' in d||'remove' in d))button.disabled=false;}
  };
  await load();
}

async function openClassOutcomes(pane){
 const root=document.createElement('section');
 root.className='panel class-outcomes';
 root.innerHTML='<h2>Theo dõi lớp</h2><nav class="study-grid" aria-label="Chọn lớp"></nav><div class="class-report" role="status">Đang tải danh sách lớp…</div>';
 pane.replaceChildren(root);
 const nav=root.querySelector('nav'),report=root.querySelector('.class-report');
 let request=0;
 try{
  const rooms=await v73Query('studio_v73_classes');
  if(!isAdmin||!root.isConnected)return;
  nav.innerHTML=rooms.slice().sort((a,b)=>a.name.localeCompare(b.name,'vi',{numeric:true})).map(room=>
   '<button data-class-stats="'+esc(room.id)+'" aria-pressed="false"><svg width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" fill="none" aria-hidden="true"><circle cx="9" cy="7" r="4"/><path d="M2 21v-3a7 6 0 0 1 14 0v3M16 4a4 4 0 0 1 0 7m2 2q4 1 4 7"/></svg>'+esc(room.name)+'</button>').join('');
  report.textContent=rooms.length?'Chọn lớp để xem kết quả.':'Chưa có lớp học.';
 }catch{report.textContent='Không tải được danh sách lớp.';return;}
 let period='week';
 nav.onclick=event=>{
  const b=event.target.closest('[data-class-stats]');if(!b)return;
  for(const item of nav.children)item.setAttribute('aria-pressed',String(item===b));
  report.innerHTML='<h3>'+esc(b.textContent)+'</h3><button data-grade-room="'+esc(b.dataset.classStats)+'">Bài giao & điểm</button>'+honorPeriods(true)+'<div class="period-results"></div>';
  const tabs=report.querySelector('.honor-period'),out=report.querySelector('.period-results');
  async function refresh(){
   const id=++request;
   for(const tab of tabs.children)tab.setAttribute('aria-pressed',String(tab.dataset.period===period));
   const selected=out.querySelector('[data-class-paper]')?.value||null;
   const query=out.querySelector("input[type=search]")?.value,order=out.querySelector(".actions select")?.value;
   out.textContent=uiLoading();
   try{
    if(period==='paper'){
     const data=await studentRpc('studio_class_papers',{p_class:b.dataset.classStats,p_batch:selected});
     if(!isAdmin||!out.isConnected||id!==request)return;
     if(!data.papers.length){out.textContent='Chưa có bài giao cho toàn lớp.';return;}
     out.innerHTML='<label>Bài giao toàn lớp<select data-class-paper></select></label><div class="class-podium"></div>';
     const select=out.querySelector('select');
     for(const p of data.papers)select.add(new Option(p.title+' · '+teacherDate(p.opens),p.id));
     select.value=data.batch;select.onchange=refresh;
     honorBoard(out.querySelector('.class-podium'),data.boards,'paper');
     return;
    }
    const data=await studentRpc('studio_class_period',{p_class:b.dataset.classStats,p_period:period});
    if(!isAdmin||!out.isConnected||id!==request)return;
    out.innerHTML='<div class="class-podium"></div><h3>Danh sách học sinh</h3>'+
     '<div class="actions"><label>Tìm học sinh<input type="search" placeholder="Tên hoặc năm sinh"></label><label>Sắp xếp<select><option value="name">Họ tên</option><option value="latest">Gần nhất</option><option value="practice">Bài tự luyện</option><option value="completed">Bài giao đã làm</option><option value="best">Điểm cao nhất</option><option value="average">Điểm trung bình</option></select></label></div><div class="class-roster"></div>';
    honorBoard(out.querySelector('.class-podium'),data.boards,period);
    const search=out.querySelector('input'),sort=out.querySelector('.actions select'),roster=out.querySelector('.class-roster');
    if(query)search.value=query;
    if(order)sort.value=order;
    function render(){
     const pct=n=>n==null?'—':Number(n).toLocaleString('vi-VN')+'%';
     const metric=s=>sort.value==='latest'?Date.parse(s.latest)||0:s[sort.value]??-1;
     const students=data.students.filter(s=>searchText(s.name+' '+(s.birth_year||'')).includes(searchText(search.value.trim())))
       .sort((a,b)=>(sort.value==='name'?0:metric(b)-metric(a))||a.name.localeCompare(b.name,'vi'));
     const labels=['Học sinh','Bài tự luyện','Bài giao','Gần nhất','Điểm cao nhất','Điểm trung bình'];
     const rows=students.map(s=>'<tr><th scope="row"><button data-open-profile="'+esc(s.id)+'" title="Mở hồ sơ">'+esc(s.name)+'</button> '+(s.birth_year||'')+'</th>'+
      [s.practice+' bài',s.completed+'/'+s.total,teacherDate(s.latest),pct(s.best),pct(s.average)].map((v,i)=>'<td data-label="'+labels[i+1]+'">'+esc(v)+'</td>').join('')+'</tr>');
     roster.innerHTML=rows.length?teacherTable(labels,rows)+'<small>Điểm cao nhất và trung bình tính trên bài tự luyện và bài giao có điểm. Gần nhất là lần nộp bài cuối trong kỳ.</small>':'<p>Không có học sinh phù hợp.</p>';
    }
    search.oninput=sort.onchange=render;
    roster.onclick=e=>{
     const target=e.target.closest('[data-open-profile]');if(!target)return;
     const id=target.dataset.openProfile;
     window.history.replaceState({...window.history.state,teacherClass:{room:b.dataset.classStats,query:id,id}},'');
     showAdminView('analytics');
    };
    render();
   }catch{if(id===request)out.textContent='Chưa tải được kết quả lớp. Thầy chọn lại lớp để thử lại.';}
  }
  tabs.onclick=e=>{if(e.target.dataset.period){period=e.target.dataset.period;refresh();}};
  refresh();
 };
}
