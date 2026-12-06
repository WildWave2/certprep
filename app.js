/* CertPrep — multi-certification study PWA. No backend: all progress lives in localStorage. */
'use strict';

const LS_KEY = 'certprep:v1';
const DAY = 86400000;
const SRS_DAYS = [0, 1, 3, 7, 14, 30];        // Leitner box -> days until next review
const DAILY_GOAL = 20;

/* ---------- state ---------- */
let S = loadState();
let CERTS = [];           // [{id,name,path}]
let C = null;             // current cert: meta + questions + flashcards + compare
let tab = 'home';
let learnSeg = 'plan';

function loadState() {
  try { const s = JSON.parse(localStorage.getItem(LS_KEY)); if (s && s.v === 1) return s; } catch (e) {}
  return { v: 1, current: null, certs: {} };
}
function save() { try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch (e) { toast('שמירה נכשלה – האחסון מלא?'); } }
function CS() {   // per-cert state
  const id = C.id;
  if (!S.certs[id]) S.certs[id] = {
    examDate: isoDate(Date.now() + 90 * DAY), startDate: isoDate(Date.now()),
    q: {}, log: [], exams: [], official: [], plan: {}, flash: {}, custom: [],
    streak: { last: null, count: 0 }, daily: { date: null, n: 0 }
  };
  return S.certs[id];
}

/* ---------- utils ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isoDate = t => new Date(t).toLocaleDateString('en-CA');
const today = () => isoDate(Date.now());
const pct = x => Math.round(x * 100);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const fmtTime = s => { s = Math.max(0, Math.round(s)); const m = Math.floor(s / 60), x = s % 60; return (m >= 60 ? Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
const icon = (n, c = '') => `<svg class="i ${c}"><use href="#i-${n}"/></svg>`;
const fmtDate = s => new Date(s + 'T00:00:00').toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: 'numeric' });
const barCls = v => v >= 0.8 ? 'ok' : '';
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2200); }
async function getJSON(p) { const r = await fetch(p, { cache: 'no-cache' }); if (!r.ok) throw new Error(p + ' ' + r.status); return r.json(); }

/* ---------- loading ---------- */
async function boot() {
  try { CERTS = await getJSON('certs/index.json'); }
  catch (e) { $('#view').innerHTML = `<div class="card">שגיאה בטעינת התעודות: ${esc(e.message)}</div>`; return; }
  const id = (S.current && CERTS.find(c => c.id === S.current)) ? S.current : CERTS[0].id;
  await openCert(id);
  $('#tabbar').addEventListener('click', e => { const b = e.target.closest('button[data-tab]'); if (b) go(b.dataset.tab); });
  $('#settingsBtn').onclick = openSettings;
  $('#certSwitch').onclick = openCertPicker;
  if ('serviceWorker' in navigator && location.protocol === 'https:' && window.self === window.top)
    navigator.serviceWorker.register('sw.js').catch(() => {});
}

async function openCert(id) {
  const entry = CERTS.find(c => c.id === id);
  const base = entry.path.replace(/\/?$/, '/');
  const meta = await getJSON(base + 'meta.json');
  const files = await Promise.all((meta.questionFiles || []).map(f => getJSON(base + f).catch(() => [])));
  const extra = async f => f ? getJSON(base + f).catch(() => []) : [];
  C = { ...meta, id, base, questions: files.flat(), flashcards: await extra(meta.flashcards), compare: await extra(meta.compare) };
  S.current = id;
  const cs = CS();
  C.questions = C.questions.concat(cs.custom || []);
  C.qById = Object.fromEntries(C.questions.map(q => [q.id, q]));
  C.dom = Object.fromEntries(C.domains.map(d => [d.id, d]));
  save();
  $('#certName').textContent = C.short || C.name;
  render();
}

/* ---------- learning engine ---------- */
function qs(id) { const cs = CS(); return cs.q[id] || (cs.q[id] = { box: 0, due: 0, seen: 0, ok: 0, bad: 0, g: 0, ms: 0 }); }

function recordAnswer(q, ok, guessed, ms) {
  const cs = CS(), st = qs(q.id), now = Date.now();
  st.seen++; st.ms = st.ms ? Math.round(st.ms * 0.6 + ms * 0.4) : ms; st.last = now;
  if (!ok) { st.bad++; st.box = 1; st.due = now + DAY * 0.5; }
  else if (guessed) { st.ok++; st.g++; st.box = Math.min(Math.max(st.box, 1), 1); st.due = now + DAY; }
  else { st.ok++; st.box = Math.min(st.box + 1, SRS_DAYS.length - 1); st.due = now + SRS_DAYS[st.box] * DAY; }
  cs.log.push({ id: q.id, d: q.d, ok: ok ? 1 : 0, g: guessed ? 1 : 0, ms, t: now });
  if (cs.log.length > 4000) cs.log = cs.log.slice(-4000);
  const td = today();
  if (cs.daily.date !== td) cs.daily = { date: td, n: 0 };
  cs.daily.n++;
  if (cs.streak.last !== td) {
    cs.streak.count = cs.streak.last === isoDate(now - DAY) ? cs.streak.count + 1 : 1;
    cs.streak.last = td;
  }
  save();
}

// credit: sure+correct = 1, guessed+correct = 0.5, wrong = 0
const credit = e => e.ok ? (e.g ? 0.5 : 1) : 0;

function domainStats() {
  const cs = CS(), out = {};
  for (const d of C.domains) {
    const inD = C.questions.filter(q => q.d === d.id);
    const seen = inD.filter(q => cs.q[q.id]?.seen).length;
    const recent = cs.log.filter(e => e.d === d.id).slice(-40);
    const c = recent.reduce((s, e) => s + credit(e), 0);
    const acc = (c + 1) / (recent.length + 2);            // Bayesian shrink toward 50%
    const coverage = inD.length ? seen / inD.length : 0;
    out[d.id] = { acc, coverage, seen, total: inD.length, n: recent.length, ready: acc * (0.55 + 0.45 * Math.min(1, coverage * 1.4)) };
  }
  return out;
}

