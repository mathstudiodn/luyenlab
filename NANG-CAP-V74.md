# TMath V7.4 — AI Reliability và phân loại từ tệp
Không có migration Supabase mới. Giữ nguyên các migration V7.3 đã áp dụng và dữ liệu hiện tại.
## Cloudflare
Đưa toàn bộ source lên GitHub, build command node scripts/build.mjs, output dist, root thư mục dự án. Pages Functions ở functions/. Không kéo riêng public/dist vào dashboard. Nếu dùng Wrangler direct upload, chạy node scripts/build-direct.mjs rồi triển khai dist (có _worker.js).
Giữ GEMINI_API_KEY dạng Secret. Các GEMINI_*_MODEL và GEMINI_*_FALLBACK_MODEL dạng Text, dự phòng ngăn cách dấu phẩy, tối đa 3 model tổng cộng; none tắt dự phòng. Không dùng model Live, TTS, embedding hay tạo ảnh.
Trong Cài đặt AI, tải cấu hình V7.4, xem danh sách model hỗ trợ generateContent từ API thực tế, kiểm thử độc lập từng model. Kiểm thử PDF và OCR có đầu vào thật. Chỉ dùng model đã xác thực; danh sách model chưa đảm bảo khả năng xử lý mọi loại dữ liệu.
Fallback 404/408/429/500/502/503/504 hoặc lỗi mạng; không retry 400/401/403. Chia ngân sách thời gian theo số model. Cooldown 15 giây cho 5xx trong cùng Worker isolate; không phải bộ đếm phân tán. Trả 424 JSON cho lỗi Gemini không phải quota, kèm upstreamStatus/upstreamCode và danh sách lượt gọi; không trả trực tiếp 502 cho lỗi Gemini. Nhật ký không chứa key hay nội dung câu.
## Nhập offline
Trong Question Studio → Nhập TeX / Word, tải mẫu và danh mục hiện tại cho ChatGPT, cùng prompt. Gửi chúng và nguồn đề cho ChatGPT để tạo file có metadata từng câu.
Không cần chọn lộ trình hay bài ở form nếu metadata đầy đủ. Dữ liệu mỗi câu đối chiếu đường dẫn khớp chính xác (NFC), không tạo danh mục mới, không cần UUID trong file. Metadata được ưu tiên hơn lựa chọn mặc định của form. Nếu đường dẫn không khớp hoặc trùng, chọn lại ở preview. Nếu metadata sai JSON hoặc type không khớp nội dung, câu lỗi không được nhập.
Tệp có metadata không tự gọi Gemini khi xem trước; có thể bấm gợi ý thủ công cho câu còn thiếu. Tệp cũ vẫn dùng luồng cũ. Xem trước và xác nhận lưu trước khi ghi Supabase. Chú ý hình và công thức OMML cần kiểm tra thủ công.
Mẫu hỗ trợ mc, tf, short, essay; SAT chỉ mc/short. Word dùng LaTeX dạng plain text, TeX dùng % TMATH ngay trong ex. Phân loại không phải đảm bảo đúng chuyên môn; giáo viên rà soát.
## Giới hạn
Chưa có dữ liệu thực tế/API key của anh để thử trực tiếp Gemini. Kiểm thử bằng phản hồi giả lập. V7.4 chưa có hàng đợi lưu trên server, thống kê token bền vững, tự chia PDF hoặc retry backoff nhiều lượt cho cùng model; tiếp tục chia PDF thủ công 5 MB/30 câu và dùng cache phân loại sẵn có.
