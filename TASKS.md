# TASKS.md – Danh sách việc

Trạng thái: `[ ]` chưa làm · `[~]` đang làm · `[x]` xong · `[?]` cần chủ dự án quyết.
Mức ưu tiên: **P1** cao nhất, P3 thấp nhất. Việc ghi "rủi ro cao" phải chờ duyệt trước khi làm.

## P1 – Kiểm thử những gì đã có
- [ ] Thử chấm điểm phát âm (Luyện nói, Nhập vai) bằng micro thật trên Edge và Chrome, ở cả máy tính lẫn điện thoại Android. Ghi kết quả vào PROGRESS.md.
- [x] Rà giao diện trên màn hình 375px cho các trang: Hội thoại, Bài tập (Ghép thuật ngữ), Học qua hình ảnh.
- [x] Viết một script kiểm tra tự động (Python, không cần npm) cho `nguon-du-lieu/`: đúng số cột, không trùng từ, từ nào cũng có ví dụ, chữ Hán nào cũng có nghĩa Hán Việt. Chạy được bằng `python tools/kiem_tra_du_lieu.py`.

## P2 – Nội dung
- [x] Thêm 5 hội thoại mới: hậu mãi và bảo hành, kiểm kê kho, giao hàng trễ cho khách nội địa, báo cáo ESG, phỏng vấn xin việc vị trí Buyer. Nội dung tự viết.
- [x] Bổ sung khoảng 50 từ tiếng Trung theo chủ đề kho bãi và chứng từ, kèm Hán Việt và ví dụ tự viết.
- [?] Có mở rộng lên HSK 3 không, và dùng nguồn danh sách từ nào (xem RESEARCH.md, mục "Câu hỏi mở").

## P3 – Tính năng
- [?] Chế độ dùng khi mất mạng (PWA). **Rủi ro cao:** service worker có thể lưu cache bản cũ, nên chờ duyệt.
- [ ] Trang thống kê tiến độ theo chủ đề, đọc từ `S.stats` và `S.cards` có sẵn. Không đổi cấu trúc dữ liệu.
- [?] Kiểm tra điều khoản edge-tts (RESEARCH.md, mục "Câu hỏi mở").
- [?] Cho Antigravity quyền ghi file khi chạy từ dòng lệnh (cần chủ dự án duyệt việc thêm allow-rule `write_file` trong settings của Antigravity). Hiện Antigravity chỉ soạn nội dung dạng văn bản, Claude chép vào file.
