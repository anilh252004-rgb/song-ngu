"""Tải dữ liệu thứ tự nét (hanzi-writer-data, giấy phép Arphic Public License) cho mọi chữ Hán
trong bộ từ vựng, gộp thành data/strokes.js để trang Tập viết dùng được cả khi mở file trực tiếp.

Chạy: python tools\\tai_net_chu.py
"""
import json, sys, io, urllib.request, urllib.parse
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
raw = (ROOT / "data" / "data.js").read_text(encoding="utf-8")
D = json.loads(raw[raw.index("=") + 1:].rstrip().rstrip(";"))
chars = sorted({c for v in D["zhVocab"] for c in v["w"] if "一" <= c <= "鿿"})
print("Số chữ cần tải:", len(chars))

URL = "https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1/{}.json"


def get(c):
    try:
        req = urllib.request.Request(URL.format(urllib.parse.quote(c)), headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=30) as r:
            d = json.loads(r.read().decode("utf-8"))
        return c, {"strokes": d["strokes"], "medians": d["medians"], "radStrokes": d.get("radStrokes", [])}
    except Exception as e:
        return c, None


with ThreadPoolExecutor(12) as ex:
    res = dict(ex.map(get, chars))
miss = [c for c, v in res.items() if not v]
data = {c: v for c, v in res.items() if v}
out = ROOT / "data" / "strokes.js"
out.write_text("window.STROKES=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";", encoding="utf-8")
print(f"Đã ghi {out} ({out.stat().st_size // 1024} KB), thiếu: {''.join(miss) or 'không'}")
