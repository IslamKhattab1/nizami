'use strict';
/* ============================================================
   سلامونتي — سيستم حياتي ٢٠٢٧
   كل البيانات على الجهاز (IndexedDB) — بلا أي اتصال بالشبكة
   ============================================================ */

/* ---------------- helpers ---------------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const ARD = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

function toAr(v) { return String(v).replace(/[0-9]/g, d => ARD[+d]); }

function num(v, dec = 0) {
  if (v === null || v === undefined || v === '' || isNaN(Number(v))) return '—';
  const n = Number(v);
  const s = Math.abs(n).toFixed(dec);
  const p = s.split('.');
  p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
  return (n < 0 ? '−' : '') + toAr(p[0] + (p[1] ? '٫' + p[1] : ''));
}
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function yearNum(y) { return toAr(String(y)); }
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function parseArNum(str) {
  const s = String(str == null ? '' : str)
    .replace(/[\u0660-\u0669]/g, d => String(ARD.indexOf(d)))
    .replace(/[^\d.\-]/g, '');
  const n = Number(s);
  return isFinite(n) ? n : 0;
}

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const WEEK_ORDER = [6, 0, 1, 2, 3, 4, 5]; /* السبت أول الأسبوع */
const DAYS_SHORT = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

const AREAS = [
  { id: 'work', name: 'العمل', color: '#3E9CCF' },
  { id: 'health', name: 'الصحة', color: '#2E9469' },
  { id: 'money', name: 'المال', color: '#C9A227' },
  { id: 'growth', name: 'التطوير', color: '#7A6BC0' },
  { id: 'home', name: 'المنزل', color: '#C4761A' },
  { id: 'people', name: 'العلاقات', color: '#BE4438' },
  { id: 'self', name: 'شخصي', color: '#14304A' }
];
const areaOf = id => AREAS.find(a => a.id === id) || AREAS[AREAS.length - 1];
const PRIS = [{ id: 'high', name: 'عالية' }, { id: 'med', name: 'متوسطة' }, { id: 'low', name: 'منخفضة' }];
const priRank = p => ({ high: 0, med: 1, low: 2 }[p] ?? 1);
function arPlural(n, one, two, few, many) {
  if (n === 1) return one;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return few;
  return many;
}
function daysLabel(n) {
  if (n === 1) return 'يوم واحد';
  if (n === 2) return 'يومان';
  return num(n) + ' ' + (n <= 10 ? 'أيام' : 'يومًا');
}

/* ---------------- السلسلة والملخص الأسبوعي ---------------- */
function doneDatesSet() {
  const set = {};
  S.tasks.forEach(t => {
    if (!t.done || !t.doneAt) return;
    const d = new Date(t.doneAt);
    if (isNaN(d)) return;
    const k = ymd(d);
    set[k] = (set[k] || 0) + 1;
  });
  return set;
}
function streakDays() {
  const set = doneDatesSet();
  let k = todayKey();
  if (!set[k]) k = addDays(k, -1);
  let n = 0;
  while (set[k]) { n++; k = addDays(k, -1); }
  return n;
}
function weekRange(offset) {
  const start = addDays(weekStartKey(), (offset || 0) * 7);
  return { start, end: addDays(start, 6) };
}
function weekSummary(offset) {
  const r = weekRange(offset);
  const inRange = d => !!d && d >= r.start && d <= r.end;
  const doneTasks = S.tasks.filter(t => t.done && t.doneAt && inRange(ymd(new Date(t.doneAt)))).length;
  const sess = S.sessions.filter(s => inRange(s.date));
  const minutes = sess.reduce((a, s) => a + Number(s.minutes || 0), 0);
  let sum = 0;
  for (let i = 0; i < 7; i++) sum += dayScore(addDays(r.start, i)).score;
  return { start: r.start, end: r.end, doneTasks, sessions: sess.length, minutes, avg: Math.round(sum / 7) };
}
function daysSince(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d)) return null;
  return dayDiff(ymd(d), todayKey());
}
function needsBackup() {
  if (S.settings.backupDismissedAt && daysSince(S.settings.backupDismissedAt) < 7) return false;
  const since = daysSince(S.settings.lastExportAt);
  return since === null || since >= 14;
}

/* ---------------- dates ---------------- */
const pad2 = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
function parseYmd(s) { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); }
function todayKey() { return ymd(new Date()); }
function addDays(key, n) { const d = parseYmd(key); d.setDate(d.getDate() + n); return ymd(d); }
function dayDiff(a, b) { return Math.round((parseYmd(b) - parseYmd(a)) / 86400000); }
function fmtDate(key, withYear) {
  const d = parseYmd(key);
  return DAYS[d.getDay()] + ' ' + num(d.getDate()) + ' ' + MONTHS[d.getMonth()] + (withYear ? ' ' + yearNum(d.getFullYear()) : '');
}
function fmtDue(key) {
  if (!key) return 'بدون تاريخ';
  const diff = dayDiff(todayKey(), key);
  const n = Math.abs(diff);
  const unit = n === 1 ? 'يوم' : (n === 2 ? 'يومان' : (n <= 10 ? 'أيام' : 'يومًا'));
  const counted = n <= 2 ? '' : num(n) + ' ';
  if (diff === 0) return 'اليوم';
  if (diff === 1) return 'غدًا';
  if (diff === -1) return 'أمس';
  if (diff < 0) return 'متأخر ' + counted + unit;
  if (diff <= 7) return 'بعد ' + counted + unit;
  return fmtDate(key);
}
function greeting() { return new Date().getHours() < 12 ? 'صباح الخير' : 'مساء الخير'; }
function weekStartKey() {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 1) % 7));
  return ymd(d);
}
function weekDays() { const s = weekStartKey(); return Array.from({ length: 7 }, (_, i) => addDays(s, i)); }

/* ---------------- storage: IndexedDB (مع ترحيل مرة واحدة من localStorage) ---------------- */
const KEY = 'islam-life-v1';       /* مفتاح النسخة القديمة — يُقرأ مرة واحدة ثم يُحذف */
const DB_NAME = 'islam-life';
const DB_VER = 1;
const MAX_SNAPSHOTS = 30;
let S = null;
let db = null;
let ARCHIVE = [];      /* كل ما حُذف، للاستعادة */
let SNAPSHOTS = [];    /* نسخة واحدة أول كل يوم */

function openDB() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) { reject(new Error('indexedDB غير متاح')); return; }
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains('state')) d.createObjectStore('state', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('archive')) d.createObjectStore('archive', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('snapshots')) d.createObjectStore('snapshots', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', { keyPath: 'key' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('تعذّر فتح قاعدة البيانات'));
  });
}
function storeOf(name, mode) { return db.transaction(name, mode || 'readonly').objectStore(name); }
function reqDone(r) { return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
const idbGet = (name, key) => reqDone(storeOf(name).get(key));
const idbAll = name => reqDone(storeOf(name).getAll());
const idbPut = (name, val) => reqDone(storeOf(name, 'readwrite').put(val));
const idbDel = (name, key) => reqDone(storeOf(name, 'readwrite').delete(key));
const idbClear = name => reqDone(storeOf(name, 'readwrite').clear());
function loadArchive() {
  if (!db) { ARCHIVE = []; return Promise.resolve(); }
  return idbAll('archive').then(all => { ARCHIVE = all.sort((a, b) => String(b.deletedAt).localeCompare(String(a.deletedAt))); }).catch(() => { ARCHIVE = []; });
}

function normalize(d) {
  const base = defaultState();
  const out = Object.assign(base, d || {});
  out.settings = Object.assign(defaultState().settings, (d && d.settings) || {});
  ['tasks', 'goals', 'weights', 'sessions'].forEach(k => { if (!Array.isArray(out[k])) out[k] = []; });
  if (!out.days || typeof out.days !== 'object') out.days = {};
  if (!out.savings || typeof out.savings !== 'object') out.savings = {};
  if (!out.plan || typeof out.plan !== 'object') out.plan = {};
  return out;
}

async function persist(st) {
  if (db) {
    try { await idbPut('state', { id: 'main', data: st, updatedAt: Date.now() }); return; }
    catch (e) { console.warn('فشل الحفظ في IndexedDB', e); }
  }
  try { localStorage.setItem(KEY, JSON.stringify(st)); }
  catch (e) { toast('تعذّر الحفظ على الجهاز'); }
}

async function loadState() {
  if (db) {
    try {
      const rec = await idbGet('state', 'main');
      if (rec && rec.data && Array.isArray(rec.data.tasks)) return normalize(rec.data);
    } catch (e) { console.warn('فشلت قراءة IndexedDB', e); }
  }
  let legacy = null;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw);
      if (d && Array.isArray(d.tasks)) legacy = normalize(d);
    }
  } catch (e) { console.warn('فشلت قراءة النسخة القديمة', e); }
  const st = legacy || seedState();
  await persist(st);
  if (legacy) { try { localStorage.removeItem(KEY); } catch (e) {} }
  return st;
}

let saveTimer = null;
function save() {
  if (!db) { persist(S).catch(() => {}); return; }
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { saveTimer = null; persist(S).catch(() => {}); }, 90);
}
function flushSave() {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  persist(S).catch(() => {});
}

/* ---------------- المحذوفات: لا حذف نهائي ---------------- */
function archiveItem(kind, item) {
  const rec = { id: uid(), kind, deletedAt: new Date().toISOString(), item: JSON.parse(JSON.stringify(item)) };
  ARCHIVE.unshift(rec);
  if (db) idbPut('archive', rec).catch(() => {});
  return rec;
}
function unarchiveItem(rec) {
  ARCHIVE = ARCHIVE.filter(r => r.id !== rec.id);
  if (db) idbDel('archive', rec.id).catch(() => {});
}
const ARCHIVE_KINDS = { task: 'مهمة', goal: 'هدف', weight: 'قياس وزن', session: 'حصة تمرين' };

/* ---------------- النسخ اليومية ---------------- */
async function loadSnapshots() {
  if (!db) { SNAPSHOTS = []; return; }
  try {
    const all = await idbAll('snapshots');
    SNAPSHOTS = all.sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.createdAt).localeCompare(String(a.createdAt)));
  } catch (e) { SNAPSHOTS = []; }
}
async function trimSnapshots() {
  if (!db) return;
  const all = (await idbAll('snapshots')).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  for (const s of all.slice(MAX_SNAPSHOTS)) { try { await idbDel('snapshots', s.id); } catch (e) {} }
  await loadSnapshots();
}
async function takeSnapshot(label, id) {
  if (!db) return null;
  const rec = { id: id || ('snap-' + Date.now()), date: todayKey(), createdAt: new Date().toISOString(), label: label || 'manual', data: JSON.parse(JSON.stringify(S)) };
  try { await idbPut('snapshots', rec); await trimSnapshots(); } catch (e) { console.warn('فشل إنشاء نسخة', e); return null; }
  return rec;
}
async function ensureDailySnapshot() {
  if (!db) return;
  const id = 'daily-' + todayKey();
  try {
    const existing = await idbGet('snapshots', id);
    if (existing) { await loadSnapshots(); return; }
    await takeSnapshot('daily', id);
  } catch (e) { /* لا شيء */ }
}