function readiness() {
  const ds = domainStats();
  let r = C.domains.reduce((s, d) => s + d.weight * ds[d.id].ready, 0);
  const cs = CS();
  const recentOfficial = cs.official.filter(o => Date.now() - new Date(o.date).getTime() < 21 * DAY);
  if (recentOfficial.length) {
    const avg = recentOfficial.reduce((s, o) => s + o.pct, 0) / recentOfficial.length / 100;
    r = r * 0.7 + avg * 0.3;                             // official practice tests anchor the estimate
  }
  return { r, ds };
}

function tagStats() {
  const cs = CS(), t = {};
  for (const e of cs.log.slice(-1500)) {
    const q = C.qById[e.id]; if (!q) continue;
    for (const s of (q.s || [])) {
      const x = t[s] || (t[s] = { a: 0, c: 0, ms: 0 });
      x.a++; x.c += credit(e); x.ms += e.ms;
    }
  }
  for (const k in t) { t[k].m = (t[k].c + 1) / (t[k].a + 2); t[k].avg = t[k].ms / t[k].a; }
  return t;
}

// Weighted selection: due reviews first, then weak domains/services, unseen, a dash of randomness.
function pickQuestions(n, filter) {
  const cs = CS(), now = Date.now(), ds = domainStats(), ts = tagStats();
  const pool = C.questions.filter(filter || (() => true));
  const scored = pool.map(q => {
    const st = cs.q[q.id];
    let sc = Math.random() * 0.35;
    const w = C.dom[q.d]?.weight || 0.25;
    sc += w * 2 * (1.15 - ds[q.d].acc);
    const tw = (q.s || []).map(s => ts[s] ? 1 - ts[s].m : 0.4);
    sc += tw.length ? Math.max(...tw) * 0.8 : 0;
    if (!st || !st.seen) sc += 0.45;
    else if (st.due <= now) sc += 2 + (st.box <= 1 ? 0.5 : 0);
    else sc -= 0.6 + st.box * 0.25;
    if (st?.last && now - st.last < 15 * 60000) sc -= 3;   // not the same question twice in a row
    return { q, sc };
  });
  return scored.sort((a, b) => b.sc - a.sc).slice(0, n).map(x => x.q);
}

function dueCount() { const cs = CS(), now = Date.now(); return C.questions.filter(q => cs.q[q.id]?.seen && cs.q[q.id].due <= now).length; }
function mistakePool() { const cs = CS(); return C.questions.filter(q => { const s = cs.q[q.id]; return s && s.bad > 0 && s.box <= 2; }); }

function buildExam() {
  const total = Math.min(C.exam.questions, C.questions.length);
  let picked = [];
  for (const d of C.domains) {
    const want = Math.round(total * d.weight);
    picked = picked.concat(shuffle(C.questions.filter(q => q.d === d.id)).slice(0, want));
  }
  if (picked.length < total) picked = picked.concat(shuffle(C.questions.filter(q => !picked.includes(q))).slice(0, total - picked.length));
  return shuffle(picked.slice(0, total));
}

/* ---------- routing ---------- */
function go(t) {
  tab = t;
  document.querySelectorAll('#tabbar button').forEach(b => b.classList.toggle('active', b.dataset.tab === t));
  render(); window.scrollTo(0, 0);
}
function render() {
  document.body.classList.remove('in-quiz');
  ({ home: renderHome, practice: renderPractice, learn: renderLearn, progress: renderProgress })[tab]();
}

/* ---------- views ---------- */
// Readiness dial. The short tick marks the 80% target and is drawn on every dial.
function ring(value, label, size = 132) {
  const sw = 8, cx = size / 2, r = cx - sw - 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(1, value));
  const col = v >= 0.8 ? 'var(--good)' : 'var(--accent)';
  const a = 0.8 * 2 * Math.PI - Math.PI / 2, r1 = r - sw / 2 - 3, r2 = r + sw / 2 + 3;
  const p = x => x.toFixed(1);
  return `<div class="ring" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}" aria-hidden="true">
    <g transform="rotate(-90 ${cx} ${cx})" fill="none" stroke-width="${sw}">
      <circle cx="${cx}" cy="${cx}" r="${r}" stroke="var(--raised)"/>
      ${v > 0 ? `<circle cx="${cx}" cy="${cx}" r="${r}" stroke="${col}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - v)}"/>` : ''}
    </g>
    <line x1="${p(cx + r1 * Math.cos(a))}" y1="${p(cx + r1 * Math.sin(a))}" x2="${p(cx + r2 * Math.cos(a))}" y2="${p(cx + r2 * Math.sin(a))}" stroke="var(--text)" stroke-width="2" stroke-linecap="round"/></svg>
    <div class="val"><div class="num">${pct(v)}%</div><div class="lbl">${label}</div></div></div>`;
}

