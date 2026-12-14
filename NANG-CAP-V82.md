# TMath V8.2 — Điều hướng phòng thi và khóa đáp số

Nâng cấp trực tiếp từ V8.1. Không thay đổi SQL, RLS, dữ liệu Supabase, ngân hàng câu hỏi, tài khoản, kết quả cũ hay cấu hình AI. Nếu chưa triển khai migration V8.1 thì vẫn thực hiện theo NANG-CAP-V81.md.

## Thay đổi
- Desmos: giữ nguyên URL JS v1.12 và API key đã cấu hình trong public/sat-tools.js. Loader chỉ tải khi học sinh mở Calculator tại phòng thi SAT và khởi tạo Desmos.GraphingCalculator trên .desmos-host. Không nhúng script inline trùng lặp. CSP V8.1 vẫn cho phép nguồn Desmos. Không cần thêm biến môi trường cho thay đổi này.
- Thanh dưới: dùng ba cột đối xứng trong chế độ ngang để nút số câu nằm chính giữa vùng làm bài, không phụ thuộc số nút bên phải. Giữ bố cục dọc cũ. Khi mở máy tính, tâm thanh dưới tương ứng với vùng câu hỏi.
- Bản đồ câu: trạng thái và tiêu đề nằm trên, danh sách số câu là lưới ngang tự xuống dòng, có nút đóng, nhấn ngoài hoặc Escape để đóng. Đóng sau khi chọn câu.
- Thi thử: câu đầu chỉ có Câu tiếp; câu giữa có Câu trước + Câu tiếp; câu cuối có Câu trước + Nộp bài. Với bài chỉ có một câu, chỉ có Nộp bài. SAT áp dụng theo từng module; Submit Module ở câu cuối module. Tạm dừng/Exit chuyển lên ngay sau Ẩn/Hiện giờ. Tạm dừng vẫn lưu bài và về trang chủ như V8.1, đồng hồ đếm theo thời hạn, không kéo dài thời gian.
- Luyện nhanh vẫn giữ Kiểm tra và Tiếp/Xem kết quả; Tạm dừng đưa lên thanh trên.
- Ô trả lời ngắn Toán/VietMath: ban đầu chỉ ô đầu cho phép nhập, tự mở ô kế tiếp; các ô sau bị khóa. Khi xóa ký tự đã điền, ký tự sau được dồn trái; hỗ trợ Backspace, phím mũi tên, chọn sửa ký tự và dán đáp số hợp lệ tối đa bốn ký tự. Các bản nháp cũ có khoảng trống được dồn các ký tự hợp lệ sang trái khi mở câu để không tồn tại ô trống giữa đáp số. Không thay đổi định dạng nhập SAT một ô.

## Triển khai Cloudflare Pages
1. Sao lưu phiên bản đang chạy; giải nén ZIP và đưa toàn bộ nội dung vào gốc repository.
2. Build command: npm ci --include=dev && npm run build
3. Build output directory: dist. Framework preset: None; Root directory: root repository. Node 22 hoặc 24.
4. Giữ nguyên tất cả biến Supabase và Gemini. Nếu đang ở V8.1 và migration v81.sql đã chạy, không chạy SQL bổ sung.
5. Kiểm tra trên Cloudflare Preview trước khi chuyển Production.

## Kiểm thử
13 nhóm Node/PostgreSQL mô phỏng và 7 viewport Chromium: 360×640, 390×844, 844×390, 768×1024, 1366×768, 1920×1080, 2560×1440. Kiểm tra thanh cố định, tâm ngang, bố cục dọc, thứ tự nút, lưới câu hỏi, khóa ô, sửa/dán đáp số, lưu offline, SAT chuyển module, lazy Admin và Desmos với tài nguyên JS giả lập. 
Chưa xác minh dịch vụ Desmos thực tế hoặc Supabase production; mở Calculator trên Preview để xác nhận API key, mạng và CSP hoạt động với dịch vụ thật.
