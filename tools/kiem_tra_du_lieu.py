"""Kiểm tra dữ liệu soạn tay trong nguon-du-lieu/ (không cần npm, không cần thư viện ngoài).

Cách chạy (tại thư mục D:\\Language):
    python tools/kiem_tra_du_lieu.py

Kiểm tra:
  1. Đúng số cột ở từng dòng của mọi file TSV, không có ô trống.
  2. Không trùng từ (tiếng Trung, tiếng Anh, từ hình ảnh, mẫu câu, mã hội thoại, ví dụ, chữ Hán Việt).
  3. Mọi từ tiếng Trung và tiếng Anh đều có ví dụ (ví dụ soạn tay, hoặc ví dụ đã sinh trong data/data.js).
  4. Mọi chữ Hán trong từ vựng và từ hình ảnh đều có nghĩa Hán Việt trong han_viet_chu.tsv,
     và số âm Hán Việt khớp số chữ.
Mã thoát: 0 nếu không có lỗi, 1 nếu có lỗi. Cảnh báo (!) không làm đổi mã thoát.
"""
import io
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "nguon-du-lieu"
DATA_JS = ROOT / "data" / "data.js"

errors = []
warnings = []


def err(msg):
    errors.append(msg)


def warn(msg):
    warnings.append(msg)


def read_rows(name):
    """Trả về [(số dòng, [các cột])] bỏ qua dòng trống và dòng chú thích (#)."""
    path = SRC / name
    if not path.exists():
        err(f"{name}: không tìm thấy file")
        return []
    rows = []
    text = path.read_text(encoding="utf-8-sig")
    for no, line in enumerate(text.splitlines(), 1):
        if not line.strip() or line.startswith("#"):
            continue
        rows.append((no, [x.strip() for x in line.split("\t")]))
    return rows


def check_cols(name, rows, ncol, allow_empty=()):
    """Kiểm tra đúng số cột và không có ô trống. Trả về các dòng hợp lệ."""
    good = []
    for no, f in rows:
        if len(f) != ncol:
            err(f"{name}:{no}: có {len(f)} cột, cần đúng {ncol} cột -> {f[0] if f else ''}")
            continue
        empty = [i + 1 for i, x in enumerate(f) if not x and i not in allow_empty]
        if empty:
            err(f"{name}:{no}: ô trống ở cột {empty} -> {f[0]}")
            continue
        good.append((no, f))
    return good


def check_dup(name, keyed, label):
    """keyed: [(số dòng, khóa)]. Báo lỗi khi khóa lặp lại."""
    seen = {}
    for no, k in keyed:
        if k in seen:
            err(f"{name}:{no}: trùng {label} \"{k}\" (đã có ở dòng {seen[k]})")
        else:
            seen[k] = no


# ------------------------------------------------------------------ đọc
zh_rows = check_cols("zh_tu_vung.tsv", read_rows("zh_tu_vung.tsv"), 5)
en_rows = check_cols("en_tu_vung.tsv", read_rows("en_tu_vung.tsv"), 4)
ph_rows = check_cols("mau_cau.tsv", read_rows("mau_cau.tsv"), 4)
ex_rows = check_cols("vi_du_bo_sung.tsv", read_rows("vi_du_bo_sung.tsv"), 4)
hv_rows = check_cols("han_viet_chu.tsv", read_rows("han_viet_chu.tsv"), 3)
note_rows = check_cols("ghi_chu_han_viet.tsv", read_rows("ghi_chu_han_viet.tsv"), 3)
pic_rows = check_cols("tu_hinh_anh.tsv", read_rows("tu_hinh_anh.tsv"), 7)

