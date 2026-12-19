# Học sinh giỏi trong ngân hàng chung

## Thứ tự nâng cấp

1. Kiểm tra trên một bản sao dữ liệu đã có danh mục, ngân hàng HSG, V8.3, VietMath, nhật ký và kế hoạch tuần. Lưu bản sao trước khi chuyển. Dừng nhập câu HSG trong thời gian chuyển.
2. Kiểm tra toàn bộ `supabase/shared-hsg.sql` rồi chạy trong một giao dịch trước khi phát hành giao diện mới. Không chạy lại các migration cũ sau bước này. Bản mới dùng `studio_catalog.tree.hsg` và `studio_questions.track = 'hsg'`.
3. Đối chiếu mã, trạng thái và số lượng. Truy vấn sau phải trả về 0 hàng ngay sau lần chuyển đầu tiên.

```sql
select h.id
from public.studio_hsg_questions h
left join public.studio_questions q on q.id=h.id
where q.track is distinct from 'hsg' or q.catalog_id is distinct from h.lesson_id
   or q.status is distinct from h.status or q.q is distinct from h.content->>'q';
```

4. Kiểm tra một câu nháp trong bộ lọc HSG. Chỉ xuất bản sau khi kiểm tra đáp án và nội dung. Câu đã xuất bản có cùng quyền đọc với THPT, bao gồm khách tự luyện. Đóng các thẻ giáo viên cũ trước khi nhập tiếp.
5. Nếu cần quay lại giao diện cũ, giữ cả hai ngân hàng và đối chiếu các thay đổi sau thời điểm chuyển. Không có đồng bộ hai chiều. Lần chạy lại không ghi đè câu đã sửa ở ngân hàng chung.

## Quy tắc chuyển

- Giữ mã câu, mã bài, ngày tạo, nội dung và trạng thái. Mức 1–2 chuyển thành Dễ, 3 thành Trung bình, 4–5 thành Khó. Giữ nguồn trong câu, lấy tên kỳ thi nếu thiếu nguồn.
- Mỗi khối có chương “Chuyên đề học sinh giỏi”. Không tự gán lại bài từ nhãn cũ. Nhãn phụ, điểm gốc, thông tin kỳ thi chi tiết và hướng dẫn chấm cũ vẫn nằm ở bảng gốc. Câu mới dùng cách tính điểm của chế độ làm bài.
- Lượt cũ chỉ có điểm tổng vẫn ở bảng gốc. Không suy diễn dữ liệu từng câu. Các lượt mới dùng nhật ký chung, kỹ năng và lịch tuần HSG. Kế hoạch HSG ưu tiên ôn lỗi sai, chưa có mô hình dự báo điểm.
- Dùng chung mau-cau-hoi.tex, mau-cau-hoi.docx hoặc mau-tex-co-anh.zip. Đặt track hsg trong metadata hoặc chọn HSG khi nhập. Chọn bài cụ thể để áp dụng cho cả tệp. Kiểm tra từng thẻ trước khi nhập. Nút Sửa chỉ cập nhật bản xem trước.
- Luyện nhanh và thi thử tự chọn số câu, thời gian. Giao bài HSG qua loại Luyện tập. Đề chuẩn tính giờ THPT và SAT vẫn theo ma trận riêng. Tự luận không tính vào điểm tự động.
- Master hiển thị khi kỹ năng đạt trạng thái Đã vững, đúng ít nhất 80% trong cửa sổ tối đa 40 lượt gần nhất và có ít nhất 8 lượt. Huy hiệu phản ánh trạng thái hiện tại, không lưu vĩnh viễn.
