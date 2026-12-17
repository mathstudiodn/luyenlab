# Kế hoạch tuần và sổ lỗi sai

Sau v84 và timed-assignments, chạy `supabase/journal.sql` rồi `supabase/weekly.sql`. Bảng mục tiêu nằm ở schema private. Học sinh lưu riêng từng lộ trình, xóa tài khoản sẽ xóa cả mục tiêu. Mỗi lần lưu đặt lại mốc tính tuần. Giờ học do học sinh chọn từ 5 đến 20 giờ mỗi tuần. Kế hoạch được tính lại từ nhật ký khi mở, ưu tiên kỹ năng chưa qua lần kiểm tra mới nhất hoặc đã phát sinh lỗi sau lần kiểm tra đạt.

## Cấu hình do giáo viên cung cấp

Sửa `public/weekly-models.json` rồi triển khai lại. Không đưa tên học sinh, khóa bí mật hay dữ liệu cá nhân vào tệp công khai này. Mặc định SAT là `null`, THPT lấy từ cấu hình chấm có sẵn của TMath. Không có mô hình thì xếp theo số lỗi mỗi giờ học, không cộng điểm. Điểm chỉ dùng để tự học.

- `repair` là tỷ lệ sửa được giả định trong khoảng 0 đến 1. `lessonMinutes` và `practiceMinutes` là số phút dự kiến khi chưa có buổi học hoặc chưa đủ 8 câu đo được thời gian. Khi đủ mẫu, dùng trung bình thời lượng bài học và thời gian làm, xem lại quy về 18 câu. Loại câu nhàn rỗi.
- `vn10` dùng chung THPT và VietMath. Với `source: vnWeights`, chỉ dùng các định dạng 45, 90 và 190 hoàn chỉnh theo `vnFormats`. Dùng cùng trọng số với `vnScore` (3 điểm nhiều lựa chọn, 4 điểm đúng sai, 3 điểm trả lời ngắn), chia đều trong từng nhóm. Tính cả điểm thành phần. Điểm mỗi câu của kỹ năng là trung bình số điểm tối đa của các câu gắn kỹ năng đó trong các đề hợp lệ của học sinh. Không lấy đề có phần tự luận 94. Nếu giáo viên muốn cấu hình riêng, thay toàn bộ đối tượng bằng `total` (số câu chấm tự động trong đề) và `perQuestion` (đối tượng ánh xạ UUID lá danh mục sang số điểm mỗi câu của kỹ năng đó). Chỉ tính đề có đủ số câu, đủ trọng số dương, tổng trọng số bằng 10. Cấu hình riêng chỉ áp dụng khi điểm tối đa mỗi câu của cùng kỹ năng là cố định.
- `sat` cũng cần `total`, `perQuestion` (điểm quy đổi kỳ vọng cho mỗi câu của từng kỹ năng) và `scaled` là mảng tăng không giảm có `total + 1` giá trị trong khoảng 200–800. Phần tử thứ 0 tương ứng 0 câu đúng. Loại câu thử nghiệm trước khi tính. Chưa cấu hình thì chỉ hiển thị số câu đúng.
- Chỉ lấy đề có tính giờ, lần đầu với cùng tập ID câu, đã trả lời ít nhất 80%. Đề cũ giảm trọng số theo hệ số 0,75. Dải kịch bản lấy từ điểm thấp nhất từng đạt đến điểm cao nhất cộng toàn bộ cơ hội, chặn trên ở điểm tối đa. Đây không phải khoảng tin cậy thống kê.

Sổ lỗi sai có chế độ đến hạn, chưa sửa và từng sai, tách từng lộ trình. Số câu đến hạn lấy từ máy chủ theo ngày Việt Nam, trừ số đã ôn trong ngày, tối đa 15. Chỉ luyện lại câu đang xuất bản.
