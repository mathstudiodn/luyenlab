# Huy hiệu và vinh danh theo lớp

Áp dụng `supabase/honors.sql` sau `teacher-profile.sql`, `classroom.sql` và `class-outcomes.sql`, trước khi phát hành giao diện. Migration thay hàm xếp hạng học sinh và bổ sung hàm thống kê theo kỳ. Không ghi dữ liệu bài làm.

## Huy hiệu

Mỗi bài học tính tối đa 40 câu khác nhau được làm gần nhất. Với câu đã làm nhiều lần, chỉ lần gần nhất có kết quả đúng hoặc sai được tính. Cần ít nhất 8 câu. Mốc Đồng, Bạc, Vàng, Bạch kim lần lượt là 80%, 85%, 90%, 95%. Điểm phần trăm còn thiếu là chênh lệch tỷ lệ, không phải số câu cần trả lời đúng. Phân tích kỹ năng vẫn dùng lịch sử lượt làm.

## Xếp hạng

Tuần bắt đầu thứ Hai, tháng bắt đầu ngày 1, theo giờ Việt Nam. Chỉ tính bài giao qua hệ thống hiện hành, đã nộp đủ các phần, có điểm và chưa xóa. Hai phần SAT tính một bài. Lớp cần ít nhất 5 thành viên, trong đó ít nhất 3 em hoàn thành từ 2 bài trong kỳ. Khi lọc theo một đề, cần 3 em hoàn thành đề đó.

- Điểm cao nhất dùng điểm trung bình các bài giao tính theo phần trăm.
- Chăm chỉ nhất dùng số bài giao đủ điều kiện.
- Tiến bộ nhất dùng mức tăng từ bài đầu đến bài cuối kỳ, chỉ hiện mức tăng dương. Đây là so sánh điểm thô giữa các đề có thể khác độ khó.
- Chính xác nhất dùng trung bình tỷ lệ câu đạt trọn điểm trên từng bài.

Nếu bằng nhau, ưu tiên thời điểm hoàn thành bài cuối sớm hơn. Học sinh chỉ thấy tên gọi của tối đa 10 bạn, hạng và khoảng cách của chính mình. Giáo viên thấy họ tên đầy đủ.

## Danh sách lớp

Cùng bộ lọc thời gian với bảng vinh danh. Bài đã nộp tính theo ngày nộp, bài chưa nộp tính theo ngày mở hoặc ngày tạo đối với hệ thống cũ. Cột điểm tính trên cả tự luyện và bài giao có điểm hợp lệ, gồm bài cũ. Gần nhất là ngày nộp gần nhất trong kỳ. Bấm tên để mở hồ sơ.
