'use strict';
/* ============================================================
   نظامي — سيستم حياتي ٢٠٢٧
   كل البيانات على الجهاز (localStorage) — مفيش أي نت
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
const DAYS = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
const DAYS_SHORT = ['حد', 'اتن', 'تل', 'أرب', 'خم', 'جم', 'سب'];
const WEEK_ORDER = [6, 0, 1, 2, 3, 4, 5]; /* السبت أول الأسبوع */

const AREAS = [
  { id: 'work', name: 'شغل', color: '#3E9CCF' },
  { id: 'health', name: 'صحة', color: '#2E9469' },
  { id: 'money', name: 'فلوس', color: '#C9A227' },
  { id: 'growth', name: 'تطوير', color: '#7A6BC0' },
  { id: 'home', name: 'بيت', color: '#C4761A' },
  { id: 'people', name: 'علاقات', color: '#BE4438' },
  { id: 'self', name: 'شخصي', color: '#14304A' }
];
const areaOf = id => AREAS.find(a => a.id === id) || AREAS[AREAS.length - 1];
const PRIS = [{ id: 'high', name: 'عالية' }, { id: 'med', name: 'متوسطة' }, { id: 'low', name: 'منخفضة' }];
const priRank = p => ({ high: 0, med: 1, low: 2 }[p] ?? 1);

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
  if (!key) return 'من غير تاريخ';
  const diff = dayDiff(todayKey(), key);
  const n = Math.abs(diff);
  const unit = n === 1 ? 'يوم' : (n === 2 ? 'يومين' : (n <= 10 ? 'أيام' : 'يوم'));
  const counted = n <= 2 ? '' : num(n) + ' ';
  if (diff === 0) return 'النهارده';
  if (diff === 1) return 'بكرة';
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

/* ---------------- state ---------------- */
const KEY = 'islam-life-v1';
let S = null;

