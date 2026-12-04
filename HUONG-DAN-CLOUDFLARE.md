# TMath — triển khai mới trên Cloudflare Pages

## 1. Chuẩn bị
- Giữ nguyên dự án Supabase hiện tại nếu muốn giữ câu hỏi, tài khoản, PIN, kết quả và hình ảnh. Không tạo database mới chỉ để đổi tên web. Sao lưu trước khi thay đổi.
- Tạo repository GitHub mới `tmath` (nên để private) hoặc nhánh thử nghiệm của repo cũ. Giải nén ZIP và đưa toàn bộ nội dung vào gốc repo, gồm `public/`, `scripts/`, `functions/`, `supabase/`, `.gitignore`. Không upload riêng public hoặc cả thư mục cha.
- Không đưa mật khẩu Admin, service_role key, Gemini API key hoặc file .env vào GitHub.

## 2. Tạo Pages
1. Mở https://dash.cloudflare.com/ → Workers & Pages → Create application → Continue to Pages / Get started → Import an existing Git repository.
2. Kết nối GitHub, cấp quyền repo `tmath`, chọn repo.
3. Project name: `tmath` (hoặc tên còn trống); production branch: `main` (hoặc nhánh thử nghiệm).
4. Framework preset: None; Build command: `node scripts/build.mjs`; Build output directory: `dist`; Root directory: để trống (gốc repo).
5. Save and Deploy. Không chọn Workers thay cho Pages vì gói sử dụng Pages Functions trong `functions/api/`.

## 3. Variables and Secrets
Trong Pages project → Settings → Variables and Secrets, cấu hình Production và Preview nếu cần:

| Tên | Giá trị | Loại |
|---|---|---|
| SUPABASE_URL | Project URL từ Supabase | Text |
| SUPABASE_PUBLISHABLE_KEY | Key bắt đầu sb_publishable_ | Text |
| GEMINI_API_KEY | API key riêng dùng OCR ảnh sang TeX | Secret |
| GEMINI_MODEL | Model Gemini tương thích tài khoản (tùy chọn) | Text |

Nếu không khai báo hai biến Supabase, build sử dụng public/config.js hiện có. Không sử dụng service_role hoặc secret key trong cấu hình trình duyệt. Nếu không có GEMINI_API_KEY, tính năng OCR không hoạt động; các tính năng còn lại không phụ thuộc vào biến này. Deploy lại sau khi chỉnh biến. Kiểm tra log build.

## 4. Supabase
### Giữ dự án cũ (khuyến nghị)
Không chạy lại SQL chỉ để đổi tên. Các tên bảng studio_*, RPC, bucket, khóa localStorage và email Admin được giữ nguyên. Cấu hình Authentication → URL Configuration: Site URL và Redirect URLs (nếu dùng xác nhận/khôi phục mật khẩu) theo tên miền Pages mới. Người dùng đăng nhập lại trên tên miền mới; phiên và bài đang làm lưu tại trình duyệt không tự chuyển tên miền.

### Nếu thực sự muốn tạo database mới, rỗng
Tạo project Supabase mới. Authentication → Users → Add user: tạo và xác nhận email Admin đúng với email trong public/app.js và supabase/schema.sql (mặc định giữ email cũ). Chạy từng file trong SQL Editor theo thứ tự: schema.sql → catalog.sql → students.sql → learning.sql → portal.sql → question-source.sql → question-media.sql → bank-notes.sql. Chỉ chạy seed-100-questions.sql nếu muốn dữ liệu mẫu. Không dùng quy trình này để di chuyển dữ liệu thật; cần sao lưu và phục hồi riêng. Cập nhật biến SUPABASE_URL và SUPABASE_PUBLISHABLE_KEY của Pages.

## 5. Kiểm tra trước khi công bố
- Trang chủ, THPT, SAT, tải lại trực tiếp /admin và /hoc-sinh.
- Đăng nhập học sinh bằng họ tên/PIN, tên hiển thị, đăng xuất; thi thử và lưu kết quả.
- Admin bằng email/mật khẩu cũ, kiểm tra ngân hàng và quyền. Thử B/I/U độc lập, căn trái/giữa/phải/đều, xem trước và lưu một câu thử.
- Kiểm tra Desmos, reference sheet, nhập DOCX/TeX, TikZ và OCR (cần Internet và API key thích hợp).
- Thử trên điện thoại và máy tính; chỉ thay URL cho học sinh sau khi kiểm tra đầy đủ.

## 6. Tên miền và cập nhật
Pages → Custom domains → Set up a custom domain nếu có tên miền riêng. Địa chỉ pages.dev thực tế được Cloudflare cấp; không mặc định tmath.pages.dev nếu tên đã có người dùng. Mỗi lần push lên nhánh production, Pages tự build. Có thể rollback từ Deployments nếu lỗi.

Tài liệu chính thức: https://developers.cloudflare.com/pages/get-started/git-integration/ và https://developers.cloudflare.com/pages/configuration/build-configuration/.


### TMath V3
- Đồng nhất logo nền navy, đủ khoảng đệm sau chữ h trên mọi trang; aria-current chỉ dùng cho trang chủ, không điều khiển nhận diện.
- Font Unicode tiếng Việt, chuẩn hóa NFC khi nhập TeX và hiển thị nội dung, MathJax kế thừa font cho văn bản trong công thức. Không thay đổi dữ liệu Supabase.

### Cập nhật TMath V4

Thay mã nguồn trên GitHub bằng bản V4, giữ nguyên thiết lập Cloudflare Pages và Supabase. Không cần chạy SQL mới. Sau khi deploy, tải lại trang bằng Ctrl+F5. Kiểm tra công cụ bảng trong trang soạn câu hỏi: tạo/gộp/tách ô thủ công, dán LaTeX, Markdown, xem trước, lưu và mở lại câu hỏi.
