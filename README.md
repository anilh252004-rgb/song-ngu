# Song Ngữ – web học tiếng Anh B1 + tiếng Trung sơ cấp

**Học online:** https://anilh252004-rgb.github.io/song-ngu/ (dùng được trên điện thoại, máy tính bảng, máy tính).

Web tĩnh (HTML/CSS/JS thuần, không cần cài đặt). Mở `index.html` bằng **Microsoft Edge** hoặc Chrome là học được ngay.
Edge có sẵn giọng đọc tiếng Trung tự nhiên (Xiaoxiao), nên ưu tiên dùng Edge.

## Tính năng
| Trang | Học gì |
|---|---|
| Thẻ từ | 347 từ tiếng Anh (thêm bộ XNK – Vận tải & chứng từ, Đàm phán & bán hàng, Kinh doanh & thị trường) (IPA, cấp CEFR) + 418 từ tiếng Trung HSK 1–2 và thu mua/logistics (pinyin, **Hán Việt**). Lặp lại ngắt quãng (SM-2), 4 kiểu: Từ→Nghĩa, Nghĩa→Từ, Nghe→Nghĩa, Hán Việt→Chữ Hán. Mặt sau thẻ có **chiết tự Hán Việt** (飞机 = phi "bay" + cơ "máy") và cảnh báo bẫy Hán Việt |
| Đọc song ngữ | 1.273 câu Anh–Trung–Việt (Tatoeba), chia HSK1 / HSK2 / Nâng cao, bấm từ để tra |
| Hội thoại & Shadowing | 32 hội thoại công việc (hậu mãi, kiểm kê kho, giao trễ, ESG, phỏng vấn Buyer, đánh giá nhà máy, mời thầu, Incoterms, phá bế tắc, giám sát xếp hàng, bồi thường bảo hiểm, mô tả biểu đồ, kênh phân phối, ra mắt sản phẩm, gặp NCC, hỏi giá, đàm phán, đặt hàng, booking tàu, chứng từ, hải quan, khiếu nại, thanh toán, báo cáo KPI, thuyết trình) Anh + Trung, mỗi vai một giọng. 3 chế độ: Nghe & hiểu, Shadowing (khoảng lặng tự động, lặp, che chữ), Nhập vai có chấm điểm. Kèm mẫu câu then chốt |
| Bài tập | Đoán nghĩa qua Hán Việt, ghép câu, dịch Việt→Anh/Trung, hiểu câu, điền từ theo chủ đề, **ghép thuật ngữ – nghĩa**, **luyện đề dạng HSK 2** (đề tự sinh) |
| Học qua hình ảnh | 113 từ có hình, học cùng lúc Anh + Trung: xem thẻ, nhìn hình chọn từ, nghe chọn hình, gõ từ |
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
   - `han_viet_chu.tsv`: nghĩa gốc từng chữ theo âm Hán Việt
   - `ghi_chu_han_viet.tsv`: ghi chú bẫy Hán Việt / lưu ý
   - `hoi_thoai.tsv`: hội thoại mẫu (dòng D = thông tin bài, A/B = lời thoại, K = mẫu câu then chốt)
   - `tu_hinh_anh.tsv`: từ vựng hình ảnh (emoji, Anh, Trung, pinyin, Hán Việt, nghĩa, chủ đề)
2. Lần đầu: chạy `tools\tai_du_lieu.ps1` để tải dữ liệu gốc.
3. Chạy `python tools\build_data.py` để tạo lại `data/data.js`.
4. Chạy `python tools\tao_am_thanh.py` và `python tools\tao_am_thanh_hoi_thoai.py` để tạo âm thanh còn thiếu (cần `edge-tts`).

## Nguồn dữ liệu
- Tatoeba (CC-BY 2.0 FR), qua manythings.org/anki
- CC-CEDICT (CC BY-SA 4.0)
- ipa-dict (MIT), CEFR-J Wordlist 1.5
- Nghĩa tiếng Việt, Hán Việt, mẫu câu và hội thoại chuyên ngành: soạn tay (hội thoại tự viết, không chép từ sách)
- Giọng đọc: Microsoft Edge TTS (edge-tts)
