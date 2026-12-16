# TMath V8.3 — sửa lỗi sau rà soát website

## Thay đổi chính

- Kế thừa toàn bộ V8.2 (tách bundle Admin/học sinh, thư viện cố định phiên bản, thanh điều hướng cố định). Ở phòng thi ngang, bộ chuyển câu nằm giữa; bản đồ câu hỏi là lưới ngang, có trạng thái và đánh dấu. Chỉ hiện Câu tiếp tại câu đầu, Câu trước/Câu tiếp ở giữa, Câu trước/Nộp bài ở câu cuối; Tạm dừng/Exit nằm cạnh nút ẩn giờ.
- Desmos v1.12 được tải khi mở Calculator, trong iframe sandbox riêng không có quyền truy cập phiên đăng nhập hay dữ liệu của trang TMath. Trang chính không có `unsafe-eval`; chỉ khung calculator cho phép vì API của Desmos cần quyền này. Giữ API key đã có trong mã nguồn. Nếu API không tải được, có nút thử lại và link máy tính chính thức; không ảnh hưởng câu trả lời. Bản này chưa được xác nhận tương thích Desmos thật trên Cloudflare.
- Ô đáp số Toán đi từ trái sang phải; xóa một ô thì các ký tự phía sau dồn trái; từ chối dấu trừ sai vị trí và dấu phẩy lặp. Dấu trừ/dấu phẩy chiếm một ô. Bản cục bộ cũ có khoảng trống/dấu chấm sẽ chuẩn hóa khi tiếp tục làm câu đó (không sửa kết quả đã nộp).
- Đồng nhất quy tắc chấm đáp số hợp lệ giữa trình duyệt và SQL cho bài mới, gồm số thập phân/phân số SAT và hai thang điểm Đúng/Sai. Phân biệt chưa làm, làm dở, hoàn thành. Tỉ lệ đúng = số câu đạt trọn điểm / số câu thực sự đã trả lời; chỉ báo số câu được giao riêng. Tự luận vẫn chờ giáo viên.
- Đổi trạng thái Đúng/Sai thành a), b), c), d) tại các giao diện câu hỏi chính. Chuẩn hóa hiển thị công thức, bảng và hình ảnh; bấm/Enter để phóng to, hộp xem ảnh/bảng căn giữa, giới hạn theo màn hình và cho cuộn.
- Chọn chương/bài theo thứ tự danh mục. Trong Analytics → Độ phủ, mục rà soát phân loại phát hiện câu sai liên kết lộ trình/lớp/chương/bài và cảnh báo nội dung tích phân thuộc chương đạo hàm. Câu sai cấu trúc không tham gia lượt luyện/sinh đề mới; cảnh báo nội dung chỉ để giáo viên xác minh. Không tự chuyển chương hoặc xóa dữ liệu. Kiểm tra các câu cũ có tên chương khác với danh mục hiện tại nếu số câu khả dụng giảm.
- Thử lại đăng ký snapshot bài làm khi Internet trở lại; giữ cơ chế bản nháp, checkpoint, chống nộp trùng của V8.1. Với bài giao có giờ, nếu nộp quá hạn trong lúc mất mạng, máy chủ chỉ chấm checkpoint hợp lệ cuối, không chấm câu chỉnh sau hạn.
- Nhãn V8.3 và mã build tại chân trang ngoài phòng thi; `/version.json` xác định phiên bản cụ thể, hash bundle và CSS. Cache no-cache cho HTML/config/version; cache immutable cho tài nguyên có hash.
- Giữ nguyên luồng AI, các model đã dùng, cấu hình Supabase, nguồn đề và dữ liệu hiện có.

## Triển khai an toàn

1. Sao lưu Supabase (cả dữ liệu/bucket nếu cần), giữ bản Git/Cloudflare V8.2 để rollback. Không chạy lại schema hay seed. Không tạo dự án Supabase mới.
2. Kiểm tra migration V7.3 (`supabase/v73.sql`) và V8.1 (`supabase/v81.sql`) đã được áp dụng trên dự án hiện tại. Mở SQL Editor, chạy **chỉ** `supabase/v83.sql`. File dùng transaction và thay thế hai hàm chấm/nộp bài; không thêm/xóa bảng, không cập nhật dữ liệu lịch sử. Có thể chạy lại. Nếu có lỗi, dừng và kiểm tra migration thiếu.
3. Giải nén ZIP, đưa toàn bộ mã nguồn vào gốc nhánh thử nghiệm Git. Giữ nguyên Secrets, biến môi trường và Project URL Supabase. Build command `npm ci --include=dev && npm run build`, output directory `dist`, Framework None. Nếu trước đây dùng Direct Upload + Advanced Mode, chạy `npm run build:direct` rồi tải **nội dung dist** (đã có _worker.js và _headers); không tải ZIP nguồn như tệp tĩnh.
4. Kiểm tra Preview: mở `/version.json`, phải thấy version 8.3.0. Dùng SAT mẫu, mở máy tính và nhập y=x, thử reference sheet, đổi câu, đóng/mở calculator. Trong DevTools, kiểm tra response CSP của trang và /calculator/; không có unsafe-eval ở trang chính, có ở frame. Nếu có rule CSP/X-Frame-Options toàn site riêng trong Cloudflare Transform Rules, kiểm tra không ghi đè các header do build sinh ra; không nới CSP trang chính.
5. Kiểm tra trên điện thoại dọc/ngang, tablet, laptop, desktop. Mở câu dài có bảng/hình; kiểm tra thanh dưới, popup bản đồ, ô đáp số, lưu nháp offline, nộp bài thử, kết quả và danh sách học sinh. Kiểm tra cả bài giao có giới hạn thời gian.
6. Khi đạt, triển khai production. Đối chiếu **cả** tmath.pages.dev/version.json và tmath.id.vn/version.json phải có cùng mã build. Nếu khác, kiểm tra deployment, rule cache/custom domain; chỉ purge khi cần. Tạm thời không tắt bảo mật hay thay API key đang hoạt động.

## Kiểm thử

- `npm test`: build + unit/integration + SQL PGlite; dùng mock cho API AI.
- `npx playwright install chromium` rồi `npm run test:browser`: chạy ma trận kích thước 360×640, 390×844, 844×390, 768×1024, 1366×768, 1920×1080, 2560×1440, offline, SAT, Admin và Desmos giả lập kiểm tra CSP.
- Trong môi trường đóng gói hiện tại, Chromium không có binary chạy được; bộ Playwright đã cập nhật nhưng **chưa chạy thành công**. SQL thử trên PGlite, không phải dữ liệu thật của Supabase. Cần kiểm tra Preview bằng Desmos thật trước khi phát hành cho học sinh.
- Không thực hiện deploy, sửa cấu hình Cloudflare hay chạy SQL trên Supabase thực tế.
