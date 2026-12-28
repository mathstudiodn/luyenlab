let studentSession=null;
try { studentSession=JSON.parse(sessionStorage.getItem('studio-student-session')); } catch {}
let lastResult=null;
let studentPageRequest=0;

function setStudentSession(value){
  studentSession=value;
  if(typeof updateAccount==='function')updateAccount();
  try {
    if(value)sessionStorage.setItem('studio-student-session',JSON.stringify(value));
    else sessionStorage.removeItem('studio-student-session');
  } catch {}
}

async function studentRpc(name,args){
  if(!db)throw new Error('Trang chưa được kết nối Supabase.');
  if(name==='studio_list_students'){
    const students=[];
    for(let offset=0;;offset+=500){
      const {data,error}=await db.rpc(name,args).order('name').order('id').range(offset,offset+499);
      if(error)throw error;
      students.push(...data);
      if(data.length<500)return students;
    }
  }
  const {data,error}=await db.rpc(name,args);
  if(error)throw error;
  return data;
}

async function openStudent(offset=0){
  page='student';
  track='vn';
  const request=++studentPageRequest;
  if(!studentSession){
    draw(`<section class="panel student-login access"><h1>Đăng nhập học sinh</h1>
      <form id="student-login"><label>Họ và tên <input name="fullName" autocomplete="name" maxlength="120" required></label>
      <label>Mã PIN <input name="pin" type="password" inputmode="numeric" autocomplete="off" pattern="[0-9]{4}" maxlength="4" required></label>
      <button class="primary">Đăng nhập</button><p id="student-status" role="status"></p></form>
      <p class="muted">Nhập mã PIN gồm 4 chữ số do quản trị viên cấp.</p>${btn('Luyện tập với tư cách khách','home')}
      </section>`);
    return;
  }
  home();void v73FlushResults();void v73FlushTimed();

}

const v81Registration=new Map();
function v81Register(r){
 if(!r?.studentId||studentSession?.id!==r.studentId||!navigator.onLine||!r.questions.every(q=>q.id&&Number.isInteger(q.version)))return Promise.resolve(false);
 if(v81Registration.has(r.attemptId))return v81Registration.get(r.attemptId);
 const items=[...r.questions,...(r.second||[]).flat()].map(q=>({id:q.id,version:q.version,language:q.language||'vi',tf_rule:q.tf_rule||'ladder',choices:q.choices||[]}));
 const pending=studentRpc('studio_v81_begin',{p_token:studentSession.token,p_attempt:r.attemptId,p_items:items}).catch(()=>false).then(ok=>{if(!ok)v81Registration.delete(r.attemptId);return ok;});
 v81Registration.set(r.attemptId,pending);return pending;
}
async function persistStudentResult(result){
  if(!result?.studentId||studentSession?.id!==result.studentId)return;
  const session=studentSession;
  const status=document.querySelector('#result-save-status');
  if(!navigator.onLine){if(status)status.textContent='Đã lưu bản nộp trên thiết bị; sẽ đồng bộ khi có mạng.';return;}
  if(status)status.textContent='Đang lưu kết quả…';
  try{
    await v81Register(result);
    const official=await studentRpc('studio_v81_save_result',{p_token:session.token,p_attempt:result.attemptId,p_result:{
      
      skillCheck:result.skillCheck?.eligible?{eligible:true}:null,language:result.language??'vi',vnFormat:result.vnFormat??null,graduationChapter:result.graduationChapter??null,mode:result.mode??'exam',experimentalIds:result.experimentalIds||[],assignmentId:result.assignmentId??null,track:result.track,questions:result.questions,answers:result.answers
    }});
    if(!official?.questions||!official?.answers)throw Error('Máy chủ chưa xác nhận kết quả.');
    journalSubmitted(result);
    Object.assign(result,official);
    v81Registration.delete(result.attemptId);
    result.saved=true;try{localStorage.removeItem('tmath-v73-result-'+result.studentId+'-'+result.attemptId);}catch{}
    result.saveFailed=false;
    if(status?.isConnected){if(page==='results'&&lastResult===result)results(-1);else status.textContent='Đã lưu vào Bài đã làm.';}
    else if(page==='student'&&studentSession===session)await openStudent();
  }catch(error){
    result.saveFailed=true;
    if(error.code==='28000'&&studentSession===session){setStudentSession(null);history=[];}
    if(status?.isConnected){
      status.textContent='Chưa lưu được kết quả. Kiểm tra kết nối hoặc đăng nhập lại bằng cùng tài khoản. ';
      status.insertAdjacentHTML('beforeend',btn('Thử lưu lại','retry-result'));
    }
  }
}

