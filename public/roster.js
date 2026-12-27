// Admin bundle only. PINs stay in memory until export or dismissal.
function rosterKey(value){
  return String(value||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('đ','d').trim().replace(/\s+/g,' ');
}
function rosterCSV(text){
  const header=text.split(/\r?\n/)[0];
  const sep=['\t',';',','].find(c=>header.includes(c))||',';
  const rows=[],row=[];
  let field='',quoted=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(c==='"'){
      if(quoted&&text[i+1]==='"'){field+='"';i++;}else quoted=!quoted;
    }else if(!quoted&&(c===sep||c==='\n')){
      row.push(field.trim());field='';
      if(c==='\n')rows.push(row.splice(0));
    }else field+=c;
  }
  if(quoted)throw Error('CSV thiếu dấu đóng ngoặc kép.');
  rows.push([...row,field.trim()]);
  return rows;
}
async function rosterExcel(file){
  const zip=await JSZip.loadAsync(file);
  async function xml(path){
    const entry=zip.file(path);
    if(!entry||entry._data.uncompressedSize>8000000)throw Error('Trang tính thiếu hoặc quá lớn.');
    const doc=new DOMParser().parseFromString(await entry.async('string'),'application/xml');
    if(doc.querySelector('parsererror'))throw Error('Excel không hợp lệ.');
    return doc;
  }
  const strings=zip.file('xl/sharedStrings.xml')?[...(await xml('xl/sharedStrings.xml')).querySelectorAll('si')].map(s=>s.textContent):[];
  const sheet=await xml('xl/worksheets/sheet1.xml');
  return [...sheet.querySelectorAll('row')].map(row=>{
    const cells=[];
    for(const c of row.querySelectorAll('c')){
      const col=(c.getAttribute('r')||'').match(/^[A-Z]+/)?.[0];
      if(!col)continue;
      const index=[...col].reduce((a,l)=>26*a+l.charCodeAt(0)-64,0)-1;
      if(index>16383)continue;
      const v=c.querySelector('v')?.textContent||'';
      const type=c.getAttribute('t');
      cells[index]=type==='s'?strings[Number(v)]:type==='inlineStr'?c.querySelector('is')?.textContent:v;
    }
    return cells;
  });
}
function rosterBirth(value){
  const year=String(value??'').trim();
  if(!year)return null;
  if(!/^\d{4}$/.test(year)||Number(year)<1900||Number(year)>new Date().getFullYear())throw Error('Năm sinh không hợp lệ.');
  return Number(year);
}
function rosterLabel(s){return s.name+(s.birth_year?' ('+s.birth_year+')':'');}
async function rosterNames(){
  try{return await studentRpc('studio_teacher_names',{});}
  catch(e){
    if(e.code!=='PGRST202')throw e;
    return studentRpc('studio_list_students',{});
  }
}
async function rosterCreate(name,year){
  const row={name,birth_year:rosterBirth(year)};
  const duplicate=(await rosterNames()).some(x=>rosterKey(rosterLabel(x))===rosterKey(rosterLabel(row)));
  if(duplicate&&!confirm('Đã có '+rosterLabel(row)+'. Tạo tài khoản riêng?'))return null;
  return (await studentRpc('studio_import_roster',{p_rows:[row]}))[0];
}
function rosterRows(matrix){
  const rows=matrix.filter(r=>r.some(c=>String(c||'').trim()));
  const keys=(rows.shift()||[]).map(rosterKey);
  const name=keys.findIndex(k=>['ho va ten','ho ten','ten hoc sinh','name','full name','ten'].includes(k));
  const room=keys.findIndex(k=>['lop','ten lop','class','class name'].includes(k));
  const birth=keys.findIndex(k=>['nam sinh','birth year','birth_year'].includes(k));
  if(name<0)throw Error('Thiếu tiêu đề Họ và tên.');
  if(!rows.length||rows.length>500)throw Error('Mỗi tệp cần từ 1 đến 500 học sinh.');
  return rows.map((r,i)=>{
    const clean=x=>String(x||'').trim().normalize('NFC').replace(/\s+/g,' ');
    const item={name:clean(r[name]),class:clean(r[room])};
    if(birth>=0)try{item.birth_year=rosterBirth(r[birth]);}catch{throw Error('Kiểm tra năm sinh ở dòng dữ liệu '+(i+1));}
    if(item.name.length<2||item.name.length>120||item.class.length>120)throw Error('Kiểm tra tên hoặc lớp ở dòng dữ liệu '+(i+1));
    return item;
  });
}
async function exportPins(rows){
  // Explicit text cells retain leading zeroes and never execute spreadsheet formulas.
  const zip=new JSZip();
  const base='http://schemas.openxmlformats.org/';
  const rel=base+'officeDocument/2006/relationships';
  const ns=base+'spreadsheetml/2006/main';
  const link=(type,path)=>'<Relationships xmlns="'+base+'package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/'+type+'" Target="'+path+'"/></Relationships>';
  zip.file('_rels/.rels',link('officeDocument','xl/workbook.xml'));
  zip.file('xl/_rels/workbook.xml.rels',link('worksheet','worksheets/sheet1.xml'));
  zip.file('[Content_Types].xml','<Types xmlns="'+base+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>');
  zip.file('xl/workbook.xml','<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets><sheet name="PIN" sheetId="1" r:id="rId1"/></sheets></workbook>');
  const cells=[['Họ và tên','Lớp','PIN','Mã học sinh'],...rows.map(r=>[r.name,r.class,r.pin,r.id])];
  const body=cells.map((r,i)=>'<row r="'+(i+1)+'">'+r.map((x,j)=>'<c r="'+'ABCD'[j]+(i+1)+'" t="inlineStr"><is><t>'+esc(x)+'</t></is></c>').join('')+'</row>').join('');
  zip.file('xl/worksheets/sheet1.xml','<worksheet xmlns="'+ns+'"><cols><col min="1" max="4" width="38" customWidth="1"/></cols><sheetData>'+body+'</sheetData></worksheet>');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(await zip.generateAsync({type:'blob'}));
  a.download='TMath-PIN.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
function rosterImportPanel(){
  return `<details class="panel"><summary>Nhập danh sách và xuất PIN</summary>
    <p>Excel (.xlsx, sheet1) hoặc CSV UTF-8. Cột Họ và tên bắt buộc, cột Lớp và Năm sinh tùy chọn. Lớp mới sẽ được tạo. Mỗi dòng tạo tài khoản mới, kể cả khi trùng tên.</p>
    <button type="button" data-roster-sample>Tải CSV mẫu</button>
    <input type="file" accept=".csv,.xlsx,.tsv" aria-label="Danh sách học sinh" id="roster-upload">
    <div id="roster-preview" aria-live="polite"></div></details>`;
}
document.addEventListener('change',async e=>{
  const input=e.target;
  if(input.id!=='roster-upload'||!isAdmin)return;
  const file=input.files[0],host=document.querySelector('#roster-preview');
  if(!file)return;
  input.disabled=true;host.textContent='Đang kiểm tra…';
  try{
    if(file.size>3000000)throw Error('Tệp vượt 3 MB.');
    const rows=rosterRows(/\.xlsx$/i.test(file.name)?await rosterExcel(file):rosterCSV(await file.text()));
    const seen=new Set((await rosterNames()).map(s=>rosterKey(rosterLabel(s))));
    const preview=rows.map(r=>{
      const key=rosterKey(rosterLabel(r)),dup=seen.has(key);seen.add(key);
      return '<li>'+esc(rosterLabel(r))+' · '+esc(r.class||'Chưa xếp lớp')+(dup?' · <strong>Trùng tên và năm sinh (nếu có)</strong>':'')+'</li>';
    });
    host.innerHTML='<ol class="roster-preview">'+preview.join('')+'</ol><button class="primary">Tạo '+rows.length+' tài khoản và xuất PIN</button><p role="status"></p>';
    const submit=host.querySelector('button');
    submit.onclick=async()=>{
      if(!isAdmin||!confirm('Tạo mới '+rows.length+' học sinh và các lớp chưa có?'))return;
      submit.disabled=input.disabled=true;
      let pins;
      try{pins=await studentRpc('studio_import_roster',{p_rows:rows});}
      catch(err){host.querySelector('p').textContent=err.message;input.disabled=submit.disabled=false;return;}
      host.innerHTML='<p>Đã tạo '+pins.length+' tài khoản. Lưu tệp PIN riêng tư trước khi rời trang. Không thể đọc lại PIN cũ.</p><button>Tải lại Excel PIN</button> <button>Hoàn tất</button>';
      const download=async()=>{try{await exportPins(pins);}catch{alert('Không xuất được Excel. Hãy thử tải lại trước khi rời trang.');}};
      host.querySelector('button').onclick=download;
      host.querySelector('button:last-child').onclick=()=>{pins=[];host.replaceChildren();input.disabled=false;input.value='';};
      await download();refreshRoster();
    };
  }catch(err){host.textContent=err.message;}
  finally{input.disabled=false;}
});

function refreshRoster(){
  ++wsAnalyticsRequest;
  document.querySelector('#admin-records')?.replaceChildren();
  document.querySelector('#ws-analytics')?.replaceChildren();
  document.querySelector('#v73-class-list')?.replaceChildren();
  void listStudents();
}
function rosterFilter(rows,query,room,sort){
  const compare=new Intl.Collator('vi',{numeric:true,sensitivity:'base'}).compare;
  const [field,dir]=sort.split(':');
  const terms=rosterKey(query).split(' ');
  return rows.filter(s=>(!room||(room==='none'?!s.rooms.length:s.rooms.includes(room)))&&
    terms.every(t=>rosterKey([s.name,s.birth_year,s.classes,s.id].join(' ')).includes(t)))
    .sort((a,b)=>(dir==='desc'?-1:1)*(compare(a[field],b[field])||compare(a.name,b.name)||compare(a.id,b.id)));
}
async function rosterView(host,analytics=false){
  const marker=document.createElement('div');
  host.replaceChildren(marker);
  marker.textContent='Đang tải danh sách…';
  const [students,classes,members]=await Promise.all([rosterNames(),v73Query('studio_v73_classes'),v73Query('studio_v73_members')]);
  if(!marker.isConnected||!isAdmin)return;
  const byClass=new Map(classes.map(c=>[c.id,c.name])),links=new Map();
  for(const m of members){
    if(!links.has(m.student_id))links.set(m.student_id,[]);
    links.get(m.student_id).push(m.class_id);
  }
  const all=students.map(s=>{
    const rooms=links.get(s.id)||[];
    return {...s,rooms,classes:rooms.map(id=>byClass.get(id)).sort().join(', ')};
  });
  marker.innerHTML=`<div class="roster-filters">
    <label>Tìm tên, lớp hoặc mã<input type="search" placeholder="Ví dụ Nguyễn An hoặc 12A"></label>
    <label>Lớp<select name="room"><option value="">Tất cả</option><option value="none">Chưa xếp lớp</option>${optionsFor(classes,c=>c.id,c=>c.name)}</select></label>
    <label>Sắp xếp<select name="order"><option value="name:asc">Họ tên A–Z</option><option value="name:desc">Họ tên Z–A</option><option value="classes:asc">Lớp tăng dần</option><option value="classes:desc">Lớp giảm dần</option><option value="id:asc">Mã học sinh</option></select></label>
    </div><div class="actions"><label><input type="checkbox" data-all> Chọn tất cả kết quả lọc</label>
    <button class="danger-outline" type="button" disabled>Xóa đã chọn</button><small role="status"></small></div>
    <ul class="student-list-grid"></ul>`+(analytics?'<p id="ws-person-name">Chọn học sinh để phân tích</p><div id="ws-person"></div>':'');
  const [search,room,order]=marker.querySelectorAll('.roster-filters input,.roster-filters select');
  const check=marker.querySelector('[data-all]'),del=marker.querySelector('button'),list=marker.querySelector('ul');
  let visible=[],pending=false;
  function sync(){
    const n=list.querySelectorAll('input:checked').length;
    del.disabled=pending||!n;check.disabled=!visible.length;
    check.checked=!!n&&n===visible.length;check.indeterminate=n>0&&!check.checked;
    marker.querySelector('small').textContent=visible.length+' / '+all.length+' học sinh · Đã chọn '+n;
  }
  function render(){
    visible=rosterFilter(all,search.value,room.value,order.value);
    list.innerHTML=visible.map(s=>{
      const name=esc(rosterLabel(s)),id=esc(s.id);
      const actions=analytics?'<button aria-pressed="false" data-ws-student-id="'+id+'">'+name+'</button>':
        '<button class="row-icon icon-btn" aria-label="Xem kết quả" title="Xem kết quả" aria-expanded="false" data-go="admin-records:'+id+':0">'+rowIcon('view')+'</button>'+
        '<button class="row-icon icon-btn" title="Sửa năm sinh" aria-label="Sửa năm sinh" data-year-id="'+id+'" data-year="'+(s.birth_year||'')+'">'+rowIcon('edit')+'</button>'+
        '<button class="row-icon icon-btn" title="Xóa học sinh" aria-label="Xóa học sinh" data-delete-student="'+id+'" data-student-name="'+name+'">'+rowIcon('trash')+'</button>'+
        '<details class="roster-more"><summary class="icon-btn" title="Xem thêm" aria-label="Thao tác khác cho '+name+'">'+rowIcon('more')+'</summary><div>'+
        '<button data-go="reset-pin:'+id+'">'+rowIcon('pin')+' Cấp lại PIN</button>'+
        '<button type="button" data-unlock-student="'+id+'" data-name="'+name+'">'+rowIcon('unlock')+' Mở khóa đăng nhập</button></div></details>';
      return '<li><div><label><input type="checkbox" value="'+id+'"> '+name+'</label><div>'+esc(s.classes||'Chưa xếp lớp')+' · '+id.slice(-8)+'</div></div><div class="actions">'+actions+'</div></li>';
    }).join('')||'<li>Không có học sinh phù hợp.</li>';
    sync();
  }
  search.oninput=room.onchange=order.onchange=render;
  check.onchange=()=>{list.querySelectorAll('input').forEach(x=>x.checked=check.checked);sync();};
  list.onchange=sync;
  del.onclick=async()=>{
    if(pending||!isAdmin)return;
    const ids=[...list.querySelectorAll('input:checked')].map(x=>x.value);
    const selected=visible.filter(s=>ids.includes(s.id));
    const names=selected.slice(0,10).map(s=>s.name+' · '+(s.classes||'Chưa xếp lớp')+' · '+s.id.slice(-8)).join('\n');
    if(!ids.length||!confirm('Xóa vĩnh viễn '+ids.length+' tài khoản, kết quả và bài giao? Không thể hoàn tác.\n'+names+(ids.length>10?'\n…':'')))return;
    pending=true;sync();
    try{
      await studentRpc('studio_delete_roster',{p_ids:ids});
      refreshRoster();
      if(analytics)await rosterView(host,true);
    }catch(err){alert(err.message);}
    finally{pending=false;sync();}
  };
  render();
}
document.addEventListener('click',async e=>{
  if(!isAdmin)return;
  const edit=e.target.closest('[data-year-id]');
  if(edit){
    const raw=prompt('Năm sinh (để trống nếu muốn xóa)',edit.dataset.year);
    if(raw===null)return;
    try{
      const year=rosterBirth(raw),people=await rosterNames(),student=people.find(s=>s.id===edit.dataset.yearId);
      if(!student)return;
      if(people.some(s=>s.id!==student.id&&rosterKey(s.name)===rosterKey(student.name)&&(s.birth_year||null)===year)&&!confirm('Đã có học sinh trùng tên và năm sinh. Tiếp tục?'))return;
      await studentRpc('studio_teacher_birth',{p_student:student.id,p_year:year});
      refreshRoster();
    }catch(err){alert(err.message);}
    return;
  }
  if(e.target.closest('[data-roster-sample]'))v8Download('TMath-hoc-sinh.csv',[['Họ và tên','Lớp','Năm sinh'],['Nguyễn Văn An','10A1','2010']]);
  const button=e.target.closest('[data-remove-room]');
  if(!button||!confirm('Xóa lớp '+button.dataset.title+'? Học sinh và kết quả được giữ lại.'))return;
  button.disabled=true;
  try{
    const {error}=await db.from('studio_v73_classes').delete().eq('id',button.dataset.removeRoom).select('id').single();
    if(error)throw error;
    refreshRoster();await v73Classes();
    document.querySelector('#v73-class-status').textContent='Đã xóa lớp.';
  }catch(err){alert(err.message);button.disabled=false;}
});

document.addEventListener('click',async event=>{
  const button=event.target.closest('[data-unlock-student]');
  if(!button||button.disabled||!isAdmin)return;
  if(!confirm('Mở lại lượt đăng nhập cho '+button.dataset.name+'? Các học sinh trùng họ tên dùng chung giới hạn này. PIN không thay đổi.'))return;
  button.disabled=true;
  try{
    const unlocked=await studentRpc('studio_unlock_student',{p_student:button.dataset.unlockStudent});
    alert(unlocked?'Đã mở lại lượt đăng nhập.':'Không có giới hạn cần xóa.');
  }catch(err){
    alert(err.code==='PGRST202'?'Cần chạy supabase/unlock-student.sql trước.':err.message);
  }finally{button.disabled=false;}
});

function rowIcon(key){
 const paths={
 swap:'M20 8a9 9 0 0 0-16 1M20 3v6h-6M4 16a9 9 0 0 0 16-1M4 21v-6h6',
 view:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
 edit:'M4 16 16 4l4 4L8 20l-5 1zM13 7l4 4',
 trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
 pin:'M14 14a6 6 0 1 0-4-4L2 18v4h4v-3h3z',
 unlock:'M7 10V7a5 5 0 0 1 10 0M5 10h14v11H5zM12 14v3',
 more:'M4 12h.1M12 12h.1M20 12h.1'
 };
 return '<svg aria-hidden="true" width="19" height="19" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="'+(key==='more'?4:1.8)+'" viewBox="0 0 24 24"><path d="'+paths[key]+'"/></svg>';
}
document.addEventListener('click',e=>{
 for(const d of document.querySelectorAll('.roster-more[open]'))if(!d.contains(e.target)||e.target.closest('button'))d.open=false;
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')for(const d of document.querySelectorAll('.roster-more[open]')){d.open=false;d.querySelector('summary').focus();}
});

// Long-lived teacher tabs keep the old script even when a new build is live.
let lastVersionCheck=0;
async function checkTeacherBuild(){
 const shell=document.querySelector('.ws-content');
 if(!shell||!isAdmin||Date.now()-lastVersionCheck<60000)return;
 lastVersionCheck=Date.now();
 try{
  const {build}=await (await fetch('/version.json',{cache:'no-store'})).json();
  const current=document.querySelector('meta[name="tmath-build"]')?.content.split(' ').pop();
  if(!shell.isConnected||!current||!/^[0-9a-f]{16}$/.test(build)||current===build||shell.querySelector('.update-notice'))return;
  const notice=document.createElement('div');
  notice.className='panel update-notice';
  notice.setAttribute('role','status');
  notice.innerHTML='Có phiên bản mới. Thầy hãy lưu nội dung đang soạn trước khi tải lại. <button type="button">Tải lại trang</button>';
  notice.querySelector('button').onclick=()=>location.reload();
  shell.prepend(notice);
 }catch{/* Keep the current workspace available offline. */}
}
if(typeof window!=='undefined')window.addEventListener('focus',checkTeacherBuild);