function defaultState() {
  return {
    version: 1,
    settings: { name: 'إسلام', waterGoal: 8, savingsGoal: 500000, weightTarget: 88, currency: 'ج.م', savingsYear: new Date().getFullYear() },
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
    id: uid(), title, area, due, pri, done: !!done, pinned: false,
    notes: '', createdAt: new Date().toISOString(), doneAt: done ? new Date().toISOString() : null
  }, extra || {});

  st.tasks = [
    mk('ابعت تقرير الشغل الشهري', 'work', addDays(t, -2), 'high', false, { pinned: true }),
    mk('مكالمة مع د. أحمد عن التحاليل', 'health', addDays(t, -1), 'med', false),
    mk('حوّل ٥٠٠٠ جنيه للتوفير', 'money', t, 'high', false, { pinned: true }),
    mk('جيم — تمرين الدفع', 'health', t, 'med', false),
    mk('قراءة ٢٠ صفحة', 'growth', t, 'low', false),
    mk('راجع خطة الأسبوع', 'self', t, 'med', true),
    mk('ميتنج فريق التصميم', 'work', addDays(t, 1), 'med', false),
    mk('اشتري حاجات البيت', 'home', addDays(t, 2), 'low', false),
    mk('حدّث الـ CV', 'growth', addDays(t, 4), 'med', false),
    mk('عزومة عند ماما الجمعة', 'people', addDays(t, 3), 'low', false),
    mk('فاتورة النت', 'money', addDays(t, -3), 'high', true),
    mk('مشي ٣٠ دقيقة', 'health', addDays(t, -1), 'low', true)
  ];

  const waters = [6, 8, 5, 7, 4, 8, 6];
  for (let i = 7; i >= 1; i--) {
    const k = addDays(t, -i);
    st.days[k] = {
      startedAt: k + 'T08:20:00',
      water: waters[7 - i],
      notes: i === 3 ? 'يوم منتظم، الشغل خلص بدري.' : (i === 6 ? 'نوم متأخر شوية.' : '')
    };
  }
  st.days[t] = { startedAt: null, water: 2, notes: '' };

  st.goals = [
    { id: uid(), quarter: 1, title: 'توفير ١٢٥٬٠٠٠ جنيه', target: 125000, achieved: 38000, unit: 'ج.م', area: 'money' },
    { id: uid(), quarter: 1, title: 'كورس إنجليزي — ٤٠ ساعة', target: 40, achieved: 14, unit: 'ساعة', area: 'growth' },
    { id: uid(), quarter: 1, title: 'قراءة ٣ كتب', target: 3, achieved: 1, unit: 'كتاب', area: 'growth' },
    { id: uid(), quarter: 2, title: 'توفير ١٢٥٬٠٠٠ جنيه', target: 125000, achieved: 0, unit: 'ج.م', area: 'money' },
    { id: uid(), quarter: 2, title: 'شهادة AWS — ٦ موديولات', target: 6, achieved: 0, unit: 'موديول', area: 'growth' },
    { id: uid(), quarter: 2, title: '١٠٠ يوم تمرين', target: 100, achieved: 0, unit: 'يوم', area: 'health' },
    { id: uid(), quarter: 3, title: 'توفير ١٢٥٬٠٠٠ جنيه', target: 125000, achieved: 0, unit: 'ج.م', area: 'money' },
    { id: uid(), quarter: 3, title: 'مشروع سايد يطلع ١٠٬٠٠٠ جنيه', target: 10000, achieved: 0, unit: 'ج.م', area: 'work' },
    { id: uid(), quarter: 4, title: 'توفير ١٢٥٬٠٠٠ جنيه', target: 125000, achieved: 0, unit: 'ج.م', area: 'money' },
    { id: uid(), quarter: 4, title: 'رحلة بره مصر', target: 1, achieved: 0, unit: 'رحلة', area: 'self' }
  ];

  st.savings = {
    [new Date().getFullYear()]: [25000, 30000, 28000, 32000, 27000, 31000, 29000, 33000, 30000, 28000, 26000, 0],
    [new Date().getFullYear() + 1]: new Array(12).fill(0)
  };

  const wOffsets = [-49, -42, -35, -28, -21, -14, -10, -7, -4, -1];
  const wVals = [96.5, 96.2, 95.8, 95.5, 95.0, 94.6, 94.2, 93.9, 93.6, 93.4];
  st.weights = wOffsets.map((o, i) => ({ id: uid(), date: addDays(t, o), kg: wVals[i] }));

  st.plan = {
    6: { name: 'جيم — دفع', detail: 'صدر / كتف / ترايسبس', minutes: 45 },
    0: { name: 'كارديو', detail: 'مشي سريع + مشد بطن', minutes: 35 },
    1: { name: 'جيم — سحب', detail: 'ظهر / بايسبس', minutes: 45 },
    2: { name: 'راحة', detail: 'مشي خفيف أو إطالة', minutes: 20 },
    3: { name: 'جيم — رجل', detail: 'رجل كاملة', minutes: 45 },
    4: { name: 'HIIT', detail: '٢٠ دقيقة عالية الشدة', minutes: 20 },
    5: { name: 'راحة', detail: 'إطالة ونوم بدري', minutes: 0 }
  };

  st.sessions = [
    { id: uid(), date: addDays(t, -1), name: 'كارديو', minutes: 30 },
    { id: uid(), date: addDays(t, -2), name: 'جيم — دفع', minutes: 45 },
    { id: uid(), date: addDays(t, -4), name: 'جيم — رجل', minutes: 50 }
  ];
  return st;
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw);
      if (d && typeof d === 'object' && Array.isArray(d.tasks)) {
        const base = defaultState();
        return Object.assign(base, d, { settings: Object.assign(base.settings, d.settings || {}) });
      }
    }
  } catch (e) { console.warn('load failed', e); }
  const s = seedState();
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
  return s;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { toast('مش قادر أحفظ على الجهاز'); }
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
  if (list.length) comps.push({ label: 'مهام', ratio: done / list.length, w: 0.5, txt: num(done) + '/' + num(list.length) });
  const wg = S.settings.waterGoal || 8;
  comps.push({ label: 'مياه', ratio: clamp((d.water || 0) / wg, 0, 1), w: 0.25, txt: num(d.water || 0) + '/' + num(wg) });
  const mins = S.sessions.filter(s => s.date === key).reduce((a, s) => a + Number(s.minutes || 0), 0);
  comps.push({ label: 'تمرين', ratio: mins > 0 ? 1 : 0, w: 0.15, txt: mins ? num(mins) + ' د' : 'لسه' });
  comps.push({ label: 'ملاحظة', ratio: String(d.notes || '').trim() ? 1 : 0, w: 0.1, txt: String(d.notes || '').trim() ? 'كتبت' : 'لسه' });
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
  if (t.due) chips.push('<span class="chip ' + (overdue ? 'bad' : '') + '">' + (overdue ? '⏰ ' : '') + esc(fmtDue(t.due)) + '</span>');
  else chips.push('<span class="chip">من غير تاريخ</span>');
  if (t.pri === 'high') chips.push('<span class="chip warn">أولوية عالية</span>');
  return '' +
    '<div class="task ' + (t.done ? 'done' : '') + '">' +
      '<button class="check" type="button" data-act="toggle-task" data-id="' + t.id + '" aria-label="' + (t.done ? 'رجّع التاسك' : 'علّم كخلص') + '">' + SVG_CHECK + '</button>' +
      '<div class="task-row-tap" data-act="edit-task" data-id="' + t.id + '" role="button" tabindex="0">' +
        '<div class="t-main"><div class="t-title">' + esc(t.title) + '</div>' +
        '<div class="t-meta">' + chips.join('') + '</div></div>' +
      '</div>' +
      (opts.pin ? '<button class="pin ' + (t.pinned ? 'on' : '') + '" type="button" data-act="pin-task" data-id="' + t.id + '" aria-label="ثبّت كأولوية">' + SVG_STAR + '</button>' : '') +
    '</div>';
}

