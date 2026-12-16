# TMath V8.3.1 — triển khai hiện tại

**Bản vá riêng cho điện thoại.** Đọc [NANG-CAP-V831.md](docs/upgrades/NANG-CAP-V831.md). Nếu đã dùng V8.3, không cần chạy SQL hoặc đổi biến Cloudflare. Build `npm ci --include=dev && npm run build`, output `dist`, xác minh `/version.json` là 8.3.1.

---

# TMath V8.3 — tài liệu lịch sử

**Đọc [NANG-CAP-V83.md](docs/upgrades/NANG-CAP-V83.md) trước khi cập nhật.** Giữ dự án Supabase cũ; sau sao lưu, chạy migration bổ sung `supabase/v83.sql` nếu đã chạy V7.3 và V8.1. Build `npm ci --include=dev && npm run build`, output `dist`. Kiểm tra `/version.json` trên Preview và tên miền riêng. Không chạy lại seed, không đổi cấu hình AI.

---

# TMath V8.2 — tài liệu lịch sử

**Đang dùng V8.1? Đọc [NANG-CAP-V82.md](docs/upgrades/NANG-CAP-V82.md).** Không cần SQL mới nếu migration V8.1 đã chạy thành công.

**Đang dùng V8?** Đọc [NANG-CAP-V81.md](docs/upgrades/NANG-CAP-V81.md). Chạy migration bổ sung `supabase/v81.sql` trên dự án Supabase hiện tại. Cloudflare Pages: build `npm ci --include=dev && npm run build`, output `dist`. Giữ nguyên biến AI. Các phần dưới là tài liệu lịch sử.

---

# TMath V6.0 — Nâng cấp

**Đang dùng V5.3? Đọc [NANG-CAP-V6.md](docs/upgrades/NANG-CAP-V6.md) trước.** Chạy migration bổ sung `supabase/v6-workspaces.sql` một lần trước khi bật các chức năng mới. Các phần sau là tài liệu lịch sử của các phiên bản cũ.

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

### Cập nhật TMath V5 — Gemini phân loại câu hỏi

1. Giữ nguyên Pages project, Supabase và dữ liệu hiện tại. Cập nhật mã nguồn từ ZIP V5 lên GitHub. Build command: `node scripts/build.mjs`; output directory: `dist`.
2. Trong Settings → Variables and Secrets (Production), giữ `GEMINI_API_KEY` dạng Secret. Có thể đặt thêm `GEMINI_CLASSIFY_MODEL` dạng Text để chọn model riêng cho phân loại; nếu không đặt, sử dụng `GEMINI_MODEL`, hoặc mặc định `gemini-2.5-flash`. Tên model phụ thuộc quyền và thời điểm sử dụng; nếu Gemini từ chối, kiểm tra model đang được tài khoản API hỗ trợ. OCR vẫn sử dụng cấu hình model cũ.
3. Redeploy. Đăng nhập Admin → Cài đặt AI → Đồng bộ danh mục. Nếu Supabase chưa có danh mục, xác nhận lưu danh mục mặc định; không thay thế danh mục đang có. Bật AI (mặc định bật), kiểm tra thông báo.
4. Soạn câu hỏi, để trống lộ trình/bài/mức độ rồi bấm AI gợi ý. Kiểm tra đề xuất và thử chọn trước mức độ Hard để xác minh AI không ghi đè. Sau đó thử nhập tệp TeX/Word nhỏ, lọc câu cần kiểm tra và chỉnh phân loại hàng loạt trước khi lưu.
5. Ngân hàng → AI phân loại câu cũ: chọn phạm vi, xem đề xuất, xác nhận câu cần bổ sung. Không cần chạy SQL mới. Khi cập nhật hàng loạt mức độ hoặc lưu đề xuất câu cũ, mỗi câu được cập nhật riêng theo version; nếu lỗi giữa chừng, thông báo số câu đã lưu và cần tải lại để kiểm tra.
6. Nếu lỗi 401/403: đăng nhập lại Admin, kiểm tra RPC studio_is_admin. 409: tải lại và đồng bộ danh mục. 429: kiểm tra quota Gemini. 502/503: kiểm tra model, API key và kết nối. Khi AI không dùng được, tắt AI và tiếp tục phân loại thủ công. Không đưa Gemini key vào public/config.js.


## V5.1 — Sửa thiếu tab Cài đặt AI
Cập nhật toàn bộ mã nguồn, đặc biệt index.html, learning.js, classification.js, app.js và _headers. Các tài nguyên nội bộ được gắn phiên bản tmath5.1. Sau khi triển khai production, nếu còn giao diện cũ, xóa cache Cloudflare (nếu dùng cache tùy chỉnh) và tải lại trang. Đăng nhập Admin để thấy tab Cài đặt AI. Không cần SQL mới.

## V5.2 — Khắc phục API trả HTML

Git integration: tải toàn bộ mã nguồn lên repository (functions/ và scripts/ ngang cấp public/), root directory là thư mục chứa chúng, build `node scripts/build.mjs`, output `dist`. Kiểm tra deployment Production. Không dùng kéo thả thư mục public/dist từ build thường: dashboard không biên dịch functions/.

Nếu dùng Direct Upload: từ thư mục gốc chạy `node scripts/build-direct.mjs` để tạo dist có `_worker.js` (advanced mode), rồi upload thư mục dist vào dự án Direct Upload. Hoặc dùng `node scripts/build.mjs` rồi `npx wrangler pages deploy dist --project-name <ten-du-an>` từ thư mục gốc để Wrangler triển khai functions/. Không đổi dự án nếu không cần. Đặt GEMINI_API_KEY trong Production Variables and Secrets và deploy lại. Không đưa key vào public.

Đăng nhập Admin → Cài đặt AI → Kiểm tra kết nối API. Kiểm tra này xác thực route, quyền Admin, sự hiện diện của key; chưa gọi Gemini và không phát sinh lượt phân loại. Mở /api/classify-questions trực tiếp khi không có Bearer token phải trả JSON HTTP 401, không phải trang HTML. Sau đó thử AI gợi ý với một câu thật. Nếu lỗi, kiểm tra Functions logs và model/quota. Không cần SQL mới.

V5.3: Sau khi deploy qua GitHub, vào Cài đặt AI > Kiểm tra Gemini thực tế. Xem Runtime Logs nếu lỗi; gửi mã lỗi và stage, không gửi token/API key. Kiểm tra này dùng quota Gemini. Giữ nguyên thiết lập build và Supabase.

## V7.1 (thay thế cấu hình Gemini cũ)
Xem NANG-CAP-V71.md; không chạy SQL mới nếu đã ở V7.

## V7.4
Xem NANG-CAP-V74.md để cấu hình AI và mẫu nhập phân loại từ nguồn. Không cần migration mới.

## V8
Xem [NANG-CAP-V8.md](docs/upgrades/NANG-CAP-V8.md). Chạy supabase/v8.sql nếu đã ở V7.4.1.
