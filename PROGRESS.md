# PROGRESS.md – Nhật ký tiến độ

Ghi mới nhất ở trên cùng. Mỗi mục gồm: ngày, agent, việc đã làm, file thay đổi, cách kiểm tra, vấn đề còn lại.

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
