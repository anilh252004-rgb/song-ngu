# PROGRESS.md – Nhật ký tiến độ

Ghi mới nhất ở trên cùng. Mỗi mục gồm: ngày, agent, việc đã làm, file thay đổi, cách kiểm tra, vấn đề còn lại.

## 10/12/2026 – Claude Code điều phối + Antigravity (P1, P2)
**Đã làm**
- Antigravity soạn 5 hội thoại d28–d32 (hậu mãi, kiểm kê kho, giao trễ nội địa, ESG, phỏng vấn Buyer – nhóm mới "10. Phỏng vấn xin việc") và 52 từ tiếng Trung kho bãi / chứng từ (+52 câu ví dụ, +36 chữ Hán Việt). Claude rà nội dung, lọc trùng, chép vào `nguon-du-lieu/`.
- Claude: bỏ dòng trùng 件 trong `han_viet_chu.tsv` (lỗi do script của Antigravity phát hiện); rà giao diện 375px (Bài tập – Ghép thuật ngữ, Hội thoại danh sách + chi tiết, Học qua hình ảnh): không tràn ngang.
- Tạo lại `data/data.js`, âm thanh (audio/zh, audio/dlg), `data/strokes.js`; `?v=8`.

**Kiểm tra**
- `python tools/kiem_tra_du_lieu.py`: ĐẠT 0 lỗi, 0 cảnh báo. 418 từ Trung, 32 hội thoại. Máy chủ thử: không lỗi console.

**Vấn đề còn lại**
- Antigravity chạy headless bị chặn quyền `write_file`, `--mode auto` không có với tài khoản → tạm thời chỉ dùng để soạn văn bản.
- Chưa thử micro thật.

## 10/12/2026 – Antigravity (P1, việc 3)
**Đã làm**
- Viết `tools/kiem_tra_du_lieu.py` (Python thuần, chạy bằng `python tools/kiem_tra_du_lieu.py`): kiểm số cột và ô trống của mọi TSV, trùng từ, mọi từ Trung/Anh có ví dụ (soạn tay hoặc trong `data/data.js`), chữ Hán nào cũng có nghĩa Hán Việt và số âm khớp số chữ.
- Chưa làm: việc thử micro thật trên Edge/Chrome (máy tính + Android), cần thiết bị và micro thật.
- Rà 375px làm dở, bằng Chrome ẩn (headless) chụp ảnh trong khung 375px: Hội thoại và Bài tập (tab Đoán nghĩa qua Hán Việt, thanh tab Ghép thuật ngữ) không tràn ngang, chữ không bị cắt. Thanh menu dưới cuộn ngang, mục \"Học qua hình ảnh\" bị cắt nửa chữ (có thể là thiết kế). Trang Học qua hình ảnh ảnh chụp bị trống do chưa kịp tải, chưa xác nhận được. Chưa đủ để đánh dấu xong; chưa kiểm tra bài Ghép thuật ngữ sau khi bấm vào.

**Kiểm tra**
- Chạy script: phát hiện 1 lỗi dữ liệu thật: `han_viet_chu.tsv` dòng 433 trùng hệt dòng 235 (件 – kiện – cái, kiện). Chưa sửa, chờ chủ dự án đồng ý.
- Không sửa dữ liệu, không commit, không deploy.

## 10/12/2026 – Claude Code
**Đã làm**
- Tạo bộ file điều phối: AGENTS.md, ROADMAP.md, RESEARCH.md, TASKS.md, PROGRESS.md.
- Thẻ chiết tự từng chữ Hán chỉ hiện chữ Hán và pinyin. Bỏ dòng gợi ý âm Hán Việt trong bài "Đoán nghĩa" (commit 964238f, 7af3d5d).
- Thêm 9 hội thoại (d19–d27), 70 từ tiếng Anh, 9 từ tiếng Trung, bài "Ghép thuật ngữ" và bộ lọc chủ đề cho "Điền từ" (commit e48d621).

**Quyết định kỹ thuật**
- Thẻ từng chữ dùng hàm chung `charTilesHTML(w, py)` trong `assets/app.js`. Khung nhận xét sau khi trả lời vẫn giữ phần giải nghĩa Hán Việt để ôn tập.
- Chống cache bằng `?v=7` trong `index.html`.

**Kiểm tra**
- `node --check assets/app.js` đạt. Đã thử trên máy chủ thử ở cổng 8765, không có lỗi console. GitHub Pages đã phục vụ `?v=7`.

**Vấn đề còn lại**
- Chưa thử chấm điểm phát âm bằng micro thật.
- Chưa có kiểm thử tự động.
- Điều khoản phân phối lại MP3 tạo bằng edge-tts chưa được xác minh.
