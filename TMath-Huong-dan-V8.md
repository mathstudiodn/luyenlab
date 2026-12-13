# TMath V8 — nâng cấp từ V7.4.1

## Triển khai
1. Sao lưu ngân hàng và dữ liệu Supabase trước khi nâng cấp. Không chạy lại schema, seed hoặc các migration cũ nếu đã chạy.
2. Supabase → SQL Editor → New query: chạy **supabase/v8.sql** một lần. Migration bổ sung bảng bộ sưu tập, chính sách RLS Admin và index nguồn, không xóa dữ liệu. Yêu cầu các migration V7.3 và question-media/question-source đã có.
3. Thay toàn bộ mã nguồn trên repository (functions, public, scripts, supabase, ...). Cloudflare Pages: build command `node scripts/build.mjs`, output `dist`, root để trống. Redeploy. Giữ nguyên tất cả biến môi trường Supabase và Gemini đang hoạt động; không cần thêm model.
4. Kiểm thử với một câu nháp, một học sinh thử nghiệm, và một bản dịch đã duyệt trước khi giao bài thật.

## Chức năng
- Toán (vn), SAT Math (sat), VietMath (/vietmath) dùng bản dịch đã duyệt, không tạo track database mới. Câu tiếng Anh gốc vẫn được lưu theo danh mục vn thông qua bản dịch. Chưa mở THCS, do schema hiện chỉ hỗ trợ 10–12.
- Nhập Word với ảnh nhúng PNG/JPEG/WebP/SVG (SVG được raster hóa), bảng gộp ô chuẩn OOXML. TeX đi kèm thư mục ảnh trong ZIP, dùng includegraphics và tabular. Ký hiệu thiếu ảnh/bảng được đánh dấu nháp; không tự tải link ngoài. Công thức Word OMML và các shape phức tạp vẫn phải sửa. Tối đa 3 ảnh ở đề bài, 4MB mỗi ảnh; DOCX 10MB, ZIP 20MB, TeX 1MB, 300 câu. Kiểm tra preview trước nhập; ảnh chỉ upload khi lưu. Có thể tồn tại ảnh chưa liên kết nếu upload thành công nhưng insert câu thất bại.
- Nguồn & bộ sưu tập: thống kê theo nguồn/trạng thái, lọc, cập nhật nguồn hàng loạt, thêm câu vào bộ, mở/xóa bộ mà không xóa câu. Lịch sử phiên bản cũ giữ nguyên. Bộ sưu tập lưu bằng danh sách UUID; chưa xuất bộ sưu tập trong backup V7.3, cần dùng sao lưu Supabase.
- So sánh trùng lặp: điểm kết hợp tập từ, chuỗi 3 ký tự, phương án; không tự xóa. Không phải phát hiện trùng ngữ nghĩa bằng embedding.
- Ma trận nâng cao: ma trận 12 ô, kiểm tra tồn kho từng ô, xuất CSV, lưu mẫu cũ; giao bài chọn nhóm năng lực dựa theo lịch sử (dưới 10 câu = chưa đủ dữ liệu; <50%, 50–79%, ≥80%). Không tự giao: phải xác nhận đối tượng trước khi gửi.
- Chẩn đoán: tối đa 12 câu luân phiên qua bài có dữ liệu; lộ trình cá nhân ưu tiên điểm thấp có ≥3 quan sát. Sổ tay chỉ giữ câu chưa khắc phục theo lượt mới nhất. Năng lực/tiến bộ theo tháng và độ khó thực nghiệm dựa trên lịch sử luyện đã lưu, không phải quy đổi SAT chính thức hay IRT. Lịch sử bài giao có giờ lưu riêng trong V7; chưa hợp nhất toàn bộ vào phân tích. Không suy đoán điểm với câu chưa có dữ liệu.
- Mẫu Word, TeX, ZIP, prompt trong public/templates. Danh mục luôn xuất từ Supabase hiện tại; không tự tạo đường dẫn.

Lưu ý: cập nhật nguồn làm tăng version theo trigger sẵn có; những bản dịch của phiên bản trước cần duyệt lại. Kiểm tra trình duyệt trực tiếp và Supabase production chưa thực hiện được trong môi trường này.
