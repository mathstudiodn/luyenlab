# Kiểm thử bài giao

## Mốc hiệu năng trước thay đổi

Lighthouse 12.8.2 đo một lần trên https://tmath.id.vn/ ở chế độ điện thoại, mạng mô phỏng 1.638,4 Kbps, RTT 150 ms và CPU chậm 4 lần. Tệp học sinh được tải là `student.4bd5656eed1ecfda.js` sau PR #20. Đây là trang chủ công khai. Kết quả không đại diện cho màn hình làm bài đã đăng nhập.

| Chỉ số | Giá trị |
|---|---:|
| Hiệu năng | 89/100 |
| FCP | 2,0 giây |
| LCP | 2,9 giây |
| TBT | 210 ms |
| CLS | 0,021 |

Sau khi triển khai, chạy lại cùng cấu hình và so sánh trung vị nhiều lần chạy.

```sh
npx --yes lighthouse@12.8.2 https://tmath.id.vn/ --only-categories=performance --output=json --output-path=./lighthouse-mobile.json
```

## Dung lượng mã JavaScript

Đo tệp sau build bằng gzip của Node.js. Gói học sinh giảm từ 107.076 xuống 79.098 byte. Gói đọc lịch sử, phân tích kỹ năng và kế hoạch tuần tải riêng khi cần, 11.054 byte. Phần đo thời gian và lưu ngoại tuyến hoạt động ngay từ câu đầu tiên. Kiểm tra lại bằng `node tests/budget.cjs`.

## Kịch bản hồi quy

Chạy `npm run build`, `npm test` và `npm run test:browser`. Kịch bản trong `tests/assignment-browser.js` dùng phản hồi máy chủ mô phỏng và thiết bị 390 × 844.

- SAT có hai phần ngắn để phát hiện lỗi chỉ số cố định 22 câu. Kiểm tra bản đồ, đánh dấu, ảnh, bảng công thức, nút máy tính, bản nháp, nhật ký, chuyển sang phần tiếp theo và tự nộp. Kiểm thử máy tính trong bộ thử chung dùng API Desmos mô phỏng.
- THPT kiểm tra Đúng/Sai, bài tự luận và liên kết Drive, rời bài rồi mở lại, đối chiếu nội dung gửi chấm.
- Kiểm thử SQL độc lập kiểm tra giới hạn thời gian, khóa phần thi, câu thử nghiệm và chấm điểm. Trình duyệt không tạo lượt làm trên cơ sở dữ liệu thật.
