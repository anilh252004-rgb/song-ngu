"""Tạo file data/data.js cho web học song ngữ.

Cách chạy (trong PowerShell, tại thư mục D:\\Language):
    python tools\\build_data.py

Đầu vào:
  nguon-du-lieu/zh_tu_vung.tsv, en_tu_vung.tsv, mau_cau.tsv  (do bạn chỉnh sửa)
  tools/raw/  (dữ liệu mở đã tải: Tatoeba qua manythings.org, CC-CEDICT, ipa-dict, CEFR-J)
"""
import json, re, sys, io, unicodedata
from pathlib import Path
from collections import defaultdict

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "tools" / "raw"
SRC = ROOT / "nguon-du-lieu"
OUT = ROOT / "data" / "data.js"

# ---------------------------------------------------------------- pinyin
TONE_MARKS = {"a": "āáǎà", "e": "ēéěè", "i": "īíǐì", "o": "ōóǒò", "u": "ūúǔù", "ü": "ǖǘǚǜ"}


def syl_mark(s):
    m = re.match(r"^([a-zü:]+)([1-5])$", s, re.I)
    if not m:
        return s
    body, tone = m.group(1).replace("u:", "ü").replace("v", "ü"), int(m.group(2))
    if tone == 5:
        return body
    low = body.lower()
    if "a" in low:
        i = low.index("a")
    elif "e" in low:
        i = low.index("e")
    elif "ou" in low:
        i = low.index("o")
    else:
        i = max(low.rfind(c) for c in "iouü")
    if i < 0:  # âm tiết đặc biệt như m2, ng4, r5
        return body
    ch = low[i]
    mark = TONE_MARKS[ch][tone - 1]
    if body[i].isupper():
        mark = mark.upper()
    return body[:i] + mark + body[i + 1:]


def numeric_to_marks(py):
    return "".join(syl_mark(s) for s in py.split())


def tone_of(py):
    d = unicodedata.normalize("NFD", py)
    if "\u0304" in d: return 1
    if "\u0301" in d: return 2
    if "\u030c" in d: return 3
    if "\u0300" in d: return 4
    return 0


# Cách đọc ưu tiên cho chữ đa âm khi đứng một mình
PREFER = {
    "了": "le", "的": "de", "得": "de", "着": "zhe", "地": "de", "都": "dōu", "还": "hái", "长": "cháng",
    "要": "yào", "为": "wèi", "只": "zhǐ", "会": "huì", "和": "hé", "好": "hǎo", "看": "kàn", "没": "méi",
    "行": "xíng", "少": "shǎo", "重": "zhòng", "乐": "lè", "发": "fā", "种": "zhǒng", "给": "gěi",
    "教": "jiāo", "差": "chà", "干": "gàn", "累": "lèi", "数": "shù", "个": "gè", "们": "men", "吗": "ma",
    "呢": "ne", "吧": "ba", "啊": "a", "么": "me", "那": "nà", "哪": "nǎ", "一": "yī", "不": "bù",
    "把": "bǎ", "过": "guò", "上": "shàng", "下": "xià", "里": "lǐ", "大": "dà", "说": "shuō", "谁": "shéi",
    "场": "chǎng", "落": "luò", "转": "zhuǎn", "应": "yīng", "相": "xiāng", "调": "diào", "几": "jǐ",
    "分": "fēn", "省": "shěng", "空": "kōng", "假": "jiǎ", "难": "nán", "处": "chù", "中": "zhōng",
    "正": "zhèng", "传": "chuán", "车": "chē", "系": "xì", "阿": "ā", "觉": "jué", "便": "biàn", "量": "liàng",
    "就": "jiù", "她": "tā", "他": "tā", "它": "tā", "这": "zhè", "哦": "ó", "呀": "ya", "嗯": "ńg",
    "似": "sì", "冲": "chōng", "背": "bèi", "称": "chēng", "参": "cān", "藏": "cáng", "弹": "tán",
    "朝": "cháo", "曾": "céng", "切": "qiē", "奇": "qí", "血": "xuè", "角": "jiǎo", "卡": "kǎ",
    "吐": "tǔ", "华": "huá", "仔": "zǎi", "钉": "dīng", "降": "jiàng", "得了": "déle",
}

