# Rà soát giao diện TMath trong LuyenLab

Đánh giá theo UI UX Pro Max, ưu tiên đường đi từ chọn bài đến luyện tập, khả năng đọc, thao tác cảm ứng và tải tài nguyên. Giữ tên TMath theo giao diện hiện hành.

## Thay đổi trong PR

- Trang chủ khách có hai nút đăng nhập và phần minh họa chiếm chỗ trên điện thoại. Giữ đăng nhập ở đầu trang, gom ba lộ trình vào các thẻ có nút cùng hàng trên desktop và xếp dọc trên mobile. Nút cao ít nhất 46 px. Đồ thị SVG trang trí được ẩn khỏi trình đọc màn hình.
- Học sinh có bài đang làm thấy nút tiếp tục trước các thao tác tài khoản. Tên dài được phép ngắt dòng.
- Chọn bài từng để nguyên màn hình cũ khi chờ danh mục. Thêm trạng thái tải có role=status và đường về trang chủ.
- Bản build tải MathJax khi mở màn hình khác hoặc hộp thoại. Bỏ yêu cầu tex-chtml.js (1.160.989 byte trước nén) ở lần mở trang chủ. Đổi lại, lần mở bài đầu có thể phải chờ công thức. Test kiểm tra tài nguyên và phần tử mjx-container sau khi tiếp tục bài.

## Các khu vực khác và ưu tiên tiếp theo

| Khu vực | Quan sát | Khuyến nghị |
| --- | --- | --- |
| Toán, VietMath, SAT | Nhãn chuyển giữa tiếng Anh và tiếng Việt. Cấu hình bài phụ thuộc nhiều truy vấn. | P1 – thống nhất ngôn ngữ theo lộ trình và phân biệt chưa có bài với lỗi kết nối. |
| Thi thử | Thanh công cụ, bản đồ câu hỏi và điều hướng cùng dùng chiều cao màn hình. Test Chromium kiểm tra khung nhìn khi xoay và thu nhỏ, lưu ngoại tuyến, nhập đáp án và máy tính SAT giả lập. | P1 – kiểm tra bàn phím thật trên iOS và Android, đặc biệt khi nhập phân số. |
| Kết quả học sinh | studentRecords trong public/portal.js tải tuần tự từng 10 bản ghi đến hết rồi mới hiển thị. | P1 – hiển thị trang đầu sớm, tách tổng hợp toàn bộ lịch sử khỏi phân trang. |
| Ngân hàng, nhập liệu và tạo đề | Nhiều biểu mẫu và bảng trong cùng workspace. | P1 – thử dữ liệu có công thức dài và tên tệp dài, kiểm tra focus sau khi đóng xem trước. |
| Giảng dạy, phân tích, quản trị | Thanh chọn nhóm và các tab đang có trạng thái aria-pressed. Không thấy tràn ngang toàn trang ở 21 tab với dữ liệu giả lập tại 360 và 1280 px. | P2 – thử bảng nhiều cột với dữ liệu đại diện và kiểm tra thứ tự Tab khi đổi nhóm. |

## Phạm vi xác minh

Chạy npm run build, npm test và CHROMIUM_PATH=/usr/bin/chromium npm run test:browser. Kiểm tra bổ sung bằng Chromium cục bộ với phản hồi Supabase giả lập. Phần lịch sử được rà soát qua mã nguồn. Chưa xác minh với tài khoản thật, trình đọc màn hình, thiết bị thật hay đo Core Web Vitals trên production.

## VietMath cho khách

Trong lần thử bổ sung, bộ lọc URL không chặn được toàn bộ yêu cầu và Supabase trả lỗi quyền gọi studio_is_admin cho khách ở cả 360 và 1280 px. Chính sách v7_read chỉ cần kiểm tra phiên bản hiện hành của câu hỏi đã xuất bản. Chính sách v7_write FOR ALL đã xử lý quyền đọc của quản trị viên. Kiểm thử PGlite xác minh khách không thấy bản cũ hoặc câu nháp.

Với cơ sở dữ liệu đã cài v7.sql, cần áp dụng riêng supabase/v7-guest-read.sql sau khi rà soát. PR chưa thay đổi dữ liệu hoặc chính sách trên máy chủ.
