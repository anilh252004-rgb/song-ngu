# PROGRESS.md – Nhật ký tiến độ

Ghi mới nhất ở trên cùng. Mỗi mục gồm: ngày, agent, việc đã làm, file thay đổi, cách kiểm tra, vấn đề còn lại.

## 10/12/2026 – Antigravity (P1, việc 3)
**Đã làm**
- Viết `tools/kiem_tra_du_lieu.py` (Python thuần, chạy bằng `python tools/kiem_tra_du_lieu.py`): kiểm số cột và ô trống của mọi TSV, trùng từ, mọi từ Trung/Anh có ví dụ (soạn tay hoặc trong `data/data.js`), chữ Hán nào cũng có nghĩa Hán Việt và số âm khớp số chữ.
- Chưa làm: 2 việc P1 còn lại (thử micro thật trên Edge/Chrome, máy tính + Android; rà giao diện 375px). Hai việc này cần thiết bị và micro thật.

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