function waterCard(d) {
  const wg = S.settings.waterGoal || 8;
  const glasses = Array.from({ length: wg }, (_, i) =>
    '<button class="glass ' + (i < (d.water || 0) ? 'on' : '') + '" type="button" data-act="water-set" data-n="' + (i + 1) + '" aria-label="كوباية ' + (i + 1) + '">' +
    (i < (d.water || 0) ? '✓' : '') + '</button>').join('');
  return '' +
    '<div class="card">' +
      '<div class="card-head"><h2>الماية</h2><span class="hint">' + num(d.water || 0) + ' من ' + num(wg) + ' كوباية</span></div>' +
      '<div class="glasses">' + glasses + '</div>' +
      '<div class="inline-form">' +
        '<button class="btn btn-soft" style="flex:1" type="button" data-act="water-inc">+ زود كوباية</button>' +
        '<button class="btn btn-ghost btn-sm" type="button" data-act="water-dec" aria-label="قلل كوباية">−</button>' +
      '</div>' +
    '</div>';
}

function scoreCard(sc) {
  const msg = sc.score >= 80 ? 'يومك ماشي تمام، كمّل كده.' : sc.score >= 50 ? 'نص الطريق، باقي حاجات بسيطة.' : 'لسه في وقت تلحق النهارده.';
  const parts = sc.comps.map(c => '<span class="chip">' + c.label + ' · ' + c.txt + '</span>').join('');
  return '' +
    '<div class="card score-card">' +
      '<div class="ring" style="--p:' + sc.score + '"><b>' + num(sc.score) + '<i>٪</i></b></div>' +
      '<div class="score-body"><h3>سكور النهارده</h3><p>' + msg + '</p>' +
        '<div class="score-parts">' + parts + '</div>' +
      '</div>' +
    '</div>';
}

/* ---------------- view: اليوم ---------------- */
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
      '<div class="sub">' + (started ? 'بدأت يومك ' + timeLabel(d.startedAt) + ' — يلا نكمّل.' : 'لسه مابدأتش يومك. ابدأ وشوف سكورك.') + '</div>' +
      '<div class="hero-row">' +
        (started
          ? '<span class="started">' + SVG_CHECK + ' بداية اليوم اتسجلت</span>'
          : '<button class="btn btn-gold" type="button" data-act="start-day">ابدأ يومي</button>') +
        '<span class="started">سكور ' + num(sc.score) + '٪</span>' +
      '</div>' +
    '</section>';

  const priCard =
    '<div class="card">' +
      '<div class="card-head"><h2>أولويات النهارده</h2><span class="hint">' + num(pri.length) + ' من ٣</span></div>' +
      (pri.length
        ? pri.map(t => taskRow(t, { pin: true })).join('')
        : '<div class="empty"><span class="em">✓</span>مفيش حاجة مفتوحة — كل حاجة خلصت</div>') +
    '</div>';

  const checkCard =
    '<div class="card">' +
      '<div class="card-head"><h2>تاسكات النهارده</h2><span class="hint">' + num(doneToday) + ' خلصوا من ' + num(list.length) + '</span></div>' +
      '<div class="inline-form" style="margin-bottom:12px">' +
        '<input class="input" id="quick-task" type="text" placeholder="اكتب تاسك جديد…" autocomplete="off" enterkeyhint="done">' +
        '<button class="add-btn" type="button" data-act="quick-add" aria-label="ضيف التاسك">' + SVG_PLUS + '</button>' +
      '</div>' +
      (list.length
        ? list.map(t => taskRow(t, { pin: true })).join('')
        : '<div class="empty"><span class="em">📝</span>مفيش تاسكات للنهارده — ضيف واحد من فوق</div>') +
    '</div>';

  const notesCard =
    '<div class="card">' +
      '<div class="card-head"><h2>ملاحظات اليوم</h2><span class="hint">بتتحفظ لوحدها</span></div>' +
      '<textarea class="textarea" id="day-notes" placeholder="أي حاجة في دماغك… فضفض أو سجّل حاجة حصلت.">' + esc(d.notes || '') + '</textarea>' +
    '</div>';

  return hero + scoreCard(sc) + priCard + checkCard + waterCard(d) + notesCard;
}

