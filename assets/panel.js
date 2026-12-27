/* Office web panel: shell, sidebar, overlays, Pulpit, Nieobecności. */
(function () {
  const T = window.T, D = T.D, esc = T.esc, ic = T.ic;
  const Pn = T.Pn = { screens: {}, drawers: {}, modals: {}, notes: {} };
  const MENU = [
    [null, [['pulpit', T.t('pulpit'), 'home', 1]]],
    [T.t('plan'), [['harmonogram', T.t('harmonogram'), 'cal', 1], ['sklad', T.t('sk_ad'), 'sliders', 1], ['obsada', T.t('doanga_2'), 'briefcase', 1]]],
    [T.t('ludzie'), [['sklady', T.t('zespo_y'), 'users', 1], ['baza', T.t('baza_wykonawc_w'), 'search', 1], ['nieobecnosci', T.t('nieobecno_ci_i_urlopy'), 'calx', 1]]],
    [T.t('komunikacja'), [['komunikaty', T.t('komunikaty'), 'megaphone', 1]]],
    [T.t('organizacja'), [['zasoby', D.FLAGS.diety ? T.t('sale_nuty_diety') : T.t('sale_i_nuty'), 'door', 1], ['administracja', T.t('administracja'), 'gear', 1]]]
  ];
  Pn.MENU = MENU;
  Pn.role = () => {
    if (T.S.officeIdentity && T.S.officeIdentity.roleId === T.S.role) {
      return { id: T.S.officeIdentity.id || 'office', n: T.S.officeIdentity.n, r: T.S.officeIdentity.role || (D.ROLES[T.S.role] || {}).r || T.S.role, greet: T.t('dzie_dobry') };
    }
    return D.ROLES[T.S.role] || { id: 'office', n: T.t('pracownik_biura'), r: T.S.role || 'biuro', greet: T.t('dzie_dobry') };
  };
  Pn.isKadry = () => T.S.role === 'kadry';
  Pn.upcoming = () => T.S.ev.filter((e) => e.d >= D.TODAY).sort((a, b) => a.d - b.d || a.start.localeCompare(b.start));
  Pn.allow = function (screen) {
    if (!screen || screen === 'pulpit') return true;
    if (screen === 'zasoby') return D.can('sale') || D.can('nuty');
    const map = { harmonogram: 'harm', planowanie: 'sezon', sklad: 'sezon', obsada: 'obsada', sklady: 'sklady', baza: 'ogl', nieobecnosci: 'nieob', komunikaty: 'komMand', administracja: 'admin' };
    return map[screen] ? D.can(map[screen]) : true;
  };
  Pn.absNewFor = (a) => a.st === 'zgl' && (Pn.isKadry() ? !!a.isNew : !(a.seen && a.seen[T.S.role]));
  Pn.newAbs = () => T.S.abs.filter(Pn.absNewFor);
  Pn.openAbs = () => T.S.abs.filter((a) => a.st === 'zgl' || a.st === 'ok' || a.st === 'uzup');
  Pn.ensureLineSeed = () => {
    const p = T.S.p; if (!p) return;
    p.line = p.line || { series: '', status: '', open: null, draft: null, assign: false, mode: 'random', seats: 'rotate', ask: null, data: {} };
    p.line.data = p.line.data || {};
    if (p.line.seedV === 2) return;
    const mark = (ev, sec) => {
      const k = ev + '|' + sec, row = p.line.data[k];
      if (row && row.status === 'draft') row.status = 'submitted';
    };
    ['e3', 'e4', 'e9'].forEach((ev) => D.SECTIONS.forEach((s) => mark(ev, s.id)));
    mark('tc2', 'sk1');
    p.line.seedV = 2;
  };
  Pn.lineupStatus = (e, sec) => {
    Pn.ensureLineSeed();
    const st = T.S.p && T.S.p.line && T.S.p.line.data;
    const row = st && st[e.id + '|' + sec];
    if (row) return row.status;
    if ((e.id === 'e3' || e.id === 'e4' || e.id === 'e9') || (e.id === 'tc2' && sec === 'sk1')) return 'submitted';
    return 'draft';
  };
  Pn.lineupSubmitted = (e, sec) => {
    const s = Pn.lineupStatus(e, sec);
    return s === 'submitted' || s === 'approved' || s === 'published';
  };
  Pn.staffingGaps = (e) => T.castTotal(e).gaps.filter((g) => Pn.lineupSubmitted(e, g.sec.id));
  Pn.gapEvents = () => Pn.upcoming().filter((e) => T.isTutti(e) && Pn.staffingGaps(e).length);
  Pn.guestPos = (e) => (D.GUEST_POS && D.GUEST_POS[e.id]) || [];
  Pn.guestShort = (e) => Pn.guestPos(e).some((row) => row.accepted_count < row.quantity);
  Pn.canPublishSeason = () => T.S.role === 'inspektor' || T.S.role === 'dyrekcja' || T.S.role === 'dyrart';
  Pn.affected = (a) => T.S.ev.filter((e) => e.d >= a.f && e.d <= a.t && T.plays(Object.assign({ etat: true }, D.person(a.who)), e));

  Pn.sidebar = function (active) {
    const counts = { nieobecnosci: Pn.openAbs().length, obsada: Pn.gapEvents().length };
    const r = Pn.role();
    return '<nav class="side" aria-label="' + T.t('menu_panelu') + '"><div class="org"><b>Tutti</b><span>' + T.t('filharmonia_demo_panel_biura') + '</span></div>'
      + MENU.map((g) => { const items = g[1].filter((m) => Pn.allow(m[0])); if (!items.length) return ''; return (g[0] ? '<h3>' + g[0] + '</h3>' : '') + items.map((m) => '<a href="#/panel/' + m[0] + '"' + (m[0] === active ? ' class="on" aria-current="page"' : '') + '>' + ic(m[2]) + '<span>' + m[1] + '</span>' + T.etap(m[3]) + (counts[m[0]] ? '<span class="cnt">' + counts[m[0]] + '</span>' : '') + '</a>').join(''); }).join('')
      + '<div class="me"><b>' + r.n + '</b><span>' + r.r + '</span><label class="sr" for="roleSel">' + T.t('zmie_rol_w_demo') + '</label><select id="roleSel" data-ac="role">' + Object.keys(D.ROLES).map((k) => '<option value="' + k + '"' + (k === T.S.role ? ' selected' : '') + '>Demo: ' + D.ROLES[k].r + '</option>').join('') + '</select><label class="sr" for="localeSel">' + T.t('j_zyk') + '</label><select id="localeSel" data-ac="locale"><option value="pl"' + (T.locale === 'pl' ? ' selected' : '') + '>Polski</option><option value="en"' + (T.locale === 'en' ? ' selected' : '') + '>English</option></select></div></nav>';
  };
  Pn.head = (title, sub, right) => '<div class="phead"><div><h1 class="serif">' + title + '</h1>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' + (right ? '<div style="display:flex;gap:8px;flex-wrap:wrap">' + right + '</div>' : '') + '</div>';
  Pn.kpi = (v, l, tone) => '<div class="kpi"' + (tone ? ' style="background:' + tone + '"' : '') + '><b class="tn">' + v + '</b><span>' + l + '</span></div>';
  Pn.overlays = function () {
    const u = T.S.ui;
    let h = '';
    if (u.drawer && Pn.drawers[u.drawer.kind]) h += Pn.drawers[u.drawer.kind](u.drawer.id);
    if (u.modal && Pn.modals[u.modal.kind]) h += '<div class="pmodal"><div class="dlg" role="dialog" aria-modal="true">' + Pn.modals[u.modal.kind](u.modal) + '</div></div>';
    return h;
  };
  Pn.drawer = (title, sub, body, foot) => '<aside class="drawer" role="dialog" aria-modal="false" aria-label="' + esc(title) + '"><div class="dh"><div><div class="mut" style="font-size:13px">' + (sub || '') + '</div><h2 class="serif">' + title + '</h2></div><button type="button" class="ib" data-a="pnClose" aria-label="Zamknij panel">' + ic('x') + '</button></div><div class="db">' + body + '</div>' + (foot ? '<div class="df">' + foot + '</div>' : '') + '</aside>';
  Object.assign(T.A, {
    role: (v) => { T.S.role = v; T.S.ui.drawer = null; T.S.ui.modal = null; const scr = T.route().area === 'panel' ? T.route().screen : ''; if (scr && !Pn.allow(scr)) T.go('panel/pulpit'); },
    pnClose: () => { T.S.ui.drawer = null; T.S.ui.modal = null; },
    drawer: (v) => { const [kind, id] = v.split('|'); T.S.ui.drawer = { kind, id }; if (kind === 'hev') T.S.p.h.tab = 'details'; },
    modal: (v) => { const [kind, id] = v.split('|'); T.S.ui.modal = { kind, id }; },
    goFill: (v, el) => { const [ev, sec] = v.split('|'); T.S.p.o.ev = ev; T.S.p.o.fill = sec || null; T.S.p.o.tab = 'braki'; T.S.p.o.offer = null; T.S.ui.drawer = null; T.go('panel/obsada', el); const m = document.getElementById('pmain'); if (m) window.scrollTo({ top: 0, behavior: 'instant' }); },
    goNews: (v, el) => { T.S.p.k.sel = v; T.S.p.k.compose = false; T.go('panel/komunikaty', el); },
    goAbs: (v, el) => { T.S.p.nb.st = v || 'open'; T.S.p.nb.tab = 'rej'; T.go('panel/nieobecnosci', el); },
    goPanel: (v, el) => { T.S.ui.drawer = null; T.go('panel/' + v, el); },
    nbTab: (v, el) => { T.S.p.nb.tab = v; T.S.ui.drawer = null; T.go('panel/nieobecnosci', el); },
    b2Go: (v, el) => { T.S.p.b2 = v; T.S.ui.drawer = null; T.go('panel/baza', el); }
  });

  Pn.render = function (ctx) {
    const r = T.here(ctx);
    let name = r.screen || 'pulpit';
    if (!Pn.screens[name]) name = 'pulpit';
    let html = Pn.allow(name) ? Pn.screens[name](r, ctx || {}) : Pn.head(T.t('brak_uprawnie_2'), Pn.role().r + T.t('nie_ma_dost_pu_do_tego_ekranu')) + '<p class="note">' + T.t('pozycja_jest_ukryta_w_menu_uprawnienia_r_l') + '</p><a class="btn" href="#/panel/pulpit">' + T.t('wr_na_pulpit') + '</a>';
    if (!T.appReady('institution') && name !== 'administracja') html = Pn.head(T.t('najpierw_op_ata_za_tutti'), T.t('panel_i_aplikacje_ludzi_na_etacie_otwieraj')) + '<section class="box" style="max-width:560px"><p style="margin:0 0 12px;line-height:1.55">' + T.t('filharmonia_p_aci_za_panel_oraz_za_aplikac') + '</p>' + T.feeCard('institution') + '<a class="btn l" href="#/panel/administracja">' + T.t('administracja') + '</a></section>';
    const frame = ctx && ctx.frame;
    const top = frame ? '<div class="bar2"><i></i><i></i><i></i><span style="margin-left:6px">' + T.t('panel_biura') + ' · ' + (MENU.flatMap((g) => g[1]).find((m) => m[0] === name) || ['', T.t('pulpit')])[1] + ' · ' + Pn.role().n + ' (' + Pn.role().r.toLowerCase() + ')</span></div>' : '';
    return top + '<div class="pnwrap"><div class="pn">' + (frame ? '' : Pn.sidebar(name)) + '<div class="pmain" id="pmain">' + html + '</div></div>' + Pn.overlays() + '</div>';
  };
  T.V.panel = function () { return Pn.render(null) + (T.S.ui.toast ? '<div class="toast pg" role="status">' + T.S.ui.toast + '</div>' : ''); };

  /* ---------- Pulpit ---------- */
  Pn.screens.pulpit = function () {
    const S = T.S, role = T.S.role;
    const gaps = Pn.gapEvents();
    const k1 = S.news.find((k) => k.id === 'k1');
    const pendOff = S.offers.filter((o) => o.st === 'sent');
    const tasks = [];
    gaps.slice(0, 2).forEach((e) => {
      const g = Pn.staffingGaps(e);
      tasks.push({ pr: '#8A3D08', t: T.t('braki_w_sk_adzie_2') + T.copy(e.title) + ', ' + D.day(e.d), s: g.map((x) => x.sec.name + ' −' + x.gap).join(' · '), act: 'goFill', v: e.id + '|' + g[0].sec.id, cta: T.t('uzupe_nij_braki'), who: ['inspektor', 'dyrekcja', 'dyrart'] });
    });
    const openAbs = Pn.openAbs();
    if (openAbs.length) {
      const ranked = openAbs.slice().sort((a, b) => Number(b.st === 'zgl') - Number(a.st === 'zgl') || a.f - b.f);
      tasks.push({ pr: '#5A1730', t: openAbs.length + ' ' + (openAbs.length === 1 ? T.t('nieobecno') : T.t('nieobecno_ci_2')) + T.t('w_rejestrze'), s: ranked.slice(0, 3).map((a) => D.person(a.who).n + ' (' + D.range(a.f, a.t) + (a.st === 'zgl' ? T.t('oczekuje_spacja') : '') + ')').join(', '), act: 'goAbs', v: 'open', cta: T.t('sprawd_wp_yw_na_obsad'), who: ['inspektor', 'kadry', 'dyrekcja'] });
    }
    if (k1 && k1.read < k1.n) tasks.push({ pr: '#5A1730', t: T.t('komunikat_obowi_zkowy_2') + (k1.n - k1.read) + T.t('os_b_jeszcze_nie_przeczyta_o'), s: k1.title + ' · ' + k1.read + '/' + k1.n, act: 'goNews', v: 'k1', cta: T.t('zobacz_kto_nie_przeczyta'), who: ['inspektor', 'dyrekcja'] });
    if (pendOff.length) tasks.push({ pr: '#6E6166', t: pendOff.length + T.t('propozycje_anga_u_bez_odpowiedzi'), s: pendOff.map((o) => D.person(o.who).n + T.t('termin_spacja') + D.fmtDue(o.due)).join(' · '), act: 'oTab', v: 'angaze', cta: T.t('lista_anga_y'), who: ['inspektor'] });
    const plDone = Object.keys(S.p.pl.acc).length, plN = D.DRAFT.length + ((S.p.pl.added || []).length);
    tasks.push({ pr: '#6E6166', t: S.p.pl.published ? T.t('sezon_2027_28_opublikowany') : T.t('sezon_2027_28_dob_r_sk_ad_w'), s: plN + T.t('koncert_w') + (S.p.pl.published ? T.t('widoczne_dla_wykonawc_w') : T.t('w_wersji_roboczej') + Math.max(0, plN - plDone) + T.t('bez_przyj_tego_sk_adu')), act: 'goPanel', v: 'sklad', cta: T.t('sk_ad'), who: ['dyrekcja', 'inspektor'] });
    const accBare = S.offers.filter((o) => o.st === 'acc');
    if (accBare.length) tasks.push({ pr: '#6E6166', t: T.t('umowy_do_wystawienia'), s: accBare.length + T.t('przyj_tych_anga_y_czeka_na_umow_z_szablon'), act: 'oTab', v: 'angaze', cta: T.t('anga_e_i_umowy'), who: ['inspektor', 'kadry', 'dyrekcja'] });
    (S.officeTasks || []).filter((t) => t.st !== 'done').forEach((t) => { tasks.unshift({ pr: '#5A1730', t: t.title, s: t.s || '', act: t.act, v: t.v, cta: t.cta || T.t('otw_rz'), who: t.roles || [] }); });
    const mine = tasks.filter((t) => t.who.includes(role));
    const next = Pn.upcoming().filter((e) => e.d <= D.TODAY + 7);
    const confirmed = (e) => {
      const rows = S.offers.filter((o) => o.evs.includes(e.id) && (o.st === 'sent' || o.st === 'acc' || o.st === 'sign' || o.st === 'signed'));
      const accepted = rows.filter((o) => o.st !== 'sent').length;
      return rows.length ? { accepted, total: rows.length } : null;
    };
    const headActs = (D.can('komMand') ? '<a class="btn" href="#/panel/komunikaty" data-a="kCompose">' + ic('megaphone') + ' ' + T.t('nowy_komunikat') + '</a>' : '');
    let h = Pn.head(Pn.role().greet, T.t('roda_9_grudnia_2026_sezon_2026_2027_filha'), headActs);
    const totalGap = gaps.reduce((a, e) => a + Pn.staffingGaps(e).reduce((b, g) => b + g.gap, 0), 0);
    const withAcc = D.PEOPLE.filter((p) => p.etat).length - 3, invitedN = 3, bareN = 0;
    h += '<div class="kpis">' + Pn.kpi(S.ev.filter((e) => e.d >= 1 && e.d <= 31).length, T.t('wydarze_w_grudniu')) + Pn.kpi(totalGap, T.t('brakuj_cych_miejsc_w_sk_adzie'), totalGap ? '#FCEFE4' : '#E6F2EB') + Pn.kpi(openAbs.length, T.t('nieobecno_ci_w_rejestrze')) + Pn.kpi(k1.read + '/' + k1.n, T.t('przeczyta_o') + k1.title) + '</div>';
    h += '<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(440px,100%),1fr))">';
    h += '<section class="box"><div class="hd"><h2>' + T.t('do_zrobienia') + '</h2><span class="mut" style="font-size:13px">' + mine.length + T.t('sprawy_dot') + T.t('najpilniejsze_na_g_rze') + '</span></div>' + (mine.length ? mine.map((t) => '<a class="task" href="#/panel/pulpit" data-a="' + t.act + '" data-v="' + t.v + '"><span class="pr" style="background:' + t.pr + '"></span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="t">' + t.t + '</span><span class="s">' + t.s + '</span></span><span class="btn sm l nw">' + t.cta + '</span></a>').join('') : '<p class="note ok">' + T.t('nic_pilnego_wszystko_ogarni_te') + '</p>') + '</section>';
    h += '<section class="box"><div class="hd"><h2>' + T.t('najbli_sze_7_dni') + '</h2><a href="#/panel/harmonogram" style="font-size:14px">' + T.t('harmonogram') + '</a></div><div class="tw"><table class="tbl"><thead><tr><th scope="col" style="width:18%">' + T.t('dzie') + '</th><th scope="col">' + T.t('wydarzenie') + '</th><th scope="col" style="width:20%">' + T.t('obsada') + '</th><th scope="col" style="width:22%">' + T.t('potwierdzenia') + '</th></tr></thead><tbody>'
      + next.map((e) => { const c = T.isTutti(e) ? T.castTotal(e) : null; const cf = confirmed(e); return '<tr class="click" data-a="hOpen" data-v="' + e.id + '"><td class="tn"><b>' + D.day(e.d) + '</b><br><span class="mut">' + D.wds(e.d) + ' ' + e.start + '</span></td><td><span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:' + T.kind(e).c + ';margin-right:6px"></span>' + e.title + '<br><span class="mut" style="font-size:13px">' + D.HALLS[e.hall].name + '</span></td><td class="tn">' + (c ? (c.gaps.length ? '<span class="b wn">' + c.have + '/' + c.need + '</span>' : '<span class="b ok">' + c.have + '/' + c.need + '</span>') : '<span class="mut">' + T.t('sekcja') + '</span>') + '</td><td>' + (cf ? '<div class="bar ok" style="margin-bottom:4px"><i style="width:' + Math.round(cf.accepted / cf.total * 100) + '%"></i></div><span class="mut tn" style="font-size:12px">' + cf.accepted + '/' + cf.total + '</span>' : '<span class="mut" style="font-size:13px">' + T.t('nie_wymaga') + '</span>') + '</td></tr>'; }).join('')
      + '</tbody></table></div></section>';
    h += '<section class="box"><div class="hd"><h2>' + T.t('ostatnie_zmiany') + '</h2><a href="#/panel/administracja" data-a="aTab" data-v="hist" style="font-size:14px">' + T.t('historia_zmian') + '</a></div>' + S.hist.slice(0, 4).map((x) => '<div style="display:flex;gap:12px;padding:8px 0;border-bottom:1px solid #F0EAEC"><span class="mut tn nw" style="font-size:13px;width:96px;flex:none">' + x.at + '</span><span style="display:flex;flex-direction:column;gap:2px"><span style="font-size:14px"><b>' + x.who + '</b> · ' + x.what + '</span><span class="mut" style="font-size:13px">' + x.diff + '</span></span></div>').join('') + '</section>';
    h += '<section class="box"><div class="hd"><h2>' + T.t('aplikacja_w_orkiestrze') + '</h2><span class="mut" style="font-size:13px">' + T.t('stan_kont') + '</span></div><div class="kpis">' + Pn.kpi(withAcc + '/' + D.PEOPLE.filter((p) => p.etat).length, T.t('wykonawc_w_ma_konto')) + Pn.kpi(String(bareN), 'bez konta') + Pn.kpi(String(invitedN), T.t('czekaj_na_pierwsze_logowanie')) + '</div><a class="btn l sm" style="align-self:flex-start" href="#/panel/sklady">' + T.t('kto_nie_ma_konta') + '</a></section>';
    h += '</div>';
    return h;
  };
  Pn.notes.pulpit = T.t('pulpit_to_kolejka_spraw_dla_zalogowanej_ro');

  /* ---------- Nieobecności ---------- */
  Pn.screens.nieobecnosci = function () {
    const S = T.S, f = S.p.nb, kad = Pn.isKadry();
    let rows = S.abs.slice().sort((a, b) => (Pn.absNewFor(b) ? 1 : 0) - (Pn.absNewFor(a) ? 1 : 0) || b.f - a.f);
    if (f.st === 'open') rows = rows.filter((a) => a.st === 'zgl' || a.st === 'ok' || a.st === 'uzup');
    if (f.st === 'new') rows = rows.filter((a) => a.st === 'zgl');
    if (f.st === 'ok') rows = rows.filter((a) => a.st === 'ok');
    if (f.st === 'anul') rows = rows.filter((a) => a.st === 'anul');
    if (f.q) rows = rows.filter((a) => D.person(a.who).n.toLowerCase().includes(f.q.toLowerCase()));
    const seg = '<div class="seg" role="group" aria-label="' + T.t('widok_jako') + '"><button type="button" class="' + (kad ? 'on' : '') + '" aria-pressed="' + kad + '" data-a="role" data-v="kadry">' + T.t('kadry') + '</button><button type="button" class="' + (S.role === 'inspektor' ? 'on' : '') + '" aria-pressed="' + (S.role === 'inspektor') + '" data-a="role" data-v="inspektor">' + T.t('inspektor') + '</button><button type="button" class="' + (S.role === 'dyrekcja' ? 'on' : '') + '" aria-pressed="' + (S.role === 'dyrekcja') + '" data-a="role" data-v="dyrekcja">' + T.t('dyrekcja') + '</button></div>';
    let h = Pn.head(T.t('nieobecno_ci_i_urlopy'), T.t('zg_oszenia_trafiaj_tu_prosto_z_aplikacji_r'), '<span class="lbl" style="align-self:center">' + T.t('widok_jako') + '</span>' + seg);
    if (Pn.nbTabs) h += Pn.nbTabs();
    if (f.tab === 'urlopy' && Pn.leavePanel) return h + Pn.leavePanel();
    h += '<div class="note ' + (kad ? 'ok' : 'v') + '" style="display:flex;gap:10px;align-items:center">' + ic(kad ? 'eye' : 'eyeoff') + '<span>' + (kad ? T.t('widzisz_pe_ne_dane_zg_osze_bo_masz_rol_kad') : T.t('rodzaj_nieobecno_ci_i_komentarz_s_ukryte_d')) + '</span></div>';
    const chips = [['open', T.t('bie_ce')], ['new', T.t('oczekuj_ce')], ['ok', T.t('przyj_te')], ['anul', T.t('anulowane')], ['all', T.t('wszystkie')]].map((c) => '<button type="button" class="chip' + (f.st === c[0] ? ' on' : '') + '" aria-pressed="' + (f.st === c[0]) + '" data-a="nbSt" data-v="' + c[0] + '">' + c[1] + (c[0] === 'new' ? ' (' + S.abs.filter((a) => a.st === 'zgl').length + ')' : '') + '</button>').join('');
    h += '<div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;justify-content:space-between"><div style="display:flex;gap:6px;flex-wrap:wrap">' + chips + '</div><div style="position:relative;width:min(280px,100%)"><label class="sr" for="nbQ">' + T.t('szukaj_osoby') + '</label><input id="nbQ" class="in" style="min-height:40px;padding-left:38px" placeholder="' + T.t('szukaj_osoby') + '" data-m="p.nb.q" data-live value="' + esc(f.q) + '"><span style="position:absolute;left:12px;top:10px;color:#6E6166">' + ic('search') + '</span></div></div>';
    h += '<div class="tw"><table class="tbl"><thead><tr><th scope="col" style="width:24%">' + T.t('osoba') + '</th><th scope="col" style="width:17%">' + T.t('termin') + '</th><th scope="col" style="width:19%">' + T.t('rodzaj') + '</th><th scope="col" style="width:18%">' + T.t('wp_yw_na_obsad') + '</th><th scope="col" style="width:10%">' + T.t('zg_oszono_2') + '</th><th scope="col">' + T.t('status') + '</th></tr></thead><tbody>'
      + (rows.length ? rows.map((a) => {
        const p = D.person(a.who), aff = Pn.affected(a);
        return '<tr class="click' + (T.S.ui.drawer && T.S.ui.drawer.id === a.id ? ' sel' : '') + '" data-a="drawer" data-v="abs|' + a.id + '" tabindex="0"><td><b>' + p.n + '</b>' + (Pn.absNewFor(a) ? ' <span class="b vv">' + T.t('nowa') + '</span>' : '') + '<br><span class="mut" style="font-size:13px">' + D.sec(a.sec).name + '</span></td><td class="tn">' + D.range(a.f, a.t) + '</td><td>' + (kad ? a.type : '<span class="mut" style="display:inline-flex;gap:6px;align-items:center">' + ic('eyeoff') + ' ' + T.t('tylko_kadry') + '</span>') + '</td><td>' + (aff.length && a.st !== 'anul' && a.st !== 'odr' ? '<span class="b wn">' + aff.length + ' ' + (aff.length === 1 ? T.t('wydarzenie_one') : aff.length < 5 ? T.t('wydarzenia_few') : T.t('wydarze')) + '</span>' : '<span class="mut">' + T.t('brak_kolizji') + '</span>') + '</td><td class="mut" style="font-size:13px">' + a.at + '</td><td>' + T.badgeFor(a.st) + '</td></tr>';
      }).join('') : '<tr><td colspan="6" class="mut" style="padding:24px;text-align:center">' + T.t('brak_zg_osze_dla_tych_filtr_w') + '</td></tr>')
      + '</tbody></table></div>';
    h += '<p class="mut" style="margin:0;font-size:13px">' + T.t('rodzaj_i_komentarz_widz_kadry_oraz_osoba_k') + '</p>';
    return h;
  };
  Object.assign(T.A, {
    nbSt: (v) => { T.S.p.nb.st = v; },
    absAccept: (id) => {
      if (!T.need('absKind')) return;
      const a = T.S.abs.find((x) => x.id === id); a.st = 'ok'; a.isNew = false;
      T.S.notif.push({ id: 'n-acc-' + id, to: a.who, ic: 'check', title: T.t('nieobecno_przyj_ta'), text: T.t('kadry_przyj_y_twoj_nieobecno') + D.range(a.f, a.t) + '.', time: T.t('teraz'), href: 'app/nieobecnosc/' + id });
      T.S.hist.unshift({ at: T.t('dzi_teraz'), who: Pn.role().n, what: T.t('nieobecno_4') + D.person(a.who).n, diff: D.range(a.f, a.t) + T.t('przyj_ta'), obj: T.t('nieobecno_ci') });
      T.toast(T.t('przyj_te_2') + D.person(a.who).n + ' dostaje powiadomienie w aplikacji.');
    },
    absFix: (id) => {
      if (!T.need('absKind')) return;
      const a = T.S.abs.find((x) => x.id === id); if (!a) return;
      T.S.ui.absEdit = { id: a.id, f: a.f, t: a.t, type: a.type, com: a.com || '' };
      T.S.ui.modal = { kind: 'absedit', id: a.id };
    },
    absFixSave: () => {
      if (!T.need('absKind')) return;
      const ed = T.S.ui.absEdit; if (!ed) return;
      const a = T.S.abs.find((x) => x.id === ed.id); if (!a) return;
      a.f = +ed.f; a.t = Math.max(+ed.f, +ed.t); a.type = ed.type; a.com = ed.com;
      T.S.ui.modal = null; T.S.ui.absEdit = null;
      T.S.hist.unshift({ at: T.t('dzi_teraz'), who: Pn.role().n, what: T.t('nieobecno_4') + D.person(a.who).n, diff: D.range(a.f, a.t) + ' · poprawiona', obj: T.t('nieobecno_ci') });
      T.toast('Zapisano zmiany w rejestrze.');
    },
    absCancel: (id) => {
      if (!T.need('absKind')) return;
      const a = T.S.abs.find((x) => x.id === id); if (!a) return;
      a.st = 'anul'; a.isNew = false;
      T.S.hist.unshift({ at: T.t('dzi_teraz'), who: Pn.role().n, what: T.t('nieobecno_4') + D.person(a.who).n, diff: D.range(a.f, a.t) + ' · anulowana', obj: T.t('nieobecno_ci') });
      T.toast(T.t('nieobecno_anulowana_wpis_zostaje_w_rejestr'));
    },
    absSeen: (id) => { const a = T.S.abs.find((x) => x.id === id); a.seen = a.seen || {}; a.seen[T.S.role] = true; T.toast(T.t('oznaczone_jako_przejrzane_kadry_nadal_widz')); },
    subAcc: (id) => {
      const r = T.S.subReq[id]; if (!r) return;
      const e = T.ev(id), sec = r.sec || 'sk1';
      r.st = 'acc';
      const pool = D.FREE.filter((p) => (p.secs || []).indexOf(sec) >= 0 && p.acc && !T.absentOn(p.id, e ? e.d : 0));
      const who = pool.find((p) => !T.S.offers.some((o) => o.who === p.id && o.evs.indexOf(id) >= 0 && o.st !== 'dec'));
      if (who && e) {
        const oid = 'osub' + Date.now().toString(36);
        T.S.offers.push({ id: oid, who: who.id, evs: [id], sec, rate: 450, st: 'acc', sent: T.t('dzi'), due: T.t('dzi'), tpl: 'u2', why: T.t('zast_pstwo_2'), role: T.t('zast_pstwo_3') + D.sec(sec).name });
        T.S.notif.push({ id: 'n-' + oid, to: who.id, ic: 'briefcase', title: T.t('zast_pstwo'), text: e.title + ', ' + D.day(e.d) + T.t('kadry_przygotuj_umow'), time: T.t('teraz'), href: 'app/angaz/' + oid });
        T.officeTask({ key: 'umowa-' + oid, roles: ['kadry'], title: 'Umowa do przygotowania: ' + who.n, s: T.t('zast_pstwo_4') + e.title, act: 'oTab', v: 'offers', cta: T.t('anga_e_i_umowy') });
        r.sub = who.n;
      }
      T.S.ui.drawer = null;
      T.toast(who ? T.t('przyj_te_2') + who.n + T.t('jest_w_sk_adzie_a_kierownik_widzi_to_w_te') : T.t('przyj_te_w_bazie_nie_ma_wolnej_osoby_na_t'));
    },
    subDec: (id) => { const r = T.S.subReq[id]; if (!r) return; r.st = 'dec'; T.S.ui.drawer = null; T.toast(T.t('odrzucone_kierownik_mo_e_poprosi_ponownie')); }
  });
  Pn.drawers.abs = function (id) {
    const a = T.S.abs.find((x) => x.id === id);
    if (!a) return '';
    const p = D.person(a.who), kad = Pn.isKadry(), aff = Pn.affected(a);
    let b = '<div style="display:flex;gap:8px;flex-wrap:wrap">' + T.badgeFor(a.st) + '<span class="b">' + D.sec(a.sec).name + '</span></div>';
    b += '<div>' + '<div class="irow">' + ic('cal') + '<span><b>' + D.range(a.f, a.t) + '</b><br><span class="mut" style="font-size:13px">' + T.t('zg_oszono') + ' ' + a.at + ' w aplikacji</span></span></div>'
      + '<div class="irow">' + ic(kad ? 'file' : 'eyeoff') + '<span>' + (kad ? '<b>' + a.type + '</b>' + (a.com ? '<br><span class="mut" style="font-size:14px">„' + esc(a.com) + '”</span>' : '<br><span class="mut" style="font-size:13px">' + T.t('bez_komentarza') + '</span>') : T.t('rodzaj_i_komentarz_widz_tylko_kadry')) + '</span></div></div>';
    b += '<h3 style="margin:4px 0 0;font-size:15px">' + T.t('wydarzenia_w_tym_terminie') + '</h3>';
    b += aff.length ? aff.map((e) => { const c = T.cast(e, a.sec); return '<div class="task" style="padding:12px"><span class="pr" style="background:' + (c.gap ? '#8A3D08' : '#1E6B47') + '"></span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="t">' + e.title + ', ' + D.day(e.d) + '</span><span class="s">' + D.sec(a.sec).name + ': ' + Math.min(c.have, c.need) + '/' + c.need + (c.gap ? ', brakuje ' + c.gap : ', komplet') + '</span></span>' + (c.gap ? '<button type="button" class="btn sm" data-a="goFill" data-v="' + e.id + '|' + a.sec + '">' + T.t('uzupe_nij') + '</button>' : '') + '</div>'; }).join('') : '<p class="note ok" style="margin:0">' + T.t('brak_wydarze_z_udzia_em_tej_osoby_w_tym_te') + '</p>';
    let foot = '';
    if (kad && (a.st === 'zgl' || a.st === 'ok' || a.st === 'uzup')) foot = (a.st === 'zgl' ? '<button type="button" class="btn" data-a="absAccept" data-v="' + a.id + '">' + ic('check') + ' Przyjmij</button>' : '') + '<button type="button" class="btn l" data-a="absFix" data-v="' + a.id + '">' + T.t('popraw') + '</button><button type="button" class="btn g" data-a="absCancel" data-v="' + a.id + '">' + T.t('anuluj') + '</button>';
    else if (!kad && Pn.absNewFor(a)) foot = '<button type="button" class="btn l" data-a="absSeen" data-v="' + a.id + '">' + T.t('oznacz_jako_przejrzane') + '</button><span class="mut" style="font-size:13px;align-self:center">' + T.t('zg_oszenie_przyjmuj_kadry') + '</span>';
    return Pn.drawer(p.n, T.t('nieobecno_5'), b, foot);
  };
  Pn.drawers.sub = function (id) {
    const req = T.S.subReq[id], e = T.ev(id);
    if (!req || !e) return '';
    const sec = req.sec || 'sk1', c = T.cast(e, sec);
    let b = '<p style="margin:0">' + esc(e.title) + ', ' + D.day(e.d) + ' · ' + D.sec(sec).name + ' ' + Math.min(c.have, c.need) + '/' + c.need + '</p>';
    if (req.msg) b += '<div class="note">„' + esc(req.msg) + '”</div>';
    b += '<p class="mut" style="margin:0;font-size:13px">Prosi ' + esc(req.who || 'kierownik sekcji') + ', ' + (req.at || '') + '.</p>';
    const foot = (!req.st || req.st === 'open') ? '<button type="button" class="btn" data-a="subAcc" data-v="' + id + '">' + T.t('przyjmij') + '</button><button type="button" class="btn l" data-a="subDec" data-v="' + id + '">' + T.t('odrzu') + '</button><button type="button" class="btn g" data-a="goFill" data-v="' + id + '|' + sec + '">' + T.t('uzupe_nij_obsad') + '</button>' : '<span class="b ' + (req.st === 'acc' ? 'ok' : '') + '">' + (req.st === 'acc' ? T.t('przyj_ta_2') : 'odrzucona') + '</span>';
    return Pn.drawer(T.t('pro_ba_o_zast_pstwo'), D.sec(sec).name, b, foot);
  };
  Pn.modals.absedit = function () {
    const ed = T.S.ui.absEdit; if (!ed) return '';
    return '<h2 class="serif" style="font-size:28px">' + T.t('popraw_nieobecno') + '</h2><div class="grid" style="grid-template-columns:1fr 1fr;gap:10px"><div class="fld"><label for="aeF">' + T.t('od') + '</label><input id="aeF" class="in" type="number" data-m="ui.absEdit.f" value="' + ed.f + '"></div><div class="fld"><label for="aeT">' + T.t('do') + '</label><input id="aeT" class="in" type="number" data-m="ui.absEdit.t" value="' + ed.t + '"></div><div class="fld" style="grid-column:1/-1"><label for="aeK">' + T.t('rodzaj') + '</label><select id="aeK" class="in" data-m="ui.absEdit.type">' + D.ABS_TYPES.map((t) => '<option' + (t === ed.type ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></div><div class="fld" style="grid-column:1/-1"><label for="aeC">' + T.t('komentarz') + '</label><textarea id="aeC" class="in" rows="3" data-m="ui.absEdit.com">' + esc(ed.com) + '</textarea></div></div><div class="acts"><button type="button" class="btn g" data-a="pnClose">' + T.t('anuluj') + '</button><button type="button" class="btn" data-a="absFixSave">' + T.t('zapisz') + '</button></div>';
  };
  T.A.pnToastOnly = (v) => { T.toast(v); };
})();