# hoi_thoai.tsv: dòng D có 8 cột, dòng A/B/K có 4 cột
dlg_rows = []
dlg_ids = []
cur = None
for no, f in read_rows("hoi_thoai.tsv"):
    kind = f[0]
    if kind == "D":
        if len(f) != 8:
            err(f"hoi_thoai.tsv:{no}: dòng D có {len(f)} cột, cần đúng 8")
            continue
        if "" in f:
            err(f"hoi_thoai.tsv:{no}: dòng D có ô trống ({f[1]})")
        if f[7] not in ("m", "f"):
            err(f"hoi_thoai.tsv:{no}: giới tính vai B phải là m hoặc f, đang là \"{f[7]}\"")
        dlg_ids.append((no, f[1]))
        cur = {"id": f[1], "line": no, "lines": 0}
        dlg_rows.append(cur)
    elif kind in ("A", "B", "K"):
        if cur is None:
            err(f"hoi_thoai.tsv:{no}: dòng {kind} nằm trước dòng D đầu tiên")
            continue
        if len(f) != 4:
            err(f"hoi_thoai.tsv:{no}: dòng {kind} có {len(f)} cột, cần đúng 4 ({cur['id']})")
            continue
        if "" in f:
            err(f"hoi_thoai.tsv:{no}: dòng {kind} có ô trống ({cur['id']})")
        if kind in ("A", "B"):
            cur["lines"] += 1
    else:
        err(f"hoi_thoai.tsv:{no}: loại dòng lạ \"{kind}\" (chỉ có D, A, B, K)")
for d in dlg_rows:
    if d["lines"] == 0:
        err(f"hoi_thoai.tsv:{d['line']}: hội thoại {d['id']} không có câu thoại nào")

# ------------------------------------------------------------------ trùng lặp
check_dup("zh_tu_vung.tsv", [(no, f[0].replace(" ", "")) for no, f in zh_rows], "từ")
check_dup("en_tu_vung.tsv", [(no, f[0].lower()) for no, f in en_rows], "từ")
check_dup("mau_cau.tsv", [(no, f[1].lower()) for no, f in ph_rows], "câu tiếng Anh")
check_dup("tu_hinh_anh.tsv", [(no, f[1].lower()) for no, f in pic_rows], "từ tiếng Anh")
check_dup("tu_hinh_anh.tsv", [(no, f[2].replace(" ", "")) for no, f in pic_rows], "từ tiếng Trung")
check_dup("hoi_thoai.tsv", dlg_ids, "mã hội thoại")
check_dup("vi_du_bo_sung.tsv", [(no, (f[0], f[1], f[2])) for no, f in ex_rows], "ví dụ")
check_dup("han_viet_chu.tsv", [(no, (f[0], f[1].lower(), f[2])) for no, f in hv_rows], "chữ-âm-nghĩa")
check_dup("ghi_chu_han_viet.tsv", [(no, f[0]) for no, f in note_rows], "từ")

# ------------------------------------------------------------------ giá trị hợp lệ
for no, f in note_rows:
    if f[1] not in ("bay", "luuy"):
        err(f"ghi_chu_han_viet.tsv:{no}: loại \"{f[1]}\" phải là bay hoặc luuy ({f[0]})")
for no, f in ex_rows:
    if f[0] not in ("en", "zh"):
        err(f"vi_du_bo_sung.tsv:{no}: ngôn ngữ \"{f[0]}\" phải là en hoặc zh")

# ------------------------------------------------------------------ ví dụ
zh_words = {f[0].replace(" ", "") for _, f in zh_rows}
en_words = {f[0] for _, f in en_rows}
en_lower = {w.lower(): w for w in en_words}

manual = defaultdict(int)
for no, f in ex_rows:
    lang, w = f[0], f[1].replace(" ", "") if f[0] == "zh" else f[1]
    manual[(lang, w)] += 1
    if lang == "zh" and w not in zh_words:
        warn(f"vi_du_bo_sung.tsv:{no}: từ \"{w}\" không có trong zh_tu_vung.tsv")
    if lang == "en" and w not in en_words:
        warn(f"vi_du_bo_sung.tsv:{no}: từ \"{w}\" không có trong en_tu_vung.tsv")
    if lang == "zh" and w not in f[2]:
        warn(f"vi_du_bo_sung.tsv:{no}: câu ví dụ không chứa từ \"{w}\"")
    if lang == "en" and w.lower().split(" ")[0][:4] not in f[2].lower():
        warn(f"vi_du_bo_sung.tsv:{no}: câu ví dụ có vẻ không chứa từ \"{w}\"")