# ---------------------------------------------------------------- CEDICT
cedict = defaultdict(list)  # simp -> [(pinyin_marks, defs)]
trad_only = set()
simp_chars = set()
t2s = {}
pat = re.compile(r"^(\S+) (\S+) \[([^\]]+)\] /(.+)/$")
for line in open(RAW / "cedict_ts.u8", encoding="utf-8"):
    if line.startswith("#"):
        continue
    m = pat.match(line.strip())
    if not m:
        continue
    trad, simp, py, defs = m.groups()
    simp_chars.update(simp)
    trad_only.update(c for c in trad if c not in simp)
    cedict[simp].append((numeric_to_marks(py), defs.split("/")))
    if trad != simp:
        t2s.setdefault(trad, simp)
trad_only -= simp_chars


def to_simplified(s):
    """Đổi câu phồn thể -> giản thể (khớp cụm dài nhất theo CC-CEDICT)."""
    out, i = [], 0
    while i < len(s):
        for L in range(min(6, len(s) - i), 0, -1):
            w = s[i:i + L]
            if w in t2s and (L > 1 or w in trad_only):
                out.append(t2s[w]); i += L
                break
        else:
            out.append(s[i]); i += 1
    return "".join(out)


def best_entry(word):
    ents = cedict.get(word, [])
    if not ents:
        return None

    def score(e):
        py, defs = e
        s = 0
        if py[:1].isupper(): s -= 10
        if all(d.startswith(("surname", "variant of", "old variant", "used in", "see ")) for d in defs): s -= 5
        s += min(len(defs), 5)
        return s
    return max(ents, key=score)


# ---------------------------------------------------------------- my vocab
def read_tsv(path, ncol):
    rows = []
    for line in open(path, encoding="utf-8"):
        if not line.strip() or line.startswith("#"):
            continue
        p = [x.strip() for x in line.rstrip("\n").split("\t")]
        if len(p) < ncol:
            print("  ! dòng thiếu cột:", path.name, line.strip())
            continue
        rows.append(p[:ncol])
    return rows


zh_rows = read_tsv(SRC / "zh_tu_vung.tsv", 5)
en_rows = read_tsv(SRC / "en_tu_vung.tsv", 4)
ph_rows = read_tsv(SRC / "mau_cau.tsv", 4)
# Ví dụ soạn tay: ngôn ngữ | từ | câu | nghĩa Việt | (câu tiếng Anh, chỉ cho tiếng Trung)
manual_ex = defaultdict(list)
for row in read_tsv(SRC / "vi_du_bo_sung.tsv", 4):
    lang, w, s, vi = row
    manual_ex[(lang, w)].append((s, vi))

LEVEL = {"HSK1": 1, "HSK2": 2}
myzh = {}
for w, py, hv, vi, deck in zh_rows:
    myzh[w.replace(" ", "")] = {"py": py, "hv": hv, "vi": vi, "deck": deck, "lv": LEVEL.get(deck, 3)}

lexicon = set(cedict) | set(myzh)
MAXLEN = 8


def py_for(word):
    if word in myzh:
        return myzh[word]["py"]
    if word in PREFER:
        return PREFER[word]
    e = best_entry(word)
    if e:
        return e[0]
    return "".join(PREFER.get(c) or (best_entry(c) or ("",))[0] for c in word)


def is_cjk(c):
    return "\u4e00" <= c <= "\u9fff" or "\u3400" <= c <= "\u4dbf"


def segment(s):
    toks, i = [], 0
    while i < len(s):
        c = s[i]
        if not is_cjk(c):
            j = i
            while j < len(s) and not is_cjk(s[j]):
                j += 1
            toks.append([s[i:j], ""])
            i = j
            continue
        for L in range(min(MAXLEN, len(s) - i), 0, -1):
            w = s[i:i + L]
            if L == 1 or w in lexicon:
                toks.append([w, py_for(w)])
                i += L
                break
    return toks


