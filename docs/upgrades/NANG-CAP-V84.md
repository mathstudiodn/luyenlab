# VietMath và quản lý học sinh

## Triển khai trên bản 8.3.1

1. Sao lưu cơ sở dữ liệu. Chạy [supabase/v84.sql](../../supabase/v84.sql) trong Supabase SQL Editor trước khi phát hành giao diện. Cần các bảng và hàm của students, v7, v73 và chính sách đọc bản dịch cho khách trong v7-guest-read.
2. Build và triển khai web như phiên bản trước. Không cần nhập lại danh mục tiếng Việt hoặc dịch lại những câu đã duyệt.
3. Kiểm tra bằng một lớp thử nghiệm trước khi nhập danh sách chính thức.

## VietMath

Trong **Ngân hàng → Nhập TeX / Word**, chọn **VietMath**. Dùng mẫu Word, TeX hoặc ZIP có ảnh như THPT. Chọn lớp, chương, bài và mức độ nếu tệp chưa có thông tin phân loại. Xem trước, kiểm tra đáp án rồi chọn các câu cần nhập. Ứng dụng giữ nội dung do người dùng cung cấp, không tự dịch văn bản trong tệp.

Tệp chứa nhiều lộ trình dùng lựa chọn **Tất cả** và một dòng TMATH cho từng câu. Ví dụ với TeX

```tex
\begin{ex}
% TMATH: {"track":"vietmath","grade":10,"path":"Grade 10 / Chapter I. Propositions and Sets / Lesson 1. Propositions","type":"mc","difficulty":"Easy"}
Which statement is true?
\choice {5 is even.}{\True 2 is prime.}{9 is prime.}{3 is even.}
\loigiai{The only positive divisors of 2 are 1 and 2.}
\end{ex}
```

Đường dẫn tiếng Anh nằm trong [danh mục VietMath](../../public/templates/vietmath.json). Khi chọn riêng VietMath, dòng phân loại vn trong mẫu chung cũng được chấp nhận. Các câu SAT không được chuyển thành VietMath.

79 bài thuộc 24 chương từ lớp 10 đến 12 dùng ID danh mục gốc. Lớp 11 giữ nguyên hai chương mang số VII theo tệp nguồn. Khi thêm bài mới ngoài danh mục này, cần bổ sung nhãn tiếng Anh theo ID. Chọn lộ trình VietMath trong ngân hàng để tìm các câu gốc tiếng Anh. Chế độ luyện và tạo đề VietMath dùng cả câu gốc và bản dịch đang khớp phiên bản.

Mỗi câu gốc có ID và phiên bản riêng. Cột vietmath đánh dấu nội dung gốc tiếng Anh trên cấu trúc chấm điểm vn. Trigger đồng bộ chính nội dung này theo ID của nó cho luồng giao bài và chấm điểm tiếng Anh hiện có. Không cần câu hỏi tiếng Việt tương ứng.

## Quản lý lớp và PIN

- Vào **Học sinh → Nhập danh sách và xuất PIN**. Dùng Excel .xlsx (sheet1), CSV UTF-8 hoặc TSV, tối đa 3 MB và 500 dòng dữ liệu. Dòng đầu có tiêu đề **Họ và tên** và tùy chọn **Lớp**. Các cột khác được bỏ qua. Tên lớp cần khớp chính xác với lớp có sẵn. Tên mới sẽ tạo lớp mới chưa phân khối.
- Xem trước và kiểm tra trùng tên. Mỗi dòng tạo một tài khoản mới. Nhập lại cùng tệp sẽ tạo tài khoản khác. Nếu mất kết nối khi xác nhận, kiểm tra danh sách trước khi thử lại.
- Lưu tệp Excel PIN ngay sau khi tạo và gửi riêng từng mã. Tệp không mã hóa. Đóng màn hình sẽ mất khả năng tải lại PIN, khi đó cần cấp PIN mới. Cơ sở dữ liệu chỉ giữ mã băm.
- Trong **Học sinh** hoặc **Năng lực học sinh**, tải danh sách, lọc theo lớp, tìm không dấu theo họ tên, lớp hoặc mã. Chọn từng dòng hoặc tất cả kết quả lọc. Thay đổi bộ lọc hoặc thứ tự sẽ bỏ chọn. Xóa tài khoản sẽ xóa cả phiên đăng nhập, bài giao và lịch sử. Nếu có ID không còn tồn tại, hệ thống hủy toàn bộ lượt xóa.
- Trong **Lớp học & tiến độ**, tải danh sách rồi mở lớp và chọn **Xóa lớp**. Các tài khoản, lớp khác và kết quả học tập được giữ lại.
