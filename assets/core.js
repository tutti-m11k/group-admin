/* Core: escaping, icons, state, routing, event delegation, shared domain helpers. */
(function () {
  const T = window.T;
  const D = T.D;
  T.A = {};
  T.V = {};
  T.A.locale = function (v) { T.setLocale(v); };
  T.A.langMenu = function () { T.S.ui = T.S.ui || {}; T.S.ui.langOpen = !T.S.ui.langOpen; };
  T.A.cnavGo = function (v) {
    const nav = document.querySelector('.cnav');
    if (nav) nav.scrollBy({ left: (+v || 1) * 180, behavior: 'auto' });
    return false;
  };

  T.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  T.zl = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + T.t('z');

  const P = {
    cal: '<path d="M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4"/>',
    calx: '<path d="M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4M10 13l4 4M14 13l-4 4"/>',
    calplus: '<path d="M12 21H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5M3 10h18M8 3v4M16 3v4M18 15v6M15 18h6"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
    chatplus: '<path d="M12 20H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6M18 15v6M15 18h6"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    chev: '<path d="M9 5l7 7-7 7"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    shirt: '<path d="M8 3l4 3 4-3 5 4-3 3v11H6V10L3 7z"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    upload: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>',
    check: '<path d="M5 12l5 5 9-10"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    alert: '<path d="M12 3l10 18H2zM12 10v5M12 18v.5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    send: '<path d="M4 12l16-8-6 16-3-7z"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
    mail: '<path d="M4 6h16v12H4zM4 7l8 6 8-6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.6 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.6-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    logout: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.6-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5L20 16M20 20v-4h-4"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/>',
    eyeoff: '<path d="M3 3l18 18M10.6 6.1A9.7 9.7 0 0 1 12 6c5 0 9 6 9 6a17 17 0 0 1-3 3.6M6.6 6.6C4.3 8.1 3 12 3 12s4 6 9 6a9 9 0 0 0 4.4-1.2M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    megaphone: '<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1zM16 8a5 5 0 0 1 0 8M19 5a9 9 0 0 1 0 14"/>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
    bus: '<rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 11h16M8 21v-3M16 21v-3M8 14.5v.5M16 14.5v.5"/>',
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17v.5"/>',
    door: '<path d="M4 21h16M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17M14 12v.5"/>',
    coins: '<ellipse cx="9" cy="7" rx="6" ry="3"/><path d="M3 7v5c0 1.7 2.7 3 6 3s6-1.3 6-3V7M3 12v5c0 1.7 2.7 3 6 3 1.4 0 2.6-.2 3.6-.6M15 11.5c3.4 0 6 1.3 6 3v4c0 1.7-2.6 3-6 3"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    pulse: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5"/>',
    sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    route: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7"/>',
    play: '<path d="M7 4l13 8-13 8z"/>',
    sign: '<path d="M3 17c3-1 4-9 7-9 2 0 0 6 2 6s2-3 4-3 1 3 3 3M3 21h18"/>',
    filter: '<path d="M4 5h16l-6 7v6l-4 2v-8z"/>',
    swap: '<path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>'
  };
  T.ic = (n, cls) => '<svg class="ico' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (P[n] || P.info) + '</svg>';
  T.chev = () => '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true">' + P.chev + '</svg>';

  /* ---------- state ---------- */
  const KEY = 'tutti-demo-v4';
  const STATE_V = 6;
  T.migrateState = function (s) {
    if (!s || typeof s !== 'object') return null;
    const fresh = D.init();
    if (s.v !== 5 && s.v !== 6) return null;
    s.v = STATE_V;
    s.revision = Math.max(0, +s.revision || 0);
    s.updatedAt = s.updatedAt || Date.now();
    s.stageReady = s.stageReady && typeof s.stageReady === 'object' ? s.stageReady : {};
    s.availability = Array.isArray(s.availability) ? s.availability : JSON.parse(JSON.stringify(fresh.availability || []));
    s.rentalRequests = Array.isArray(s.rentalRequests) ? s.rentalRequests : [];
    s.officeInvites = Array.isArray(s.officeInvites) ? s.officeInvites : [];
    s.techIssues = Array.isArray(s.techIssues) ? s.techIssues : [];
    if (!('gcal' in s)) s.gcal = null;
    if (!s.appPay || typeof s.appPay !== 'object') s.appPay = { people: {}, institution: null, client: null };
    s.appPay.people = s.appPay.people || {};
    s.officeTasks = Array.isArray(s.officeTasks) ? s.officeTasks : [];
    s.offers = Array.isArray(s.offers) ? s.offers : fresh.offers;
    if (!s.p) s.p = JSON.parse(JSON.stringify(fresh.p));
    if (!s.p.pl) s.p.pl = JSON.parse(JSON.stringify(fresh.p.pl));
    if (!s.p.pl.lineups) s.p.pl.lineups = {};
    if (!s.p.pl.publishedSnap) s.p.pl.publishedSnap = null;
    if (!s.p.line) s.p.line = JSON.parse(JSON.stringify(fresh.p.line || { series: '', status: '', open: null, draft: null, assign: false, mode: 'random', seats: 'rotate', ask: null, data: {} }));
    if (!s.p.o) s.p.o = JSON.parse(JSON.stringify(fresh.p.o));
    if (s.p.o.tab === 'event') s.p.o.tab = 'braki';
    if (s.p.o.tab === 'offers') s.p.o.tab = 'angaze';
    if (!s.p.h) s.p.h = JSON.parse(JSON.stringify(fresh.p.h));
    if (!('series' in s.p.h)) s.p.h.series = '';
    if (!s.p.h.tab) s.p.h.tab = 'details';
    const have = {};
    (s.ev || []).forEach((e) => { have[e.id] = e; });
    (fresh.ev || []).forEach((e) => {
      if (!have[e.id]) s.ev.push(JSON.parse(JSON.stringify(e)));
      else if (e.series && !have[e.id].series) have[e.id].series = e.series;
    });
    if (!s.f) s.f = JSON.parse(JSON.stringify(fresh.f));
    if (!s.f.s) s.f.s = JSON.parse(JSON.stringify(fresh.f.s));
    if (!Array.isArray(s.f.s.extra)) s.f.s.extra = [];
    if (!Array.isArray(s.f.clientInq)) s.f.clientInq = [];
    /* Move transient stage-ready flags into persisted domain state once. */
    Object.keys(s.ui || {}).forEach((k) => {
      if (k.indexOf('ready') === 0 && s.ui[k]) {
        const id = k.slice(5);
        if (id && !s.stageReady[id]) s.stageReady[id] = { ready: true, by: 'migracja', at: T.t('dzi') };
      }
    });
    (s.techIssues || []).forEach((t) => { if (!t.status) t.status = 'open'; });
    (s.news || []).forEach((k) => {
      if (!Array.isArray(k.recipientIds)) k.recipientIds = [];
    });
    if (!(s.availability || []).some((a) => a.personId === 'tomasz.jaworek')) {
      s.availability.push(
        { id: 'av-tj-dec', personId: 'tomasz.jaworek', from: '2026-12-24', to: '2026-12-26', reason: T.t('niedost_pny_w_aplikacji') },
        { id: 'av-tj-jan', personId: 'tomasz.jaworek', from: '2027-01-05', to: '2027-01-09', reason: T.t('niedost_pny_w_aplikacji') }
      );
    }
    return s;
  };
  T.load = function () {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { s = null; }
    const fresh = D.init();
    fresh.v = STATE_V;
    T.S = T.migrateState(s) || fresh;
    T.S.ui = {};
    (T.S.news || []).forEach((k) => {
      if (!k.recipientIds || !k.recipientIds.length) T.snapNewsAudience(k);
    });
  };
  T.save = function () {
    try {
      const c = Object.assign({}, T.S, { ui: {}, v: STATE_V });
      let prev = null;
      try { prev = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { prev = null; }
      if (prev && typeof prev === 'object') {
        const a = Object.assign({}, prev, { revision: 0, updatedAt: 0, ui: {} });
        const b = Object.assign({}, c, { revision: 0, updatedAt: 0, ui: {} });
        if (JSON.stringify(a) === JSON.stringify(b)) {
          T.S.revision = Math.max(+T.S.revision || 0, +prev.revision || 0);
          return;
        }
      }
      T.S.revision = Math.max(+T.S.revision || 0, +(prev && prev.revision) || 0) + 1;
      T.S.updatedAt = Date.now();
      c.revision = T.S.revision;
      c.updatedAt = T.S.updatedAt;
      localStorage.setItem(KEY, JSON.stringify(c));
    } catch (e) { /* storage may be disabled */ }
  };
  T.applyRemoteState = function (raw) {
    let s = null;
    try { s = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { return false; }
    const next = T.migrateState(s);
    if (!next) return false;
    if ((+next.revision || 0) <= (+T.S.revision || 0)) return false;
    const ui = T.S.ui || {};
    T.S = next;
    T.S.ui = ui;
    return true;
  };
  T.A.reset = function () {
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    T.S = D.init(); T.S.v = STATE_V; T.S.ui = {};
    T.toast(T.t('demo_wr_ci_o_do_stanu_pocz_tkowego'));
  };
  T.get = (path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), T.S);
  T.set = function (path, val) {
    const ks = path.split('.'); const last = ks.pop();
    const o = ks.reduce((a, k) => (a[k] == null ? (a[k] = {}) : a[k]), T.S);
    o[last] = val;
  };

  /* ---------- routing ---------- */
  T.parse = function (h) {
    const p = String(h || '').replace(/^#?\/?/, '').split('/').filter(Boolean);
    return { area: p[0] || 'start', screen: p[1] || '', arg: p[2] || '', arg2: p[3] || '', path: p.join('/') };
  };
  T.route = () => T.parse(location.hash);
  /* Navigate: inside a scenario frame the frame keeps its own route, elsewhere the page hash changes. */
  T.go = function (target, el, keepUi) {
    const fr = el && el.closest ? el.closest('[data-frame]') : null;
    T._nav = true;
    if (keepUi && !fr && ('#/' + target) !== location.hash) T._keepUi = true;
    if (fr) { T.S.fr[fr.dataset.frame] = target; return; }
    if (('#/' + target) === location.hash) return;
    location.hash = '#/' + target;
  };
  /* Current route for a renderer: frame route when embedded, page route otherwise. */
  T.here = (ctx) => (ctx && ctx.frame ? T.parse(T.S.fr[ctx.frame]) : T.route());

  /* ---------- feedback ---------- */
  T.toast = function (msg, where) {
    const k = where === 'ph' ? 'pt' : 'toast';
    T.S.ui[k] = msg;
    clearTimeout(T['_t' + k]);
    T['_t' + k] = setTimeout(() => { T.S.ui[k] = null; T.render(); }, 3200);
  };
  T.push = function (n) {
    T.S.ui.push = n;
    clearTimeout(T._tpush);
    T._tpush = setTimeout(() => { T.S.ui.push = null; T.render(); }, 7000);
  };

  /* ---------- render ---------- */
  T.render = function () {
    T.syncHalls();
    T.syncPeople();
    T.syncSeed();
    T.expireHolds();
    const root = document.getElementById('root');
    const sk = {};
    root.querySelectorAll('[data-sk]').forEach((el) => { sk[el.dataset.sk] = el.scrollTop; });
    const cnav = root.querySelector('.cnav');
    const cnavLeft = cnav ? cnav.scrollLeft : 0;
    const ae = document.activeElement;
    const fid = ae && ae !== document.body ? ae.id : null;
    let sel = null;
    if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) { try { sel = [ae.selectionStart, ae.selectionEnd]; } catch (e) { sel = null; } }
    let html;
    try { html = T.view(); } catch (err) { console.error(err); html = '<div style="padding:24px"><h1>' + T.t('co_posz_o_nie_tak') + '</h1><p>' + T.esc(err.message) + '</p><button type="button" class="btn" data-a="reset">' + T.t('zresetuj_demo') + '</button></div>'; }
    root.innerHTML = html;
    root.querySelectorAll('[data-sk]').forEach((el) => { if (sk[el.dataset.sk] != null) el.scrollTop = sk[el.dataset.sk]; });
    const cnav2 = root.querySelector('.cnav');
    if (cnav2) cnav2.scrollLeft = cnavLeft;
    if (T.syncChrome) T.syncChrome();
    if (fid) {
      const el = document.getElementById(fid);
      if (el) {
        el.focus({ preventScroll: true });
        if (sel && sel[0] != null && el.setSelectionRange) { try { el.setSelectionRange(sel[0], sel[1]); } catch (e) { /* not a text field */ } }
      }
    }
    if (!T._applyingRemote) T.save();
  };

  /* Follow an anchor's own href: inside a scenario frame the frame changes, elsewhere the hash. */
  function follow(a) {
    const href = a.getAttribute('href');
    const fr = a.closest('[data-frame]');
    if (fr) { T.S.fr[fr.dataset.frame] = href.slice(2); return; }
    if (href && href !== location.hash) location.hash = href;
  }
  function hashLink(el) {
    return el && el.closest ? el.closest('a[href^="#/"]') : null;
  }
  function plainHashLink(el) {
    const a = hashLink(el);
    if (!a || a.closest('[data-frame]') || a.hasAttribute('data-a') || a.closest('[data-a]')) return null;
    return a;
  }
  function modifiedClick(e) {
    return e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;
  }
  function ensureHash(href) {
    if (!href || href === location.hash) return;
    location.hash = href;
  }
  /* If a plain #/ click is swallowed, still apply the hash after pointerup. */
  let pendingPlainHref = null;
  document.addEventListener('pointerdown', function (e) {
    if (modifiedClick(e)) { pendingPlainHref = null; return; }
    const a = plainHashLink(e.target);
    pendingPlainHref = a ? a.getAttribute('href') : null;
  }, true);
  document.addEventListener('pointerup', function (e) {
    const href = pendingPlainHref;
    pendingPlainHref = null;
    if (!href || modifiedClick(e)) return;
    setTimeout(function () { ensureHash(href); }, 0);
  }, true);
  document.addEventListener('click', function (e) {
    let closedLang = false;
    if (T.S && T.S.ui && T.S.ui.langOpen && !e.target.closest('.lang')) {
      T.S.ui.langOpen = false;
      closedLang = true;
    }
    const b = e.target.closest('[data-a]');
    const a = hashLink(e.target);
    if (b && !b.disabled && b.getAttribute('aria-disabled') !== 'true') {
      const fn = T.A[b.dataset.a];
      if (!fn) { console.warn('Unknown action', b.dataset.a); return; }
      T._nav = false;
      if (b.tagName === 'A' || a) e.preventDefault();
      let r;
      try { r = fn(b.dataset.v, b, e); } catch (err) { console.error(err); r = false; }
      if (a && !T._nav && r !== false) follow(a);
      if (a && !a.closest('[data-frame]') && r !== false) ensureHash(a.getAttribute('href'));
      if (r !== false || closedLang) T.render();
      return;
    }
    if (!a) { if (closedLang) T.render(); return; }
    if (a.closest('[data-frame]')) { e.preventDefault(); follow(a); T.render(); return; }
    /* Plain #/ links use native hash navigation; hashchange renders the view. */
    const href = a.getAttribute('href');
    setTimeout(function () { ensureHash(href); }, 0);
  });
  document.addEventListener('keydown', function (e) {
    const el = e.target;
    if ((e.key === 'Enter' || e.key === ' ') && el.matches && el.matches('[data-a]:not(button):not(a):not(input):not(select):not(textarea)')) { e.preventDefault(); el.click(); }
  });
  T.A.set = (v) => { const i = v.indexOf('|'); T.set(v.slice(0, i), v.slice(i + 1)); };
  document.addEventListener('input', function (e) {
    const el = e.target;
    if (!el.dataset || !el.dataset.m) return;
    T.set(el.dataset.m, el.type === 'checkbox' ? el.checked : el.value);
    if (el.dataset.live != null) T.render();
  });
  document.addEventListener('change', function (e) {
    const el = e.target;
    if (el.tagName === 'SELECT' && el.dataset.m) { T.set(el.dataset.m, el.value); T.render(); }
    else if (el.tagName === 'SELECT' && el.dataset.ac) { const fn = T.A[el.dataset.ac]; if (fn) { fn(el.value, el, e); T.render(); } }
  });
  document.addEventListener('keydown', function (e) {
    const el = e.target;
    if (e.key === 'Enter' && el.dataset && el.dataset.enter && !e.shiftKey) {
      e.preventDefault();
      const fn = T.A[el.dataset.enter];
      if (fn) { fn(el.value, el, e); T.render(); }
    }
    if (e.key === 'Escape' && T.S && T.S.ui && T.S.ui.langOpen) {
      T.S.ui.langOpen = false; T.render();
    }
    if (e.key === 'Escape' && T.S && T.S.ui && (T.S.ui.ps || T.S.ui.pm || T.S.ui.modal || T.S.ui.drawer)) {
      T.S.ui.ps = null; T.S.ui.pm = null; T.S.ui.modal = null; T.S.ui.drawer = null; T.render();
    }
  });

  /* ---------- shared domain helpers ---------- */
  T.ev = (id) => T.S.ev.find((e) => e.id === id);
  T.evTime = (e) => (e.end && e.kind !== 'koncert' && e.kind !== 'wyjazd' ? e.start + '–' + e.end : e.start);
  T.kind = (e) => D.KINDS[e.kind] || D.KINDS.proba;
  T.isTutti = (e) => !e.sections;
  T.absentOn = (pid, d) => T.S.abs.find((a) => a.who === pid && a.st !== 'anul' && a.st !== 'odr' && a.f <= d && a.t >= d);
  T.whoRec = function (id) {
    if (id && id.id) return id;
    const pers = Object.keys(D.PERS).map((k) => D.PERS[k]).find((x) => x.id === id);
    if (pers) return pers;
    const p = D.person(id);
    return Object.assign({ etat: !!p.etat, lead: p.pos === T.t('kierownik_sekcji') }, p);
  };
  /* Notification audience: a person id, 'etat', 'engaged' (etat plus booked freelancers), 'leads', 'sec:sk1', 'ev:e4'. */
  T.hears = function (p, to) {
    if (!p || !to) return false;
    if (to === p.id) return true;
    if (to === 'etat') return !!p.etat;
    if (to === 'engaged') return !!p.etat || T.S.offers.some((o) => o.who === p.id && o.st === 'signed');
    if (to === 'leads') return !!p.lead || D.person(p.id).pos === T.t('kierownik_sekcji');
    if (String(to).indexOf('sec:') === 0) return p.sec === to.slice(4);
    if (String(to).indexOf('ev:') === 0) { const e = T.ev(to.slice(3)); return !!(e && T.plays(p, e)); }
    return false;
  };
  T.newsAud = function (k) {
    if (k.aud) return k.aud;
    if (k.to === 'Skrzypce I') return 'sk1';
    if (k.to === 'Skrzypce II') return 'sk2';
    if (k.to === T.t('obsada_wyjazdu')) return 'wro';
    if (k.to === T.t('kierownicy_sekcji')) return 'leads';
    return 'all';
  };
  T.newsHits = function (p, k) {
    const aud = T.newsAud(k);
    if (aud === 'all') return T.hears(p, 'engaged');
    if (aud === 'wro') return T.hears(p, 'ev:e4');
    if (aud === 'leads' || aud === 'etat' || aud === 'engaged') return T.hears(p, aud);
    if (D.sec(aud).id === aud && D.SECTIONS.some((s) => s.id === aud)) return p.sec === aud;
    return T.hears(p, aud);
  };
  T.newsFor = function (p) {
    const who = T.whoRec(p);
    return T.S.news.filter((k) => !k.readBy[who.id] && T.newsHits(who, k));
  };
  T.newsUnread = (pid) => T.newsFor(pid);
  T.bioKey = (id) => String(id || '').replace(/\./g, '_');
  T.bioOf = function (id) {
    const k = T.bioKey(id);
    if (!T.S.bio || typeof T.S.bio.text === 'string') T.S.bio = {};
    if (!T.S.bio[k]) {
      const d = D.person(id), pers = Object.keys(D.PERS).map((x) => D.PERS[x]).find((x) => x.id === id) || {};
      T.S.bio[k] = { text: pers.bio || d.bio || '', instr: (d.instr || [pers.type || d.pos || '']).filter(Boolean).join(', '), edu: '' };
    }
    return T.S.bio[k];
  };
  T.seatBit = function (p) {
    const pul = D.deskOf(p.id);
    if (!pul) return '';
    const mate = D.deskMate(p.id);
    const desk = T.t('pulpit_stanowisko') + ' ' + pul;
    if (p.office) return D.sec(p.sec).name + ', ' + desk;
    if (p.lead) return desk;
    return desk + (mate ? T.t('z_osoba', { name: mate.n }) : '');
  };
  T.need = function (perm) {
    if (D.can(perm)) return true;
    T.toast(T.t('brak_uprawnie'));
    return false;
  };
  T.inviteLive = function (m) {
    if (!m || m.sentDay == null) return true;
    return D.TODAY <= m.sentDay + 14;
  };
  T.memberships = function (p) {
    const list = [{ id: 'fd', n: 'Filharmonia Demo' }];
    if (p && p.id === 'tomasz.jaworek') list.push({ id: 'tj', n: T.t('zesp_tomasza_jaworka') });
    return list;
  };
  T.instBar = function (p) {
    const ms = T.memberships(p || (T.me && T.me()));
    const cur = T.S.inst || 'fd';
    if (ms.length < 2) return '<p class="mut" style="margin:0;font-size:13px">Instytucja: ' + T.esc(ms[0].n) + '</p>';
    return '<div class="fld"><span class="lbl">' + T.t('instytucja') + '</span><div style="display:flex;gap:6px;flex-wrap:wrap">' + ms.map((m) => '<button type="button" class="chip' + (cur === m.id ? ' on' : '') + '" aria-pressed="' + (cur === m.id) + '" data-a="inst" data-v="' + m.id + '">' + T.esc(m.n) + '</button>').join('') + '</div></div>';
  };
  T.expireHolds = function () {
    (T.S.offers || []).forEach((o) => {
      if (o.st !== 'sent' || o.passed) return;
      const due = /^(\d{1,2})\s+(gru|Dec)/i.exec(o.due || '');
      if (!due || +due[1] >= D.TODAY) return;
      o.st = 'exp';
      o.passed = true;
      const next = D.PEOPLE.find((p) => p.sec === o.sec && p.etat && p.id !== o.who && !(T.S.offers || []).some((x) => x.who === p.id && x.evs.some((id) => o.evs.includes(id)) && x.st !== 'dec' && x.st !== 'exp'));
      if (next) T.S.offers.push({ id: 'on' + o.id, who: next.id, evs: o.evs.slice(), sec: o.sec, rate: o.rate, st: 'sent', sent: T.t('dzi'), due: (D.TODAY + 5) + ' gru', tpl: o.tpl, why: o.why, role: o.role, from: o.id });
      const who = D.person(o.who);
      T.officeTask({ key: 'exp-' + o.id, roles: ['inspektor', 'kadry'], title: T.t('termin_anga_u_min'), s: who.n + (next ? T.t('propozycja_posz_a_do') + next.n + '.' : T.t('brak_kolejnej_osoby')), act: 'goPanel', v: 'obsada', cta: T.t('obsada') });
    });
    ((T.S.f && T.S.f.clientInq) || []).forEach((q) => {
      if (q.st !== 'offer' || q.offerDay == null || D.TODAY <= q.offerDay + 7) return;
      q.st = 'exp';
      const r = T.S.f && T.S.f.r;
      if (r && r.inquiryId === q.id && r.st === 'offer') { r.st = 'none'; r.step = 'search'; }
      if (T.S.cl && T.S.cl.sent && T.S.cl.sent[q.band] && T.S.cl.sent[q.band].id === q.id) T.S.cl.sent[q.band].st = 'exp';
    });
    const g = T.S.gcal;
    if (!g || !g.twoWay || !g.personId) return;
    const person = D.PEOPLE.find((x) => x.id === g.personId);
    if (!person) return;
    (g.busy || []).forEach((b) => {
      (T.S.ev || []).forEach((e) => {
        if (+e.d !== +b.d || !T.plays(person, e)) return;
        T.officeTask({ key: 'gcal-' + person.id + '-' + e.id, roles: ['inspektor'], title: 'Kolizja z Kalendarzem Google', s: person.n + ' ma „' + b.title + '” w dniu: ' + e.title + ', ' + e.d + ' gru.', act: 'goPanel', v: 'harmonogram', cta: T.t('harmonogram') });
      });
    });
  };
  T.officeTask = function (t) {
    const list = T.S.officeTasks = T.S.officeTasks || [];
    if (t.key && list.some((x) => x.key === t.key && x.st !== 'done')) return;
    list.unshift(Object.assign({ id: 'ot' + Date.now().toString(36), st: 'open', cta: T.t('otw_rz') }, t));
  };
  T.closeTasks = function (pred) {
    const list = T.S.officeTasks = T.S.officeTasks || [];
    let n = 0;
    list.forEach((t) => {
      if (t.st === 'done') return;
      const ok = typeof pred === 'function' ? pred(t) : (t.key === pred || (typeof pred === 'string' && String(t.key || '').indexOf(pred) === 0));
      if (ok) { t.st = 'done'; n += 1; }
    });
    return n;
  };
  T.offerFor = (pid, evId, sts) => T.S.offers.find((o) => o.who === pid && o.evs.includes(evId) && (!sts || sts.includes(o.st)));
  T.offerById = (id) => (T.S.offers || []).find((o) => o.id === id) || null;
  T.offerOwned = (id, pid) => {
    const o = T.offerById(id);
    return o && o.who === (pid || (T.me && T.me().id)) ? o : null;
  };
  T.OFFER_FLOW = { sent: ['acc', 'dec'], acc: ['sign'], sign: ['signed'], signed: [], dec: [] };
  T.canOfferTrans = (o, to) => !!(o && (T.OFFER_FLOW[o.st] || []).includes(to));
  T.setOfferSt = function (o, to) {
    if (!T.canOfferTrans(o, to)) return false;
    o.st = to;
    return true;
  };
  /* Same programme and same tour scope: local concerts never mix with tour dates. */
  T.sameEngagementScope = function (a, b) {
    if (!a || !b || !T.isTutti(a) || !T.isTutti(b)) return false;
    if ((a.prog || '') !== (b.prog || '')) return false;
    return (a.tour || '') === (b.tour || '');
  };
  T.engagementEvents = function (anchor, gapsOnly, secId) {
    const list = (T.S.ev || []).filter((x) => x.d >= D.TODAY && T.sameEngagementScope(anchor, x));
    return list.filter((x) => {
      if (gapsOnly && secId) return T.cast(x, secId).gap > 0;
      return true;
    }).sort((a, b) => a.d - b.d || String(a.start || '').localeCompare(String(b.start || '')));
  };
  T.minutes = function (s) {
    const m = /^(\d{1,2}):(\d{2})/.exec(String(s || '').trim());
    return m ? (+m[1]) * 60 + (+m[2]) : null;
  };
  T.timeOverlap = function (aStart, aEnd, bStart, bEnd) {
    const a0 = T.minutes(aStart), a1 = T.minutes(aEnd), b0 = T.minutes(bStart), b1 = T.minutes(bEnd);
    if (a0 == null || a1 == null || b0 == null || b1 == null || a1 <= a0 || b1 <= b0) return false;
    return a0 < b1 && b0 < a1;
  };
  /* Demo day numbers: 1 = 2026-12-01, 32 = 2027-01-01. */
  T.dayToIso = function (d) {
    const n = +d;
    if (!Number.isFinite(n)) return '';
    if (n > 31) return '2027-01-' + String(n - 31).padStart(2, '0');
    if (n < 1) return '2026-11-' + String(n + 30).padStart(2, '0');
    return '2026-12-' + String(n).padStart(2, '0');
  };
  T.isoToDay = function (iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    if (!m) return null;
    const y = +m[1], mo = +m[2], d = +m[3];
    if (y === 2026 && mo === 12) return d;
    if (y === 2027 && mo === 1) return 31 + d;
    if (y === 2026 && mo === 11) return d - 30;
    return null;
  };
  T.eventDate = (e) => (e && e.iso) || T.dayToIso(e && e.d);
  T.ymdParts = function (isoOrMd) {
    const s = String(isoOrMd || '');
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
    if (m) return { y: +m[1], m: +m[2], d: +m[3] };
    m = /^(\d{1,2})-(\d{1,2})$/.exec(s);
    if (m) {
      const mo = +m[1], d = +m[2];
      return { y: mo === 1 ? 2027 : 2026, m: mo, d };
    }
    return null;
  };
  T.inDateRange = function (dayOrIso, from, to) {
    const iso = /^\d{4}-/.test(String(dayOrIso)) ? String(dayOrIso) : T.dayToIso(dayOrIso);
    if (!iso || !from || !to) return false;
    return iso >= from && iso <= to;
  };
  T.personBusy = function (personId, dayOrIso) {
    const iso = /^\d{4}-/.test(String(dayOrIso)) ? String(dayOrIso) : T.dayToIso(dayOrIso);
    const day = T.isoToDay(iso);
    const gig = (T.gigsOf(personId) || []).find((g) => T.dayToIso(g.d) === iso || +g.d === +day);
    if (gig) return (gig.kind === T.t('lub') ? T.t('lub_2') : 'Gala') + ' · ' + gig.with;
    const gcal = T.S.gcal;
    if (gcal && gcal.twoWay && gcal.personId === personId && (gcal.busy || []).some((b) => +b.d === +day || T.dayToIso(b.d) === iso)) return T.t('kalendarz_google');
    const av = (T.S.availability || []).find((a) => a.personId === personId && T.inDateRange(iso, a.from, a.to));
    return av ? (av.reason || T.t('niedost_pny')) : '';
  };
  /* App subscription. The institution fee covers employed staff. Guests and freelancers pay for their own account. Założenie: kwoty. */
  T.APP_PLANS = {
    person: { zl: 19, title: T.t('konto_wykonawcy'), text: T.t('go_i_wykonawca_spoza_etatu_p_ac_za_w_asne') },
    institution: { zl: 490, title: 'Filharmonia Demo', text: 'Panel biura oraz aplikacje ludzi na etacie, w biurze i w technice.' },
    client: { zl: 9, title: 'Konto organizatora', text: T.t('twoje_konto_do_szukania_wykonawc_w_i_sal') }
  };
  T.personRec = (id) => D.PEOPLE.find((p) => p.id === id) || Object.values(D.PERS).find((p) => p.id === id) || null;
  T.employedHere = (p) => !!(p && (p.etat || p.office || p.cat === 'tech'));
  T.appCovered = function (p) {
    const inst = T.appPayOf('institution');
    return !!(p && T.employedHere(p) && inst && inst.status === 'paid');
  };
  T.appReady = function (kind) {
    if (kind === 'institution' || kind === 'client') {
      const rec = T.appPayOf(kind);
      return !!(rec && rec.status === 'paid');
    }
    const p = T.me && T.me();
    if (T.appCovered(p)) return true;
    const rec = p && T.appPayOf('person', p.id);
    return !!(rec && rec.status === 'paid');
  };
  T.appPayOf = function (kind, personId) {
    const p = T.S.appPay || { people: {} };
    if (kind === 'person') return (p.people || {})[personId] || null;
    return p[kind] || null;
  };
  T.feeCard = function (kind, personId) {
    const plan = T.APP_PLANS[kind];
    const paid = T.appPayOf(kind, personId);
    const method = (T.S.ui.feeMethod || {})[kind] || 'blik';
    if (kind === 'person') {
      const who = T.personRec(personId) || (T.me && T.me());
      if (who && T.employedHere(who)) {
        if (T.appCovered(who)) return '<div class="note ok" style="display:flex;flex-direction:column;gap:4px"><b>' + T.ic('check') + ' Pokrywa Filharmonia Demo</b><span>' + T.t('etat_biuro_i_technika_nie_p_ac_osobnych_19') + '</span></div>';
        return '<div class="note" style="display:flex;flex-direction:column;gap:4px"><b>' + T.t('czeka_na_filharmoni') + '</b><span>' + T.t('to_konto_jest_na_etacie_albo_w_biurze_op_a') + '</span></div>';
      }
    }
    if (paid && paid.status === 'paid') {
      return '<div class="note ok" style="display:flex;flex-direction:column;gap:4px"><b>' + T.ic('check') + ' ' + T.t('aplikacja_op_acona') + '</b><span>' + T.zl(paid.amount) + ' brutto · ' + (paid.method === 'card' ? 'karta' : 'BLIK') + ' · ' + T.esc(paid.at) + (paid.by ? ' · ' + T.esc(paid.by) : '') + (paid.nip ? ' · faktura na NIP ' + T.esc(paid.nip) : T.t('faktura_brutto_nip_do_uzupe_nienia')) + '</span></div>';
    }
    const chip = (id, label) => '<button type="button" class="chip' + (method === id ? ' on' : '') + '" aria-pressed="' + (method === id) + '" data-a="feeMethod" data-v="' + kind + '|' + id + '">' + label + '</button>';
    const nip = (T.S.ui.feeNip || {})[kind] || '';
    return '<div style="display:flex;flex-direction:column;gap:12px"><div><b class="serif" style="font-size:28px">' + T.zl(plan.zl) + '</b><span class="mut"> / ' + T.t('miesi_c_2') + ' · brutto · ' + plan.title + '</span><p style="margin:6px 0 0;line-height:1.5">' + plan.text + '</p></div>'
      + '<div class="fld"><span class="lbl">' + T.t('metoda') + '</span><div style="display:flex;gap:6px">' + chip('blik', 'BLIK') + chip('card', 'Karta') + '</div></div>'
      + '<div class="fld"><label for="feeNip-' + kind + '">' + T.t('nip_na_fakturze') + '</label><input id="feeNip-' + kind + '" class="in" data-m="ui.feeNip.' + kind + '" value="' + T.esc(nip) + '" placeholder="np. 9541234567" inputmode="numeric"></div>'
      + '<p class="note" style="margin:0">' + T.t('p_atno_idzie_przez_bramk_tutti_dostaje_sta') + '</p>'
      + '<button type="button" class="btn" data-a="feePay" data-v="' + kind + '">' + T.ic('coins') + T.t('zap_a') + T.zl(plan.zl) + '</button></div>';
  };
  Object.assign(T.A, {
    inst: (v) => { T.S.inst = v === 'tj' ? 'tj' : 'fd'; },
    feeMethod: (v) => {
      const i = String(v).indexOf('|');
      T.S.ui.feeMethod = T.S.ui.feeMethod || {};
      T.S.ui.feeMethod[v.slice(0, i)] = v.slice(i + 1);
    },
    feePay: (kind) => {
      const plan = T.APP_PLANS[kind];
      if (!plan) return;
      const personId = kind === 'person' ? T.me().id : null;
      if (kind === 'person' && T.employedHere(T.me())) { T.toast(T.appCovered(T.me()) ? 'To konto pokrywa filharmonia.' : T.t('op_at_za_to_konto_wnosi_filharmonia_w_admi'), 'ph'); return; }
      if (T.appPayOf(kind, personId)) { T.toast(T.t('ta_op_ata_jest_ju_pobrana')); return; }
      const method = (T.S.ui.feeMethod || {})[kind] || 'blik';
      const nip = String(((T.S.ui.feeNip || {})[kind] || '')).trim();
      const rec = { status: 'paid', method, amount: plan.zl, at: T.t('dzi_2') + D.NOW, by: kind === 'institution' ? (T.Pn && T.Pn.role ? T.Pn.role().n : 'biuro') : (T.me ? T.me().n : ''), nip };
      T.S.appPay = T.S.appPay || { people: {}, institution: null, client: null };
      T.S.appPay.people = T.S.appPay.people || {};
      if (kind === 'person') T.S.appPay.people[personId] = rec;
      else T.S.appPay[kind] = rec;
      const area = T.route().area;
      T.toast(T.t('op_ata_za_aplikacj_pobrana') + T.zl(plan.zl) + (nip ? '. Faktura na NIP ' + nip + '.' : '.'), area === 'app' || area === 'klient' ? 'ph' : undefined);
    }
  });
  T.stageReadyOf = (id) => ((T.S.stageReady || {})[id] || null);
  T.setStageReady = function (id, ready, by) {
    if (!id) return null;
    T.S.stageReady = T.S.stageReady || {};
    if (!ready) { delete T.S.stageReady[id]; return null; }
    return (T.S.stageReady[id] = { ready: true, by: by || (T.me && T.me().n) || 'technik', at: T.t('dzi_2') + D.NOW });
  };
  /* Cast membership for etat / signed freelancers. Access expiry is checked separately. */
  T.assignedTo = function (p, e) {
    if (!p || !e) return false;
    if (p.evf) return p.evf(e);
    if (T.offerFor(p.id, e.id, ['signed'])) return true;
    if (!p.etat) return false;
    if (!e.sections) return true;
    return e.sections.includes(p.sec);
  };
  /* Does person `p` currently access event materials? Freelancer tour access expires after until. */
  T.plays = function (p, e) {
    if (p && p.office && p.plays === false) return false;
    if (!T.assignedTo(p, e)) return false;
    if (p.office || p.etat) return true;
    if (e.tour) {
      const acc = T.tourAccess(p);
      return !!(acc && acc.active);
    }
    return true;
  };
  T.hasEventAccess = function (p, e) {
    if (!p || !e) return false;
    if (p.office) return true;
    return T.plays(p, e);
  };
  /* Cast numbers for a tutti event, per section. */
  T.cast = function (e, secId) {
    const sec = D.sec(secId);
    const need = e.sections ? (e.sections.includes(secId) ? sec.target : 0) : sec.target;
    const members = D.PEOPLE.filter((p) => p.sec === secId);
    const absent = members.filter((p) => T.absentOn(p.id, e.d));
    const extra = T.S.offers.filter((o) => o.sec === secId && o.evs.includes(e.id) && ['acc', 'sign', 'signed'].includes(o.st));
    const pending = T.S.offers.filter((o) => o.sec === secId && o.evs.includes(e.id) && o.st === 'sent');
    const have = members.length - absent.length + extra.length;
    return { need, have, members, absent, extra, pending, gap: Math.max(0, need - have), vacant: Math.max(0, sec.target - members.length) };
  };
  T.castTotal = function (e) {
    let need = 0, have = 0, gaps = [];
    D.SECTIONS.forEach((s) => { const c = T.cast(e, s.id); need += c.need; have += Math.min(c.have, c.need); if (c.gap) gaps.push({ sec: s, gap: c.gap, c }); });
    return { need, have, gaps };
  };
  T.badgeMail = (o) => (o.mail ? ' <span class="b">' + T.ic('mail') + ' mailem, brak konta</span>' : '');
  T.btn = (label, act, v, cls, extra) => '<button type="button" class="btn ' + (cls || '') + '" data-a="' + act + '"' + (v != null ? ' data-v="' + T.esc(v) + '"' : '') + (extra || '') + '>' + label + '</button>';
  T.badgeFor = function (st) {
    return {
      zgl: '<span class="b v">' + T.t('zg_oszona') + '</span>', uzup: '<span class="b wn">' + T.t('do_uzupe_nienia_2') + '</span>', odr: '<span class="b">' + T.t('odrzucona_przez_kadry') + '</span>', ok: '<span class="b ok">' + T.t('przyj_ta_przez_kadry') + '</span>', anul: '<span class="b">' + T.t('anulowana') + '</span>',
      sent: '<span class="b wn">' + T.t('czeka_na_odpowied') + '</span>', acc: '<span class="b v">' + T.t('przyj_ta_umowa_w_przygotowaniu') + '</span>', sign: '<span class="b vv">' + T.t('umowa_do_podpisu') + '</span>', signed: '<span class="b ok">' + T.t('umowa_podpisana') + '</span>', dec: '<span class="b">' + T.t('odrzucona') + '</span>', exp: '<span class="b">' + T.t('termin_min') + '</span>'
    }[st] || '';
  };
  /* Halls added in the panel live in state; merge them into the hall dictionary before each render. */
  T.syncSeed = function () {
    const S = T.S;
    if (!S || !S.offers) return;
    (D.SEED_OFFERS || []).forEach((o) => { if (!S.offers.some((x) => x.id === o.id)) S.offers.push(JSON.parse(JSON.stringify(o))); });
    const o2 = S.offers.find((o) => o.id === 'o2'), o6 = S.offers.find((o) => o.id === 'o6');
    if (o2 && o6 && o6.st === 'signed' && o2.st === 'sent' && o2.evs.includes('e8')) o2.evs = o2.evs.filter((id) => id !== 'e8');
    const chats = S.chat && S.chat.list;
    if (D.TOUR && (!S.tour || S.tour.seed !== D.TOUR.seed)) {
      S.tour = JSON.parse(JSON.stringify(D.TOUR));
      ['e20', 'e21'].forEach((id) => { const i = S.ev ? S.ev.findIndex((e) => e.id === id) : -1; if (i >= 0) S.ev.splice(i, 1); });
      const ch = chats && chats.find((c) => c.id === 'tr1');
      if (ch) { ch.name = T.t('trasa_styczniowa'); ch.meta = T.t('k_5_koncert_w_7_11_sty'); ch.ev = 'tc1'; ch.rule = T.t('czat_trasy_obejmuje_pr_by_na_miejscu_przej'); }
    }
    (D.EVENTS || []).forEach((e) => { if (S.ev && !S.ev.some((x) => x.id === e.id)) S.ev.push(JSON.parse(JSON.stringify(e))); });
    if (chats && !chats.some((c) => c.id === 'tr1')) chats.push({ id: 'tr1', name: T.t('trasa_styczniowa'), kind: 'ev', meta: T.t('k_5_koncert_w_7_11_sty'), count: 62, unread: 0, ev: 'tc1', rule: T.t('czat_trasy_obejmuje_pr_by_na_miejscu_przej') });
  };
  T.tour = () => (T.S && T.S.tour) || D.TOUR;
  T.spanMin = function (a, b) {
    const to = (s) => { const m = /^(\d{1,2}):(\d{2})/.exec(s || ''); return m ? (+m[1]) * 60 + (+m[2]) : null; };
    const x = to(a), y = to(b);
    if (x == null || y == null || y <= x) return null;
    return y - x;
  };
  T.spanLabel = function (min) {
    if (min == null) return '';
    const h = Math.floor(min / 60), m = min % 60;
    if (!h) return m + ' min';
    if (!m) return h + ' godz.';
    return h + ' godz. ' + m + ' min';
  };
  T.tourRide = (leg) => (leg ? T.spanLabel(T.spanMin(leg.depart, leg.arrive)) : '');
  T.stayTail = (s, fb) => { const m = String(s || '').match(/(od|do)\s+\d{1,2}:\d{2}/); return m ? m[0] : fb; };
  T.stayLine = (d, tail) => (d > 31 ? (d - 31) + ' ' + T.t('stycznia') : d + ' ' + T.t('grudnia')) + (tail ? ' ' + tail : '');
  /* When the day of a hotel night moves, keep the clock and rewrite the date. */
  T.shiftStay = function (leg, prevD) {
    if (!leg || !leg.hotel || +leg.d === +prevD) return;
    leg.inn = T.stayLine(+leg.d, T.stayTail(leg.inn, 'od 14:00'));
    leg.out = T.stayLine(+leg.d + 1, T.stayTail(leg.out, 'do 8:00'));
  };
  T.tourClock = function (leg) {
    if (!leg) return [];
    const bits = [];
    if (leg.pause && leg.pause.on) bits.push({ at: leg.pause.at || '', text: 'Przerwa ' + (leg.pause.min || '?') + ' min' + (leg.pause.text ? '. ' + leg.pause.text : '') });
    (leg.marks || []).forEach((m) => { if ((m.text || '').trim()) bits.push({ at: m.at || '', text: m.text }); });
    return bits.sort((a, b) => String(a.at).localeCompare(String(b.at)));
  };
  T.tourSpan = function (tr) {
    const legs = (tr && tr.legs) || [];
    if (!legs.length) return;
    const concerts = legs.filter((l) => l.kind === 'wyjazd').map((l) => +l.d);
    if (concerts.length) { tr.last = Math.max.apply(null, concerts); tr.accessTo = tr.last + 1; }
    tr.from = Math.min.apply(null, legs.map((l) => +l.d));
    tr.to = Math.max.apply(null, legs.map((l) => +l.d));
  };
  /* Signed extra on this tour: app through the day after their last concert. */
  T.tourAccess = function (p) {
    const tr = T.tour();
    if (!tr || !p || p.etat) return null;
    const ids = (tr.legs || []).map((l) => l.ev).filter(Boolean);
    const o = (T.S.offers || []).find((x) => x.who === p.id && x.st === 'signed' && (x.evs || []).some((id) => ids.indexOf(id) >= 0));
    if (!o) return null;
    const days = o.evs.map((id) => T.ev(id)).filter((e) => e && ids.indexOf(e.id) >= 0).map((e) => +e.d);
    const last = days.length ? Math.max.apply(null, days) : tr.last;
    const until = last + 1;
    return { until, name: tr.name, active: D.TODAY <= until, offer: o };
  };
  T.canTour = () => D.can('harm') || D.can('admin');
  T.legByEv = (id) => { const t = T.tour(); return t && (t.legs || []).find((l) => l.ev === id); };
  T.etap = (n) => (n ? '<span class="b et" title="' + T.t('etap_n', { n: n }) + ' ' + T.t('wdro_enia') + '">E' + n + '</span>' : '');
  T.syncChrome = function () {
    const box = document.querySelector('.cnav-box');
    const nav = box && box.querySelector('.cnav');
    if (!box || !nav) return;
    const mark = function () {
      const max = nav.scrollWidth - nav.clientWidth;
      box.classList.toggle('can-left', nav.scrollLeft > 2);
      box.classList.toggle('can-right', max > 2 && nav.scrollLeft < max - 2);
    };
    if (!nav._cnavBound) {
      nav._cnavBound = true;
      nav.addEventListener('scroll', mark, { passive: true });
    }
    mark();
  };
  T.stageOf = function (path) {
    const p = String(path || '').replace(/^#\//, '');
    const keys = Object.keys(D.ETAP || {}).sort((a, b) => b.length - a.length);
    const hit = keys.find((k) => p === k || p.indexOf(k + '/') === 0);
    return hit ? D.ETAP[hit] : 0;
  };
  T.onTour = function (p) {
    const t = T.tour();
    if (!t || !p) return false;
    return (t.legs || []).some((leg) => leg.ev && T.plays(p, T.ev(leg.ev) || { id: leg.ev, kind: 'wyjazd', prog: 'sw' }));
  };
  T.gigsOf = (id) => (D.GIGS || []).filter((g) => g.who === id);
  T.bandGigs = (band) => (D.GIGS || []).filter((g) => g.band === band || (band === 'tj' && g.who === 'tomasz.jaworek'));
  /* Day is taken by a private gig or by a persisted availability block. */
  T.blockOn = function (id, d) {
    return T.personBusy(id, d);
  };
  T.newsRecipients = function (k) {
    if (!k) return [];
    if (Array.isArray(k.recipientIds) && k.recipientIds.length) return k.recipientIds.slice();
    const people = (D.PEOPLE || []).concat((D.FREE || []).map((f) => Object.assign({ etat: false }, D.person(f.id) || f)));
    const ids = [];
    people.forEach((p) => {
      const who = T.whoRec(p.id || p);
      if (T.newsHits(who, k) && ids.indexOf(who.id) < 0) ids.push(who.id);
    });
    /* Also include signed freelancers referenced by offers when audience is engaged/all. */
    (T.S.offers || []).forEach((o) => {
      if (o.st !== 'signed') return;
      const who = T.whoRec(o.who);
      if (T.newsHits(who, k) && ids.indexOf(who.id) < 0) ids.push(who.id);
    });
    return ids;
  };
  T.snapNewsAudience = function (k) {
    k.recipientIds = T.newsRecipients(Object.assign({}, k, { recipientIds: null }));
    k.n = k.recipientIds.length;
    k.read = Object.keys(k.readBy || {}).filter((id) => k.recipientIds.includes(id)).length;
    return k;
  };
  T.mails = () => (T.S.mails || []).concat([D.MAIL0]);
  T.recordMail = function (m) {
    const id = 'ml' + Date.now().toString(36);
    (T.S.mails = T.S.mails || []).unshift(Object.assign({ id, at: T.t('dzi_2') + D.NOW, sentDay: D.TODAY, noAccount: true }, m));
    T.S.ui.mailSel = id;
    return id;
  };
  T.syncPeople = function () {
    (T.S && T.S.staffAdded || []).forEach((p) => { if (!D.PEOPLE.some((x) => x.id === p.id)) D.PEOPLE.push(p); });
    const moved = (T.S && T.S.secMoved) || {};
    D.PEOPLE.forEach((p) => { if (p._sec == null) p._sec = p.sec; p.sec = moved[p.id] || p._sec; });
  };
  T.syncHalls = function () {
    Object.keys(D.HALLS).forEach((k) => { if (!D.HALLS_BASE[k]) delete D.HALLS[k]; });
    Object.assign(D.HALLS, (T.S && T.S.hallsAdded) || {});
  };
  /* Profile extras (photos, YouTube, verification) for any performer. */
  T.prof = function (id) {
    const S = T.S, f = D.FREE.find((x) => x.id === id) || {};
    if (!S.prof[id]) S.prof[id] = { ver: f.ver || (D.PEOPLE.some((x) => x.id === id) ? 'ok' : 'none'), by: f.ver === 'ok' ? T.t('dokument_to_samo_ci_i_dyplom') : D.PEOPLE.some((x) => x.id === id) ? 'Filharmonia Demo (zatrudnienie)' : '', photos: f.photos || 0, yt: (f.yt || []).slice() };
    return S.prof[id];
  };
  T.verBadge = function (id, short) {
    const v = T.prof(id).ver;
    if (v === 'ok') return '<span class="b ok vb" title="Profil zweryfikowany">' + T.ic('shield') + (short ? '' : ' zweryfikowany') + '</span>';
    if (v === 'pending') return '<span class="b wn">' + (short ? 'w weryfikacji' : 'weryfikacja w toku') + '</span>';
    return short ? '' : '<span class="b">' + T.t('niezweryfikowany') + '</span>';
  };
  T.photos = (n, h) => '<div class="gal">' + Array.from({ length: Math.max(1, n) }, (_, i) => '<span class="ph' + (n ? '' : ' empty') + '" style="height:' + (h || 72) + 'px;--h:' + (i * 47 % 360) + '">' + (n ? '' : T.ic('upload')) + '</span>').join('') + '</div>';
  T.yt = (title) => '<div class="yt"><span class="th">' + T.ic('play') + '</span><span style="display:flex;flex-direction:column;gap:2px;min-width:0"><b style="font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + T.esc(title) + '</b><span class="mut" style="font-size:12px">YouTube</span></span></div>';
  T.isStaff = (p) => !!(p && p.etat);
  T.isFreelancer = (p) => !!(p && !p.etat && !p.office);
  T.playsAsMusician = (p) => !!(p && (p.plays === true || (!p.office && (p.cat === 'wyk' || p.sec))));
  T.seesRegister = (p) => !!(p && p.office);
  T.concertKinds = { koncert: 1, wyjazd: 1, kameralny: 1, edukacja: 1 };
  T.concertsFromSchedule = function (p) {
    p = p || T.me();
    return (T.S.ev || []).filter((e) => e.d >= D.TODAY && T.plays(p, e) && T.concertKinds[e.kind]).length;
  };
  /* Phone leave: used / planned / pending from the register. Panel still reads due/left. */
  T.leave = function (id) {
    const days = (a) => a.t - a.f + 1;
    const l = T.S.abs.filter((a) => a.who === id && a.type === 'Urlop wypoczynkowy' && a.st !== 'anul');
    const pending = l.filter((a) => a.st === 'zgl').reduce((s, a) => s + days(a), 0);
    const accepted = l.filter((a) => a.st === 'ok');
    const usedReg = accepted.filter((a) => a.t < D.TODAY).reduce((s, a) => s + days(a), 0);
    const planned = accepted.filter((a) => a.t >= D.TODAY).reduce((s, a) => s + days(a), 0);
    const used = usedReg;
    const due = 0;
    return { due, used: used, planned, pending, left: 0, usedReg };
  };
  /* Invite someone: existing account gets a push to confirm, otherwise an e-mail with a sign-up link. */
  T.inviteRoute = (mail) => (D.hasAccount(mail) ? 'push' : 'mail');
  T.normBar = function (id, compact) {
    const n = D.norm ? D.norm(id) : { played: 0, norm: 1 }, pct = Math.min(100, Math.round(n.played / n.norm * 100));
    return '<span style="display:flex;flex-direction:column;gap:3px;min-width:' + (compact ? 90 : 140) + 'px"><span class="bar' + (pct >= 60 ? ' ok' : '') + '"><i style="width:' + pct + '%"></i></span><span class="mut tn" style="font-size:12px">' + n.played + ' z ' + n.norm + (compact ? '' : T.t('koncert_w')) + '</span></span>';
  };
  /* Phone frame zoom so the device fits the viewport height. */
  T.fit = function () {
    const h = window.innerHeight - 56 - 40;
    const z = Math.max(0.62, Math.min(1, h / 864));
    document.documentElement.style.setProperty('--z', z.toFixed(3));
    if (T.syncChrome) T.syncChrome();
  };
})();
