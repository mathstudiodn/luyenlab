# TMath

Hướng dẫn triển khai mới: [HUONG-DAN-CLOUDFLARE.md](HUONG-DAN-CLOUDFLARE.md).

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