generated = {"zh": {}, "en": {}}
if DATA_JS.exists():
    try:
        raw = DATA_JS.read_text(encoding="utf-8")
        data = json.loads(raw[raw.index("=") + 1:].rstrip().rstrip(";"))
        generated["zh"] = {v["w"]: len(v["ex"]) for v in data["zhVocab"]}
        generated["en"] = {v["w"]: len(v["ex"]) for v in data["enVocab"]}
    except Exception as e:  # noqa: BLE001
        warn(f"data/data.js: không đọc được ({e}); chỉ kiểm ví dụ soạn tay")
else:
    warn("Chưa có data/data.js; chỉ kiểm ví dụ soạn tay (chạy tools/build_data.py trước để kiểm đầy đủ)")

missing_zh, missing_en = [], []
for w in sorted(zh_words):
    if not manual.get(("zh", w)) and not generated["zh"].get(w):
        missing_zh.append(w)
for w in sorted(en_words):
    if not manual.get(("en", w)) and not generated["en"].get(w):
        missing_en.append(w)
for w in missing_zh:
    err(f"Từ tiếng Trung không có ví dụ: {w}")
for w in missing_en:
    err(f"Từ tiếng Anh không có ví dụ: {w}")
if (generated["zh"] or generated["en"]):
    stale = [w for w in zh_words if w not in generated["zh"]] + [w for w in en_words if w not in generated["en"]]
    if stale:
        warn(f"data/data.js cũ hơn nguồn ({len(stale)} từ chưa có). Hãy chạy tools/build_data.py")

# ------------------------------------------------------------------ Hán Việt
hv_by_char = defaultdict(set)
for _, f in hv_rows:
    hv_by_char[f[0]].add(f[1].lower())


def check_hv(name, rows, col_word, col_hv):
    for no, f in rows:
        word = f[col_word].replace(" ", "")
        hvs = f[col_hv].lower().split()
        if len(hvs) != len(word):
            err(f"{name}:{no}: \"{word}\" có {len(word)} chữ nhưng {len(hvs)} âm Hán Việt ({f[col_hv]})")
            continue
        for c, h in zip(word, hvs):
            if c not in hv_by_char:
                err(f"{name}:{no}: chữ {c} (trong {word}) chưa có nghĩa Hán Việt trong han_viet_chu.tsv")
            elif h not in hv_by_char[c]:
                err(f"{name}:{no}: chữ {c} (trong {word}) chưa có âm \"{h}\" trong han_viet_chu.tsv")


check_hv("zh_tu_vung.tsv", zh_rows, 0, 2)
check_hv("tu_hinh_anh.tsv", pic_rows, 2, 4)

# ------------------------------------------------------------------ kết quả
print("Kiểm tra dữ liệu nguon-du-lieu/")
print(f"  Từ tiếng Trung: {len(zh_rows)} | Từ tiếng Anh: {len(en_rows)} | Mẫu câu: {len(ph_rows)} | "
      f"Từ hình ảnh: {len(pic_rows)} | Hội thoại: {len(dlg_rows)} | Ví dụ soạn tay: {len(ex_rows)} | "
      f"Chữ Hán Việt: {len(hv_by_char)}")
for w in warnings:
    print("  ! " + w)
for e in errors:
    print("  LỖI " + e)
if errors:
    cnt = Counter(e.split(":")[0].split(" ")[0] for e in errors)
    print(f"\nKHÔNG ĐẠT: {len(errors)} lỗi, {len(warnings)} cảnh báo.")
    sys.exit(1)
print(f"\nĐẠT: 0 lỗi, {len(warnings)} cảnh báo.")