/* ---------------- view: المهام ---------------- */
let taskFilter = 'all';
function bucketOf(t) {
  const tk = todayKey();
  if (t.done) return 'done';
  if (t.due && t.due < tk) return 'overdue';
  if (t.due === tk) return 'today';
  if (t.due) return 'later';
  return 'nodate';
}
const BUCKET_LABEL = { overdue: 'متأخر', today: 'النهارده', later: 'بعد كده', nodate: 'من غير تاريخ', done: 'خلصت' };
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
  const filters = [['all', 'الكل'], ['today', 'النهارده'], ['overdue', 'متأخر'], ['open', 'مفتوح'], ['done', 'خلص']];
  const filterBar = '<div class="filters">' + filters.map(f =>
    '<button class="filter ' + (taskFilter === f[0] ? 'on' : '') + '" type="button" data-act="filter" data-f="' + f[0] + '">' +
    f[1] + '<span class="n">' + num(counts[f[0]] || 0) + '</span></button>').join('') + '</div>';

  let list = all.slice();
  if (taskFilter === 'today') list = list.filter(t => t.due === tk && !t.done);
  else if (taskFilter === 'overdue') list = list.filter(t => !t.done && t.due && t.due < tk);
  else if (taskFilter === 'open') list = list.filter(t => !t.done);
  else if (taskFilter === 'done') list = list.filter(t => t.done);
  list = sortTasks(list);

  let html = '', last = null;
  list.forEach(t => {
    const b = bucketOf(t);
    if (b !== last) { html += '<div class="sec-title">' + BUCKET_LABEL[b] + '</div>'; last = b; }
    html += taskRow(t, { pin: true });
  });

  const head =
    '<div class="screen-head"><h1>المهام</h1><p>' + num(counts.open) + ' مفتوحة · ' + num(counts.overdue) + ' متأخرة · ' + num(counts.done) + ' خلصت</p></div>';

  const addBtn = '<button class="btn btn-primary btn-block" type="button" data-act="new-task">' + SVG_PLUS + ' تاسك جديد</button>';

  const body = list.length
    ? '<div class="card">' + html + '</div>'
    : '<div class="card"><div class="empty"><span class="em">🗂️</span>مفيش تاسكات في الفلتر ده</div></div>';

  return head + addBtn + filterBar + body;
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

  const head = '<div class="screen-head"><h1>الأهداف</h1><p>خطة ' + yearNum(GOALS_YEAR) + ' · ' + num(S.goals.length) + ' هدف · ' + num(doneCount) + ' خلصوا</p></div>';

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
        '<span>' + (rest > 0 ? 'باقي ' + num(rest) + ' ' + esc(g.unit || '') : 'خلص ✓') + '</span>' +
      '</div>' +
    '</div>';
  }).join('') : '<div class="empty"><span class="em">🎯</span>مفيش أهداف في الربع ده — ضيف واحد</div>';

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
          '<button type="button" data-act="sav-year" data-d="-1" aria-label="السنة اللي فاتت">‹</button>' +
          '<b>' + yearNum(y) + '</b>' +
          '<button type="button" data-act="sav-year" data-d="1" aria-label="السنة اللي جاية">›</button>' +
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
        '<div><div class="sav-run" style="text-align:right;font-size:11px">اتوفّر من ' + num(goalAmt) + '</div>' +
        '<div class="big">' + num(total) + '<small>' + esc(S.settings.currency) + '</small></div></div>' +
        '<div style="text-align:center"><div class="sav-run" style="font-size:11px">باقي</div>' +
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
    ctx.fillText('لسه مفيش قياسات — سجّل وزنك', W / 2, H / 2);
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
  const head = '<div class="screen-head"><h1>الوزن</h1><p>الهدف ' + num(S.settings.weightTarget) + ' كجم · ' + (data.length === 1 ? 'قياس واحد مسجّل' : num(data.length) + ' قياسات مسجّلة') + '</p></div>';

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
      '<div class="card-head"><h2>سجّل وزنك</h2></div>' +
      '<form id="weight-form" autocomplete="off">' +
        '<div class="row-2">' +
          '<label class="field"><span>الوزن (كجم)</span><input class="input" id="w-kg" type="number" inputmode="decimal" step="0.1" min="30" max="250" placeholder="93.4" required></label>' +
          '<label class="field"><span>التاريخ</span><input class="input" id="w-date" type="date" value="' + todayKey() + '" required></label>' +
        '</div>' +
        '<button class="btn btn-primary btn-block" type="submit" style="margin-top:10px">' + SVG_PLUS + ' احفظ القياس</button>' +
      '</form>' +
    '</div>';

  const list = data.slice().reverse().slice(0, 12).map(w => {
    const prev = data[data.indexOf(w) - 1];
    const diff = prev ? Number(w.kg) - Number(prev.kg) : 0;
    return '<div class="task">' +
      '<div class="t-main"><div class="t-title">' + fmtDate(w.date, true) + '</div>' +
      '<div class="t-meta"><span class="chip ' + (diff < 0 ? 'ok' : diff > 0 ? 'bad' : '') + '">' + (diff === 0 ? 'ثابت' : (diff > 0 ? '+' : '') + num(diff, 1) + ' كجم') + '</span></div></div>' +
      '<div class="wval">' + num(w.kg, 1) + ' <small style="font-size:10px;color:var(--navy-mute)">كجم</small></div>' +
      '<button class="pin" type="button" data-act="del-weight" data-id="' + w.id + '" aria-label="امسح القياس">' + SVG_TRASH + '</button>' +
    '</div>';
  }).join('');

  const listCard = '<div class="card"><div class="card-head"><h2>آخر القياسات</h2></div>' +
    (data.length ? '<div class="wlist">' + list + '</div>' : '<div class="empty"><span class="em">⚖️</span>ابدأ بأول قياس</div>') + '</div>';

  return head + stats + chartCard + form + listCard;
}

