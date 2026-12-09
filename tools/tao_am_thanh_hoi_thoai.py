"""Tạo file MP3 cho hội thoại mẫu: mỗi vai một giọng, cả tiếng Anh và tiếng Trung.

Cần: python -m pip install --user edge-tts
Chạy:  python tools\\tao_am_thanh_hoi_thoai.py   (chỉ tạo file còn thiếu)
Tên file = FNV-1a của "giọng|câu" (UTF-8); assets/app.js (DLG_VOICE, dlgUrl) tính cùng mã này.
"""
import asyncio, json, sys, io
from pathlib import Path
import edge_tts

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "audio" / "dlg"
# Phải giống hệt DLG_VOICE trong assets/app.js
VOICE = {
    "en": {"A": "en-US-JennyNeural", "m": "en-US-GuyNeural", "f": "en-GB-SoniaNeural"},
    "zh": {"A": "zh-CN-XiaoxiaoNeural", "m": "zh-CN-YunxiNeural", "f": "zh-CN-XiaoyiNeural"},
}


def fnv1a(text):
    h = 0x811C9DC5
    for b in text.encode("utf-8"):
        h ^= b
        h = (h * 0x01000193) & 0xFFFFFFFF
    return f"{h:08x}"


raw = (ROOT / "data" / "data.js").read_text(encoding="utf-8")
D = json.loads(raw[raw.index("=") + 1:].rstrip().rstrip(";"))

jobs = {}
for d in D["dialogues"]:
    for l in d["lines"]:
        for lang in ("en", "zh"):
            voice = VOICE[lang]["A"] if l["s"] == "A" else VOICE[lang][d["roles"]["B"]["g"]]
            text = l["en"] if lang == "en" else "".join(t[0] for t in l["zh"])
            h = fnv1a(f"{voice}|{text}")
            if h in jobs and jobs[h] != (voice, text):
                sys.exit(f"Trùng mã băm: {text}")
            jobs[h] = (voice, text)

OUT.mkdir(parents=True, exist_ok=True)
todo = [(h, v, t) for h, (v, t) in jobs.items() if not (OUT / f"{h}.mp3").exists()]
print(f"Tổng {len(jobs)} câu hội thoại, cần tạo {len(todo)} file")
fail = []


async def one(sem, h, voice, text):
    async with sem:
        for attempt in range(3):
            try:
                await edge_tts.Communicate(text, voice).save(str(OUT / f"{h}.mp3"))
                return
            except Exception as e:
                if attempt == 2:
                    fail.append((text, str(e)))
                await asyncio.sleep(2)


async def main():
    sem = asyncio.Semaphore(8)
    await asyncio.gather(*(one(sem, *j) for j in todo))

asyncio.run(main())
size = sum(f.stat().st_size for f in OUT.glob("*.mp3")) // 1024
print(f"Xong. Lỗi: {len(fail)}. Dung lượng audio/dlg: {size} KB")
for t, e in fail[:10]:
    print("  !", t, e)