def zh_level(toks):
    lv = 1
    for w, py in toks:
        if not py:
            continue
        if w in myzh:
            l = myzh[w]["lv"]
        elif all(c in myzh and myzh[c]["lv"] <= 2 for c in w) and len(w) <= 2:
            l = 2  # ghép từ 2 chữ đã học
        else:
            l = 3
        lv = max(lv, l)
    return lv


# ---------------------------------------------------------------- Tatoeba
def load_pairs(path):
    out = []
    for line in open(path, encoding="utf-8"):
        p = line.rstrip("\n").split("\t")
        if len(p) >= 2:
            out.append((p[0].strip(), p[1].strip()))
    return out


cmn = [(e, to_simplified(z)) for e, z in load_pairs(RAW / "cmn.txt")]
cmn = [(e, z) for e, z in cmn if not any(c in trad_only for c in z)]
vie_pairs = load_pairs(RAW / "vie.txt")
vie = {}
for e, v in vie_pairs:
    vie.setdefault(e, v)
print(f"Tatoeba: {len(cmn)} cặp Anh-Trung (giản thể), {len(vie_pairs)} cặp Anh-Việt")

zh_sents = []  # mọi câu tiếng Trung đã tách từ
seen = set()
for e, z in cmn:
    if z in seen or len(z) > 32:
        continue
    seen.add(z)
    toks = segment(z)
    zh_sents.append({"en": e, "zh": toks, "vi": vie.get(e, ""), "lv": zh_level(toks), "n": len(z)})

reading = [s for s in zh_sents if s["vi"] and s["n"] <= 30]
reading.sort(key=lambda s: (s["lv"], s["n"]))
print(f"Câu song ngữ 3 thứ tiếng (Anh-Trung-Việt): {len(reading)}")

# ví dụ cho từ tiếng Trung
word_index = defaultdict(list)
for idx, s in enumerate(zh_sents):
    for w, _ in s["zh"]:
        word_index[w].append(idx)

zh_vocab = []
for w, py, hv, vi, deck in zh_rows:
    key = w.replace(" ", "")
    cands = [zh_sents[i] for i in word_index.get(key, [])]
    if not cands:  # thử tìm chuỗi con
        cands = [s for s in zh_sents if key in "".join(t[0] for t in s["zh"])][:50]
    cands.sort(key=lambda s: (0 if s["vi"] else 1, s["lv"], abs(s["n"] - 9)))
    ex = [{"zh": segment(s), "en": "", "vi": vi} for s, vi in manual_ex.get(("zh", key), [])]
    ex += [{"zh": s["zh"], "en": s["en"], "vi": s["vi"]} for s in cands[:2]]
    ex = ex[:2]
    e = best_entry(key)
    zh_vocab.append({"w": key, "py": py, "hv": hv, "vi": vi, "deck": deck,
                     "en": "; ".join((e[1] if e else [])[:2])[:80], "ex": ex})
no_ex = [v["w"] for v in zh_vocab if not v["ex"]]
print(f"Từ tiếng Trung: {len(zh_vocab)} (không có ví dụ: {len(no_ex)}: {' '.join(no_ex)})")

# ---------------------------------------------------------------- English
ipa = {}
for line in open(RAW / "en_US.txt", encoding="utf-8"):
    p = line.rstrip("\n").split("\t")
    if len(p) == 2:
        ipa.setdefault(p[0].lower(), p[1].split(",")[0].strip().strip("/"))
for k, v in {"realise": "ˈɹiəˌɫaɪz", "organised": "ˈɔɹɡəˌnaɪzd", "neighbourhood": "ˈneɪbɝˌhʊd"}.items():
    ipa.setdefault(k, v)

cefr = {}
for line in open(RAW / "cefrj.csv", encoding="utf-8").read().splitlines()[1:]:
    p = line.split(",")
    if len(p) >= 3:
        for hw in p[0].split("/"):
            cefr.setdefault(hw.strip().lower(), p[2])
for us, uk in (("realize", "realise"), ("organized", "organised"), ("neighborhood", "neighbourhood")):
    if us in cefr: cefr.setdefault(uk, cefr[us])


