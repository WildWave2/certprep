/* CertPrep — multi-certification study PWA. No backend: all progress lives in localStorage. */
'use strict';

const LS_KEY = 'certprep:v1';
const DAY = 86400000;
const SRS_DAYS = [0, 1, 3, 7, 14, 30];        // Leitner box -> days until next review
const DAILY_GOAL = 20;

/* ---------- i18n ---------- */
// Add a language: add a block here, an option in LANGS, and an "i18n" file per certification (see README).
const LANGS = { he: { label: 'עברית', short: 'עב', dir: 'rtl', locale: 'he-IL' }, en: { label: 'English', short: 'EN', dir: 'ltr', locale: 'en-GB' } };
const DICT = {
  he: {
    'tab.home': 'בית', 'tab.practice': 'תרגול', 'tab.learn': 'למידה', 'tab.progress': 'התקדמות',
    'aria.cert': 'בחירת תעודה', 'aria.settings': 'הגדרות', 'aria.exit': 'יציאה', 'aria.delete': 'מחיקה',
    'language': 'שפה',
    'home.ready': 'מוכנות', 'home.days': 'ימים למבחן', 'home.streak': 'ימי לימוד ברצף',
    'home.hintOk': 'מעל היעד של 80%. הצעד הבא הוא מבחנים מלאים',
    'home.hintTarget': 'הקו בטבעת מסמן יעד של 80% לפני המבחן',
    'home.hintNone': 'מדד המוכנות יופיע אחרי כמה תשובות',
    'home.mission': 'משימת היום',
    'home.missionDue': '{n} שאלות לחזרה, ועוד שאלות לפי החולשות שלך',
    'home.missionNoDue': 'שאלות לפי החולשות שלך',
    'home.sprintSub': '10 שאלות מהירות',
    'home.examSub': '{q} שאלות · {m} דק׳',
    'home.thisWeek': 'השבוע בתוכנית', 'home.weak': 'נקודות חולשה', 'home.answers': '{n} תשובות', 'go': 'לתרגול',
    'week': 'שבוע {n}',
    'sprint': 'ספרינט', 'exam': 'מבחן מלא',
    'practice.title': 'תרגול', 'practice.sprintSub': '10 שאלות', 'practice.long': 'סשן ארוך', 'practice.longSub': '25 שאלות',
    'practice.review': 'חזרה', 'practice.dueSub': '{n} מחכות', 'practice.mistakes': 'רק טעויות', 'practice.mistakesSub': '{n} שאלות',
    'practice.examSub': '{q} שאלות · {m} דקות · בלי משוב עד הסוף, כמו במבחן',
    'practice.byDomain': 'לפי תחום', 'practice.pctExam': '{p}% מהמבחן', 'practice.byService': 'לפי שירות',
    'practice.heatNote': 'הנקודה מראה רמת שליטה: ירוק, צהוב או אדום. בלי נקודה צבעונית, עוד לא תורגל. {n} שאלות בבנק',
    'title.mission': 'משימת היום', 'title.mistakes': 'טעויות', 'title.review': 'סקירה',
    'learn.title': 'למידה', 'seg.plan': 'תוכנית', 'seg.flash': 'כרטיסיות', 'seg.compare': 'השוואות',
    'plan.intro': 'התוכנית מתחילה ב-{d} (אפשר לשנות בהגדרות). השבועות האחרונים מוקדשים למבחנים מלאים.',
    'plan.mark': 'סימון שבוע {n}', 'plan.practice': 'תרגול נושאי השבוע',
    'flash.none': 'אין כרטיסיות לתעודה הזו.',
    'flash.intro': 'מילות מפתח שחוזרות בשאלות, והשירות שהן מכוונות אליו. לחיצה על הכרטיס הופכת אותו. {k}/{n} נלמדו.',
    'flash.no': 'לא ידעתי', 'flash.yes': 'ידעתי', 'flash.show': 'הצגת תשובה',
    'cmp.none': 'אין טבלאות לתעודה הזו.',
    'progress.title': 'התקדמות', 'progress.answers': 'תשובות', 'progress.accuracy': 'דיוק כללי', 'progress.avg': 'זמן ממוצע לשאלה', 'progress.seen': 'שאלות שנראו',
    'progress.byDomain': 'לפי תחום', 'progress.coverage': 'כיסוי {p}%',
    'progress.barNote': 'הקו בכל פס מסמן יעד של 80%. הפס הכתום הוא התחום החלש ביותר',
    'progress.svcMap': 'מפת שירותים', 'progress.svcNote': 'לחיצה על שירות פותחת תרגול ממוקד.',
    'progress.slow': 'נושאים שלוקחים זמן', 'progress.slowNote': 'במבחן יש בערך 2 דקות לשאלה',
    'progress.exams': 'מבחנים מלאים', 'progress.examLine': '{d} · {n} שאלות · ', 'progress.noExams': 'עוד לא בוצע מבחן מלא',
    'progress.official': 'ציונים ממבחני תרגול רשמיים',
    'progress.officialNote': 'אפשר לרשום כאן ציונים מ-AWS Skill Builder או ממקור רשמי אחר. הם נכנסים לחישוב המוכנות.',
    'progress.source': 'מקור', 'progress.add': 'הוספת ציון', 'progress.enterPct': 'הכנס אחוז בין 0 ל-100', 'progress.officialDefault': 'מבחן רשמי',
    'quiz.none': 'אין שאלות מתאימות כרגע',
    'confirm.title': 'מבחן מלא',
    'confirm.body': '{n} שאלות · {m} דקות. כמו במבחן האמיתי: אין משוב עד הסוף, אפשר לסמן שאלות לחזרה ולדלג.',
    'confirm.short': 'יש כרגע {n} שאלות בבנק, אז המבחן מקוצר וגם הזמן הותאם.',
    'confirm.flagNote': 'שאלות שתסמן בדגל ייחשבו "ניחוש" גם אם תענה נכון.',
    'confirm.start': 'התחל', 'confirm.cancel': 'ביטול',
    'quiz.nav': 'ניווט', 'quiz.flag': 'סימון לחזרה', 'quiz.flagged': 'מסומנת',
    'quiz.prev': 'הקודמת', 'quiz.next': 'הבאה', 'quiz.finish': 'סיום והגשה', 'quiz.check': 'בדוק ({a}/{b})', 'quiz.summary': 'סיכום',
    'quiz.leaveExam': 'לצאת מהמבחן? ההתקדמות במבחן תאבד.', 'quiz.endSession': 'לסיים את הסשן?',
    'quiz.unanswered': 'יש {n} שאלות בלי תשובה מלאה. להגיש?', 'quiz.submit': 'להגיש את המבחן?',
    'quiz.correct': 'נכון', 'quiz.wrong': 'לא נכון', 'quiz.sure': 'הייתי בטוח', 'quiz.guessed': 'ניחשתי',
    'sum.title': '{t} – סיכום', 'sum.high': 'מעל היעד',
    'sum.mid': 'קרוב ליעד. שאלות שנענו לא נכון יחזרו מחר',
    'sum.low': 'השאלות האלה יחזרו בקרוב, וכך החזרה המרווחת עובדת',
    'sum.svc': 'שירותים שבהם הייתה טעות', 'sum.again': 'סשן נוסף', 'sum.back': 'חזרה',
    'res.timeUp': 'הזמן נגמר', 'res.title': 'תוצאות המבחן', 'res.ready': 'מוכן', 'res.border': 'על הגבול', 'res.notYet': 'עוד לא',
    'res.time': 'זמן:', 'res.safe': 'יעד בטוח: 80% ומעלה', 'res.strengthen': 'שירותים לחיזוק', 'res.review': 'סקירת שאלות',
    'res.legend': 'ירוק: נכון. אדום: טעות. מסגרת צהובה: סומנה לחזרה', 'res.done': 'סיום', 'res.back': 'חזרה לתוצאות',
    'cert.pick': 'בחירת תעודה', 'cert.add': 'להוספת תעודה: יוצרים תיקייה ב-certs/ ומוסיפים אותה ל-certs/index.json (פירוט ב-README).',
    'set.title': 'הגדרות', 'set.examDate': 'תאריך המבחן', 'set.startDate': 'תאריך התחלת התוכנית', 'set.save': 'שמירה',
    'set.backup': 'גיבוי', 'set.backupNote': 'כל ההתקדמות נשמרת רק במכשיר הזה. כדאי לייצא גיבוי מדי פעם, או לפני שמחליפים טלפון.',
    'set.export': 'ייצוא גיבוי', 'set.import': 'ייבוא גיבוי',
    'set.yourQs': 'שאלות משלך', 'set.yourQsNote': 'טען קובץ JSON עם שאלות בפורמט של האפליקציה (פירוט ב-README). השאלות יתווספו לבנק של התעודה הזו.',
    'set.importQs': 'ייבוא שאלות', 'set.imported': '{n} שאלות מיובאות · ', 'set.delete': 'מחיקה',
    'set.reset': 'איפוס', 'set.resetBtn': 'איפוס ההתקדמות בתעודה הזו',
    'toast.saved': 'נשמר', 'toast.badFile': 'קובץ לא תקין', 'toast.notBackup': 'זה לא קובץ גיבוי של CertPrep',
    'toast.restored': 'הגיבוי שוחזר', 'toast.noValid': 'לא נמצאו שאלות תקינות', 'toast.added': 'נוספו {n} שאלות',
    'toast.saveFail': 'שמירה נכשלה – האחסון מלא?', 'toast.loadErr': 'שגיאה בטעינת התעודות: {m}',
    'ask.import': 'הייבוא יחליף את ההתקדמות הנוכחית. להמשיך?', 'ask.delQs': 'למחוק את השאלות המיובאות?',
    'ask.reset': 'לאפס את כל ההתקדמות בתעודה הזו? אי אפשר לבטל.'
  },
  en: {
    'tab.home': 'Home', 'tab.practice': 'Practice', 'tab.learn': 'Learn', 'tab.progress': 'Progress',
    'aria.cert': 'Choose certification', 'aria.settings': 'Settings', 'aria.exit': 'Exit', 'aria.delete': 'Delete',
    'language': 'Language',
    'home.ready': 'Readiness', 'home.days': 'Days to exam', 'home.streak': 'Study streak (days)',
    'home.hintOk': 'Above the 80% target. Next step: full exams',
    'home.hintTarget': 'The tick on the dial marks the 80% target before the exam',
    'home.hintNone': 'Your readiness score appears after a few answers',
    'home.mission': "Today's mission",
    'home.missionDue': '{n} questions to review, plus questions based on your weak areas',
    'home.missionNoDue': 'Questions based on your weak areas',
    'home.sprintSub': '10 quick questions',
    'home.examSub': '{q} questions · {m} min',
    'home.thisWeek': "This week's plan", 'home.weak': 'Weak spots', 'home.answers': '{n} answers', 'go': 'Practice',
    'week': 'Week {n}',
    'sprint': 'Sprint', 'exam': 'Full exam',
    'practice.title': 'Practice', 'practice.sprintSub': '10 questions', 'practice.long': 'Long session', 'practice.longSub': '25 questions',
    'practice.review': 'Review', 'practice.dueSub': '{n} due', 'practice.mistakes': 'Mistakes only', 'practice.mistakesSub': '{n} questions',
    'practice.examSub': '{q} questions · {m} minutes · no feedback until the end, like the real exam',
    'practice.byDomain': 'By domain', 'practice.pctExam': '{p}% of the exam', 'practice.byService': 'By service',
    'practice.heatNote': 'The dot shows mastery: green, amber or red. No colored dot means not practiced yet. {n} questions in the bank',
    'title.mission': "Today's mission", 'title.mistakes': 'Mistakes', 'title.review': 'Question review',
    'learn.title': 'Learn', 'seg.plan': 'Plan', 'seg.flash': 'Flashcards', 'seg.compare': 'Comparisons',
    'plan.intro': 'The plan starts on {d} (you can change this in settings). The last weeks are devoted to full exams.',
    'plan.mark': 'Mark week {n} as done', 'plan.practice': "Practice this week's topics",
    'flash.none': 'There are no flashcards for this certification.',
    'flash.intro': 'Keywords that repeat in questions, and the service they point to. Tap the card to flip it. {k}/{n} learned.',
    'flash.no': "Didn't know", 'flash.yes': 'Knew it', 'flash.show': 'Show answer',
    'cmp.none': 'There are no tables for this certification.',
    'progress.title': 'Progress', 'progress.answers': 'Answers', 'progress.accuracy': 'Overall accuracy', 'progress.avg': 'Average time per question', 'progress.seen': 'Questions seen',
    'progress.byDomain': 'By domain', 'progress.coverage': 'coverage {p}%',
    'progress.barNote': 'The tick on each bar marks the 80% target. The orange bar is the weakest domain',
    'progress.svcMap': 'Service map', 'progress.svcNote': 'Tap a service to start focused practice.',
    'progress.slow': 'Topics that take time', 'progress.slowNote': 'The exam allows about 2 minutes per question',
    'progress.exams': 'Full exams', 'progress.examLine': '{d} · {n} questions · ', 'progress.noExams': 'No full exam taken yet',
    'progress.official': 'Official practice exam scores',
    'progress.officialNote': 'Log scores from AWS Skill Builder or another official source. They count toward the readiness score.',
    'progress.source': 'Source', 'progress.add': 'Add score', 'progress.enterPct': 'Enter a percentage from 0 to 100', 'progress.officialDefault': 'Official exam',
    'quiz.none': 'No matching questions right now',
    'confirm.title': 'Full exam',
    'confirm.body': '{n} questions · {m} minutes. Like the real exam: no feedback until the end, and you can flag questions for review and skip.',
    'confirm.short': 'The bank currently has {n} questions, so the exam is shortened and the time adjusted.',
    'confirm.flagNote': 'Flagged questions count as "guessed" even if answered correctly.',
    'confirm.start': 'Start', 'confirm.cancel': 'Cancel',
    'quiz.nav': 'Navigation', 'quiz.flag': 'Flag for review', 'quiz.flagged': 'Flagged',
    'quiz.prev': 'Previous', 'quiz.next': 'Next', 'quiz.finish': 'Finish and submit', 'quiz.check': 'Check ({a}/{b})', 'quiz.summary': 'Summary',
    'quiz.leaveExam': 'Leave the exam? Your progress in it will be lost.', 'quiz.endSession': 'End the session?',
    'quiz.unanswered': '{n} questions are not fully answered. Submit?', 'quiz.submit': 'Submit the exam?',
    'quiz.correct': 'Correct', 'quiz.wrong': 'Incorrect', 'quiz.sure': 'I was sure', 'quiz.guessed': 'I guessed',
    'sum.title': '{t} – summary', 'sum.high': 'Above the target',
    'sum.mid': 'Close to the target. Questions answered incorrectly will return tomorrow',
    'sum.low': 'These questions will return soon, which is how spaced repetition works',
    'sum.svc': 'Services with mistakes', 'sum.again': 'Another session', 'sum.back': 'Back',
    'res.timeUp': "Time's up", 'res.title': 'Exam results', 'res.ready': 'Ready', 'res.border': 'Borderline', 'res.notYet': 'Not yet',
    'res.time': 'Time:', 'res.safe': 'Safe target: 80% or higher', 'res.strengthen': 'Services to strengthen', 'res.review': 'Question review',
    'res.legend': 'Green: correct. Red: wrong. Amber outline: flagged for review', 'res.done': 'Done', 'res.back': 'Back to results',
    'cert.pick': 'Choose certification', 'cert.add': 'To add a certification, create a folder in certs/ and add it to certs/index.json (details in the README).',
    'set.title': 'Settings', 'set.examDate': 'Exam date', 'set.startDate': 'Plan start date', 'set.save': 'Save',
    'set.backup': 'Backup', 'set.backupNote': 'All progress is stored only on this device. Export a backup from time to time, or before changing phones.',
    'set.export': 'Export backup', 'set.import': 'Import backup',
    'set.yourQs': 'Your own questions', 'set.yourQsNote': 'Load a JSON file with questions in the app format (see the README). They are added to this certification\'s bank.',
    'set.importQs': 'Import questions', 'set.imported': '{n} imported questions · ', 'set.delete': 'Delete',
    'set.reset': 'Reset', 'set.resetBtn': 'Reset progress for this certification',
    'toast.saved': 'Saved', 'toast.badFile': 'Invalid file', 'toast.notBackup': 'This is not a CertPrep backup file',
    'toast.restored': 'Backup restored', 'toast.noValid': 'No valid questions found', 'toast.added': '{n} questions added',
    'toast.saveFail': 'Save failed. Is storage full?', 'toast.loadErr': 'Error loading certifications: {m}',
    'ask.import': 'Importing will replace your current progress. Continue?', 'ask.delQs': 'Delete the imported questions?',
    'ask.reset': 'Reset all progress for this certification? This cannot be undone.'
  }
};
const lang = () => (S && LANGS[S.lang]) ? S.lang : 'he';
const t = (k, p) => {
  let s = DICT[lang()][k] ?? DICT.he[k] ?? k;
  if (p) for (const x in p) s = s.split('{' + x + '}').join(p[x]);
  return s;
};

