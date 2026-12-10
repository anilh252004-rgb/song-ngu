/* ===== Song Ngữ – web học tiếng Anh B1 + tiếng Trung sơ cấp ===== */
(() => {
"use strict";
const D = window.APP_DATA;
const view = document.getElementById("view");
const KEY = "songngu.v1";

/* ---------------- helpers ---------------- */
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[Math.random() * a.length | 0];
const pad = n => String(n).padStart(2, "0");
const dateStr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => dateStr(new Date());
const dayNum = () => { const d = new Date(); return Math.floor((d - d.getTimezoneOffset() * 60000) / 864e5); };
function toast(msg) { const t = document.createElement("div"); t.className = "toast"; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2200); }

/* ---------------- storage ---------------- */
const DEFAULTS = { name: "", newEn: 10, newZh: 8, goal: 40, rate: 0.9, voiceEn: "", voiceZh: "", theme: "auto", pyFront: true, toneColor: true, autoplay: true };
let S;
try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { S = {}; }
S.cards ||= {}; S.stats ||= {}; S.write ||= {}; S.notebook ||= { words: [], sents: [] };
S.settings = { ...DEFAULTS, ...(S.settings || {}) };
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const set = S.settings;
function stat(d = today()) { return S.stats[d] ||= { rev: 0, neu: 0, newEn: 0, newZh: 0, ok: 0, total: 0, prac: 0 }; }
const activity = st => st ? st.rev + st.neu + st.prac : 0;
function logPractice(correct) { const st = stat(); st.prac++; st.total++; if (correct) st.ok++; save(); }
function streak() {
  let n = 0; const d = new Date();
  if (!activity(S.stats[dateStr(d)])) d.setDate(d.getDate() - 1);
  while (activity(S.stats[dateStr(d)])) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
/* ---------------- giao diện sáng / tối ---------------- */
const mqDark = matchMedia("(prefers-color-scheme: dark)");
function applyTheme() {
  const dark = set.theme === "dark" || (set.theme === "auto" && mqDark.matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0e1119" : "#5b5bd6");
  $$("#theme-seg button, .theme-pick button").forEach(b => b.classList.toggle("on", b.dataset.t === set.theme));
  const fab = $("#theme-fab"); if (fab) fab.textContent = dark ? "☀️" : "🌙";
}
function setTheme(t) { set.theme = t; save(); applyTheme(); }
mqDark.addEventListener?.("change", applyTheme);
$$("#theme-seg button").forEach(b => b.onclick = () => setTheme(b.dataset.t));
$("#theme-fab").onclick = () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
applyTheme();

/* ---------------- vocab model ---------------- */
const VOCAB = [
  ...D.enVocab.map(v => ({ ...v, lang: "en", id: "en|" + v.w })),
  ...D.zhVocab.map(v => ({ ...v, lang: "zh", id: "zh|" + v.w })),
];
const BY_ID = Object.fromEntries(VOCAB.map(v => [v.id, v]));
const EN_MAP = Object.fromEntries(D.enVocab.map(v => [v.w.toLowerCase(), v]));
const decksOf = lang => [...new Set(VOCAB.filter(v => v.lang === lang).map(v => v.deck))];
const isDue = c => c && c.due <= dayNum();
function deckStats(lang, deck) {
  const items = VOCAB.filter(v => v.lang === lang && (!deck || v.deck === deck));
  let neu = 0, due = 0, learn = 0, master = 0;
  for (const v of items) { const c = S.cards[v.id]; if (!c) neu++; else { if (isDue(c)) due++; if (c.ivl >= 21) master++; else learn++; } }
  return { total: items.length, neu, due, learn, master };
}
const totalDue = () => VOCAB.filter(v => isDue(S.cards[v.id])).length;

/* ---------------- SRS (SM-2 rút gọn) ---------------- */
function nextState(id, g) {
  const c = { ...(S.cards[id] || { ivl: 0, ef: 2.5, reps: 0, lapses: 0, due: 0 }) };
  if (g === 1) { c.reps = 0; c.lapses++; c.ef = Math.max(1.3, c.ef - 0.2); c.ivl = 0; }
  else if (g === 2) { c.ivl = c.reps === 0 ? 1 : Math.max(1, Math.round(c.ivl * 1.2)); c.ef = Math.max(1.3, c.ef - 0.15); c.reps++; }
  else if (g === 3) { c.ivl = c.reps === 0 ? 1 : c.reps === 1 ? 3 : Math.max(c.ivl + 1, Math.round(c.ivl * c.ef)); c.reps++; }
  else { c.ivl = c.reps === 0 ? 4 : Math.max(c.ivl + 2, Math.round(c.ivl * c.ef * 1.3)); c.ef += 0.15; c.reps++; }
  c.due = dayNum() + c.ivl;
  return c;
}
const ivlText = d => d === 0 ? "<10 phút" : d === 1 ? "1 ngày" : d < 30 ? d + " ngày" : d < 365 ? Math.round(d / 30) + " tháng" : (d / 365).toFixed(1) + " năm";
function grade(id, g) {
  const isNew = !S.cards[id]; const st = stat();
  S.cards[id] = nextState(id, g);
  if (isNew) { st.neu++; id.startsWith("en") ? st.newEn++ : st.newZh++; } else st.rev++;
  st.total++; if (g > 1) st.ok++;
  save(); updateBadge();
}

/* ---------------- speech ---------------- */
let voices = [];
const loadVoices = () => { voices = speechSynthesis.getVoices(); };
if ("speechSynthesis" in window) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
const voicesFor = lang => voices.filter(v => lang === "en" ? /^en[-_]/i.test(v.lang) : /^(zh[-_](CN|Hans)|cmn)/i.test(v.lang));
function pickVoice(lang) {
  const pref = lang === "en" ? set.voiceEn : set.voiceZh;
  const c = voicesFor(lang);
  return c.find(v => v.name === pref)
    || c.find(v => /Natural|Online/i.test(v.name) && (lang !== "en" || /US/.test(v.lang)))
    || c.find(v => /Google/.test(v.name)) || c[0];
}
// Tiếng Trung: ưu tiên file MP3 tạo sẵn (audio/zh/<fnv1a>.mp3), không có thì dùng giọng của máy
const fnv1a = s => { let h = 0x811c9dc5; for (const b of new TextEncoder().encode(s)) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, "0"); };
let player = null;
function stopAudio() { if (player) { player.pause(); player = null; } if ("speechSynthesis" in window) speechSynthesis.cancel(); }
function speak(text, lang, rate) {
  stopAudio();
  if (lang === "zh") {
    const a = new Audio(`audio/zh/${fnv1a(text)}.mp3`);
    a.playbackRate = Math.max(0.5, Math.min(1.5, (rate || set.rate) / 0.9));
    a.preservesPitch = true;
    a.onerror = () => { if (player === a) { player = null; speakTTS(text, lang, rate); } };
    player = a;
    a.play().catch(err => { if (err.name !== "AbortError" && player === a) a.onerror(); });
    return;
  }
  speakTTS(text, lang, rate);
}
function speakTTS(text, lang, rate) {
  if (!("speechSynthesis" in window)) { toast("Trình duyệt không hỗ trợ đọc văn bản"); return; }
  if (lang === "zh" && !voicesFor("zh").length) { toast("Chưa có âm thanh cho câu này và máy không có giọng tiếng Trung"); return; }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang === "en" ? "en-US" : "zh-CN";
  const v = pickVoice(lang); if (v) u.voice = v;
  u.rate = rate || set.rate;
  speechSynthesis.speak(u);
}
const zhText = toks => toks.map(t => t[0]).join("");
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

/* ---------------- Chinese rendering ---------------- */
const V = "aāáǎàeēéěèiīíǐìoōóǒòuūúǔùüǖǘǚǜ";
const SYL = new RegExp(`(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?[${V}]+(?:ng(?![${V}])|n(?![${V}])|r(?![${V}]))?`, "giu");
function toneOf(s) {
  const d = s.normalize("NFD");
  return d.includes("̄") ? 1 : d.includes("́") ? 2 : d.includes("̌") ? 3 : d.includes("̀") ? 4 : 0;
}
const splitPy = py => py.match(SYL) || [];
function tokHTML([w, py]) {
  if (!py) return `<span>${esc(w)}</span>`;
  const syl = splitPy(py), chars = [...w];
  let inner, rt;
  if (syl.length === chars.length) {
    inner = chars.map((c, i) => `<span class="c${toneOf(syl[i])}">${esc(c)}</span>`).join("");
    rt = syl.map(s => `<span class="p${toneOf(s)}">${esc(s)}</span>`).join("");
  } else { inner = `<span class="c${toneOf(syl[0] || "")}">${esc(w)}</span>`; rt = esc(py); }
  return `<ruby class="tok" data-w="${esc(w)}">${inner}<rt>${rt}</rt></ruby>`;
}
const zhHTML = (toks, cls = "") => `<div class="zh-line ${cls}">${toks.map(tokHTML).join("")}</div>`;
function wordPyHTML(w, py) { // một từ với màu thanh điệu
  const syl = splitPy(py), chars = [...w];
  return syl.length === chars.length ? chars.map((c, i) => `<span class="c${toneOf(syl[i])}">${esc(c)}</span>`).join("") : esc(w);
}
const pyHTML = py => esc(py).replace(SYL, m => `<span class="p${toneOf(m)}">${m}</span>`);
/* ---------------- Hán Việt: chiết tự từng chữ ---------------- */
const HVC = D.hvChars || {};
function hvParts(w, hv) {
  const chars = [...w], hvs = (hv || "").split(/\s+/).filter(Boolean);
  return chars.map((c, i) => {
    const list = HVC[c] || [], am = (hvs[i] || "").toLowerCase();
    const hit = list.find(x => x[0] === am) || list[0];
    return { c, am: hvs.length === chars.length ? hvs[i] : (hit ? hit[0] : ""), m: hit ? hit[1] : "" };
  });
}
const HVK_LABEL = {
  same: ["hvk-same", "✅ Hán Việt = nghĩa tiếng Việt", "Đọc âm Hán Việt là hiểu ngay."],
  ghep: ["hvk-ghep", "🧩 Ghép nghĩa từng chữ", "Nhớ nghĩa từng chữ rồi ghép lại."],
  luuy: ["hvk-luuy", "💡 Lưu ý", ""],
  bay: ["hvk-bay", "⚠️ Bẫy Hán Việt", ""],
};
function charTilesHTML(w, py, style = "") { // thẻ từng chữ: chỉ chữ Hán + pinyin
  const chars = [...w], syl = splitPy(py || "");
  return `<div class="hv-tiles tone-on"${style ? ` style="${style}"` : ""}>${chars.map((c, i) => { const y = syl.length === chars.length ? syl[i] : ""; return `<div class="hv-tile"><span class="zh c${toneOf(y)}">${esc(c)}</span>${y ? `<span class="py p${toneOf(y)}">${esc(y)}</span>` : ""}</div>`; }).join("")}</div>`;
}
function hvBoxHTML(w, hv, vi, hvk, opts = {}) {
  const parts = hvParts(w, hv);
  if (!parts.some(p => p.am)) return "";
  let [cls, label, tip] = HVK_LABEL[(hvk || ["ghep"])[0]] || HVK_LABEL.ghep;
  if (parts.length === 1 && cls === "hvk-ghep") [label, tip] = ["📌 Nghĩa gốc theo âm Hán Việt", ""];
  const note = (hvk || [])[1] || (D.hvNotes || {})[w]?.[1] || tip;
  const formula = parts.map(p => `<b>${esc(p.am)}</b>${p.m ? ` <span class="muted">(${esc(p.m)})</span>` : ""}`).join(" + ");
  return `<div class="hv-box ${cls}">
    ${charTilesHTML(w, opts.py)}
    ${parts.length > 1 ? `<div class="hv-formula">${formula}${opts.hideMeaning ? "" : ` → <b class="hv-res">${esc(vi)}</b>`}</div>` : ""}
    <div class="hv-tag">${label}</div>${note ? `<div class="hv-note">${esc(note)}</div>` : ""}</div>`;
}
function enHTML(s) {
  return esc(s).replace(/[A-Za-z][A-Za-z'’-]*/g, w => {
    const k = w.toLowerCase().replace(/’/g, "'");
    const base = EN_MAP[k] || EN_MAP[k.replace(/(ies)$/, "y")] || EN_MAP[k.replace(/(es|s|ed|d|ing)$/, "")] || EN_MAP[k.replace(/(ing|ed)$/, "e")];
    return `<span class="en-w${base ? " known" : ""}" data-w="${esc(base ? base.w : k)}">${w}</span>`;
  });
}

/* ---------------- popup dictionary ---------------- */
let pop;
function closePop() { pop?.remove(); pop = null; }
function showPop(x, y, html) {
  closePop(); pop = document.createElement("div"); pop.className = "pop"; pop.innerHTML = html;
  document.body.appendChild(pop);
  const r = pop.getBoundingClientRect();
  pop.style.left = Math.max(8, Math.min(x - r.width / 2, innerWidth - r.width - 8)) + "px";
  pop.style.top = (y + 14 + r.height > innerHeight ? y - r.height - 14 : y + 14) + "px";
}
function savedWord(id) { return S.notebook.words.includes(id); }
function toggleWord(id) {
  const a = S.notebook.words, i = a.indexOf(id);
  i >= 0 ? a.splice(i, 1) : a.push(id); save();
  toast(i >= 0 ? "Đã bỏ khỏi sổ tay" : "Đã lưu vào sổ tay ⭐");
}
document.addEventListener("click", e => {
  const tok = e.target.closest(".tok"), ew = e.target.closest(".en-w");
  if (tok && !e.target.closest(".piece")) {
    const w = tok.dataset.w, d = D.dict[w] || ["", "", ""], id = "zh|" + w;
    const inDeck = BY_ID[id];
    showPop(e.clientX, e.clientY, `<div class="row"><span class="w tone-on">${wordPyHTML(w, d[0])}</span><span class="spacer"></span>
      <button class="icon-btn sm" data-say="${esc(w)}" data-lang="zh">🔊</button>
      ${inDeck ? `<button class="icon-btn sm" data-save="${esc(id)}">${savedWord(id) ? "★" : "☆"}</button>` : ""}</div>
      <div class="p tone-on">${pyHTML(d[0])}</div>${d[2] ? `<div class="hv">Hán Việt: ${esc(d[2])}</div><div class="pop-parts">${hvParts(w, d[2]).filter(p => p.m).map(p => `<span><b class="zh">${esc(p.c)}</b> ${esc(p.am)}: ${esc(p.m)}</span>`).join("")}</div>${(D.hvNotes || {})[w] ? `<div class="pop-note">${(D.hvNotes[w][0] === "bay" ? "⚠️ " : "💡 ") + esc(D.hvNotes[w][1])}</div>` : ""}` : ""}
      <div class="m">${esc(d[1] || "—")}</div>${inDeck ? "" : `<div class="small muted" style="margin-top:6px">Từ ngoài bộ HSK 1–2</div>`}`);
    speak(w, "zh"); return;
  }
  if (ew) {
    const v = EN_MAP[ew.dataset.w]; const w = v ? v.w : ew.textContent;
    showPop(e.clientX, e.clientY, `<div class="row"><span class="w en">${esc(w)}</span><span class="spacer"></span>
      <button class="icon-btn sm" data-say="${esc(w)}" data-lang="en">🔊</button>
      ${v ? `<button class="icon-btn sm" data-save="en|${esc(v.w)}">${savedWord("en|" + v.w) ? "★" : "☆"}</button>` : ""}</div>
      ${v ? `<div class="p">/${esc(v.ipa)}/ · ${esc(v.pos)}</div><div class="m">${esc(v.vi)}</div>`
        : `<div class="m"><a href="https://dictionary.cambridge.org/dictionary/english-vietnamese/${encodeURIComponent(w.toLowerCase())}" target="_blank" rel="noopener">Tra Cambridge Anh–Việt ↗</a></div>`}`);
    speak(w, "en"); return;
  }
  const say = e.target.closest("[data-say]");
  if (say) { speak(say.dataset.say, say.dataset.lang, say.dataset.rate ? +say.dataset.rate : undefined); return; }
  const sv = e.target.closest("[data-save]");
  if (sv) { toggleWord(sv.dataset.save); sv.textContent = savedWord(sv.dataset.save) ? "★" : "☆"; return; }
  const mask = e.target.closest(".mask");
  if (mask) { mask.classList.remove("mask"); return; }
  if (pop && !e.target.closest(".pop")) closePop();
});

/* ---------------- router ---------------- */
let keyHandler = null;
document.addEventListener("keydown", e => { if (keyHandler && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) keyHandler(e); });
const ROUTES = {};
function route() {
  closePop(); keyHandler = null; dlgStop();
  const [path, qs] = (location.hash.slice(2) || "home").split("?");
  const params = Object.fromEntries(new URLSearchParams(qs || ""));
  const name = ROUTES[path] ? path : "home";
  $$("#nav a").forEach(a => a.classList.toggle("active", a.dataset.r === name));
  view.className = "main" + (set.toneColor ? " tone-on" : "");
  ROUTES[name](params);
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
function updateBadge() { const n = totalDue(), b = $("#due-badge"); b.hidden = !n; b.textContent = n; }

/* ================= Tổng quan ================= */
ROUTES.home = () => {
  const st = stat(), act = activity(st), goal = set.goal, pct = Math.min(100, Math.round(act / goal * 100));
  const en = deckStats("en"), zh = deckStats("zh");
  const newLeftEn = Math.max(0, set.newEn - st.newEn), newLeftZh = Math.max(0, set.newZh - st.newZh);
  const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d; });
  const vals = days.map(d => activity(S.stats[dateStr(d)])); const max = Math.max(goal, ...vals);
  const wd = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
  const hello = set.name ? `Chào ${esc(set.name)} 👋` : "Chào bạn 👋";
  const deckCard = (lang, deck) => {
    const s = deckStats(lang, deck);
    return `<div class="card deck-card ${lang}"><div class="row"><span class="tag ${lang}">${lang === "en" ? "EN" : "中文"}</span><h3>${esc(deck)}</h3></div>
      <div class="progress"><i style="width:${(s.learn + s.master) / s.total * 100}%;background:var(--${lang})"></i></div>
      <div class="deck-nums"><span><b>${s.due}</b> cần ôn</span><span><b>${s.neu}</b> mới</span><span><b>${s.master}</b> thuộc</span><span class="spacer"></span><span>${s.total} từ</span></div>
      <a class="btn" href="#/study?lang=${lang}&deck=${encodeURIComponent(deck)}">Học bộ này →</a></div>`;
  };
  view.innerHTML = `
  <div class="page-head"><div><h1>${hello}</h1><p>Học đều mỗi ngày 20–25 phút hiệu quả hơn học dồn 3 tiếng cuối tuần.</p></div></div>
  <div class="card hero">
    <div><h2>Buổi học hôm nay</h2>
      <p class="muted" style="margin:0 0 14px">${en.due + zh.due} thẻ cần ôn · ${newLeftEn} từ Anh mới · ${newLeftZh} từ Trung mới</p>
      <div class="row"><a class="btn primary big" href="#/study?lang=mix">▶ Học xen kẽ Anh + Trung</a>
      <a class="btn big" href="#/listen">🎧 Luyện nghe</a></div></div>
    <div class="ring" style="--p:${pct}"><div><div><b>${act}</b><br><span>/ ${goal} lượt</span></div></div></div>
    <span class="hero-art" aria-hidden="true">学</span>
  </div>
  <div class="grid g4" style="margin-top:16px">
    <div class="card stat"><i class="s-ico" style="--c:var(--warn)">🔥</i><b>${streak()}</b><span>ngày liên tiếp</span></div>
    <div class="card stat"><i class="s-ico" style="--c:var(--en)">EN</i><b>${en.learn + en.master}<small> / ${en.total}</small></b><span>từ tiếng Anh đã học</span></div>
    <div class="card stat"><i class="s-ico zh" style="--c:var(--zh)">中</i><b>${zh.learn + zh.master}<small> / ${zh.total}</small></b><span>từ tiếng Trung đã học</span></div>
    <div class="card stat"><i class="s-ico" style="--c:var(--ok)">✓</i><b>${st.total ? Math.round(st.ok / st.total * 100) : 0}%</b><span>trả lời đúng hôm nay</span></div>
  </div>
  <h2 style="margin:28px 0 12px;font-size:19px">Bộ từ vựng</h2>
  <div class="grid g3">${decksOf("en").map(d => deckCard("en", d)).join("")}${decksOf("zh").map(d => deckCard("zh", d)).join("")}</div>
  <div class="grid g2" style="margin-top:16px">
    <div class="card"><h3 style="margin:0 0 4px">7 ngày qua</h3><p class="small muted" style="margin:0">Số lượt học mỗi ngày (mục tiêu ${goal})</p>
      <div class="week">${vals.map((v, i) => `<div class="bar ${i === 6 ? "today" : ""}"><span>${v || ""}</span><i style="height:${v / max * 80}%"></i><span>${wd[days[i].getDay()]}</span></div>`).join("")}</div></div>
    <div class="card"><h3 style="margin:0 0 12px">Lộ trình 25 phút mỗi ngày</h3>
      <ol class="routine">
        <li><div><b>5' Thẻ từ</b> – ôn hết thẻ đến hạn trước, rồi mới học từ mới.</div></li>
        <li><div><b>5' Thanh điệu + Tập viết</b> – nghe đoán thanh, rồi viết 2–3 chữ vừa học theo đúng thứ tự nét.</div></li>
        <li><div><b>5' Đọc song ngữ</b> – bấm vào từ lạ, đọc to theo audio.</div></li>
        <li><div><b>5' Luyện nghe</b> – chép chính tả câu tiếng Anh, sắp xếp câu tiếng Trung.</div></li>
        <li><div><b>5' Luyện nói</b> – nhại lại (shadowing) mẫu câu thu mua, logistics.</div></li>
      </ol></div>
  </div>
  <div class="note" style="margin-top:16px">💡 <b>Lợi thế của người Việt:</b> khoảng 60–70% từ vựng tiếng Trung có âm Hán Việt. Ví dụ 准备 <i>chuẩn bị</i>, 介绍 <i>giới thiệu</i>, 合同 <i>hợp đồng</i>. Hãy luôn nhìn dòng Hán Việt trên thẻ để đoán nghĩa nhanh.</div>`;
};

/* ================= Thẻ từ ================= */
ROUTES.study = p => {
  if (!p.lang) return studySetup();
  const langs = p.mode === "hv" ? ["zh"] : p.lang === "mix" ? ["en", "zh"] : [p.lang];
  const deck = p.deck || "";
  const mode = p.mode || "recog";
  const st = stat();
  const pool = l => VOCAB.filter(v => v.lang === l && (!deck || v.deck === deck));
  let due = [], fresh = [];
  for (const l of langs) {
    due.push(...shuffle(pool(l).filter(v => isDue(S.cards[v.id]))));
    const left = Math.max(0, (l === "en" ? set.newEn - st.newEn : set.newZh - st.newZh));
    fresh.push(pool(l).filter(v => !S.cards[v.id]).slice(0, p.extra ? +p.extra : left));
  }
  // xen kẽ thẻ mới hai ngôn ngữ
  const freshMix = []; const [a = [], b = []] = fresh;
  for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i]) freshMix.push(a[i]); if (b[i]) freshMix.push(b[i]); }
  let queue = [...due, ...freshMix];
  if (!queue.length) {
    view.innerHTML = `<div class="study-wrap"><div class="card done-box"><div class="emoji">🎉</div><h2>Không còn thẻ nào cho hôm nay</h2>
      <p class="muted">Bạn đã ôn hết thẻ đến hạn và học đủ số từ mới trong ngày.</p>
      <div class="row" style="justify-content:center"><a class="btn primary" href="#/study?lang=${p.lang}&deck=${encodeURIComponent(deck)}&extra=5&mode=${mode}">+ Học thêm 5 từ mới</a>
      <a class="btn" href="#/read">Đọc song ngữ</a><a class="btn" href="#/home">Về tổng quan</a></div></div></div>`;
    return;
  }
  const total = queue.length; let done = 0, flipped = false, cur;
  const modeName = { recog: "Nhìn từ → nhớ nghĩa", recall: "Nhìn nghĩa → nhớ từ", listen: "Nghe → nhớ nghĩa", hv: "Hán Việt → nhớ chữ Hán" }[mode];
  function exHTML(v) {
    return `<div class="ex">${(v.ex || []).map(x => v.lang === "zh"
      ? `<div class="ex-item"><button class="icon-btn sm" data-say="${esc(zhText(x.zh))}" data-lang="zh">🔊</button><div>${zhHTML(x.zh, "sm")}<div class="v">${esc(x.vi || "")}${x.en ? ` <span class="muted">· ${enHTML(x.en)}</span>` : ""}</div></div></div>`
      : `<div class="ex-item"><button class="icon-btn sm" data-say="${esc(x.en)}" data-lang="en">🔊</button><div><div class="t">${enHTML(x.en)}</div><div class="v">${esc(x.vi)}</div></div></div>`).join("")}</div>`;
  }
  function frontHTML(v) {
    const zh = v.lang === "zh";
    if (mode === "recall") return `<div class="meaning">${esc(v.vi)}</div>${zh && v.hv ? `<div class="hv">${esc(v.hv)}</div>` : ""}<div class="gloss">${zh ? "Từ tiếng Trung là gì?" : "Từ tiếng Anh là gì?"}</div>`;
    if (mode === "hv" && zh) return `<div class="hv-big">${esc(v.hv)}</div><div class="meaning">${esc(v.vi)}</div><div class="gloss">Viết / nhớ lại chữ Hán và pinyin</div>`;
    if (mode === "listen") return `<button class="big-play" data-say="${esc(v.w)}" data-lang="${v.lang}">🔊</button><div class="gloss">Nghe và nhớ lại nghĩa</div>`;
    return zh ? `<div class="word zh">${wordPyHTML(v.w, v.py)}</div>${set.pyFront ? `<div class="pron">${pyHTML(v.py)}</div>` : ""}`
      : `<div class="word">${esc(v.w)}</div><div class="pron">/${esc(v.ipa)}/</div>`;
  }
  function backHTML(v) {
    const zh = v.lang === "zh";
    return (zh ? `<div class="word zh">${wordPyHTML(v.w, v.py)}</div><div class="pron">${pyHTML(v.py)}</div>`
      : `<div class="word">${esc(v.w)}</div><div class="pron">/${esc(v.ipa)}/ · <i>${esc(v.pos)}</i>${v.cefr ? ` · <span class="tag">${v.cefr}</span>` : ""}</div>`)
      + `<div class="meaning">${esc(v.vi)}</div>${zh && v.en ? `<div class="gloss">🇬🇧 ${esc(v.en)}</div>` : ""}
      ${zh ? hvBoxHTML(v.w, v.hv, v.vi, v.hvk, { py: v.py }) : ""}<hr>${exHTML(v)}`;
  }
  function draw() {
    cur = queue[0]; flipped = false;
    const c = S.cards[cur.id];
    view.innerHTML = `<div class="study-wrap">
      <div class="session-top"><a class="icon-btn" href="#/study" title="Thoát">✕</a><div class="progress"><i style="width:${done / total * 100}%"></i></div><span class="small muted">${done}/${total}</span></div>
      <div class="card fc" id="fc"><span class="tag ${cur.lang} lang-tag">${cur.lang === "en" ? "ENGLISH" : "中文"} · ${c ? "Ôn tập" : "Từ mới"}</span>
        <span class="tag deck-tag">${esc(cur.deck)}</span>
        <div id="face">${frontHTML(cur)}</div>
        ${mode !== "listen" ? `<button class="icon-btn" data-say="${esc(cur.w)}" data-lang="${cur.lang}" title="Nghe">🔊</button>` : ""}
      </div>
      <div id="ctl"><button class="btn primary big reveal-btn" id="flip">Lật thẻ <kbd style="color:#fff;border-color:#fff8">Space</kbd></button></div>
      <p class="small muted" style="text-align:center;margin-top:14px">${modeName} · Phím tắt: Space lật thẻ, 1–4 chấm điểm, R nghe lại</p></div>`;
    $("#flip").onclick = flip;
    if (set.autoplay && mode !== "recall" && !(mode === "hv" && cur.lang === "zh")) speak(cur.w, cur.lang);
  }
  function flip() {
    if (flipped) return; flipped = true;
    $("#face").innerHTML = backHTML(cur);
    if ((mode === "recall" || mode === "hv") && set.autoplay) speak(cur.w, cur.lang);
    const labels = [["Quên", "g1"], ["Khó", "g2"], ["Nhớ", "g3"], ["Dễ", "g4"]];
    $("#ctl").innerHTML = `<div class="grade">${labels.map(([t, k], i) => `<button class="${k}" data-g="${i + 1}">${t}<small>${ivlText(nextState(cur.id, i + 1).ivl)}</small></button>`).join("")}</div>`;
    $$("#ctl [data-g]").forEach(b => b.onclick = () => answer(+b.dataset.g));
  }
  function answer(g) {
    grade(cur.id, g); queue.shift();
    if (g === 1) queue.splice(Math.min(3, queue.length), 0, cur); else done++;
    if (!queue.length) return finish();
    draw();
  }
  function finish() {
    view.innerHTML = `<div class="study-wrap"><div class="card done-box"><div class="emoji">✅</div><h2>Xong buổi ôn thẻ!</h2>
      <p class="muted">Bạn vừa hoàn thành ${total} thẻ. Bước tiếp theo: đọc vài câu song ngữ có chứa các từ vừa học.</p>
      <div class="row" style="justify-content:center"><a class="btn primary" href="#/read">📖 Đọc song ngữ</a><a class="btn" href="#/listen">🎧 Luyện nghe</a><a class="btn" href="#/home">Tổng quan</a></div></div></div>`;
    keyHandler = null;
  }
  keyHandler = e => {
    if (e.code === "Space" || e.key === "Enter") { e.preventDefault(); flip(); }
    else if (flipped && /^[1-4]$/.test(e.key)) answer(+e.key);
    else if (e.key.toLowerCase() === "r") speak(cur.w, cur.lang);
  };
  draw();
};
function studySetup() {
  let lang = "mix", deck = "", mode = "recog";
  const paint = () => {
    const decks = lang === "mix" ? [] : decksOf(lang);
    const s = lang === "mix" ? null : deckStats(lang, deck);
    const en = deckStats("en"), zh = deckStats("zh");
    view.innerHTML = `<div class="page-head"><div><h1>Thẻ từ – lặp lại ngắt quãng</h1><p>Thẻ bạn nhớ tốt sẽ xuất hiện thưa dần (1 → 3 → 7 → 20 ngày…), thẻ hay quên sẽ quay lại sớm.</p></div></div>
    <div class="card" style="max-width:720px">
      <p class="small muted" style="margin:0 0 6px">Ngôn ngữ</p>
      <div class="seg" id="lang">${[["mix", "Anh + Trung xen kẽ"], ["en", "Tiếng Anh"], ["zh", "Tiếng Trung"]].map(([k, t]) => `<button data-k="${k}" class="${lang === k ? "on" : ""}">${t}</button>`).join("")}</div>
      ${decks.length ? `<p class="small muted" style="margin:16px 0 6px">Bộ từ</p><div class="row" id="deck"><button class="chip ${deck ? "" : "on"}" data-k="">Tất cả</button>${decks.map(d => `<button class="chip ${deck === d ? "on" : ""}" data-k="${esc(d)}">${esc(d)}</button>`).join("")}</div>` : ""}
      <p class="small muted" style="margin:16px 0 6px">Kiểu luyện</p>
      <div class="seg" id="mode">${[["recog", "Từ → Nghĩa"], ["recall", "Nghĩa → Từ"], ["listen", "Nghe → Nghĩa"], ...(lang === "en" ? [] : [["hv", "Hán Việt → Chữ Hán"]])].map(([k, t]) => `<button data-k="${k}" class="${mode === k ? "on" : ""}">${t}</button>`).join("")}</div>
      <div class="note" style="margin:18px 0">${lang === "mix"
        ? `Cần ôn: <b>${en.due}</b> thẻ Anh, <b>${zh.due}</b> thẻ Trung. Từ mới hôm nay: tối đa ${set.newEn} Anh + ${set.newZh} Trung.`
        : `Bộ đang chọn: <b>${s.total}</b> từ · <b>${s.due}</b> cần ôn · <b>${s.neu}</b> chưa học · <b>${s.master}</b> đã thuộc.`}
        <br><span class="small">Mẹo: chấm <b>Quên</b> một cách trung thực — thẻ sẽ quay lại ngay trong buổi học.</span></div>
      <a class="btn primary big" href="#/study?lang=${lang}&deck=${encodeURIComponent(deck)}&mode=${mode}">▶ Bắt đầu</a>
    </div>`;
    $$("#lang button").forEach(b => b.onclick = () => { lang = b.dataset.k; deck = ""; paint(); });
    $$("#deck button").forEach(b => b.onclick = () => { deck = b.dataset.k; paint(); });
    $$("#mode button").forEach(b => b.onclick = () => { mode = b.dataset.k; paint(); });
  };
  paint();
}