def forms(word):
    w = word.lower()
    parts = w.split(" ")
    head, rest = parts[0], " ".join(parts[1:])
    fs = {head, head + "s", head + "ed", head + "d", head + "ing", head + "es"}
    if head.endswith("e"): fs.add(head[:-1] + "ing")
    if head.endswith("y"): fs |= {head[:-1] + "ies", head[:-1] + "ied"}
    irregular = {"give": ["gave", "given"], "find": ["found"], "set": ["set"], "run": ["ran"],
                 "take": ["took", "taken"], "deal": ["dealt"], "look": ["looked"]}
    fs |= set(irregular.get(head, []))
    if head.endswith("ise"): fs |= {head[:-3] + "ize", head[:-3] + "ized", head[:-3] + "izing", head[:-3] + "ized"}
    if head.endswith("ised"): fs.add(head[:-4] + "ized")
    if head.endswith("our") or "bour" in head: fs.add(head.replace("our", "or"))
    return [f + (" " + rest if rest else "") for f in fs]


en_pool = [(e, v) for e, v in vie.items() if 4 <= len(e.split()) <= 14]
en_vocab = []
for w, pos, vi, deck in en_rows:
    rx = re.compile(r"\b(" + "|".join(re.escape(f) for f in forms(w)) + r")\b", re.I)
    hits = [(e, v) for e, v in en_pool if rx.search(e)]
    hits.sort(key=lambda p: abs(len(p[0].split()) - 8))
    pron = " ".join(ipa.get(t.strip("-").lower(), "") or "" for t in re.split(r"[ ]", w)).strip()
    if "-" in w and not pron:
        pron = " ".join(ipa.get(t, "") for t in w.split("-"))
    en_vocab.append({"w": w, "pos": pos, "vi": vi, "deck": deck, "ipa": pron,
                     "cefr": cefr.get(w.lower(), ""),
                     "ex": ([{"en": e, "vi": v} for e, v in manual_ex.get(("en", w), [])] +
                            [{"en": e, "vi": v} for e, v in hits[:2]])[:2]})
no_ex = [v["w"] for v in en_vocab if not v["ex"]]
print(f"Từ tiếng Anh: {len(en_vocab)} (không có ví dụ: {len(no_ex)})")
lv_count = defaultdict(int)
for v in en_vocab: lv_count[v["cefr"] or "?"] += 1
print("  Cấp độ CEFR-J:", dict(lv_count))

# ---------------------------------------------------------------- phrases
phrases = [{"topic": t, "en": en, "zh": segment(zh), "vi": vi} for t, en, zh, vi in ph_rows]

# ---------------------------------------------------------------- hội thoại mẫu (shadowing, nhập vai)
dialogues = []
for line in open(SRC / "hoi_thoai.tsv", encoding="utf-8"):
    if not line.strip() or line.startswith("#"):
        continue
    f = [x.strip() for x in line.rstrip("\n").split("\t")]
    if f[0] == "D":
        _, did, grp, title, ctx, ra, rb, gb = f
        dialogues.append({"id": did, "group": grp, "title": title, "ctx": ctx,
                          "roles": {"A": {"name": ra, "g": "f"}, "B": {"name": rb, "g": gb}}, "lines": [], "keys": []})
    elif f[0] in ("A", "B"):
        dialogues[-1]["lines"].append({"s": f[0], "en": f[1], "zh": segment(f[2]), "vi": f[3]})
    elif f[0] == "K":
        dialogues[-1]["keys"].append({"en": f[1], "zh": segment(f[2]), "vi": f[3]})
print(f"Hội thoại: {len(dialogues)} bài, {sum(len(d['lines']) for d in dialogues)} câu")

# ---------------------------------------------------------------- Hán Việt từng chữ + ghi chú
hv_chars = defaultdict(list)  # chữ -> [[âm, nghĩa], ...]
for c, am, nghia in read_tsv(SRC / "han_viet_chu.tsv", 3):
    if [am, nghia] not in hv_chars[c]:
        hv_chars[c].append([am, nghia])