function renderHome() {
  const cs = CS(), { r } = readiness();
  const daysLeft = Math.ceil((new Date(cs.examDate) - new Date(today())) / DAY);
  const due = dueCount(), doneToday = cs.daily.date === today() ? cs.daily.n : 0;
  const week = currentWeek();
  const answered = cs.log.length;
  $('#view').innerHTML = `
    <div class="card row" style="gap:20px">
      ${ring(answered ? r : 0, 'מוכנות', 140)}
      <div style="flex:1">
        <div class="stat">${daysLeft > 0 ? daysLeft : 0}</div><div class="stat-l">ימים למבחן · ${fmtDate(cs.examDate)}</div>
        <div class="stat">${icon('flame')} ${cs.streak.last === today() || cs.streak.last === isoDate(Date.now() - DAY) ? cs.streak.count : 0}</div><div class="stat-l">ימי לימוד ברצף</div>
      </div>
    </div>
    <div class="muted small" style="margin:-4px 4px 16px">${answered ? (r >= 0.8 ? 'מעל היעד של 80%. הצעד הבא הוא מבחנים מלאים' : 'הקו בטבעת מסמן יעד של 80% לפני המבחן') : 'מדד המוכנות יופיע אחרי כמה תשובות'}</div>

    <button class="tile big" id="mission">
      <div class="row between"><div class="t">${icon('target')}משימת היום</div><div class="muted small mono">${Math.min(doneToday, DAILY_GOAL)}/${DAILY_GOAL}</div></div>
      <div class="s">${due ? `${due} שאלות לחזרה, ועוד ` : ''}שאלות לפי החולשות שלך</div>
      <div class="bar" style="margin-top:12px"><i class="hi" style="width:${Math.min(100, doneToday / DAILY_GOAL * 100)}%"></i></div>
    </button>
    <div class="grid2" style="margin-top:12px">
      <button class="tile" id="sprint"><div class="t">${icon('zap')}ספרינט</div><div class="s">10 שאלות מהירות</div></button>
      <button class="tile" id="exam"><div class="t">${icon('timer')}מבחן מלא</div><div class="s">${C.exam.questions} שאלות · ${C.exam.minutes} דק׳</div></button>
    </div>
    ${week ? `<h2>השבוע בתוכנית</h2>
      <button class="tile" id="weekTile"><div class="t">שבוע ${week.i + 1}: ${esc(week.w.title)}</div>
      <div class="s">${esc(week.w.focus)}</div></button>` : ''}
    ${weakSpotsHTML(3)}
  `;
  $('#mission').onclick = () => startPractice(pickQuestions(Math.max(5, DAILY_GOAL - doneToday)), 'משימת היום');
  $('#sprint').onclick = () => startPractice(pickQuestions(10), 'ספרינט');
  $('#exam').onclick = confirmExam;
  if (week) $('#weekTile').onclick = () => practiceWeek(week.w);
  bindWeak();
}

function weakSpotsHTML(n) {
  const ts = tagStats();
  const weak = Object.entries(ts).filter(([, v]) => v.a >= 3).sort((a, b) => a[1].m - b[1].m).slice(0, n);
  if (!weak.length) return '';
  return `<h2>נקודות חולשה</h2>${weak.map(([k, v]) => `
    <button class="tile weak" data-svc="${esc(k)}" style="margin-bottom:8px"><div class="row between">
      <div class="t mono" style="direction:ltr">${esc(k)}</div><div class="small mono" style="color:${v.m < 0.6 ? 'var(--bad)' : 'var(--text2)'}">${pct(v.m)}%</div></div>
      <div class="s">${v.a} תשובות · <span class="go">לתרגול ${icon('forward', 'sm')}</span></div></button>`).join('')}`;
}
function bindWeak() {
  document.querySelectorAll('[data-svc]').forEach(b => b.onclick = () => {
    const s = b.dataset.svc; startPractice(pickQuestions(10, q => (q.s || []).includes(s)), s);
  });
}

function renderPractice() {
  const mist = mistakePool().length, due = dueCount();
  const services = [...new Set(C.questions.flatMap(q => q.s || []))].sort();
  const ts = tagStats();
  $('#view').innerHTML = `
    <h1>תרגול</h1>
    <div class="grid2">
      <button class="tile" id="pSprint"><div class="t">${icon('zap')}ספרינט</div><div class="s">10 שאלות</div></button>
      <button class="tile" id="pLong"><div class="t">${icon('layers')}סשן ארוך</div><div class="s">25 שאלות</div></button>
      <button class="tile" id="pDue" ${due ? '' : 'disabled'}><div class="t">${icon('repeat')}חזרה</div><div class="s">${due} מחכות</div></button>
      <button class="tile" id="pMist" ${mist ? '' : 'disabled'}><div class="t">${icon('xcircle')}רק טעויות</div><div class="s">${mist} שאלות</div></button>
    </div>
    <button class="tile big" id="pExam" style="margin-top:12px"><div class="t">${icon('timer')}מבחן מלא</div>
      <div class="s">${C.exam.questions} שאלות · ${C.exam.minutes} דקות · בלי משוב עד הסוף, כמו במבחן</div></button>
    <h2>לפי תחום</h2>
    ${C.domains.map(d => `<button class="tile" data-dom="${d.id}" style="margin-bottom:8px"><div class="row between">
      <div class="t">${esc(d.nameHe)}</div><div class="muted small">${pct(d.weight)}% מהמבחן</div></div>
      <div class="s" style="direction:ltr;text-align:start">${esc(d.name)}</div></button>`).join('')}
    <h2>לפי שירות</h2>
    <div class="heat">${services.map(s => heatBtn(s, ts[s])).join('')}</div>
    <p class="muted small" style="margin-top:12px">הנקודה מראה רמת שליטה: ירוק, צהוב או אדום. בלי נקודה צבעונית, עוד לא תורגל. ${C.questions.length} שאלות בבנק</p>
  `;
  $('#pSprint').onclick = () => startPractice(pickQuestions(10), 'ספרינט');
  $('#pLong').onclick = () => startPractice(pickQuestions(25), 'סשן ארוך');
  $('#pDue').onclick = () => { const now = Date.now(); startPractice(pickQuestions(30, q => CS().q[q.id]?.seen && CS().q[q.id].due <= now), 'חזרה'); };
  $('#pMist').onclick = () => startPractice(shuffle(mistakePool()).slice(0, 20), 'טעויות');
  $('#pExam').onclick = confirmExam;
  document.querySelectorAll('[data-dom]').forEach(b => b.onclick = () => startPractice(pickQuestions(15, q => q.d === b.dataset.dom), C.dom[b.dataset.dom].nameHe));
  bindWeak();
}
function heatLevel(m) { return m == null ? '' : m >= 0.8 ? 'l-g' : m >= 0.65 ? 'l-w' : 'l-b'; }
function heatBtn(s, t) { return `<button class="${heatLevel(t?.a >= 2 ? t.m : null)}" data-svc="${esc(s)}" style="direction:ltr">${esc(s)}${t?.a >= 2 ? ` · ${pct(t.m)}%` : ''}</button>`; }

