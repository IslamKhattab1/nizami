/* ============================================================
   نظامي — نسخة احتياطية على GitHub (ريبو خاص)
   ملف مستقل: بيضيف كارت في الإعدادات، ويرفع نسخة بعد أي تعديل،
   ويسترجع آخر نسخة. التوكن بيتخزن على الجهاز بس ومش بيتبعت
   في النسخة نفسها ولا في أي مكان تاني غير GitHub.
   ============================================================ */
(function () {
  'use strict';

  var CFG_KEY = 'nizami-gh-backup';
  var DEFAULT_REPO = 'IslamKhattab1/nizami-backup';
  var DEFAULT_PATH = 'nizami-backup.json';
  var DEBOUNCE_MS = 10000;   /* بعد آخر تعديل */
  var MIN_GAP_MS = 60000;    /* أقل مدة بين نسختين تلقائيين */
  function minGap() { var c = cfg(); return Number(c.minGap) || MIN_GAP_MS; }

  function cfg() {
    try { return JSON.parse(localStorage.getItem(CFG_KEY) || '{}') || {}; }
    catch (e) { return {}; }
  }
  function setCfg(patch) {
    var c = Object.assign(cfg(), patch);
    try { localStorage.setItem(CFG_KEY, JSON.stringify(c)); } catch (e) {}
    paint();
    return c;
  }
  function ready() { var c = cfg(); return !!(c.token && c.repo); }
  function repoPath() { var c = cfg(); return String(c.repo || DEFAULT_REPO).trim(); }
  function filePath() { var c = cfg(); return String(c.path || DEFAULT_PATH).trim(); }
  function branch() { var c = cfg(); return String(c.branch || 'main').trim(); }
  function apiBase() { var c = cfg(); return String(c.apiBase || 'https://api.github.com'); }

  function api(path, opts) {
    opts = opts || {};
    var headers = Object.assign({
      'Accept': 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'Authorization': 'Bearer ' + cfg().token
    }, opts.headers || {});
    return fetch(apiBase() + path, Object.assign({}, opts, { headers: headers }));
  }

  function errText(status, fallback) {
    if (status === 401) return 'التوكن غير مقبول — اعمل واحد جديد';
    if (status === 403) return 'التوكن مالوش صلاحية كفاية (لازم Contents: Read and write)';
    if (status === 404) return 'الريبو مش موجود أو التوكن مش شايفه — اتأكد من الاسم والصلاحية';
    if (status === 409) return 'حصل تعارض في الرفع — جرّب تاني';
    if (status === 422) return 'الرفع اترفض (حجم الملف؟)';
    return fallback || ('فشل الاتصال بـ GitHub (' + status + ')');
  }

  function b64(str) {
    var bytes = new TextEncoder().encode(str);
    var bin = '';
    var chunk = 0x8000;
    for (var i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }
  function hash(str) {
    var h = 5381;
    for (var i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0;
    return h.toString(16) + ':' + str.length;
  }

  function ago(iso) {
    if (!iso) return '';
    var t = Date.parse(iso);
    if (isNaN(t)) return '';
    var m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return 'دلوقتي';
    if (m < 60) return 'قبل ' + num(m) + ' دقيقة';
    if (m < 1440) return 'قبل ' + num(Math.round(m / 60)) + ' ساعة';
    return 'قبل ' + num(Math.round(m / 1440)) + ' يوم';
  }

  function statusLine() {
    var c = cfg();
    if (!c.token || !c.repo) return 'مش مفعّلة — الصق التوكن واسم الريبو تحت';
    if (c.busy) return 'بيرفع على GitHub…';
    if (c.lastErr) return c.lastErr;
    if (c.pending) return navigator.onLine ? 'فيه تعديلات لسه بترفع' : 'مستنية النت عشان ترفع';
    if (c.lastOk) return 'آخر نسخة ' + ago(c.lastOk) + ' · ' + (c.repoChecked ? 'متأكد من الريبو ✓' : '');
    return 'جاهزة — اضغط «ارفع نسخة الآن»';
  }

  /* ---------- الرفع ---------- */
  var timer = null, busy = false, again = false;
  var CHECK_TTL_MS = 24 * 60 * 60 * 1000;  /* فحص الخصوصية صالح يوم واحد */
  var sessionPrivate = false;              /* اتأكدنا في الجلسة دي إن الريبو خاص */
  var checking = null;

  /* نتأكد إن الريبو لسه Private قبل أول رفعة في الجلسة.
     فحص واحد في اليوم (GET واحد)، ومحفوظ في الإعدادات. */
  function ensurePrivate() {
    var c = cfg();
    var at = Date.parse(c.checkedAt || '');
    if (c.repoChecked && !isNaN(at) && (Date.now() - at) < CHECK_TTL_MS) {
      sessionPrivate = true;
      return Promise.resolve(true);
    }
    var repo = repoPath();
    return api('/repos/' + repo, { method: 'GET' })
      .then(function (res) {
        if (!res.ok) return res.json().catch(function () { return {}; }).then(function (j) {
          throw new Error(errText(res.status, j && j.message));
        });
        return res.json();
      })
      .then(function (info) {
        if (!info || info.private !== true) {
          throw new Error('الريبو مش Private — الرفع وقف. خليه Private من إعدادات الريبو على GitHub وجرّب تاني');
        }
        setCfg({ repoChecked: true, checkedAt: new Date().toISOString(), repoFull: (info && info.full_name) || repo });
        sessionPrivate = true;
        return true;
      });
  }

  function touch() {
    if (!ready()) return;
    setCfg({ pending: true });
    clearTimeout(timer);
    timer = setTimeout(function () { push(false); }, DEBOUNCE_MS);
  }

  function push(manual) {
    if (!ready()) { if (manual) toast('الصق التوكن واسم الريبو الأول'); return Promise.resolve(false); }
    if (busy) { again = true; return Promise.resolve(false); }
    if (!navigator.onLine) {
      setCfg({ pending: true });
      if (manual) toast('مفيش نت — هرفع أول ما النت يرجع');
      return Promise.resolve(false);
    }
    var c = cfg();
    if (!manual && c.lastOk && (Date.now() - Date.parse(c.lastOk)) < minGap()) {
      /* قريب جدًا — نسيبها للدورة الجاية */
      clearTimeout(timer);
      timer = setTimeout(function () { push(false); }, minGap());
      return Promise.resolve(false);
    }

    /* قبل أول رفعة في الجلسة: نتأكد إن الريبو لسه خاص (فحص واحد في اليوم) */
    if (!sessionPrivate) {
      if (!checking) {
        checking = ensurePrivate().then(function (v) { checking = null; return v; },
          function (e) { checking = null; throw e; });
      }
      return checking.then(function () { return push(manual); })
        .catch(function (err) {
          /* مفيش رفع، ومفيش lastOk — الحالة تفضل ظاهرة في الكارت */
          setCfg({ busy: false, pending: true, lastErr: String((err && err.message) || err),
                   repoChecked: false, checkedAt: '' });
          if (manual) toast(String((err && err.message) || err));
          return false;
        });
    }

    busy = true;
    setCfg({ busy: true, lastErr: '' });
    var payload = buildBackupPayload();
    var text = JSON.stringify(payload);
    var h = hash(text);
    var repo = repoPath(), p = filePath(), br = branch();

    if (!manual && c.lastHash === h) {
      busy = false;
      setCfg({ busy: false, pending: false });
      return Promise.resolve(true);
    }

    return api('/repos/' + repo + '/contents/' + p + '?ref=' + encodeURIComponent(br), { method: 'GET' })
      .then(function (res) {
        if (res.status === 200) return res.json().then(function (j) { return j.sha; });
        if (res.status === 404) return null;
        return res.json().catch(function () { return {}; }).then(function (j) {
          throw new Error(errText(res.status, j && j.message));
        });
      })
      .then(function (sha) {
        var body = {
          message: 'نسخة نظامي — ' + new Date().toISOString(),
          content: b64(text),
          branch: br
        };
        if (sha) body.sha = sha;
        return api('/repos/' + repo + '/contents/' + p, { method: 'PUT', body: JSON.stringify(body) });
      })
      .then(function (res) {
        if (!res.ok) {
          return res.json().catch(function () { return {}; }).then(function (j) {
            throw new Error(errText(res.status, j && j.message));
          });
        }
        return res.json();
      })
      .then(function (out) {
        busy = false;
        setCfg({
          busy: false, pending: false, lastErr: '', lastOk: new Date().toISOString(),
          lastHash: h, lastSha: (out && out.commit && out.commit.sha) || '', repoChecked: true
        });
        if (manual) toast('اترفعت على GitHub ✓');
        return true;
      })
      .catch(function (err) {
        busy = false;
        setCfg({ busy: false, pending: true, lastErr: String((err && err.message) || err) });
        if (manual) toast('الرفع فشل — ' + ((err && err.message) || ''));
        return false;
      })
      .then(function (ok) {
        if (again) { again = false; setTimeout(function () { push(false); }, 500); }
        return ok;
      });
  }

  /* ---------- الاستعادة ---------- */
  function restore() {
    if (!ready()) { toast('الصق التوكن واسم الريبو الأول'); return; }
    var repo = repoPath(), p = filePath(), br = branch();
    if (!confirm('هجيب آخر نسخة من GitHub وأستبدل بيها اللي على الجهاز. تمام؟')) return;
    toast('بجيب النسخة من GitHub…');
    api('/repos/' + repo + '/contents/' + p + '?ref=' + encodeURIComponent(br), {
      headers: { 'Accept': 'application/vnd.github.raw' }
    })
      .then(function (res) {
        if (!res.ok) return res.json().catch(function () { return {}; }).then(function (j) {
          throw new Error(errText(res.status, j && j.message));
        });
        return res.text();
      })
      .then(function (text) {
        var data;
        try { data = JSON.parse(text); } catch (e) { throw new Error('الملف اللي على GitHub مش JSON صالح'); }
        return applyBackupPayload(data).then(function (out) {
          if (!out || !out.ok) throw new Error('الملف مش نسخة من التطبيق');
          setCfg({ pending: false, lastErr: '', lastOk: new Date().toISOString() });
          closeSheet();
          render();
          toast('تم الاسترجاع: ' + num(out.archive) + ' في السجل و' + num(out.snapshots) + ' نسخة يومية');
        });
      })
      .catch(function (err) { toast('الاسترجاع فشل — ' + ((err && err.message) || '')); });
  }

  /* ---------- اختبار الإعداد ---------- */
  function checkRepo(manual) {
    var repo = repoPath();
    return api('/repos/' + repo, { method: 'GET' })
      .then(function (res) {
        if (!res.ok) return res.json().catch(function () { return {}; }).then(function (j) {
          throw new Error(errText(res.status, j && j.message));
        });
        return res.json();
      })
      .then(function (info) {
        if (info && info.private === false) {
          throw new Error('الريبو ده Public — لازم يكون Private عشان بياناتك متبقاش مكشوفة');
        }
        setCfg({ repoChecked: true, lastErr: '', repoFull: (info && info.full_name) || repo });
        if (manual) toast('تمام — متصل بـ ' + ((info && info.full_name) || repo) + ' ✓');
        return true;
      })
      .catch(function (err) {
        setCfg({ repoChecked: false, lastErr: String((err && err.message) || err) });
        if (manual) toast(String((err && err.message) || err));
        return false;
      });
  }

  /* ---------- الواجهة ---------- */
  function cardHtml() {
    var c = cfg();
    var hasTok = !!c.token;
    return '' +
      '<div class="card flat" style="padding:14px" id="bk-card">' +
        '<div class="card-head" style="margin-bottom:6px"><h2>نسخة احتياطية على GitHub</h2></div>' +
        '<div class="s-d" id="bk-status" style="margin-bottom:10px">' + esc(statusLine()) + '</div>' +
        '<form id="bk-form" autocomplete="off">' +
          '<label class="field"><span>التوكن (fine-grained)</span>' +
            '<input class="input" id="bk-token" type="password" dir="ltr" spellcheck="false" placeholder="' +
            (hasTok ? 'محفوظ على الجهاز — سيبه فاضي لو مش عايز تغيّره' : 'github_pat_...') + '" value=""></label>' +
          '<label class="field" style="margin-top:10px"><span>الريبو (owner/name)</span>' +
            '<input class="input" id="bk-repo" type="text" dir="ltr" spellcheck="false" value="' + esc(repoPath()) + '"></label>' +
          '<button class="btn btn-primary btn-block" type="submit" style="margin-top:12px">احفظ واختبر</button>' +
        '</form>' +
        '<div style="display:flex;gap:8px;margin-top:10px">' +
          '<button class="btn btn-soft btn-sm" type="button" data-act="bk-push" style="flex:1">ارفع نسخة الآن</button>' +
          '<button class="btn btn-soft btn-sm" type="button" data-act="bk-restore" style="flex:1">استعادة من GitHub</button>' +
        '</div>' +
        '<div class="s-d" style="margin-top:10px">بيرفع لوحده بعد أي تعديل. التوكن محفوظ على جهازك بس، ومش بيتحط في النسخة اللي بتترفع.</div>' +
      '</div>';
  }

  function inject() {
    var body = document.getElementById('sheet-body');
    if (!body || document.getElementById('bk-card')) return;
    var anchor = body.querySelector('[data-act="export"]');
    if (!anchor) return;                      /* مش شاشة الإعدادات */
    var storageCard = anchor.closest('.card');
    if (!storageCard) return;
    storageCard.insertAdjacentHTML('afterend', cardHtml());
    paint();
  }

  function fixNotice() {
    if (!ready()) return;
    var notice = document.querySelector('#sheet-body .notice');
    if (!notice) return;
    var div = notice.querySelector('div:last-child');
    if (div && div.textContent.indexOf('لا يخرج شيء') >= 0) {
      div.textContent = 'البيانات محفوظة على جهازك. النسخة الاحتياطية بترفع نسخة لريبو GitHub خاص بحسابك بس — مفيش أي سيرفر تاني.';
    }
  }

  function paint() {
    var el = document.getElementById('bk-status');
    if (el) el.textContent = statusLine();
    var tok = document.getElementById('bk-token');
    if (tok) tok.placeholder = cfg().token ? 'محفوظ على الجهاز — سيبه فاضي لو مش عايز تغيّره' : 'github_pat_...';
    fixNotice();
  }

  function onSheetChange() {
    var body = document.getElementById('sheet-body');
    if (!body) return;
    if (body.querySelector('[data-act="export"]')) inject();
  }

  function wire() {
    document.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-act="bk-push"],[data-act="bk-restore"]') : null;
      if (!btn) return;
      e.preventDefault();
      if (btn.getAttribute('data-act') === 'bk-push') push(true);
      else restore();
    });
    document.addEventListener('submit', function (e) {
      if (!e.target || e.target.id !== 'bk-form') return;
      e.preventDefault();
      var tok = (document.getElementById('bk-token').value || '').trim();
      var rep = (document.getElementById('bk-repo').value || '').trim();
      if (tok && !/^github_pat_|^ghp_/.test(tok)) { toast('ده مش شكل توكن GitHub'); return; }
      if (!/^[\w.-]+\/[\w.-]+$/.test(rep)) { toast('اسم الريبو لازم يكون owner/name'); return; }
      var patch = { repo: rep };
      if (tok) patch.token = tok;
      if (rep !== String(cfg().repo || '').trim()) {
        /* ريبو تاني = فحص خصوصية جديد */
        patch.repoChecked = false; patch.checkedAt = '';
        sessionPrivate = false; checking = null;
      }
      setCfg(patch);
      if (!cfg().token) { toast('محتاج التوكن'); return; }
      var field = document.getElementById('bk-token');
      if (field) field.value = '';
      checkRepo(true).then(function (ok) { if (ok) push(true); });
    }, true);
  }

  function boot() {
    var body = document.getElementById('sheet-body');
    if (body) new MutationObserver(onSheetChange).observe(body, { childList: true });
    wire();
    /* رفع أي تعديلات معلّقة من الجلسة اللي فاتت */
    if (ready() && cfg().pending && navigator.onLine) setTimeout(function () { push(false); }, 2500);
    window.addEventListener('online', function () {
      if (ready() && cfg().pending) push(false);
    });
    window.addEventListener('beforeunload', function () {
      if (ready() && cfg().pending) { try { push(false); } catch (e) {} }
    });
    /* ربط الحفظ: أي save في التطبيق يعني فيه تعديل محتاج نسخة */
    if (typeof window.save === 'function') {
      var origSave = window.save;
      window.save = function () {
        var out = origSave.apply(this, arguments);
        touch();
        return out;
      };
    }
    paint();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  /* للاختبار والاستخدام من الكونسول */
  window.NizamiBackup = { push: push, restore: restore, check: checkRepo, cfg: cfg, status: statusLine };
})();
