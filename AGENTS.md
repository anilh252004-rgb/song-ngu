# AGENTS.md – Hướng dẫn chung cho các AI agent

Áp dụng cho mọi agent làm việc trong repo này (Claude Code, Antigravity, Codex…).
Đọc file này trước, sau đó đọc `TASKS.md` và `PROGRESS.md`.

## Dự án
- **Song Ngữ**: web học tiếng Anh (trình độ B1) và tiếng Trung (HSK 1–2) cho người Việt, có thêm từ vựng thu mua, logistics và xuất nhập khẩu.
- Web tĩnh dùng HTML/CSS/JS thuần, **không có bước build JS, không dùng framework, không dùng npm**.
- Bản online chạy trên GitHub Pages, branch `main`. **Repo công khai.**

## Cấu trúc
| Đường dẫn | Vai trò |
|---|---|
| `index.html` | Khung trang, menu. Asset dùng chuỗi chống cache `?v=N` |
| `assets/app.js` | Toàn bộ logic: router hash `ROUTES[path](params)`, trạng thái `S` lưu trong localStorage `songngu.v1` |
| `assets/app.css` | Giao diện, hỗ trợ sáng và tối |
| `assets/vendor/hanzi-writer.min.js` | Thư viện viết chữ Hán (MIT) |
| `nguon-du-lieu/*.tsv` | **Nguồn dữ liệu soạn tay**, chỉ sửa ở đây |
| `data/data.js`, `data/strokes.js` | **File sinh tự động**, không sửa tay |
| `audio/zh/`, `audio/dlg/` | MP3 sinh bằng edge-tts. Tên file là `fnv1a(text)` hoặc `fnv1a(voice + "|" + text)` |
| `tools/` | Script Python tạo dữ liệu, âm thanh, nét chữ. `tools/raw/` bị gitignore |

## Quy trình sửa dữ liệu
1. Sửa TSV trong `nguon-du-lieu/`. Cột cách nhau bằng TAB, file mã hóa UTF-8.
2. Chạy `python tools/build_data.py`. Phải hết các cảnh báo "không có ví dụ" và "Chữ thiếu nghĩa".
3. Có câu hoặc từ tiếng Trung mới thì chạy `python tools/tao_am_thanh.py`. Có hội thoại mới thì chạy thêm `python tools/tao_am_thanh_hoi_thoai.py`.
4. Có chữ Hán mới thì chạy `python tools/tai_net_chu.py`.
5. Sửa JS hoặc CSS thì tăng `?v=N` trong `index.html`.
6. Chạy `node --check assets/app.js`, rồi thử trên máy chủ thử (`.claude/launch.json`, cổng 8765).

## Quy tắc bắt buộc
- **Bản quyền:** không chép câu, hội thoại, bài tập hay âm thanh từ sách có bản quyền (Oxford, Cambridge, giáo trình HSK, Scribd…). Sách chỉ dùng để tham khảo **chủ đề**; mọi nội dung đều phải tự viết. Chỉ tải tài nguyên có giấy phép mở đã ghi trong `RESEARCH.md`.
- **Riêng tư:** không đưa tên, email, số điện thoại hay bất kỳ thông tin cá nhân nào vào code, dữ liệu hoặc commit.
- **Không xóa hoặc ghi đè** file của người dùng, và **không deploy** (push lên `main`) nếu chủ dự án chưa đồng ý.
- Không đổi kiến trúc: không thêm framework hay bước build, và giữ dữ liệu ở dạng TSV, sinh ra `data.js`.
- Giữ tương thích với localStorage `songngu.v1`, vì tiến độ học của người dùng nằm ở đó.
- Giao diện và nội dung viết bằng tiếng Việt. Thuật ngữ thì ghi kèm tiếng Anh.
- Commit nhỏ, mỗi việc một commit (git checkpoint). Cuối commit ghi dòng Co-Authored-By của agent.

## Sau mỗi việc
- Cập nhật `PROGRESS.md`: đã làm gì, file nào thay đổi, kiểm tra ra sao, còn vướng gì.
- Đánh dấu trạng thái trong `TASKS.md`.
- Việc có rủi ro cao (đổi cấu trúc `S`, xóa dữ liệu, đổi định dạng TSV) phải chờ duyệt trước khi làm.
