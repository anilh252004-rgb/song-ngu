"""Tạo file MP3 tiếng Trung (giọng Microsoft Xiaoxiao) cho mọi từ và câu trong data/data.js.

Cần: python -m pip install --user edge-tts
Chạy:  python tools\\tao_am_thanh.py      (chỉ tạo file còn thiếu, chạy lại bao nhiêu lần cũng được)
Tên file = mã băm FNV-1a 32 bit của câu (UTF-8); assets/app.js tính cùng mã này để tìm file.
"""
import asyncio, json, sys, io
from pathlib import Path
import edge_tts

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "audio" / "zh"
VOICE = "zh-CN-XiaoxiaoNeural"


def fnv1a(text):
    h = 0x811C9DC5
    for b in text.encode("utf-8"):
        h ^= b
        h = (h * 0x01000193) & 0xFFFFFFFF
    return f"{h:08x}"


raw = (ROOT / "data" / "data.js").read_text(encoding="utf-8")
D = json.loads(raw[raw.index("=") + 1:].rstrip().rstrip(";"))
join = lambda toks: "".join(t[0] for t in toks)

texts = set()
for v in D["zhVocab"]:
    texts.add(v["w"])
    texts.update(join(x["zh"]) for x in v["ex"])
texts.update(join(s["zh"]) for s in D["reading"])
texts.update(join(p["zh"]) for p in D["phrases"])
texts.update(D["dict"].keys())
for p in D.get("pictures", []):
    texts.add(p["zh"])
    texts.add(f"这是{p['zh']}。")  # câu nghe ở phần Luyện đề HSK 2
for d in D.get("dialogues", []):
    texts.update(join(k["zh"]) for k in d["keys"])  # mẫu câu then chốt
texts.add("你好，很高兴认识你。")  # câu thử giọng ở trang Cài đặt
texts = sorted(t for t in texts if t.strip())

names = {}
for t in texts:
    h = fnv1a(t)
    if h in names and names[h] != t:
        sys.exit(f"Trùng mã băm: {t} / {names[h]}")
    names[h] = t

OUT.mkdir(parents=True, exist_ok=True)
todo = [(h, t) for h, t in names.items() if not (OUT / f"{h}.mp3").exists()]
print(f"Tổng {len(names)} câu/từ, cần tạo {len(todo)} file")

done = 0
fail = []


async def one(sem, h, t):
    global done
    async with sem:
        for attempt in range(3):
            try:
                await edge_tts.Communicate(t, VOICE).save(str(OUT / f"{h}.mp3"))
                break
            except Exception as e:
                if attempt == 2:
                    fail.append((t, str(e)))
                await asyncio.sleep(2)
        done += 1
        if done % 200 == 0:
            print(f"  {done}/{len(todo)}", flush=True)


async def main():
    sem = asyncio.Semaphore(8)
    await asyncio.gather(*(one(sem, h, t) for h, t in todo))

asyncio.run(main())
size = sum(f.stat().st_size for f in OUT.glob("*.mp3")) // 1024 // 1024
print(f"Xong. Lỗi: {len(fail)}. Dung lượng thư mục audio/zh: {size} MB")
for t, e in fail[:10]:
    print("  !", t, e)
