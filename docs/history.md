# TMath V8.3.1 — triển khai hiện tại

**Bản vá riêng cho điện thoại.** Đọc [NANG-CAP-V831.md](upgrades/NANG-CAP-V831.md). Nếu đã dùng V8.3, không cần chạy SQL hoặc đổi biến Cloudflare. Build `npm ci --include=dev && npm run build`, output `dist`, xác minh `/version.json` là 8.3.1.

---

# TMath V8.3 — tài liệu lịch sử

**Đọc [NANG-CAP-V83.md](upgrades/NANG-CAP-V83.md) trước khi cập nhật.** Giữ dự án Supabase cũ; sau sao lưu, chạy migration bổ sung `supabase/v83.sql` nếu đã chạy V7.3 và V8.1. Build `npm ci --include=dev && npm run build`, output `dist`. Kiểm tra `/version.json` trên Preview và tên miền riêng. Không chạy lại seed, không đổi cấu hình AI.

---

# TMath V8.2 — tài liệu lịch sử

**Đang dùng V8.1? Đọc [NANG-CAP-V82.md](upgrades/NANG-CAP-V82.md).** Không cần SQL mới nếu migration V8.1 đã chạy thành công.

**Đang dùng V8?** Đọc [NANG-CAP-V81.md](upgrades/NANG-CAP-V81.md). Chạy migration bổ sung `supabase/v81.sql` trên dự án Supabase hiện tại. Cloudflare Pages: build `npm ci --include=dev && npm run build`, output `dist`. Giữ nguyên biến AI. Các phần dưới là tài liệu lịch sử.

---

# TMath V6.0 — Nâng cấp

**Đang dùng V5.3? Đọc [NANG-CAP-V6.md](upgrades/NANG-CAP-V6.md) trước.** Chạy migration bổ sung `supabase/v6-workspaces.sql` một lần trước khi bật các chức năng mới. Các phần sau là tài liệu lịch sử của các phiên bản cũ.

# TMath

Hướng dẫn triển khai mới: [HUONG-DAN-CLOUDFLARE.md](../HUONG-DAN-CLOUDFLARE.md).

# TMath trên Cloudflare Pages

Dùng lại repo GitHub và dự án Supabase đang lưu câu hỏi, tài khoản, hình ảnh và kết quả. Gói này dựa trên bản Ghi chú. Nếu đã sửa mã trực tiếp trên GitHub, đối chiếu thay đổi trước khi gộp.

1. Tạo nhánh cloudflare-pages từ main và đưa nội dung gói vào thư mục gốc của nhánh. Giữ nguyên main trong lúc thử.
2. Tạo dự án Pages, chọn Git integration và repo mathstudio. Chọn cloudflare-pages làm production branch. Framework None, build command node scripts/build.mjs, output dist, thư mục gốc để trống.
3. Trong Settings → Variables and Secrets của Pages, đặt GEMINI_API_KEY (Secret) cho Production. Nếu Netlify có cấu hình GEMINI_MODEL riêng, dùng cùng tên model tại Pages. Deploy lại sau khi thêm biến. Build tự lấy Project URL và publishable key của Supabase từ public/config.js nếu không có biến thay thế.
4. Dùng tên miền pages.dev được cấp để thử luyện nhanh, đăng nhập học sinh, lưu và mở lại kết quả, đăng nhập Admin, mở ngân hàng và dán một ảnh để chuyển sang TeX. Nếu dùng link xác nhận hoặc khôi phục mật khẩu của Supabase, cập nhật URL chuyển hướng cho tên miền mới.
5. Chỉ khi tất cả hoạt động mới gửi URL mới cho học sinh và ngắt tự động deploy trên Netlify. Phiên đăng nhập và dữ liệu chỉ lưu trong trình duyệt thuộc từng tên miền. Học sinh đăng nhập lại trên tên miền mới.
6. Các tệp SQL đi kèm dùng để đối chiếu. Trên cơ sở dữ liệu hiện có, chỉ chạy migration của tính năng chưa cài (ví dụ bank-notes.sql nếu nâng cấp lên Ghi chú lần đầu). Không chạy lại seed khi chuyển hosting.

## Chèn hình TikZ ngay trong trình duyệt

Trong Admin → Soạn câu hỏi, đặt con trỏ ở đề bài, phương án hoặc lời giải. Chọn biểu tượng Chèn TikZ, dán mã tikzpicture rồi bấm Xem trước hình. Chọn định dạng chèn PNG hoặc SVG rồi bấm Chèn hình. Bấm Lưu câu hỏi để tải ảnh lên kho hình của dự án. Nút Tải PNG và Tải SVG dùng để lưu ảnh về máy.

