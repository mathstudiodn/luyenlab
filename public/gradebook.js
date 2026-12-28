// Rows follow current membership. Only an explicit click fetches a submitted sheet.
const gradeQuery=args=>wsRpc('studio_class_gradebook',args);
document.addEventListener('click',event=>{
  const link=event.target.closest('[data-grade-room],[data-view-grades]');
  if(!link||!isAdmin)return;
  const pane=app.querySelector('[data-view="gradebook"]');
  pane.gradeFilters={room:link.dataset.gradeRoom,batch:link.dataset.viewGrades,
    fromOutcomes:!!link.closest('[data-view=classoutcomes]'),scroll:window.scrollY};
  showAdminView('gradebook');
});
function gradeCell(parts){
  if(!parts)return 'Không giao';
  if(parts.some(t=>!t.submitted)){
    if(parts.some(t=>!t.submitted&&Date.parse(t.closes)<Date.now()))return 'Quá hạn · chưa nộp';
    return parts.some(t=>t.started)?'Đang làm':'Chưa làm';
  }
  const total=parts.reduce((n,t)=>n+t.total,0);
  if(!total||parts.some(t=>t.scored<t.total))return 'Chờ chấm';
  const points=parts.reduce((n,t)=>n+t.points,0);
  return Number(points.toFixed(2))+' / '+total+' · '+Number((100*points/total).toFixed(1))+'%';
}
async function openGradebook(pane){
  const state=pane.gradeFilters??={};
  const root=document.createElement('section');
  root.className='panel gradebook';
  root.innerHTML='<h2>Bài giao &amp; điểm</h2><div class="grade-filters"></div><div role="status">Đang tải lớp…</div><div class="grade-grid"></div><div class="grade-detail"></div>';
  if(state.fromOutcomes){
    let changed=false;
    root.addEventListener("grade-saved",()=>{changed=true;});
    const back=document.createElement('button');
    back.textContent='← Quay lại Theo dõi lớp';
    back.onclick=()=>{
      showAdminView('classoutcomes',true);
      if(changed)app.querySelector('[data-view=classoutcomes] .honor-period [aria-pressed=true]')?.click();
      window.scrollTo(0,state.scroll);
    };
    root.prepend(back);
  }
  pane.replaceChildren(root);
  const [filters,status,grid,detail]=root.querySelectorAll(':scope > div');
  const active=()=>isAdmin&&root.isConnected;
  const fail=e=>{if(active())status.textContent='Không tải được bảng điểm. '+e.message;};
  function select(key,label,items,onchange){
    const field=document.createElement('label'),control=document.createElement('select');
    field.append(label,control);filters.append(field);
    control.name=key;
    for(const [id,title] of items)control.add(new Option(title,id));
    if(items.some(([id])=>id===state[key]))control.value=state[key];
    state[key]=control.value;
    control.onchange=()=>{state[key]=control.value;onchange();};
    return control;
  }
  try{
    let rooms=await v73Query('studio_v73_classes');
    rooms.sort((a,b)=>a.name.localeCompare(b.name,'vi',{numeric:true}));
    if(state.batch&&!state.room){
      const ids=await gradeQuery({p_batch:state.batch});
      state.rooms=ids;
      state.room=rooms.find(r=>ids.includes(r.id))?.id;
      if(!state.room)rooms=[];
    }
    if(!active())return;
    if(!rooms.length){
      status.textContent=state.batch?'Không có người nhận trong các lớp hiện tại. Xem kết quả cá nhân ở Bài đã giao.':'Chưa có lớp học.';
      pane.gradeFilters={};return;
    }
    if(state.room&&!rooms.some(r=>r.id===state.room))state.batch='';
    const room=select('room','Lớp',rooms.map(r=>[r.id,r.name]),()=>{if(!state.rooms?.includes(state.room))state.batch='';openGradebook(pane);});
    const {students,tasks}=await gradeQuery({p_class:state.room});
    if(!active())return;
    const papers=new Map();
    for(const t of tasks){
      if(!papers.has(t.batch))papers.set(t.batch,{...t,rows:new Map()});
      const rows=papers.get(t.batch).rows;
      if(!rows.has(t.student))rows.set(t.student,[]);
      rows.get(t.student).push(t);
    }
    function filter(){delete state.rooms;state.batch='';render();}
    select('track','Lộ trình',[['','Tất cả'],...trackIds.map(k=>[k,trackLabels[k]])],filter);
    select('period','Ngày giao',[['','Toàn bộ'],['7','7 ngày qua'],['30','30 ngày qua'],['90','90 ngày qua']],filter);
    const batch=select('batch','Bài giao',[[state.batch||'','']],()=>{delete state.rooms;render();});
    const csv=document.createElement('button');
    csv.textContent='Xuất CSV';filters.append(csv);
    const label=p=>p.title+' · '+examTime(p.issued);
    function render(keepDetail=false){
      if(!keepDetail)detail.replaceChildren();
      const list=[...papers.values()].filter(p=>(!state.track||p.track===state.track)&&
        (!state.period||Date.parse(p.issued)>=Date.now()-Number(state.period)*86400000));
      batch.replaceChildren(new Option('Tất cả bài giao',''),...list.map(p=>new Option(label(p),p.batch)));
      batch.value=state.batch;
      const columns=list.filter(p=>!state.batch||p.batch===state.batch);
      grid.replaceChildren();
      csv.disabled=!columns.length||!students.length;
      if(csv.disabled){
        status.textContent=!students.length?'Lớp chưa có học sinh.':'Không có bài giao phù hợp.';
        return;
      }
      status.textContent=students.length+' học sinh · '+columns.length+' bài giao · Chọn ô đã nộp để xem hoặc chấm bài.';
      const data=[['Học sinh','Năm sinh',...columns.map(label)]];
      const rows=students.map((s,i)=>{
        const values=columns.map(p=>gradeCell(p.rows.get(s.id)));
        data.push([s.name,s.birth_year,...values]);
        return '<tr><th scope="row">'+esc(s.name)+' <small>'+esc(String(s.birth_year||''))+'</small></th>'+
          values.map((value,j)=>'<td>'+(columns[j].rows.get(s.id)?.some(t=>t.submitted)?
            '<button data-row="'+i+'" data-col="'+j+'">'+value+'</button>':value)+'</td>').join('')+'</tr>';
      });
      grid.innerHTML=teacherTable(['Học sinh',...columns.map(p=>esc(p.title)+'<br><small>'+esc(examTime(p.issued))+'</small>')],rows);
      csv.onclick=()=>v8Download('TMath-'+room.selectedOptions[0].text+'.csv',data);
      grid.onclick=e=>{
        const b=e.target.closest('[data-row]');if(!b)return;
        const s=students[b.dataset.row],p=columns[b.dataset.col];
        void gradeDetail(detail,state.room,s,p,render);
      };
    }
    render();
  }catch(e){fail(e);}
}
async function gradeDetail(detail,room,student,paper,refresh){
  const host=document.createElement('div');
  detail.replaceChildren(host);
  host.innerHTML='<h3>'+esc(student.name)+' · '+esc(paper.title)+'</h3><p>Đang tải bài nộp…</p>';
  host.scrollIntoView({block:'nearest'});
  try{
    const parts=paper.rows.get(student.id).filter(t=>t.submitted);
    const sheets=await Promise.all(parts.map(t=>gradeQuery({p_class:room,p_task:t.id})));
    if(!host.isConnected||!isAdmin)return;
    host.querySelector('p').remove();
    sheets.forEach((sheet,i)=>{
      if(!sheet)throw Error('Bài nộp không còn khả dụng.');
      sheet.track=paper.track;
      sheet.verification='server_snapshot';
      sheet.scores=Object.fromEntries(Object.entries(sheet.grades).map(([k,g])=>[k,g.score]));
      const section=document.createElement('section');
      section.innerHTML='<p>Phần '+parts[i].section_no+' · Nộp '+examTime(parts[i].submitted)+'</p>'+
        questionMap(sheet,true).replaceAll('data-go="inspect:','data-inspect="')+essayForms(sheet);
      section.onclick=e=>{
        const b=e.target.closest('[data-inspect]');if(b)inspectAnswer(sheet,Number(b.dataset.inspect));
      };
      section.addEventListener('grade-saved',e=>{
        const {index,score}=e.detail,t=parts[i];
        if(sheet.scores[index]==null)t.scored++;
        t.points=(t.points||0)-(sheet.scores[index]||0)+Number(score);
        sheet.scores[index]=Number(score);
        refresh(true);
      });
      host.append(section);
    });
    await window.MathJax?.typesetPromise?.([host]);
  }catch(e){host.textContent=e.message;}
}