/* ---------------- المظهر ---------------- */
const THEME_KEY = 'islam-theme';
let themeMode = 'system';
try { themeMode = localStorage.getItem(THEME_KEY) || 'system'; } catch (e) {}
function systemPrefersDark() { return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); }
function isDark() { return themeMode === 'dark' || (themeMode === 'system' && systemPrefersDark()); }
function applyTheme() {
  const dark = isDark();
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#0D1A25' : '#14304A');
}
function setTheme(mode) {
  themeMode = mode;
  try { localStorage.setItem(THEME_KEY, mode); } catch (e) {}
  applyTheme();
  render();
  toast(mode === 'system' ? 'المظهر يتبع إعدادات الهاتف' : mode === 'dark' ? 'تم تشغيل المظهر الداكن' : 'تم تشغيل المظهر الفاتح');
}
function cssVar(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

function defaultState() {
  return {
    version: 1,
    settings: { name: 'إسلام', waterGoal: 8, savingsGoal: 500000, weightTarget: 88, currency: 'ج.م', savingsYear: new Date().getFullYear(), lastExportAt: null, backupDismissedAt: null },
    tasks: [],
    days: {},
    goals: [],
    savings: {},
    weights: [],
    plan: {},
    sessions: []
  };
}

function seedState() {
  const t = todayKey();
  const st = defaultState();
  const mk = (title, area, due, pri, done, extra) => Object.assign({
    id: uid(), title, area, due, pri, done: !!done, pinned: false, notes: '',
    createdAt: (due ? due + 'T09:00:00' : new Date().toISOString()),
    doneAt: done ? (due ? due + 'T19:10:00' : new Date().toISOString()) : null
  }, extra || {});

  st.tasks = [
    mk('إرسال التقرير الشهري إلى العمل', 'work', addDays(t, -2), 'high', false, { pinned: true }),
    mk('مكالمة مع د. أحمد بخصوص التحاليل', 'health', addDays(t, -1), 'med', false),
    mk('تحويل ٥٬٠٠٠ جنيه إلى حساب التوفير', 'money', t, 'high', false, { pinned: true }),
    mk('تمرين المقاومة في النادي', 'health', t, 'med', false),
    mk('قراءة ٢٠ صفحة من الكتاب', 'growth', t, 'low', false),
    mk('مراجعة خطة الأسبوع', 'self', t, 'med', true),
    mk('اجتماع فريق التصميم', 'work', addDays(t, 1), 'med', false),
    mk('شراء مستلزمات المنزل', 'home', addDays(t, 2), 'low', false),
    mk('تحديث السيرة الذاتية', 'growth', addDays(t, 4), 'med', false),
    mk('زيارة العائلة يوم الجمعة', 'people', addDays(t, 3), 'low', false),
    mk('سداد فاتورة الإنترنت', 'money', addDays(t, -3), 'high', true),
    mk('المشي لمدة ٣٠ دقيقة', 'health', addDays(t, -1), 'low', true),
    mk('إنهاء مراجعة العرض التقديمي', 'work', addDays(t, -2), 'high', true),
    mk('تنظيم ملفات المشروع', 'work', addDays(t, -4), 'med', true),
    mk('تمرين الكارديو', 'health', addDays(t, -5), 'low', true),
    mk('قراءة فصل من كتاب', 'growth', addDays(t, -6), 'low', true)
  ];

  const waters = [6, 8, 5, 7, 4, 8, 6];
  for (let i = 7; i >= 1; i--) {
    const k = addDays(t, -i);
    st.days[k] = {
      startedAt: k + 'T08:20:00',
      water: waters[7 - i],
      notes: i === 3 ? 'يوم منتظم، وانتهى العمل مبكرًا.' : (i === 6 ? 'نوم متأخر قليلًا.' : '')
    };
  }
  st.days[t] = { startedAt: null, water: 2, notes: '' };

  st.goals = [
    { id: uid(), quarter: 1, title: 'توفير ١٢٥٬٠٠٠ جنيه', target: 125000, achieved: 38000, unit: 'ج.م', area: 'money' },
    { id: uid(), quarter: 1, title: 'دورة إنجليزية — ٤٠ ساعة', target: 40, achieved: 14, unit: 'ساعة', area: 'growth' },
    { id: uid(), quarter: 1, title: 'قراءة ٣ كتب', target: 3, achieved: 1, unit: 'كتاب', area: 'growth' },
    { id: uid(), quarter: 2, title: 'توفير ١٢٥٬٠٠٠ جنيه', target: 125000, achieved: 0, unit: 'ج.م', area: 'money' },
    { id: uid(), quarter: 2, title: 'شهادة AWS — ٦ وحدات', target: 6, achieved: 0, unit: 'موديول', area: 'growth' },
    { id: uid(), quarter: 2, title: '١٠٠ يوم تمرين', target: 100, achieved: 0, unit: 'يوم', area: 'health' },
    { id: uid(), quarter: 3, title: 'توفير ١٢٥٬٠٠٠ جنيه', target: 125000, achieved: 0, unit: 'ج.م', area: 'money' },
    { id: uid(), quarter: 3, title: 'مشروع جانبي يحقق ١٠٬٠٠٠ جنيه', target: 10000, achieved: 0, unit: 'ج.م', area: 'work' },
    { id: uid(), quarter: 4, title: 'توفير ١٢٥٬٠٠٠ جنيه', target: 125000, achieved: 0, unit: 'ج.م', area: 'money' },
    { id: uid(), quarter: 4, title: 'رحلة خارج مصر', target: 1, achieved: 0, unit: 'رحلة', area: 'self' }
  ];

  st.savings = {
    [new Date().getFullYear()]: [25000, 30000, 28000, 32000, 27000, 31000, 29000, 33000, 30000, 28000, 26000, 0],
    [new Date().getFullYear() + 1]: new Array(12).fill(0)
  };

  const wOffsets = [-49, -42, -35, -28, -21, -14, -10, -7, -4, -1];
  const wVals = [96.5, 96.2, 95.8, 95.5, 95.0, 94.6, 94.2, 93.9, 93.6, 93.4];
  st.weights = wOffsets.map((o, i) => ({ id: uid(), date: addDays(t, o), kg: wVals[i] }));

  st.plan = {
    6: { name: 'تمرين الدفع', detail: 'الصدر والكتف والترايسبس', minutes: 45 },
    0: { name: 'كارديو', detail: 'مشي سريع وتمارين بطن', minutes: 35 },
    1: { name: 'تمرين السحب', detail: 'الظهر والبايسبس', minutes: 45 },
    2: { name: 'راحة', detail: 'مشي خفيف أو إطالة', minutes: 20 },
    3: { name: 'تمرين الأرجل', detail: 'تمارين الأرجل كاملة', minutes: 45 },
    4: { name: 'HIIT', detail: '٢٠ دقيقة عالية الشدة', minutes: 20 },
    5: { name: 'راحة', detail: 'إطالة ونوم مبكر', minutes: 0 }
  };

  st.sessions = [
    { id: uid(), date: addDays(t, -1), name: 'كارديو', minutes: 30 },
    { id: uid(), date: addDays(t, -2), name: 'تمرين الدفع', minutes: 45 },
    { id: uid(), date: addDays(t, -4), name: 'تمرين الأرجل', minutes: 50 }
  ];
  return st;
}


/* ---------------- selectors ---------------- */
function dayData(key) {
  if (!S.days[key]) S.days[key] = { startedAt: null, water: 0, notes: '' };
  return S.days[key];
}
const openTasks = () => S.tasks.filter(t => !t.done);
function overdueOpen() {
  const t = todayKey();
  return S.tasks.filter(x => !x.done && x.due && x.due < t).sort((a, b) => a.due.localeCompare(b.due));
}
function dueTodayOpen() { const t = todayKey(); return S.tasks.filter(x => !x.done && x.due === t); }
function todayList() { return [...overdueOpen(), ...dueTodayOpen()]; }
function todayAll() {
  const tk = todayKey();
  return S.tasks.filter(t => t.due === tk || (!t.done && t.due && t.due < tk)).sort((a, b) => {
    if (!!a.done !== !!b.done) return a.done ? 1 : -1;
    const ta = a.due || '', tb = b.due || '';
    if (ta !== tb) return ta.localeCompare(tb);
    return priRank(a.pri) - priRank(b.pri);
  });
}

function priorities() {
  const t = todayKey();
  const open = openTasks();
  const pinned = open.filter(x => x.pinned).slice(0, 3);
  const rest = open.filter(x => !x.pinned).sort((a, b) => {
    const ra = a.due && a.due < t ? 0 : (a.due === t ? 1 : 2);
    const rb = b.due && b.due < t ? 0 : (b.due === t ? 1 : 2);
    if (ra !== rb) return ra - rb;
    if (priRank(a.pri) !== priRank(b.pri)) return priRank(a.pri) - priRank(b.pri);
    return String(a.due || '9999').localeCompare(String(b.due || '9999'));
  });
  return [...pinned, ...rest].slice(0, 3);
}

function dayScore(key) {
  const d = S.days[key] || {};
  const list = key === todayKey() ? todayAll() : S.tasks.filter(t => t.due === key);
  const done = list.filter(t => t.done).length;
  const comps = [];
  if (list.length) comps.push({ label: 'المهام', ratio: done / list.length, w: 0.5, txt: num(done) + '/' + num(list.length) });
  const wg = S.settings.waterGoal || 8;
  comps.push({ label: 'المياه', ratio: clamp((d.water || 0) / wg, 0, 1), w: 0.25, txt: num(d.water || 0) + '/' + num(wg) });
  const mins = S.sessions.filter(s => s.date === key).reduce((a, s) => a + Number(s.minutes || 0), 0);
  comps.push({ label: 'التمرين', ratio: mins > 0 ? 1 : 0, w: 0.15, txt: mins ? num(mins) + ' دقيقة' : 'لم يُسجَّل' });
  comps.push({ label: 'الملاحظة', ratio: String(d.notes || '').trim() ? 1 : 0, w: 0.1, txt: String(d.notes || '').trim() ? 'مكتوبة' : 'لم تُكتب' });
  const tw = comps.reduce((a, c) => a + c.w, 0);
  let score = 0;
  comps.forEach(c => { c.pts = Math.round(100 * c.w * c.ratio / tw); score += c.pts; });
  return { score: clamp(score, 0, 100), comps, done, total: list.length };
}

function savYear(y) {
  if (!Array.isArray(S.savings[y])) S.savings[y] = new Array(12).fill(0);
  return S.savings[y];
}
const savTotal = y => savYear(y).reduce((a, v) => a + (Number(v) || 0), 0);
const monthTarget = () => Math.round((S.settings.savingsGoal || 0) / 12);

function weightSorted() { return S.weights.slice().sort((a, b) => String(a.date).localeCompare(String(b.date))); }
function currentWeight() { const w = weightSorted(); return w.length ? Number(w[w.length - 1].kg) : null; }
function lowestWeight() { const w = weightSorted(); return w.length ? Math.min.apply(null, w.map(x => Number(x.kg))) : null; }
function weightChange() {
  const w = weightSorted();
  if (w.length < 2) return null;
  return Number(w[w.length - 1].kg) - Number(w[0].kg);
}
function weekSessions() {
  const days = weekDays();
  return S.sessions.filter(s => days.indexOf(s.date) > -1);
}
const weekMinutes = () => weekSessions().reduce((a, s) => a + Number(s.minutes || 0), 0);
function last7() {
  const t = todayKey();
  return Array.from({ length: 7 }, (_, i) => {
    const k = addDays(t, i - 6);
    const d = parseYmd(k);
    return { key: k, label: DAYS_SHORT[d.getDay()], score: dayScore(k).score, isToday: k === t };
  });
}

/* ---------------- shared bits ---------------- */
const SVG_CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.4 4.4L19 7.6"/></svg>';
const SVG_STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.7l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z"/></svg>';
const SVG_PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5.5v13M5.5 12h13"/></svg>';
const SVG_TRASH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9.5 7V5.2h5V7M6.5 7l.9 12.1h9.2L17.5 7"/></svg>';
const SVG_EDIT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4.6-1 9.5-9.5a2 2 0 0 0 0-2.8l-1.8-1.8a2 2 0 0 0-2.8 0L4 14.4z"/><path d="M13.6 6.4l4 4"/></svg>';
const SVG_INFO = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.8v.2"/></svg>';
const SVG_X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';
const SVG_FLAME = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.6c3.4 3.2 4.7 5.7 4.7 8.2a4.7 4.7 0 0 1-9.4 0c0-1.5.6-2.8 1.5-4 .2 1.4 1 2.2 1.9 2.5-.2-2.5.8-4.9 1.3-6.7z"/></svg>';
const ICONS = {
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.4 4.4L19 7.6"/></svg>',
  list: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg>',
  target: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1.1"/></svg>',
  folder: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 7.5h6l2 2h9v8.5h-17z"/></svg>',
  scale: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5v15M6 8h12M8.4 8L6 13h4.8zM15.6 8L13.2 13H18z"/></svg>',
  dumbbell: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 8.4v7.2M17.5 8.4v7.2M4 10.6v2.8M20 10.6v2.8M6.5 12h11"/></svg>',
  archive: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="4" rx="1.2"/><path d="M5.2 9v9.5h13.6V9M9.6 13h4.8"/></svg>',
  clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.2"/><path d="M12 7.6V12l3 1.8"/></svg>'
};

function timeLabel(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  let h = d.getHours(); const m = d.getMinutes();
  const ap = h < 12 ? 'ص' : 'م';
  h = h % 12 || 12;
  return num(h) + ':' + toAr(pad2(m)) + ' ' + ap;
}

function taskRow(t, opts) {
  opts = opts || {};
  const a = areaOf(t.area);
  const overdue = !t.done && t.due && t.due < todayKey();
  const chips = ['<span class="chip"><i class="dot" style="--c:' + a.color + '"></i>' + esc(a.name) + '</span>'];
  if (t.due) chips.push('<span class="chip ' + (overdue ? 'bad' : '') + '">' + (overdue ? ' ' : '') + esc(fmtDue(t.due)) + '</span>');
  else chips.push('<span class="chip">بدون تاريخ</span>');
  if (t.pri === 'high') chips.push('<span class="chip warn">أولوية عالية</span>');
  return '' +
    '<div class="task ' + (t.done ? 'done' : '') + '">' +
      '<button class="check" type="button" data-act="toggle-task" data-id="' + t.id + '" aria-label="' + (t.done ? 'إرجاع المهمة' : 'تحديد المهمة كمنتهية') + '">' + SVG_CHECK + '</button>' +
      '<div class="task-row-tap" data-act="edit-task" data-id="' + t.id + '" role="button" tabindex="0">' +
        '<div class="t-main"><div class="t-title">' + esc(t.title) + '</div>' +
        '<div class="t-meta">' + chips.join('') + '</div></div>' +
      '</div>' +
      (opts.pin ? '<button class="pin ' + (t.pinned ? 'on' : '') + '" type="button" data-act="pin-task" data-id="' + t.id + '" aria-label="تثبيت كأولوية">' + SVG_STAR + '</button>' : '') +
    '</div>';
}

function waterCard(d) {
  const wg = S.settings.waterGoal || 8;
  const glasses = Array.from({ length: wg }, (_, i) =>
    '<button class="glass ' + (i < (d.water || 0) ? 'on' : '') + '" type="button" data-act="water-set" data-n="' + (i + 1) + '" aria-label="الكوب ' + (i + 1) + '">' +
    (i < (d.water || 0) ? SVG_CHECK : '') + '</button>').join('');
  return '' +
    '<div class="card">' +
      '<div class="card-head"><h2>المياه</h2><span class="hint">' + num(d.water || 0) + ' من ' + num(wg) + ' أكواب</span></div>' +
      '<div class="glasses">' + glasses + '</div>' +
      '<div class="inline-form">' +
        '<button class="btn btn-soft" style="flex:1" type="button" data-act="water-inc">+ كوب</button>' +
        '<button class="btn btn-ghost btn-sm" type="button" data-act="water-dec" aria-label="تقليل كوب">−</button>' +
      '</div>' +
    '</div>';
}

function scoreCard(sc) {
  const msg = sc.score >= 80 ? 'يومك يسير على ما يرام، واصل.' : sc.score >= 50 ? 'قطعت نصف الطريق، وبقيت خطوات بسيطة.' : 'لا يزال أمامك وقت لإنجاز المزيد اليوم.';
  const parts = sc.comps.map(c => '<span class="chip">' + c.label + ' · ' + c.txt + '</span>').join('');
  return '' +
    '<div class="card score-card">' +
      '<div class="ring" style="--p:' + sc.score + '"><b>' + num(sc.score) + '<i>٪</i></b></div>' +
      '<div class="score-body"><h3>تقييم اليوم</h3><p>' + msg + '</p>' +
        '<div class="score-parts">' + parts + '</div>' +
      '</div>' +
    '</div>';
}

/* ---------------- view: اليوم ---------------- */
function backupBanner() {
  if (!needsBackup()) return '';
  const since = daysSince(S.settings.lastExportAt);
  const txt = since === null ? 'لم تصدّر نسخة احتياطية بعد.' : 'مرّ ' + daysLabel(since) + ' على آخر نسخة احتياطية.';
  return '<div class="banner">' + SVG_INFO +
    '<div class="b-text">' + txt + ' صدّر نسخة الآن لتأمين بياناتك.</div>' +
    '<button class="btn btn-soft btn-sm" type="button" data-act="export">تصدير</button>' +
    '<button class="b-x" type="button" data-act="dismiss-backup" aria-label="إخفاء التنبيه">' + SVG_X + '</button>' +
  '</div>';
}
function viewToday() {
  const k = todayKey();
  const d = dayData(k);
  const sc = dayScore(k);
  const list = todayAll();
  const pri = priorities();
  const now = new Date();
  const started = !!d.startedAt;
  const doneToday = list.filter(t => t.done).length;

  const hero =
    '<section class="hero">' +
      '<div class="eyebrow"><span class="dot"></span>' + greeting() + ' يا ' + esc(S.settings.name) + '</div>' +
      '<h1>' + DAYS[now.getDay()] + ' ' + num(now.getDate()) + ' ' + MONTHS[now.getMonth()] + ' <span class="hl">' + yearNum(now.getFullYear()) + '</span></h1>' +
      '<div class="sub">' + (started ? 'بدأت يومك في ' + timeLabel(d.startedAt) + ' — لنُكمل.' : 'لم تبدأ يومك بعد. ابدأ ليُحسب تقييمك.') + '</div>' +
      '<div class="hero-row">' +
        (started
          ? '<span class="started">' + SVG_CHECK + ' تم تسجيل بداية اليوم</span>'
          : '<button class="btn btn-gold" type="button" data-act="start-day">ابدأ يومي</button>') +
        '<span class="started">التقييم ' + num(sc.score) + '٪' + (streakDays() > 0 ? ' · <span class="flame">' + SVG_FLAME + '</span>' + daysLabel(streakDays()) : '') + '</span>' +
      '</div>' +
    '</section>';

  const priCard =
    '<div class="card">' +
      '<div class="card-head"><h2>أولويات اليوم</h2><span class="hint">' + num(pri.length) + ' من ٣</span></div>' +
      (pri.length
        ? pri.map(t => taskRow(t, { pin: true })).join('')
        : '<div class="empty"><span class="em">' + ICONS.check + '</span>لا توجد مهام مفتوحة — أُنجز كل شيء</div>') +
    '</div>';

  const checkCard =
    '<div class="card">' +
      '<div class="card-head"><h2>مهام اليوم</h2><span class="hint">أُنجز ' + num(doneToday) + ' من ' + num(list.length) + '</span></div>' +
      '<div class="inline-form" style="margin-bottom:12px">' +
        '<input class="input" id="quick-task" type="text" placeholder="أضف مهمة جديدة…" autocomplete="off" enterkeyhint="done">' +
        '<button class="add-btn" type="button" data-act="quick-add" aria-label="إضافة مهمة">' + SVG_PLUS + '</button>' +
      '</div>' +
      (list.length
        ? list.map(t => taskRow(t, { pin: true })).join('')
        : '<div class="empty"><span class="em">' + ICONS.list + '</span>لا توجد مهام لليوم — أضف مهمة من الأعلى</div>') +
    '</div>';

  const notesCard =
    '<div class="card">' +
      '<div class="card-head"><h2>ملاحظات اليوم</h2><span class="hint">تُحفظ تلقائيًا</span></div>' +
      '<textarea class="textarea" id="day-notes" placeholder="دوّن ما يدور في ذهنك، أو سجّل ما حدث اليوم.">' + esc(d.notes || '') + '</textarea>' +
    '</div>';

  return hero + backupBanner() + scoreCard(sc) + priCard + checkCard + waterCard(d) + notesCard;
}

/* ---------------- view: المهام ---------------- */
let taskFilter = 'all';
let taskArea = 'all';
let taskQuery = '';
function bucketOf(t) {
  const tk = todayKey();
  if (t.done) return 'done';
  if (t.due && t.due < tk) return 'overdue';
  if (t.due === tk) return 'today';
  if (t.due) return 'later';
  return 'nodate';
}
const BUCKET_LABEL = { overdue: 'متأخرة', today: 'اليوم', later: 'لاحقًا', nodate: 'بدون تاريخ', done: 'منتهية' };
const BUCKET_ORDER = ['overdue', 'today', 'later', 'nodate', 'done'];

function sortTasks(list) {
  return list.slice().sort((a, b) => {
    if (!!a.done !== !!b.done) return a.done ? 1 : -1;
    if (!a.done) {
      const ta = a.due || '9999-12-31', tb = b.due || '9999-12-31';
      if (ta !== tb) return ta.localeCompare(tb);
      if (priRank(a.pri) !== priRank(b.pri)) return priRank(a.pri) - priRank(b.pri);
      return 0;
    }
    return String(b.doneAt || '').localeCompare(String(a.doneAt || ''));
  });
}

function statusMatch(t, f) {
  const tk = todayKey();
  if (f === 'today') return t.due === tk && !t.done;
  if (f === 'overdue') return !t.done && !!t.due && t.due < tk;
  if (f === 'open') return !t.done;
  if (f === 'done') return !!t.done;
  return true;
}
function matchesQuery(t) {
  const q = taskQuery.trim().toLowerCase();
  if (!q) return true;
  return (t.title + ' ' + (t.notes || '')).toLowerCase().indexOf(q) > -1;
}
function matchesArea(t) { return taskArea === 'all' || (t.area || 'self') === taskArea; }
function filteredTasks() {
  return S.tasks.filter(t => statusMatch(t, taskFilter) && matchesArea(t) && matchesQuery(t));
}
function rerenderKeepFocus(focusId) {
  render();
  const el = focusId ? document.getElementById(focusId) : null;
  if (el) { el.focus(); try { const v = el.value; el.setSelectionRange(v.length, v.length); } catch (e) {} }
}

function viewTasks() {
  const tk = todayKey();
  const all = S.tasks;
  const counts = {
    all: all.length,
    today: all.filter(t => t.due === tk && !t.done).length,
    overdue: all.filter(t => !t.done && t.due && t.due < tk).length,
    open: all.filter(t => !t.done).length,
    done: all.filter(t => t.done).length
  };
  const filters = [['all', 'الكل'], ['today', 'اليوم'], ['overdue', 'متأخرة'], ['open', 'مفتوحة'], ['done', 'منتهية']];
  const filterBar = '<div class="filters">' + filters.map(f =>
    '<button class="filter ' + (taskFilter === f[0] ? 'on' : '') + '" type="button" data-act="filter" data-f="' + f[0] + '">' +
    f[1] + '<span class="n">' + num(counts[f[0]] || 0) + '</span></button>').join('') + '</div>';

  const searchBar =
    '<div class="search-row">' +
      '<span class="s-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="6.6"/><path d="M16.2 16.2l4 4"/></svg></span>' +
      '<input class="input search-input" id="task-search" type="text" placeholder="ابحث بالاسم أو الملاحظات…" value="' + esc(taskQuery) + '" autocomplete="off" enterkeyhint="search">' +
      (taskQuery ? '<button class="search-clear" type="button" data-act="clear-search" aria-label="مسح البحث">' + SVG_X + '</button>' : '') +
    '</div>';

  const areaChips = [['all', 'كل المجالات']].concat(AREAS.map(a => [a.id, a.name]));
  const areaBar = '<div class="filters areas">' + areaChips.map(a =>
    '<button class="filter ' + (taskArea === a[0] ? 'on' : '') + '" type="button" data-act="filter-area" data-a="' + a[0] + '">' + a[1] + '</button>').join('') + '</div>';

  const list = sortTasks(filteredTasks());
  let html = '', last = null;
  list.forEach(t => {
    const b = bucketOf(t);
    if (b !== last) { html += '<div class="sec-title">' + BUCKET_LABEL[b] + '</div>'; last = b; }
    html += taskRow(t, { pin: true });
  });

  const filtered = taskFilter !== 'all' || taskArea !== 'all' || !!taskQuery.trim();
  const head =
    '<div class="screen-head"><h1>المهام</h1><p>' + num(counts.open) + ' مفتوحة · ' + num(counts.overdue) + ' متأخرة · ' + num(counts.done) + ' منتهية' +
    (filtered ? ' · ' + num(list.length) + ' نتيجة' : '') + '</p></div>';

  const addBtn = '<button class="btn btn-primary btn-block" type="button" data-act="new-task">' + SVG_PLUS + ' مهمة جديدة</button>';

  const body = list.length
    ? '<div class="card">' + html + '</div>'
    : '<div class="card"><div class="empty"><span class="em">' + ICONS.folder + '</span>' + (filtered ? 'لا توجد مهام مطابقة للبحث أو الفلتر' : 'لا توجد مهام بعد — أضف أول مهمة') + '</div></div>';

  return head + addBtn + searchBar + filterBar + areaBar + body;
}

/* ---------------- view: الأهداف ---------------- */
const GOALS_YEAR = 2027;
const QNAMES = ['الربع الأول', 'الربع الثاني', 'الربع الثالث', 'الربع الرابع'];
const QMONTHS = ['يناير–مارس', 'أبريل–يونيو', 'يوليو–سبتمبر', 'أكتوبر–ديسمبر'];
function defaultQuarter() {
  const now = new Date();
  if (now.getFullYear() < GOALS_YEAR) return 1;
  if (now.getFullYear() > GOALS_YEAR) return 4;
  return Math.floor(now.getMonth() / 3) + 1;
}
let goalQuarter = defaultQuarter();
let savViewYear = null;

function goalPct(g) {
  const t = Number(g.target) || 0;
  if (t <= 0) return 0;
  return clamp(Math.round(Number(g.achieved || 0) / t * 100), 0, 100);
}
function quarterPct(q) {
  const gs = S.goals.filter(g => g.quarter === q);
  if (!gs.length) return 0;
  return Math.round(gs.reduce((a, g) => a + goalPct(g), 0) / gs.length);
}

function viewGoals() {
  const y = savViewYear || S.settings.savingsYear || new Date().getFullYear();
  savViewYear = y;
  const gs = S.goals.filter(g => g.quarter === goalQuarter);
  const overall = S.goals.length ? Math.round(S.goals.reduce((a, g) => a + goalPct(g), 0) / S.goals.length) : 0;
  const doneCount = S.goals.filter(g => goalPct(g) >= 100).length;

  const head = '<div class="screen-head"><h1>الأهداف</h1><p>خطة ' + yearNum(GOALS_YEAR) + ' · ' + num(S.goals.length) + ' هدف · ' + num(doneCount) + ' مكتمل</p></div>';

  const summary =
    '<div class="card">' +
      '<div class="card-head"><h2>تقدّم السنة</h2><span class="hint">' + num(overall) + '٪</span></div>' +
      '<div class="progress gold"><i style="width:' + overall + '%"></i></div>' +
      '<div class="qsum">' + [1, 2, 3, 4].map(q =>
        '<div class="q"><span>' + QNAMES[q - 1].replace('الربع ', '') + '</span><b>' + num(quarterPct(q)) + '٪</b></div>').join('') + '</div>' +
    '</div>';

  const tabs = '<div class="segmented">' + [1, 2, 3, 4].map(q =>
    '<button class="' + (goalQuarter === q ? 'on' : '') + '" type="button" data-act="q" data-q="' + q + '">' + QNAMES[q - 1].replace('الربع ', '') + '</button>').join('') + '</div>';

  const goalHtml = gs.length ? gs.map(g => {
    const a = areaOf(g.area);
    const p = goalPct(g);
    const rest = Math.max(0, (Number(g.target) || 0) - (Number(g.achieved) || 0));
    return '<div class="goal">' +
      '<div class="goal-top">' +
        '<div style="min-width:0;flex:1">' +
          '<div class="goal-title">' + esc(g.title) + '</div>' +
          '<div class="goal-nums" style="margin-top:3px">' + num(g.achieved) + ' <em>/ ' + num(g.target) + ' ' + esc(g.unit || '') + '</em></div>' +
        '</div>' +
        '<button class="icon-btn tiny" type="button" data-act="edit-goal" data-id="' + g.id + '" aria-label="تعديل الهدف">' + SVG_EDIT + '</button>' +
      '</div>' +
      '<div class="progress ' + (p >= 100 ? 'ok' : '') + '"><i style="width:' + p + '%"></i></div>' +
      '<div class="goal-foot">' +
        '<span><i class="dot" style="display:inline-block;width:6px;height:6px;border-radius:50%;background:' + a.color + ';margin-inline-end:5px"></i>' + esc(a.name) + ' · ' + num(p) + '٪</span>' +
        '<span>' + (rest > 0 ? 'المتبقي ' + num(rest) + ' ' + esc(g.unit || '') : 'اكتمل') + '</span>' +
      '</div>' +
    '</div>';
  }).join('') : '<div class="empty"><span class="em">' + ICONS.target + '</span>لا توجد أهداف في هذا الربع — أضف هدفًا</div>';

  const goalsCard =
    '<div class="card">' +
      '<div class="card-head"><h2>' + QNAMES[goalQuarter - 1] + ' ' + yearNum(GOALS_YEAR) + '</h2><span class="hint">' + QMONTHS[goalQuarter - 1] + '</span></div>' +
      tabs +
      '<div style="margin-top:10px">' + goalHtml + '</div>' +
      '<button class="btn btn-primary btn-block" style="margin-top:12px" type="button" data-act="new-goal">' + SVG_PLUS + ' هدف جديد</button>' +
    '</div>';

  /* ---- savings ---- */
  const arr = savYear(y);
  const total = savTotal(y);
  const goalAmt = Number(S.settings.savingsGoal) || 0;
  const pct = goalAmt ? clamp(Math.round(total / goalAmt * 100), 0, 100) : 0;
  let run = 0;
  const rows = arr.map((v, i) => {
    run += Number(v) || 0;
    return '<div class="sav-month">' + MONTHS[i] + '</div>' +
      '<input class="mini-input" type="text" inputmode="numeric" autocomplete="off" data-act="sav-input" data-y="' + y + '" data-i="' + i + '" value="' + num(Number(v) || 0) + '" aria-label="توفير ' + MONTHS[i] + '">' +
      '<div class="sav-run" data-run="' + i + '">' + num(run) + '</div>';
  }).join('');

  const savingsCard =
    '<div class="card" data-sav-card>' +
      '<div class="sav-head">' +
        '<div class="card-head" style="margin:0"><h2>التوفير</h2></div>' +
        '<div class="year-switch">' +
          '<button type="button" data-act="sav-year" data-d="-1" aria-label="السنة السابقة">‹</button>' +
          '<b>' + yearNum(y) + '</b>' +
          '<button type="button" data-act="sav-year" data-d="1" aria-label="السنة التالية">›</button>' +
        '</div>' +
      '</div>' +
      '<div class="chips" style="margin-bottom:10px">' +
        '<span class="chip gold">الهدف ' + num(goalAmt) + ' ' + esc(S.settings.currency) + '</span>' +
        '<span class="chip sky">الشهر ≈ ' + num(monthTarget()) + '</span>' +
        '<span class="chip ' + (pct >= 100 ? 'ok' : '') + '">' + num(pct) + '٪</span>' +
      '</div>' +
      '<div class="progress gold" style="margin-bottom:12px"><i style="width:' + pct + '%"></i></div>' +
      '<div class="sav-grid">' +
        '<div class="hd r">الشهر</div><div class="hd">المبلغ</div><div class="hd">التراكمي</div>' +
        rows +
      '</div>' +
      '<div class="sav-total">' +
        '<div><div class="sav-run" style="text-align:right;font-size:11px">الموفَّر من ' + num(goalAmt) + '</div>' +
        '<div class="big">' + num(total) + '<small>' + esc(S.settings.currency) + '</small></div></div>' +
        '<div style="text-align:center"><div class="sav-run" style="font-size:11px">المتبقي</div>' +
        '<div class="big" style="color:' + (total >= goalAmt ? 'var(--ok)' : 'var(--navy)') + '">' + num(Math.max(0, goalAmt - total)) + '</div></div>' +
      '</div>' +
    '</div>';

  return head + summary + goalsCard + savingsCard;
}

/* ---------------- chart ---------------- */
function drawWeightChart(canvas, compact) {
  if (!canvas) return;
  const W = canvas.clientWidth || 320;
  const H = canvas.clientHeight || 190;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.direction = 'ltr';

  const data = weightSorted();
  const target = Number(S.settings.weightTarget) || 0;
  if (!data.length) {
    ctx.fillStyle = '#6B7F92';
    ctx.font = '600 12px Cairo, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('لا توجد قياسات بعد — سجّل وزنك', W / 2, H / 2);
    return;
  }

  const fs = compact ? 9 : 10;
  const padR = compact ? 30 : 40, padL = 10, padT = compact ? 12 : 18, padB = compact ? 18 : 24;
  const vals = data.map(d => Number(d.kg));
  let lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
  if (target) { lo = Math.min(lo, target); hi = Math.max(hi, target); }
  const span0 = Math.max(1, hi - lo);
  lo -= span0 * 0.2; hi += span0 * 0.2;
  const n = data.length;
  const x = i => padL + (n === 1 ? (W - padL - padR) / 2 : (W - padL - padR) * i / (n - 1));
  const y = v => padT + (H - padT - padB) * (1 - (v - lo) / (hi - lo));

  /* grid + y labels (right side, RTL friendly) */
  ctx.lineWidth = 1;
  ctx.font = '600 ' + fs + 'px Cairo, sans-serif';
  ctx.textBaseline = 'middle';
  for (let g = 0; g <= 3; g++) {
    const v = lo + (hi - lo) * g / 3;
    const yy = Math.round(y(v)) + 0.5;
    ctx.strokeStyle = '#F0E9DC';
    ctx.beginPath(); ctx.moveTo(padL, yy); ctx.lineTo(W - padR, yy); ctx.stroke();
    ctx.fillStyle = '#8B9CAC';
    ctx.textAlign = 'left';
    ctx.fillText(num(v, 1), W - padR + 5, yy);
  }

  /* target line */
  if (target) {
    const ty = Math.round(y(target)) + 0.5;
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = '#C9A227';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(padL, ty); ctx.lineTo(W - padR, ty); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#A8871B';
    ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
    ctx.fillText('الهدف ' + num(target, 0), W - padR - 3, ty - 3);
  }

  /* area */
  const grad = ctx.createLinearGradient(0, padT, 0, H - padB);
  grad.addColorStop(0, 'rgba(62,156,207,.26)');
  grad.addColorStop(1, 'rgba(62,156,207,0)');
  ctx.beginPath();
  data.forEach((d, i) => { const px = x(i), py = y(Number(d.kg)); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
  ctx.lineTo(x(n - 1), H - padB);
  ctx.lineTo(x(0), H - padB);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  /* line */
  ctx.beginPath();
  data.forEach((d, i) => { const px = x(i), py = y(Number(d.kg)); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
  ctx.strokeStyle = '#3E9CCF';
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();

  /* points */
  data.forEach((d, i) => {
    const px = x(i), py = y(Number(d.kg));
    const last = i === n - 1;
    ctx.beginPath();
    ctx.arc(px, py, last ? 4.4 : 2.8, 0, Math.PI * 2);
    ctx.fillStyle = last ? '#14304A' : '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = last ? '#FFFFFF' : '#3E9CCF';
    ctx.lineWidth = last ? 2 : 1.8;
    ctx.stroke();
  });

  /* last value label */
  const lv = Number(data[n - 1].kg);
  const lx = x(n - 1), ly = y(lv);
  ctx.font = '700 ' + (compact ? 10 : 11) + 'px Cairo, sans-serif';
  const txt = num(lv, 1);
  const tw = ctx.measureText(txt).width;
  const bx = clamp(lx - tw / 2 - 6, padL, W - padR - tw - 12);
  const by = Math.max(2, ly - 26);
  ctx.fillStyle = '#14304A';
  roundRect(ctx, bx, by, tw + 12, 17, 6);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(txt, bx + 6, by + 9);

  /* x labels: first / middle / last */
  ctx.font = '600 ' + fs + 'px Cairo, sans-serif';
  ctx.fillStyle = '#8B9CAC';
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  const idxs = n <= 2 ? [0, n - 1] : [0, Math.floor((n - 1) / 2), n - 1];
  idxs.forEach(i => {
    const d = parseYmd(data[i].date);
    const lbl = num(d.getDate()) + '/' + num(d.getMonth() + 1);
    ctx.fillText(lbl, clamp(x(i), 12, W - padR - 12), H - padB + 6);
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* ---------------- view: الوزن ---------------- */
function viewWeight() {
  const cur = currentWeight();
  const low = lowestWeight();
  const chg = weightChange();
  const data = weightSorted();
  const head = '<div class="screen-head"><h1>الوزن</h1><p>الهدف ' + num(S.settings.weightTarget) + ' كجم · ' + (data.length === 1 ? 'قياس واحد مسجَّل' : num(data.length) + ' قياسات مسجَّلة') + '</p></div>';

  const stats =
    '<div class="weight-stats">' +
      '<div class="wstat"><span>الحالي</span><b>' + (cur ? num(cur, 1) : '—') + '<small>كجم</small></b></div>' +
      '<div class="wstat"><span>أقل وزن</span><b>' + (low ? num(low, 1) : '—') + '<small>كجم</small></b></div>' +
      '<div class="wstat"><span>التغيير</span><b style="color:' + (chg === null ? 'var(--navy)' : chg < 0 ? 'var(--ok)' : chg > 0 ? 'var(--bad)' : 'var(--navy)') + '">' +
        (chg === null ? '—' : (chg > 0 ? '+' : '') + num(chg, 1)) + '<small>كجم</small></b></div>' +
    '</div>';

  const chartCard =
    '<div class="card">' +
      '<div class="card-head"><h2>منحنى الوزن</h2><span class="hint">' + (data.length ? num(dayDiff(data[0].date, data[data.length - 1].date)) + ' يوم' : '—') + '</span></div>' +
      '<div class="chart-wrap"><canvas id="weight-chart" role="img" aria-label="منحنى الوزن"></canvas></div>' +
      '<div class="chart-legend"><span class="l1"><i></i>الوزن</span><span class="l2"><i></i>الهدف ' + num(S.settings.weightTarget) + '</span></div>' +
    '</div>';

  const form =
    '<div class="card">' +
      '<div class="card-head"><h2>تسجيل الوزن</h2></div>' +
      '<form id="weight-form" autocomplete="off">' +
        '<div class="row-2">' +
          '<label class="field"><span>الوزن (كجم)</span><input class="input" id="w-kg" type="number" inputmode="decimal" step="0.1" min="30" max="250" placeholder="93.4" required></label>' +
          '<label class="field"><span>التاريخ</span><input class="input" id="w-date" type="date" value="' + todayKey() + '" required></label>' +
        '</div>' +
        '<button class="btn btn-primary btn-block" type="submit" style="margin-top:10px">' + SVG_PLUS + ' حفظ القياس</button>' +
      '</form>' +
    '</div>';

  const list = data.slice().reverse().slice(0, 12).map(w => {
    const prev = data[data.indexOf(w) - 1];
    const diff = prev ? Number(w.kg) - Number(prev.kg) : 0;
    return '<div class="task">' +
      '<div class="t-main"><div class="t-title">' + fmtDate(w.date, true) + '</div>' +
      '<div class="t-meta"><span class="chip ' + (diff < 0 ? 'ok' : diff > 0 ? 'bad' : '') + '">' + (diff === 0 ? 'ثابت' : (diff > 0 ? '+' : '') + num(diff, 1) + ' كجم') + '</span></div></div>' +
      '<div class="wval">' + num(w.kg, 1) + ' <small style="font-size:10px;color:var(--navy-mute)">كجم</small></div>' +
      '<button class="pin" type="button" data-act="del-weight" data-id="' + w.id + '" aria-label="نقل القياس إلى السجل">' + SVG_TRASH + '</button>' +
    '</div>';
  }).join('');

  const listCard = '<div class="card"><div class="card-head"><h2>آخر القياسات</h2></div>' +
    (data.length ? '<div class="wlist">' + list + '</div>' : '<div class="empty"><span class="em">' + ICONS.scale + '</span>ابدأ بتسجيل أول قياس</div>') + '</div>';

  return head + stats + chartCard + form + listCard;
}

/* ---------------- view: التمرين ---------------- */
function viewWorkout() {
  const todayIdx = new Date().getDay();
  const days = weekDays();
  const mins = weekMinutes();
  const sess = weekSessions();
  const plan = S.plan[todayIdx] || { name: 'راحة', detail: '', minutes: 0 };

  const head = '<div class="screen-head"><h1>التمرين</h1><p>خطة الأسبوع · ' + num(mins) + ' دقيقة هذا الأسبوع</p></div>';

  const planCard =
    '<div class="card">' +
      '<div class="card-head"><h2>خطة الأسبوع</h2><span class="hint">' + DAYS[todayIdx] + ' اليوم</span></div>' +
      WEEK_ORDER.map(idx => {
        const p = S.plan[idx] || { name: 'راحة', detail: '', minutes: 0 };
        const isToday = idx === todayIdx;
        return '<div class="plan-day ' + (isToday ? 'today' : '') + '">' +
          '<div class="pd-name">' + DAYS[idx] + '</div>' +
          '<div class="pd-body"><b>' + esc(p.name) + '</b><span>' + esc(p.detail || '') + '</span></div>' +
          '<div class="pd-min">' + (Number(p.minutes) ? num(p.minutes) + ' د' : '—') + '</div>' +
        '</div>';
      }).join('') +
    '</div>';

  const nameOptions = Array.from(new Set([plan.name].concat(S.sessions.map(s => s.name)).filter(Boolean)));
  const formCard =
    '<div class="card">' +
      '<div class="card-head"><h2>تسجيل تمرين</h2></div>' +
      '<form id="sess-form" autocomplete="off">' +
        '<label class="field"><span>التمرين</span><select class="select" id="s-name">' +
          nameOptions.map(n => '<option value="' + esc(n) + '">' + esc(n) + '</option>').join('') +
          '<option value="__other">تمرين آخر…</option>' +
        '</select></label>' +
        '<div class="row-2" style="margin-top:10px">' +
          '<label class="field"><span>الدقائق</span><input class="input" id="s-min" type="number" inputmode="numeric" min="1" max="600" step="1" placeholder="45" required></label>' +
          '<label class="field"><span>التاريخ</span><input class="input" id="s-date" type="date" value="' + todayKey() + '" required></label>' +
        '</div>' +
        '<label class="field" id="s-other-wrap" style="display:none;margin-top:10px"><span>اسم التمرين</span><input class="input" id="s-other" type="text" placeholder="اكتب اسم التمرين"></label>' +
        '<button class="btn btn-primary btn-block" type="submit" style="margin-top:10px">' + SVG_PLUS + ' حفظ التمرين</button>' +
      '</form>' +
    '</div>';

  const maxMin = Math.max.apply(null, days.map(k => S.sessions.filter(s => s.date === k).reduce((a, s) => a + Number(s.minutes || 0), 0)).concat([30]));
  const bars = days.map(k => {
    const d = parseYmd(k);
    const m = S.sessions.filter(s => s.date === k).reduce((a, s) => a + Number(s.minutes || 0), 0);
    const h = Math.round(m / maxMin * 100);
    return '<div class="col ' + (k === todayKey() ? 'today' : '') + '">' +
      '<div class="bar" style="height:' + Math.max(4, h) + '%" title="' + num(m) + ' دقيقة"></div>' +
      '<div class="lbl">' + DAYS_SHORT[d.getDay()] + '</div></div>';
  }).join('');

  const sessRows = sess.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).map(s =>
    '<div class="sess">' +
      '<div class="s-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 8.4v7.2M17.5 8.4v7.2M4 10.6v2.8M20 10.6v2.8M6.5 12h11"/></svg></div>' +
      '<div class="s-main"><b>' + esc(s.name) + '</b><span>' + fmtDate(s.date) + '</span></div>' +
      '<div class="s-min">' + num(s.minutes) + ' د</div>' +
      '<button class="pin" type="button" data-act="del-sess" data-id="' + s.id + '" aria-label="نقل التمرين إلى السجل">' + SVG_TRASH + '</button>' +
    '</div>').join('');

  const weekCard =
    '<div class="card">' +
      '<div class="card-head"><h2>تمرين الأسبوع</h2><span class="hint">' + num(mins) + ' دقيقة · ' + num(sess.length) + ' جلسة</span></div>' +
      '<div class="wk-bars">' + bars + '</div>' +
      (sess.length ? '<div style="margin-top:12px">' + sessRows + '</div>' : '<div class="empty"><span class="em">' + ICONS.dumbbell + '</span>لم يُسجَّل أي تمرين هذا الأسبوع</div>') +
    '</div>';

  return head + planCard + formCard + weekCard;
}

/* ---------------- view: لوحة ---------------- */
function weekTaskStats() {
  const days = weekDays();
  const list = S.tasks.filter(t => t.due && days.indexOf(t.due) > -1);
  const done = list.filter(t => t.done).length;
  return { total: list.length, done, pct: list.length ? Math.round(done / list.length * 100) : 0 };
}

function viewBoard() {
  const tk = todayKey();
  const sc = dayScore(tk);
  const wt = weekTaskStats();
  const d = dayData(tk);
  const wg = S.settings.waterGoal || 8;
  const mins = weekMinutes();
  const cur = currentWeight();
  const chg = weightChange();
  const y = new Date().getFullYear();
  const savTot = savTotal(y);
  const savGoal = Number(S.settings.savingsGoal) || 1;
  const savPct = clamp(Math.round(savTot / savGoal * 100), 0, 100);
  const week = last7();
  const st = streakDays();
  const tw = weekSummary(0), lw = weekSummary(-1);

  const head = '<div class="screen-head"><h1>لوحة</h1><p>صورة سريعة لكل شيء · ' + fmtDate(tk) + '</p></div>';

  const tile = (lbl, val, unit, sub, pct, color) =>
    '<div class="tile">' +
      '<div class="lbl" style="--c:' + (color || 'var(--sky-deep)') + '">' + lbl + '</div>' +
      '<div class="val">' + val + (unit ? '<small>' + unit + '</small>' : '') + '</div>' +
      (sub ? '<div class="sub">' + sub + '</div>' : '') +
      (pct != null ? '<div class="progress"><i style="width:' + clamp(pct, 0, 100) + '%"></i></div>' : '') +
    '</div>';

  const tiles = '<div class="tiles">' +
    tile('تقييم اليوم', num(sc.score), '٪', 'من ١٠٠', sc.score, '#C9A227') +
    tile('سلسلة الإنجاز', num(st), 'يوم', st ? 'أيام متتالية بمهمة منجزة' : 'لم تبدأ بعد', null, '#C9A227') +
    tile('مهام الأسبوع', num(wt.done) + '/' + num(wt.total), '', num(wt.pct) + '٪ خلصت', wt.pct, '#3E9CCF') +
    tile('المياه اليوم', num(d.water || 0) + '/' + num(wg), '', (d.water || 0) >= wg ? 'وصلت للهدف' : (function () {
      const left = Math.max(0, wg - (d.water || 0));
      return 'يتبقى ' + (left === 1 ? 'كوب واحد' : (left === 2 ? 'كوبان' : (left <= 10 ? num(left) + ' أكواب' : num(left) + ' كوبًا')));
    })(), (d.water || 0) / wg * 100, '#7FC4E8') +
    tile('تمرين الأسبوع', num(mins), 'دقيقة', num(weekSessions().length) + ' جلسة', null, '#2E9469') +
    tile('الوزن', cur ? num(cur, 1) : '—', 'كجم', chg === null ? 'لا يوجد تغيير بعد' : (chg > 0 ? '+' : '') + num(chg, 1) + ' كجم منذ البداية', null, '#14304A') +
    tile('توفير ' + yearNum(y), num(savTot), '', num(savPct) + '٪ من ' + num(savGoal), savPct, '#C9A227') +
  '</div>';

  const wrow = (lbl, val, sub) =>
    '<div class="wrow"><div><div class="w-l">' + lbl + '</div><div class="w-s">' + sub + '</div></div><div class="w-v">' + val + '</div></div>';
  const delta = tw.doneTasks - lw.doneTasks;
  const weekCard =
    '<div class="card">' +
      '<div class="card-head"><h2>ملخص الأسبوع</h2><span class="hint">' + fmtDate(tw.start) + ' — ' + fmtDate(tw.end) + '</span></div>' +
      wrow('مهام منجزة', num(tw.doneTasks),
        delta === 0 ? 'بلا تغيير عن الأسبوع الماضي' : (delta > 0 ? 'أفضل بـ ' + num(delta) + ' من الأسبوع الماضي' : 'أقل بـ ' + num(-delta) + ' من الأسبوع الماضي')) +
      wrow('تمارين', num(tw.sessions) + ' جلسة', num(tw.minutes) + ' دقيقة هذا الأسبوع') +
      wrow('متوسط التقييم', num(tw.avg) + '٪', 'الأسبوع الماضي ' + num(lw.avg) + '٪') +
    '</div>';

  const scoreBars =
    '<div class="card">' +
      '<div class="card-head"><h2>تقييم آخر ٧ أيام</h2><span class="hint">متوسط ' + num(Math.round(week.reduce((a, x) => a + x.score, 0) / week.length)) + '٪</span></div>' +
      '<div class="bars">' + week.map(w =>
        '<div class="col ' + (w.isToday ? 'today' : '') + '">' +
          '<div class="bar" style="height:' + Math.max(3, w.score) + '%" title="' + num(w.score) + '٪"></div>' +
          '<div class="lbl">' + w.label + '</div>' +
        '</div>').join('') + '</div>' +
    '</div>';

  const byArea = {};
  openTasks().forEach(t => { const k = t.area || 'self'; byArea[k] = (byArea[k] || 0) + 1; });
  const areaList = Object.keys(byArea).map(k => ({ k, n: byArea[k] })).sort((a, b) => b.n - a.n).slice(0, 5);
  const maxN = Math.max.apply(null, areaList.map(a => a.n).concat([1]));
  const areaCard =
    '<div class="card">' +
      '<div class="card-head"><h2>المهام المفتوحة حسب المجال</h2><span class="hint">' + num(openTasks().length) + ' مفتوحة</span></div>' +
      (areaList.length ? areaList.map(a => {
        const ar = areaOf(a.k);
        return '<div class="hbar"><div class="h-top"><span><i class="dot" style="--c:' + ar.color + '"></i>' + esc(ar.name) + '</span><span>' + num(a.n) + '</span></div>' +
          '<div class="progress"><i style="width:' + Math.round(a.n / maxN * 100) + '%;background:' + ar.color + '"></i></div></div>';
      }).join('') : '<div class="empty">لا توجد مهام مفتوحة</div>') +
    '</div>';

  const weightCard =
    '<div class="card">' +
      '<div class="card-head"><h2>منحنى الوزن</h2><span class="hint">' + (cur ? num(cur, 1) + ' كجم' : '—') + '</span></div>' +
      '<div class="chart-wrap" style="height:150px"><canvas id="weight-mini" role="img" aria-label="منحنى الوزن"></canvas></div>' +
    '</div>';

  const q = defaultQuarter();
  const qGoals = S.goals.filter(g => g.quarter === q);
  const goalsCard =
    '<div class="card">' +
      '<div class="card-head"><h2>أهداف ' + QNAMES[q - 1] + '</h2><span class="hint">' + num(quarterPct(q)) + '٪</span></div>' +
      (qGoals.length ? qGoals.map(g => {
        const p = goalPct(g);
        return '<div class="hbar"><div class="h-top"><span>' + esc(g.title) + '</span><span>' + num(p) + '٪</span></div>' +
          '<div class="progress ' + (p >= 100 ? 'ok' : 'gold') + '"><i style="width:' + p + '%"></i></div></div>';
      }).join('') : '<div class="empty">لا توجد أهداف في هذا الربع</div>') +
    '</div>';

  const foot = '<div class="foot-note">كل البيانات محفوظة على جهازك · سلامونتي ١٫١</div>';

  return head + tiles + weekCard + scoreBars + areaCard + weightCard + goalsCard + foot;
}

/* ---------------- view: السجل ---------------- */
function restoreArchive(recId) {
  const rec = ARCHIVE.find(r => r.id === recId);
  if (!rec) return;
  const it = rec.item;
  if (rec.kind === 'task') S.tasks.unshift(it);
  else if (rec.kind === 'goal') S.goals.push(it);
  else if (rec.kind === 'weight') S.weights.push(it);
  else if (rec.kind === 'session') S.sessions.push(it);
  unarchiveItem(rec);
  save(); render();
  toast('تمت الاستعادة');
}
function restoreSnapshot(id) {
  const snap = SNAPSHOTS.find(s => s.id === id);
  if (!snap || !snap.data) return;
  if (!confirm('استعادة نسخة ' + fmtDate(snap.date, true) + '؟\nستُحفظ حالتك الحالية كنسخة جديدة قبل الاستعادة.')) return;
  takeSnapshot('before-restore').then(() => {
    S = normalize(JSON.parse(JSON.stringify(snap.data)));
    save(); render(); toast('تمت الاستعادة من النسخة');
  });
}
function snapshotLabel(l) {
  return l === 'daily' ? 'نسخة اليوم التلقائية' : l === 'manual' ? 'نسخة يدوية' : 'نسخة قبل الاستعادة';
}
function viewArchive() {
  const head = '<div class="screen-head"><h1>السجل</h1><p>لا شيء يُحذف نهائيًا · ' + num(ARCHIVE.length) + ' عنصر · ' + num(SNAPSHOTS.length) + ' نسخة يومية</p></div>';
  const back = '<button class="btn btn-soft btn-block" type="button" data-act="go" data-route="tasks">العودة إلى المهام</button>';

  const labelOf = rec => {
    const it = rec.item || {};
    if (rec.kind === 'task') return { t: it.title || 'مهمة', s: areaOf(it.area).name + (it.due ? ' · ' + fmtDate(it.due) : '') };
    if (rec.kind === 'goal') return { t: it.title || 'هدف', s: 'الربع ' + num(it.quarter || 1) + ' · ' + num(it.achieved || 0) + ' من ' + num(it.target || 0) };
    if (rec.kind === 'weight') return { t: num(it.kg, 1) + ' كجم', s: fmtDate(it.date, true) };
    return { t: it.name || 'تمرين', s: fmtDate(it.date, true) + ' · ' + num(it.minutes || 0) + ' دقيقة' };
  };
  const rows = ARCHIVE.map(rec => {
    const l = labelOf(rec);
    return '<div class="arc-row">' +
      '<div class="a-main"><b>' + esc(l.t) + '</b><span>' + (ARCHIVE_KINDS[rec.kind] || '') + ' · ' + esc(l.s) + ' · حُذف ' + fmtDate(String(rec.deletedAt).slice(0, 10)) + '</span></div>' +
      '<button class="btn btn-soft btn-sm" type="button" data-act="restore" data-id="' + rec.id + '">استعادة</button>' +
    '</div>';
  }).join('');

  const arcCard = '<div class="card">' +
      '<div class="card-head"><h2>العناصر المحذوفة</h2><span class="hint">' + num(ARCHIVE.length) + '</span></div>' +
      (ARCHIVE.length ? rows : '<div class="empty"><span class="em">' + ICONS.archive + '</span>السجل فارغ — كل ما تحذفه يظهر هنا ويمكن استعادته</div>') +
    '</div>';

  const snapRows = SNAPSHOTS.map(s =>
    '<div class="arc-row">' +
      '<div class="a-main"><b>' + fmtDate(s.date, true) + '</b><span>' + snapshotLabel(s.label) + ' · ' + num(((s.data && s.data.tasks) || []).length) + ' مهمة</span></div>' +
      '<button class="btn btn-soft btn-sm" type="button" data-act="snapshot-restore" data-id="' + s.id + '">استعادة</button>' +
    '</div>').join('');

  const snapCard = '<div class="card">' +
      '<div class="card-head"><h2>النسخ اليومية</h2><span class="hint">آخر ' + num(MAX_SNAPSHOTS) + ' نسخة</span></div>' +
      '<button class="btn btn-primary btn-block" type="button" data-act="snapshot-now">' + SVG_PLUS + ' إنشاء نسخة الآن</button>' +
      '<div style="margin-top:10px">' + (SNAPSHOTS.length ? snapRows : '<div class="empty"><span class="em">' + ICONS.clock + '</span>لا توجد نسخ بعد</div>') + '</div>' +
    '</div>';

  return head + back + arcCard + snapCard;
}

/* ---------------- router ---------------- */
const ROUTES = ['today', 'tasks', 'goals', 'weight', 'workout', 'board', 'archive'];
const VIEWS = { today: viewToday, tasks: viewTasks, goals: viewGoals, weight: viewWeight, workout: viewWorkout, board: viewBoard, archive: viewArchive };
let route = 'today';
let lastRenderDay = todayKey();

function routeFromHash() {
  const h = String(location.hash || '').replace(/^#\/?/, '').trim();
  return ROUTES.indexOf(h) > -1 ? h : 'today';
}
function render() {
  lastRenderDay = todayKey();
  $('#view').innerHTML = VIEWS[route]();
  $$('#tabbar .tab').forEach(b => {
    const on = b.dataset.route === route;
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  if (route === 'weight') { const c = $('#weight-chart'); if (c) drawWeightChart(c, false); }
  if (route === 'board') { const c = $('#weight-mini'); if (c) drawWeightChart(c, true); }
}
function go(r) {
  if (ROUTES.indexOf(r) < 0) r = 'today';
  route = r;
  if (location.hash !== '#/' + r) { try { history.replaceState(null, '', '#/' + r); } catch (e) { location.hash = '#/' + r; } }
  render();
  window.scrollTo(0, 0);
}

/* ---------------- toast ---------------- */
let toastTimer = null;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  requestAnimationFrame(() => el.classList.add('show'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => { el.hidden = true; }, 220);
  }, 2200);
}

/* ---------------- sheet ---------------- */
let sheetTimer = null;
function openSheet(title, html) {
  clearTimeout(sheetTimer);
  $('#sheet-title').textContent = title;
  $('#sheet-body').innerHTML = html;
  const sheet = $('#sheet'), back = $('#backdrop');
  sheet.hidden = false; back.hidden = false;
  requestAnimationFrame(() => { sheet.classList.add('open'); back.classList.add('show'); });
}
function closeSheet() {
  const sheet = $('#sheet'), back = $('#backdrop');
  sheet.classList.remove('open'); back.classList.remove('show');
  clearTimeout(sheetTimer);
  sheetTimer = setTimeout(() => { sheet.hidden = true; back.hidden = true; }, 320);
}

/* ---------------- actions ---------------- */
function toggleTask(id) {
  const t = S.tasks.find(x => x.id === id);
  if (!t) return;
  t.done = !t.done;
  t.doneAt = t.done ? new Date().toISOString() : null;
  save(); render();
  if (t.done) toast('أُنجزت المهمة');
}
function togglePin(id) {
  const t = S.tasks.find(x => x.id === id);
  if (!t) return;
  const pinnedCount = S.tasks.filter(x => x.pinned && !x.done).length;
  if (!t.pinned && pinnedCount >= 3) { toast('الحد الأقصى ٣ أولويات — أزل واحدة أولًا'); return; }
  t.pinned = !t.pinned;
  save(); render();
}
function quickAdd() {
  const input = $('#quick-task');
  if (!input) return;
  const title = (input.value || '').trim();
  if (!title) { input.focus(); return; }
  S.tasks.unshift({ id: uid(), title, area: 'self', due: todayKey(), pri: 'med', done: false, pinned: false, notes: '', createdAt: new Date().toISOString(), doneAt: null });
  save(); render();
  const again = $('#quick-task'); if (again) again.focus();
  toast('أُضيفت إلى مهام اليوم');
}
function startDay() {
  const d = dayData(todayKey());
  d.startedAt = new Date().toISOString();
  save(); render();
  toast('بداية موفقة — يومًا سعيدًا');
}
function setWater(n) {
  const d = dayData(todayKey());
  const wg = S.settings.waterGoal || 8;
  d.water = clamp(Math.round(n), 0, wg);
  save(); render();
  if (d.water >= wg) toast('بلغت الهدف — ' + num(wg) + ' أكواب');
}

let currentPri = 'med';
let editingTaskId = null;
function openTaskSheet(id) {
  const t = id ? S.tasks.find(x => x.id === id) : null;
  editingTaskId = t ? t.id : null;
  currentPri = t ? (t.pri || 'med') : 'med';
  const areas = AREAS.map(a => '<option value="' + a.id + '"' + (t && t.area === a.id ? ' selected' : '') + '>' + a.name + '</option>').join('');
  const pris = PRIS.map(p => '<button type="button" class="' + (currentPri === p.id ? 'on' : '') + '" data-act="set-pri" data-p="' + p.id + '">' + p.name + '</button>').join('');
  openSheet(t ? 'تعديل المهمة' : 'مهمة جديدة',
    '<form id="task-form" autocomplete="off">' +
      '<label class="field"><span>المهمة</span><input class="input" id="f-title" type="text" value="' + esc(t ? t.title : '') + '" placeholder="اكتب عنوان المهمة…" required></label>' +
      '<div class="row-2" style="margin-top:12px">' +
        '<label class="field"><span>المجال</span><select class="select" id="f-area">' + areas + '</select></label>' +
        '<label class="field"><span>التاريخ</span><input class="input" id="f-due" type="date" value="' + (t && t.due ? t.due : todayKey()) + '"></label>' +
      '</div>' +
      '<div class="field" style="margin-top:12px"><span>الأولوية</span><div class="segmented" id="f-pri">' + pris + '</div></div>' +
      '<label class="field" style="margin-top:12px"><span>ملاحظات</span><textarea class="textarea" id="f-notes" placeholder="أي تفاصيل…">' + esc(t ? (t.notes || '') : '') + '</textarea></label>' +
      '<div class="sheet-actions" style="margin-top:14px">' +
        '<button class="btn btn-primary" type="submit">احفظ</button>' +
        (t ? '<button class="btn btn-danger" type="button" data-act="del-task" data-id="' + t.id + '">حذف</button>' : '') +
      '</div>' +
    '</form>');
  setTimeout(() => { const el = $('#f-title'); if (el) el.focus(); }, 340);
}
function saveTaskForm() {
  const title = ($('#f-title').value || '').trim();
  if (!title) { toast('اكتب عنوان المهمة أولًا'); return; }
  const data = {
    title,
    area: $('#f-area').value,
    due: $('#f-due').value || '',
    pri: currentPri,
    notes: ($('#f-notes').value || '').trim()
  };
  if (editingTaskId) {
    const t = S.tasks.find(x => x.id === editingTaskId);
    if (t) Object.assign(t, data);
    toast('تم التعديل');
  } else {
    S.tasks.unshift(Object.assign({ id: uid(), done: false, pinned: false, createdAt: new Date().toISOString(), doneAt: null }, data));
    toast('تمت الإضافة');
  }
  save(); closeSheet(); render();
}
function delTask(id) {
  const t = S.tasks.find(x => x.id === id);
  if (!t) return;
  if (!confirm('نقل المهمة إلى السجل: ' + t.title + '؟\nيمكن استعادتها من «السجل» في أي وقت.')) return;
  archiveItem('task', t);
  S.tasks = S.tasks.filter(x => x.id !== id);
  save(); closeSheet(); render(); toast('نُقلت إلى السجل');
}

let editingGoalId = null;
function openGoalSheet(id) {
  const g = id ? S.goals.find(x => x.id === id) : null;
  editingGoalId = g ? g.id : null;
  const qs = QNAMES.map((q, i) => '<option value="' + (i + 1) + '"' + ((g ? g.quarter : goalQuarter) === i + 1 ? ' selected' : '') + '>' + q + '</option>').join('');
  const areas = AREAS.map(a => '<option value="' + a.id + '"' + (g && g.area === a.id ? ' selected' : '') + '>' + a.name + '</option>').join('');
  openSheet(g ? 'تعديل الهدف' : 'هدف جديد',
    '<form id="goal-form" autocomplete="off">' +
      '<label class="field"><span>الهدف</span><input class="input" id="g-title" type="text" value="' + esc(g ? g.title : '') + '" placeholder="مثال: توفير ١٢٥٬٠٠٠ جنيه" required></label>' +
      '<div class="row-2" style="margin-top:12px">' +
        '<label class="field"><span>الربع</span><select class="select" id="g-q">' + qs + '</select></label>' +
        '<label class="field"><span>المجال</span><select class="select" id="g-area">' + areas + '</select></label>' +
      '</div>' +
      '<div class="row-2" style="margin-top:12px">' +
        '<label class="field"><span>المستهدف</span><input class="input" id="g-target" type="number" inputmode="numeric" step="any" min="0" value="' + (g ? g.target : '') + '" placeholder="100" required></label>' +
        '<label class="field"><span>المُنجَز</span><input class="input" id="g-achieved" type="number" inputmode="numeric" step="any" min="0" value="' + (g ? g.achieved : 0) + '"></label>' +
      '</div>' +
      '<label class="field" style="margin-top:12px"><span>الوحدة</span><input class="input" id="g-unit" type="text" value="' + esc(g ? (g.unit || '') : '') + '" placeholder="ج.م / ساعة / كتاب"></label>' +
      '<div class="sheet-actions" style="margin-top:14px">' +
        '<button class="btn btn-primary" type="submit">احفظ</button>' +
        (g ? '<button class="btn btn-danger" type="button" data-act="del-goal" data-id="' + g.id + '">حذف</button>' : '') +
      '</div>' +
    '</form>');
  setTimeout(() => { const el = $('#g-title'); if (el) el.focus(); }, 340);
}
function saveGoalForm() {
  const title = ($('#g-title').value || '').trim();
  const target = Number($('#g-target').value);
  if (!title) { toast('اكتب عنوان الهدف'); return; }
  if (!isFinite(target) || target <= 0) { toast('أدخل قيمة المستهدف'); return; }
  const data = {
    title, quarter: Number($('#g-q').value) || 1, area: $('#g-area').value,
    target, achieved: Math.max(0, Number($('#g-achieved').value) || 0), unit: ($('#g-unit').value || '').trim()
  };
  if (editingGoalId) {
    const g = S.goals.find(x => x.id === editingGoalId);
    if (g) Object.assign(g, data);
    toast('تم التعديل');
  } else {
    S.goals.push(Object.assign({ id: uid() }, data));
    toast('تمت الإضافة');
  }
  goalQuarter = data.quarter;
  save(); closeSheet(); render();
}
function delGoal(id) {
  const g = S.goals.find(x => x.id === id);
  if (!g || !confirm('نقل الهدف إلى السجل: ' + g.title + '؟\nيمكن استعادته من «السجل» في أي وقت.')) return;
  archiveItem('goal', g);
  S.goals = S.goals.filter(x => x.id !== id);
  save(); closeSheet(); render(); toast('نُقل إلى السجل');
}

/* ---------------- settings / data ---------------- */
function storageLine() {
  return num(S.tasks.length) + ' مهمة · ' + num(S.goals.length) + ' هدف · ' + num(S.weights.length) + ' قياس · ' + num(S.sessions.length) + ' تمرين';
}
function fillStorageSize() {
  const el = $('#storage-size');
  if (!el) return;
  if (!navigator.storage || !navigator.storage.estimate) { el.textContent = 'غير متاح في هذا المتصفح'; return; }
  navigator.storage.estimate().then(est => {
    const kb = Math.round((est.usage || 0) / 1024);
    const size = kb >= 1024 ? num(Math.round(kb / 102.4) / 10, 1) + ' ميجابايت' : num(kb) + ' كيلوبايت';
    el.textContent = size + ' · ' + (db ? 'IndexedDB' : 'تخزين المتصفح');
  }).catch(() => { el.textContent = 'تعذّر القياس'; });
}
function openSettings() {
  const since = daysSince(S.settings.lastExportAt);
  const lastExport = S.settings.lastExportAt
    ? fmtDate(String(S.settings.lastExportAt).slice(0, 10), true) + ' (قبل ' + daysLabel(since) + ')'
    : 'لم تُصدَّر نسخة بعد';
  const themes = [['system', 'تلقائي'], ['light', 'فاتح'], ['dark', 'داكن']];
  openSheet('الإعدادات',
    '<div class="card flat" style="padding:14px">' +
      '<div class="card-head" style="margin-bottom:10px"><h2>المظهر</h2></div>' +
      '<div class="segmented" id="theme-seg">' + themes.map(t =>
        '<button type="button" class="' + (themeMode === t[0] ? 'on' : '') + '" data-act="set-theme" data-m="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>' +
      '<div class="s-d" style="margin-top:8px">«تلقائي» يتبع إعداد الهاتف، ويُحفظ اختيارك على هذا الجهاز.</div>' +
    '</div>' +
    '<div class="card flat" style="padding:14px">' +
      '<div class="card-head" style="margin-bottom:10px"><h2>الأرقام الأساسية</h2></div>' +
      '<form id="settings-form" autocomplete="off">' +
        '<div class="row-2">' +
          '<label class="field"><span>هدف المياه (أكواب)</span><input class="input" id="set-water" type="number" inputmode="numeric" min="1" max="20" step="1" value="' + Number(S.settings.waterGoal || 8) + '"></label>' +
          '<label class="field"><span>وزن الهدف (كجم)</span><input class="input" id="set-weight" type="number" inputmode="decimal" min="30" max="250" step="0.1" value="' + Number(S.settings.weightTarget || 0) + '"></label>' +
        '</div>' +
        '<label class="field" style="margin-top:10px"><span>هدف التوفير في السنة (' + esc(S.settings.currency) + ')</span><input class="input" id="set-savings" type="number" inputmode="numeric" min="0" step="1000" value="' + Number(S.settings.savingsGoal || 0) + '"></label>' +
        '<button class="btn btn-primary btn-block" type="submit" style="margin-top:12px">حفظ الأرقام</button>' +
      '</form>' +
    '</div>' +
    '<div class="card flat" style="padding:14px">' +
      '<div class="card-head" style="margin-bottom:6px"><h2>النسخ والتخزين</h2></div>' +
      '<div class="set-row"><div><div class="s-t">آخر نسخة احتياطية</div><div class="s-d">' + lastExport + '</div></div><button class="btn btn-soft btn-sm" type="button" data-act="export">تصدير</button></div>' +
      '<div class="set-row"><div><div class="s-t">حالة التخزين</div><div class="s-d">' + storageLine() + '</div><div class="s-d" id="storage-size">جارٍ القياس…</div></div><button class="btn btn-soft btn-sm" type="button" data-act="snapshot-now">نسخة الآن</button></div>' +
      '<div class="set-row"><div><div class="s-t">السجل</div><div class="s-d">' + num(ARCHIVE.length) + ' عنصر محذوف · ' + num(SNAPSHOTS.length) + ' نسخة يومية</div></div><button class="btn btn-soft btn-sm" type="button" data-act="open-archive">فتح</button></div>' +
      '<div class="set-row"><div><div class="s-t">استعادة نسخة احتياطية</div><div class="s-d">تستبدل كل ما لديك بالنسخة، ومعها السجل والنسخ اليومية</div></div><button class="btn btn-soft btn-sm" type="button" data-act="import">استعادة</button></div>' +
      '<div class="set-row"><div><div class="s-t">إضافة مهام من ملف</div><div class="s-d">تُضيف المهام الجديدة فقط، ولا تمسّ شيئًا آخر</div></div><button class="btn btn-soft btn-sm" type="button" data-act="import-tasks">إضافة</button></div>' +
      '<div class="set-row"><div><div class="s-t">بيانات تجريبية</div><div class="s-d">يرجع المثال الذي بدأنا به</div></div><button class="btn btn-ghost btn-sm" type="button" data-act="reset">إرجاع المثال</button></div>' +
      '<div class="set-row"><div><div class="s-t">مسح كل البيانات</div><div class="s-d">يمسح كل شيء، بما فيه السجل والنسخ</div></div><button class="btn btn-danger btn-sm" type="button" data-act="wipe">مسح</button></div>' +
    '</div>' +
    '<div class="notice">' + SVG_INFO + '<div>كل البيانات محفوظة على جهازك في قاعدة بيانات المتصفح — لا يخرج شيء إلى الشبكة. صدّر نسخة احتياطية من وقت لآخر.</div></div>' +
    '<div class="foot-note">سلامونتي ١٫١ · نظام حياتي ' + yearNum(GOALS_YEAR) + '</div>');
  setTimeout(fillStorageSize, 120);
}

/* ============================================================
   النسخ الاحتياطي — نقطة واحدة للتصدير والاستيراد
   buildBackupPayload()  : يبني كائن النسخة كاملًا (الحالة + السجل + النسخ اليومية)
   applyBackupPayload()  : يستعيد كل ما سبق (ويقبل صيغة v1 القديمة أيضًا)
   أي نسخة احتياطية جديدة (Google Drive مثلًا) تستدعي هاتين الدالتين فقط.
   ============================================================ */
function buildBackupPayload() {
  return {
    app: 'islam-app',
    version: 2,
    exportedAt: new Date().toISOString(),
    state: JSON.parse(JSON.stringify(S)),
    archive: JSON.parse(JSON.stringify(ARCHIVE)),
    snapshots: JSON.parse(JSON.stringify(SNAPSHOTS))
  };
}
async function applyBackupPayload(payload) {
  if (!payload || typeof payload !== 'object') return { ok: false, reason: 'invalid' };
  const st = payload.state && Array.isArray(payload.state.tasks) ? payload.state
    : (Array.isArray(payload.tasks) ? payload : null);
  if (!st) return { ok: false, reason: 'not-backup' };
  S = normalize(st);
  const arc = Array.isArray(payload.archive) ? payload.archive.filter(r => r && r.id && r.kind) : [];
  const snaps = Array.isArray(payload.snapshots) ? payload.snapshots.filter(x => x && x.id && x.data) : [];
  ARCHIVE = arc.sort((a, b) => String(b.deletedAt).localeCompare(String(a.deletedAt)));
  SNAPSHOTS = snaps.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  await persist(S);
  if (db) {
    try {
      await idbClear('archive');
      for (const r of ARCHIVE) await idbPut('archive', r);
      await idbClear('snapshots');
      for (const sn of SNAPSHOTS) await idbPut('snapshots', sn);
    } catch (err) { console.warn('تعذّر حفظ السجل بعد الاستعادة', err); }
    await loadArchive();
    await loadSnapshots();
  }
  return { ok: true, archive: ARCHIVE.length, snapshots: SNAPSHOTS.length };
}

/* ============================================================
   إضافة مهام من ملف — استيراد تراكمي لا يمسّ شيئًا آخر
   يقبل: مصفوفة مهام، أو {tasks:[...]}، أو نسخة كاملة {state:{tasks:[...]}}
   يتجاهل المكرر (نفس العنوان + نفس التاريخ) ويولّد معرّفات جديدة.
   ============================================================ */
function extractTaskArray(payload) {
  if (!payload) return null;
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload.tasks)) return payload.tasks;
  if (payload.state && Array.isArray(payload.state.tasks)) return payload.state.tasks;
  return null;
}
function normalizeImportedTask(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const title = String(raw.title || raw.summary || raw.name || '').trim();
  if (!title) return null;
  let due = String(raw.due || raw.date || '').trim();
  if (/^\d{4}-\d{2}-\d{2}T/.test(due)) due = due.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(due)) due = '';
  const areaIds = AREAS.map(a => a.id);
  return {
    id: uid(),
    title,
    area: areaIds.indexOf(raw.area) > -1 ? raw.area : 'self',
    due,
    pri: ['high', 'med', 'low'].indexOf(raw.pri) > -1 ? raw.pri : 'med',
    done: false,
    pinned: false,
    notes: String(raw.notes || raw.description || '').trim(),
    createdAt: new Date().toISOString(),
    doneAt: null
  };
}
function mergeTasksIntoState(list) {
  const key = t => String(t.title || '').trim() + '|' + String(t.due || '');
  const seen = {};
  S.tasks.forEach(t => { seen[key(t)] = true; });
  let added = 0, skipped = 0;
  list.forEach(raw => {
    const t = normalizeImportedTask(raw);
    if (!t) { skipped++; return; }
    const k = key(t);
    if (seen[k]) { skipped++; return; }
    seen[k] = true;
    S.tasks.push(t);
    added++;
  });
  if (added) save();
  return { added, skipped };
}
function importTasksFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    let data = null;
    try { data = JSON.parse(String(reader.result)); } catch (e) { toast('الملف ليس بصيغة JSON صحيحة'); return; }
    const arr = extractTaskArray(data);
    if (!arr) { toast('لم أجد قائمة مهام في الملف'); return; }
    const res = mergeTasksIntoState(arr);
    closeSheet(); render();
    toast('أُضيفت ' + num(res.added) + ' مهمة' + (res.skipped ? ' وتُخطّيت ' + num(res.skipped) + ' مكررة' : ''));
  };
  reader.onerror = () => toast('تعذّر قراءة الملف');
  reader.readAsText(file);
}

function exportJSON() {
  try {
    const payload = buildBackupPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'islam-app-backup-' + todayKey() + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    S.settings.lastExportAt = new Date().toISOString();
    S.settings.backupDismissedAt = null;
    save();
    if ($('#sheet') && !$('#sheet').hidden) { setTimeout(openSettings, 260); }
    toast('تم تنزيل النسخة مع السجل والنسخ اليومية');
  } catch (e) { toast('تعذّر التصدير هنا'); }
}

function importJSONFile(file) {
  const reader = new FileReader();
  reader.onload = async () => {
    let data = null;
    try { data = JSON.parse(String(reader.result)); } catch (e) { toast('الملف ليس بصيغة JSON صحيحة'); return; }
    const res = await applyBackupPayload(data);
    if (!res.ok) {
      toast(res.reason === 'not-backup' ? 'الملف ليس نسخة احتياطية من التطبيق' : 'الملف غير صالح');
      return;
    }
    closeSheet(); render();
    toast('تم الاسترجاع: ' + num(res.archive) + ' عنصر في السجل و' + num(res.snapshots) + ' نسخة');
  };
  reader.onerror = () => toast('تعذّر قراءة الملف');
  reader.readAsText(file);
}

function refreshSavingsFooter(y) {
  const card = $('[data-sav-card]');
  if (!card) return;
  const total = savTotal(y);
  const goal = Number(S.settings.savingsGoal) || 0;
  const pct = goal ? clamp(Math.round(total / goal * 100), 0, 100) : 0;
  const bar = card.querySelector('.progress.gold > i');
  if (bar) bar.style.width = pct + '%';
  const chips = card.querySelectorAll('.chips .chip');
  if (chips[2]) chips[2].textContent = num(pct) + '٪';
  const bigs = card.querySelectorAll('.sav-total .big');
  if (bigs[0]) bigs[0].innerHTML = num(total) + '<small>' + esc(S.settings.currency) + '</small>';
  if (bigs[1]) bigs[1].textContent = num(Math.max(0, goal - total));
}

/* ---------------- events ---------------- */
function onClick(e) {
  const el = e.target.closest ? e.target.closest('[data-act]') : null;
  if (!el) return;
  const act = el.dataset.act;
  const id = el.dataset.id;
  switch (act) {
    case 'toggle-task': toggleTask(id); break;
    case 'pin-task': togglePin(id); break;
    case 'edit-task': openTaskSheet(id); break;
    case 'new-task': openTaskSheet(null); break;
    case 'quick-add': quickAdd(); break;
    case 'start-day': startDay(); break;
    case 'water-set': setWater(Number(el.dataset.n)); break;
    case 'water-inc': setWater((dayData(todayKey()).water || 0) + 1); break;
    case 'water-dec': setWater((dayData(todayKey()).water || 0) - 1); break;
    case 'filter': taskFilter = el.dataset.f; render(); break;
    case 'filter-area': taskArea = el.dataset.a; render(); break;
    case 'clear-search': taskQuery = ''; render(); break;
    case 'dismiss-backup': S.settings.backupDismissedAt = new Date().toISOString(); save(); render(); break;
    case 'open-archive': closeSheet(); go('archive'); break;
    case 'go': closeSheet(); go(el.dataset.route); break;
    case 'restore': restoreArchive(id); break;
    case 'snapshot-restore': restoreSnapshot(id); break;
    case 'snapshot-now': takeSnapshot('manual').then(() => { render(); toast('تم إنشاء نسخة اليوم'); }); break;
    case 'set-theme': setTheme(el.dataset.m); break;
    case 'q': goalQuarter = Number(el.dataset.q); render(); break;
    case 'new-goal': openGoalSheet(null); break;
    case 'edit-goal': openGoalSheet(id); break;
    case 'sav-year': {
      const cur = savViewYear || S.settings.savingsYear || new Date().getFullYear();
      savViewYear = cur + Number(el.dataset.d);
      S.settings.savingsYear = savViewYear; save(); render();
      break;
    }
    case 'del-weight': {
      const w = S.weights.find(x => x.id === id);
      if (!w || !confirm('نقل قياس ' + fmtDate(w.date, true) + ' إلى السجل؟')) return;
      archiveItem('weight', w);
      S.weights = S.weights.filter(x => x.id !== id); save(); render(); toast('نُقل إلى السجل');
      break;
    }
    case 'del-sess': {
      const sn = S.sessions.find(x => x.id === id);
      if (!sn || !confirm('نقل التمرين إلى السجل؟')) return;
      archiveItem('session', sn);
      S.sessions = S.sessions.filter(x => x.id !== id); save(); render(); toast('نُقل إلى السجل');
      break;
    }
    case 'set-pri': {
      currentPri = el.dataset.p;
      $$('#f-pri button').forEach(b => b.classList.toggle('on', b.dataset.p === currentPri));
      break;
    }
    case 'del-task': delTask(id); break;
    case 'del-goal': delGoal(id); break;
    case 'close-sheet': closeSheet(); break;
    case 'export': exportJSON(); break;
    case 'import': { const f = $('#import-file'); if (f) f.click(); break; }
    case 'import-tasks': { const f = $('#import-tasks-file'); if (f) f.click(); break; }
    case 'reset': {
      if (!confirm('سيتم استبدال بياناتك الحالية بالبيانات التجريبية. هل تريد المتابعة؟')) return;
      S = seedState(); save(); closeSheet(); render(); toast('تمت استعادة البيانات التجريبية');
      break;
    }
    case 'wipe': {
      if (!confirm('سيتم مسح المهام والأهداف والوزن والتمرين والتوفير والسجل والنسخ اليومية. لا رجعة في ذلك إلا من نسخة احتياطية. هل تريد المتابعة؟')) return;
      S = defaultState(); S.days[todayKey()] = { startedAt: null, water: 0, notes: '' };
      ARCHIVE = []; SNAPSHOTS = [];
      if (db) { idbClear('archive').catch(() => {}); idbClear('snapshots').catch(() => {}); }
      save(); closeSheet(); render(); toast('تم المسح — بداية جديدة');
      break;
    }
    case 'install': installApp(); break;
  }
}

function onInput(e) {
  const el = e.target;
  if (!el || !el.dataset) return;
  if (el.dataset.act === 'sav-input') {
    const y = Number(el.dataset.y);
    const i = Number(el.dataset.i);
    const arr = savYear(y);
    arr[i] = Math.max(0, parseArNum(el.value));
    save();
    let run = 0;
    $$('[data-run]').forEach(node => {
      const idx = Number(node.dataset.run);
      run += Number(savYear(y)[idx]) || 0;
      node.textContent = num(run);
    });
    refreshSavingsFooter(y);
  }
  if (el.id === 'task-search') {
    taskQuery = el.value;
    rerenderKeepFocus('task-search');
    return;
  }
  if (el.id === 'day-notes') {
    const d = dayData(todayKey());
    d.notes = el.value;
    save();
    const card = document.querySelector('.score-card');
    if (card) card.outerHTML = scoreCard(dayScore(todayKey()));
  }
}

function onSubmit(e) {
  const id = e.target.id;
  if (id === 'settings-form') {
    e.preventDefault();
    const wg = Math.round(Number($('#set-water').value));
    const wt = Number($('#set-weight').value);
    const sg = Number($('#set-savings').value);
    if (isFinite(wg) && wg >= 1 && wg <= 20) S.settings.waterGoal = wg;
    if (isFinite(wt) && wt >= 25 && wt <= 300) S.settings.weightTarget = Math.round(wt * 10) / 10;
    if (isFinite(sg) && sg >= 0) S.settings.savingsGoal = Math.round(sg);
    save(); closeSheet(); render(); toast('تم حفظ الأرقام');
    return;
  }
  if (id === 'task-form') { e.preventDefault(); saveTaskForm(); }
  if (id === 'goal-form') { e.preventDefault(); saveGoalForm(); }
  if (id === 'weight-form') {
    e.preventDefault();
    const kg = Number($('#w-kg').value);
    const date = $('#w-date').value || todayKey();
    if (!isFinite(kg) || kg < 25 || kg > 300) { toast('أدخل وزنًا بين ٢٥ و ٣٠٠'); return; }
    const val = Math.round(kg * 10) / 10;
    const ex = S.weights.find(w => w.date === date);
    if (ex) ex.kg = val; else S.weights.push({ id: uid(), date, kg: val });
    save(); render(); toast(ex ? 'تم تحديث قياس اليوم' : 'تم التسجيل');
  }
  if (id === 'sess-form') {
    e.preventDefault();
    const sel = $('#s-name').value;
    const other = ($('#s-other').value || '').trim();
    const name = sel === '__other' ? (other || 'تمرين') : sel;
    const minutes = Math.round(Number($('#s-min').value));
    const date = $('#s-date').value || todayKey();
    if (!isFinite(minutes) || minutes <= 0) { toast('أدخل عدد الدقائق'); return; }
    S.sessions.push({ id: uid(), date, name, minutes });
    save(); render(); toast('تم التسجيل — أحسنت');
  }
}

function onChange(e) {
  if (e.target && e.target.dataset && e.target.dataset.act === 'sav-input') {
    e.target.value = num(Math.max(0, parseArNum(e.target.value)));
  }
  if (e.target && e.target.id === 's-name') {
    const wrap = $('#s-other-wrap');
    if (wrap) wrap.style.display = e.target.value === '__other' ? 'block' : 'none';
  }
}

/* ---------------- PWA ---------------- */
let deferredPrompt = null;
function installApp() {
  if (!deferredPrompt) { toast('من المتصفح: مشاركة ← إضافة إلى الشاشة الرئيسية'); return; }
  deferredPrompt.prompt();
  deferredPrompt.userChoice.then(res => {
    if (res && res.outcome === 'accepted') {
      const b = $('#btn-install'); if (b) b.hidden = true;
      toast('تم التثبيت افتحه من الشاشة الرئيسية');
    }
    deferredPrompt = null;
  }).catch(() => { deferredPrompt = null; });
}

function bindEvents() {
  $('#tabbar').addEventListener('click', e => {
    const b = e.target.closest ? e.target.closest('.tab') : null;
    if (b) go(b.dataset.route);
  });
  $('#btn-settings').addEventListener('click', openSettings);
  $('#sheet-close').addEventListener('click', closeSheet);
  $('#backdrop').addEventListener('click', closeSheet);
  document.addEventListener('click', onClick);
  document.addEventListener('input', onInput);
  document.addEventListener('submit', onSubmit);
  document.addEventListener('change', onChange);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeSheet();
    if (e.key === 'Enter' && e.target && e.target.id === 'quick-task') { e.preventDefault(); quickAdd(); }
  });
  window.addEventListener('hashchange', () => {
    const r = routeFromHash();
    if (r !== route) { route = r; render(); window.scrollTo(0, 0); }
  });

  const fileInput = $('#import-file');
  if (fileInput) fileInput.addEventListener('change', e => {
    const f = e.target.files && e.target.files[0];
    if (f) importJSONFile(f);
    e.target.value = '';
  });
  const tasksInput = $('#import-tasks-file');
  if (tasksInput) tasksInput.addEventListener('change', e => {
    const f = e.target.files && e.target.files[0];
    if (f) importTasksFile(f);
    e.target.value = '';
  });

  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredPrompt = e;
    const b = $('#btn-install');
    if (b) b.hidden = false;
  });
  window.addEventListener('appinstalled', () => {
    const b = $('#btn-install'); if (b) b.hidden = true;
  });

  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onPref = () => { if (themeMode === 'system') { applyTheme(); render(); } };
    if (mq.addEventListener) mq.addEventListener('change', onPref);
    else if (mq.addListener) mq.addListener(onPref);
  }

  document.addEventListener('visibilitychange', () => { if (document.hidden) flushSave(); });
  window.addEventListener('pagehide', flushSave);
  window.addEventListener('beforeunload', flushSave);

  let rz = null;
  window.addEventListener('resize', () => {
    clearTimeout(rz);
    rz = setTimeout(() => {
      if (route === 'weight') { const c = $('#weight-chart'); if (c) drawWeightChart(c, false); }
      if (route === 'board') { const c = $('#weight-mini'); if (c) drawWeightChart(c, true); }
    }, 180);
  });

  setInterval(() => {
    if (todayKey() !== lastRenderDay) ensureDailySnapshot().then(() => render()).catch(() => render());
  }, 60000);
}

async function boot() {
  applyTheme();
  try { db = await openDB(); }
  catch (e) { console.warn('تعذّر فتح IndexedDB، سيُستخدم تخزين المتصفح', e); db = null; }
  try { S = await loadState(); }
  catch (e) { console.warn('تعذّر تحميل البيانات', e); S = seedState(); }
  await loadArchive();
  await loadSnapshots();
  await ensureDailySnapshot();
  route = routeFromHash();
  bindEvents();
  render();

  if ('serviceWorker' in navigator) {
    const reg = () => navigator.serviceWorker.register('sw.js').catch(err => console.warn('تعذّر تسجيل عامل الخدمة', err));
    if (document.readyState === 'complete') reg();
    else window.addEventListener('load', reg);
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