Build bằng node scripts/build.mjs, thư mục xuất dist. Để lưu hình SVG, chạy supabase/question-media.sql một lần trong SQL Editor của dự án Supabase. Nếu nâng cấp từ bản Euclide, bỏ functions/api/tikz.js và thư mục compiler khỏi repo. Tính năng TikZ chạy bằng các tệp tĩnh do Pages phục vụ.

## Công cụ SAT và trình bày câu hỏi

Calculator và Reference sheet nằm phía trên bài SAT, dùng cho cả luyện nhanh lẫn thi thử. Máy tính tải từ Desmos khi mở lần đầu, yêu cầu kết nối Internet. Ở màn hình nhỏ, máy tính nằm bên dưới vùng làm bài.

Trong Soạn câu hỏi, bôi chọn chữ, toàn bộ mã bảng hoặc ký hiệu hình rồi chọn kiểu chữ hay căn lề. Khi chưa bôi chọn, thao tác áp dụng cho cả đề. Dùng Xem trước để kiểm tra trước khi lưu. Thời gian sửa trong ngân hàng lấy từ lịch sử phiên bản đã có trong supabase/learning.sql. Dấu gạch ngang là chưa có mốc sửa được ghi nhận.

## V2
- Đồng bộ chiều cao điều hướng câu hỏi, chú giải và phân trang (40px).
- Thanh định dạng 36px, thêm Xóa căn lề độc lập với Xóa định dạng chữ.
- Logo và favicon chữ T, không đổi khi hover.
- Giữ cấu hình triển khai và cơ sở dữ liệu hiện tại.


### TMath V3
- Đồng nhất logo nền navy, đủ khoảng đệm sau chữ h trên mọi trang; aria-current chỉ dùng cho trang chủ, không điều khiển nhận diện.
- Font Unicode tiếng Việt, chuẩn hóa NFC khi nhập TeX và hiển thị nội dung, MathJax kế thừa font cho văn bản trong công thức. Không thay đổi dữ liệu Supabase.

### TMath V4 — bảng gộp hàng và cột

Trong Soạn câu hỏi, bấm biểu tượng bảng cạnh trường nội dung. Có ba chế độ: Nhập thủ công, LaTeX và Markdown. Chọn ô đầu, Shift + bấm ô cuối (hoặc nhập tọa độ vùng), sau đó Gộp ô. Tách ô sẽ giữ nội dung tại ô trên cùng bên trái. Khi gộp nhiều ô có dữ liệu, ứng dụng hỏi xác nhận trước khi bỏ dữ liệu ngoài ô đầu. Bấm Xem trước, rồi Chèn / cập nhật bảng. Để sửa bảng cũ, đặt con trỏ bên trong mã bảng hoặc chọn toàn bộ mã bảng trước khi mở công cụ.

LaTeX hỗ trợ `tabular`, `array` độc lập, `\\multirow`, `\\multicolumn` (kể cả lồng nhau), `\\hline`, `\\cline`, `\\hfil`, `\\hfill`, các cột l/c/r và các lệnh chữ phổ biến như `\\textbf`. Không phải trình biên dịch LaTeX đầy đủ; đường viền được chuẩn hóa thành lưới HTML. Bảng được lưu vào trường nội dung hiện có dưới dạng LaTeX, không cần SQL mới.

Markdown chuẩn không hỗ trợ gộp ô. TMath bổ sung cú pháp `{rowspan=2}` và `{colspan=4}` trước nội dung ô (có thể kết hợp `{rowspan=2 colspan=2}`). Hàng phân cách phải chứa đầy đủ số cột vật lý; bỏ các ô đã gộp ngang và để ô trống đại diện cho mỗi cột bị chiếm bởi ô gộp dọc. Ví dụ:

```markdown
| {rowspan=2} **State** | {colspan=4} **Power capacity** |
| :---: | :---: | :---: | :---: | :---: |
| | **Low** | **Medium** | **High** | **Total** |
| Texas | 4 | 2 | 3 | 9 |
```

Kiểm thử parser và render HTML: `node tests/tables.cjs`. Build: `node scripts/build.mjs`. Các bảng LaTeX có căn lề riêng không biểu diễn được bằng cú pháp Markdown hiện tại cần giữ ở chế độ LaTeX hoặc thủ công. Bảng tối đa 100 hàng, 40 cột.

### TMath V5 — AI Smart Classification

