# TMath V7.1 — AI routing

## Upgrade trên V7
Không cần chạy thêm SQL. Toàn bộ thư mục supabase giữ nguyên V7, gồm cả các script lịch sử; không chạy lại seed hoặc schema. Nếu chưa nâng cấp từ V6.2, vẫn phải chạy v7.sql theo hướng dẫn V7.

Cập nhật toàn bộ repository hiện tại (đặc biệt public, functions, scripts, server-config), giữ nguyên Supabase và các secrets. Cloudflare Pages Git: build command node scripts/build.mjs, output dist. Deploy lại sau khi lưu biến Production. Không chỉ kéo thả thư mục public/dist vì cần Pages Functions. Với Direct Upload, chạy node scripts/build-direct.mjs và upload dist có _worker.js.

## Settings > Variables and Secrets > Production
GEMINI_API_KEY: Secret (giữ key hiện tại). Các model là Text, ID chính xác của Gemini API, không phải tên hiển thị.

| Chức năng | Biến chính | Giá trị đề xuất | Biến dự phòng | Giá trị đề xuất |
|---|---|---|---|---|
| Phân loại | GEMINI_CLASSIFY_MODEL | gemini-3.5-flash-lite | GEMINI_CLASSIFY_FALLBACK_MODEL | gemini-3.1-flash-lite |
| Dịch | GEMINI_TRANSLATE_MODEL | gemini-3.5-flash-lite | GEMINI_TRANSLATE_FALLBACK_MODEL | gemini-3.1-flash-lite |
| PDF | GEMINI_PDF_MODEL | gemini-3.8-flash | GEMINI_PDF_FALLBACK_MODEL | gemini-4-hydrogen |
| OCR | GEMINI_OCR_MODEL | gemini-3.8-flash | GEMINI_OCR_FALLBACK_MODEL | gemini-4-hydrogen |
| Kiểm tra lời giải | GEMINI_REVIEW_MODEL | gemini-3.8-flash | GEMINI_REVIEW_FALLBACK_MODEL | gemini-4-hydrogen |

GEMINI_MODEL (Text) là model chính chung dùng khi chưa khai báo model riêng. GEMINI_FALLBACK_MODEL là dự phòng chung khi chưa khai báo dự phòng riêng. Nếu cả hai không khai báo, dùng mặc định tương ứng bảng trên. Có thể đặt danh sách dự phòng phân cách bằng dấu phẩy (tối đa 3 model khác nhau tính cả chính), hoặc none để tắt. Không sử dụng model Live, TTS, Image, Embedding. Kiểm tra quyền model trong tài khoản Google trước khi chọn.

Khi nhận HTTP 429, server tự chuyển model tiếp theo theo thứ tự, giữ nguyên dữ liệu yêu cầu. Không chuyển do 400/401/403/404 hay lỗi mạng để tránh che giấu cấu hình sai. Nếu tất cả đều 429, trả lỗi 429. Hạn mức chung dự án có thể làm tất cả cùng hết. Tổng thời gian gọi Gemini tối đa 55 giây. Không lưu key hoặc log nội dung câu hỏi trong log chuyển model.

## Kiểm tra
Administration → Cài đặt AI → Tải cấu hình model AI (không gọi Gemini). Mỗi dòng chức năng có model chính/dự phòng và nút Kiểm thử độc lập (mỗi lần dùng quota, không chuyển dự phòng để tránh kết luận sai). Với PDF dùng PDF mẫu nhỏ, OCR dùng ảnh mẫu; kiểm tra kết nối/khả năng nhận payload, không phải đánh giá chất lượng OCR. Kết quả thực tế trả model đã dùng và lịch sử HTTP. HTTP 429 nếu quota hết, 502 nếu upstream từ chối.

Kiểm thử cục bộ: node scripts/build-direct.mjs; chạy node tests/ai-routing.mjs, các tests khác bằng node. Sau đó nếu deploy qua Git, build command thông thường sẽ tạo dist mới.
