# TMath · Đối chiếu giao diện

Cột trái là bản `b220de7` đã gộp PR #41. Cột phải là bản cập nhật. Mỗi ảnh gồm trang chủ dịp Quốc khánh, kết quả tự luyện và ngân hàng câu hỏi. Nhấn vào ảnh để xem ở kích thước gốc.

Chromium dùng khung nhìn cao 920 px, cùng ngày 02/09/2026 và cùng dữ liệu mô phỏng ở hai lần chụp. Màn hình kết quả dùng bốn bài mẫu để đối chiếu vị trí điểm và mũi tên. Màn hình quản trị dùng ngân hàng trống. Các ảnh chỉ chụp phần nhìn thấy đầu trang.

| Chiều rộng | Nền sáng | Nền tối |
| --- | --- | --- |
| 360 px | [![Sáng 360](360-light.jpg)](360-light.jpg) | [![Tối 360](360-dark.jpg)](360-dark.jpg) |
| 375 px | [![Sáng 375](375-light.jpg)](375-light.jpg) | [![Tối 375](375-dark.jpg)](375-dark.jpg) |
| 768 px | [![Sáng 768](768-light.jpg)](768-light.jpg) | [![Tối 768](768-dark.jpg)](768-dark.jpg) |
| 1024 px | [![Sáng 1024](1024-light.jpg)](1024-light.jpg) | [![Tối 1024](1024-dark.jpg)](1024-dark.jpg) |
| 1440 px | [![Sáng 1440](1440-light.jpg)](1440-light.jpg) | [![Tối 1440](1440-dark.jpg)](1440-dark.jpg) |

## Phạm vi thay đổi

| Nhóm | Tệp | Kiểm tra |
| --- | --- | --- |
| P0 | `public/theme.css`, `public/style.css`, `public/preferences.css` | Lề trang, phông chữ, các mức 36/40/44 px, focus, bộ lọc và phân trang |
| P1 | `public/teacher-profile.css`, `public/ui.js`, `public/portal.js`, `public/workspaces.js` | Điểm và trạng thái tách khỏi mũi tên. Chỉ SVG xoay khi mở thẻ. Nút làm bài và tiếp tục có nhãn riêng |
| P1 | `public/seasonal.js`, `public/app.js`, `public/v7.js` | Logo đầu trang, ảnh mùa lễ, chuyển ngày UTC+7, cảnh báo lưu và thử lại |
| P2 | `scripts/build.mjs` | Loại thư mục và tệp phụ của macOS khi sao chép tài nguyên |
| Kiểm thử | `tests/control-browser.js`, `tests/assignment-browser.js`, `tests/holiday-browser.js`, `tests/seasonal.cjs` | Chiều cao, lề, thay đổi chiều cao khung nhìn khi nhập, lỗi đồng bộ, giao thừa và các ngày giáp Tết |

Trên WebKit, thử thu chiều cao khung nhìn từ 844 xuống 480 px khi ô nhập có focus. Đây là phép mô phỏng bàn phím, chưa xác minh trên iPhone vật lý. Các tệp ảnh đối chiếu nằm trong tài liệu, không thuộc gói tải của học sinh.