/* ---------------- view: التمرين ---------------- */
function viewWorkout() {
  const todayIdx = new Date().getDay();
  const days = weekDays();
  const mins = weekMinutes();
  const sess = weekSessions();
  const plan = S.plan[todayIdx] || { name: 'راحة', detail: '', minutes: 0 };

  const head = '<div class="screen-head"><h1>التمرين</h1><p>خطة الأسبوع · ' + num(mins) + ' دقيقة الأسبوع ده</p></div>';

  const planCard =
    '<div class="card">' +
      '<div class="card-head"><h2>خطة الأسبوع</h2><span class="hint">' + DAYS[todayIdx] + ' النهارده</span></div>' +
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
      '<div class="card-head"><h2>سجّل تمرين</h2></div>' +
      '<form id="sess-form" autocomplete="off">' +
        '<label class="field"><span>التمرين</span><select class="select" id="s-name">' +
          nameOptions.map(n => '<option value="' + esc(n) + '">' + esc(n) + '</option>').join('') +
          '<option value="__other">تمرين تاني…</option>' +
        '</select></label>' +
        '<div class="row-2" style="margin-top:10px">' +
          '<label class="field"><span>الدقايق</span><input class="input" id="s-min" type="number" inputmode="numeric" min="1" max="600" step="1" placeholder="45" required></label>' +
          '<label class="field"><span>التاريخ</span><input class="input" id="s-date" type="date" value="' + todayKey() + '" required></label>' +
        '</div>' +
        '<label class="field" id="s-other-wrap" style="display:none;margin-top:10px"><span>اسم التمرين</span><input class="input" id="s-other" type="text" placeholder="اكتب اسم التمرين"></label>' +
        '<button class="btn btn-primary btn-block" type="submit" style="margin-top:10px">' + SVG_PLUS + ' احفظ التمرين</button>' +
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
      '<button class="pin" type="button" data-act="del-sess" data-id="' + s.id + '" aria-label="امسح التمرين">' + SVG_TRASH + '</button>' +
    '</div>').join('');

  const weekCard =
    '<div class="card">' +
      '<div class="card-head"><h2>تمرين الأسبوع</h2><span class="hint">' + num(mins) + ' دقيقة · ' + num(sess.length) + ' سيشن</span></div>' +
      '<div class="wk-bars">' + bars + '</div>' +
      (sess.length ? '<div style="margin-top:12px">' + sessRows + '</div>' : '<div class="empty"><span class="em">🏋️</span>لسه مفيش تمرين مسجّل الأسبوع ده</div>') +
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

  const head = '<div class="screen-head"><h1>لوحة</h1><p>صورة سريعة لكل حاجة · ' + fmtDate(tk) + '</p></div>';

  const tile = (lbl, val, unit, sub, pct, color) =>
    '<div class="tile">' +
      '<div class="lbl" style="--c:' + (color || 'var(--sky-deep)') + '">' + lbl + '</div>' +
      '<div class="val">' + val + (unit ? '<small>' + unit + '</small>' : '') + '</div>' +
      (sub ? '<div class="sub">' + sub + '</div>' : '') +
      (pct != null ? '<div class="progress"><i style="width:' + clamp(pct, 0, 100) + '%"></i></div>' : '') +
    '</div>';

  const tiles = '<div class="tiles">' +
    tile('سكور النهارده', num(sc.score), '٪', 'من ١٠٠', sc.score, '#C9A227') +
    tile('مهام الأسبوع', num(wt.done) + '/' + num(wt.total), '', num(wt.pct) + '٪ خلصت', wt.pct, '#3E9CCF') +
    tile('الماية النهارده', num(d.water || 0) + '/' + num(wg), '', (d.water || 0) >= wg ? 'وصلت للهدف ✓' : (function () {
      const left = Math.max(0, wg - (d.water || 0));
      return 'باقي ' + (left === 1 ? 'كوباية' : (left === 2 ? 'كوبايتين' : (left <= 10 ? num(left) + ' كوبايات' : num(left) + ' كوباية')));
    })(), (d.water || 0) / wg * 100, '#7FC4E8') +
    tile('تمرين الأسبوع', num(mins), 'دقيقة', num(weekSessions().length) + ' سيشن', null, '#2E9469') +
    tile('الوزن', cur ? num(cur, 1) : '—', 'كجم', chg === null ? 'لسه مفيش تغيير' : (chg > 0 ? '+' : '') + num(chg, 1) + ' كجم من الأول', null, '#14304A') +
    tile('توفير ' + yearNum(y), num(savTot), '', num(savPct) + '٪ من ' + num(savGoal), savPct, '#C9A227') +
  '</div>';

  const scoreBars =
    '<div class="card">' +
      '<div class="card-head"><h2>سكور آخر ٧ أيام</h2><span class="hint">متوسط ' + num(Math.round(week.reduce((a, x) => a + x.score, 0) / week.length)) + '٪</span></div>' +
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
      '<div class="card-head"><h2>المهام المفتوحة حسب المساحة</h2><span class="hint">' + num(openTasks().length) + ' مفتوحة</span></div>' +
      (areaList.length ? areaList.map(a => {
        const ar = areaOf(a.k);
        return '<div class="hbar"><div class="h-top"><span><i class="dot" style="--c:' + ar.color + '"></i>' + esc(ar.name) + '</span><span>' + num(a.n) + '</span></div>' +
          '<div class="progress"><i style="width:' + Math.round(a.n / maxN * 100) + '%;background:' + ar.color + '"></i></div></div>';
      }).join('') : '<div class="empty">مفيش مهام مفتوحة</div>') +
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
      }).join('') : '<div class="empty">مفيش أهداف في الربع ده</div>') +
    '</div>';

  const foot = '<div class="foot-note">كل البيانات محفوظة على جهازك · نظامي ١٫٠</div>';

  return head + tiles + scoreBars + areaCard + weightCard + goalsCard + foot;
}