/* ---------- state ---------- */
let S = loadState();
let CERTS = [];           // [{id,name,path}]
let C = null;             // current cert: meta + questions + flashcards + compare + i18n
let tab = 'home';
let learnSeg = 'plan';

function loadState() {
  try { const s = JSON.parse(localStorage.getItem(LS_KEY)); if (s && s.v === 1) return s; } catch (e) {}
  return { v: 1, current: null, certs: {}, lang: (navigator.language || 'he').toLowerCase().startsWith('he') ? 'he' : 'en' };
}
function save() { try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch (e) { toast(t('toast.saveFail')); } }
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
const fmtDate = s => new Date(s + 'T00:00:00').toLocaleDateString(LANGS[lang()].locale, { day: 'numeric', month: 'numeric', year: 'numeric' });
function toast(msg) { const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg; document.body.appendChild(el); setTimeout(() => el.remove(), 2200); }
async function getJSON(p) { const r = await fetch(p, { cache: 'no-cache' }); if (!r.ok) throw new Error(p + ' ' + r.status); return r.json(); }

/* ---------- localized content ---------- */
// Content files stay in their source language; extra languages come from the cert's i18n files.
const EN = () => C?.i18n?.[lang()] || null;
const domName = d => lang() === 'he' ? d.nameHe : d.name;
const qExplain = q => EN()?.questions?.[q.id]?.e ?? q.e;
const qNotes = q => EN()?.questions?.[q.id]?.n ?? q.n;
const planWeek = i => { const w = C.plan[i], o = EN()?.plan?.[i]; return o ? { ...w, ...o } : w; };
const flashNote = (c, i) => EN()?.flash?.[i] ?? c.note;
const cmpNote = tb => EN()?.compare?.[tb.title] ?? tb.note;
const certStats = c => (lang() !== 'he' && c['stats' + lang().charAt(0).toUpperCase() + lang().slice(1)]) || c.stats;
const certDesc = c => (lang() !== 'he' && c['desc' + lang().charAt(0).toUpperCase() + lang().slice(1)]) || c.desc;

