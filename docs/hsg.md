# Học sinh giỏi

## Triển khai

1. Chạy toàn bộ `supabase/hsg-catalog.sql` sau khi đã có danh mục THPT. Lệnh chỉ tạo bản sao khi danh mục HSG còn trống. Các mã bài riêng liên kết với mã gốc qua `source_id`.
2. Chạy toàn bộ `supabase/hsg-bank.sql`. Chỉ tài khoản giáo viên được đọc hoặc sửa ngân hàng. Kiểm thử quyền trong `tests/hsg.mjs`.
3. Triển khai mã giao diện sau khi hai migration hoàn tất. Không có câu hỏi hay tài khoản mẫu được thêm tự động.

## Dành cho giáo viên

Chọn **Quản lý câu hỏi → Ngân hàng HSG** trong trang câu đã lưu hoặc mở **Học sinh giỏi** từ trang chủ sau khi đăng nhập giáo viên.

- Mở từng lớp để thêm hoặc đổi tên chương và bài. Danh mục HSG không cập nhật ngược về THPT.
- Mở **Thêm câu hỏi hoặc nhập hàng loạt**, chọn Word, TeX, ZIP kèm ảnh hoặc dán một hay nhiều khối TeX theo mẫu. Mỗi lượt tối đa 300 câu.
- Nhập tên đề, tỉnh thành, trường, năm học, số câu bắt đầu, điểm gốc, thời gian tham khảo, phương pháp và hướng dẫn chấm. Có thể gắn nhiều chuyên đề cho mỗi câu.
- Kiểm tra bài, mức HSG 1–5 và điểm từng câu. Giá trị riêng được ưu tiên. Số thứ tự giữ theo vị trí trong tệp, kể cả khi bỏ chọn câu ở giữa.
- Bài có mã THPT tương ứng được ghép theo danh mục gốc. Nút AI dùng dịch vụ phân loại hiện có để gợi ý bài tương ứng. Những bài HSG tạo mới phải chọn thủ công. Không đưa dữ liệu học sinh vào nguồn câu hỏi.
- Câu nghi trùng hoặc có cảnh báo được bỏ chọn ban đầu. Câu lỗi cần sửa trong tệp. Lưu nháp để rà soát và dùng **Sửa** để điều chỉnh đáp án, chuyên đề, hướng dẫn chấm hoặc chuyển sang lưu trữ.
- Lọc theo dạng, chuyên đề hoặc tìm theo nội dung, nguồn, chương bài và mức độ, ví dụ `HSG 3`.

## Dành cho học sinh

Mở `/hsg` để xem danh mục lớp, chương và bài. Hai phần đầu của lộ trình chưa mở làm bài HSG, sinh đề hoặc chấm theo từng ý. Trạng thái “Đã duyệt” chỉ dùng trong ngân hàng giáo viên.
