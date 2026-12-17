# TMath

Ứng dụng luyện Toán THPT, VietMath và SAT Math trên Cloudflare Pages. Giáo viên có thể quản lý lớp, nhập ngân hàng câu hỏi, tạo đề và theo dõi kết quả.

## Build và kiểm thử

Dùng Node.js 22 trở lên và npm. Bộ kiểm thử trình duyệt dùng Chromium.

```sh
npm ci --include=dev
npm run build
npm test
CHROMIUM_PATH=/usr/bin/chromium npm run test:browser
```

Phục vụ thư mục `dist` ở gốc website. Trên Cloudflare Pages dùng lệnh `npm ci --include=dev && npm run build`. Nếu chạy trên tên miền khác, đặt `SITE_URL` thành URL HTTPS công khai để tạo liên kết chia sẻ đúng tên miền. Xem [hướng dẫn Cloudflare](HUONG-DAN-CLOUDFLARE.md) và [lịch sử thay đổi](CHANGELOG.md).

## Nâng cấp

- [Triển khai vòng học TMath](docs/rollout.md) gồm thứ tự chạy SQL, quyền, chính sách lưu và điểm SAT.
- [Luồng dữ liệu](docs/schema.md) và [cấu hình mục tiêu tuần](docs/weekly.md).

- [Hướng dẫn VietMath, nhập danh sách và xuất PIN](docs/upgrades/NANG-CAP-V84.md) mô tả bước cập nhật Supabase cho các tính năng quản lý lớp.
- Để quản trị viên có thể mở khóa đăng nhập, chạy [unlock-student.sql](supabase/unlock-student.sql) sau khi đã cài hệ thống học sinh. Giới hạn hiện hành là 5 lần trong cửa sổ 15 phút tính từ lần đầu. Các học sinh trùng tên sau chuẩn hóa dùng chung bộ đếm. Mở khóa giữ nguyên PIN và phiên đăng nhập.
- [Mẫu nhập liệu](public/templates/) dùng cho ứng dụng. [Tài liệu và mẫu theo phiên bản](docs/templates/) dùng để đối chiếu.
- [Mốc hiệu năng và cách đo](docs/performance.md) mô tả bản build đang chạy và phạm vi hỗ trợ ngoại tuyến.

Khi triển khai, đối chiếu trường `build` trong `/version.json` với log build. Nhãn tương thích 8.3.1 được giữ cho các bản có thay đổi sau đó.