/* ================= Đọc song ngữ ================= */
const RD = { lv: 0, q: "", page: 0, py: true, en: true, vi: true };
ROUTES.read = () => {
  const paint = () => {
    const q = RD.q.trim().toLowerCase();
    const list = D.reading.filter(s => (!RD.lv || s.lv === RD.lv) && (!q || s.en.toLowerCase().includes(q) || s.vi.toLowerCase().includes(q) || zhText(s.zh).includes(q)));
    const per = 20, pages = Math.max(1, Math.ceil(list.length / per)); RD.page = Math.min(RD.page, pages - 1);
    const items = list.slice(RD.page * per, RD.page * per + per);
    view.innerHTML = `<div class="page-head"><div><h1>Đọc song ngữ Anh – Trung – Việt</h1><p>${D.reading.length} câu thật từ Tatoeba, xếp từ dễ đến khó. Bấm vào từ bất kỳ để tra nghĩa và nghe phát âm.</p></div></div>
    <div class="toolbar">
      <div class="seg" id="lv">${[[0, "Tất cả"], [1, "HSK 1"], [2, "HSK 2"], [3, "Nâng cao"]].map(([k, t]) => `<button data-k="${k}" class="${RD.lv === k ? "on" : ""}">${t}</button>`).join("")}</div>
      <input type="text" id="q" placeholder="Tìm câu (Anh / Trung / Việt)…" value="${esc(RD.q)}" style="flex:1;min-width:180px">
    </div>
    <div class="toolbar">
      <label class="switch"><input type="checkbox" id="t-py" ${RD.py ? "checked" : ""}>Pinyin</label>
      <label class="switch"><input type="checkbox" id="t-tone" ${set.toneColor ? "checked" : ""}>Tô màu thanh điệu</label>
      <label class="switch"><input type="checkbox" id="t-en" ${RD.en ? "checked" : ""}>Hiện tiếng Anh</label>
      <label class="switch"><input type="checkbox" id="t-vi" ${RD.vi ? "checked" : ""}>Hiện tiếng Việt</label>
      <span class="spacer"></span><span class="small muted">${list.length} câu</span>
    </div>
    <div class="card" style="padding:0" id="list">${items.map(s => {
      const i = D.reading.indexOf(s), saved = S.notebook.sents.includes(i);
      return `<div class="sent"><div>${zhHTML(s.zh)}</div>
        <div class="acts"><button class="icon-btn sm" data-say="${esc(zhText(s.zh))}" data-lang="zh" title="Nghe tiếng Trung">中</button>
        <button class="icon-btn sm" data-say="${esc(s.en)}" data-lang="en" title="Nghe tiếng Anh">EN</button>
        <button class="icon-btn sm" data-sent="${i}" title="Lưu câu">${saved ? "★" : "☆"}</button></div>
        <div class="en-line ${RD.en ? "" : "mask"}"><span class="lvl l${s.lv}">${["", "HSK1", "HSK2", "NC"][s.lv]}</span>${enHTML(s.en)}</div>
        <div class="vi-line ${RD.vi ? "" : "mask"}">${esc(s.vi)}</div></div>`;
    }).join("") || `<div class="empty">Không tìm thấy câu nào.</div>`}</div>
    <div class="pager"><button class="btn" id="prev" ${RD.page ? "" : "disabled"}>← Trước</button><span class="muted small">Trang ${RD.page + 1}/${pages}</span><button class="btn" id="next" ${RD.page < pages - 1 ? "" : "disabled"}>Sau →</button></div>
    <p class="small muted" style="margin-top:16px">💡 Cách luyện: tắt tiếng Việt và tiếng Anh, tự dịch câu tiếng Trung trong đầu, rồi bấm vào dòng mờ để kiểm tra. Bấm 中 để nghe và đọc to theo.</p>`;
    $("#list").classList.toggle("hide-py", !RD.py);
    $$("#lv button").forEach(b => b.onclick = () => { RD.lv = +b.dataset.k; RD.page = 0; paint(); });
    $("#q").oninput = e => { RD.q = e.target.value; RD.page = 0; clearTimeout(RD.t); RD.t = setTimeout(() => { paint(); const el = $("#q"); el.focus(); el.setSelectionRange(el.value.length, el.value.length); }, 300); };
    $("#t-py").onchange = e => { RD.py = e.target.checked; $("#list").classList.toggle("hide-py", !RD.py); };
    $("#t-tone").onchange = e => { set.toneColor = e.target.checked; save(); view.classList.toggle("tone-on", set.toneColor); };
    $("#t-en").onchange = e => { RD.en = e.target.checked; paint(); };
    $("#t-vi").onchange = e => { RD.vi = e.target.checked; paint(); };
    $("#prev").onclick = () => { RD.page--; paint(); scrollTo(0, 0); };
    $("#next").onclick = () => { RD.page++; paint(); scrollTo(0, 0); };
    $$("[data-sent]").forEach(b => b.onclick = () => {
      const i = +b.dataset.sent, a = S.notebook.sents, k = a.indexOf(i);
      k >= 0 ? a.splice(k, 1) : a.push(i); save(); b.textContent = k >= 0 ? "☆" : "★"; toast(k >= 0 ? "Đã bỏ lưu" : "Đã lưu câu ⭐");
    });
  };
  paint();
};