function applyLang() {
  const l = lang(), root = document.documentElement;
  root.lang = l; root.dir = LANGS[l].dir;
  document.querySelectorAll('[data-i]').forEach(e => { e.textContent = t(e.dataset.i); });
  document.querySelectorAll('[data-ia]').forEach(e => e.setAttribute('aria-label', t(e.dataset.ia)));
  const other = l === 'he' ? 'en' : 'he';
  const b = $('#langBtn'); b.textContent = LANGS[other].short; b.setAttribute('aria-label', LANGS[other].label); b.lang = other;
}
function setLang(l) {
  if (!LANGS[l] || l === S.lang) return;
  S.lang = l; save(); applyLang(); closeSheet(); render();
}

/* ---------- loading ---------- */
async function boot() {
  applyLang();
  try { CERTS = await getJSON('certs/index.json'); }
  catch (e) { $('#view').innerHTML = `<div class="card">${esc(t('toast.loadErr', { m: e.message }))}</div>`; return; }
  const id = (S.current && CERTS.find(c => c.id === S.current)) ? S.current : CERTS[0].id;
  await openCert(id);
  $('#tabbar').addEventListener('click', e => { const b = e.target.closest('button[data-tab]'); if (b) go(b.dataset.tab); });
  $('#settingsBtn').onclick = openSettings;
  $('#certSwitch').onclick = openCertPicker;
  $('#langBtn').onclick = () => setLang(lang() === 'he' ? 'en' : 'he');
  if ('serviceWorker' in navigator && location.protocol === 'https:' && window.self === window.top)
    navigator.serviceWorker.register('sw.js').catch(() => {});
}

