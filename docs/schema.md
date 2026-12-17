# Dòng dữ liệu TMath

## Kiểm toán 79c85f3

- `public.studio_catalog` giữ cây JSON và revision. `app.js → loadCatalog` đọc dòng 1, dự phòng bằng `catalog-seed.js`. Cây có grades → chapters → lessons và domains → skills. Lá có id, name. Hàm catalogLeaves bổ sung track, grade, topic, path. Không thấy trọng số đề trong dữ liệu mẫu. VietMath dùng chung định danh kỹ năng và nhãn dịch.
- `public.studio_questions` chứa câu hỏi. `v81Hydrate` tải nội dung câu xuất bản theo id, gồm cả answer, why và version. Bản tiếng Anh dùng thêm `studio_v7_translations`. Trình duyệt đọc được đáp án.
- `private.studio_students`, `studio_student_login_limits`, `studio_student_sessions` phục vụ đăng nhập tên và PIN. Phiên học sinh dùng token RPC riêng. Quản trị dùng Supabase Auth và studio_is_admin. Không có quan hệ phân quyền từng giáo viên theo lớp trong bản gốc.
- `v81.sql` chụp câu hỏi vào `private.studio_v81_attempts.snapshot`. RPC studio_v81_save_result tính lại điểm với private.studio_v81_score theo ảnh chụp hoặc phiên bản hiện hành. Kết quả lưu ở `private.studio_student_results.result`. Giao diện resultPoints dùng scores khi được xác minh, nếu không dùng points tại máy. Luồng giao bài có RPC riêng ở v7.sql và v73.sql.
- `v73.js` giữ hàng đợi khi mất mạng. Nhật ký và số đo thời gian từ máy học sinh chỉ dùng cho tự học. Không dùng cho kỳ thi quan trọng, xếp hạng tốc độ hoặc kết luận gian lận.
