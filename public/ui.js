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
  '<span class="record-score">'+esc(score)+'</span><span aria-hidden="true">⌄</span></button>'+
  '<div class="record-body" hidden></div></article>';
}