hv_notes = {w: [kind, note] for w, kind, note in read_tsv(SRC / "ghi_chu_han_viet.tsv", 3)}


def norm_vi(s):
    return " " + re.sub(r"[^\w ]", " ", s.lower()) + " "


def hv_kind(word, hv, vi):
    """same = âm Hán Việt trùng nghĩa tiếng Việt; bay/luuy = có ghi chú; ghep = ghép nghĩa từng chữ."""
    if word in hv_notes:
        return hv_notes[word]
    if hv and len(word) > 1 and (" " + hv.lower() + " ") in norm_vi(vi):
        return ["same", ""]
    return ["ghep", ""]


for v in zh_vocab:
    v["hvk"] = hv_kind(v["w"], v["hv"], v["vi"])

# ---------------------------------------------------------------- từ vựng hình ảnh
pictures = []
for emo, en, zh, py, hv, vi, topic in read_tsv(SRC / "tu_hinh_anh.tsv", 7):
    pron = " ".join(ipa.get(t.lower(), "") for t in en.split()).strip()
    pictures.append({"e": emo, "en": en, "ipa": pron, "zh": zh.replace(" ", ""), "py": py, "hv": hv, "vi": vi,
                     "topic": topic, "hvk": hv_kind(zh.replace(" ", ""), hv, vi)})
print(f"Từ hình ảnh: {len(pictures)}")

# kiểm tra chữ thiếu nghĩa Hán Việt
need = {}
for w, hv in [(v["w"], v["hv"]) for v in zh_vocab] + [(p["zh"], p["hv"]) for p in pictures]:
    hvs = hv.split()
    if len(hvs) != len(w):
        print("  ! số âm Hán Việt không khớp số chữ:", w, hv)
        continue
    for c, h in zip(w, hvs):
        if not any(a == h.lower() for a, _ in hv_chars.get(c, [])):
            need[c] = h
if need:
    print("  ! Chữ thiếu nghĩa trong han_viet_chu.tsv:", " ".join(f"{c}({h})" for c, h in need.items()))

# ---------------------------------------------------------------- từ điển tra nhanh
used = set()
for coll in (reading, phrases, [l for d in dialogues for l in d["lines"] + d["keys"]]):
    for s in coll:
        used.update(w for w, py in s["zh"] if py)
for v in zh_vocab:
    for x in v["ex"]:
        used.update(w for w, py in x["zh"] if py)
pic_map = {p["zh"]: p for p in pictures}
used.update(pic_map)
dic = {}
for w in used:
    if w in myzh:
        m = myzh[w]
        dic[w] = [m["py"], m["vi"], m["hv"]]
    elif w in pic_map:
        p = pic_map[w]
        dic[w] = [p["py"], p["vi"], p["hv"]]
    else:
        e = best_entry(w)
        hv = " ".join(hv_chars[c][0][0] for c in w) if all(c in hv_chars for c in w) else ""
        dic[w] = [py_for(w), "; ".join(e[1][:2])[:70] if e else "", hv]

data = {
    "zhVocab": zh_vocab, "enVocab": en_vocab, "reading": reading, "phrases": phrases, "dict": dic,
    "hvChars": hv_chars, "hvNotes": hv_notes, "pictures": pictures, "dialogues": dialogues,
    "sources": [
        "Câu song ngữ: Tatoeba (tatoeba.org), CC-BY 2.0 FR, bản đóng gói của manythings.org/anki",
        "Từ điển Trung-Anh: CC-CEDICT (mdbg.net), CC BY-SA 4.0",
        "Phiên âm IPA: open-dict-data/ipa-dict (MIT)",
        "Cấp độ CEFR: CEFR-J Wordlist 1.5 (Tono Lab, TUFS)",
        "Danh sách HSK: drkameleon/complete-hsk-vocabulary (MIT); nghĩa Việt & Hán Việt soạn tay",
    ],
}
OUT.parent.mkdir(exist_ok=True)
OUT.write_text("window.APP_DATA=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";", encoding="utf-8")
print(f"Đã ghi {OUT} ({OUT.stat().st_size // 1024} KB)")