/* ---------------- router ---------------- */
const ROUTES = ['today', 'tasks', 'goals', 'weight', 'workout', 'board'];
const VIEWS = { today: viewToday, tasks: viewTasks, goals: viewGoals, weight: viewWeight, workout: viewWorkout, board: viewBoard };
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
  if (t.done) toast('تمام — اتعلّم كخلص ✓');
}
function togglePin(id) {
  const t = S.tasks.find(x => x.id === id);
  if (!t) return;
  const pinnedCount = S.tasks.filter(x => x.pinned && !x.done).length;
  if (!t.pinned && pinnedCount >= 3) { toast('٣ أولويات بالكتير — شيل واحدة الأول'); return; }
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
  toast('اتضاف للنهارده');
}
function startDay() {
  const d = dayData(todayKey());
  d.startedAt = new Date().toISOString();
  save(); render();
  toast('يلا بينا — يوم سعيد ☀️');
}
function setWater(n) {
  const d = dayData(todayKey());
  const wg = S.settings.waterGoal || 8;
  d.water = clamp(Math.round(n), 0, wg);
  save(); render();
  if (d.water >= wg) toast('وصلت الهدف — ٨ كوبايات ✓');
}

let currentPri = 'med';
let editingTaskId = null;
function openTaskSheet(id) {
  const t = id ? S.tasks.find(x => x.id === id) : null;
  editingTaskId = t ? t.id : null;
  currentPri = t ? (t.pri || 'med') : 'med';
  const areas = AREAS.map(a => '<option value="' + a.id + '"' + (t && t.area === a.id ? ' selected' : '') + '>' + a.name + '</option>').join('');
  const pris = PRIS.map(p => '<button type="button" class="' + (currentPri === p.id ? 'on' : '') + '" data-act="set-pri" data-p="' + p.id + '">' + p.name + '</button>').join('');
  openSheet(t ? 'تعديل التاسك' : 'تاسك جديد',
    '<form id="task-form" autocomplete="off">' +
      '<label class="field"><span>التاسك</span><input class="input" id="f-title" type="text" value="' + esc(t ? t.title : '') + '" placeholder="اكتب التاسك…" required></label>' +
      '<div class="row-2" style="margin-top:12px">' +
        '<label class="field"><span>المساحة</span><select class="select" id="f-area">' + areas + '</select></label>' +
        '<label class="field"><span>التاريخ</span><input class="input" id="f-due" type="date" value="' + (t && t.due ? t.due : todayKey()) + '"></label>' +
      '</div>' +
      '<div class="field" style="margin-top:12px"><span>الأولوية</span><div class="segmented" id="f-pri">' + pris + '</div></div>' +
      '<label class="field" style="margin-top:12px"><span>ملاحظات</span><textarea class="textarea" id="f-notes" placeholder="أي تفاصيل…">' + esc(t ? (t.notes || '') : '') + '</textarea></label>' +
      '<div class="sheet-actions" style="margin-top:14px">' +
        '<button class="btn btn-primary" type="submit">احفظ</button>' +
        (t ? '<button class="btn btn-danger" type="button" data-act="del-task" data-id="' + t.id + '">امسح</button>' : '') +
      '</div>' +
    '</form>');
  setTimeout(() => { const el = $('#f-title'); if (el) el.focus(); }, 340);
}
function saveTaskForm() {
  const title = ($('#f-title').value || '').trim();
  if (!title) { toast('اكتب اسم التاسك الأول'); return; }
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
    toast('اتعدّل');
  } else {
    S.tasks.unshift(Object.assign({ id: uid(), done: false, pinned: false, createdAt: new Date().toISOString(), doneAt: null }, data));
    toast('اتضاف');
  }
  save(); closeSheet(); render();
}
function delTask(id) {
  const t = S.tasks.find(x => x.id === id);
  if (!t) return;
  if (!confirm('تمسح التاسك: ' + t.title + '؟')) return;
  S.tasks = S.tasks.filter(x => x.id !== id);
  save(); closeSheet(); render(); toast('اتمسح');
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
        '<label class="field"><span>المساحة</span><select class="select" id="g-area">' + areas + '</select></label>' +
      '</div>' +
      '<div class="row-2" style="margin-top:12px">' +
        '<label class="field"><span>المستهدف</span><input class="input" id="g-target" type="number" inputmode="numeric" step="any" min="0" value="' + (g ? g.target : '') + '" placeholder="100" required></label>' +
        '<label class="field"><span>اللي اتحقق</span><input class="input" id="g-achieved" type="number" inputmode="numeric" step="any" min="0" value="' + (g ? g.achieved : 0) + '"></label>' +
      '</div>' +
      '<label class="field" style="margin-top:12px"><span>الوحدة</span><input class="input" id="g-unit" type="text" value="' + esc(g ? (g.unit || '') : '') + '" placeholder="ج.م / ساعة / كتاب"></label>' +
      '<div class="sheet-actions" style="margin-top:14px">' +
        '<button class="btn btn-primary" type="submit">احفظ</button>' +
        (g ? '<button class="btn btn-danger" type="button" data-act="del-goal" data-id="' + g.id + '">امسح</button>' : '') +
      '</div>' +
    '</form>');
  setTimeout(() => { const el = $('#g-title'); if (el) el.focus(); }, 340);
}
function saveGoalForm() {
  const title = ($('#g-title').value || '').trim();
  const target = Number($('#g-target').value);
  if (!title) { toast('اكتب اسم الهدف'); return; }
  if (!isFinite(target) || target <= 0) { toast('اكتب رقم المستهدف'); return; }
  const data = {
    title, quarter: Number($('#g-q').value) || 1, area: $('#g-area').value,
    target, achieved: Math.max(0, Number($('#g-achieved').value) || 0), unit: ($('#g-unit').value || '').trim()
  };
  if (editingGoalId) {
    const g = S.goals.find(x => x.id === editingGoalId);
    if (g) Object.assign(g, data);
    toast('اتعدّل');
  } else {
    S.goals.push(Object.assign({ id: uid() }, data));
    toast('اتضاف');
  }
  goalQuarter = data.quarter;
  save(); closeSheet(); render();
}
function delGoal(id) {
  const g = S.goals.find(x => x.id === id);
  if (!g || !confirm('تمسح الهدف: ' + g.title + '؟')) return;
  S.goals = S.goals.filter(x => x.id !== id);
  save(); closeSheet(); render(); toast('اتمسح');
}

