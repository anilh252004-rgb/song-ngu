# Song Ngữ – web học tiếng Anh B1 + tiếng Trung sơ cấp

**Học online:** https://anilh252004-rgb.github.io/song-ngu/ (dùng được trên điện thoại, máy tính bảng, máy tính).

Web tĩnh (HTML/CSS/JS thuần, không cần cài đặt). Mở `index.html` bằng **Microsoft Edge** hoặc Chrome là học được ngay.
Edge có sẵn giọng đọc tiếng Trung tự nhiên (Xiaoxiao), nên ưu tiên dùng Edge.

## Tính năng
| Trang | Học gì |
|---|---|
| Thẻ từ | 211 từ tiếng Anh (IPA, cấp CEFR) + 340 từ tiếng Trung HSK 1–2 và thu mua/logistics (pinyin, **Hán Việt**). Lặp lại ngắt quãng (SM-2), 3 kiểu: Từ→Nghĩa, Nghĩa→Từ, Nghe→Nghĩa |
| Đọc song ngữ | 1.273 câu Anh–Trung–Việt (Tatoeba), chia HSK1 / HSK2 / Nâng cao, bấm từ để tra |
| Luyện nghe | Chép chính tả tiếng Anh, nghe hiểu tiếng Trung, sắp xếp câu Anh/Trung |
| Luyện nói | Shadowing + chấm điểm phát âm bằng nhận dạng giọng nói (Chrome/Edge) |
| Thanh điệu | Nghe và đoán thanh 1–4, so sánh với thanh tiếng Việt |
| Mẫu câu | 42 câu 3 thứ tiếng: chào hỏi, phỏng vấn, thu mua, logistics |

Tiến độ lưu trong trình duyệt (localStorage). Vào **Cài đặt → Xuất file** để sao lưu.

## Thêm từ / câu mới
1. Sửa file trong `nguon-du-lieu/` (cột cách nhau bằng phím TAB):
   - `zh_tu_vung.tsv`: chữ Hán, pinyin, Hán Việt, nghĩa, bộ
   - `en_tu_vung.tsv`: từ, loại từ, nghĩa, bộ
   - `mau_cau.tsv`: chủ đề, câu Anh, câu Trung, câu Việt
   - `vi_du_bo_sung.tsv`: câu ví dụ tự soạn
2. Lần đầu: chạy `tools\tai_du_lieu.ps1` để tải dữ liệu gốc.
3. Chạy `python tools\build_data.py` để tạo lại `data/data.js`.

## Nguồn dữ liệu
- Tatoeba (CC-BY 2.0 FR), qua manythings.org/anki
- CC-CEDICT (CC BY-SA 4.0)
- ipa-dict (MIT), CEFR-J Wordlist 1.5
- Nghĩa tiếng Việt, Hán Việt, mẫu câu chuyên ngành: soạn tay
