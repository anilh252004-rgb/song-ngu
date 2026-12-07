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
      <div class="p tone-on">${pyHTML(d[0])}</div>${d[2] ? `<div class="hv">Hán Việt: ${esc(d[2])}</div>` : ""}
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
  closePop(); keyHandler = null; if ("speechSynthesis" in window) speechSynthesis.cancel();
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
  const langs = p.lang === "mix" ? ["en", "zh"] : [p.lang];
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
  const modeName = { recog: "Nhìn từ → nhớ nghĩa", recall: "Nhìn nghĩa → nhớ từ", listen: "Nghe → nhớ nghĩa" }[mode];
  function exHTML(v) {
    return `<div class="ex">${(v.ex || []).map(x => v.lang === "zh"
      ? `<div class="ex-item"><button class="icon-btn sm" data-say="${esc(zhText(x.zh))}" data-lang="zh">🔊</button><div>${zhHTML(x.zh, "sm")}<div class="v">${esc(x.vi || "")}${x.en ? ` <span class="muted">· ${enHTML(x.en)}</span>` : ""}</div></div></div>`
      : `<div class="ex-item"><button class="icon-btn sm" data-say="${esc(x.en)}" data-lang="en">🔊</button><div><div class="t">${enHTML(x.en)}</div><div class="v">${esc(x.vi)}</div></div></div>`).join("")}</div>`;
  }
  function frontHTML(v) {
    const zh = v.lang === "zh";
    if (mode === "recall") return `<div class="meaning">${esc(v.vi)}</div>${zh && v.hv ? `<div class="hv">${esc(v.hv)}</div>` : ""}<div class="gloss">${zh ? "Từ tiếng Trung là gì?" : "Từ tiếng Anh là gì?"}</div>`;
    if (mode === "listen") return `<button class="big-play" data-say="${esc(v.w)}" data-lang="${v.lang}">🔊</button><div class="gloss">Nghe và nhớ lại nghĩa</div>`;
    return zh ? `<div class="word zh">${wordPyHTML(v.w, v.py)}</div>${set.pyFront ? `<div class="pron">${pyHTML(v.py)}</div>` : ""}`
      : `<div class="word">${esc(v.w)}</div><div class="pron">/${esc(v.ipa)}/</div>`;
  }
  function backHTML(v) {
    const zh = v.lang === "zh";
    return (zh ? `<div class="word zh">${wordPyHTML(v.w, v.py)}</div><div class="pron">${pyHTML(v.py)}</div><div class="hv">Hán Việt: ${esc(v.hv)}</div>`
      : `<div class="word">${esc(v.w)}</div><div class="pron">/${esc(v.ipa)}/ · <i>${esc(v.pos)}</i>${v.cefr ? ` · <span class="tag">${v.cefr}</span>` : ""}</div>`)
      + `<div class="meaning">${esc(v.vi)}</div>${zh && v.en ? `<div class="gloss">🇬🇧 ${esc(v.en)}</div>` : ""}<hr>${exHTML(v)}`;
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
    if (set.autoplay && mode !== "recall") speak(cur.w, cur.lang);
  }
  function flip() {
    if (flipped) return; flipped = true;
    $("#face").innerHTML = backHTML(cur);
    if (mode === "recall" && set.autoplay) speak(cur.w, cur.lang);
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
      <div class="seg" id="mode">${[["recog", "Từ → Nghĩa"], ["recall", "Nghĩa → Từ"], ["listen", "Nghe → Nghĩa"]].map(([k, t]) => `<button data-k="${k}" class="${mode === k ? "on" : ""}">${t}</button>`).join("")}</div>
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
      <label>Tên hiển thị<br><input type="text" id="s-name" value="${esc(set.name)}" placeholder="Ví dụ: Ngọc" style="width:100%"></label>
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
