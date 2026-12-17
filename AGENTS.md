# Quy tắc phát triển TMath

1. **Đọc trước, sửa sau**: mỗi PR mở đầu bằng ghi chú kiểm toán ngắn (file, bảng, hàm liên quan). Không đoán tên bảng hay cột.
2. Mỗi PR **một mục tiêu**, nhánh `codex/<tên>`, đủ nhỏ để review. Cập nhật `CHANGELOG.md`; không tạo thêm file `NANG-CAP-*.md`.
3. **Không script inline, không CDN, không tracker** (Meta Pixel, Google Analytics…). Giữ CSP `script-src 'self'`. Ngoại lệ phải nêu lý do trong PR.
4. **SQL**: file mới trong `supabase/`, idempotent (`create ... if not exists`, `create or replace`), bật RLS, hàm `security definer` đặt `set search_path = ''`, thu hồi quyền mặc định rồi cấp tối thiểu, dữ liệu học sinh ở schema `private`, không dùng `service_role` ở client.
5. **Dữ liệu học sinh là trẻ vị thành niên**: thu thập tối thiểu, không gửi sang AI hay bên thứ ba. Hàm xóa học sinh (`v62-delete-student.sql`) phải xóa luôn bảng mới.
6. **Song ngữ**: dùng helper `say('vi','en')` như mã hiện có, tiếng Việt là mặc định.
7. **Giao diện**: responsive 360px đến 2560px, vùng chạm ≥ 44px, `prefers-reduced-motion`, chế độ tối, in ấn, `safe-area`; hiệu ứng hover chỉ trong `@media (hover: hover)`.
8. **Ngân sách hiệu năng**: bundle học sinh ≤ 110 KB gzip (hiện khoảng 89 KB), có test kiểm tra. Code admin không được lọt vào bundle học sinh.
9. **Trung thực về ước tính**: mọi số ước tính ghi nhãn “ước tính” kèm khoảng dao động. Thiếu dữ liệu thì hiện “chưa đủ mẫu”, không đoán.
10. **Không bịa dữ liệu**: bảng quy đổi điểm SAT và trọng số kỹ năng của đề phải đọc từ file cấu hình do giáo viên cung cấp. Thiếu thì báo “chưa có cấu hình”.
11. **Kiểm thử**: mỗi PR có unit test cho logic thuần và ít nhất một kịch bản Playwright. Chạy `npm run build`, `npm test`, `npm run test:browser` trước khi mở PR.
12. Không sao chép chữ, giao diện hay nội dung từ HOCSAT hoặc trang khác.