- Soạn câu hỏi: các trường lộ trình, lớp, bài/skill và mức độ bắt đầu trống. AI gợi ý sau 2,5 giây ngừng nhập hoặc khi bấm **AI gợi ý**. Dạng câu ưu tiên cấu trúc đã nhận diện và lựa chọn thủ công. Không ghi đè trường đã chọn; dữ liệu đang sửa của câu cũ không được tự động phân loại.
- Nhập TeX/Word: phân loại chung có thể để trống. AI phân tích từng câu theo nhóm tối đa 8, sử dụng loại câu do bộ nhập nhận diện. Có thể sửa bài/skill (đồng thời cập nhật lộ trình, chương, lớp), mức độ từng câu hoặc áp dụng cho các câu đã chọn. Bộ lọc chỉ ẩn/hiện câu cần kiểm tra, không tự bỏ dấu chọn. Kiểm tra các câu đã chọn trước khi nhập. Không lưu câu chưa có bài/skill hoặc mức độ vì schema hiện tại yêu cầu phân loại hợp lệ.
- Ngân hàng: **AI phân loại câu cũ** chỉ đề xuất bài/skill cho câu chưa có ID hoặc ID không còn trong danh mục, giữ nguyên lộ trình, lớp, chương, dạng và mức độ đã lưu; chọn câu trước để giới hạn phạm vi, nếu không chọn thì xét tất cả câu thiếu bài/skill. Xác nhận riêng từng đề xuất trước khi lưu. Không thể tự thay chương cũ không khớp danh mục; sửa thủ công trường hợp này. Cập nhật phiên bản bảo vệ khỏi ghi đè khi có chỉnh sửa đồng thời.
- Cài đặt AI: công tắc bật/tắt và cache lưu cục bộ trên trình duyệt, không đồng bộ sang thiết bị khác. Cache tối đa 300 kết quả, 7 ngày, khóa SHA-256 theo nội dung, phân loại đã chọn, dự án và revision danh mục. Có nút xóa cache và đồng bộ danh mục. Điểm chắc chắn là tự đánh giá của AI, không phải xác suất đã hiệu chuẩn; dưới 80% hoặc thiếu phân loại thì đánh dấu cần kiểm tra. Lý do và đánh dấu AI của lượt nhập/phiên rà soát không lưu vào cơ sở dữ liệu.
- API `/api/classify-questions`: xác minh quyền Admin với RPC Supabase trước khi gọi Gemini; lấy danh mục thực tế và đối chiếu ID, ràng buộc phân cấp, loại câu, mức độ. Không sử dụng service_role hoặc đưa API key ra trình duyệt. Nội dung đề, phương án, mệnh đề, lời giải và danh mục được gửi tới Gemini; không gửi thông tin học sinh hoặc ảnh. Không có giới hạn tổng lượt gọi phía máy chủ ngoài giới hạn 8 câu/lượt và quota nhà cung cấp.
- Không cần migration SQL mới. Giữ nguyên Supabase và dữ liệu cũ; nếu chưa có bản ghi danh mục trong Supabase, dùng nút **Đồng bộ danh mục** trong Cài đặt AI và xác nhận lưu danh mục mặc định.
- Kiểm thử: `node tests/classification.mjs` (API mô phỏng), `node tests/tables.cjs`, `node scripts/build.mjs`. Kiểm thử trình duyệt và kết nối API thật cần thực hiện sau triển khai.


## V5.1 — Sửa thiếu tab Cài đặt AI
Cập nhật toàn bộ mã nguồn, đặc biệt index.html, learning.js, classification.js, app.js và _headers. Các tài nguyên nội bộ được gắn phiên bản tmath5.1. Sau khi triển khai production, nếu còn giao diện cũ, xóa cache Cloudflare (nếu dùng cache tùy chỉnh) và tải lại trang. Đăng nhập Admin để thấy tab Cài đặt AI. Không cần SQL mới.

## V5.2
- Kiểm tra Content-Type và JSON của API phân loại, thông báo lỗi triển khai thay cho SyntaxError.
- GET kiểm tra kết nối có xác thực Admin, không gọi Gemini; nút kiểm tra trong Cài đặt AI.
- Build Direct Upload tùy chọn bằng scripts/build-direct.mjs (worker đóng gói cả API OCR và phân loại). Build Git thông thường không chứa worker này.

### V5.3 – Chẩn đoán Gemini
Trong Cài đặt AI, bấm Kiểm tra kết nối API (không gọi Gemini) rồi Kiểm tra Gemini thực tế (gọi một yêu cầu ngắn, có thể tính quota). Runtime Logs ghi bước và HTTP status, không ghi key hay nội dung câu hỏi. Không thay đổi model mặc định; chọn model hợp lệ trong Cloudflare Variables and Secrets. Nếu vẫn nhận HTML 502, so sánh trên tmath.pages.dev và tên miền riêng. Không cần SQL.

## V7
Xem NANG-CAP-V7.md và chạy supabase/v7.sql trước triển khai.

## V7.1
Xem NANG-CAP-V71.md để cấu hình model riêng và model dự phòng. Không có migration mới so với V7.

## V7.4
Xem NANG-CAP-V74.md.

## V8
Xem [NANG-CAP-V8.md](upgrades/NANG-CAP-V8.md).
