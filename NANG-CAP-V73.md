# TMath V7.3 — nâng cấp từ V7.2.1
## Triển khai
1. Sao lưu Supabase trước khi migration. Trong SQL Editor, chạy toàn bộ `supabase/v73.sql` **một lần** sau khi đã cài migration V7 (v7.sql), catalog, learning, bank-notes, question-source và question-media.
2. Không chạy schema.sql lại, không xóa dữ liệu, không thay API key. Migration bổ sung bảng mẫu, lớp, thành viên và cột checkpoint/tùy chọn cho bài giao; giữ các bản ghi cũ. Bài cũ mặc định bậc thang, không đảo.
3. Cập nhật repository Cloudflare Pages toàn bộ mã nguồn; build `node scripts/build.mjs`, output `dist`. Nếu direct upload dùng `node scripts/build-direct.mjs`. Không thay đổi biến môi trường AI.

## Chức năng
- Exam Studio: mẫu ma trận lưu Supabase, mở lại, chỉnh sửa, tạo bản mới; cấu hình điều kiện và số lượng từng ô. Mẫu không lưu danh sách câu cụ thể.
- Bài thi tự chọn và bài giao: đúng/sai bậc thang [0,.1,.25,.5,1] hoặc đều [0,.25,.5,.75,1]. Đảo phương án theo từng đề/bài giao, giữ nguyên đáp án.
- Teacher Workspace / Lớp học & tiến độ: tạo, đổi tên, gán khối, cập nhật thành viên, giao bài cho nhiều học sinh/lớp (hợp nhất ID, tối đa 300), cập nhật trạng thái theo chu kỳ 10 giây; checkpoint bài giao mỗi 5 giây khi online. Không phải WebSocket; chưa theo dõi bài tự luyện của học sinh.
- Bài làm V7: ghi mỗi thao tác vào localStorage; đồng bộ theo chu kỳ, khôi phục bản cục bộ khi mở lại trước hạn, tự thử nộp lại khi có mạng. Nếu quá hạn, máy chủ chỉ dùng checkpoint trước hạn; giữ bản làm còn lại trên máy, học sinh có thể xuất JSON cục bộ. Kết quả tự luyện được xếp hàng và thử lưu lại khi online/đăng nhập. Không đảm bảo nếu trình duyệt xóa bộ nhớ, chế độ riêng tư hoặc không đủ dung lượng. Không phải ứng dụng offline hoàn toàn, không đảm bảo tải lại trang khi mất Internet.
- Admin / Sao lưu ngân hàng: ZIP gồm câu hỏi mọi trạng thái, ghi chú, bản dịch, hình tham chiếu, snapshot danh mục. Khôi phục chỉ ID chưa tồn tại, từng đợt 50 câu, không ghi đè, không phục hồi lịch sử phiên bản, tài khoản, bài làm hoặc tự ghi đè danh mục. Kiểm tra danh mục đích trước khôi phục sang dự án khác; giữ bản sao riêng. Nếu lỗi giữa chừng, các đợt đã thành công vẫn còn; chạy lại sẽ bỏ qua ID đã có.
- Toán THPT tiếng Anh: trong thiết lập thi thử chọn English, bao gồm ôn tốt nghiệp; đề chỉ lấy bản dịch đã duyệt đúng version, không pha câu tiếng Việt, thông báo nếu thiếu. Dịch và duyệt trong Question Studio / THPT English (đơn lẻ hoặc 10 câu/lượt); không tự dịch lúc thi.
- Hạn chế kế thừa: tự luận tự thi lưu lời giải, chưa có chấm trực tiếp đầy đủ; ma trận chưa phân độ khó từng ý đúng/sai.

## Kiểm tra sau deploy
Tạo lớp thử, gán 2 học sinh, lưu/mở ma trận, giao đồng thời cả lớp và một thành viên (không trùng), thử hai luật điểm, đảo đáp án, tắt mạng rồi bật trước/sau hạn, kiểm tra bảng tiến độ, xuất ZIP và thử khôi phục trên dự án thử nghiệm. SQL chưa chạy trên database production; thử trên staging trước.
