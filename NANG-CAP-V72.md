# TMath V7.2
- Thay thao tác hàng loạt bằng sáu nút; thùng rác sử dụng trạng thái archived, không xóa vật lý. Lọc Thùng rác rồi chuyển Nháp/Xuất bản để khôi phục.
- Xem trước: trạng thái, loại, sửa, chuyển trạng thái. Hình có thể bấm hoặc Enter để mở zoom.
- Ma trận nhiều bài: mỗi dòng là chương/bài, 4 loại × 3 mức, tổng theo dòng/cột. Số câu Đúng/Sai nguyên vẹn (4 ý), không phải số ý. Easy/Medium/Hard tạm ánh xạ Biết/Hiểu/VD; không tự đổi dữ liệu. 
- Đề 90 phút, 45 phút, 90 phút tự luận; đề ôn tốt nghiệp có cấu trúc 12/4/6 và ma trận luyện tập đề xuất, không phải ma trận chính thức theo chủ đề từng năm. Tự luận thi thử tự do lưu lời giải và hiển thị điểm trắc nghiệm /7, chưa có quy trình chấm tự luận thi thử tự do; bài giáo viên giao vẫn dùng chấm V7.
- Bài tập được giao hợp nhất V6 và V7, có trạng thái giờ mở/hạn nộp, tải lại và thông báo riêng nếu RPC lỗi. Giáo viên chọn lộ trình, lớp, chương, bài phụ thuộc nhau; giao bài trả mã xác nhận.
- Không cần SQL mới nếu đã chạy đầy đủ V7. Kiểm tra có supabase/v7.sql và RPC studio_v7_list/studio_v7_assign trong dự án Supabase hiện hành. Không chạy lại SQL khởi tạo hoặc xóa dữ liệu.
- Deploy toàn bộ thư mục gốc qua GitHub Cloudflare Pages: build command node scripts/build.mjs, output dist, root trỏ đúng thư mục chứa functions và scripts. Nếu cần direct upload, node scripts/build-direct.mjs tạo worker trong dist (không dùng build thường để drag/drop).
- Kiểm thử sau deploy: tạo bài với học sinh thử nghiệm, mở bài ngay, hạn ngày mai, đăng nhập đúng tài khoản học sinh → Bài tập được giao → Làm mới. Kiểm tra bài chưa mở, hết hạn, nộp. Không có quyền truy cập DB production nên không xác nhận giao thực tế.