async function openCert(id) {
  const entry = CERTS.find(c => c.id === id);
  const base = entry.path.replace(/\/?$/, '/');
  const meta = await getJSON(base + 'meta.json');
  const files = await Promise.all((meta.questionFiles || []).map(f => getJSON(base + f).catch(() => [])));
  const extra = async f => f ? getJSON(base + f).catch(() => []) : [];
  const i18n = {};
  for (const [l, f] of Object.entries(meta.i18n || {})) i18n[l] = await getJSON(base + f).catch(() => null);
  C = { ...meta, id, base, i18n, questions: files.flat(), flashcards: await extra(meta.flashcards), compare: await extra(meta.compare) };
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
  const cs = CS(), tg = {};
  for (const e of cs.log.slice(-1500)) {
    const q = C.qById[e.id]; if (!q) continue;
    for (const s of (q.s || [])) {
      const x = tg[s] || (tg[s] = { a: 0, c: 0, ms: 0 });
      x.a++; x.c += credit(e); x.ms += e.ms;
    }
  }
  for (const k in tg) { tg[k].m = (tg[k].c + 1) / (tg[k].a + 2); tg[k].avg = tg[k].ms / tg[k].a; }
  return tg;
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
function go(tb) {
  tab = tb;
  document.querySelectorAll('#tabbar button').forEach(b => b.classList.toggle('active', b.dataset.tab === tb));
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
  const col = v >= 0.8 ? 'var(--good)' : 'var(--blue)';
  const a = 0.8 * 2 * Math.PI - Math.PI / 2, r1 = r - sw / 2 - 3, r2 = r + sw / 2 + 3;
  const p = x => x.toFixed(1);
  return `<div class="ring" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}" aria-hidden="true">
    <g transform="rotate(-90 ${cx} ${cx})" fill="none" stroke-width="${sw}">
      <circle cx="${cx}" cy="${cx}" r="${r}" stroke="var(--track)"/>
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
      ${ring(answered ? r : 0, t('home.ready'), 140)}
      <div style="flex:1">
        <div class="stat">${daysLeft > 0 ? daysLeft : 0}</div><div class="stat-l">${t('home.days')} · ${fmtDate(cs.examDate)}</div>
        <div class="stat">${icon('flame')} ${cs.streak.last === today() || cs.streak.last === isoDate(Date.now() - DAY) ? cs.streak.count : 0}</div><div class="stat-l">${t('home.streak')}</div>
      </div>
    </div>
    <div class="muted small" style="margin:-4px 4px 16px">${answered ? (r >= 0.8 ? t('home.hintOk') : t('home.hintTarget')) : t('home.hintNone')}</div>

    <button class="tile big" id="mission">
      <div class="row between"><div class="t">${icon('target')}${t('home.mission')}</div><div class="muted small mono">${Math.min(doneToday, DAILY_GOAL)}/${DAILY_GOAL}</div></div>
      <div class="s">${due ? t('home.missionDue', { n: due }) : t('home.missionNoDue')}</div>
      <div class="bar" style="margin-top:12px"><i style="width:${Math.min(100, doneToday / DAILY_GOAL * 100)}%"></i></div>
    </button>
    <div class="grid2" style="margin-top:12px">
      <button class="tile" id="sprint"><div class="t">${icon('zap')}${t('sprint')}</div><div class="s">${t('home.sprintSub')}</div></button>
      <button class="tile" id="exam"><div class="t">${icon('timer')}${t('exam')}</div><div class="s">${t('home.examSub', { q: C.exam.questions, m: C.exam.minutes })}</div></button>
    </div>
    ${week ? `<h2>${t('home.thisWeek')}</h2>
      <button class="tile" id="weekTile"><div class="t">${t('week', { n: week.i + 1 })}: ${esc(week.w.title)}</div>
      <div class="s">${esc(week.w.focus)}</div></button>` : ''}
    ${weakSpotsHTML(3)}
  `;
  $('#mission').onclick = () => startPractice(pickQuestions(Math.max(5, DAILY_GOAL - doneToday)), t('title.mission'));
  $('#sprint').onclick = () => startPractice(pickQuestions(10), t('sprint'));
  $('#exam').onclick = confirmExam;
  if (week) $('#weekTile').onclick = () => practiceWeek(week.w);
  bindWeak();
}

function weakSpotsHTML(n) {
  const ts = tagStats();
  const weak = Object.entries(ts).filter(([, v]) => v.a >= 3).sort((a, b) => a[1].m - b[1].m).slice(0, n);
  if (!weak.length) return '';
  return `<h2>${t('home.weak')}</h2>${weak.map(([k, v]) => `
    <button class="tile weak" data-svc="${esc(k)}" style="margin-bottom:8px"><div class="row between">
      <div class="t mono" style="direction:ltr">${esc(k)}</div><div class="small mono" style="color:${v.m < 0.6 ? 'var(--bad)' : 'var(--text2)'}">${pct(v.m)}%</div></div>
      <div class="s">${t('home.answers', { n: v.a })} · <span class="go">${t('go')} ${icon('forward', 'sm fwd')}</span></div></button>`).join('')}`;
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
    <h1>${t('practice.title')}</h1>
    <div class="grid2">
      <button class="tile" id="pSprint"><div class="t">${icon('zap')}${t('sprint')}</div><div class="s">${t('practice.sprintSub')}</div></button>
      <button class="tile" id="pLong"><div class="t">${icon('layers')}${t('practice.long')}</div><div class="s">${t('practice.longSub')}</div></button>
      <button class="tile" id="pDue" ${due ? '' : 'disabled'}><div class="t">${icon('repeat')}${t('practice.review')}</div><div class="s">${t('practice.dueSub', { n: due })}</div></button>
      <button class="tile" id="pMist" ${mist ? '' : 'disabled'}><div class="t">${icon('xcircle')}${t('practice.mistakes')}</div><div class="s">${t('practice.mistakesSub', { n: mist })}</div></button>
    </div>
    <button class="tile big" id="pExam" style="margin-top:12px"><div class="t">${icon('timer')}${t('exam')}</div>
      <div class="s">${t('practice.examSub', { q: C.exam.questions, m: C.exam.minutes })}</div></button>
    <h2>${t('practice.byDomain')}</h2>
    ${C.domains.map(d => `<button class="tile" data-dom="${d.id}" style="margin-bottom:8px"><div class="row between">
      <div class="t">${esc(domName(d))}</div><div class="muted small">${t('practice.pctExam', { p: pct(d.weight) })}</div></div>
      ${lang() === 'he' ? `<div class="s" style="direction:ltr;text-align:start">${esc(d.name)}</div>` : ''}</button>`).join('')}
    <h2>${t('practice.byService')}</h2>
    <div class="heat">${services.map(s => heatBtn(s, ts[s])).join('')}</div>
    <p class="muted small" style="margin-top:12px">${t('practice.heatNote', { n: C.questions.length })}</p>
  `;
  $('#pSprint').onclick = () => startPractice(pickQuestions(10), t('sprint'));
  $('#pLong').onclick = () => startPractice(pickQuestions(25), t('practice.long'));
  $('#pDue').onclick = () => { const now = Date.now(); startPractice(pickQuestions(30, q => CS().q[q.id]?.seen && CS().q[q.id].due <= now), t('practice.review')); };
  $('#pMist').onclick = () => startPractice(shuffle(mistakePool()).slice(0, 20), t('title.mistakes'));
  $('#pExam').onclick = confirmExam;
  document.querySelectorAll('[data-dom]').forEach(b => b.onclick = () => startPractice(pickQuestions(15, q => q.d === b.dataset.dom), domName(C.dom[b.dataset.dom])));
  bindWeak();
}
function heatLevel(m) { return m == null ? '' : m >= 0.8 ? 'l-g' : m >= 0.65 ? 'l-w' : 'l-b'; }
function heatBtn(s, tg) { return `<button class="${heatLevel(tg?.a >= 2 ? tg.m : null)}" data-svc="${esc(s)}" style="direction:ltr">${esc(s)}${tg?.a >= 2 ? ` · ${pct(tg.m)}%` : ''}</button>`; }

/* ---------- learn: plan / flashcards / compare ---------- */
function currentWeek() {
  if (!C.plan?.length) return null;
  const cs = CS(), i = Math.floor((new Date(today()) - new Date(cs.startDate)) / (7 * DAY));
  const idx = Math.max(0, Math.min(C.plan.length - 1, i));
  return { i: idx, w: planWeek(idx) };
}
function practiceWeek(w) {
  const set = new Set(w.services || []);
  const qsList = pickQuestions(15, q => (q.s || []).some(s => set.has(s)) || (w.domains || []).includes(q.d));
  startPractice(qsList.length ? qsList : pickQuestions(15), w.title);
}

function renderLearn() {
  const segs = [['plan', t('seg.plan')], ['flash', t('seg.flash')], ['compare', t('seg.compare')]];
  $('#view').innerHTML = `<h1>${t('learn.title')}</h1>
    <div class="seg">${segs.map(([k, l]) => `<button class="${learnSeg === k ? 'on' : ''}" data-seg="${k}">${l}</button>`).join('')}</div>
    <div id="learnBody"></div>`;
  document.querySelectorAll('[data-seg]').forEach(b => b.onclick = () => { learnSeg = b.dataset.seg; renderLearn(); });
  ({ plan: renderPlan, flash: renderFlash, compare: renderCompare })[learnSeg]();
}

function renderPlan() {
  const cs = CS(), cur = currentWeek();
  const start = new Date(cs.startDate);
  $('#learnBody').innerHTML = `<p class="muted small">${t('plan.intro', { d: fmtDate(cs.startDate) })}</p>` +
    C.plan.map((_, i) => {
      const w = planWeek(i);
      const d = new Date(start.getTime() + i * 7 * DAY);
      const done = cs.plan[i];
      return `<div class="card week ${cur && cur.i === i ? 'now' : ''}">
        <button class="chk ${done ? 'on' : ''}" data-wk="${i}" aria-label="${esc(t('plan.mark', { n: i + 1 }))}">${done ? icon('check') : ''}</button>
        <div style="flex:1"><div class="row between"><h3>${t('week', { n: i + 1 })}: ${esc(w.title)}</h3><span class="muted small mono">${d.toLocaleDateString(LANGS[lang()].locale, { day: 'numeric', month: 'numeric' })}</span></div>
        <div class="muted small">${esc(w.focus)}</div>
        <div style="margin:8px 0">${(w.services || []).map(s => `<span class="pill" style="direction:ltr">${esc(s)}</span>`).join('')}</div>
        <ul class="small" style="margin:8px 0;padding-inline-start:20px">${(w.tasks || []).map(tk => `<li>${esc(tk)}</li>`).join('')}</ul>
        <button class="btn ghost sm" data-wkp="${i}" style="margin-top:12px">${t('plan.practice')}</button></div></div>`;
    }).join('');
  document.querySelectorAll('[data-wk]').forEach(b => b.onclick = () => { cs.plan[b.dataset.wk] = !cs.plan[b.dataset.wk]; save(); renderPlan(); });
  document.querySelectorAll('[data-wkp]').forEach(b => b.onclick = () => practiceWeek(planWeek(+b.dataset.wkp)));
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
  if (!cards.length) { $('#learnBody').innerHTML = `<div class="card">${t('flash.none')}</div>`; return; }
  if (flashIdx == null) nextFlash();
  const c = cards[flashIdx], known = cards.filter((_, i) => (cs.flash[i] || 0) >= 2).length, note = flashNote(c, flashIdx);
  $('#learnBody').innerHTML = `
    <p class="muted small">${t('flash.intro', { k: known, n: cards.length })}</p>
    <div class="flash ${flashBack ? 'back' : ''}" id="fc">${esc(flashBack ? c.back : c.front)}</div>
    ${flashBack ? `${note ? `<div class="card small">${esc(note)}</div>` : ''}
      <div class="grid2"><button class="btn secondary" id="fNo">${t('flash.no')}</button><button class="btn" id="fYes">${t('flash.yes')}</button></div>`
    : `<button class="btn secondary" id="fFlip">${t('flash.show')}</button>`}`;
  const flip = () => { flashBack = true; renderFlash(); };
  $('#fc').onclick = flip; if ($('#fFlip')) $('#fFlip').onclick = flip;
  if ($('#fYes')) {
    $('#fYes').onclick = () => { cs.flash[flashIdx] = Math.min(3, (cs.flash[flashIdx] || 0) + 1); save(); nextFlash(); renderFlash(); };
    $('#fNo').onclick = () => { cs.flash[flashIdx] = 0; save(); nextFlash(); renderFlash(); };
  }
}

function renderCompare() {
  if (!C.compare.length) { $('#learnBody').innerHTML = `<div class="card">${t('cmp.none')}</div>`; return; }
  $('#learnBody').innerHTML = C.compare.map(tb => { const note = cmpNote(tb); return `<div class="card"><h3>${esc(tb.title)}</h3>
    ${note ? `<div class="muted small" style="margin-bottom:8px">${esc(note)}</div>` : ''}
    <div class="scroll-x"><table class="cmp"><tr>${tb.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr>
    ${tb.rows.map(r => `<tr>${r.map((c, i) => i === 0 ? `<th>${esc(c)}</th>` : `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></div></div>`; }).join('');
}

/* ---------- progress ---------- */
function renderProgress() {
  const cs = CS(), { r, ds } = readiness(), ts = tagStats();
  const total = cs.log.length, okN = cs.log.filter(e => e.ok).length;
  const avgMs = total ? cs.log.slice(-200).reduce((s, e) => s + e.ms, 0) / Math.min(200, total) : 0;
  const slow = Object.entries(ts).filter(([, v]) => v.a >= 3 && v.avg > 120000).sort((a, b) => b[1].avg - a[1].avg).slice(0, 4);
  const services = Object.keys(ts).sort();
  $('#view').innerHTML = `<h1>${t('progress.title')}</h1>
    <div class="card row" style="gap:20px">${ring(total ? r : 0, t('home.ready'), 120)}
      <div style="flex:1" class="grid2">
        <div><div class="stat">${total}</div><div class="stat-l">${t('progress.answers')}</div></div>
        <div><div class="stat">${total ? pct(okN / total) : 0}%</div><div class="stat-l">${t('progress.accuracy')}</div></div>
        <div><div class="stat">${fmtTime(avgMs / 1000)}</div><div class="stat-l">${t('progress.avg')}</div></div>
        <div><div class="stat">${Object.values(cs.q).filter(x => x.seen).length}/${C.questions.length}</div><div class="stat-l">${t('progress.seen')}</div></div>
      </div></div>
    <div class="card"><h3>${t('progress.byDomain')}</h3>
      ${(() => { const act = C.domains.filter(d => ds[d.id].n), low = act.length > 1 ? act.reduce((a, b) => ds[b.id].acc < ds[a.id].acc ? b : a).id : null;
        return C.domains.map(d => { const x = ds[d.id]; return `<div class="dom"><div class="row between"><span>${esc(domName(d))} <span class="muted small">(${pct(d.weight)}%)</span></span>
        <span class="small mono">${x.n ? pct(x.acc) + '%' : '—'} · ${t('progress.coverage', { p: pct(x.coverage) })}</span></div>
        <div class="bar t"><i class="${x.n && x.acc >= .8 ? 'ok' : d.id === low ? 'hi' : ''}" style="width:${x.n ? pct(x.acc) : 0}%"></i></div></div>`; }).join(''); })()}
      <div class="muted small" style="margin-top:16px">${t('progress.barNote')}</div>
    </div>
    ${services.length ? `<div class="card"><h3>${t('progress.svcMap')}</h3><div class="heat">${services.map(s => heatBtn(s, ts[s])).join('')}</div>
      <div class="muted small" style="margin-top:8px">${t('progress.svcNote')}</div></div>` : ''}
    ${slow.length ? `<div class="card"><h3>${t('progress.slow')}</h3><div class="muted small">${t('progress.slowNote')}</div>
      ${slow.map(([k, v]) => `<div class="row between small" style="margin-top:8px"><span class="mono" style="direction:ltr">${esc(k)}</span><span class="mono">${fmtTime(v.avg / 1000)}</span></div>`).join('')}</div>` : ''}
    <div class="card"><h3>${t('progress.exams')}</h3>
      ${cs.exams.length ? cs.exams.slice().reverse().map(e => `<div class="row between small" style="margin-top:8px">
        <span>${t('progress.examLine', { d: fmtDate(e.date), n: e.n })}<span class="mono">${fmtTime(e.sec)}</span></span><span class="mono" style="color:${e.pct >= 80 ? 'var(--good)' : e.pct >= 72 ? 'var(--text)' : 'var(--bad)'}">${e.pct}%</span></div>`).join('')
      : `<div class="muted small">${t('progress.noExams')}</div>`}</div>
    <div class="card"><h3>${t('progress.official')}</h3>
      <div class="muted small">${t('progress.officialNote')}</div>
      ${cs.official.map((o, i) => `<div class="row between small" style="margin-top:8px"><span>${fmtDate(o.date)} · <bdi>${esc(o.source)}</bdi></span>
        <span class="row" style="gap:8px"><span class="mono">${o.pct}%</span> <button data-delo="${i}" class="muted" aria-label="${esc(t('aria.delete'))}" style="display:inline-flex;padding:8px">${icon('x', 'sm')}</button></span></div>`).join('')}
      <div class="row" style="margin-top:16px"><input id="oSrc" placeholder="${esc(t('progress.source'))}" style="flex:2"><input id="oPct" type="number" min="0" max="100" placeholder="%" style="flex:1"></div>
      <button class="btn secondary" id="oAdd" style="margin-top:12px">${t('progress.add')}</button></div>`;
  bindWeak();
  $('#oAdd').onclick = () => {
    const p = +$('#oPct').value; if (!(p >= 0 && p <= 100) || $('#oPct').value === '') return toast(t('progress.enterPct'));
    cs.official.push({ date: today(), source: $('#oSrc').value || t('progress.officialDefault'), pct: Math.round(p) }); save(); renderProgress();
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
  if (!list.length) return toast(t('quiz.none'));
  Q = { mode: 'practice', title, items: list.map(prepQ), i: 0, correct: 0 };
  showQ();
}
function confirmExam() {
  const n = Math.min(C.exam.questions, C.questions.length);
  const min = Math.round(C.exam.minutes * n / C.exam.questions);
  sheet(`<h2 style="margin-top:0">${t('confirm.title')}</h2>
    <p>${t('confirm.body', { n, m: min })}</p>
    ${n < C.exam.questions ? `<p class="muted small">${t('confirm.short', { n: C.questions.length })}</p>` : ''}
    <p class="muted small">${t('confirm.flagNote')}</p>
    <button class="btn" id="goExam">${t('confirm.start')}</button><div style="height:8px"></div><button class="btn secondary" id="cancel">${t('confirm.cancel')}</button>`);
  $('#goExam').onclick = () => { closeSheet(); startExam(n, min); };
  $('#cancel').onclick = closeSheet;
}
function startExam(n, min) {
  Q = { mode: 'exam', title: t('exam'), items: buildExam().slice(0, n).map(prepQ), i: 0, end: Date.now() + min * 60000, start: Date.now() };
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
    <div class="qhead"><button class="x" id="qx" aria-label="${esc(t('aria.exit'))}">${icon('x')}</button>
      <div class="small muted">${esc(Q.title)} · <span class="mono">${Q.i + 1}/${n}</span></div>
      ${exam ? `<div class="timer" id="timer">${fmtTime((Q.end - Date.now()) / 1000)}</div>` : `<div class="small mono ic" style="color:var(--good);gap:4px">${Q.correct} ${icon('check', 'sm')}</div>`}</div>
    <div class="qprog"><i style="width:${(Q.i + (it.done ? 1 : 0)) / n * 100}%"></i></div>
    <div class="qtext">${esc(q.q)}</div>
    ${multi ? `<div class="qmeta">(Choose ${q.a.length}.)</div>` : '<div style="height:8px"></div>'}
    ${it.order.map((orig, k) => `<button class="opt ${optCls(orig)}" data-o="${orig}"><span class="k">${letters[k]}</span><span>${esc(q.o[orig])}</span></button>`).join('')}
    ${!exam && it.done ? explainHTML(it) : ''}
    <div class="sticky-actions" id="actions"></div>
    ${exam ? `<div class="card" style="margin-top:16px"><div class="row between small" style="margin-bottom:12px"><span>${t('quiz.nav')}</span>
      <button id="flagBtn" class="ic" style="color:${it.flag ? 'var(--warn)' : 'var(--text2)'};min-height:36px">${icon('flag', 'sm')}${it.flag ? t('quiz.flagged') : t('quiz.flag')}</button></div>
      <div class="navgrid">${Q.items.map((x, j) => `<button data-j="${j}" class="${x.sel.length ? 'ans' : ''} ${x.flag ? 'flag' : ''} ${j === Q.i ? 'cur' : ''}">${j + 1}</button>`).join('')}</div></div>` : ''}
  `;
  $('#qx').onclick = () => { if (confirm(exam ? t('quiz.leaveExam') : t('quiz.endSession'))) exitQuiz(); };
  document.querySelectorAll('.opt').forEach(b => b.onclick = () => choose(+b.dataset.o));
  const act = $('#actions');
  if (exam) {
    act.innerHTML = `<button class="btn secondary" id="prev" ${Q.i ? '' : 'disabled'}>${t('quiz.prev')}</button>
      ${Q.i < n - 1 ? `<button class="btn" id="next">${t('quiz.next')}</button>` : `<button class="btn" id="finish">${t('quiz.finish')}</button>`}`;
    $('#prev').onclick = () => { Q.i--; showQ(); window.scrollTo(0, 0); };
    if ($('#next')) $('#next').onclick = () => { Q.i++; showQ(); window.scrollTo(0, 0); };
    if ($('#finish')) $('#finish').onclick = () => {
      const un = Q.items.filter(x => x.sel.length !== x.q.a.length).length;
      if (confirm(un ? t('quiz.unanswered', { n: un }) : t('quiz.submit'))) finishExam(false);
    };
    $('#flagBtn').onclick = () => { it.flag = !it.flag; showQ(); };
    document.querySelectorAll('[data-j]').forEach(b => b.onclick = () => { Q.i = +b.dataset.j; showQ(); window.scrollTo(0, 0); });
  } else if (!it.done) {
    act.innerHTML = multi ? `<button class="btn" id="check" ${it.sel.length === q.a.length ? '' : 'disabled'}>${t('quiz.check', { a: it.sel.length, b: q.a.length })}</button>` : '';
    if ($('#check')) $('#check').onclick = () => submit();
  } else {
    act.innerHTML = `<button class="btn" id="next">${Q.i < n - 1 ? t('quiz.next') : t('quiz.summary')}</button>`;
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
  const letters = 'ABCDEF', ns = qNotes(q);
  const notes = it.order.map((orig, k) => ns && ns[orig] ? `<li><b class="ltr">${letters[k]}</b>${q.a.includes(orig) ? icon('check', 'sm" style="color:var(--good)') : icon('x', 'sm" style="color:var(--bad)')}<span>${esc(ns[orig])}</span></li>` : '').join('');
  const docs = (q.s || []).filter(s => C.docs?.[s]).map(s => `<a href="${esc(C.docs[s])}" target="_blank" rel="noopener" class="pill ltr" style="text-decoration:none">${esc(s)} docs ${icon('external', 'sm')}</a>`).join('');
  const src = q.src ? `<a href="${esc(q.src)}" target="_blank" rel="noopener" class="pill ltr" style="text-decoration:none">${lang() === 'he' ? 'מקור' : 'Source'} ${icon('external', 'sm')}</a> ` : '';
  return `<div class="explain"><div class="verdict ${ok ? 'ok' : 'no'}">${icon(ok ? 'check' : 'x')}${ok ? t('quiz.correct') : t('quiz.wrong')}</div>
    <div>${esc(qExplain(q))}</div>${notes ? `<ul>${notes}</ul>` : ''}
    ${src || docs ? `<div style="margin-top:12px">${src}${docs}</div>` : ''}</div>
    ${ok ? `<div class="conf"><button data-conf="s" class="${!it.guessed ? 'on' : ''}">${t('quiz.sure')}</button><button data-conf="g" class="${it.guessed ? 'on' : ''}">${t('quiz.guessed')}</button></div>` : ''}`;
}

function practiceSummary() {
  const n = Q.items.length, c = Q.correct;
  const wrong = Q.items.filter(it => !(it.sel.length === it.q.a.length && it.sel.every(x => it.q.a.includes(x))));
  const svc = {}; wrong.forEach(it => (it.q.s || []).forEach(s => svc[s] = (svc[s] || 0) + 1));
  const title = Q.title; Q = null;
  $('#view').innerHTML = `<h1>${t('sum.title', { t: esc(title) })}</h1>
    <div class="card row" style="gap:20px">${ring(c / n, `${c}/${n}`, 120)}<div class="muted">${c / n >= 0.8 ? t('sum.high') : c / n >= 0.65 ? t('sum.mid') : t('sum.low')}</div></div>
    ${Object.keys(svc).length ? `<div class="card"><h3>${t('sum.svc')}</h3>${Object.entries(svc).map(([s, k]) => `<span class="pill" style="direction:ltr">${esc(s)} ×${k}</span>`).join('')}</div>` : ''}
    <button class="btn" id="again">${t('sum.again')}</button><div style="height:8px"></div><button class="btn secondary" id="home">${t('sum.back')}</button>`;
  $('#again').onclick = () => startPractice(pickQuestions(10), t('sprint'));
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
  $('#view').innerHTML = `<h1>${timeout ? t('res.timeUp') : t('res.title')}</h1>
    <div class="card row" style="gap:20px">${ring(c / items.length, `${c}/${items.length}`, 120)}
      <div><div style="font-size:22px;line-height:1.25;font-weight:700;color:${p >= 80 ? 'var(--good)' : p >= 72 ? 'var(--text)' : 'var(--bad)'}">${p >= 80 ? t('res.ready') : p >= 72 ? t('res.border') : t('res.notYet')}</div>
      <div class="muted small" style="margin-top:4px">${t('res.time')} <span class="mono">${fmtTime(sec)}</span><br>${t('res.safe')}</div></div></div>
    <div class="card"><h3>${t('progress.byDomain')}</h3>${C.domains.filter(d => byDom[d.id]).map(d => { const b = byDom[d.id], v = b.c / b.n; return `<div class="dom"><div class="row between small"><span>${esc(domName(d))}</span><span class="mono">${b.c}/${b.n}</span></div>
      <div class="bar t"><i class="${v >= .8 ? 'ok' : v < .65 ? 'hi' : ''}" style="width:${pct(v)}%"></i></div></div>`; }).join('')}</div>
    ${Object.keys(svc).length ? `<div class="card"><h3>${t('res.strengthen')}</h3>${Object.entries(svc).sort((a, b) => b[1] - a[1]).map(([s, k]) => `<button class="pill" data-svc="${esc(s)}" style="direction:ltr">${esc(s)} ×${k}</button>`).join('')}</div>` : ''}
    <div class="card"><h3>${t('res.review')}</h3><div class="muted small" style="margin-bottom:12px">${t('res.legend')}</div>
      <div class="navgrid">${items.map((it, j) => `<button data-r="${j}" class="${it.ok ? 'ok' : 'bad'} ${it.flag ? 'flag' : ''}">${j + 1}</button>`).join('')}</div></div>
    <button class="btn" id="home">${t('res.done')}</button>`;
  document.querySelectorAll('[data-r]').forEach(b => b.onclick = () => reviewQ(+b.dataset.r));
  bindWeak();
  $('#home').onclick = exitQuiz;
  window.scrollTo(0, 0);
}
function reviewQ(j) {
  const saved = Q, items = Q.items;
  items[j].done = true;
  Q = { mode: 'practice', title: t('title.review'), items, i: j, correct: 0 };
  showQ();
  $('#actions').innerHTML = `<button class="btn secondary" id="back">${t('res.back')}</button>`;
  document.querySelector('.conf')?.remove();
  $('#back').onclick = () => finishExamView(saved.items, saved.exam);
  $('#qx').onclick = exitQuiz;
}
function exitQuiz() { if (Q?.timer) clearInterval(Q.timer); Q = null; render(); window.scrollTo(0, 0); }

/* ---------- sheets: settings & cert picker ---------- */
function sheet(html) { const s = $('#sheet'); s.innerHTML = `<div class="panel">${html}</div>`; s.classList.remove('hidden'); s.onclick = e => { if (e.target === s) closeSheet(); }; }
function closeSheet() { $('#sheet').classList.add('hidden'); }

function openCertPicker() {
  sheet(`<h2 style="margin-top:0">${t('cert.pick')}</h2>${CERTS.map(c => `<button class="tile" data-cert="${c.id}" style="margin-bottom:8px">
    <div class="row between"><div class="t">${esc(c.name)}</div>${c.id === C.id ? `<span style="color:var(--accent)">${icon('check')}</span>` : ''}</div>
    <div class="s">${esc(certStats(c) || '')}</div>
    <div class="s">${esc(certDesc(c) || '')}</div></button>`).join('')}
    <p class="muted small">${t('cert.add')}</p>`);
  document.querySelectorAll('[data-cert]').forEach(b => b.onclick = async () => { closeSheet(); await openCert(b.dataset.cert); go('home'); });
}

function openSettings() {
  const cs = CS();
  sheet(`<h2 style="margin-top:0">${t('set.title')} · ${esc(C.short || C.name)}</h2>
    <label>${t('language')}</label>
    <div class="seg" style="margin-bottom:0">${Object.entries(LANGS).map(([k, v]) => `<button class="${lang() === k ? 'on' : ''}" data-lang="${k}" lang="${k}">${v.label}</button>`).join('')}</div>
    <label>${t('set.examDate')}</label><input type="date" id="sDate" value="${esc(cs.examDate)}">
    <label>${t('set.startDate')}</label><input type="date" id="sStart" value="${esc(cs.startDate)}">
    <button class="btn" id="sSave" style="margin-top:16px">${t('set.save')}</button>
    <h2>${t('set.backup')}</h2>
    <p class="muted small">${t('set.backupNote')}</p>
    <div class="grid2"><button class="btn secondary" id="sExport">${t('set.export')}</button><button class="btn secondary" id="sImport">${t('set.import')}</button></div>
    <h2>${t('set.yourQs')}</h2>
    <p class="muted small">${t('set.yourQsNote')}</p>
    <button class="btn secondary" id="sQs">${t('set.importQs')}</button>
    ${cs.custom.length ? `<p class="small">${t('set.imported', { n: cs.custom.length })}<button id="sClearQs" class="linkbtn danger">${t('set.delete')}</button></p>` : ''}
    <h2>${t('set.reset')}</h2><button class="btn secondary" id="sReset" style="color:var(--bad)">${t('set.resetBtn')}</button>
    <input type="file" id="fileIn" accept="application/json,.json" class="hidden">`);
  document.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { setLang(b.dataset.lang); openSettings(); });
  $('#sSave').onclick = () => { cs.examDate = $('#sDate').value || cs.examDate; cs.startDate = $('#sStart').value || cs.startDate; save(); closeSheet(); render(); toast(t('toast.saved')); };
  $('#sExport').onclick = () => {
    const blob = new Blob([JSON.stringify(S)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `certprep-backup-${today()}.json`; a.click();
  };
  const pick = handler => { const f = $('#fileIn'); f.onchange = async () => { try { handler(JSON.parse(await f.files[0].text())); } catch (e) { toast(t('toast.badFile')); } }; f.click(); };
  $('#sImport').onclick = () => pick(data => {
    if (data?.v !== 1 || !data.certs) return toast(t('toast.notBackup'));
    if (!confirm(t('ask.import'))) return;
    const keep = S.lang; S = data; S.lang = keep; save(); closeSheet(); openCert(S.current || C.id); toast(t('toast.restored'));
  });
  $('#sQs').onclick = () => pick(data => {
    const list = Array.isArray(data) ? data : data.questions;
    const valid = (list || []).filter(q => q.id && q.q && Array.isArray(q.o) && Array.isArray(q.a) && C.dom[q.d]);
    if (!valid.length) return toast(t('toast.noValid'));
    const have = new Set(C.questions.map(q => q.id));
    const add = valid.filter(q => !have.has(q.id));
    cs.custom = cs.custom.concat(add); save(); closeSheet(); openCert(C.id); toast(t('toast.added', { n: add.length }));
  });
  if ($('#sClearQs')) $('#sClearQs').onclick = () => { if (confirm(t('ask.delQs'))) { cs.custom = []; save(); closeSheet(); openCert(C.id); } };
  $('#sReset').onclick = () => { if (confirm(t('ask.reset'))) { delete S.certs[C.id]; save(); closeSheet(); openCert(C.id); } };
}

boot();
