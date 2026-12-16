# TMath V6.0 — Workspace & Smart Learning

## Nâng cấp trên dự án đang hoạt động (V5.3 → V6)
1. Sao lưu database Supabase hiện tại và tải mã nguồn GitHub hiện đang chạy. Không tạo lại database, không chạy seed hoặc schema.sql trên dữ liệu đang dùng.
2. Trên Supabase SQL Editor, chạy đúng **supabase/v6-workspaces.sql**. Script chỉ thêm bảng và RPC mới, không xóa câu hỏi, tài khoản, kết quả cũ. Nếu báo thiếu bảng, kiểm tra các migration V5.3 đã thực hiện; không tự chạy lại schema nền.
3. Giải nén ZIP và đưa toàn bộ nội dung vào thư mục gốc của nhánh GitHub thử nghiệm (ví dụ v6-preview). Giữ nguyên cấu hình dự án Supabase và bí mật hiện có. Không đưa .env, API key hay service_role vào Git.
4. Cloudflare Pages (dự án tmath): Git integration, Framework preset None, build command `node scripts/build.mjs`, build output directory `dist`, root directory trống nếu các thư mục public/functions/scripts nằm ở gốc repo. Giữ build command cũ nếu đã đúng. Không kéo thả riêng public/ hoặc dist/ từ build thường vì sẽ mất Functions.
5. Variables and Secrets: giữ GEMINI_API_KEY ở chế độ Secret. GEMINI_CLASSIFY_MODEL (hoặc GEMINI_MODEL) phải là **model ID hỗ trợ generateContent**, không phải tên hiển thị, không dùng model Live. Ví dụ cú pháp gemini-2.5-flash (phải xác nhận còn được API của tài khoản cung cấp). Nếu không chắc, dùng danh sách model trong Google AI Studio và thử Kiểm tra Gemini thực tế. Supabase URL và publishable key giữ nguyên, hoặc dùng SUPABASE_URL/SUPABASE_PUBLISHABLE_KEY ở môi trường build.
6. Deploy preview. Xác nhận log có "Found Functions directory" và "Compiled Worker successfully". Đăng nhập Admin → Administration → Cài đặt AI → Kiểm tra kết nối API (hiện V6.0) → Kiểm tra Gemini thực tế. Nếu model sai sẽ thấy JSON HTTP 400 thay vì báo thành lỗi HTML chung.
7. Kiểm tra Question Studio, Exam Studio, Teacher Workspace, Analytics và Administration. Đăng nhập học sinh bằng PIN hiện có để thử nhận bài tập, luyện thích ứng, nộp bài, xem năng lực. Sau khi kiểm tra đạt mới hợp nhất nhánh và deploy production.
8. Nếu cần rollback: redeploy phiên bản V5.3 từ GitHub/Cloudflare. Các bảng mới độc lập, để nguyên; không DROP bảng nếu đã có dữ liệu mới.

## Các tính năng mới
- Question Studio: dashboard dữ liệu thật, ngân hàng, soạn và nhập tài liệu giữ nguyên, dò tương đồng theo nội dung chuẩn hóa và Jaccard (ngưỡng 65%, tối đa 30 kết quả), kiểm tra một câu bằng Gemini. Đề xuất AI không tự thay đổi đáp án hay xóa câu. Dò tương đồng không phải phép kiểm tra ngữ nghĩa chính xác và chưa sử dụng embedding.
- Exam Studio: chọn lộ trình, lớp, bài/skill, loại câu; sinh đề ngẫu nhiên hoặc ma trận độ khó một/nhiều bài. Hệ thống báo thiếu nếu không đủ câu phân biệt. Lưu đề độc lập, mở lại đề, giao bài luyện tập cho học sinh. Đề đã lưu và bài đã giao dùng snapshot nội dung để không đổi theo ngân hàng. Chỉ chọn câu published.
- Teacher Workspace: cấp PIN, danh sách học sinh, xem kết quả cũ. Trong phiên bản này dùng quyền Admin hiện có; chưa có role giáo viên độc lập hay phân lớp.
- Student Workspace: ba nút luyện tập thích ứng, bài được giao, năng lực của tôi. Dựa trên kết quả đã lưu, score=(số câu đạt trọn điểm+2)/(số câu đã làm+4). Chọn ưu tiên kỹ năng yếu và độ khó theo ngưỡng 45/75%; tối đa 10 câu. Đây là điểm ước lượng thử nghiệm, không phải điểm SAT đã hiệu chuẩn.
- Analytics Studio: hồ sơ năng lực theo học sinh, tỷ lệ đúng, số câu, điểm ước lượng, độ phủ ngân hàng và báo lỗi đã có.
- Administration: giữ cài đặt AI và API kiểm tra kết nối; AI kiểm tra câu gọi endpoint riêng /api/review-question (Admin).
- Responsive: sidebar cố định theo nội dung ở >=1024px; tablet dùng điều hướng ngang xuống dòng; điện thoại dùng thanh cuộn ngang và form một cột; bảng dài cuộn nội bộ; giữ luồng thi, bộ công cụ SAT, logo T và định dạng tiếng Việt.

## Giới hạn và kiểm tra trước production
- Bài giao hiện là bài luyện có phản hồi từng câu (quick practice), không phải đề thi bảo mật thời gian/giám sát. V5.3 cho phép đọc câu hỏi và đáp án phía client; không sử dụng như hệ thống đánh giá có tính bảo mật cao. Chấm/lưu kết quả theo thiết kế V5.3, không chống gian lận ở server.
- Chưa có thời hạn giao bài, lớp/nhóm, ngân hàng đề phát hành nhiều mã, giới hạn lượt, embedding, phân tích IRT, hay phân quyền giáo viên độc lập. AI được gọi khi quản trị viên chọn câu để kiểm tra; kết quả nhận xét không lưu dài hạn.
- AI gửi phần nội dung câu hỏi, đáp án, lựa chọn, lời giải và hình nội tuyến nếu có, không gửi dữ liệu học sinh. Không tự lấy ảnh trong storage để gửi Gemini.
- Kiểm thử thực hiện: node tests/tables.cjs, classification-client.cjs, classification.mjs, workspaces.cjs, review.mjs; node --check JS; node scripts/build.mjs; node scripts/build-direct.mjs. API được kiểm thử với fetch giả lập; chưa chạy SQL trên Supabase thật, chưa xác nhận Gemini sống hoặc hiển thị trên thiết bị thật.
- Kiểm tra thủ công ở kích thước 320/375/390px, tablet 768/820px, laptop 1280/1366px, desktop 1920px; Safari iOS, Chrome Android và Edge/Chrome desktop. Thử cả xoay ngang, zoom 200%, bàn phím, công thức dài, bảng gộp ô, máy tính SAT, chuyển Workspace, lưu đề và giao bài.
- Nếu cần build direct, dùng `node scripts/build-direct.mjs` (tích hợp 3 API vào _worker.js). Khuyến nghị giữ Git integration đang hoạt động.

## Phiên bản
TMath V6.0, dựa trên V5.3. Không thay đổi cấu hình Supabase công khai trong config.js. Không deploy vào tmath.id.vn từ gói này.
