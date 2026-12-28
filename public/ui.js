function trackOptions(selected='',ids=trackIds){
 return ids.map(id=>'<option value="'+id+'"'+(selected===id?' selected':'')+'>'+trackLabels[id]+'</option>').join('');
}
function uiLoading(){return say('Đang tải…','Loading…');}
function uiHeading(title){return '<h2 class="ui-heading">'+esc(title)+'</h2>';}
function assignmentFilter(){
 return '<label class="assignment-kind">Loại bài<select data-assignment-kind><option value="">Tất cả</option><option value="timed">Có giờ</option><option value="practice">Luyện tập</option></select></label>';
}
function localBackup(){
 return '<div class="local-backup"><button data-v73-export-local>Tải bản sao lưu bài làm trên máy này</button><small>Tệp JSON chỉ gồm bản nháp và kết quả của em được lưu trên trình duyệt này.</small></div>';
}
function recordCard(index,title,stamp,score){
 return '<article class="record-card"><button class="record-open" data-review-row="'+index+'" aria-expanded="false">'+
  '<span><strong>'+esc(title)+'</strong><small>'+esc(stamp)+'</small></span>'+
  '<span class="record-score">'+esc(score)+'</span><span class="record-chevron" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span></button>'+
  '<div class="record-body" hidden></div></article>';
}

// Shared by the teacher and student views. The server applies eligibility rules.
const honorLabels={score:'Điểm cao nhất',effort:'Chăm chỉ nhất',progress:'Tiến bộ nhất',accuracy:'Chính xác nhất'};
function honorPeriods(teacher=false){
 const choices=[['week','Tuần này'],['month','Tháng này'],...(teacher?[['all','Toàn bộ']]:[]),['paper','Theo bài giao']];
 return '<div class="actions honor-period">'+choices.map(([k,v],i)=>'<button data-period="'+k+'" aria-pressed="'+(!i)+'">'+v+'</button>').join('')+'</div>';
}
function honorBoard(host,boards,period){
 if(!boards){host.textContent='Chưa cập nhật dữ liệu xếp hạng.';return;}
 if(!boards.score?.rows?.length){
  host.textContent='Chưa đủ điều kiện · Tối thiểu 5 học sinh, 3 em '+(period==='paper'?'đã nộp bài có điểm.':'có ít nhất 2 bài giao đã chấm mỗi em.');
  return;
 }
 const single=period==='paper';
 host.innerHTML=(single?'':'<label>Vinh danh<select>'+Object.entries(honorLabels).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label>')+'<div class="honor-body"></div>';
 const select=host.querySelector('select'),body=host.querySelector('.honor-body');
 function drawBoard(){
  const key=select?.value||'score',board=boards[key],rows=board?.rows||[];
  if(!rows.length){body.textContent='Chưa có học sinh tăng điểm trong kỳ.';return;}
  const unit=key==='effort'?' bài':key==='progress'?' điểm %':'%';
  const fmt=n=>Number(n).toLocaleString('vi-VN')+unit;
  const hint={score:'Điểm trung bình các bài giao đã chấm.',effort:'Số bài giao đã nộp đủ và có điểm.',progress:'Mức tăng từ bài đầu đến bài gần nhất trong kỳ.',accuracy:'Trung bình tỷ lệ câu đạt trọn điểm mỗi bài.'};
  const row=(r,i)=>'<div class="place" '+(r.mine?'aria-current="true"':'')+'><b>'+(i===0?'<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 3h12v5a6 6 0 0 1-12 0ZM6 5H2q0 6 5 6m11-6h4q0 6-5 6m-5 3v6m-5 1h10"/></svg> ':'')+(i+1)+'</b><span class="initial" aria-hidden="true">'+esc(r.name.trim().split(/\s+/).pop().slice(0,1).toUpperCase())+'</span><strong>'+esc(r.name)+'</strong><span>'+fmt(r.score)+'</span></div>';
  body.innerHTML='<small>'+(single?'Điểm bài giao.':hint[key])+' Nếu bằng nhau, ưu tiên nộp sớm.</small><div class="podium">'+rows.slice(0,3).map(row).join('')+'</div>'+
   '<div class="runner-list">'+rows.slice(3,10).map((r,i)=>row(r,i+3)).join('')+'</div>'+
   (board.position?'<p>Em xếp thứ '+Number(board.position)+(board.position>1?(board.gap>0?' · Cách hạng trên '+fmt(board.gap):' · Bằng điểm hạng trên'):' · Dẫn đầu!')+'</p>':'');
 }
 if(select)select.onchange=drawBoard;
 drawBoard();
}