/* ---------------- settings / data ---------------- */
function openSettings() {
  openSheet('الإعدادات',
    '<div class="card flat" style="padding:14px">' +
      '<div class="card-head" style="margin-bottom:10px"><h2>الأرقام الأساسية</h2></div>' +
      '<form id="settings-form" autocomplete="off">' +
        '<div class="row-2">' +
          '<label class="field"><span>هدف الماية (كوباية)</span><input class="input" id="set-water" type="number" inputmode="numeric" min="1" max="20" step="1" value="' + Number(S.settings.waterGoal || 8) + '"></label>' +
          '<label class="field"><span>وزن الهدف (كجم)</span><input class="input" id="set-weight" type="number" inputmode="decimal" min="30" max="250" step="0.1" value="' + Number(S.settings.weightTarget || 0) + '"></label>' +
        '</div>' +
        '<label class="field" style="margin-top:10px"><span>هدف التوفير في السنة (' + esc(S.settings.currency) + ')</span><input class="input" id="set-savings" type="number" inputmode="numeric" min="0" step="1000" value="' + Number(S.settings.savingsGoal || 0) + '"></label>' +
        '<button class="btn btn-primary btn-block" type="submit" style="margin-top:12px">احفظ الأرقام</button>' +
      '</form>' +
    '</div>' +
    '<div style="background:#fff;border:1px solid var(--line);border-radius:16px;padding:2px 14px">' +
      '<div class="set-row"><div><div class="s-t">نسخة احتياطية (تصدير)</div><div class="s-d">نزّل كل بياناتك في ملف JSON</div></div><button class="btn btn-soft btn-sm" type="button" data-act="export">تصدير</button></div>' +
      '<div class="set-row"><div><div class="s-t">استرجاع من ملف (استيراد)</div><div class="s-d">اختار ملف النسخة الاحتياطية</div></div><button class="btn btn-soft btn-sm" type="button" data-act="import">استيراد</button></div>' +
      '<div class="set-row"><div><div class="s-t">بيانات تجريبية</div><div class="s-d">يرجّع المثال اللي بدأنا بيه</div></div><button class="btn btn-ghost btn-sm" type="button" data-act="reset">استرجاع</button></div>' +
      '<div class="set-row"><div><div class="s-t">مسح كل البيانات</div><div class="s-d">يفضّي كل حاجة وتبدأ من الأول</div></div><button class="btn btn-danger btn-sm" type="button" data-act="wipe">مسح</button></div>' +
    '</div>' +
    '<div class="notice">' + SVG_INFO + '<div>البيانات كلها على جهازك في المتصفح — مفيش أي حاجة بتطلع على النت. خد نسخة احتياطية من وقت للتاني.</div></div>' +
    '<div class="foot-note">نظامي ١٫٠ · سيستم حياتي ' + yearNum(GOALS_YEAR) + '</div>');
}

