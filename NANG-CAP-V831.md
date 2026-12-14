# TMath V8.3.1 — Bản vá giao diện điện thoại

Bản vá V8.3.1 chỉ sửa khung hiển thị phòng thi trên điện thoại cảm ứng. Không thiết kế lại giao diện máy tính, laptop hay máy tính bảng ở kích thước thông thường.

## Vấn đề đã xử lý
- CSS V8.3 đặt `height:100dvh` cho phòng thi, nhưng `min-height:100vh` của trang chung vẫn có thể buộc chiều cao lớn hơn vùng nhìn thấy khi Safari hiển thị thanh công cụ.
- Tách quy tắc điện thoại vào `public/layout-v831.css`; khóa cuộn trang gốc khi làm bài và giữ cuộn trong vùng câu hỏi.
- `public/mobile-exam.js` đồng bộ chiều cao và tọa độ vùng nhìn thấy bằng VisualViewport, theo dõi đổi hướng, thay đổi thanh trình duyệt và bàn phím. Giữ nguyên khả năng pinch zoom; khi vùng nhìn quá thấp, cho phép cuộn khung thay vì ép câu hỏi về chiều cao bằng 0.
- Dành vùng an toàn cho các cạnh màn hình nếu hệ điều hành/trình duyệt cung cấp inset. Không thay đổi viewport meta hoặc áp dụng khoảng đệm cố định theo một mẫu iPhone.
- Điều kiện: thiết bị cảm ứng, con trỏ thô, không hover, chiều rộng tối đa 600 CSS px; hoặc nằm ngang rộng tối đa 1000 CSS px và cao tối đa 500 CSS px. Chỉ kích hoạt khi body ở phòng thi. Điện thoại dùng bố cục cũ cho các trang khác.
- Toàn bộ logic làm bài, giao bài, chấm điểm, API, Desmos, CSP, danh mục và SQL của V8.3 giữ nguyên.

## Cập nhật
Nếu đang dùng V8.3, không cần chạy SQL mới hoặc đổi biến môi trường.
1. Sao lưu nhánh đang chạy.
2. Giải nén ZIP V8.3.1 vào thư mục gốc repository như các bản trước.
3. Cloudflare Pages: build `npm ci --include=dev && npm run build`; thư mục output `dist`.
4. Kiểm tra `/version.json` trên Preview và tmath.id.vn phải có version `8.3.1` và build trùng nhau. Nếu đang làm bài, lưu/tạm dừng trước khi tải lại.
5. Kiểm tra iPhone thật: Toán và SAT (đặc biệt khi thanh địa chỉ Safari nằm trên), kéo câu dài, chọn đáp án, mở bàn phím nhập số, đóng bàn phím, xoay ngang/dọc, mở/đóng Calculator và Reference sheet. Kiểm tra máy tính và tablet giữ bố cục hiện tại.
6. Nếu nâng cấp trực tiếp từ phiên bản trước V8.3, xem NANG-CAP-V83.md về migration của bản V8.3; V8.3.1 không có migration riêng.

## Kiểm thử
- `npm test`: 15 nhóm kiểm thử đã chạy thành công, gồm mock VisualViewport (hiện/ẩn thanh công cụ, thay đổi chiều cao, tọa độ, bàn phím, zoom, thoát phòng thi và bảo vệ desktop/tablet) và toàn bộ regression V8.3.
- Mở rộng `npm run test:browser` với viewport điện thoại, tablet và desktop, SAT/Toán, thay đổi chiều cao. Máy đóng gói không có Chromium/Playwright binary, nên chưa chạy được browser test. Cần xác nhận trên Safari iPhone thật sau triển khai Preview. Không tuyên bố đã kiểm chứng giao diện iPhone trực tiếp.
