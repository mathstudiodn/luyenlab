# TMath V6.2
- Căn chỉnh nhãn, textbox, dropdown, nút và danh sách học sinh. Trạng thái chọn giữ nền navy, có aria-pressed. Responsive cho điện thoại, tablet và desktop.
- Analytics hiển thị tên học sinh đang chọn và đánh dấu nút tương ứng. Ngăn kết quả tải chậm của học sinh trước ghi đè kết quả mới.
- Tỷ lệ đúng = số câu đạt trọn điểm / số câu đã trả lời; câu bỏ trống không vào mẫu số. Câu đúng một phần không tính là đạt trọn điểm; điểm bài thi vẫn giữ quy tắc cũ.
- Sổ tay câu sai: 10/20/50/Toàn bộ, nút Trước/Sau, vị trí hiển thị và số trang; giữ phạm vi SAT/THPT từng khối.
- Nút Xóa học sinh: Admin xác nhận trước khi thực hiện, xóa vĩnh viễn tài khoản, phiên đăng nhập, lịch sử, báo lỗi liên kết và bài tập được giao theo ràng buộc cascade hiện có. Không tự xóa khi nâng cấp.
## Cập nhật
Nếu đang dùng V6.1: chạy supabase/v62-delete-student.sql trong SQL Editor của Supabase. Nếu từ V5.3, chạy thêm v6-workspaces.sql trước. Sao lưu dữ liệu trước migration. Cập nhật toàn bộ mã nguồn lên GitHub; build node scripts/build.mjs, output dist.
Kiểm thử logic và build tại môi trường local; chưa chạy migration trên production hoặc kiểm tra trình duyệt thật.