/* ---------- learn: plan / flashcards / compare ---------- */
function currentWeek() {
  if (!C.plan?.length) return null;
  const cs = CS(), i = Math.floor((new Date(today()) - new Date(cs.startDate)) / (7 * DAY));
  const idx = Math.max(0, Math.min(C.plan.length - 1, i));
  return { i: idx, w: C.plan[idx] };
}
function practiceWeek(w) {
  const set = new Set(w.services || []);
  const qsList = pickQuestions(15, q => (q.s || []).some(s => set.has(s)) || (w.domains || []).includes(q.d));
  startPractice(qsList.length ? qsList : pickQuestions(15), w.title);
}

function renderLearn() {
  const segs = [['plan', 'תוכנית'], ['flash', 'כרטיסיות'], ['compare', 'השוואות']];
  $('#view').innerHTML = `<h1>למידה</h1>
    <div class="seg">${segs.map(([k, l]) => `<button class="${learnSeg === k ? 'on' : ''}" data-seg="${k}">${l}</button>`).join('')}</div>
    <div id="learnBody"></div>`;
  document.querySelectorAll('[data-seg]').forEach(b => b.onclick = () => { learnSeg = b.dataset.seg; renderLearn(); });
  ({ plan: renderPlan, flash: renderFlash, compare: renderCompare })[learnSeg]();
}

function renderPlan() {
  const cs = CS(), cur = currentWeek();
  const start = new Date(cs.startDate);
  $('#learnBody').innerHTML = `<p class="muted small">התוכנית מתחילה ב-${fmtDate(cs.startDate)} (אפשר לשנות בהגדרות). השבועות האחרונים מוקדשים למבחנים מלאים.</p>` +
    C.plan.map((w, i) => {
      const d = new Date(start.getTime() + i * 7 * DAY);
      const done = cs.plan[i];
      return `<div class="card week ${cur && cur.i === i ? 'now' : ''}">
        <button class="chk ${done ? 'on' : ''}" data-wk="${i}" aria-label="סימון שבוע ${i + 1}">${done ? icon('check') : ''}</button>
        <div style="flex:1"><div class="row between"><h3>שבוע ${i + 1}: ${esc(w.title)}</h3><span class="muted small mono">${d.toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' })}</span></div>
        <div class="muted small">${esc(w.focus)}</div>
        <div style="margin:8px 0">${(w.services || []).map(s => `<span class="pill" style="direction:ltr">${esc(s)}</span>`).join('')}</div>
        <ul class="small" style="margin:8px 0;padding-inline-start:20px">${(w.tasks || []).map(t => `<li>${esc(t)}</li>`).join('')}</ul>
        <button class="btn ghost sm" data-wkp="${i}" style="margin-top:12px">תרגול נושאי השבוע</button></div></div>`;
    }).join('');
  document.querySelectorAll('[data-wk]').forEach(b => b.onclick = () => { cs.plan[b.dataset.wk] = !cs.plan[b.dataset.wk]; save(); renderPlan(); });
  document.querySelectorAll('[data-wkp]').forEach(b => b.onclick = () => practiceWeek(C.plan[b.dataset.wkp]));
}

let flashIdx = null, flashBack = false;
function nextFlash() {
  const cs = CS(), cards = C.flashcards;
  const w = cards.map((c, i) => { const s = cs.flash[i] || 0; return { i, w: Math.random() + (s <= 0 ? 2 : s === 1 ? 1 : 0.2) }; });
  w.sort((a, b) => b.w - a.w);
  flashIdx = w[0].i === flashIdx && w.length > 1 ? w[1].i : w[0].i; flashBack = false;
}
function renderFlash() {
  const cs = CS(), cards = C.flashcards;
  if (!cards.length) { $('#learnBody').innerHTML = '<div class="card">אין כרטיסיות לתעודה הזו.</div>'; return; }
  if (flashIdx == null) nextFlash();
  const c = cards[flashIdx], known = cards.filter((_, i) => (cs.flash[i] || 0) >= 2).length;
  $('#learnBody').innerHTML = `
    <p class="muted small">מילות מפתח שחוזרות בשאלות, והשירות שהן מכוונות אליו. לחיצה על הכרטיס הופכת אותו. ${known}/${cards.length} נלמדו.</p>
    <div class="flash ${flashBack ? 'back' : ''}" id="fc">${esc(flashBack ? c.back : c.front)}</div>
    ${flashBack ? `${c.note ? `<div class="card small">${esc(c.note)}</div>` : ''}
      <div class="grid2"><button class="btn secondary" id="fNo">לא ידעתי</button><button class="btn" id="fYes">ידעתי</button></div>`
    : `<button class="btn secondary" id="fFlip">הצגת תשובה</button>`}`;
  const flip = () => { flashBack = true; renderFlash(); };
  $('#fc').onclick = flip; if ($('#fFlip')) $('#fFlip').onclick = flip;
  if ($('#fYes')) {
    $('#fYes').onclick = () => { cs.flash[flashIdx] = Math.min(3, (cs.flash[flashIdx] || 0) + 1); save(); nextFlash(); renderFlash(); };
    $('#fNo').onclick = () => { cs.flash[flashIdx] = 0; save(); nextFlash(); renderFlash(); };
  }
}

