# Lịch sử thay đổi

## Chưa phát hành
- Ôn thi tốt nghiệp THPT, phần I lớp 12 gồm 5 câu Biết và 4 câu Hiểu.
- Cải thiện khởi động Safari và hiệu ứng đăng nhập, thêm lộ trình khi xem câu hỏi, căn bảng ngân hàng và sắp xếp lại khối lớp, phạm vi thi THPT/HSG. Ngôn ngữ được xác định theo lộ trình.
- Giữ kích thước bộ lọc hồ sơ, thêm đường về Theo dõi lớp, sửa lưu điểm tự luận và lọc xếp hạng theo đợt giao đủ lớp. Cập nhật supabase/honors.sql và chạy supabase/auto-grade-missing.sql để bổ sung điểm khách quan còn thiếu.
- Thêm Motion Mini nội bộ, chuẩn hóa nút và nhãn đáp án, chọn nhiều chương và bài cho đề THPT và HSG tính giờ.
- Mở rộng form sửa tại chỗ, dự phòng khi Safari không mở được hộp thoại, xem trước đáp án và đồng bộ nhãn A. / a) khi thi và xem lại.
- Sửa câu trong Ngân hàng, thêm thanh toán học và báo cáo lỗi theo lần nộp. Chạy supabase/question-reports.sql trước khi phát hành.
- Đồng bộ lề, kiểu chữ, điều khiển và thẻ kết quả. Tách ảnh mùa lễ khỏi logo TMath và hiển thị cảnh báo lưu bài trên điện thoại.
- Rút gọn chọn lộ trình sau đăng nhập, đồng bộ điều khiển, bộ lọc câu hỏi, thiết lập SAT và khung tự luận. Tải kết quả tự luyện theo từng đợt.
- Tách đề đã lưu và bài đã giao. Thêm bảng điểm lớp, lọc theo bài, xem bài nộp, chấm tự luận và xuất CSV. Cần chạy supabase/class-gradebook.sql.
- Cập nhật 18 logo nền trong suốt, thêm Tết Trung thu 15/8 âm lịch và Ngày Quốc tế Nam giới 19/11.
- Nhúng CSS vào HTML để trang chủ và ứng dụng vẫn hiển thị đúng khi trình duyệt không tải được tệp CSS riêng.
- Nền tối dùng chữ TMath trắng và bỏ bóng sáng trên 16 logo mùa lễ.
- Hòa nền logo theo mùa vào thanh đầu trang, giữ nguyên tệp gốc.
- Dùng 16 logo TMath do giáo viên cung cấp. Tết bắt đầu từ ngày cuối tháng Chạp. Khi trùng lịch, ưu tiên Tết và Giỗ Tổ.
- Logo ngày lễ gồm cả chữ TMath, thêm Ngày Quốc tế Phụ nữ 8/3, Giỗ Tổ Hùng Vương, Quốc khánh, khai giảng, Trung thu và Ngày Phụ nữ Việt Nam.
- Căn đều biểu mẫu và bộ lọc quản lý học sinh, thu gọn danh sách và đổi biểu trưng TMath theo ngày lễ Việt Nam.
- Huy hiệu theo câu khác nhau, tiến độ hạng kế tiếp, bảng vinh danh chung và theo dõi lớp theo kỳ. Chạy supabase/honors.sql sau teacher-profile.sql, classroom.sql và class-outcomes.sql.
- Tinh gọn trang chủ và đăng xuất, dùng chung thiết lập thi thử THPT và HSG. Thêm ma trận tham khảo Đà Nẵng, bảng huy hiệu theo bài và bảng công thức SAT thích ứng.
- Dùng chung tên lộ trình, bộ chọn, tiêu đề và dòng kết quả. Lọc bài được giao theo loại, chuyển sao lưu cục bộ sang Kết quả bài đã làm và bổ sung trang mẫu /styleguide.

