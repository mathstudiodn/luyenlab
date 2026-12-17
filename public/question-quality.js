// Only the admin bundle loads aggregate item analysis. Never request per-student histories.
function v8QualityPanel(){
  return `<section class="panel">
    <h2>Chất lượng câu hỏi</h2>
    <p>Chỉ xét lượt làm đúng phiên bản hiện tại. Tỷ lệ đúng tính trên câu đã trả lời. Cần 30 lượt mới gắn cờ. Không tự sửa câu hay đáp án.</p>
    <details><summary>Cách đọc số liệu</summary>
      <p>Độ phân biệt là chênh lệch tỷ lệ đúng giữa hai nhóm 27% cao và thấp theo điểm phần còn lại của bài. Giữ các điểm bằng nhau trong cùng nhóm. Cần ít nhất 8 lượt mỗi nhóm và không tính lượt thuộc cả hai nhóm.</p>
      <p>Kiểm tra đáp án nếu đa số nhóm cao cùng chọn một phương án khác. Mốc dễ / khó tạm thời cho Easy, Medium, Hard lần lượt là trên 98 / 90 / 80% hoặc dưới 60 / 35 / 10%.</p>
      <p>Thời gian tính theo trung vị, bỏ lượt trống, thời gian bằng 0 và lượt vượt ngưỡng nhàn rỗi. Mốc tham khảo cần ít nhất 30 lượt có thời gian. So sánh với trung vị của ít nhất 3 câu cùng lộ trình và độ khó, báo khi cao hơn gấp đôi hoặc thấp hơn một nửa.</p>
    </details>
    <div class="actions"><button data-v8-quality>Tổng hợp dữ liệu</button><button data-admin-tab="reports">Hàng chờ rà soát</button></div>
    <div id="v8-quality" role="status"></div>
  </section>`;
}
function qualityReasons(row){
  if(row.total<30)return 'Chưa đủ mẫu';
  const options={easy:'Quá dễ',hard:'Quá khó',key:'Kiểm tra đáp án · nhóm cao chọn '+('ABCD'[row.suspect_option]||'?'),
    fast:'Nhanh bất thường',slow:'Lâu bất thường',negative:'Độ phân biệt âm'};
  return row.flags.map(key=>options[key]).filter(Boolean).join(' · ')||'—';
}
function qualityValues(row){
  return [row.question_id,row.version,row.difficulty,row.shown,row.total,row.fully_correct,
    row.rate==null?'—':Math.round(100*Number(row.rate))+'%',row.free_sec??'—',row.timed_sec??'—',
    row.expected_sec??'—',row.discrimination??'—',qualityReasons(row)];
}
async function loadQuestionQuality(host,ids=null){
  const queue=ids!==null;
  const columns=['Mã câu','Bản','Độ khó','Gặp','Đã trả lời','Đúng','Tỷ lệ','Tự do (s)','Thi (s)','Mốc (s)','Độ phân biệt','Nhận xét'];
  const rows=[];
  const index=new Map(bank.map(q=>[q.id,q]));
  async function more(){
    if(!isAdmin||!host.isConnected)return;
    const control=host.querySelector('[data-quality-more]');
    if(control)control.disabled=true;
    else host.textContent='Đang tổng hợp…';
    try{
      const pageRows=await wsRpc('studio_question_quality',{p_offset:rows.length,p_flags_only:queue,p_question_ids:ids});
      if(!host.isConnected||!isAdmin)return;
      rows.push(...pageRows);
      if(!rows.length){
        host.textContent=queue?'Chưa có cảnh báo tự động.':'Chưa có lượt làm khớp phiên bản hiện tại.';
        return;
      }
      host.innerHTML='<div class="actions"><button data-quality-export>Xuất CSV ('+rows.length+')</button></div>'+
       '<div class="table-wrap" tabindex="0"><table><thead><tr>'+columns.map(c=>'<th scope="col">'+c+'</th>').join('')+
       '</tr></thead><tbody>'+rows.map(row=>{
          const title=index.get(row.question_id)?.q.slice(0,65)||row.question_id.slice(-8);
          return '<tr><th scope="row">'+btn(esc(title),'edit-question:'+esc(row.question_id))+'</th>'+
            qualityValues(row).slice(1).map(value=>'<td>'+esc(String(value))+'</td>').join('')+'</tr>';
       }).join('')+'</tbody></table></div>'+(pageRows.length===100?'<button data-quality-more>Xem thêm</button>':'');
      host.querySelector('[data-quality-export]').onclick=()=>v8Download('TMath-chat-luong.csv',[columns,...rows.map(qualityValues)]);
      const next=host.querySelector('[data-quality-more]');
      if(next)next.onclick=more;
    }catch{
      host.textContent='Chưa tải được thống kê. Kiểm tra kết nối và các bản cập nhật journal.sql, question-quality.sql.';
    }
  }
  await more();
}
