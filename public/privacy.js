function privacyPage(){
  page='privacy';
  draw(btn(say('Trang chủ','Home'),'home')+`<section class="panel">
    <h1>${say('Quyền riêng tư và dữ liệu','Privacy and data')}</h1>
    <p>${say('Tên, lớp và năm sinh (nếu có) giúp giáo viên phân biệt học sinh. Hệ thống lưu bài làm, điểm, lịch ôn và thời gian hoạt động để gợi ý luyện tập. Quản trị viên trường có thể xem báo cáo.','Teachers use names, classes and optional birth years to identify students. The school administrator can see learning reports, including attempts, scores, review schedules and active time.')}</p>
    <p>${say('Thời gian do trình duyệt báo, chỉ dùng để tự học. Không dùng để xếp hạng hay xác định gian lận. Bài làm lưu tạm trên thiết bị khi mất mạng. Đăng xuất sau khi dùng máy chung.','Browser timing is for self-study only. It is unsuitable for ranking or detecting cheating. Offline attempts may remain on your device. Sign out on shared computers.')}</p>
    <p>${say('Liên hệ giáo viên để biết thời hạn lưu của trường hoặc yêu cầu sửa thông tin. Yêu cầu xóa cần quản trị viên xử lý. Tệp xuất chứa dữ liệu cá nhân, hãy lưu ở nơi riêng tư.','Contact your teacher for retention details and corrections. An administrator must process deletion requests. Keep your personal export private.')}</p>
    ${studentSession?'<div class="actions">'+btn(say('Tải dữ liệu JSON','Export JSON'),'privacy-export')+btn(say('Yêu cầu xóa tài khoản','Request deletion'),'privacy-delete')+'</div>':btn(say('Đăng nhập học sinh','Student sign in'),'student')}
    <p id="privacy-status" role="status"></p></section>`);
}
async function privacyAction(remove){
  const status=document.querySelector('#privacy-status'),session=studentSession;
  if(!status||!session)return;
  if(remove&&!confirm(say('Gửi yêu cầu xóa cho quản trị viên?','Send a deletion request to the administrator?')))return;
  try{
    const data=await studentRpc(remove?'studio_request_deletion':'studio_export_student_data',{p_token:session.token});
    if(!status.isConnected||studentSession!==session)return;
    if(remove){status.textContent=say('Đã gửi yêu cầu.','Request sent.');return;}
    const link=document.createElement('a');
    link.download='tmath.json';
    link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }catch{status.textContent=say('Chưa xử lý được. Vui lòng liên hệ giáo viên.','Unable to process. Please contact your teacher.');}
}
if(window.TMATH_LOG_ERRORS){
  let remaining=3;
  window.addEventListener('error',event=>{
    if(!remaining||!event.error?.stack)return;
    const stack=[...String(event.error.stack).matchAll(/\/assets\/(student|admin|study)\.[a-f0-9]{16}\.js:(\d+):(\d+)/g)].slice(0,6).map(m=>m.slice(1).join(':'));
    if(!stack.length)return;
    const build=document.querySelector('meta[name="tmath-build"]')?.content.split(' ').pop();
    const path=Object.values(portalRoutes).includes(location.pathname)?location.pathname:'/';
    remaining--;
    fetch('/api/log-error',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({stack,path,build})}).catch(()=>{});
  });
}
