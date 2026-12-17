# Dòng dữ liệu TMath

## Kiểm toán 79c85f3

- `public.studio_catalog` giữ cây JSON và revision. `app.js → loadCatalog` đọc dòng 1, dự phòng bằng `catalog-seed.js`. Cây có grades → chapters → lessons và domains → skills. Lá có id, name. Hàm catalogLeaves bổ sung track, grade, topic, path. Không thấy trọng số đề trong dữ liệu mẫu. VietMath dùng chung định danh kỹ năng và nhãn dịch.
- `public.studio_questions` chứa câu hỏi. `v81Hydrate` tải nội dung câu xuất bản theo id, gồm cả answer, why và version. Bản tiếng Anh dùng thêm `studio_v7_translations`. Trình duyệt đọc được đáp án.
- `private.studio_students`, `studio_student_login_limits`, `studio_student_sessions` phục vụ đăng nhập tên và PIN. Phiên học sinh dùng token RPC riêng. Quản trị dùng Supabase Auth và studio_is_admin. Không có quan hệ phân quyền từng giáo viên theo lớp trong bản gốc.
- `v81.sql` chụp câu hỏi vào `private.studio_v81_attempts.snapshot`. RPC studio_v81_save_result tính lại điểm với private.studio_v81_score theo ảnh chụp hoặc phiên bản hiện hành. Kết quả lưu ở `private.studio_student_results.result`. Giao diện resultPoints dùng scores khi được xác minh, nếu không dùng points tại máy. Luồng giao bài có RPC riêng ở v7.sql và v73.sql.
- `v73.js` giữ hàng đợi khi mất mạng. Nhật ký và số đo thời gian từ máy học sinh chỉ dùng cho tự học. Không dùng cho kỳ thi quan trọng, xếp hạng tốc độ hoặc kết luận gian lận.

## Luồng sau nâng cấp

- `timed-assignments.sql` dùng private.studio_v7_tasks, mỗi phần có đồng hồ riêng. Cột previous_id khóa phần kế tiếp và hard_questions giữ phương án module 2. Không xuất bộ câu thay thế trong tệp JSON cá nhân.
- `journal.sql` tách kết quả thành private.studio_student_answers theo học sinh, lượt làm và câu hỏi. Nhật ký giữ tín hiệu thời gian do trình duyệt gửi riêng với điểm. RPC studio_my_answers phân trang và xác thực phiên. Bảng studio_learning_sessions lưu buổi học, studio_learning_attempts lưu lượt làm và studio_learning_sections lưu từng phần.
- `weekly.sql` giữ mục tiêu trong private.studio_weekly_goals. Bộ đếm studio_course_counts đọc theo quyền của người gọi. Bảng private.studio_leitner lưu lịch đến hạn theo ngày Việt Nam.
- `teacher-profile.sql` bổ sung năm sinh tùy chọn từ 1900 đến năm hiện tại. RPC studio_teacher_class trả từng trang 25 học sinh mặc định. Khi chọn học sinh, studio_teacher_profile lấy tối đa 50 bài, 4.000 bản ghi câu và 100 phần gần nhất. Quyền quản trị gốc ở schema.sql dành cho một chủ sở hữu.
- `question-quality.sql` dùng dữ liệu tổng hợp để gợi ý rà soát. Chỉ bật cảnh báo khi đủ 30 lượt. Không dùng cờ này để tự sửa đáp án.

Các bảng học tập thuộc schema private. Xem [trình tự nâng cấp](rollout.md) trước khi triển khai.