function studentAdminPanel(){
  return `<details class="panel"><summary>Quản lý học sinh và cấp PIN</summary>
    ${rosterImportPanel()}
    <form id="issue-pin"><label>Họ và tên học sinh <input name="fullName" maxlength="120" required></label>
    <label>Năm sinh (tùy chọn)<input name="birthYear" type="number" min="1900" max="${new Date().getFullYear()}"></label>
    <button class="primary">Tạo học sinh và cấp PIN</button></form>
    <p id="pin-result" role="status"></p>
    ${btn('Tải danh sách học sinh','student-list')}
    <div id="student-list"></div><section id="admin-records"></section></details>`;
}

async function listStudents(){
  const target=document.querySelector('#student-list');
  if(!isAdmin||!target)return;
  target.textContent=uiLoading();
  try{
    await rosterView(target);
  }catch(err){target.textContent='Không tải được danh sách. '+err.message;}
}
async function issuePin(name,id=null,year=null){
  const target=document.querySelector('#pin-result');
  if(!isAdmin||!target)return false;
  try{
    const issue=id?await studentRpc('studio_issue_student_pin',{p_name:name,p_student:id}):await rosterCreate(name,year);
    if(!issue)return false;
    target.textContent=issue.name+' · PIN '+issue.pin+' · Hãy lưu lại để gửi riêng cho học sinh.';
    const download=document.createElement('button');
    download.type='button';download.textContent='Xuất Excel PIN';
    download.onclick=()=>exportPins([issue]);
    target.append(' ',download);
    return true;
  }catch{
    target.textContent='Không cấp được PIN. Kiểm tra quyền quản trị và students.sql.';
    return false;
  }
}

async function studentForms(event){
  const form=event.target;
  if(!['student-login','issue-pin'].includes(form.id))return;
  event.preventDefault();
  const button=form.querySelector('button[type="submit"],button:not([type])');
  if(button.disabled)return;
  const input=new FormData(form);
  button.disabled=true;
  try{
    if(form.id==='issue-pin'){
      if(await issuePin(input.get('fullName'),null,input.get('birthYear'))){form.reset();await listStudents();}
      return;
    }
    const status=form.querySelector('#student-status');
    status.classList.add('access-check');
    status.textContent='Đang đăng nhập…';
    try{
      const session=await studentRpc('studio_student_login',{p_name:input.get('fullName'),p_pin:input.get('pin')});
      form.elements.pin.value='';
      if(session?.retry){status.textContent='Đã thử quá nhiều lần. Hãy thử lại sau 15 phút.';return;}
      if(!session){status.textContent='Họ tên hoặc mã PIN không đúng.';return;}
      setStudentSession(session);
      history=[];
      if(page==='student'){if(location.pathname.replace(/\/$/,'')===portalRoutes.records)await studentRecords();else await go('student');}
    }catch{
      form.elements.pin.value='';
      status.textContent='Không thể đăng nhập. Hãy kiểm tra kết nối và thử lại.';
    }finally{status.classList.remove('access-check');}
  }finally{button.disabled=false;}
}

document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-delete-student]');if(!b||!isAdmin||b.disabled)return;
 if(!confirm('Xóa vĩnh viễn học sinh '+b.dataset.studentName+'? Tài khoản, phiên đăng nhập, lịch sử làm bài và bài được giao của học sinh này sẽ bị xóa. Không thể hoàn tác.'))return;
 b.disabled=true;
 try{const deleted=await studentRpc('studio_delete_student',{p_student:b.dataset.deleteStudent});if(!deleted)throw Error('Không tìm thấy học sinh.');
 ++wsAnalyticsRequest;const host=document.querySelector('#admin-records');if(host)host.innerHTML='';
 const analysis=document.querySelector('#ws-analytics');if(analysis)analysis.innerHTML='';
 document.querySelector('#pin-result').textContent='Đã xóa học sinh.';
 await listStudents();
 }catch(err){alert(err.message||'Không xóa được học sinh. Kiểm tra migration V6.2.');}finally{b.disabled=false;}
});
