# Đưa vòng học TMath vào sử dụng


## Cách chạy trong Supabase SQL Editor

Sao lưu trước. Trên dự án đã cài v84 và các bước nền bên dưới, mở [TMath-01-05.sql](TMath-01-05.sql) ở chế độ Raw. Dán toàn bộ vào một truy vấn mới, chọn tất cả trong trình soạn thảo và nhấn Run. Tệp bắt đầu bằng `DO $tmath$` và kết thúc bằng `$tmath$;`. Đây là một lệnh nguyên tử thay cho cả 5 bước bên dưới. Nếu lỗi, cả lượt chạy được hoàn tác. Có thể chạy lại khi một số bước đã được cài. Sau đó chạy riêng [TMath-check.sql](TMath-check.sql) để kiểm tra sự có mặt của 5 RPC.

Tạo lại bản gộp sau khi thay đổi SQL bằng lệnh sau.

```sh
node --input-type=module -e "import {upgradeSQL} from './scripts/upgrade-sql.mjs';process.stdout.write(upgradeSQL())" > docs/TMath-01-05.sql
```
## Trình tự

Áp dụng cho dự án đã cài v84, các schema học sinh, lớp, bài giao và RPC v81. Sao lưu cơ sở dữ liệu và Storage. Kiểm thử trên bản sao có dữ liệu giả trước. Hợp nhất các nhánh theo thứ tự, giữ lịch sử commit để nhánh sau chỉ còn những thay đổi mới. Triển khai giao diện sau khi hoàn tất cả chuỗi và cập nhật SQL từ bản cuối.

1. `supabase/timed-assignments.sql` bổ sung loại bài, phần thi, kiểm tra thứ tự module và giờ máy chủ.
2. `supabase/journal.sql` tạo nhật ký, phiên học, hộp ôn tập, xuất dữ liệu và yêu cầu xóa.
3. `supabase/question-quality.sql` tạo báo cáo thống kê câu hỏi.
4. `supabase/weekly.sql` tạo mục tiêu cá nhân và bộ đếm khóa học.
5. `supabase/teacher-profile.sql` bổ sung năm sinh tùy chọn, RPC hồ sơ và báo cáo lớp.

Chạy các tệp bằng SQL Editor của chủ dự án. Nếu đã chạy journal.sql ở nhánh trước, chạy lại bản cuối để loại cả đề dự phòng khỏi tệp xuất cá nhân. Tùy nhu cầu, chạy `select private.journal_backfill();` một lần để chuyển lịch sử và đối chiếu số dòng bỏ qua. Không có thời gian hoạt động thật cho bài cũ. Không tự coi giá trị thiếu là một lượt làm nhanh.

Kiểm tra bằng hai tài khoản giả ở hai lớp. Nộp bài khi mất mạng rồi nối lại, tải lại bài tính giờ, xác nhận không mở sớm module 2, xem hồ sơ, xuất JSON và xóa học sinh thử. Khi cần quay lui, khôi phục bản giao diện trước và dùng bản sao lưu để phục hồi dữ liệu trong môi trường riêng trước khi chuyển lại. Không xóa bảng mới khi chưa đối chiếu lịch sử.

## Quyền và thời hạn lưu

Mô hình hiện tại dùng một quyền quản trị chung `studio_is_admin()` cho toàn bộ lớp. Lọc theo lớp chỉ là chức năng báo cáo. Trường có nhiều giáo viên cần cách ly dữ liệu phải bổ sung quan hệ giáo viên–lớp và kiểm tra quyền trong RPC trước khi cấp tài khoản quản trị.

Chủ dự án xem yêu cầu ở `private.studio_deletion_requests`, xác minh người yêu cầu, rồi dùng chức năng xóa học sinh. Không trao quyền truy cập schema private cho trình duyệt. Không đưa PIN hoặc tệp JSON vào hệ thống hỗ trợ bên ngoài.

[Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15, Điều 3 khoản 3, trang 2](https://datafiles.chinhphu.vn/cpp/files/vbpq/2025/7/91-2025-qh15.pdf) yêu cầu thời gian lưu phù hợp với mục đích xử lý, trừ trường hợp pháp luật quy định khác. Đề xuất 365 ngày để xem lại một chu kỳ học tập. Nhà trường cần đánh giá nhu cầu thực tế, quyền của trẻ em, quy định chuyên ngành và thông báo chính sách trước khi áp dụng.

Mặc định chưa đặt thời hạn. Sau khi phê duyệt, chủ dự án đặt retention_days trong private.studio_journal_policy và lập lịch gọi `select private.journal_prune();` mỗi ngày. Chức năng này chỉ dọn nhật ký, các phần, lượt làm mới, phiên và lịch ôn. Kết quả gốc, bài giao, bản sao lưu và dữ liệu thiết bị cần chính sách riêng.

## Điểm và thời gian

[College Board](https://satsuite.collegeboard.org/scores/what-scores-mean/how-scores-calculated) cho biết SAT dùng IRT và hai học sinh có cùng số câu đúng có thể nhận điểm khác nhau. Cấu hình mặc định không có bảng quy đổi chung. Chỉ sử dụng bảng do trường thẩm định cho đúng đề. Ngưỡng phân nhánh của TMath là mô phỏng. Mỗi module Math có 20 câu tính điểm và mặc định 2 câu thử nghiệm. Phần Reading & Writing mới có cấu trúc thời gian, chưa có ngân hàng. Câu hỏi chưa có nhãn bối cảnh nên chưa kiểm tự động được tỉ lệ 30%.

Xem [trọng số và kế hoạch tuần](weekly.md). Các lượt tự luyện và nhật ký phục vụ định hướng, không dùng cho kỳ thi quan trọng. Khi làm bài dùng Alt + PageUp hoặc Alt + PageDown để chuyển câu trong cùng phần, ngoài ô nhập. Chọn Esc để đóng bản đồ câu hỏi.
