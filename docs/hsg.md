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

## Soạn trong biểu mẫu chung

1. Mở **Soạn câu hỏi**, chọn **Học sinh giỏi (HSG)** và khối lớp. Chọn chương, bài, mức HSG 1–5 và dạng câu.
2. Nhập tên đề gốc, số câu, thông tin nguồn và chuyên đề. Mục **AI gợi ý** đối chiếu bài THPT tương ứng. Thầy tự chọn mức độ HSG.
3. Lưu câu mới vào ngân hàng HSG. Nếu đang sửa một câu THPT, hãy tạo câu mới để tránh chuyển nhầm câu gốc.
4. Trong **Nhập câu hỏi từ LaTeX hoặc Word**, chọn HSG và tệp mẫu. Khi bấm **Xem trước**, bước kiểm tra mở trong ngân hàng HSG. Mã bài trong tệp được ưu tiên, thầy có thể điều chỉnh từng câu.

## Tệp danh mục

- Nút **Danh mục hiện tại cho ChatGPT** xuất một danh sách gồm bốn lộ trình. Khi có thay đổi, dùng bản mới xuất từ web.
- `TMath-danh-muc-hien-tai.json` và `hsg.json` là bản tra cứu khi phát hành. Các bài HSG có mã riêng, dù đường dẫn có thể trùng THPT.
- `danh-muc-day-du.json` có thêm các mảng tra cứu `hsg` và `vietmath`. Chức năng gộp cây JSON chỉ xử lý `grades` và `domains`. Thay đổi chương, bài HSG tại **Danh mục HSG**.
- `mau-hsg.docx`, `mau-hsg.tex` và `mau-hsg.zip` minh họa bốn loại câu. Dùng `track: "hsg"`, trường `level` từ 1 đến 5, `grade`, `id`, `path` và `type`. Các mẫu chung cũ vẫn dùng được.
