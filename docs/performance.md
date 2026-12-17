# Hiệu năng TMath

## Mốc trước khi phát hành

Lighthouse 12.8.2 đo một lần trên [trang chủ](https://tmath.id.vn/) với mã build `0cee4ff9f4c35609`. Hai tên miền tmath.id.vn và tmath.pages.dev trả cùng mã build. Phép đo mô phỏng thiết bị di động, RTT 150 ms, băng thông 1.638,4 Kbps và CPU chậm 4 lần.

| Chỉ số | Kết quả |
|---|---:|
| Performance | 85/100 |
| LCP, tiêu đề chính | 3,65 giây |
| FCP | 2,10 giây |
| CLS | 0,047 |
| TBT | 19 ms |
| Speed Index | 4,22 giây |

Lần đo này ghi nhận khoảng 202 KB cho ảnh tham khảo SAT ngay khi mở trang chủ. Bản mới chỉ gán đường dẫn ảnh khi mở bảng công thức SAT. Cấu hình MathJax được gộp vào mã dành cho học sinh. Trình duyệt được gợi ý tải trước thư viện sau 1,8 giây khi rảnh trên trang chủ, trừ trường hợp ngoại tuyến, tiết kiệm dữ liệu hoặc mạng chậm mà trình duyệt nhận diện được. Trình duyệt có thể bỏ qua gợi ý.

Để đo lại sau triển khai, đối chiếu `/version.json`, lặp lại ít nhất ba lần với cùng cấu hình và lấy trung vị. Mốc trên chưa cho biết LCP sau triển khai.

```sh
npx lighthouse@12.8.2 https://tmath.id.vn/ --only-categories=performance --form-factor=mobile --throttling-method=simulate --output=json --output-path=./lighthouse.json
```

## Dung lượng bản build

Tổng byte tệp thường trong `dist` khi chạy `npm test` gồm bản build trực tiếp. Dung lượng tải qua mạng còn phụ thuộc nén và bộ nhớ đệm.

| Phần | Trước | Sau |
|---|---:|---:|
| Toàn bộ | 32.559.633 | 16.190.679 |
| MathJax | 24.135.813 | 8.473.588 |
| TikZJax | 7.118.014 | 6.390.020 |
| JS học sinh và CSS gộp, gzip | 99.396 | 101.328 |

MathJax giữ gói TeX, phông CHTML, phần mở rộng, kết xuất SVG tùy chọn, menu và dữ liệu hỗ trợ tiếp cận. TikZJax giữ worker run-tex.js, tệp TeX, WASM và phông chữ. Mã cho quản trị viên vẫn tải riêng.

## Ngoại tuyến và in

Sau lần mở thành công có mạng và khi service worker đã sẵn sàng, người dùng có thể mở lại trang chủ. Bộ nhớ đệm của service worker chỉ chứa giao diện công khai và tài nguyên tĩnh đã liệt kê trong scripts/build.mjs. Đăng nhập, lấy đề mới và đồng bộ cần mạng. Service worker không lưu yêu cầu API, tệp PIN hoặc câu trả lời. Lưu nháp của bài đang làm vẫn theo cơ chế cũ.

Mở **Tạo đề luyện tập**, tạo đề rồi chọn **In đề không kèm đáp án**. Nội dung in gồm câu hỏi, hình và phương án. Bản in không bao gồm khóa đáp án, lời giải hoặc thông tin người nhận.

## Khung làm bài

Trong Chromium với bản mới, vùng cuộn của bài thi chiếm 249/390 px ở 844×390 khi mô phỏng cảm ứng (274 px nếu dùng chuột), và 589/768 px ở 1366×768. Đo khi bản đồ câu hỏi đóng. Khi mở, bản đồ phủ tạm thời trên nội dung. Kiểm thử cũng mô phỏng thay đổi chiều cao khung nhìn và kiểm tra các nút điều hướng. Chưa đo trên điện thoại thật.

### Gác cổng CI

Workflow TMath chạy ngân sách JavaScript học sinh 110 KiB gzip và đo Largest Contentful Paint trang chủ cục bộ trên Chromium ở 6 kích thước (tối đa 2500 ms từng lượt). Không đăng nhập, tắt service worker và chặn dịch vụ ngoài. Tệp PNG của lượt chạy dùng để so sánh trực quan. Đây là phép thử trong phòng, không thay thế đo trên mạng di động thật.

### Nhật ký kỹ thuật

Đặt ERROR_LOGGING=true khi build và khi chạy Pages Functions nếu trường cho phép ghi lỗi. Mặc định tắt. Tối đa ba bản ghi mỗi lần tải trang, 30 bản ghi/phút mỗi isolate, hỗ trợ binding ERROR_LIMITER để giới hạn tại Cloudflare. Không lưu nội dung lỗi, URL tự do, tên, câu trả lời, địa chỉ IP hay token trong mã ứng dụng. Cấu hình nhật ký hạ tầng và thời hạn lưu riêng với nhà cung cấp. Không bật tự động chèn beacon Cloudflare Web Analytics trong cấu hình này vì chính sách CSP giới hạn script nội bộ.