function renderCompare() {
  if (!C.compare.length) { $('#learnBody').innerHTML = '<div class="card">אין טבלאות לתעודה הזו.</div>'; return; }
  $('#learnBody').innerHTML = C.compare.map(t => `<div class="card"><h3>${esc(t.title)}</h3>
    ${t.note ? `<div class="muted small" style="margin-bottom:8px">${esc(t.note)}</div>` : ''}
    <div class="scroll-x"><table class="cmp"><tr>${t.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr>
    ${t.rows.map(r => `<tr>${r.map((c, i) => i === 0 ? `<th>${esc(c)}</th>` : `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></div></div>`).join('');
}

/* ---------- progress ---------- */
function renderProgress() {
  const cs = CS(), { r, ds } = readiness(), ts = tagStats();
  const total = cs.log.length, okN = cs.log.filter(e => e.ok).length;
  const avgMs = total ? cs.log.slice(-200).reduce((s, e) => s + e.ms, 0) / Math.min(200, total) : 0;
  const slow = Object.entries(ts).filter(([, v]) => v.a >= 3 && v.avg > 120000).sort((a, b) => b[1].avg - a[1].avg).slice(0, 4);
  const services = Object.keys(ts).sort();
  $('#view').innerHTML = `<h1>התקדמות</h1>
    <div class="card row" style="gap:20px">${ring(total ? r : 0, 'מוכנות', 120)}
      <div style="flex:1" class="grid2">
        <div><div class="stat">${total}</div><div class="stat-l">תשובות</div></div>
        <div><div class="stat">${total ? pct(okN / total) : 0}%</div><div class="stat-l">דיוק כללי</div></div>
        <div><div class="stat">${fmtTime(avgMs / 1000)}</div><div class="stat-l">זמן ממוצע לשאלה</div></div>
        <div><div class="stat">${Object.values(cs.q).filter(x => x.seen).length}/${C.questions.length}</div><div class="stat-l">שאלות שנראו</div></div>
      </div></div>
    <div class="card"><h3>לפי תחום</h3>
      ${(() => { const act = C.domains.filter(d => ds[d.id].n), low = act.length > 1 ? act.reduce((a, b) => ds[b.id].acc < ds[a.id].acc ? b : a).id : null;
        return C.domains.map(d => { const x = ds[d.id]; return `<div class="dom"><div class="row between"><span>${esc(d.nameHe)} <span class="muted small">(${pct(d.weight)}%)</span></span>
        <span class="small mono">${x.n ? pct(x.acc) + '%' : '—'} · כיסוי ${pct(x.coverage)}%</span></div>
        <div class="bar t"><i class="${x.n && x.acc >= .8 ? 'ok' : d.id === low ? 'hi' : ''}" style="width:${x.n ? pct(x.acc) : 0}%"></i></div></div>`; }).join(''); })()}
      <div class="muted small" style="margin-top:16px">הקו בכל פס מסמן יעד של 80%. הפס הכתום הוא התחום החלש ביותר</div>
    </div>
    ${services.length ? `<div class="card"><h3>מפת שירותים</h3><div class="heat">${services.map(s => heatBtn(s, ts[s])).join('')}</div>
      <div class="muted small" style="margin-top:8px">לחיצה על שירות פותחת תרגול ממוקד.</div></div>` : ''}
    ${slow.length ? `<div class="card"><h3>נושאים שלוקחים זמן</h3><div class="muted small">במבחן יש בערך 2 דקות לשאלה</div>
      ${slow.map(([k, v]) => `<div class="row between small" style="margin-top:8px"><span class="mono" style="direction:ltr">${esc(k)}</span><span class="mono">${fmtTime(v.avg / 1000)}</span></div>`).join('')}</div>` : ''}
    <div class="card"><h3>מבחנים מלאים</h3>
      ${cs.exams.length ? cs.exams.slice().reverse().map(e => `<div class="row between small" style="margin-top:8px">
        <span>${fmtDate(e.date)} · ${e.n} שאלות · <span class="mono">${fmtTime(e.sec)}</span></span><span class="mono" style="color:${e.pct >= 80 ? 'var(--good)' : e.pct >= 72 ? 'var(--text)' : 'var(--bad)'}">${e.pct}%</span></div>`).join('')
      : '<div class="muted small">עוד לא בוצע מבחן מלא</div>'}</div>
    <div class="card"><h3>ציונים ממבחני תרגול רשמיים</h3>
      <div class="muted small">אפשר לרשום כאן ציונים מ-AWS Skill Builder או ממקור רשמי אחר. הם נכנסים לחישוב המוכנות.</div>
      ${cs.official.map((o, i) => `<div class="row between small" style="margin-top:8px"><span>${fmtDate(o.date)} · ${esc(o.source)}</span>
        <span class="row" style="gap:8px"><span class="mono">${o.pct}%</span> <button data-delo="${i}" class="muted" aria-label="מחיקה" style="display:inline-flex;padding:8px">${icon('x', 'sm')}</button></span></div>`).join('')}
      <div class="row" style="margin-top:16px"><input id="oSrc" placeholder="מקור" style="flex:2"><input id="oPct" type="number" min="0" max="100" placeholder="%" style="flex:1"></div>
      <button class="btn secondary" id="oAdd" style="margin-top:12px">הוספת ציון</button></div>`;
  bindWeak();
  $('#oAdd').onclick = () => {
    const p = +$('#oPct').value; if (!(p >= 0 && p <= 100) || $('#oPct').value === '') return toast('הכנס אחוז בין 0 ל-100');
    cs.official.push({ date: today(), source: $('#oSrc').value || 'מבחן רשמי', pct: Math.round(p) }); save(); renderProgress();
  };
  document.querySelectorAll('[data-delo]').forEach(b => b.onclick = () => { cs.official.splice(+b.dataset.delo, 1); save(); renderProgress(); });
}

/* ---------- quiz runner ---------- */
let Q = null; // active session

function prepQ(q) {   // shuffle options, keep mapping to original indices
  const order = shuffle(q.o.map((_, i) => i));
  return { q, order, sel: [], done: false, guessed: false, flag: false, t0: 0, ms: 0 };
}
function startPractice(list, title) {
  if (!list.length) return toast('אין שאלות מתאימות כרגע');
  Q = { mode: 'practice', title, items: list.map(prepQ), i: 0, correct: 0 };
  showQ();
}
function confirmExam() {
  const n = Math.min(C.exam.questions, C.questions.length);
  const min = Math.round(C.exam.minutes * n / C.exam.questions);
  sheet(`<h2 style="margin-top:0">מבחן מלא</h2>
    <p>${n} שאלות · ${min} דקות. כמו במבחן האמיתי: אין משוב עד הסוף, אפשר לסמן שאלות לחזרה ולדלג.</p>
    ${n < C.exam.questions ? `<p class="muted small">יש כרגע ${C.questions.length} שאלות בבנק, אז המבחן מקוצר וגם הזמן הותאם.</p>` : ''}
    <p class="muted small">שאלות שתסמן בדגל ייחשבו "ניחוש" גם אם תענה נכון.</p>
    <button class="btn" id="goExam">התחל</button><div style="height:8px"></div><button class="btn secondary" id="cancel">ביטול</button>`);
  $('#goExam').onclick = () => { closeSheet(); startExam(n, min); };
  $('#cancel').onclick = closeSheet;
}
function startExam(n, min) {
  Q = { mode: 'exam', title: 'מבחן מלא', items: buildExam().slice(0, n).map(prepQ), i: 0, end: Date.now() + min * 60000, start: Date.now() };
  Q.timer = setInterval(tick, 1000);
  showQ();
}
function tick() {
  if (!Q || Q.mode !== 'exam') return;
  const left = (Q.end - Date.now()) / 1000, el = $('#timer');
  if (el) { el.textContent = fmtTime(left); el.classList.toggle('low', left < 300); }
  if (left <= 0) finishExam(true);
}

function isMulti(q) { return q.a.length > 1; }

function showQ() {
  document.body.classList.add('in-quiz');
  const it = Q.items[Q.i], q = it.q, n = Q.items.length, exam = Q.mode === 'exam';
  if (!it.t0) it.t0 = Date.now();
  const multi = isMulti(q), letters = 'ABCDEF';
  const optCls = (orig) => {
    if (!it.done || exam) return it.sel.includes(orig) ? 'sel' : '';
    if (q.a.includes(orig)) return 'correct';
    return it.sel.includes(orig) ? 'wrong' : '';
  };
  $('#view').innerHTML = `
    <div class="qhead"><button class="x" id="qx" aria-label="יציאה">${icon('x')}</button>
      <div class="small muted">${esc(Q.title)} · <span class="mono">${Q.i + 1}/${n}</span></div>
      ${exam ? `<div class="timer" id="timer">${fmtTime((Q.end - Date.now()) / 1000)}</div>` : `<div class="small mono ic" style="color:var(--good);gap:4px">${Q.correct} ${icon('check', 'sm')}</div>`}</div>
    <div class="qprog"><i style="width:${(Q.i + (it.done ? 1 : 0)) / n * 100}%"></i></div>
    <div class="qtext">${esc(q.q)}</div>
    ${multi ? `<div class="qmeta">(Choose ${q.a.length}.)</div>` : '<div style="height:8px"></div>'}
    ${it.order.map((orig, k) => `<button class="opt ${optCls(orig)}" data-o="${orig}"><span class="k">${letters[k]}</span><span>${esc(q.o[orig])}</span></button>`).join('')}
    ${!exam && it.done ? explainHTML(it) : ''}
    <div class="sticky-actions" id="actions"></div>
    ${exam ? `<div class="card" style="margin-top:16px"><div class="row between small" style="margin-bottom:12px"><span>ניווט</span>
      <button id="flagBtn" class="ic" style="color:${it.flag ? 'var(--warn)' : 'var(--text2)'};min-height:36px">${icon('flag', 'sm')}${it.flag ? 'מסומנת' : 'סימון לחזרה'}</button></div>
      <div class="navgrid">${Q.items.map((x, j) => `<button data-j="${j}" class="${x.sel.length ? 'ans' : ''} ${x.flag ? 'flag' : ''} ${j === Q.i ? 'cur' : ''}">${j + 1}</button>`).join('')}</div></div>` : ''}
  `;
  $('#qx').onclick = () => { if (confirm(exam ? 'לצאת מהמבחן? ההתקדמות במבחן תאבד.' : 'לסיים את הסשן?')) exitQuiz(); };
  document.querySelectorAll('.opt').forEach(b => b.onclick = () => choose(+b.dataset.o));
  const act = $('#actions');
  if (exam) {
    act.innerHTML = `<button class="btn secondary" id="prev" ${Q.i ? '' : 'disabled'}>הקודמת</button>
      ${Q.i < n - 1 ? '<button class="btn" id="next">הבאה</button>' : '<button class="btn" id="finish">סיום והגשה</button>'}`;
    $('#prev').onclick = () => { Q.i--; showQ(); window.scrollTo(0, 0); };
    if ($('#next')) $('#next').onclick = () => { Q.i++; showQ(); window.scrollTo(0, 0); };
    if ($('#finish')) $('#finish').onclick = () => {
      const un = Q.items.filter(x => x.sel.length !== x.q.a.length).length;
      if (confirm(un ? `יש ${un} שאלות בלי תשובה מלאה. להגיש?` : 'להגיש את המבחן?')) finishExam(false);
    };
    $('#flagBtn').onclick = () => { it.flag = !it.flag; showQ(); };
    document.querySelectorAll('[data-j]').forEach(b => b.onclick = () => { Q.i = +b.dataset.j; showQ(); window.scrollTo(0, 0); });
  } else if (!it.done) {
    act.innerHTML = multi ? `<button class="btn" id="check" ${it.sel.length === q.a.length ? '' : 'disabled'}>בדוק (${it.sel.length}/${q.a.length})</button>` : '';
    if ($('#check')) $('#check').onclick = () => submit();
  } else {
    act.innerHTML = `<button class="btn" id="next">${Q.i < n - 1 ? 'הבאה' : 'סיכום'}</button>`;
    $('#next').onclick = () => {
      const ok = it.sel.length === q.a.length && it.sel.every(x => q.a.includes(x));
      recordAnswer(q, ok, it.guessed, it.ms);    // recorded on "next" so the guessed toggle counts
      if (ok) Q.correct++;
      if (Q.i < n - 1) { Q.i++; showQ(); window.scrollTo(0, 0); } else practiceSummary();
    };
    document.querySelectorAll('[data-conf]').forEach(b => b.onclick = () => { it.guessed = b.dataset.conf === 'g'; showQ(); });
  }
}

function choose(orig) {
  const it = Q.items[Q.i], q = it.q;
  if (it.done && Q.mode !== 'exam') return;
  if (isMulti(q)) {
    it.sel = it.sel.includes(orig) ? it.sel.filter(x => x !== orig) : (it.sel.length < q.a.length ? [...it.sel, orig] : it.sel);
    showQ();
  } else {
    it.sel = [orig];
    if (Q.mode === 'exam') showQ(); else submit();
  }
}
function submit() {
  const it = Q.items[Q.i];
  it.done = true; it.ms = Date.now() - it.t0;
  showQ();
  const ex = document.querySelector('.explain'); if (ex) ex.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function explainHTML(it) {
  const q = it.q, ok = it.sel.length === q.a.length && it.sel.every(x => q.a.includes(x));
  const letters = 'ABCDEF';
  const notes = it.order.map((orig, k) => q.n && q.n[orig] ? `<li><b class="ltr">${letters[k]}</b>${q.a.includes(orig) ? icon('check', 'sm" style="color:var(--good)') : icon('x', 'sm" style="color:var(--bad)')}<span>${esc(q.n[orig])}</span></li>` : '').join('');
  const docs = (q.s || []).filter(s => C.docs?.[s]).map(s => `<a href="${esc(C.docs[s])}" target="_blank" rel="noopener" class="pill ltr" style="text-decoration:none">${esc(s)} docs ${icon('external', 'sm')}</a>`).join('');
  return `<div class="explain"><div class="verdict ${ok ? 'ok' : 'no'}">${icon(ok ? 'check' : 'x')}${ok ? 'נכון' : 'לא נכון'}</div>
    <div>${esc(q.e)}</div>${notes ? `<ul>${notes}</ul>` : ''}
    ${docs ? `<div style="margin-top:12px">${docs}</div>` : ''}</div>
    ${ok ? `<div class="conf"><button data-conf="s" class="${!it.guessed ? 'on' : ''}">הייתי בטוח</button><button data-conf="g" class="${it.guessed ? 'on' : ''}">ניחשתי</button></div>` : ''}`;
}

function practiceSummary() {
  const n = Q.items.length, c = Q.correct;
  const wrong = Q.items.filter(it => !(it.sel.length === it.q.a.length && it.sel.every(x => it.q.a.includes(x))));
  const svc = {}; wrong.forEach(it => (it.q.s || []).forEach(s => svc[s] = (svc[s] || 0) + 1));
  const title = Q.title; Q = null;
  $('#view').innerHTML = `<h1>${esc(title)} – סיכום</h1>
    <div class="card row" style="gap:20px">${ring(c / n, `${c}/${n}`, 120)}<div class="muted">${c / n >= 0.8 ? 'מעל היעד' : c / n >= 0.65 ? 'קרוב ליעד. שאלות שנענו לא נכון יחזרו מחר' : 'השאלות האלה יחזרו בקרוב, וכך החזרה המרווחת עובדת'}</div></div>
    ${Object.keys(svc).length ? `<div class="card"><h3>שירותים שבהם הייתה טעות</h3>${Object.entries(svc).map(([s, k]) => `<span class="pill" style="direction:ltr">${esc(s)} ×${k}</span>`).join('')}</div>` : ''}
    <button class="btn" id="again">סשן נוסף</button><div style="height:8px"></div><button class="btn secondary" id="home">חזרה</button>`;
  $('#again').onclick = () => startPractice(pickQuestions(10), 'ספרינט');
  $('#home').onclick = exitQuiz;
}

function finishExam(timeout) {
  clearInterval(Q.timer);
  const items = Q.items, sec = (Date.now() - Q.start) / 1000;
  const byDom = {}; let c = 0;
  items.forEach(it => {
    const q = it.q, ok = it.sel.length === q.a.length && it.sel.every(x => q.a.includes(x));
    it.ok = ok; if (ok) c++;
    const b = byDom[q.d] || (byDom[q.d] = { n: 0, c: 0 }); b.n++; if (ok) b.c++;
    recordAnswer(q, ok, it.flag, Math.round(sec * 1000 / items.length));
  });
  const p = Math.round(c / items.length * 100);
  const cs = CS(); cs.exams.push({ date: today(), n: items.length, c, pct: p, sec: Math.round(sec), byDom }); save();
  finishExamView(items, cs.exams[cs.exams.length - 1], timeout);
}
function finishExamView(items, e, timeout) {
  Q = { mode: 'review', items, i: 0, exam: e };
  const { byDom, c, pct: p, sec } = e;
  const svc = {}; items.filter(it => !it.ok).forEach(it => (it.q.s || []).forEach(s => svc[s] = (svc[s] || 0) + 1));
  $('#view').innerHTML = `<h1>${timeout ? 'הזמן נגמר' : 'תוצאות המבחן'}</h1>
    <div class="card row" style="gap:20px">${ring(c / items.length, `${c}/${items.length}`, 120)}
      <div><div style="font-size:22px;line-height:1.25;font-weight:500;color:${p >= 80 ? 'var(--good)' : p >= 72 ? 'var(--text)' : 'var(--bad)'}">${p >= 80 ? 'מוכן' : p >= 72 ? 'על הגבול' : 'עוד לא'}</div>
      <div class="muted small" style="margin-top:4px">זמן: <span class="mono">${fmtTime(sec)}</span><br>יעד בטוח: 80% ומעלה</div></div></div>
    <div class="card"><h3>לפי תחום</h3>${C.domains.filter(d => byDom[d.id]).map(d => { const b = byDom[d.id], v = b.c / b.n; return `<div class="dom"><div class="row between small"><span>${esc(d.nameHe)}</span><span class="mono">${b.c}/${b.n}</span></div>
      <div class="bar t"><i class="${v >= .8 ? 'ok' : v < .65 ? 'hi' : ''}" style="width:${pct(v)}%"></i></div></div>`; }).join('')}</div>
    ${Object.keys(svc).length ? `<div class="card"><h3>שירותים לחיזוק</h3>${Object.entries(svc).sort((a, b) => b[1] - a[1]).map(([s, k]) => `<button class="pill" data-svc="${esc(s)}" style="direction:ltr">${esc(s)} ×${k}</button>`).join('')}</div>` : ''}
    <div class="card"><h3>סקירת שאלות</h3><div class="muted small" style="margin-bottom:12px">ירוק: נכון. אדום: טעות. מסגרת צהובה: סומנה לחזרה</div>
      <div class="navgrid">${items.map((it, j) => `<button data-r="${j}" class="${it.ok ? 'ok' : 'bad'} ${it.flag ? 'flag' : ''}">${j + 1}</button>`).join('')}</div></div>
    <button class="btn" id="home">סיום</button>`;
  document.querySelectorAll('[data-r]').forEach(b => b.onclick = () => reviewQ(+b.dataset.r));
  bindWeak();
  $('#home').onclick = exitQuiz;
  window.scrollTo(0, 0);
}
function reviewQ(j) {
  const saved = Q, items = Q.items;
  items[j].done = true;
  Q = { mode: 'practice', title: 'סקירה', items, i: j, correct: 0 };
  showQ();
  $('#actions').innerHTML = `<button class="btn secondary" id="back">חזרה לתוצאות</button>`;
  document.querySelector('.conf')?.remove();
  $('#back').onclick = () => finishExamView(saved.items, saved.exam);
  $('#qx').onclick = exitQuiz;
}
function exitQuiz() { if (Q?.timer) clearInterval(Q.timer); Q = null; render(); window.scrollTo(0, 0); }

/* ---------- sheets: settings & cert picker ---------- */
function sheet(html) { const s = $('#sheet'); s.innerHTML = `<div class="panel">${html}</div>`; s.classList.remove('hidden'); s.onclick = e => { if (e.target === s) closeSheet(); }; }
function closeSheet() { $('#sheet').classList.add('hidden'); }

function openCertPicker() {
  sheet(`<h2 style="margin-top:0">בחירת תעודה</h2>${CERTS.map(c => `<button class="tile" data-cert="${c.id}" style="margin-bottom:8px">
    <div class="row between"><div class="t">${esc(c.name)}</div>${c.id === C.id ? `<span style="color:var(--accent)">${icon('check')}</span>` : ''}</div>
    <div class="s">${esc(c.desc || '')}</div></button>`).join('')}
    <p class="muted small">להוספת תעודה: יוצרים תיקייה ב-certs/ ומוסיפים אותה ל-certs/index.json (פירוט ב-README).</p>`);
  document.querySelectorAll('[data-cert]').forEach(b => b.onclick = async () => { closeSheet(); await openCert(b.dataset.cert); go('home'); });
}

function openSettings() {
  const cs = CS();
  sheet(`<h2 style="margin-top:0">הגדרות · ${esc(C.short || C.name)}</h2>
    <label>תאריך המבחן</label><input type="date" id="sDate" value="${esc(cs.examDate)}">
    <label>תאריך התחלת התוכנית</label><input type="date" id="sStart" value="${esc(cs.startDate)}">
    <button class="btn" id="sSave" style="margin-top:16px">שמירה</button>
    <h2>גיבוי</h2>
    <p class="muted small">כל ההתקדמות נשמרת רק במכשיר הזה. כדאי לייצא גיבוי מדי פעם, או לפני שמחליפים טלפון.</p>
    <div class="grid2"><button class="btn secondary" id="sExport">ייצוא גיבוי</button><button class="btn secondary" id="sImport">ייבוא גיבוי</button></div>
    <h2>שאלות משלך</h2>
    <p class="muted small">טען קובץ JSON עם שאלות בפורמט של האפליקציה (פירוט ב-README). השאלות יתווספו לבנק של התעודה הזו.</p>
    <button class="btn secondary" id="sQs">ייבוא שאלות</button>
    ${cs.custom.length ? `<p class="small">${cs.custom.length} שאלות מיובאות · <button id="sClearQs" class="linkbtn danger">מחיקה</button></p>` : ''}
    <h2>איפוס</h2><button class="btn secondary" id="sReset" style="color:var(--bad)">איפוס ההתקדמות בתעודה הזו</button>
    <input type="file" id="fileIn" accept="application/json,.json" class="hidden">`);
  $('#sSave').onclick = () => { cs.examDate = $('#sDate').value || cs.examDate; cs.startDate = $('#sStart').value || cs.startDate; save(); closeSheet(); render(); toast('נשמר'); };
  $('#sExport').onclick = () => {
    const blob = new Blob([JSON.stringify(S)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `certprep-backup-${today()}.json`; a.click();
  };
  const pick = handler => { const f = $('#fileIn'); f.onchange = async () => { try { handler(JSON.parse(await f.files[0].text())); } catch (e) { toast('קובץ לא תקין'); } }; f.click(); };
  $('#sImport').onclick = () => pick(data => {
    if (data?.v !== 1 || !data.certs) return toast('זה לא קובץ גיבוי של CertPrep');
    if (!confirm('הייבוא יחליף את ההתקדמות הנוכחית. להמשיך?')) return;
    S = data; save(); closeSheet(); openCert(S.current || C.id); toast('הגיבוי שוחזר');
  });
  $('#sQs').onclick = () => pick(data => {
    const list = Array.isArray(data) ? data : data.questions;
    const valid = (list || []).filter(q => q.id && q.q && Array.isArray(q.o) && Array.isArray(q.a) && C.dom[q.d]);
    if (!valid.length) return toast('לא נמצאו שאלות תקינות');
    const have = new Set(C.questions.map(q => q.id));
    const add = valid.filter(q => !have.has(q.id));
    cs.custom = cs.custom.concat(add); save(); closeSheet(); openCert(C.id); toast(`נוספו ${add.length} שאלות`);
  });
  if ($('#sClearQs')) $('#sClearQs').onclick = () => { if (confirm('למחוק את השאלות המיובאות?')) { cs.custom = []; save(); closeSheet(); openCert(C.id); } };
  $('#sReset').onclick = () => { if (confirm('לאפס את כל ההתקדמות בתעודה הזו? אי אפשר לבטל.')) { delete S.certs[C.id]; save(); closeSheet(); openCert(C.id); } };
}

boot();