/* ================= Luyện nghe ================= */
const LS = { mode: "dict", lv: 1 };
function lcsDiff(a, b) { // a: đáp án, b: bài làm → [{t, k: ok|miss|add}]
  const n = a.length, m = b.length, dp = [...Array(n + 1)].map(() => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < n && j < m) { if (a[i] === b[j]) { out.push({ t: a[i], k: "ok" }); i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) out.push({ t: a[i++], k: "miss" }); else out.push({ t: b[j++], k: "add" }); }
  while (i < n) out.push({ t: a[i++], k: "miss" }); while (j < m) out.push({ t: b[j++], k: "add" });
  return { out, score: n ? dp[0][0] / n : 0 };
}
const enWords = s => s.toLowerCase().replace(/[’]/g, "'").replace(/[^a-z0-9' ]+/g, " ").split(/\s+/).filter(Boolean);
const zhChars = s => [...s].filter(c => /[㐀-鿿0-9a-zA-Z]/.test(c));
function sentencePool(maxLen) {
  return D.reading.filter(s => (LS.lv === 0 || s.lv <= LS.lv) && s.n <= maxLen && s.n >= 3);
}
ROUTES.listen = () => {
  const modes = [["dict", "✍️ Chép chính tả (Anh)"], ["mcq", "👂 Nghe hiểu (Trung)"], ["orderZh", "🧩 Sắp xếp câu (Trung)"], ["orderEn", "🧩 Sắp xếp câu (Anh)"]];
  view.innerHTML = `<div class="page-head"><div><h1>Luyện nghe</h1><p>Nghe trước – nhìn sau. Bấm 🔊 nhiều lần tùy thích, chọn tốc độ chậm nếu cần.</p></div></div>
    <div class="toolbar"><div class="seg" id="lm">${modes.map(([k, t]) => `<button data-k="${k}" class="${LS.mode === k ? "on" : ""}">${t}</button>`).join("")}</div>
    <span class="spacer"></span><div class="seg" id="ll">${[[1, "Dễ"], [2, "Vừa"], [0, "Khó"]].map(([k, t]) => `<button data-k="${k}" class="${LS.lv === k ? "on" : ""}">${t}</button>`).join("")}</div></div>
    <div class="prac"><div class="card" id="ex"></div><p class="small muted" style="text-align:center">Phím tắt: <kbd>R</kbd> nghe lại · <kbd>Enter</kbd> kiểm tra / câu tiếp</p></div>`;
  $$("#lm button").forEach(b => b.onclick = () => { LS.mode = b.dataset.k; ROUTES.listen(); });
  $$("#ll button").forEach(b => b.onclick = () => { LS.lv = +b.dataset.k; ROUTES.listen(); });
  ({ dict: exDictation, mcq: exMcq, orderZh: () => exOrder("zh"), orderEn: () => exOrder("en") })[LS.mode]();
};
const playBar = (text, lang) => `<div class="row" style="justify-content:center;gap:14px;margin:6px 0 18px">
  <button class="big-play" data-say="${esc(text)}" data-lang="${lang}">🔊</button>
  <button class="btn" data-say="${esc(text)}" data-lang="${lang}" data-rate="0.6">🐢 Chậm</button></div>`;
function exDictation() {
  const pool = D.reading.filter(s => { const n = s.en.split(" ").length; return LS.lv === 1 ? n <= 6 : LS.lv === 2 ? n > 4 && n <= 10 : n > 7; });
  const s = pick(pool.length ? pool : D.reading); const box = $("#ex"); let checked = false;
  box.innerHTML = `<p class="muted small" style="margin:0 0 6px;text-align:center">Nghe và gõ lại câu tiếng Anh</p>${playBar(s.en, "en")}
    <input type="text" id="ans" placeholder="Gõ những gì bạn nghe được…" style="width:100%;font-size:17px" autocomplete="off">
    <div id="fb"></div><div class="row" style="margin-top:14px"><button class="btn" id="hint">Gợi ý nghĩa</button><span class="spacer"></span><button class="btn primary" id="go">Kiểm tra</button></div>`;
  setTimeout(() => speak(s.en, "en"), 300); $("#ans").focus();
  const go = () => {
    if (checked) return exDictation(); checked = true;
    const { out, score } = lcsDiff(enWords(s.en), enWords($("#ans").value));
    const ok = score >= 0.9; logPractice(ok);
    $("#fb").innerHTML = `<div class="feedback ${ok ? "ok" : "no"}">${ok ? "Chính xác! 🎉" : `Đúng ${Math.round(score * 100)}%`} </div>
      <p class="diff" style="font-size:17px">${out.map(x => `<span class="${x.k}">${esc(x.t)}</span>`).join(" ")}</p>
      <p style="margin:4px 0">${enHTML(s.en)}</p><p class="muted" style="margin:0">${esc(s.vi)}</p>
      <div style="margin-top:10px">${zhHTML(s.zh, "sm")}</div>`;
    $("#go").textContent = "Câu tiếp →";
  };
  $("#go").onclick = go; $("#ans").onkeydown = e => { if (e.key === "Enter") go(); };
  $("#hint").onclick = () => toast(s.vi);
  keyHandler = e => { if (e.key.toLowerCase() === "r") speak(s.en, "en"); if (e.key === "Enter" && checked) exDictation(); };
}
function exMcq() {
  const pool = sentencePool(LS.lv === 1 ? 10 : LS.lv === 2 ? 14 : 30);
  const s = pick(pool); const text = zhText(s.zh);
  const opts = shuffle([s, ...shuffle(pool.filter(x => x !== s && x.vi !== s.vi)).slice(0, 3)]);
  const box = $("#ex"); let answered = false;
  box.innerHTML = `<p class="muted small" style="margin:0 0 6px;text-align:center">Nghe câu tiếng Trung và chọn nghĩa đúng</p>${playBar(text, "zh")}
    <div class="choices">${opts.map((o, i) => `<button class="choice" data-i="${i}"><kbd>${i + 1}</kbd> ${esc(o.vi)}</button>`).join("")}</div><div id="fb"></div>`;
  setTimeout(() => speak(text, "zh"), 300);
  const choose = i => {
    if (answered) return; answered = true; const ok = opts[i] === s; logPractice(ok);
    $$(".choice").forEach((b, k) => { if (opts[k] === s) b.classList.add("right"); else if (k === i) b.classList.add("wrong"); });
    $("#fb").innerHTML = `<div class="feedback ${ok ? "ok" : "no"}">${ok ? "Đúng rồi! 🎉" : "Chưa đúng, nghe lại câu nhé."}</div>
      <div style="margin-top:10px">${zhHTML(s.zh)}</div><p style="margin:2px 0">${enHTML(s.en)}</p>
      <div class="row" style="margin-top:10px"><span class="spacer"></span><button class="btn primary" id="nx">Câu tiếp →</button></div>`;
    $("#nx").onclick = exMcq;
  };
  $$(".choice").forEach(b => b.onclick = () => choose(+b.dataset.i));
  keyHandler = e => { if (/^[1-4]$/.test(e.key)) choose(+e.key - 1); if (e.key.toLowerCase() === "r") speak(text, "zh"); if (e.key === "Enter" && answered) exMcq(); };
}
function exOrder(lang) {
  let s, pieces;
  if (lang === "zh") {
    const pool = sentencePool(LS.lv === 1 ? 9 : LS.lv === 2 ? 12 : 18).filter(x => x.zh.filter(t => t[1]).length >= 3);
    s = pick(pool); pieces = s.zh.filter(t => t[1]).map(t => t[0]);
  } else {
    const pool = D.reading.filter(x => { const n = enWords(x.en).length; return LS.lv === 1 ? n >= 3 && n <= 5 : LS.lv === 2 ? n >= 5 && n <= 8 : n >= 7 && n <= 12; });
    s = pick(pool); pieces = s.en.replace(/[.!?。]+$/, "").split(/\s+/);
  }
  const text = lang === "zh" ? zhText(s.zh) : s.en;
  let bank = shuffle(pieces.map((t, i) => ({ t, i }))); if (bank.every((p, k) => p.i === k) && bank.length > 1) bank.reverse();
  let ans = []; let checked = false;
  const box = $("#ex");
  const paint = () => {
    box.innerHTML = `<p class="muted small" style="margin:0 0 4px;text-align:center">Sắp xếp thành câu đúng – nghĩa: <b>${esc(s.vi)}</b></p>${playBar(text, lang)}
      <div class="answer" id="ans">${ans.map((p, k) => `<button class="piece ${lang}" data-a="${k}">${esc(p.t)}</button>`).join("") || `<span class="muted small">Bấm vào các mảnh bên dưới…</span>`}</div>
      <div class="bank" id="bank">${bank.map((p, k) => `<button class="piece ${lang}" data-b="${k}">${esc(p.t)}</button>`).join("")}</div>
      <div id="fb"></div><div class="row" style="margin-top:10px"><button class="btn" id="clr">Làm lại</button><span class="spacer"></span><button class="btn primary" id="go" ${bank.length ? "disabled" : ""}>Kiểm tra</button></div>`;
    $$("[data-b]").forEach(b => b.onclick = () => { if (checked) return; ans.push(bank.splice(+b.dataset.b, 1)[0]); paint(); });
    $$("[data-a]").forEach(b => b.onclick = () => { if (checked) return; bank.push(ans.splice(+b.dataset.a, 1)[0]); paint(); });
    $("#clr").onclick = () => { if (checked) return; bank = shuffle([...bank, ...ans]); ans = []; paint(); };
    $("#go").onclick = check;
  };
  const check = () => {
    if (checked) return exOrder(lang); checked = true;
    const sep = lang === "zh" ? "" : " ";
    const ok = ans.map(p => p.t).join(sep).toLowerCase() === pieces.join(sep).toLowerCase(); logPractice(ok);
    $("#fb").innerHTML = `<div class="feedback ${ok ? "ok" : "no"}">${ok ? "Chuẩn rồi! 🎉" : "Chưa đúng. Câu đúng là:"}</div>
      <div style="margin-top:8px">${lang === "zh" ? zhHTML(s.zh) + `<p style="margin:2px 0">${enHTML(s.en)}</p>` : `<p style="font-size:18px;margin:4px 0">${enHTML(s.en)}</p>` + zhHTML(s.zh, "sm")}</div>`;
    $("#go").textContent = "Câu tiếp →"; $("#go").disabled = false; $("#go").onclick = () => exOrder(lang);
    speak(text, lang);
  };
  paint(); setTimeout(() => speak(text, lang), 300);
  keyHandler = e => { if (e.key.toLowerCase() === "r") speak(text, lang); if (e.key === "Enter") { if (checked) exOrder(lang); else if (!bank.length) check(); } };
}

/* ================= Luyện nói ================= */
const SP = { src: "phrases", lang: "en", i: 0 };
ROUTES.speak = () => {
  const list = SP.src === "phrases" ? D.phrases : D.reading.filter(s => s.n <= 14);
  SP.i = Math.min(SP.i, list.length - 1);
  const s = list[SP.i]; const text = SP.lang === "zh" ? zhText(s.zh) : s.en;
  view.innerHTML = `<div class="page-head"><div><h1>Luyện nói – Shadowing</h1><p>Nghe → nhại lại ngay, đúng nhịp và ngữ điệu → máy chấm độ khớp.</p></div></div>
    <div class="toolbar"><div class="seg" id="sl">${[["en", "Tiếng Anh"], ["zh", "Tiếng Trung"]].map(([k, t]) => `<button data-k="${k}" class="${SP.lang === k ? "on" : ""}">${t}</button>`).join("")}</div>
    <div class="seg" id="ss">${[["phrases", "Mẫu câu công việc"], ["reading", "Câu ngắn đời thường"]].map(([k, t]) => `<button data-k="${k}" class="${SP.src === k ? "on" : ""}">${t}</button>`).join("")}</div></div>
    <div class="prac"><div class="card" style="text-align:center">
      <div class="row"><span class="tag">${SP.src === "phrases" ? esc(s.topic) : "Câu " + (SP.i + 1)}</span><span class="spacer"></span><span class="small muted">${SP.i + 1}/${list.length}</span></div>
      <div style="margin:18px 0 6px">${SP.lang === "zh" ? zhHTML(s.zh) : `<div style="font-size:24px;font-weight:600">${enHTML(s.en)}</div>`}</div>
      <p class="muted" style="margin:0 0 18px">${esc(s.vi)}${SP.lang === "zh" ? ` · <span class="small">${esc(s.en)}</span>` : ""}</p>
      <div class="row" style="justify-content:center;gap:14px">
        <button class="btn" data-say="${esc(text)}" data-lang="${SP.lang}" data-rate="0.6">🐢 Chậm</button>
        <button class="big-play" data-say="${esc(text)}" data-lang="${SP.lang}">🔊</button>
        <button class="big-play mic" id="mic" title="Bấm rồi nói">🎙️</button></div>
      <div id="res" style="margin-top:18px"></div>
      ${SR ? "" : `<div class="note warn" style="margin-top:14px">Trình duyệt này chưa hỗ trợ nhận dạng giọng nói. Mở web bằng <b>Chrome</b> hoặc <b>Edge</b> để được chấm điểm. Bạn vẫn có thể nghe và nhại lại.</div>`}
      <div class="row" style="margin-top:18px"><button class="btn" id="pv" ${SP.i ? "" : "disabled"}>← Câu trước</button><span class="spacer"></span><button class="btn" id="rnd">🎲 Ngẫu nhiên</button><button class="btn primary" id="nx">Câu tiếp →</button></div>
    </div>
    <a class="card dlg-promo" href="#/dialogues">💬 <b>Muốn shadowing cả một cuộc hội thoại công việc?</b> Vào <u>Hội thoại & Shadowing</u>: 18 tình huống thu mua – logistics, có chế độ nhập vai.</a>
    <div class="card small" style="margin-top:16px"><b>Cách shadowing hiệu quả</b><ol style="margin:6px 0 0;padding-left:20px">
      <li>Nghe 2 lần ở tốc độ chậm, nhìn câu chữ.</li><li>Nghe tốc độ thường, nói đè theo cùng lúc (không cần hiểu hết).</li>
      <li>Bấm 🎙️ và tự nói cả câu. Đạt từ 80% trở lên thì sang câu tiếp.</li><li>Tiếng Trung: chú ý thanh điệu hơn tốc độ.</li></ol></div></div>`;
  $$("#sl button").forEach(b => b.onclick = () => { SP.lang = b.dataset.k; ROUTES.speak(); });
  $$("#ss button").forEach(b => b.onclick = () => { SP.src = b.dataset.k; SP.i = 0; ROUTES.speak(); });
  $("#pv").onclick = () => { SP.i--; ROUTES.speak(); };
  $("#nx").onclick = () => { SP.i = (SP.i + 1) % list.length; ROUTES.speak(); };
  $("#rnd").onclick = () => { SP.i = Math.random() * list.length | 0; ROUTES.speak(); };
  const mic = $("#mic");
  mic.onclick = () => {
    if (!SR) { toast("Hãy mở bằng Chrome hoặc Edge để dùng micro"); return; }
    speechSynthesis.cancel();
    const r = new SR(); r.lang = SP.lang === "zh" ? "zh-CN" : "en-US"; r.interimResults = false; r.maxAlternatives = 3;
    mic.classList.add("rec"); $("#res").innerHTML = `<p class="muted">Đang nghe… hãy nói câu trên</p>`;
    r.onresult = e => {
      const alts = [...e.results[0]].map(a => a.transcript);
      const target = SP.lang === "zh" ? zhChars(text) : enWords(text);
      let best = null;
      for (const said of alts) { const d = lcsDiff(target, SP.lang === "zh" ? zhChars(said) : enWords(said)); if (!best || d.score > best.score) best = { ...d, said }; }
      const pct = Math.round(best.score * 100); logPractice(pct >= 80);
      $("#res").innerHTML = `<div class="score" style="color:${pct >= 80 ? "var(--ok)" : pct >= 50 ? "var(--warn)" : "var(--bad)"}">${pct}%</div>
        <p class="diff" style="font-size:19px">${best.out.filter(x => x.k !== "add").map(x => `<span class="${x.k}">${esc(x.t)}</span>`).join(SP.lang === "zh" ? "" : " ")}</p>
        <p class="small muted">Máy nghe được: “${esc(best.said)}”</p>
        <p class="small">${pct >= 80 ? "Rất tốt! Sang câu tiếp nhé." : "Chữ gạch đỏ là phần máy chưa nghe rõ. Nghe chậm lại rồi thử lần nữa."}</p>`;
    };
    r.onerror = e => { $("#res").innerHTML = `<p class="muted">Không nhận được giọng nói (${esc(e.error)}). Kiểm tra quyền micro của trình duyệt.</p>`; };
    r.onend = () => mic.classList.remove("rec");
    r.start();
  };
  setTimeout(() => speak(text, SP.lang), 300);
};

/* ================= Thanh điệu ================= */
const TONES = [
  { n: 1, name: "Thanh 1", mark: "ā", vi: "Ngang, cao, giữ đều (cao hơn thanh ngang tiếng Việt)", path: "M5 8 L55 8" },
  { n: 2, name: "Thanh 2", mark: "á", vi: "Đi lên, giống thanh sắc", path: "M5 28 L55 6" },
  { n: 3, name: "Thanh 3", mark: "ǎ", vi: "Xuống thấp rồi lên, gần thanh hỏi", path: "M5 16 Q25 38 55 10" },
  { n: 4, name: "Thanh 4", mark: "à", vi: "Rơi mạnh, dứt khoát, giữa huyền và nặng", path: "M5 6 L55 30" },
];
const toneSvg = p => `<svg viewBox="0 0 60 36"><path d="${p}" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>`;
const TN = { score: 0, total: 0, streak: 0 };
ROUTES.tones = () => {
  const pool = D.zhVocab.filter(v => [...v.w].length === 1 && splitPy(v.py).length === 1 && toneOf(v.py) > 0);
  const v = pick(pool), t = toneOf(v.py); let answered = false;
  view.innerHTML = `<div class="page-head"><div><h1>Luyện thanh điệu tiếng Trung</h1><p>Nghe một chữ và đoán thanh điệu. Người Việt có lợi thế vì tiếng Việt cũng có thanh.</p></div>
    <div class="card" style="padding:10px 16px"><b>${TN.score}/${TN.total}</b> <span class="muted small">đúng</span> · 🔥 ${TN.streak}</div></div>
    <div class="prac"><div class="card" style="text-align:center">
      ${playBar(v.w, "zh")}
      <div class="tone-grid">${TONES.map(x => `<button class="tone-btn" data-t="${x.n}" style="color:var(--t${x.n})">${toneSvg(x.path)}<b>${x.name} · ${x.mark}</b><small>${x.vi}</small></button>`).join("")}</div>
      <div id="fb"></div></div>
      <p class="small muted" style="text-align:center">Phím tắt: <kbd>1</kbd>–<kbd>4</kbd> chọn thanh · <kbd>R</kbd> nghe lại · <kbd>Enter</kbd> chữ tiếp</p>
      <div class="card small" style="margin-top:10px"><b>Mẹo nhớ:</b> thanh 3 khi đứng trước thanh 3 khác sẽ đọc thành thanh 2 (你好 nǐ hǎo → ní hǎo). 不 bù đứng trước thanh 4 đọc thành bú (不是 bú shì). 一 yī đổi thanh theo chữ đứng sau.</div></div>`;
  setTimeout(() => speak(v.w, "zh", 0.8), 300);
  const choose = n => {
    if (answered) return; answered = true; const ok = n === t;
    TN.total++; if (ok) { TN.score++; TN.streak++; } else TN.streak = 0; logPractice(ok);
    $$(".tone-btn").forEach(b => { const k = +b.dataset.t; if (k === t) b.classList.add("right"); else if (k === n) b.classList.add("wrong"); });
    $("#fb").innerHTML = `<div class="feedback ${ok ? "ok" : "no"}" style="display:flex;align-items:center;gap:16px;justify-content:center">
      <span class="zh" style="font-size:44px">${wordPyHTML(v.w, v.py)}</span><span style="text-align:left"><b style="font-size:20px">${pyHTML(v.py)}</b><br>${esc(v.vi)} · <i>${esc(v.hv)}</i></span></div>
      <button class="btn primary" style="margin-top:12px" id="nx">Chữ tiếp →</button>`;
    $("#nx").onclick = ROUTES.tones;
  };
  $$(".tone-btn").forEach(b => b.onclick = () => choose(+b.dataset.t));
  keyHandler = e => { if (/^[1-4]$/.test(e.key)) choose(+e.key); if (e.key.toLowerCase() === "r") speak(v.w, "zh", 0.8); if (e.key === "Enter" && answered) ROUTES.tones(); };
};

/* ================= Tập viết chữ Hán ================= */
const WR = { deck: "HSK1", idx: 0, ci: 0, custom: "", mode: "watch" };
function loadStrokes(cb) {
  if (window.STROKES) return cb();
  const s = document.createElement("script"); s.src = "data/strokes.js";
  s.onload = cb; s.onerror = () => toast("Không tải được dữ liệu nét chữ"); document.head.appendChild(s);
}
const RULES = [
  ["十", "Ngang trước, sổ sau"], ["人", "Phẩy trước, mác sau"], ["三", "Trên trước, dưới sau"], ["好", "Trái trước, phải sau"],
  ["月", "Ngoài trước, trong sau"], ["国", "Vào nhà trước, đóng cửa sau"], ["小", "Giữa trước, hai bên sau"],
];
const gridSvg = `<svg class="mi-grid" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 0L100 100M100 0L0 100M50 0V100M0 50H100" /></svg>`;
ROUTES.write = () => {
  view.innerHTML = `<div class="page-head"><div><h1>Tập viết chữ Hán</h1><p>Xem thứ tự nét, rồi tự viết bằng chuột hoặc ngón tay. Viết đúng nét mới được đi tiếp.</p></div></div><div class="empty">Đang tải dữ liệu nét chữ…</div>`;
  loadStrokes(paintWrite);
};
function paintWrite() {
  if (!location.hash.startsWith("#/write")) return;
  const decks = decksOf("zh");
  const list = D.zhVocab.filter(v => v.deck === WR.deck);
  WR.idx = Math.min(WR.idx, list.length - 1);
  const v = WR.custom ? (D.zhVocab.find(x => x.w === WR.custom) || { w: WR.custom, py: (D.dict[WR.custom] || [""])[0], hv: (D.dict[WR.custom] || [])[2] || "", vi: (D.dict[WR.custom] || [])[1] || "" }) : list[WR.idx];
  const chars = [...v.w].filter(c => window.STROKES[c]);
  WR.ci = Math.min(WR.ci, Math.max(0, chars.length - 1));
  const ch = chars[WR.ci];
  const nStroke = ch ? window.STROKES[ch].strokes.length : 0;
  const wdone = w => [...w].every(c => S.write[c]?.ok);
  view.innerHTML = `<div class="page-head"><div><h1>Tập viết chữ Hán</h1><p>Xem thứ tự nét, rồi tự viết bằng chuột hoặc ngón tay. Viết đúng nét mới được đi tiếp.</p></div>
    <div class="card" style="padding:10px 16px"><b>${Object.values(S.write).filter(x => x.ok).length}</b> <span class="muted small">chữ đã viết đúng</span></div></div>
    <div class="toolbar">${decks.map(d => `<button class="chip ${!WR.custom && WR.deck === d ? "on" : ""}" data-deck="${esc(d)}">${esc(d)}</button>`).join("")}</div>
    <div class="write-layout">
      <div class="card write-board">
        <div class="row" style="width:100%">
          <button class="icon-btn" id="w-prev" title="Từ trước" ${WR.custom || WR.idx ? "" : "disabled"}>‹</button>
          <div class="write-word"><span class="zh tone-on">${wordPyHTML(v.w, v.py)}</span>
            <div><div class="tone-on" style="font-size:18px;font-weight:600">${pyHTML(v.py)}</div><div class="hv">${esc(v.hv)}</div></div></div>
          <button class="icon-btn" data-say="${esc(v.w)}" data-lang="zh" title="Nghe">🔊</button>
          <span class="spacer"></span>
          <button class="icon-btn" id="w-next" title="Từ tiếp">›</button>
        </div>
        <div class="meaning-line">${esc(v.vi)}</div>
        ${chars.length > 1 ? `<div class="seg char-tabs">${chars.map((c, i) => `<button data-ci="${i}" class="${i === WR.ci ? "on" : ""}">${c}${S.write[c]?.ok ? " ✓" : ""}</button>`).join("")}</div>` : ""}
        <div class="seg" id="w-mode">${[["watch", "▶ Xem mẫu"], ["step", "👣 Từng nét"], ["quiz", "✍️ Viết theo"], ["test", "🏆 Viết không mẫu"]].map(([k, t]) => `<button data-m="${k}" class="${WR.mode === k ? "on" : ""}">${t}</button>`).join("")}</div>
        <div class="hz-box" id="hz">${gridSvg}<div id="hz-target"></div></div>
        <div id="w-info" class="w-info"></div>
        <div class="row" id="w-ctl" style="justify-content:center"></div>
        <p class="small muted" style="margin:4px 0 0;text-align:center">${ch ? `Chữ <b class="zh">${ch}</b> có <b>${nStroke}</b> nét · phần <span style="color:var(--zh);font-weight:700">màu đỏ</span> là bộ thủ` : "Chưa có dữ liệu nét cho từ này"}</p>
      </div>
      <div class="grid" style="gap:16px;align-content:start">
        <div class="card"><h3 style="margin:0 0 10px">Chọn từ (${list.length})</h3>
          <div class="word-pick">${list.map((x, i) => `<button class="wp ${!WR.custom && i === WR.idx ? "on" : ""} ${wdone(x.w) ? "done" : ""}" data-i="${i}" title="${esc(x.py)} – ${esc(x.vi)}">${esc(x.w)}</button>`).join("")}</div></div>
        <div class="card"><h3 style="margin:0 0 4px">7 quy tắc bút thuận</h3><p class="small muted" style="margin:0 0 10px">Bấm vào chữ ví dụ để xem cách viết.</p>
          <div class="rules">${RULES.map(([c, r]) => `<button class="rule" data-c="${c}"><span class="zh">${c}</span><span>${r}</span></button>`).join("")}</div>
          <p class="small muted" style="margin:12px 0 0">8 nét cơ bản: ngang 一, sổ 丨, phẩy 丿, chấm 丶, mác ㇏, hất ㇀, móc 亅, gập 𠃍.</p></div>
      </div>
    </div>`;
  $$("[data-deck]").forEach(b => b.onclick = () => { WR.deck = b.dataset.deck; WR.idx = 0; WR.ci = 0; WR.custom = ""; paintWrite(); });
  $$(".wp").forEach(b => b.onclick = () => { WR.idx = +b.dataset.i; WR.ci = 0; WR.custom = ""; paintWrite(); });
  $$(".rule").forEach(b => b.onclick = () => { WR.custom = b.dataset.c; WR.ci = 0; WR.mode = "watch"; paintWrite(); scrollTo({ top: 0, behavior: "smooth" }); });
  $$("[data-ci]").forEach(b => b.onclick = () => { WR.ci = +b.dataset.ci; paintWrite(); });
  $$("#w-mode button").forEach(b => b.onclick = () => { WR.mode = b.dataset.m; paintWrite(); });
  const move = d => { if (WR.custom) { WR.custom = ""; } else WR.idx = (WR.idx + d + list.length) % list.length; WR.ci = 0; paintWrite(); };
  $("#w-prev").onclick = () => move(-1); $("#w-next").onclick = () => move(1);
  keyHandler = e => { if (e.key === "ArrowRight") move(1); if (e.key === "ArrowLeft") move(-1); if (e.key.toLowerCase() === "r") speak(v.w, "zh"); };
  if (!ch || !window.HanziWriter) { $("#w-info").textContent = window.HanziWriter ? "" : "Không tải được thư viện vẽ nét."; return; }

  const css = getComputedStyle(document.documentElement);
  const col = n => css.getPropertyValue(n).trim();
  const size = Math.min(320, $("#hz").parentElement.clientWidth - 40);
  $("#hz").style.width = $("#hz").style.height = size + "px";
  const writer = HanziWriter.create("hz-target", ch, {
    width: size, height: size, padding: 14, showCharacter: WR.mode === "watch", showOutline: WR.mode !== "test",
    strokeColor: col("--text"), radicalColor: col("--zh"), outlineColor: col("--outline"), drawingColor: col("--accent"),
    highlightColor: col("--warn"), strokeAnimationSpeed: 0.9, delayBetweenStrokes: 280, drawingWidth: 22,
    charDataLoader: (c, done) => done(window.STROKES[c]),
  });
  const info = $("#w-info"), ctl = $("#w-ctl");
  const markDone = mistakes => {
    const r = S.write[ch] ||= { ok: 0, tries: 0, best: 99 }; r.tries++; r.ok++; r.best = Math.min(r.best, mistakes); save(); logPractice(mistakes <= 2);
  };
  if (WR.mode === "watch") {
    ctl.innerHTML = `<button class="btn primary" id="w-play">▶ Phát lại</button><button class="btn" id="w-loop">🔁 Lặp liên tục</button>`;
    info.innerHTML = `Quan sát hướng và thứ tự từng nét, vừa xem vừa viết theo bằng ngón tay lên bàn.`;
    setTimeout(() => writer.animateCharacter(), 300);
    $("#w-play").onclick = () => writer.animateCharacter();
    $("#w-loop").onclick = () => writer.loopCharacterAnimation();
  } else if (WR.mode === "step") {
    let k = 0; writer.hideCharacter();
    const upd = () => { info.innerHTML = `Nét <b>${Math.min(k, nStroke)}</b> / ${nStroke}`; };
    ctl.innerHTML = `<button class="btn" id="w-reset">↺ Làm lại</button><button class="btn primary" id="w-step">Nét tiếp theo →</button>`;
    $("#w-step").onclick = () => { if (k < nStroke) { writer.animateStroke(k++); upd(); } if (k >= nStroke) $("#w-step").textContent = "✓ Xong"; };
    $("#w-reset").onclick = () => paintWrite();
    upd();
    keyHandler = e => { if (e.code === "Space") { e.preventDefault(); $("#w-step").click(); } if (e.key === "ArrowRight") move(1); if (e.key === "ArrowLeft") move(-1); };
  } else {
    let mistakes = 0;
    info.innerHTML = WR.mode === "quiz" ? `Viết từng nét lên khung. Sai 2 lần sẽ có gợi ý nhấp nháy.` : `Không có chữ mờ, hãy viết theo trí nhớ. Sai 3 lần mới có gợi ý.`;
    ctl.innerHTML = `<button class="btn" id="w-reset">↺ Viết lại</button><button class="btn" id="w-hint">💡 Xem mẫu</button>`;
    writer.quiz({
      showHintAfterMisses: WR.mode === "quiz" ? 2 : 3, highlightOnComplete: true,
      onMistake: s => { mistakes++; info.innerHTML = `<span style="color:var(--bad)">Chưa đúng nét ${s.strokeNum + 1}</span> · sai ${mistakes} lần`; },
      onCorrectStroke: s => { info.innerHTML = `<span style="color:var(--ok)">Đúng!</span> Nét ${s.strokeNum + 1} / ${nStroke}`; },
      onComplete: s => {
        markDone(s.totalMistakes);
        const great = s.totalMistakes === 0;
        info.innerHTML = `<div class="feedback ${s.totalMistakes <= 2 ? "ok" : "no"}" style="margin:0">${great ? "Tuyệt vời, không sai nét nào! 🎉" : `Hoàn thành, sai ${s.totalMistakes} lần. Viết lại lần nữa cho nhớ nhé.`}</div>`;
        ctl.innerHTML = `<button class="btn" id="w-reset">↺ Viết lại</button>${WR.ci < chars.length - 1 ? `<button class="btn primary" id="w-nextc">Chữ tiếp →</button>` : `<button class="btn primary" id="w-nextw">Từ tiếp →</button>`}`;
        $("#w-reset").onclick = () => paintWrite();
        $("#w-nextc") && ($("#w-nextc").onclick = () => { WR.ci++; paintWrite(); });
        $("#w-nextw") && ($("#w-nextw").onclick = () => move(1));
        speak(v.w, "zh");
      },
    });
    $("#w-reset").onclick = () => paintWrite();
    $("#w-hint").onclick = () => { writer.cancelQuiz(); WR.mode = "watch"; paintWrite(); };
  }
}

/* ================= Bài tập ================= */
const PR = { tab: "hv", lang: "zh", lv: 1, deck: "" };
const vocabOf = lang => lang === "zh" ? D.zhVocab : D.enVocab;
const deckList = lang => [...new Set(vocabOf(lang).map(v => v.deck))];
const SENTS = [...D.reading, ...D.phrases.map(p => ({ ...p, lv: 2, n: zhText(p.zh).length }))];
function sentPool() {
  const ok = s => PR.lang === "zh"
    ? (PR.lv === 1 ? s.lv === 1 && s.n <= 10 : PR.lv === 2 ? s.lv <= 2 && s.n <= 16 : s.n >= 6)
    : (n => PR.lv === 1 ? n <= 6 : PR.lv === 2 ? n >= 5 && n <= 10 : n >= 8)(enWords(s.en).length);
  return SENTS.filter(s => s.vi && ok(s));
}
const zhPieces = s => s.zh.filter(t => t[1]).map(t => t[0]);
const enPieces = s => s.en.replace(/[.!?。]+$/, "").split(/\s+/);
const nextBtn = (fn, label = "Câu tiếp →") => { const b = $("#nx"); if (b) { b.textContent = label; b.disabled = false; b.onclick = fn; } };
ROUTES.practice = () => {
  const tabs = [["hv", "🧠 Đoán nghĩa qua Hán Việt"], ["build", "🧩 Ghép câu"], ["trans", "✍️ Dịch Việt →"], ["read", "📖 Hiểu câu"], ["cloze", "🔤 Điền từ"], ["match", "🔗 Ghép thuật ngữ"], ["hsk", "🏆 Luyện đề HSK 2"]];
  const needLang = ["build", "trans", "read", "cloze", "match"].includes(PR.tab), needLv = ["build", "trans", "read"].includes(PR.tab), needDeck = ["cloze", "match"].includes(PR.tab);
  if (PR.deck && !deckList(PR.lang).includes(PR.deck)) PR.deck = "";
  view.innerHTML = `<div class="page-head"><div><h1>Bài tập</h1><p>Luyện chủ động: đoán nghĩa từ âm Hán Việt, ghép câu, dịch, điền từ và làm đề theo dạng HSK 2.</p></div></div>
    <div class="toolbar tabs-scroll"><div class="seg" id="pt">${tabs.map(([k, t]) => `<button data-k="${k}" class="${PR.tab === k ? "on" : ""}">${t}</button>`).join("")}</div></div>
    ${needLang || needLv ? `<div class="toolbar">${needLang ? `<div class="seg" id="pl">${[["zh", "中 Tiếng Trung"], ["en", "EN Tiếng Anh"]].map(([k, t]) => `<button data-k="${k}" class="${PR.lang === k ? "on" : ""}">${t}</button>`).join("")}</div>` : ""}
      ${needDeck ? `<select id="pd" class="deck-sel"><option value="">Tất cả chủ đề</option>${deckList(PR.lang).map(d => `<option ${PR.deck === d ? "selected" : ""}>${esc(d)}</option>`).join("")}</select>` : ""}<span class="spacer"></span>${needLv ? `<div class="seg" id="pv">${[[1, "Dễ"], [2, "Vừa"], [0, "Khó"]].map(([k, t]) => `<button data-k="${k}" class="${PR.lv === k ? "on" : ""}">${t}</button>`).join("")}</div>` : ""}</div>` : ""}
    <div class="prac"><div class="card" id="ex"></div></div>`;
  $$("#pt button").forEach(b => b.onclick = () => { PR.tab = b.dataset.k; ROUTES.practice(); });
  $$("#pl button").forEach(b => b.onclick = () => { PR.lang = b.dataset.k; ROUTES.practice(); });
  $$("#pv button").forEach(b => b.onclick = () => { PR.lv = +b.dataset.k; ROUTES.practice(); });
  if ($("#pd")) $("#pd").onchange = e => { PR.deck = e.target.value; ROUTES.practice(); };
  ({ hv: exHanViet, build: () => exTiles(false), trans: () => PR.lang === "en" ? exTransEn() : exTiles(true), read: exRead, cloze: exCloze, match: exMatch, hsk: hskHome })[PR.tab]();
};
function mcq(box, opts, isRight, onDone, keyBase = 1) {
  let answered = false;
  const choose = i => {
    if (answered) return; answered = true; const ok = isRight(opts[i]); logPractice(ok);
    $$(".choice", box).forEach((b, k) => { if (isRight(opts[k])) b.classList.add("right"); else if (k === i) b.classList.add("wrong"); });
    onDone(ok);
  };
  $$(".choice", box).forEach(b => b.onclick = () => choose(+b.dataset.i));
  keyHandler = e => { const n = +e.key - keyBase; if (n >= 0 && n < opts.length && /^\d$/.test(e.key)) choose(n); else if (e.key === "Enter" && answered) $("#nx")?.click(); };
}
function exHanViet() {
  const pool = D.zhVocab.filter(v => new Set(v.w).size >= 2 && v.hv.split(" ").length === [...v.w].length);
  const v = pick(Math.random() < .8 ? pool.filter(x => x.hvk[0] !== "same") : pool);
  const others = shuffle(pool.filter(x => x !== v && x.vi !== v.vi && (x.deck === v.deck || Math.random() < .3))).slice(0, 3);
  const opts = shuffle([v, ...others]);
  const box = $("#ex");
  box.innerHTML = `<p class="muted small" style="margin:0 0 10px;text-align:center">Nhìn nghĩa từng chữ Hán Việt, đoán nghĩa cả từ</p>
    <div style="text-align:center"><div class="zh tone-on" style="font-size:52px;line-height:1.2">${wordPyHTML(v.w, v.py)}</div>
    <div class="tone-on" style="font-size:18px">${pyHTML(v.py)} <button class="icon-btn sm" data-say="${esc(v.w)}" data-lang="zh">🔊</button></div></div>
    ${charTilesHTML(v.w, v.py, "justify-content:center;margin:14px 0")}
    <div class="hv-formula" style="text-align:center">${hvParts(v.w, v.hv).map(p => `<b>${esc(p.am)}</b>`).join(" + ")} → <b>?</b></div>
    <div class="choices">${opts.map((o, i) => `<button class="choice" data-i="${i}"><kbd>${i + 1}</kbd> ${esc(o.vi)}</button>`).join("")}</div>
    <div id="fb"></div>`;
  mcq(box, opts, o => o === v, ok => {
    $("#fb").innerHTML = `<div class="feedback ${ok ? "ok" : "no"}">${ok ? "Đúng rồi! 🎉" : "Chưa đúng."}</div>${hvBoxHTML(v.w, v.hv, v.vi, v.hvk, { py: v.py })}
      <div class="row" style="margin-top:10px"><span class="spacer"></span><button class="btn primary" id="nx">Từ tiếp →</button></div>`;
    nextBtn(exHanViet, "Từ tiếp →"); speak(v.w, "zh");
  });
}
function exTiles(withDistractors) {
  const lang = PR.lang, pool = sentPool().filter(s => (lang === "zh" ? zhPieces(s) : enPieces(s)).length >= 3);
  const s = pick(pool), pieces = lang === "zh" ? zhPieces(s) : enPieces(s);
  let extra = [];
  if (withDistractors) {
    const other = pick(pool.filter(x => x !== s)) || s;
    extra = shuffle((lang === "zh" ? zhPieces(other) : enPieces(other)).filter(p => !pieces.includes(p))).slice(0, 3);
  }
  let bank = shuffle([...pieces.map(t => ({ t })), ...extra.map(t => ({ t, x: 1 }))]), ans = [], checked = false;
  const text = lang === "zh" ? zhText(s.zh) : s.en, sep = lang === "zh" ? "" : " ";
  const box = $("#ex");
  const paint = () => {
    box.innerHTML = `<p class="muted small" style="margin:0 0 4px;text-align:center">${withDistractors ? `Dịch sang ${lang === "zh" ? "tiếng Trung" : "tiếng Anh"} – có ${extra.length} mảnh thừa` : "Sắp xếp các mảnh thành câu đúng"}</p>
      <div class="prompt-vi">${esc(s.vi)}</div>
      <div class="answer">${ans.map((p, k) => `<button class="piece ${lang}" data-a="${k}">${esc(p.t)}</button>`).join("") || `<span class="muted small">Bấm vào các mảnh bên dưới…</span>`}</div>
      <div class="bank">${bank.map((p, k) => `<button class="piece ${lang}" data-b="${k}">${esc(p.t)}</button>`).join("")}</div>
      <div id="fb"></div><div class="row" style="margin-top:10px"><button class="btn" id="clr">Làm lại</button><button class="btn" id="hint">💡 Gợi ý</button><span class="spacer"></span><button class="btn primary" id="nx" ${ans.length ? "" : "disabled"}>Kiểm tra</button></div>`;
    $$("[data-b]", box).forEach(b => b.onclick = () => { if (!checked) { ans.push(bank.splice(+b.dataset.b, 1)[0]); paint(); } });
    $$("[data-a]", box).forEach(b => b.onclick = () => { if (!checked) { bank.push(ans.splice(+b.dataset.a, 1)[0]); paint(); } });
    $("#clr").onclick = () => { if (!checked) { bank = shuffle([...bank, ...ans]); ans = []; paint(); } };
    $("#hint").onclick = () => { speak(text, lang); toast(`Bắt đầu bằng: “${pieces[0]}”`); };
    $("#nx").onclick = check;
  };
  const check = () => {
    checked = true;
    const ok = ans.map(p => p.t).join(sep).toLowerCase() === pieces.join(sep).toLowerCase(); logPractice(ok);
    $("#fb").innerHTML = `<div class="feedback ${ok ? "ok" : "no"}">${ok ? "Chuẩn rồi! 🎉" : "Chưa đúng. Câu đúng là:"}</div>
      <div style="margin-top:8px">${lang === "zh" ? zhHTML(s.zh) + `<p style="margin:2px 0">${enHTML(s.en)}</p>` : `<p style="font-size:18px;margin:4px 0">${enHTML(s.en)}</p>` + zhHTML(s.zh, "sm")}</div>`;
    nextBtn(() => exTiles(withDistractors)); speak(text, lang);
  };
  paint();
  keyHandler = e => { if (e.key === "Enter") $("#nx")?.click(); };
}
function exTransEn() {
  const s = pick(sentPool()), box = $("#ex"); let checked = false;
  box.innerHTML = `<p class="muted small" style="margin:0 0 4px;text-align:center">Dịch câu sau sang tiếng Anh</p>
    <div class="prompt-vi">${esc(s.vi)}</div>
    <textarea id="ans" rows="2" style="width:100%;font-size:17px" placeholder="Gõ câu tiếng Anh của bạn…"></textarea>
    <div id="fb"></div><div class="row" style="margin-top:10px"><button class="btn" id="hint">💡 Gợi ý từ đầu</button><span class="spacer"></span><button class="btn primary" id="nx">Kiểm tra</button></div>`;
  $("#ans").focus();
  $("#hint").onclick = () => toast(`Gợi ý: ${enPieces(s).slice(0, 2).join(" ")}…`);
  const check = () => {
    if (checked) return; checked = true;
    const { out, score } = lcsDiff(enWords(s.en), enWords($("#ans").value)), pct = Math.round(score * 100);
    $("#fb").innerHTML = `<div class="feedback ${pct >= 80 ? "ok" : "no"}">Khớp ${pct}% với câu mẫu. Câu dịch có thể khác mà vẫn đúng – bạn tự chấm nhé.</div>
      <p class="diff" style="font-size:16px">${out.map(x => `<span class="${x.k}">${esc(x.t)}</span>`).join(" ")}</p>
      <p style="margin:4px 0"><b>Câu mẫu:</b> ${enHTML(s.en)} <button class="icon-btn sm" data-say="${esc(s.en)}" data-lang="en">🔊</button></p>
      <div class="row" style="margin-top:8px"><button class="btn" data-self="1">✅ Mình dịch đúng ý</button><button class="btn" data-self="0">❌ Chưa đúng</button></div>`;
    $$("[data-self]").forEach(b => b.onclick = () => { logPractice(b.dataset.self === "1"); exTransEn(); });
    nextBtn(exTransEn, "Bỏ qua →");
  };
  $("#nx").onclick = check;
  $("#ans").onkeydown = e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); check(); } };
}
function exRead() {
  const pool = sentPool(), s = pick(pool);
  const opts = shuffle([s, ...shuffle(pool.filter(x => x !== s && x.vi !== s.vi)).slice(0, 3)]);
  const box = $("#ex");
  box.innerHTML = `<p class="muted small" style="margin:0 0 6px;text-align:center">Đọc câu và chọn nghĩa tiếng Việt đúng</p>
    <div style="text-align:center">${PR.lang === "zh" ? zhHTML(s.zh) : `<div style="font-size:22px;font-weight:600">${enHTML(s.en)}</div>`}
    <button class="icon-btn sm" data-say="${esc(PR.lang === "zh" ? zhText(s.zh) : s.en)}" data-lang="${PR.lang}">🔊</button></div>
    <div class="choices">${opts.map((o, i) => `<button class="choice" data-i="${i}"><kbd>${i + 1}</kbd> ${esc(o.vi)}</button>`).join("")}</div><div id="fb"></div>`;
  mcq(box, opts, o => o === s, ok => {
    $("#fb").innerHTML = `<div class="feedback ${ok ? "ok" : "no"}">${ok ? "Đúng rồi! 🎉" : "Chưa đúng."}</div>
      <p style="margin:8px 0 0">${PR.lang === "zh" ? enHTML(s.en) : ""}</p><div class="row" style="margin-top:10px"><span class="spacer"></span><button class="btn primary" id="nx">Câu tiếp →</button></div>`;
    nextBtn(exRead);
  });
}
function clozeItems(lang, decks) {
  const items = [];
  if (lang === "zh") {
    for (const v of D.zhVocab) if (!decks || decks.includes(v.deck)) for (const x of v.ex) { const i = x.zh.findIndex(t => t[0] === v.w); if (i >= 0 && x.vi) items.push({ v, x, i }); }
  } else {
    for (const v of D.enVocab) for (const x of v.ex) { const rx = new RegExp(`\\b${v.w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i"); if (rx.test(x.en)) items.push({ v, x, rx }); }
  }
  return items;
}
function clozeQuestion(box, lang, decks, again, header) {
  const it = pick(clozeItems(lang, decks)), v = it.v;
  const pool = (lang === "zh" ? D.zhVocab : D.enVocab).filter(o => o !== v && (!decks || decks.includes(o.deck)) && (lang === "zh" || o.pos === v.pos));
  const opts = shuffle([v, ...shuffle(pool).slice(0, 3)]);
  const sentHTML = lang === "zh"
    ? `<div class="zh-line">${it.x.zh.map((t, k) => k === it.i ? `<span class="blank">（ ? ）</span>` : tokHTML(t)).join("")}</div>`
    : `<div style="font-size:20px">${esc(it.x.en).replace(it.rx, '<span class="blank">_____</span>')}</div>`;
  box.innerHTML = `${header || ""}<p class="muted small" style="margin:0 0 6px;text-align:center">Chọn từ thích hợp điền vào chỗ trống</p>
    <div style="text-align:center">${sentHTML}<p class="muted" style="margin:4px 0 0">${esc(it.x.vi)}</p></div>
    <div class="choices">${opts.map((o, i) => `<button class="choice ${lang === "zh" ? "zh-choice" : ""}" data-i="${i}"><kbd>${i + 1}</kbd> ${lang === "zh" ? `<span class="zh tone-on" style="font-size:22px">${wordPyHTML(o.w, o.py)}</span> <span class="muted small">${pyHTML(o.py)}</span>` : esc(o.w)}</button>`).join("")}</div><div id="fb"></div>`;
  return new Promise(res => mcq(box, opts, o => o === v, ok => {
    const full = lang === "zh" ? zhText(it.x.zh) : it.x.en;
    $("#fb", box).innerHTML = `<div class="feedback ${ok ? "ok" : "no"}">${ok ? "Đúng rồi! 🎉" : `Đáp án: ${esc(v.w)} – ${esc(v.vi)}`}</div>
      <div class="row" style="margin-top:10px"><span class="spacer"></span><button class="btn primary" id="nx">Câu tiếp →</button></div>`;
    speak(full, lang); if (again) nextBtn(again); res(ok);
  }));
}
function exCloze() {
  const decks = PR.deck && clozeItems(PR.lang, [PR.deck]).length ? [PR.deck] : null;
  if (PR.deck && !decks) toast("Chủ đề này chưa có câu ví dụ để điền – đang dùng tất cả chủ đề");
  clozeQuestion($("#ex"), PR.lang, decks, exCloze);
}
function exMatch() {
  const zh = PR.lang === "zh", pool = vocabOf(PR.lang).filter(v => !PR.deck || v.deck === PR.deck);
  const seenVi = new Set(), pairs = [];
  for (const v of shuffle([...pool])) { if (!seenVi.has(v.vi)) { seenVi.add(v.vi); pairs.push(v); } if (pairs.length === 6) break; }
  const right = shuffle([...pairs]); let sel = null, done = 0, errors = 0;
  const box = $("#ex");
  box.innerHTML = `<p class="muted small" style="margin:0 0 10px;text-align:center">Bấm một thuật ngữ bên trái, rồi bấm nghĩa đúng bên phải${PR.deck ? ` · <b>${esc(PR.deck)}</b>` : ""}</p>
    <div class="match"><div class="match-col">${pairs.map((v, i) => `<button class="m-item" data-l="${i}">${zh ? `<span class="zh" style="font-size:22px">${esc(v.w)}</span> <span class="small muted">${esc(v.py)}</span>` : `<b>${esc(v.w)}</b>`}</button>`).join("")}</div>
    <div class="match-col">${right.map(v => `<button class="m-item" data-r="${pairs.indexOf(v)}">${esc(v.vi)}</button>`).join("")}</div></div>
    <div id="fb"></div>`;
  $$("[data-l]", box).forEach(b => b.onclick = () => {
    if (b.classList.contains("done")) return;
    $$("[data-l]", box).forEach(x => x.classList.remove("sel")); b.classList.add("sel"); sel = +b.dataset.l; speak(pairs[sel].w, PR.lang);
  });
  $$("[data-r]", box).forEach(b => b.onclick = () => {
    if (sel == null || b.classList.contains("done")) return;
    const L = $(`[data-l="${sel}"]`, box);
    if (+b.dataset.r === sel) {
      L.classList.remove("sel"); L.classList.add("done"); b.classList.add("done"); done++; logPractice(true); sel = null;
      if (done === pairs.length) {
        $("#fb").innerHTML = `<div class="feedback ${errors ? "no" : "ok"}">${errors ? `Xong! Sai ${errors} lần – làm thêm vòng nữa nhé.` : "Hoàn hảo, không sai lần nào! 🎉"}</div>
          <div class="hv-note" style="margin-top:8px">${pairs.map(v => `<div><b>${esc(v.w)}</b>${zh ? ` (${esc(v.py)})` : v.ipa ? ` <span class="muted">/${esc(v.ipa)}/</span>` : ""} – ${esc(v.vi)}</div>`).join("")}</div>
          <div class="row" style="margin-top:10px"><span class="spacer"></span><button class="btn primary" id="nx">Vòng mới →</button></div>`;
        nextBtn(exMatch, "Vòng mới →");
      }
    } else { errors++; logPractice(false); b.classList.add("wrong"); setTimeout(() => b.classList.remove("wrong"), 500); }
  });
  keyHandler = e => { if (e.key === "Enter") $("#nx")?.click(); };
}

/* ---------- Luyện đề HSK 2 (đề tự sinh theo dạng bài thi) ---------- */
const HSK_PARTS = [
  ["listen", "听力 · Nghe – xem hình đúng/sai", "Nghe câu và xem hình. Hình đúng với câu thì chọn ✓, sai thì chọn ✗."],
  ["pic", "阅读 · Đọc câu – chọn hình", "Đọc câu tiếng Trung, chọn hình phù hợp."],
  ["fill", "阅读 · Chọn từ điền chỗ trống", "Chọn từ HSK 1–2 thích hợp điền vào câu."],
  ["judge", "阅读 · Đọc hiểu đúng/sai", "Đọc câu tiếng Trung. Câu ★ nói đúng nghĩa thì chọn ✓, sai thì chọn ✗."],
];
const nounPics = () => D.pictures.filter(p => !["Hành động", "Màu sắc"].includes(p.topic));
const HS = { part: null, i: 0, score: 0, n: 5 };
function hskHome() {
  const best = S.hsk || {};
  $("#ex").innerHTML = `<h3 style="margin:0 0 4px">Luyện đề theo dạng bài HSK 2</h3>
    <p class="muted small" style="margin:0 0 14px">Mỗi phần 5 câu, đề tự sinh từ từ vựng HSK 1–2 và câu thật nên mỗi lần làm là một đề mới.</p>
    <div class="grid" style="gap:10px">${HSK_PARTS.map(([k, t, d], i) => `<button class="hsk-part" data-k="${k}"><span class="hsk-no">${i + 1}</span><span><b>${t}</b><br><span class="small muted">${d}</span></span><span class="spacer"></span>${best[k] != null ? `<span class="tag vi">Cao nhất ${best[k]}/5</span>` : ""}</button>`).join("")}</div>`;
  $$(".hsk-part").forEach(b => b.onclick = () => { HS.part = b.dataset.k; HS.i = 0; HS.score = 0; hskQ(); });
}
function hskHeader() {
  const [, t] = HSK_PARTS.find(p => p[0] === HS.part);
  return `<div class="row" style="margin-bottom:10px"><button class="btn ghost" id="hb">← Các phần</button><b>${t}</b><span class="spacer"></span><span class="small muted">Câu ${HS.i + 1}/${HS.n}</span></div>
    <div class="progress" style="margin-bottom:14px"><i style="width:${HS.i / HS.n * 100}%"></i></div>`;
}
function hskNext(ok) {
  if (ok) HS.score++;
  nextBtn(() => { HS.i++; HS.i >= HS.n ? hskDone() : hskQ(); }, HS.i + 1 >= HS.n ? "Xem kết quả →" : "Câu tiếp →");
}
function hskDone() {
  S.hsk ||= {}; S.hsk[HS.part] = Math.max(S.hsk[HS.part] || 0, HS.score); save();
  $("#ex").innerHTML = `<div class="done-box"><div class="emoji">${HS.score >= 4 ? "🏆" : HS.score >= 3 ? "👍" : "💪"}</div><h2>${HS.score}/${HS.n} câu đúng</h2>
    <p class="muted">${HS.score >= 4 ? "Rất tốt! Thử phần khác nhé." : "Ôn lại thẻ từ HSK rồi làm lại đề mới."}</p>
    <div class="row" style="justify-content:center"><button class="btn primary" id="again">Làm đề mới</button><button class="btn" id="hb">Các phần</button></div></div>`;
  $("#again").onclick = () => { HS.i = 0; HS.score = 0; hskQ(); }; $("#hb").onclick = hskHome;
}
function hskQ() {
  const box = $("#ex"), head = hskHeader();
  if (HS.part === "listen") {
    const p = pick(nounPics()), match = Math.random() < .5, shown = match ? p : pick(nounPics().filter(x => x !== p));
    const text = `这是${p.zh}。`;
    box.innerHTML = `${head}<div style="text-align:center"><div class="pic-big">${shown.e}</div>${playBar(text, "zh")}</div>
      <div class="choices"><button class="choice" data-i="0" style="text-align:center;font-size:22px">✓ Đúng</button><button class="choice" data-i="1" style="text-align:center;font-size:22px">✗ Sai</button></div><div id="fb"></div>`;
    setTimeout(() => speak(text, "zh"), 300);
    mcq(box, [true, false], o => o === match, ok => {
      $("#fb").innerHTML = `<div class="feedback ${ok ? "ok" : "no"}">${ok ? "Đúng!" : "Chưa đúng."} Câu nghe: <span class="zh">${esc(text)}</span> ${esc(p.py)} – Đây là ${esc(p.vi)} ${p.e}</div>
        <div class="row" style="margin-top:10px"><span class="spacer"></span><button class="btn primary" id="nx">Câu tiếp →</button></div>`;
      hskNext(ok);
    });
  } else if (HS.part === "pic") {
    const pool = nounPics(), p = pick(pool), opts = shuffle([p, ...shuffle(pool.filter(x => x !== p)).slice(0, 3)]);
    box.innerHTML = `${head}<div style="text-align:center" class="zh-line">这是${esc(p.zh)}。</div>
      <div class="pic-choices">${opts.map((o, i) => `<button class="choice pic-choice" data-i="${i}"><kbd>${i + 1}</kbd><span>${o.e}</span></button>`).join("")}</div><div id="fb"></div>`;
    mcq(box, opts, o => o === p, ok => {
      $("#fb").innerHTML = `<div class="feedback ${ok ? "ok" : "no"}">${ok ? "Đúng!" : "Chưa đúng."} 这是${esc(p.zh)} (${esc(p.py)}) – ${esc(p.vi)}</div>
        <div class="row" style="margin-top:10px"><span class="spacer"></span><button class="btn primary" id="nx">Câu tiếp →</button></div>`;
      speak(`这是${p.zh}。`, "zh"); hskNext(ok);
    });
  } else if (HS.part === "fill") {
    clozeQuestion(box, "zh", ["HSK1", "HSK2"], null, head).then(ok => hskNext(ok));
  } else {
    const pool = D.reading.filter(s => s.lv <= 2 && s.n >= 5 && s.n <= 16), s = pick(pool), truth = Math.random() < .5;
    const stmt = truth ? s.vi : pick(pool.filter(x => x.vi !== s.vi)).vi;
    box.innerHTML = `${head}<div style="text-align:center">${zhHTML(s.zh)}</div><p class="star-line">★ ${esc(stmt)}</p>
      <div class="choices"><button class="choice" data-i="0" style="text-align:center;font-size:22px">✓ Đúng</button><button class="choice" data-i="1" style="text-align:center;font-size:22px">✗ Sai</button></div><div id="fb"></div>`;
    mcq(box, [true, false], o => o === truth, ok => {
      $("#fb").innerHTML = `<div class="feedback ${ok ? "ok" : "no"}">${ok ? "Đúng!" : "Chưa đúng."} Nghĩa của câu: ${esc(s.vi)}</div>
        <div class="row" style="margin-top:10px"><span class="spacer"></span><button class="btn primary" id="nx">Câu tiếp →</button></div>`;
      speak(zhText(s.zh), "zh"); hskNext(ok);
    });
  }
  const hb = $("#hb"); if (hb) hb.onclick = hskHome;
}

/* ================= Học qua hình ảnh ================= */
const PI = { mode: "browse", topic: "", lang: "zh", hide: false };
const noTone = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ü/g, "v").toLowerCase().replace(/[^a-z]/g, "");
ROUTES.pictures = () => {
  const topics = [...new Set(D.pictures.map(p => p.topic))];
  const list = D.pictures.filter(p => !PI.topic || p.topic === PI.topic);
  const modes = [["browse", "🖼️ Xem thẻ hình"], ["pick", "👀 Nhìn hình → chọn từ"], ["listen", "👂 Nghe → chọn hình"], ["spell", "⌨️ Nhìn hình → gõ từ"]];
  view.innerHTML = `<div class="page-head"><div><h1>Học từ qua hình ảnh</h1><p>${D.pictures.length} từ có hình, học cùng lúc tiếng Anh và tiếng Trung. Hình giúp não nhớ nghĩa trực tiếp, không cần dịch qua tiếng Việt.</p></div></div>
    <div class="toolbar tabs-scroll"><div class="seg" id="pm">${modes.map(([k, t]) => `<button data-k="${k}" class="${PI.mode === k ? "on" : ""}">${t}</button>`).join("")}</div></div>
    <div class="toolbar"><button class="chip ${PI.topic ? "" : "on"}" data-t="">Tất cả</button>${topics.map(t => `<button class="chip ${PI.topic === t ? "on" : ""}" data-t="${esc(t)}">${esc(t)}</button>`).join("")}
      <span class="spacer"></span>${PI.mode === "browse" ? `<label class="switch"><input type="checkbox" id="ph" ${PI.hide ? "checked" : ""}>Che chữ để tự kiểm tra</label>`
      : `<div class="seg" id="plg">${[["zh", "中 Tiếng Trung"], ["en", "EN Tiếng Anh"]].map(([k, t]) => `<button data-k="${k}" class="${PI.lang === k ? "on" : ""}">${t}</button>`).join("")}</div>`}</div>
    <div id="pic-area"></div>`;
  $$("#pm button").forEach(b => b.onclick = () => { PI.mode = b.dataset.k; ROUTES.pictures(); });
  $$(".chip[data-t]").forEach(b => b.onclick = () => { PI.topic = b.dataset.t; ROUTES.pictures(); });
  $$("#plg button").forEach(b => b.onclick = () => { PI.lang = b.dataset.k; ROUTES.pictures(); });
  if ($("#ph")) $("#ph").onchange = e => { PI.hide = e.target.checked; ROUTES.pictures(); };
  const area = $("#pic-area");
  if (PI.mode === "browse") {
    area.innerHTML = `<div class="pic-grid">${list.map(p => `<div class="card pic-card">
      <div class="pic-e" data-say="${esc(p.zh)}" data-lang="zh">${p.e}</div>
      <div class="pic-en ${PI.hide ? "mask" : ""}"><span class="en-w" data-w="${esc(p.en)}">${esc(p.en)}</span> <button class="icon-btn sm" data-say="${esc(p.en)}" data-lang="en">EN</button></div>
      <div class="pic-zh ${PI.hide ? "mask" : ""}"><span class="zh tone-on">${wordPyHTML(p.zh, p.py)}</span> <button class="icon-btn sm" data-say="${esc(p.zh)}" data-lang="zh">中</button></div>
      <div class="tone-on small ${PI.hide ? "mask" : ""}">${pyHTML(p.py)} · <span class="hv-mini">${esc(p.hv)}</span></div>
      <div class="pic-vi ${PI.hide ? "mask" : ""}">${esc(p.vi)}</div></div>`).join("")}</div>
      <p class="small muted" style="margin-top:14px">💡 Bấm vào hình để nghe tiếng Trung. Bật "Che chữ", nhìn hình và nói to cả tiếng Anh lẫn tiếng Trung rồi bấm vào chữ mờ để kiểm tra.</p>`;
    return;
  }
  area.innerHTML = `<div class="prac"><div class="card" id="ex"></div></div>`;
  ({ pick: picPick, listen: picListen, spell: picSpell })[PI.mode](list.length >= 4 ? list : D.pictures);
};
const picWord = (p, lang) => lang === "zh" ? `<span class="zh tone-on" style="font-size:24px">${wordPyHTML(p.zh, p.py)}</span> <span class="muted small">${pyHTML(p.py)}</span>` : `<b style="font-size:19px">${esc(p.en)}</b>`;
function picReveal(p) {
  return `<div class="pic-reveal"><span class="pic-mid">${p.e}</span><div><div>${picWord(p, "en")} <span class="muted small">/${esc(p.ipa)}/</span></div>
    <div>${picWord(p, "zh")}</div><div class="small"><span class="hv-mini">${esc(p.hv)}</span> · ${esc(p.vi)}</div></div></div>`;
}
function picPick(pool) {
  const p = pick(pool), opts = shuffle([p, ...shuffle(pool.filter(x => x !== p)).slice(0, 3)]), box = $("#ex");
  box.innerHTML = `<p class="muted small" style="text-align:center;margin:0">Hình này là gì trong ${PI.lang === "zh" ? "tiếng Trung" : "tiếng Anh"}?</p>
    <div class="pic-big">${p.e}</div><div class="choices">${opts.map((o, i) => `<button class="choice" data-i="${i}"><kbd>${i + 1}</kbd> ${picWord(o, PI.lang)}</button>`).join("")}</div><div id="fb"></div>`;
  mcq(box, opts, o => o === p, ok => {
    $("#fb").innerHTML = `<div class="feedback ${ok ? "ok" : "no"}">${ok ? "Đúng rồi! 🎉" : "Chưa đúng."}</div>${picReveal(p)}
      <div class="row" style="margin-top:10px"><span class="spacer"></span><button class="btn primary" id="nx">Hình tiếp →</button></div>`;
    speak(PI.lang === "zh" ? p.zh : p.en, PI.lang); nextBtn(() => picPick(pool), "Hình tiếp →");
  });
}
function picListen(pool) {
  const p = pick(pool), opts = shuffle([p, ...shuffle(pool.filter(x => x !== p)).slice(0, 3)]), box = $("#ex");
  const text = PI.lang === "zh" ? p.zh : p.en;
  box.innerHTML = `<p class="muted small" style="text-align:center;margin:0">Nghe và chọn hình đúng</p>${playBar(text, PI.lang)}
    <div class="pic-choices">${opts.map((o, i) => `<button class="choice pic-choice" data-i="${i}"><kbd>${i + 1}</kbd><span>${o.e}</span></button>`).join("")}</div><div id="fb"></div>`;
  setTimeout(() => speak(text, PI.lang), 300);
  mcq(box, opts, o => o === p, ok => {
    $("#fb").innerHTML = `<div class="feedback ${ok ? "ok" : "no"}">${ok ? "Đúng rồi! 🎉" : "Chưa đúng."}</div>${picReveal(p)}
      <div class="row" style="margin-top:10px"><span class="spacer"></span><button class="btn primary" id="nx">Tiếp →</button></div>`;
    nextBtn(() => picListen(pool), "Tiếp →");
  });
  const k = keyHandler; keyHandler = e => { if (e.key.toLowerCase() === "r") speak(text, PI.lang); else k(e); };
}
function picSpell(pool) {
  const p = pick(pool), box = $("#ex"), zh = PI.lang === "zh"; let done = false;
  box.innerHTML = `<p class="muted small" style="text-align:center;margin:0">${zh ? "Gõ pinyin (không cần dấu thanh), ví dụ: pingguo" : "Gõ từ tiếng Anh"}</p>
    <div class="pic-big">${p.e}</div><p style="text-align:center;margin:0 0 10px" class="muted">${esc(p.vi)}</p>
    <input type="text" id="ans" style="width:100%;font-size:18px;text-align:center" autocomplete="off" autocapitalize="off" spellcheck="false">
    <div id="fb"></div><div class="row" style="margin-top:10px"><button class="btn" id="hint">💡 Gợi ý</button><span class="spacer"></span><button class="btn primary" id="nx">Kiểm tra</button></div>`;
  $("#ans").focus();
  $("#hint").onclick = () => { const w = zh ? noTone(p.py) : p.en; toast(`Bắt đầu bằng “${w.slice(0, 2)}…”, ${w.length} chữ cái`); };
  const check = () => {
    if (done) return picSpell(pool); done = true;
    const v = $("#ans").value, ok = zh ? noTone(v) === noTone(p.py) : v.trim().toLowerCase() === p.en.toLowerCase();
    logPractice(ok);
    $("#fb").innerHTML = `<div class="feedback ${ok ? "ok" : "no"}">${ok ? "Chính xác! 🎉" : "Chưa đúng."}</div>${picReveal(p)}`;
    $("#nx").textContent = "Hình tiếp →"; speak(zh ? p.zh : p.en, PI.lang);
  };
  $("#nx").onclick = check; $("#ans").onkeydown = e => { if (e.key === "Enter") check(); };
}

/* ================= Hội thoại & Shadowing ================= */
// Phải giống hệt VOICE trong tools/tao_am_thanh_hoi_thoai.py
const DLG_VOICE = { en: { A: "en-US-JennyNeural", m: "en-US-GuyNeural", f: "en-GB-SoniaNeural" }, zh: { A: "zh-CN-XiaoxiaoNeural", m: "zh-CN-YunxiNeural", f: "zh-CN-XiaoyiNeural" } };
const DL = { lang: "en", mode: "listen", rate: 1, vi: true, blind: false, rep: 1, role: "A", hint: false, run: 0, fin: null, cur: -1 };
const DLGS = D.dialogues || [];
const lineText = (l, lang) => lang === "zh" ? zhText(l.zh) : l.en;
const dlgUrl = (d, l, lang) => `audio/dlg/${fnv1a(`${l.s === "A" ? DLG_VOICE[lang].A : DLG_VOICE[lang][d.roles.B.g]}|${lineText(l, lang)}`)}.mp3`;
const wait = ms => new Promise(r => { const t = setTimeout(r, ms); const f = DL.fin; DL.fin = () => { clearTimeout(t); r(); if (f) f(); }; });
function dlgStop() { DL.run++; const f = DL.fin; DL.fin = null; stopAudio(); if (f) f(); }
function playLine(d, l, lang) { // phát 1 câu, trả về số giây đã phát
  stopAudio();
  const text = lineText(l, lang), t0 = performance.now();
  return new Promise(res => {
    let done = false; const fin = () => { if (!done) { done = true; DL.fin = null; res((performance.now() - t0) / 1000); } };
    DL.fin = fin;
    const a = new Audio(dlgUrl(d, l, lang)); a.playbackRate = DL.rate; a.preservesPitch = true;
    a.onended = fin;
    a.onerror = () => {
      if (player !== a) return fin(); player = null;
      if (!("speechSynthesis" in window)) return fin();
      const u = new SpeechSynthesisUtterance(text); u.lang = lang === "en" ? "en-US" : "zh-CN";
      const v = pickVoice(lang); if (v) u.voice = v; u.rate = DL.rate * 0.95; u.onend = fin; u.onerror = fin;
      speechSynthesis.speak(u);
    };
    player = a; a.play().catch(err => { if (err.name === "AbortError") fin(); else a.onerror(); });
  });
}
function listenOnce(lang) { // nhận dạng giọng nói 1 lần → danh sách câu máy nghe được
  return new Promise((res, rej) => {
    const r = new SR(); r.lang = lang === "zh" ? "zh-CN" : "en-US"; r.interimResults = false; r.maxAlternatives = 3;
    let got = false;
    r.onresult = e => { got = true; res([...e.results[0]].map(a => a.transcript)); };
    r.onerror = e => rej(e.error); r.onend = () => { if (!got) rej("no-speech"); };
    r.start();
  });
}
function scoreSpeech(target, alts, lang) {
  const tgt = lang === "zh" ? zhChars(target) : enWords(target); let best = null;
  for (const said of alts) { const d = lcsDiff(tgt, lang === "zh" ? zhChars(said) : enWords(said)); if (!best || d.score > best.score) best = { ...d, said }; }
  return best;
}
const scoreHTML = (b, lang) => { const pct = Math.round(b.score * 100); return `<span class="score-pill" style="background:${pct >= 80 ? "var(--ok)" : pct >= 50 ? "var(--warn)" : "var(--bad)"}">${pct}%</span>
  <span class="diff">${b.out.filter(x => x.k !== "add").map(x => `<span class="${x.k}">${esc(x.t)}</span>`).join(lang === "zh" ? "" : " ")}</span>
  <span class="small muted"> · Máy nghe: “${esc(b.said)}”</span>`; };

ROUTES.dialogues = p => { dlgStop(); return p.id && DLGS.find(d => d.id === p.id) ? dlgView(DLGS.find(d => d.id === p.id)) : dlgList(); };
function dlgList() {
  const prog = S.dlg || {}, groups = [...new Set(DLGS.map(d => d.group))];
  view.innerHTML = `<div class="page-head"><div><h1>Hội thoại & Shadowing</h1><p>${DLGS.length} hội thoại ngắn theo đúng quy trình công việc thu mua – logistics, có cả tiếng Anh và tiếng Trung, mỗi vai một giọng đọc.</p></div></div>
    <div class="card method"><b>Cách học 1 hội thoại (10–15 phút)</b>
      <div class="steps">${[["📖", "Nghe & hiểu", "Nghe cả bài 2 lần, bật nghĩa tiếng Việt."], ["🗣️", "Shadowing", "Nghe từng câu rồi nói đuổi theo trong khoảng lặng. Lặp 2–3 lần."], ["🎭", "Nhập vai", "Bạn đóng 1 vai, máy đóng vai kia, chấm điểm từng câu."], ["💼", "Dùng ngay", "Học 3–4 mẫu câu then chốt, áp vào email hoặc cuộc gọi thật trong tuần."]].map(([i, t, d], k) => `<div class="step"><span class="step-n">${i}</span><div><b>${k + 1}. ${t}</b><br><span class="small muted">${d}</span></div></div>`).join("")}</div></div>
    ${groups.map(g => `<h2 class="sec-title">${esc(g)}</h2><div class="dlg-grid">${DLGS.filter(d => d.group === g).map(d => { const pr = prog[d.id] || {}; return `<a class="card dlg-card" href="#/dialogues?id=${d.id}">
      <div class="row"><b>${esc(d.title)}</b><span class="spacer"></span>${pr.best != null ? `<span class="tag vi">🎭 ${pr.best}%</span>` : ""}${pr.sh ? `<span class="tag">🗣️ ×${pr.sh}</span>` : ""}</div>
      <p class="small muted" style="margin:6px 0">${esc(d.ctx)}</p>
      <div class="small"><span class="who A">A</span> ${esc(d.roles.A.name)} · <span class="who B">B</span> ${esc(d.roles.B.name)} · ${d.lines.length} câu</div></a>`; }).join("")}</div>`).join("")}`;
}
function dlgView(d) {
  const L = DL.lang, roleName = s => d.roles[s].name.split(" – ")[0];
  const idx = DLGS.indexOf(d), nextD = DLGS[idx + 1];
  view.innerHTML = `<div class="page-head"><div><a href="#/dialogues" class="small">← Tất cả hội thoại</a><h1 style="margin-top:4px">${esc(d.title)}</h1><p>${esc(d.ctx)}</p></div></div>
    <div class="toolbar"><div class="seg" id="dl-lang">${[["en", "EN Tiếng Anh"], ["zh", "中 Tiếng Trung"]].map(([k, t]) => `<button data-k="${k}" class="${L === k ? "on" : ""}">${t}</button>`).join("")}</div>
      <div class="seg" id="dl-mode">${[["listen", "📖 Nghe & hiểu"], ["shadow", "🗣️ Shadowing"], ["role", "🎭 Nhập vai"]].map(([k, t]) => `<button data-k="${k}" class="${DL.mode === k ? "on" : ""}">${t}</button>`).join("")}</div></div>
    <div class="toolbar small">
      <span>Tốc độ</span><div class="seg" id="dl-rate">${[[0.75, "0.75×"], [0.9, "0.9×"], [1, "1×"]].map(([k, t]) => `<button data-k="${k}" class="${DL.rate === k ? "on" : ""}">${t}</button>`).join("")}</div>
      <label class="switch"><input type="checkbox" id="dl-vi" ${DL.vi ? "checked" : ""}>Nghĩa tiếng Việt</label>
      ${DL.mode === "shadow" ? `<span>Lặp mỗi câu</span><div class="seg" id="dl-rep">${[1, 2, 3].map(k => `<button data-k="${k}" class="${DL.rep === k ? "on" : ""}">${k}×</button>`).join("")}</div>
        <label class="switch"><input type="checkbox" id="dl-blind" ${DL.blind ? "checked" : ""}>Che chữ (shadowing mù)</label>` : ""}
      ${DL.mode === "role" ? `<span>Bạn đóng vai</span><div class="seg" id="dl-role">${["A", "B"].map(k => `<button data-k="${k}" class="${DL.role === k ? "on" : ""}">${k}: ${esc(roleName(k))}</button>`).join("")}</div>
        <label class="switch"><input type="checkbox" id="dl-hint" ${DL.hint ? "checked" : ""}>Hiện câu gợi ý</label>` : ""}
    </div>
    <div class="dlg-layout"><div class="card dlg-box">
      <div class="dlg-roles"><span><span class="who A">A</span> ${esc(d.roles.A.name)}</span><span><span class="who B">B</span> ${esc(d.roles.B.name)}</span></div>
      <div id="dl-lines">${d.lines.map((l, i) => `<div class="bubble ${l.s}" data-i="${i}">
        <div class="b-head"><span class="who ${l.s}">${l.s}</span> <span class="small muted">${esc(roleName(l.s))}</span><span class="spacer"></span><button class="icon-btn sm" data-play="${i}" title="Nghe câu này">🔊</button></div>
        <div class="b-text">${L === "zh" ? zhHTML(l.zh, "sm") : `<span class="b-en">${enHTML(l.en)}</span>`}</div>
        <div class="b-vi ${DL.vi ? "" : "hide"}">${esc(l.vi)}</div><div class="b-score"></div></div>`).join("")}</div>
      <div class="dlg-bar" id="dl-bar"></div></div>
      <div class="card dlg-keys"><h3 style="margin:0 0 8px">💼 Mẫu câu then chốt</h3>
        ${d.keys.map(k => `<div class="key-row"><div class="row"><b>${enHTML(k.en)}</b><span class="spacer"></span><button class="icon-btn sm" data-say="${esc(k.en)}" data-lang="en">EN</button><button class="icon-btn sm" data-say="${esc(zhText(k.zh))}" data-lang="zh">中</button></div>
          <div>${zhHTML(k.zh, "sm")}</div><div class="small muted">${esc(k.vi)}</div></div>`).join("")}
        <p class="small" style="margin:10px 0 0">✍️ <b>Thực hành:</b> viết 2 câu của riêng bạn dùng các mẫu trên cho công việc thật (email hỏi giá, cuộc gọi với forwarder…).</p>
        ${nextD ? `<a class="btn" style="margin-top:10px;width:100%;justify-content:center" href="#/dialogues?id=${nextD.id}">Bài tiếp: ${esc(nextD.title)} →</a>` : ""}</div></div>`;
  const re = () => { dlgStop(); dlgView(d); };
  $$("#dl-lang button").forEach(b => b.onclick = () => { DL.lang = b.dataset.k; re(); });
  $$("#dl-mode button").forEach(b => b.onclick = () => { DL.mode = b.dataset.k; re(); });
  $$("#dl-rate button").forEach(b => b.onclick = () => { DL.rate = +b.dataset.k; re(); });
  $$("#dl-rep button").forEach(b => b.onclick = () => { DL.rep = +b.dataset.k; re(); });
  $$("#dl-role button").forEach(b => b.onclick = () => { DL.role = b.dataset.k; re(); });
  $("#dl-vi").onchange = e => { DL.vi = e.target.checked; $$(".b-vi").forEach(x => x.classList.toggle("hide", !DL.vi)); };
  if ($("#dl-blind")) $("#dl-blind").onchange = e => { DL.blind = e.target.checked; re(); };
  if ($("#dl-hint")) $("#dl-hint").onchange = e => { DL.hint = e.target.checked; re(); };
  $$("[data-play]").forEach(b => b.onclick = async e => { e.stopPropagation(); dlgStop(); const i = +b.dataset.play; mark(i); await playLine(d, d.lines[i], L); mark(-1); });
  const bubbles = $$(".bubble"), bar = $("#dl-bar");
  const mark = (i, cls = "cur") => { bubbles.forEach((b, k) => b.classList.toggle(cls, k === i)); if (i >= 0) bubbles[i].scrollIntoView({ block: "nearest", behavior: "smooth" }); };
  const saveProg = patch => { S.dlg ||= {}; S.dlg[d.id] = { ...(S.dlg[d.id] || {}), ...patch }; save(); };
  if (DL.mode === "shadow" && DL.blind) bubbles.forEach(b => $(".b-text", b).classList.add("mask"));

  if (DL.mode === "listen") {
    const idle = () => { bar.innerHTML = `<button class="btn primary" id="dl-go">▶ Nghe cả bài</button><span class="small muted">Bấm 🔊 ở từng câu để nghe riêng. Bấm vào từ (tiếng Anh / Trung) để tra nghĩa.</span>`; $("#dl-go").onclick = go; };
    const go = async () => {
      dlgStop(); const run = DL.run;
      bar.innerHTML = `<button class="btn" id="dl-stop">⏹ Dừng</button><span class="small muted">Đang phát…</span>`; $("#dl-stop").onclick = () => { dlgStop(); mark(-1); idle(); };
      for (let i = 0; i < d.lines.length; i++) { if (run !== DL.run) return; mark(i); await playLine(d, d.lines[i], L); if (run !== DL.run) return; await wait(450); }
      if (run === DL.run) { mark(-1); idle(); }
    };
    idle();
  } else if (DL.mode === "shadow") {
    const idle = (msg = "") => { bar.innerHTML = `<button class="btn primary" id="dl-go">▶ Bắt đầu shadowing</button>${SR ? `<button class="btn" id="dl-mic" ${DL.cur < 0 ? "disabled" : ""}>🎙️ Chấm câu vừa nghe</button>` : ""}<span class="small muted">${msg || "Nghe một câu → máy dừng lại → bạn nói đuổi theo đúng nhịp, ngữ điệu."}</span>`; $("#dl-go").onclick = go; if ($("#dl-mic")) $("#dl-mic").onclick = micCur; };
    const micCur = async () => {
      const i = DL.cur; if (i < 0) return; const l = d.lines[i], box = $(".b-score", bubbles[i]);
      box.innerHTML = `<span class="small muted">🎙️ Đang nghe… hãy nói câu này</span>`;
      try { const b = scoreSpeech(lineText(l, L), await listenOnce(L), L); box.innerHTML = scoreHTML(b, L); logPractice(b.score >= .8); }
      catch (e) { box.innerHTML = `<span class="small muted">Không nhận được giọng nói (${esc(String(e))}).</span>`; }
    };
    const go = async () => {
      dlgStop(); const run = DL.run;
      bar.innerHTML = `<button class="btn" id="dl-stop">⏹ Dừng</button><div class="turn-meter"><i id="dl-meter"></i></div><span class="small" id="dl-st"></span>`;
      $("#dl-stop").onclick = () => { dlgStop(); idle(); };
      for (let i = 0; i < d.lines.length; i++) {
        DL.cur = i;
        for (let r = 0; r < DL.rep; r++) {
          if (run !== DL.run) return;
          mark(i); $("#dl-st").textContent = `Câu ${i + 1}/${d.lines.length} · nghe${DL.rep > 1 ? ` (lần ${r + 1}/${DL.rep})` : ""}`;
          const dur = await playLine(d, d.lines[i], L); if (run !== DL.run) return;
          const gap = Math.max(1600, dur * 1000 * 1.15 + 700);
          mark(i, "you"); $("#dl-st").textContent = "🗣️ Đến lượt bạn – nói lại câu vừa nghe";
          const m = $("#dl-meter"); m.style.transition = "none"; m.style.width = "100%"; void m.offsetWidth; m.style.transition = `width ${gap}ms linear`; m.style.width = "0%";
          await wait(gap); bubbles[i].classList.remove("you");
        }
        if (DL.blind) $(".b-text", bubbles[i]).classList.remove("mask");
      }
      if (run !== DL.run) return;
      mark(-1); saveProg({ sh: ((S.dlg || {})[d.id]?.sh || 0) + 1 }); logPractice(true);
      idle("🎉 Xong một lượt! Lượt sau thử tốc độ 1× hoặc bật “Che chữ”.");
    };
    idle();
  } else {
    const me = DL.role, lines = d.lines;
    bubbles.forEach((b, i) => { if (lines[i].s === me) { b.classList.add("mine"); if (!DL.hint) $(".b-text", b).classList.add("mask"); } });
    const scores = [];
    const idle = (msg = "") => { bar.innerHTML = `<button class="btn primary" id="dl-go">▶ Bắt đầu nhập vai</button><span class="small muted">${msg || `Bạn là <b>${esc(d.roles[me].name)}</b>. Đến lượt bạn, nhìn nghĩa tiếng Việt và nói câu tiếng ${L === "zh" ? "Trung" : "Anh"}.`}</span>`; $("#dl-go").onclick = go; };
    const myTurn = (i, run) => new Promise(res => {
      const l = lines[i], box = $(".b-score", bubbles[i]);
      const after = async b => {
        if (run !== DL.run) return;
        if (b) { box.innerHTML = scoreHTML(b, L); scores.push(Math.round(b.score * 100)); logPractice(b.score >= .8); }
        $(".b-text", bubbles[i]).classList.remove("mask");
        bar.innerHTML = `<button class="btn" id="dl-stop">⏹ Dừng</button><span class="small muted">Nghe câu mẫu…</span>`; $("#dl-stop").onclick = () => { dlgStop(); idle(); };
        await playLine(d, l, L); res();
      };
      bar.innerHTML = `<button class="btn" id="dl-stop">⏹ Dừng</button>${SR ? `<button class="btn primary" id="dl-mic">🎙️ Nói</button>` : ""}<button class="btn ${SR ? "" : "primary"}" id="dl-skip">${SR ? "Nghe mẫu" : "Mình nói xong → nghe mẫu"}</button>
        <span class="small"><b>Lượt bạn:</b> ${esc(l.vi)}</span>`;
      $("#dl-stop").onclick = () => { dlgStop(); idle(); };
      $("#dl-skip").onclick = () => after(null);
      if ($("#dl-mic")) $("#dl-mic").onclick = async () => {
        $("#dl-mic").disabled = true; box.innerHTML = `<span class="small muted">🎙️ Đang nghe…</span>`;
        try { after(scoreSpeech(lineText(l, L), await listenOnce(L), L)); }
        catch (e) { box.innerHTML = `<span class="small muted">Không nghe rõ (${esc(String(e))}). Bấm 🎙️ để thử lại.</span>`; $("#dl-mic").disabled = false; }
      };
    });
    const go = async () => {
      dlgStop(); const run = DL.run; scores.length = 0;
      $$(".b-score").forEach(x => x.innerHTML = "");
      if (!DL.hint) bubbles.forEach((b, i) => { if (lines[i].s === me) $(".b-text", b).classList.add("mask"); });
      for (let i = 0; i < lines.length; i++) {
        if (run !== DL.run) return; mark(i);
        if (lines[i].s === me) await myTurn(i, run);
        else { bar.innerHTML = `<button class="btn" id="dl-stop">⏹ Dừng</button><span class="small muted">${esc(roleName(lines[i].s))} đang nói…</span>`; $("#dl-stop").onclick = () => { dlgStop(); idle(); }; await playLine(d, lines[i], L); await wait(350); }
      }
      if (run !== DL.run) return;
      mark(-1);
      const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
      if (avg != null) saveProg({ best: Math.max(avg, (S.dlg || {})[d.id]?.best || 0) });
      idle(avg != null ? `🎉 Hoàn thành! Điểm trung bình <b>${avg}%</b>. ${avg >= 80 ? "Rất tốt – thử đổi vai nhé." : "Luyện shadowing thêm rồi thử lại."}` : "🎉 Hoàn thành! Thử đổi vai để luyện câu của người kia.");
    };
    idle();
  }
  keyHandler = e => { if (e.key === "Escape") { dlgStop(); dlgView(d); } };
}

/* ================= Mẫu câu ================= */
const PH = { topic: "", test: false };
ROUTES.phrases = () => {
  const topics = [...new Set(D.phrases.map(p => p.topic))];
  const list = D.phrases.filter(p => !PH.topic || p.topic === PH.topic);
  view.innerHTML = `<div class="page-head"><div><h1>Mẫu câu 3 thứ tiếng</h1><p>Câu dùng ngay khi làm việc với nhà cung cấp, hãng tàu, phỏng vấn. Học song song tiếng Anh và tiếng Trung.</p></div>
    <label class="switch"><input type="checkbox" id="test" ${PH.test ? "checked" : ""}>Tự kiểm tra (che câu)</label></div>
    <div class="toolbar"><button class="chip ${PH.topic ? "" : "on"}" data-k="">Tất cả</button>${topics.map(t => `<button class="chip ${PH.topic === t ? "on" : ""}" data-k="${esc(t)}">${esc(t)}</button>`).join("")}</div>
    <div class="card" style="padding:0">${list.map(p => `<div class="phrase">
      <div class="vi-line" style="color:var(--vi);font-weight:600">${esc(p.vi)}</div>
      <div class="l"><span class="tag en">EN</span><div class="txt ${PH.test ? "mask" : ""}" style="font-size:17px">${enHTML(p.en)}</div><button class="icon-btn sm" data-say="${esc(p.en)}" data-lang="en">🔊</button></div>
      <div class="l"><span class="tag zh">中</span><div class="txt ${PH.test ? "mask" : ""}">${zhHTML(p.zh, "sm")}</div><button class="icon-btn sm" data-say="${esc(zhText(p.zh))}" data-lang="zh">🔊</button></div>
    </div>`).join("")}</div>`;
  $$(".chip[data-k]").forEach(b => b.onclick = () => { PH.topic = b.dataset.k; ROUTES.phrases(); });
  $("#test").onchange = e => { PH.test = e.target.checked; ROUTES.phrases(); };
};

/* ================= Sổ tay ================= */
ROUTES.notebook = () => {
  const words = S.notebook.words.map(id => BY_ID[id]).filter(Boolean);
  const sents = S.notebook.sents.map(i => D.reading[i]).filter(Boolean);
  const hard = VOCAB.filter(v => (S.cards[v.id]?.lapses || 0) >= 2).sort((a, b) => S.cards[b.id].lapses - S.cards[a.id].lapses).slice(0, 30);
  const wRow = v => `<tr><td><span class="tag ${v.lang}">${v.lang === "en" ? "EN" : "中"}</span></td>
    <td>${v.lang === "zh" ? `<span class="zh" style="font-size:20px">${wordPyHTML(v.w, v.py)}</span> <span class="muted">${pyHTML(v.py)}</span>` : `<b>${esc(v.w)}</b> <span class="muted">/${esc(v.ipa)}/</span>`}</td>
    <td>${esc(v.vi)}${v.hv ? ` <span class="small" style="color:var(--vi)">(${esc(v.hv)})</span>` : ""}</td>
    <td style="white-space:nowrap"><button class="icon-btn sm" data-say="${esc(v.w)}" data-lang="${v.lang}">🔊</button> ${savedWord(v.id) ? `<button class="icon-btn sm" data-del="${esc(v.id)}">✕</button>` : ""}</td></tr>`;
  view.innerHTML = `<div class="page-head"><div><h1>Sổ tay</h1><p>Từ và câu bạn đã đánh dấu ⭐, cùng những từ hay quên nhất.</p></div></div>
    <div class="grid" style="gap:16px">
    <div class="card"><h3 style="margin-top:0">⭐ Từ đã lưu (${words.length})</h3>${words.length ? `<table class="tbl">${words.map(wRow).join("")}</table>` : `<p class="muted">Bấm ☆ trong cửa sổ tra từ để lưu từ vào đây.</p>`}</div>
    <div class="card"><h3 style="margin-top:0">😵 Từ hay quên (${hard.length})</h3>${hard.length ? `<table class="tbl">${hard.map(wRow).join("")}</table>` : `<p class="muted">Chưa có. Từ bạn chấm “Quên” từ 2 lần trở lên sẽ hiện ở đây.</p>`}</div>
    <div class="card" style="padding-bottom:6px"><h3 style="margin-top:0">📌 Câu đã lưu (${sents.length})</h3>${sents.map(s => `<div class="sent" style="padding-left:0;padding-right:0">${zhHTML(s.zh, "sm")}<div class="acts"><button class="icon-btn sm" data-say="${esc(zhText(s.zh))}" data-lang="zh">中</button><button class="icon-btn sm" data-say="${esc(s.en)}" data-lang="en">EN</button></div><div>${enHTML(s.en)}</div><div class="vi-line">${esc(s.vi)}</div></div>`).join("") || `<p class="muted">Bấm ☆ ở trang Đọc song ngữ để lưu câu hay.</p>`}</div></div>`;
  $$("[data-del]").forEach(b => b.onclick = () => { toggleWord(b.dataset.del); ROUTES.notebook(); });
};

/* ================= Cài đặt ================= */
ROUTES.settings = () => {
  const vOpts = (lang, cur) => `<option value="">Tự chọn giọng tốt nhất</option>` + voicesFor(lang).map(v => `<option ${v.name === cur ? "selected" : ""}>${esc(v.name)}</option>`).join("");
  const zhVoices = voicesFor("zh").length;
  view.innerHTML = `<div class="page-head"><div><h1>Cài đặt</h1><p>Mọi thứ được lưu ngay trên trình duyệt này.</p></div></div>
  <div class="grid g2">
    <div class="card grid" style="gap:14px"><h3 style="margin:0">Học tập</h3>
      <label>Tên hiển thị<br><input type="text" id="s-name" value="${esc(set.name)}" placeholder="Ví dụ: Lan" style="width:100%"></label>
      <div class="grid g2"><label>Từ Anh mới / ngày<br><input type="number" id="s-newEn" min="0" max="50" value="${set.newEn}" style="width:100%"></label>
      <label>Từ Trung mới / ngày<br><input type="number" id="s-newZh" min="0" max="50" value="${set.newZh}" style="width:100%"></label></div>
      <label>Mục tiêu lượt học / ngày<br><input type="number" id="s-goal" min="5" max="500" value="${set.goal}" style="width:100%"></label>
      <label class="switch"><input type="checkbox" id="s-pyFront" ${set.pyFront ? "checked" : ""}>Hiện pinyin ở mặt trước thẻ</label>
      <label class="switch"><input type="checkbox" id="s-toneColor" ${set.toneColor ? "checked" : ""}>Tô màu theo thanh điệu</label>
      <label class="switch"><input type="checkbox" id="s-autoplay" ${set.autoplay ? "checked" : ""}>Tự phát âm khi hiện thẻ</label>
      <div>Giao diện<div class="seg theme-pick" style="margin-top:6px;display:flex">${[["light", "☀️ Sáng"], ["dark", "🌙 Tối"], ["auto", "💻 Theo máy"]].map(([k, t]) => `<button data-t="${k}" class="${set.theme === k ? "on" : ""}" style="flex:1">${t}</button>`).join("")}</div></div>
    </div>
    <div class="card grid" style="gap:14px"><h3 style="margin:0">Giọng đọc</h3>
      <label>Giọng tiếng Anh<div class="row"><select id="s-voiceEn" style="flex:1">${vOpts("en", set.voiceEn)}</select><button class="icon-btn sm" data-say="Could you send us your latest quotation?" data-lang="en">🔊</button></div></label>
      <label>Giọng tiếng Trung<div class="row"><select id="s-voiceZh" style="flex:1">${vOpts("zh", set.voiceZh)}</select><button class="icon-btn sm" data-say="你好，很高兴认识你。" data-lang="zh">🔊</button></div></label>
      ${zhVoices ? "" : `<div class="note warn">Chưa tìm thấy giọng tiếng Trung. Dùng <b>Microsoft Edge</b> (có sẵn giọng Xiaoxiao rất hay) hoặc Chrome có mạng. Trên Windows có thể cài thêm: Settings → Time & language → Speech → Add voices → Chinese (Simplified).</div>`}
      <label>Tốc độ đọc: <b id="rate-v">${set.rate}</b><br><input type="range" id="s-rate" min="0.5" max="1.2" step="0.05" value="${set.rate}" style="width:100%"></label>
      <h3 style="margin:8px 0 0">Sao lưu tiến độ</h3>
      <p class="small muted" style="margin:0">Tiến độ chỉ nằm trên trình duyệt này. Xuất file để chuyển sang máy khác hoặc phòng mất dữ liệu.</p>
      <div class="row"><button class="btn" id="exp">⬇ Xuất file</button><label class="btn">⬆ Nhập file<input type="file" id="imp" accept=".json" hidden></label><span class="spacer"></span><button class="btn" id="reset" style="color:var(--bad)">Xóa tiến độ</button></div>
    </div>
  </div>
  <div class="card small" style="margin-top:16px"><h3 style="margin-top:0">Nguồn dữ liệu</h3><ul style="margin:0;padding-left:20px">${D.sources.map(s => `<li>${esc(s)}</li>`).join("")}</ul>
  <p class="muted" style="margin-bottom:0">Câu Tatoeba do cộng đồng dịch, đôi khi bản dịch tiếng Việt chưa thật sát nghĩa.</p></div>`;
  const bind = (id, fn) => $("#s-" + id).addEventListener("change", e => { fn(e.target); save(); });
  bind("name", t => set.name = t.value.trim());
  ["newEn", "newZh", "goal"].forEach(k => bind(k, t => set[k] = Math.max(0, +t.value || 0)));
  ["pyFront", "toneColor", "autoplay"].forEach(k => bind(k, t => set[k] = t.checked));
  $$(".theme-pick button").forEach(b => b.onclick = () => setTheme(b.dataset.t));
  bind("voiceEn", t => set.voiceEn = t.value); bind("voiceZh", t => set.voiceZh = t.value);
  $("#s-rate").oninput = e => { set.rate = +e.target.value; $("#rate-v").textContent = set.rate; save(); };
  $("#exp").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: "application/json" }));
    a.download = `songngu-backup-${today()}.json`; a.click();
  };
  $("#imp").onchange = async e => {
    try { const d = JSON.parse(await e.target.files[0].text()); if (!d.cards) throw 0; localStorage.setItem(KEY, JSON.stringify(d)); location.reload(); }
    catch { toast("File không hợp lệ"); }
  };
  $("#reset").onclick = () => { if (confirm("Xóa toàn bộ tiến độ học? Không thể hoàn tác (trừ khi bạn đã xuất file sao lưu).")) { localStorage.removeItem(KEY); location.reload(); } };
  if (!voices.length && "speechSynthesis" in window) setTimeout(() => { if (location.hash.startsWith("#/settings") && voices.length) ROUTES.settings(); }, 800);
};

updateBadge();
route();
})();