- Tách Bài tập được giao và Kết quả bài đã làm, dùng chung bộ lọc và bản đồ câu hỏi. Thêm Theo dõi lớp với Top 3 tuần, tháng và thống kê từng học sinh. Áp dụng supabase/class-outcomes.sql sau classroom.sql.
- Mở các mục học tập ngay dưới lưới trang chủ. Xem kết quả ngay trong dòng học sinh trên máy tính, gom danh mục theo bốn lộ trình, tự tải nguồn và bộ sưu tập, chuyển Báo lỗi & chất lượng sang Quản trị.
- Quản lý bài từ soạn đề đến trả kết quả. Xem ba bài gần nhất ngay trong danh sách lớp, đổi câu trong đề mẫu, tách mẫu khỏi bài giao và lọc lượt đã xóa.
- Không gian học tập gồm mười mục, kết quả theo lộ trình, huy hiệu và bảng xếp hạng theo lớp. Chạy supabase/classroom.sql sau assignment-controls.sql và teacher-profile.sql.
- supabase/regrade.sql chấm lại các lượt đủ điều kiện khi sửa đáp án tự động, đồng bộ điểm và nhật ký.
- Dùng chung bộ lọc, điểm và bản đồ câu hỏi cho Bài đã làm trong Quản lý lớp và Năng lực học sinh. Tách lượt chưa nộp, tránh lặp kết quả.
- PR-F đưa HSG vào ngân hàng, danh mục, luyện tập, giao bài và nhật ký chung. Xem docs/hsg.md trước khi triển khai.
- Xem trước và sửa từng câu khi nhập cả bốn lộ trình. Huy hiệu Master theo kỹ năng đã vững.
- Khôi phục giao diện giáo viên khi thẻ cũ trỏ đến tệp đã thay đổi sau triển khai. Báo riêng lỗi xác minh quyền, tải giao diện, danh mục và ngân hàng.
- HSG có luyện nhanh, thi thử tính giờ, lọc theo bài và đề gốc, lịch sử riêng. Cần chạy supabase/hsg-practice.sql sau hsg-bank.sql và v83.sql.
- Nhập HSG hiển thị ngay câu hỏi, đáp án và lời giải trong màn hình nhập chung. Cho phép duyệt nhiều bản nháp đã chọn.
- Đồng bộ HSG trong soạn câu, nhập tệp, bộ lọc ngân hàng và xuất JSON. Mẫu Word, TeX và ZIP dùng mã bài HSG riêng, mức 1–5.
- Sau khi tạo danh mục HSG, chạy `supabase/hsg-bank.sql` để quản lý nguồn đề, nhập Word, TeX, ZIP và phân loại câu hỏi HSG độc lập.
- Mở lộ trình Học sinh giỏi tại /hsg. Chạy `supabase/hsg-catalog.sql` sau khi có danh mục THPT để khởi tạo bản sao độc lập.
- Bài giao dùng chung màn hình thi, bản đồ, bộ công cụ SAT và nhật ký từng câu. Tách giao diện kỹ năng, lộ trình tuần, truy vấn nhật ký và các chức năng quản trị khỏi mã tải ban đầu.
- Đưa điều hướng vào Không gian học tập, lọc bài quá hạn 7 ngày và thêm hướng dẫn. Sau `homework.sql`, chạy `supabase/assignment-controls.sql` để giữ kết quả khi xóa đề, bảo vệ lượt đang làm và chặn trùng tên bài giao.
- Khôi phục câu hỏi trong bài giao, bổ sung xóa đề có kiểm tra lượt làm, căn trái danh sách và đưa bài tập lên trang chủ học sinh. Chạy `supabase/homework.sql` sau `exam-library.sql`.
- Việt hóa giao diện lớp Toán, thu gọn nút và tách hồ sơ khỏi danh sách học sinh.
- Chọn và bỏ chọn từng học sinh hoặc lớp. Đề đã lưu hiển thị kết quả, lịch và cho phép sửa bài giao chưa bắt đầu. Cần chạy `supabase/exam-library.sql`. Lượt giao trước cập nhật không có mốc thời gian giao.
- Bổ sung lệnh SQL gộp 01–05 cho Supabase, kiểm tra điều kiện cài đặt và kiểm thử hoàn tác.
- Kiểm toán luồng đáp án, tài liệu schema và kiểm thử giới hạn 110 KiB gzip cho JavaScript học sinh.
- Bỏ hai mục quản trị VietMath và Câu tương tự, giữ nhập liệu VietMath và kiểm tra trùng khi nhập.
- Nhật ký câu trả lời, giờ học, nhập lịch sử, ôn cách quãng và RPC quyền riêng tư. Sau v84 chạy supabase/journal.sql.
- Thêm thống kê độ khó, độ phân biệt và rà soát câu hỏi từ 30 lượt làm, chạy supabase/question-quality.sql sau journal.sql.
- Ma trận SAT Math, câu thử nghiệm và bài giao THPT/SAT tính giờ máy chủ. Chạy supabase/timed-assignments.sql.
- Phân tích Wilson 40 câu, radar và thời gian theo kỹ năng, luyện 10 câu và kiểm tra 8 câu chưa gặp.
- Quyền riêng tư, xuất JSON, yêu cầu xóa, kiểm soát nhật ký lỗi, ảnh giao diện và ngân sách LCP.
- Trang chủ, kế hoạch tuần, sổ lỗi và ôn cách quãng. Chạy supabase/weekly.sql.
- Hồ sơ năng lực, năm sinh tùy chọn, báo cáo lớp và CSV. Chạy supabase/teacher-profile.sql.
- Hợp nhất CSS giao diện, hỗ trợ bàn phím và MathJax, thu gọn tài nguyên. Loại dữ liệu đề dự phòng khỏi tệp xuất cá nhân.
- Tải trước MathJax khi rảnh trên mạng phù hợp, thông báo khi tải chậm và cho phép thử lại. Tải ảnh tham khảo SAT khi mở bảng công thức.
- Thu gọn gói MathJax và TikZJax. Thêm metadata Open Graph, biểu tượng, manifest và giao diện ngoại tuyến.
- Chế độ tối theo thiết bị, vùng chạm lớn hơn, in đề dự kiến không kèm lời giải hoặc đáp án.
- Quản trị viên có thể mở lại lượt đăng nhập sau khi cài [hàm SQL](supabase/unlock-student.sql).

## VietMath và quản lý học sinh

[Hướng dẫn V8.4](docs/upgrades/NANG-CAP-V84.md) bao gồm 79 bài VietMath, quản lý lớp, PIN và nhập Excel. Giao diện dùng bảng màu navy.

## Phiên bản trước

- [8.3.1](docs/upgrades/NANG-CAP-V831.md) điều chỉnh vùng nhìn thấy trên điện thoại.
- [8.3](docs/upgrades/NANG-CAP-V83.md) cập nhật chấm điểm và máy tính SAT.
- [8.2](docs/upgrades/NANG-CAP-V82.md) và [8.1](docs/upgrades/NANG-CAP-V81.md) ghi lại các bước triển khai trước đó.
- [Các hướng dẫn nâng cấp](docs/upgrades/) và [README cũ](docs/history.md) giữ nội dung lịch sử để đối chiếu.
