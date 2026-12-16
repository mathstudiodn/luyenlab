# TMath V7.2.1
Bản này kế thừa toàn bộ V7.2 và bổ sung ôn tốt nghiệp theo tiến độ thực tế:
- Học sinh phải chọn chương cuối lớp 12 đã học. Toàn bộ lớp 10, 11 và các chương lớp 12 từ đầu đến hết chương đã chọn là phạm vi hợp lệ.
- Dùng thứ tự chương trong danh mục Supabase (không sắp theo chữ cái). Câu có catalog_id phải thuộc bài hợp lệ; câu cũ không có ID chỉ nhận khi tên chương khớp. Không tự mở rộng phạm vi.
- Đề có 12 MC, 4 đúng/sai, 6 trả lời ngắn, 90 phút, điểm 3/4/3. Ma trận luyện tập 1/3/18 câu theo khối 10/11/12 là thiết kế TMath, không khẳng định là ma trận chính thức từng năm.
- Có thêm TT, chương, bài, tổng theo mức độ và tỷ lệ câu trong ma trận; tỷ lệ là tỷ lệ số câu, không phải tỷ lệ điểm. Đúng/sai đếm câu 4 ý; chưa hỗ trợ độ khó từng ý, điểm từng ô tự luận.
- Không thay đổi migration Supabase, API key, hoặc dữ liệu production.
- Tự luận tự thi lưu lời giải, chưa chấm trực tiếp bởi giáo viên; bài được giao dùng quy trình chấm V7.
- Nguồn định dạng: https://vqa.moet.gov.vn/vi/news/thong-bao/cau-truc-dinh-dang-de-thi-tot-nghiep-thpt-tu-nam-2025-74.html
- Kiểm tra sau triển khai: chọn lần lượt chương 1, 3, cuối chương trình; xác nhận không có câu ngoài phạm vi, thông báo thiếu câu nếu không đủ; giao bài V7 và đăng nhập học sinh để nhận bài.
- Deploy GitHub Pages như cũ: node scripts/build.mjs, output dist. Direct upload dùng node scripts/build-direct.mjs.