function exportJSON() {
  try {
    const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'islam-app-backup-' + todayKey() + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    toast('النسخة نزلت على جهازك');
  } catch (e) { toast('التصدير مش شغال هنا'); }
}

function importJSONFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    let data = null;
    try { data = JSON.parse(String(reader.result)); } catch (e) { toast('الملف مش JSON صالح'); return; }
    if (!data || typeof data !== 'object' || !Array.isArray(data.tasks)) { toast('الملف مش نسخة من التطبيق'); return; }
    if (!confirm('هيتم استبدال البيانات الحالية بالملف ده. تمام؟')) return;
    const base = defaultState();
    S = Object.assign(base, data, { settings: Object.assign(base.settings, data.settings || {}) });
    save(); closeSheet(); render(); toast('تم استرجاع البيانات ✓');
  };
  reader.onerror = () => toast('مش قادر أقرا الملف');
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
      if (!confirm('تمسح القياس ده؟')) return;
      S.weights = S.weights.filter(w => w.id !== id); save(); render(); toast('اتمسح');
      break;
    }
    case 'del-sess': {
      if (!confirm('تمسح التمرين ده؟')) return;
      S.sessions = S.sessions.filter(s => s.id !== id); save(); render(); toast('اتمسح');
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
    case 'reset': {
      if (!confirm('هيرجع البيانات التجريبية ويستبدل اللي عندك. تمام؟')) return;
      S = seedState(); save(); closeSheet(); render(); toast('رجعت البيانات التجريبية');
      break;
    }
    case 'wipe': {
      if (!confirm('ده هيمسح كل التاسكات والأهداف والوزن والتوفير. مفيش رجوع إلا لو عندك نسخة احتياطية. تمام؟')) return;
      S = defaultState(); S.days[todayKey()] = { startedAt: null, water: 0, notes: '' };
      save(); closeSheet(); render(); toast('اتمسح — صفحة بيضا');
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
    save(); closeSheet(); render(); toast('اتحفظت الأرقام');
    return;
  }
  if (id === 'task-form') { e.preventDefault(); saveTaskForm(); }
  if (id === 'goal-form') { e.preventDefault(); saveGoalForm(); }
  if (id === 'weight-form') {
    e.preventDefault();
    const kg = Number($('#w-kg').value);
    const date = $('#w-date').value || todayKey();
    if (!isFinite(kg) || kg < 25 || kg > 300) { toast('اكتب وزن بين ٢٥ و ٣٠٠'); return; }
    const val = Math.round(kg * 10) / 10;
    const ex = S.weights.find(w => w.date === date);
    if (ex) ex.kg = val; else S.weights.push({ id: uid(), date, kg: val });
    save(); render(); toast(ex ? 'اتحدّث قياس اليوم' : 'اتسجّل ✓');
  }
  if (id === 'sess-form') {
    e.preventDefault();
    const sel = $('#s-name').value;
    const other = ($('#s-other').value || '').trim();
    const name = sel === '__other' ? (other || 'تمرين') : sel;
    const minutes = Math.round(Number($('#s-min').value));
    const date = $('#s-date').value || todayKey();
    if (!isFinite(minutes) || minutes <= 0) { toast('اكتب عدد الدقايق'); return; }
    S.sessions.push({ id: uid(), date, name, minutes });
    save(); render(); toast('اتسجّل — برافو 💪');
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
      toast('اتثبّت ✓ افتحه من الشاشة الرئيسية');
    }
    deferredPrompt = null;
  }).catch(() => { deferredPrompt = null; });
}

function init() {
  S = load();
  route = routeFromHash();
  render();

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

  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredPrompt = e;
    const b = $('#btn-install');
    if (b) b.hidden = false;
  });
  window.addEventListener('appinstalled', () => {
    const b = $('#btn-install'); if (b) b.hidden = true;
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(err => console.warn('SW register failed', err));
    });
  }

  let rz = null;
  window.addEventListener('resize', () => {
    clearTimeout(rz);
    rz = setTimeout(() => {
      if (route === 'weight') { const c = $('#weight-chart'); if (c) drawWeightChart(c, false); }
      if (route === 'board') { const c = $('#weight-mini'); if (c) drawWeightChart(c, true); }
    }, 180);
  });

  setInterval(() => { if (todayKey() !== lastRenderDay) render(); }, 60000);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
