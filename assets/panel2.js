/* Office web panel: Harmonogram, Obsada i angaże, Składy, Baza, Komunikaty, Zasoby, Administracja. */
(function () {
  const T = window.T, D = T.D, esc = T.esc, ic = T.ic, Pn = T.Pn;
  const tabs = (list, cur, act) => '<div class="tabs" role="tablist">' + list.map((t) => '<button type="button" role="tab" aria-selected="' + (t[0] === cur) + '" class="' + (t[0] === cur ? 'on' : '') + '" data-a="' + act + '" data-v="' + t[0] + '">' + t[1] + (t[2] ? ' <span class="b ' + (t[3] || '') + '">' + t[2] + '</span>' : '') + '</button>').join('') + '</div>';
  const overlap = (a1, a2, b1, b2) => a1 < b2 && b1 < a2;
  const rentals = (d, hall) => {
    const out = [];
    const extra = (T.S.f && T.S.f.s && T.S.f.s.extra) || [];
    const ext = (T.F && T.F.EXT) || [];
    ext.concat(extra).forEach((x) => {
      if ((x.month || 12) !== 12) return;
      if ((d == null || x.d === +d) && (!hall || x.room === hall)) out.push({ id: 'rent-' + x.id, title: 'Wynajem: ' + x.client, start: x.start, end: x.end, hall: x.room, d: x.d, rental: true });
    });
    const cal = T.S.vs && T.S.vs.cal;
    if (cal && T.VS && T.VS.get) Object.keys(cal).forEach((key) => {
      const x = T.VS.get(key);
      if (!x || !x.hall || (hall && x.hall !== hall)) return;
      Object.keys(cal[key]).forEach((date) => {
        const p = String(date).split('-');
        const month = p.length === 3 ? +p[1] : p.length === 2 ? +p[0] : 0;
        const day = month === 12 ? (p.length === 3 ? +p[2] : +p[1]) : 0;
        if (!day) return;
        if (d != null && day !== +d) return;
        if (out.some((o) => o.hall === x.hall && o.d === day)) return;
        out.push({ id: 'cal-' + key + '-' + date, title: T.t('wynajem_zewn_trzny'), start: '18:00', end: '22:00', hall: x.hall, d: day, rental: true });
      });
    });
    return out;
  };
  const hallClash = (ev, d, start, end, hall) => T.S.ev.filter((e) => e.id !== ev && e.d === +d && e.hall === hall && overlap(start, end, e.start, e.end || e.start)).concat(rentals(+d, hall).filter((r) => overlap(start, end, r.start, r.end || r.start)));
  const dayOpts = (sel, wide) => {
    const n = wide || +sel > 31 ? 50 : 31;
    return Array.from({ length: n }, (_, i) => {
      const d = i + 1;
      const label = (wide || d > 31) ? D.day(d) + ', ' + D.wds(d) : D.day(d) + ', ' + D.wds(d);
      return '<option value="' + d + '"' + (d === +sel ? ' selected' : '') + '>' + label + '</option>';
    }).join('');
  };
  const hallOpts = (sel, ext) => Object.keys(D.HALLS).filter((k) => ext || !D.HALLS[k].ext || k === sel).map((k) => '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + D.HALLS[k].name + '</option>').join('');
  const audience = (e) => (T.isTutti(e) ? 62 : (e.sections || []).reduce((a, s) => a + (D.PEOPLE.filter((p) => p.sec === s).length || 4), 0));

  Object.assign(T.A, {
    oTab: (v, el) => { T.S.p.o.tab = v; T.go('panel/obsada', el); },
    zTab: (v, el) => { T.S.p.z.tab = v; T.go('panel/zasoby', el); },
    aTab: (v, el) => { T.S.p.a.tab = v; T.go('panel/administracja', el); },
    hView: (v, el) => { T.S.p.h.view = v; T.go('panel/harmonogram', el); },
    hMonth: (v) => { T.S.p.h.month = v; },
    hWeek: (v) => { T.S.p.h.week = v; },
    hSeason: (v) => { T.S.p.h.season = v; },
    hOpen: (v, el) => { T.go('panel/harmonogram', el, true); T.S.ui.drawer = { kind: 'hev', id: v }; T.S.p.h.edit = null; T.S.p.h.tab = 'details'; },
    hAddOpen: (v, el) => { if (!T.need('harm')) return; T.go('panel/harmonogram', el, true); T.A.hAdd(); if (v && D.HALLS[v]) T.S.p.h.add.hall = v; },
    kCompose: (v, el) => { T.S.p.k.compose = true; T.go('panel/komunikaty', el); }
  });

  /* ---------- Harmonogram ---------- */
  const tourKind = { proba: T.t('pr_ba_na_miejscu'), gen: T.t('pr_ba_generalna'), wyjazd: T.t('koncert'), powrot: T.t('powr_t') };
  const tourWhen = (leg) => {
    const ride = T.tourRide(leg);
    const head = leg.kind === 'wyjazd'
      ? 'wyjazd ' + esc(leg.depart) + ' · przyjazd ok. ' + esc(leg.arrive) + (ride ? ' · trwa ' + ride : '') + '<br>koncert ' + esc(leg.concert || '') + '–' + esc(leg.cend || '')
      : leg.kind === 'powrot'
        ? 'wyjazd ' + esc(leg.depart) + ' · Katowice ok. ' + esc(leg.arrive) + (ride ? ' · trwa ' + ride : '')
        : esc(leg.depart) + '–' + esc(leg.arrive) + (ride ? ' · trwa ' + ride : '') + ' · na miejscu';
    const pause = leg.pause && leg.pause.on ? '<br>przerwa ' + esc(leg.pause.min || '?') + T.t('min_o') + esc(leg.pause.at) + (leg.pause.text ? ' · ' + esc(leg.pause.text) : '') : ((leg.kind === 'wyjazd' || leg.kind === 'powrot') ? '<br>bez przerwy w drodze' : '');
    const marks = (leg.marks || []).filter((m) => m.text).slice().sort((a, b) => String(a.at).localeCompare(String(b.at))).map((m) => esc(m.at) + ' ' + esc(m.text)).join('<br>');
    return head + pause + (marks ? '<br>' + marks : '');
  };
  Pn.tourBox = function () {
    const tr = T.tour();
    if (!tr) return '';
    const own = Object.keys(T.S.tourOwn || {}).filter((id) => T.S.tourOwn[id]).map((id) => D.person(id)).filter(Boolean);
    const edit = T.canTour();
    return '<section class="box"><div class="hd"><h2>Trasa: ' + esc(tr.name) + '</h2>' + T.etap(1) + '</div><p class="mut" style="margin:0">' + T.t('najpierw_pr_by_w_filharmonii_potem_pi_konc') + ' ' + esc(tr.cities) + ' · ' + D.range(tr.from, tr.to) + T.t('wykonawca_spoza_etatu_ma_aplikacj_do') + D.dayLong(tr.accessTo) + '. ' + T.t('godziny_wyjazdu_zapisuje') + '</p>'
      + '<div class="tw"><table class="tbl"><thead><tr><th scope="col" style="width:14%">' + T.t('dzie') + '</th><th scope="col" style="width:16%">' + T.t('plan') + '</th><th scope="col">' + T.t('godzina_i_miejsce') + '</th><th scope="col" style="width:26%">' + T.t('hotel') + '</th>' + (edit ? '<th scope="col" style="width:10%"></th>' : '') + '</tr></thead><tbody>'
      + tr.legs.map((leg) => '<tr><td class="tn"><b>' + D.day(leg.d) + '</b> ' + D.wds(leg.d) + '</td><td>' + tourKind[leg.kind] + '</td><td><b>' + esc(leg.title) + '</b><br><span class="mut" style="font-size:13px">' + tourWhen(leg) + '<br>' + esc(leg.text) + '</span></td><td>' + (leg.hotel ? '<b>' + esc(leg.hotel) + '</b><br><span class="mut" style="font-size:13px">' + esc(leg.addr) + '<br>' + esc(leg.inn) + '<br>' + esc(leg.out) + ' · ' + esc(leg.room) + '</span>' : '—') + '</td>' + (edit ? '<td><button type="button" class="btn l sm" data-a="tourOpen" data-v="' + leg.id + '">' + T.t('edytuj') + '</button></td>' : '') + '</tr>').join('')
      + '</tbody></table></div>' + (own.length ? '<p class="mut" style="margin:0;font-size:13px">' + T.t('jad_w_asnym_samochodem') + ' ' + own.map((p) => esc(p.n)).join(', ') + '.</p>' : '<p class="mut" style="margin:0;font-size:13px">' + T.t('nikt_nie_zg_osi_jazdy_w_asnym_samochodem_z') + '</p>') + '<a class="btn l sm" style="align-self:flex-start" href="#/app/trasa">' + T.t('plan_w_telefonie_wykonawcy') + '</a></section>';
  };
  Pn.screens.harmonogram = function () {
    const S = T.S, h0 = S.p.h;
    const seg = '<div class="seg" role="group" aria-label="' + T.t('widok') + '">' + [['month', T.t('miesi_c')], ['week', T.t('tydzie')], ['list', T.t('lista')]].map((x) => '<button type="button" class="' + (h0.view === x[0] ? 'on' : '') + '" aria-pressed="' + (h0.view === x[0]) + '" data-a="hView" data-v="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>';
    const sea = h0.season || 'now';
    const seaBtn = (id, label) => '<button type="button" class="chip' + (sea === id ? ' on' : '') + '" aria-pressed="' + (sea === id) + '" data-a="hSeason" data-v="' + id + '">' + label + '</button>';
    let h = Pn.head(sea === 'arch' ? T.t('archiwum_sezonu') : sea === 'draft' ? T.t('wersja_robocza_sezonu') : T.t('harmonogram'), sea === 'arch' ? T.t('sezon_2025_2026_tylko_do_odczytu') : sea === 'draft' ? T.t('sezon_2027_28_widzi_biuro') : T.t('sezon_2026_2027_opublikowany_1_grudnia_wer'), seg + (sea === 'now' ? '<button type="button" class="btn" data-a="hAdd">' + ic('plus') + ' ' + T.t('dodaj_wydarzenie') + '</button>' : ''));
    h += '<div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;justify-content:space-between"><div style="display:flex;gap:6px;flex-wrap:wrap">' + seaBtn('arch', '2025/2026 · ' + T.t('archiwum')) + seaBtn('now', '2026/2027 · ' + T.t('opublikowany')) + seaBtn('draft', '2027/2028 · ' + T.t('wersja_robocza')) + '</div>'
      + '<div class="leg">' + Object.keys(D.KINDS).map((k) => '<span><i style="--c:' + D.KINDS[k].c + '"></i>' + D.KINDS[k].label + '</span>').join('') + '</div></div>';
    const seriesNames = [];
    S.ev.forEach((e) => { const n = (e.series || '').trim(); if (n && seriesNames.indexOf(n) < 0) seriesNames.push(n); });
    if (sea === 'now' && seriesNames.length) h += '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><label class="mut" for="hSeries">' + T.t('cykl') + '</label><select id="hSeries" class="in" style="width:auto;min-height:40px" data-ac="hSeries"><option value="">' + T.t('wszystkie_cykle') + '</option>' + seriesNames.sort((a, b) => a.localeCompare(b, T.locale === 'en' ? 'en' : 'pl')).map((n) => '<option value="' + esc(n) + '"' + ((h0.series || '') === n ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select></div>';
    const loose = S.ev.filter((e) => e.outSeason);
    if (sea === 'now' && loose.length) h += '<div class="note">' + loose.length + (loose.length === 1 ? T.t('termin_jest') : T.t('termin_w_jest')) + T.t('poza_sezonem') + '<button type="button" class="btn g sm" data-a="hOut">' + (h0.showOut ? T.t('ukryj_list') : T.t('poka_list')) + '</button>' + (h0.showOut ? '<ul style="margin:8px 0 0;padding-left:18px">' + loose.map((e) => '<li><button type="button" class="btn g sm" data-a="drawer" data-v="hev|' + e.id + '">' + D.day(e.d) + ' · ' + esc(e.title) + '</button></li>').join('') + '</ul>' : '') + '</div>';
    if (sea === 'arch') {
      const arch = [[D.fmtDue('12 gru 2025'), T.t('koncert_miko_ajkowy'), D.HALLS.koncertowa.name, '18:00'], [D.fmtDue('31 gru 2025'), 'Koncert sylwestrowy', D.HALLS.koncertowa.name, '19:30'], [D.fmtDue('1 sty 2026'), 'Koncert noworoczny', D.HALLS.koncertowa.name, '17:00'], [D.fmtDue('14 mar 2026'), T.t('wiecz_r_brahmsa'), D.HALLS.koncertowa.name, '19:00']];
      return h + '<div class="note">' + T.t('sezon_zamkni_ty_wydarze_nie_da_si_przesun') + '</div><div class="tw"><table class="tbl"><thead><tr><th scope="col">' + T.t('data') + '</th><th scope="col">' + T.t('wydarzenie') + '</th><th scope="col">' + T.t('sala') + '</th><th scope="col">' + T.t('godzina') + '</th></tr></thead><tbody>' + arch.map((r) => '<tr><td class="tn">' + r[0] + '</td><td><b>' + r[1] + '</b></td><td>' + r[2] + '</td><td class="tn">' + r[3] + '</td></tr>').join('') + '</tbody></table></div>';
    }
    if (sea === 'draft') {
      const rows = D.DRAFT.concat((S.p.pl && S.p.pl.added) || []);
      return h + '<div class="note">' + T.t('wersja_robocza_nie_wchodzi_do_grafiku_wyko') + '</div><div class="tw"><table class="tbl"><thead><tr><th scope="col">' + T.t('data') + '</th><th scope="col">' + T.t('koncert') + '</th><th scope="col">' + T.t('program') + '</th></tr></thead><tbody>' + rows.map((r) => '<tr><td class="tn">' + esc(D.fmtDue(r.date)) + '</td><td><b>' + esc(r.title) + '</b></td><td>' + esc(r.prog) + '</td></tr>').join('') + '</tbody></table></div><a class="btn l" style="align-self:flex-start" href="#/panel/planowanie">' + T.t('otw_rz_planowanie_sezonu') + '</a>';
    }
    const chip = (e) => e.rental ? '<button type="button" class="ev" style="--c:#2F4F7A;--cb:#E8EEF6" data-a="pnToastOnly" data-v="' + esc(e.title + ', ' + e.start + '–' + e.end + T.t('termin_jest_zablokowany')) + '" title="' + esc(e.title) + '"><b>' + e.start + '</b> ' + esc(e.title) + '</button>' : '<button type="button" class="ev' + (e.change ? ' chg' : '') + '" style="--c:' + T.kind(e).c + ';--cb:' + T.kind(e).cb + '" data-a="drawer" data-v="hev|' + e.id + '" title="' + esc(e.title) + '"><b>' + e.start + '</b> ' + esc(e.title) + '</button>';
    const dayItems = (d) => S.ev.filter((e) => e.d === d && !e.outSeason && (!(h0.series) || e.series === h0.series)).concat(rentals(d)).sort((a, b) => String(a.start).localeCompare(String(b.start)));
    const mon = h0.month === 'jan' ? 'jan' : 'dec';
    const weekId = h0.week || 'dec';
    const weeks = { dec: [T.t('tydzien_7_13_grudnia'), [7, 8, 9, 10, 11, 12, 13]], tour: [T.t('tydzien_4_10_stycznia'), [35, 36, 37, 38, 39, 40, 41]], back: [T.t('tydzien_11_17_stycznia'), [42, 43, 44, 45, 46, 47, 48]] };
    const pick = (act, id, label, on) => '<button type="button" class="chip' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-a="' + act + '" data-v="' + id + '">' + label + '</button>';
    if (h0.view === 'month') {
      const wd = [T.t('poniedzia_ek_2'), T.t('wtorek'), T.t('roda_2'), T.t('czwartek'), T.t('pi_tek_2'), T.t('sobota'), T.t('niedziela')].map((w) => '<div class="wd" role="columnheader">' + w.slice(0, 3) + '<span class="sr">' + w.slice(3) + '</span></div>').join('');
      let g = '<div class="mg" role="grid" aria-label="' + (mon === 'jan' ? T.t('stycze_2027') : T.t('grudzie_2026')) + '">' + wd;
      if (mon === 'jan') {
        for (let i = 0; i < 4; i++) g += '<div class="d out"><span class="n"></span></div>';
        for (let n = 1; n <= 31; n++) { const d = 31 + n; g += '<div class="d" role="gridcell"><span class="n">' + n + '</span>' + dayItems(d).map(chip).join('') + '</div>'; }
      } else {
        g += '<div class="d out"><span class="n">' + T.t('30_lis') + '</span></div>';
        for (let d = 1; d <= 31; d++) g += '<div class="d' + (d === D.TODAY ? ' td' : '') + (d < D.TODAY ? ' out' : '') + '" role="gridcell"><span class="n">' + d + '</span>' + dayItems(d).map(chip).join('') + '</div>';
        [T.t('sty_1'), T.t('sty_2'), T.t('sty_3')].forEach((x) => { g += '<div class="d out"><span class="n">' + x + '</span></div>'; });
      }
      h += '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><h2 class="serif" style="margin:0;font-size:28px">' + (mon === 'jan' ? T.t('stycze_2027') : T.t('grudzie_2026')) + '</h2><div style="display:flex;gap:6px;flex-wrap:wrap">' + pick('hMonth', 'dec', T.t('grudzie'), mon === 'dec') + pick('hMonth', 'jan', T.t('stycze'), mon === 'jan') + '</div></div><p class="mut" style="margin:0;font-size:13px">' + T.t('obw_dka_zmiana_po_publikacji_stycze_pokazu') + '</p><div style="overflow-x:auto"><div style="min-width:760px">' + g + '</div></div>';
    } else if (h0.view === 'week') {
      const wk = weeks[weekId] || weeks.dec;
      h += '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><h2 class="serif" style="margin:0;font-size:28px">' + wk[0] + '</h2><div style="display:flex;gap:6px;flex-wrap:wrap">' + pick('hWeek', 'dec', '7–13 grudnia', weekId === 'dec') + pick('hWeek', 'tour', '4–10 stycznia', weekId === 'tour') + pick('hWeek', 'back', '11–17 stycznia', weekId === 'back') + '</div></div><div style="overflow-x:auto"><div style="display:grid;grid-template-columns:repeat(7,minmax(120px,1fr));gap:8px;min-width:860px">' + wk[1].map((d) => '<div class="box" style="padding:10px;gap:6px;' + (d === D.TODAY ? 'border-color:#1E1519' : '') + '"><b style="font-size:13px">' + D.wd(d) + ' ' + D.day(d) + '</b>' + (dayItems(d).map(chip).join('') || '<span class="mut" style="font-size:12px">' + T.t('wolne') + '</span>') + '</div>').join('') + '</div></div>';
    } else {
      h += '<div class="tw"><table class="tbl"><thead><tr><th scope="col" style="width:12%">' + T.t('dzie') + '</th><th scope="col" style="width:28%">' + T.t('wydarzenie') + '</th><th scope="col" style="width:14%">' + T.t('rodzaj') + '</th><th scope="col" style="width:16%">' + T.t('sala') + '</th><th scope="col" style="width:12%">' + T.t('godzina') + '</th><th scope="col">' + T.t('obsada') + '</th></tr></thead><tbody>' + Pn.upcoming().filter((e) => !e.outSeason && (!(h0.series) || e.series === h0.series)).map((e) => { const c = T.isTutti(e) ? T.castTotal(e) : null; return '<tr class="click" data-a="drawer" data-v="hev|' + e.id + '" tabindex="0"><td class="tn"><b>' + D.day(e.d) + '</b> ' + D.wds(e.d) + '</td><td>' + esc(e.title) + (e.change ? ' <span class="b wn">' + T.t('zmiana') + '</span>' : '') + '</td><td><span class="b" style="background:' + T.kind(e).cb + ';color:' + T.kind(e).c + '">' + T.kind(e).label + '</span></td><td>' + D.HALLS[e.hall].name + '</td><td class="tn">' + T.evTime(e) + '</td><td>' + (c ? '<span class="b ' + (c.gaps.length ? 'wn' : 'ok') + '">' + c.have + '/' + c.need + '</span>' : '<span class="mut">' + T.t('sk_ad_zespo_u') + '</span>') + '</td></tr>'; }).join('') + '</tbody></table></div>';
    }
    h += Pn.tourBox();
    const later = ((T.S.f && T.S.f.s && T.S.f.s.extra) || []).filter((x) => (x.month || 12) !== 12);
    if (later.length) {
      const months = ['', 'stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', T.t('wrze_nia'), T.t('pa_dziernika'), 'listopada', 'grudnia'];
      h += '<section class="box"><h2>' + T.t('wynajem_poza_grudniem') + '</h2><p class="mut" style="margin:0">' + T.t('harmonogram_miesi_ca_pokazuje_grudzie_te_t') + '</p>' + later.map((x) => '<div class="li" style="min-height:48px"><span style="flex:1"><b>' + x.d + ' ' + (months[x.month] || '') + '</b><br><span class="mut" style="font-size:13px">' + esc(x.client) + ' · ' + (D.HALLS[x.room] ? D.HALLS[x.room].name : esc(x.room)) + ' · ' + x.start + '–' + x.end + '</span></span></div>').join('') + '</section>';
    }
    return h;
  };
  Pn.drawers.tech = function (id) {
    const list = T.S.techIssues || [];
    const one = list.find((t) => t.id === id);
    const rows = (one ? [one] : list);
    const b = rows.length ? rows.map((t) => { const e = T.ev(t.ev); return '<div class="note wn"><b>' + esc(t.cat) + ' · ' + esc(t.who) + '</b><br>' + (e ? esc(e.title) + ', ' + D.day(e.d) + ': ' : '') + esc(t.text) + '</div>'; }).join('') : '<p class="note">' + T.t('brak_zg_osze') + '</p>';
    return Pn.drawer(T.t('zg_oszenia_techniczne'), T.t('zaplecze'), b, '');
  };
  Pn.drawers.hev = function (id) {
    const S = T.S, e = T.ev(id); if (!e) return '';
    const ed = S.p.h.edit && S.p.h.edit.id === id ? S.p.h.edit : null;
    const k = T.kind(e), pr = D.PROG[e.prog];
    let b = '<div style="display:flex;gap:8px;flex-wrap:wrap"><span class="b" style="background:' + k.cb + ';color:' + k.c + '">' + k.label + '</span>' + (e.series ? '<span class="b">' + T.t('cykl_colon') + esc(e.series) + '</span>' : '') + (e.change ? '<span class="b wn">' + T.t('zmienione_spacja') + e.change.at + '</span>' : '') + '</div>';
    const tab = S.p.h.tab || 'details';
    if (!ed) {
      b += tabs([['details', T.t('szczeg_y')], ['program', 'Program'], ['scenario', T.t('scenariusz')], ['requirements', T.t('wymagania_sk_adu')], ['sheet', T.t('nuty')], ['day', T.t('plan_dnia')], ['materials', T.t('materia_y')]], tab, 'hTab');
      if (tab === 'program') {
        b += pr ? '<p style="margin:0;line-height:1.55"><b>' + esc(pr.name) + '</b><br><span class="mut">' + T.t('dyryguje_lower') + esc(pr.cond) + '</span></p>' : '<p class="mut">' + T.t('program_nie_jest_jeszcze_wpisany') + '</p>';
        return Pn.drawer(esc(e.title), T.t('wydarzenie'), b, '');
      }
      if (tab === 'scenario') {
        b += '<p style="margin:0;line-height:1.55">' + esc(e.note || T.t('scenariusz_konferansjera_pojawi_si_tutaj_p')) + '</p>';
        return Pn.drawer(esc(e.title), T.t('wydarzenie'), b, '');
      }
      if (tab === 'requirements') {
        const secs = T.isTutti(e) ? D.SECTIONS : (e.sections || []).map((id) => D.sec(id));
        b += '<div class="tw"><table class="tbl"><thead><tr><th>' + T.t('sekcja_2') + '</th><th class="r">' + T.t('wymagane_2') + '</th></tr></thead><tbody>' + secs.map((s) => '<tr><td>' + esc(s.name) + '</td><td class="r tn">' + (s.target || '—') + '</td></tr>').join('') + '</tbody></table></div>';
        return Pn.drawer(esc(e.title), T.t('wydarzenie'), b, '');
      }
      if (tab === 'sheet') {
        const files = (D.NUTY && D.NUTY.files) || [];
        b += files.slice(0, 4).map((f) => '<div class="li" style="min-height:44px"><span style="flex:1"><b>' + esc(f.name) + '</b><br><span class="mut" style="font-size:12px">' + esc(f.note) + '</span></span></div>').join('') || '<p class="mut">' + T.t('brak_nut_przypi_tych_do_wydarzenia') + '</p>';
        return Pn.drawer(esc(e.title), T.t('wydarzenie'), b, '');
      }
      if (tab === 'day') {
        const items = (S.dayPlan && S.dayPlan[e.id]) || [{ at: e.start, title: e.kind === 'koncert' || e.kind === 'wyjazd' ? T.t('koncert') : e.title, place: D.HALLS[e.hall].name }];
        b += '<form class="box" style="padding:12px;gap:8px" data-a="hDayAdd" data-v="' + e.id + '"><input class="in" id="dayT" placeholder="' + T.t('np_pr_ba_orkiestry_data_m') + '" data-m="p.h.dayTitle"><input class="in" id="dayS" type="time" data-m="p.h.dayAt"><input class="in" id="dayP" placeholder="Miejsce" data-m="p.h.dayPlace"><button type="button" class="btn sm" data-a="hDayAdd" data-v="' + e.id + '">' + T.t('dodaj_punkt_planu') + '</button></form>';
        b += '<ol style="margin:0;padding-left:18px">' + items.map((it) => '<li style="margin:6px 0"><b>' + esc(it.at) + ' · ' + esc(it.title) + '</b><br><span class="mut" style="font-size:13px">' + esc(it.place || 'Miejsce do ustalenia') + '</span></li>').join('') + '</ol>';
        return Pn.drawer(esc(e.title), T.t('wydarzenie'), b, '');
      }
      if (tab === 'materials') {
        const files = (S.materials && S.materials[e.id]) || [{ name: 'Program.pdf', note: T.t('program_koncertu') }, { name: 'Partie.pdf', note: T.t('nuty_dla_obsady') }];
        b += files.map((f) => '<div class="li" style="min-height:44px"><span style="flex:1"><b>' + esc(f.name) + '</b><br><span class="mut" style="font-size:12px">' + esc(f.note) + '</span></span></div>').join('');
        b += '<button type="button" class="btn l" data-a="hMatAdd" data-v="' + e.id + '">' + T.t('dodaj_materia') + '</button>';
        return Pn.drawer(esc(e.title), T.t('wydarzenie'), b, '');
      }
      const hotel = T.legByEv(e.id);
      const clock = T.tourClock(hotel).map((bit) => '<div class="irow">' + ic('clock') + '<span><b class="tn">' + esc(bit.at || '—') + '</b> ' + esc(bit.text) + '</span></div>').join('');
      b += '<div>' + '<div class="irow">' + ic('cal') + '<span>' + D.wd(e.d) + ', ' + D.dayLong(e.d) + '</span></div><div class="irow">' + ic('clock') + '<span>' + T.evTime(e) + (e.was && !(e.change && e.change.plan) ? '<br><span class="mut" style="font-size:13px">' + T.t('by_o_3') + ' ' + e.was + T.t('zmieni_2') + e.change.by + T.t('pow_d_2') + e.change.why + '</span>' : '') + '</span></div><div class="irow">' + ic('pin') + '<span>' + D.HALLS[e.hall].name + '</span></div>' + (e.bus ? '<div class="irow">' + ic('bus') + '<span>' + esc(e.bus) + '</span></div>' : '') + (hotel && hotel.hotel ? '<div class="irow">' + ic('home') + '<span>' + esc(hotel.hotel) + '<br><span class="mut" style="font-size:13px">' + esc(hotel.addr) + ' · ' + esc(hotel.room) + '<br>' + T.t('zameldowanie_spacja') + esc(hotel.inn) + T.t('wymeldowanie_spacja') + esc(hotel.out) + '<br>' + T.t('wyjazd_br') + esc(hotel.depart) + '</span></span></div>' : '') + clock + (pr ? '<div class="irow">' + ic('music') + '<span>' + pr.name + '<br><span class="mut" style="font-size:13px">' + T.t('dyryguje_lower') + pr.cond + '</span></span></div>' : '') + '<div class="irow">' + ic('users') + '<span>' + (T.isTutti(e) ? T.t('orkiestra_w_pe_nym_sk_adzie_2') + T.castTotal(e).have + '/' + T.castTotal(e).need : T.t('sk_ad_2') + (e.sections || []).map((s) => D.sec(s).name).join(', ')) + '</span></div></div>';
      const rid = (S.riders || {})[e.id], ready = !!T.stageReadyOf(e.id);
      if ((rid && rid.by) || ready) {
        b += '<h3 style="margin:4px 0 0;font-size:15px">' + T.t('zaplecze_techniczne') + '</h3>' + (ready ? '<div class="note ok">' + ic('check') + ' Scena gotowa.</div>' : '<div class="note">' + T.t('scena_jeszcze_niegotowa') + '</div>');
        if (rid && rid.by) b += '<div class="tw"><table class="tbl"><tbody>' + [[T.t('krzes_a'), rid.chairs], ['Pulpity', rid.stands], ['Instrumenty', rid.gear], [T.t('nag_o_nienie_mowy'), rid.mic], [T.t('d_wi_k_i_wiat_o'), rid.sound]].map((r) => '<tr><th scope="row" style="text-align:left;width:34%">' + r[0] + '</th><td>' + esc(r[1] || '–') + '</td></tr>').join('') + '</tbody></table></div><p class="mut" style="margin:0;font-size:13px">' + T.t('zapisa_2') + ' ' + esc(rid.by) + ', ' + esc(rid.at) + '.</p>';
      }
      if (T.isTutti(e) && Pn.staffingGaps(e).length) b += '<button type="button" class="task" style="width:100%;text-align:left" data-a="goFill" data-v="' + e.id + '|' + Pn.staffingGaps(e)[0].sec.id + '"><span class="pr" style="background:#8A3D08"></span><span style="flex:1"><span class="t">' + T.t('braki_w_sk_adzie') + '</span><br><span class="s">' + Pn.staffingGaps(e).map((g) => g.sec.name + ' −' + g.gap).join(', ') + '</span></span><span class="btn sm l">' + T.t('uzupe_nij_braki') + '</span></button>';
      const tourLeg = e.tour && T.legByEv(e.id);
      const tourBtn = tourLeg && T.canTour() ? '<button type="button" class="btn" data-a="tourOpen" data-v="' + tourLeg.id + '">' + ic('edit') + ' Godzina wyjazdu i hotel</button>' : '';
      return Pn.drawer(esc(e.title), T.t('wydarzenie'), b, tourBtn + '<button type="button" class="btn' + (tourBtn ? ' l' : '') + '" data-a="hEdit" data-v="' + e.id + '">' + ic('edit') + ' ' + T.t('zmie_termin_lub_sal') + '</button><button type="button" class="btn l" data-a="hTpl" data-v="' + e.id + '">' + T.t('zapisz_jako_szablon') + '</button>');
    }
    const clash = hallClash(e.id, +ed.d, ed.start, ed.end, ed.hall);
    const oldT = e.start + '–' + e.end, newT = ed.start + '–' + ed.end;
    const changed = +ed.d !== e.d || ed.start !== e.start || ed.end !== e.end || ed.hall !== e.hall;
    const wide = !!(e.tour || e.kind === 'wyjazd' || +ed.d > 31);
    b += '<div class="grid" style="grid-template-columns:1fr 1fr;gap:10px"><div class="fld" style="grid-column:1/-1"><label for="hD">' + T.t('dzie') + '</label><select id="hD" class="in" data-m="p.h.edit.d">' + dayOpts(ed.d, wide) + '</select></div><div class="fld"><label for="hS">' + T.t('pocz_tek') + '</label><input id="hS" class="in" type="time" data-m="p.h.edit.start" data-live value="' + ed.start + '"></div><div class="fld"><label for="hE">' + T.t('koniec') + '</label><input id="hE" class="in" type="time" data-m="p.h.edit.end" data-live value="' + ed.end + '"></div><div class="fld" style="grid-column:1/-1"><label for="hH">' + T.t('sala') + '</label><select id="hH" class="in" data-m="p.h.edit.hall">' + hallOpts(ed.hall, wide) + '</select></div><div class="fld" style="grid-column:1/-1"><label for="hW">' + T.t('pow_d_zobacz_wykonawcy') + '</label><input id="hW" class="in" data-m="p.h.edit.why" value="' + esc(ed.why) + '"></div></div>';
    if (clash.length) b += '<div class="note wn">' + ic('alert') + T.t('sala_zaj_ta') + clash.map((c) => esc(c.title) + ' ' + T.evTime(c)).join(', ') + '.</div>';
    if (changed) b += '<div class="box" style="padding:14px;gap:10px;background:#FAF8F8"><b style="font-size:14px">' + T.t('powiadom_o_zmianie') + '</b><span style="font-size:14px">' + audience(e) + ' ' + T.t('os_b_z_obsady_dostanie') + '</span><div class="push" style="position:static;box-shadow:none"><span class="av">T</span><span style="display:flex;flex-direction:column;gap:1px"><b>Zmiana: ' + esc(e.title) + '</b><span>' + D.day(+ed.d) + ', ' + newT + (newT !== oldT || +ed.d !== e.d ? T.t('by_o_2') + D.day(e.d) + ', ' + oldT + ')' : '') + (ed.hall !== e.hall ? ', sala: ' + D.HALLS[ed.hall].name : '') + '</span></span></div><button type="button" class="opt" style="text-align:left" role="checkbox" aria-checked="' + S.p.h.notify + '" data-a="hNotify"><span class="chk' + (S.p.h.notify ? ' on' : '') + '">' + (S.p.h.notify ? ic('check') : '') + '</span><span style="flex:1;font-size:14px">' + T.t('wy_lij_powiadomienie_do_aplikacji_i_push') + '</span></button></div>';
    return Pn.drawer(T.t('zmie') + esc(e.title), T.t('wydarzenie'), b, '<button type="button" class="btn" data-a="hSave" data-v="' + e.id + '"' + (changed ? '' : ' disabled') + '>' + (clash.length ? T.t('zapisz_mimo_kolizji') : T.t('zapisz_i_powiadom')) + '</button><button type="button" class="btn l" data-a="hEditCancel">' + T.t('anuluj') + '</button>');
  };
  Pn.drawers.tleg = function (id) {
    const d = T.S.ui.tleg;
    if (!d || d.id !== id) return '';
    if (!T.canTour()) return Pn.drawer('Plan trasy', tourKind[d.kind] || '', '<p class="note">' + T.t('godziny_wyjazdu_i_hotele_zmienia_inspektor_albo_') + '</p>', '');
    const days = Array.from({ length: 50 }, (_, i) => i + 1);
    const fld = (id, label, inner, wide) => '<div class="fld"' + (wide ? ' style="grid-column:1/-1"' : '') + '><label for="' + id + '">' + label + '</label>' + inner + '</div>';
    const time = (fid, key, live) => '<input id="' + fid + '" class="in" type="time" data-m="ui.tleg.' + key + '"' + (live ? ' data-live' : '') + ' value="' + esc(d[key] || '') + '">';
    const text = (fid, key) => '<input id="' + fid + '" class="in" data-m="ui.tleg.' + key + '" value="' + esc(d[key] || '') + '">';
    const ride = T.tourRide(d);
    const rideWord = (d.kind === 'proba' || d.kind === 'gen') ? 'Czas na miejscu' : 'Czas przejazdu';
    let b = '<div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">'
      + fld('tlT', T.t('nazwa'), text('tlT', 'title'), true)
      + fld('tlD', T.t('dzie'), '<select id="tlD" class="in" data-m="ui.tleg.d">' + days.map((n) => '<option value="' + n + '"' + (+d.d === n ? ' selected' : '') + '>' + D.day(n) + ', ' + D.wds(n) + '</option>').join('') + '</select>', true)
      + fld('tlS', d.kind === 'wyjazd' || d.kind === 'powrot' ? 'Godzina wyjazdu' : T.t('pocz_tek'), time('tlS', 'depart', true))
      + fld('tlA', d.kind === 'proba' || d.kind === 'gen' ? 'Koniec' : 'Przyjazd', time('tlA', 'arrive', true));
    b += '<p class="note" style="grid-column:1/-1;margin:0">' + rideWord + ': <b>' + (ride || T.t('uzupe_nij_obie_godziny')) + '</b>' + T.t('wynika_z_godziny_wyjazdu_i_przyjazdu') + '</p>';
    const pause = d.pause || { on: false, at: '', min: '', text: '' };
    b += '<div class="fld" style="grid-column:1/-1"><button type="button" class="opt" style="text-align:left" role="checkbox" aria-checked="' + !!pause.on + '" data-a="tourPause"><span class="chk' + (pause.on ? ' on' : '') + '">' + (pause.on ? ic('check') : '') + '</span><span style="flex:1;font-size:14px">' + (pause.on ? 'Jest przerwa w trakcie' : 'Bez przerwy w trakcie') + '</span></button></div>';
    if (pause.on) {
      b += fld('tlPt', 'Godzina przerwy', time('tlPt', 'pause.at'))
        + fld('tlPm', 'Ile minut', '<input id="tlPm" class="in" inputmode="numeric" data-m="ui.tleg.pause.min" value="' + esc(pause.min || '') + '">')
        + fld('tlPx', 'Co w przerwie', text('tlPx', 'pause.text'), true);
    }
    const marks = (d.marks || []).slice();
    b += '<div class="fld" style="grid-column:1/-1"><span class="lbl">' + T.t('informacje_na_godzin') + '</span><p class="mut" style="margin:4px 0 8px;font-size:13px">' + T.t('wpis_siedzi_w_czasie_tego_dnia_za_adunek_z') + '</p>';
    marks.forEach((m, i) => {
      b += '<div style="display:grid;grid-template-columns:110px 1fr auto;gap:8px;align-items:center;margin-bottom:8px"><input class="in" type="time" aria-label="Godzina informacji" data-m="ui.tleg.marks.' + i + '.at" value="' + esc(m.at || '') + '"><input class="in" aria-label="' + T.t('tre_informacji_data_m') + '" data-m="ui.tleg.marks.' + i + '.text" value="' + esc(m.text || '') + '"><button type="button" class="btn g sm" data-a="tourMarkDel" data-v="' + i + '" aria-label="' + T.t('usu_informacj') + '">' + T.t('usu') + '</button></div>';
    });
    b += '<button type="button" class="btn l sm" data-a="tourMarkAdd">' + ic('plus') + ' ' + T.t('dodaj_informacj') + '</button></div>';
    if (d.kind === 'wyjazd') {
      b += fld('tlC', T.t('pocz_tek_koncertu'), time('tlC', 'concert'))
        + fld('tlE', 'Koniec koncertu', time('tlE', 'cend'))
        + fld('tlH', 'Hotel', text('tlH', 'hotel'), true)
        + fld('tlAd', 'Adres', text('tlAd', 'addr'), true)
        + fld('tlIn', 'Zameldowanie', text('tlIn', 'inn'))
        + fld('tlOut', 'Wymeldowanie', text('tlOut', 'out'))
        + fld('tlR', 'Pokoje', text('tlR', 'room'), true);
    }
    b += fld('tlN', T.t('notatka_dla_wykonawc_w'), '<textarea id="tlN" class="in" rows="3" data-m="ui.tleg.text">' + esc(d.text || '') + '</textarea>', true) + '</div>';
    b += '<p class="mut" style="margin:0;font-size:13px">' + T.t('zapis_aktualizuje_koncert_hotel_i_o_czasu') + '</p>';
    return Pn.drawer(T.t('edytuj') + ': ' + esc(d.title), tourKind[d.kind] || T.t('trasa'), b, '<button type="button" class="btn" data-a="tourSave">' + T.t('zapisz') + '</button><button type="button" class="btn l" data-a="pnClose">' + T.t('anuluj') + '</button>');
  };
  Object.assign(T.A, {
    hEdit: (v) => { const e = T.ev(v); T.S.p.h.edit = { id: v, d: e.d, start: e.start, end: e.end, hall: e.hall, why: '' }; },
    hEditCancel: () => { T.S.p.h.edit = null; },
    hRemind: (v) => { const e = T.ev(v), acked = 48 + Object.keys(T.S.ack).filter((x) => x.endsWith(':' + v)).length; T.S.ui.hRem = v; T.toast(T.t('przypomnienie_wys_ane_do') + (62 - acked) + T.t('os_b_kt_re_jeszcze_nie_potwierdzi_y')); if (T.scenHook) T.scenHook('hRemind', e); },
    hNotify: () => { T.S.p.h.notify = !T.S.p.h.notify; },
    tourOpen: (id) => {
      const leg = (T.tour().legs || []).find((l) => l.id === id);
      if (!leg) return;
      const copy = JSON.parse(JSON.stringify(leg));
      copy.pause = copy.pause || { on: false, at: '', min: '', text: '' };
      copy.marks = copy.marks || [];
      T.S.ui.tleg = copy;
      T.S.ui.drawer = { kind: 'tleg', id: id };
    },
    tourPause: () => {
      const d = T.S.ui.tleg; if (!d) return;
      d.pause = d.pause || { on: false, at: '', min: '', text: '' };
      d.pause.on = !d.pause.on;
      if (d.pause.on && !d.pause.at) d.pause.at = '12:00';
    },
    tourMarkAdd: () => {
      const d = T.S.ui.tleg; if (!d) return;
      d.marks = d.marks || [];
      d.marks.push({ id: 'n' + Date.now().toString(36), at: '12:00', text: '' });
    },
    tourMarkDel: (i) => {
      const d = T.S.ui.tleg; if (!d || !d.marks) return;
      d.marks.splice(+i, 1);
    },
    tourSave: () => {
      if (!T.canTour()) { T.toast(T.t('godziny_wyjazdu_hotele')); return; }
      const draft = T.S.ui.tleg;
      const tr = T.tour();
      const leg = draft && (tr.legs || []).find((l) => l.id === draft.id);
      if (!leg) return;
      const sig = (l) => [+l.d, l.depart, l.arrive, l.concert, l.cend, l.title, l.hotel, l.addr, l.inn, l.out, l.room, l.text, l.pause && l.pause.on ? [l.pause.at, l.pause.min, l.pause.text].join('|') : '', (l.marks || []).filter((m) => (m.text || '').trim()).map((m) => m.at + '|' + m.text.trim()).sort().join(';')].join('§');
      const before = sig(leg);
      const prevD = +leg.d;
      Object.assign(leg, draft);
      leg.d = +leg.d || leg.d;
      leg.marks = (leg.marks || []).filter((m) => (m.text || '').trim());
      T.shiftStay(leg, prevD);
      const ride = T.tourRide(leg);
      const e = leg.ev && T.ev(leg.ev);
      if (e) {
        e.d = +leg.d;
        e.title = leg.title || e.title;
        if (leg.kind === 'wyjazd') {
          e.start = leg.concert || e.start;
          e.end = leg.cend || e.end;
          e.bus = T.t('wyjazd_cap') + (leg.depart || '') + (leg.arrive ? T.t('przyjazd_oko_o') + leg.arrive : '') + (ride ? T.t('trwa_spacja') + ride : '') + (leg.pause && leg.pause.on ? T.t('przerwa_spacja') + (leg.pause.min || '') + T.t('min_o') + (leg.pause.at || '') + '.' : T.t('bez_przerwy'));
        } else if (leg.depart) {
          e.start = leg.depart;
          e.end = leg.arrive || e.end;
        }
      }
      T.tourSpan(tr);
      const changed = before !== sig(leg);
      const who = Pn.role().n;
      if (changed && e) {
        const bits = [];
        if (leg.kind === 'wyjazd' || leg.kind === 'powrot') bits.push('wyjazd ' + (leg.depart || '—') + (leg.arrive ? ', przyjazd ok. ' + leg.arrive : ''));
        else bits.push((leg.depart || '') + '–' + (leg.arrive || ''));
        if (leg.pause && leg.pause.on) bits.push('przerwa ' + (leg.pause.min || '?') + T.t('min_o') + (leg.pause.at || ''));
        else if (leg.kind === 'wyjazd' || leg.kind === 'powrot') bits.push('bez przerwy w drodze');
        (leg.marks || []).forEach((m) => { if ((m.text || '').trim()) bits.push((m.at || '') + ' ' + m.text.trim()); });
        if (leg.hotel) bits.push(leg.hotel + ', zameldowanie ' + (leg.inn || ''));
        e.change = { by: who, at: T.t('dzi_2') + D.NOW, why: 'zmiana planu trasy', plan: true, text: D.day(+leg.d) + ': ' + bits.map((b) => String(b).replace(/\.+$/, '')).join('. ') + '.' };
        Object.keys(T.S.ack).forEach((k) => { if (k.endsWith(':' + e.id)) delete T.S.ack[k]; });
        T.S.notif.push({ id: 'n-tr-' + e.id + Date.now().toString(36), to: 'ev:' + e.id, ic: 'clock', title: 'Zmiana planu: ' + e.title, text: e.change.text, time: T.t('teraz'), href: 'app/wydarzenie/' + e.id });
      }
      if (changed) T.S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who, what: T.t('zmieni_plan_trasy') + leg.title, diff: D.day(leg.d) + ' · wyjazd ' + (leg.depart || '—') + (leg.hotel ? ' · ' + leg.hotel : ''), obj: 'Trasa' });
      T.S.ui.drawer = null;
      T.toast(changed && e ? T.t('zapisano_obsada_dosta_a_powiadomienie_w_ap') : 'Zapisano. Plan trasy bez zmian.');
    },
    hSave: (v) => {
      if (!T.need('harm')) return;
      const S = T.S, e = T.ev(v), ed = S.p.h.edit, who = Pn.role().n;
      const was = (+ed.d !== e.d ? D.day(e.d) + ', ' : '') + e.start + '–' + e.end;
      const leg = T.legByEv(e.id);
      const prevD = leg && +leg.d;
      e.was = was; e.d = +ed.d; e.start = ed.start; e.end = ed.end; e.hall = ed.hall;
      e.change = { by: who, at: T.t('dzi_2') + D.NOW, why: (ed.why || '').trim() || 'zmiana organizacyjna' };
      if (leg) {
        leg.d = e.d;
        if (leg.kind === 'wyjazd') {
          leg.concert = e.start;
          leg.cend = e.end;
          const hall = D.HALLS[e.hall];
          if (hall && hall.ext) {
            const city = hall.name.split(',').pop().trim();
            if (city) { leg.title = T.t('koncert_colon') + city; e.title = leg.title; }
          }
        } else if (leg.depart != null) {
          leg.depart = e.start;
          leg.arrive = e.end;
        }
        T.shiftStay(leg, prevD);
        T.tourSpan(T.tour());
      }
      Object.keys(S.ack).forEach((k) => { if (k.endsWith(':' + e.id)) delete S.ack[k]; });
      if (S.p.h.notify) S.notif.push({ id: 'n-ch-' + e.id + Date.now().toString(36), to: 'ev:' + e.id, ic: 'clock', title: 'Zmiana: ' + e.title, text: D.day(e.d) + ', ' + e.start + '–' + e.end + T.t('by_o_2') + was + ').', time: T.t('teraz'), href: 'app/wydarzenie/' + e.id });
      S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who, what: 'Zmiana terminu: ' + e.title, diff: was + ' → ' + D.day(e.d) + ', ' + e.start + '–' + e.end, obj: T.t('harmonogram') });
      S.p.h.edit = null;
      T.toast(S.p.h.notify ? 'Zapisano. ' + audience(e) + T.t('os_b_dosta_o_powiadomienie_z_r_nic') : T.t('zapisano_bez_powiadomienia'));
      if (T.scenHook) T.scenHook('hSave', e);
    },
    hSeason: (v) => { T.S.p.h.season = v; },
    hSeries: (v) => { T.S.p.h.series = v; },
    hOut: () => { T.S.p.h.showOut = !T.S.p.h.showOut; },
    hTab: (v) => { T.S.p.h.tab = v; },
    hDayAdd: (v) => {
      const S = T.S, title = (S.p.h.dayTitle || '').trim(); if (!title) { T.toast(T.t('wpisz_nazw_punktu_planu')); return; }
      S.dayPlan = S.dayPlan || {}; S.dayPlan[v] = (S.dayPlan[v] || []).concat([{ at: S.p.h.dayAt || '10:00', title, place: S.p.h.dayPlace || '' }]);
      S.p.h.dayTitle = ''; T.toast(T.t('plan_dnia_zosta_zaktualizowany'));
    },
    hMatAdd: (v) => { T.S.materials = T.S.materials || {}; T.S.materials[v] = (T.S.materials[v] || [{ name: 'Program.pdf', note: T.t('program_koncertu') }, { name: 'Partie.pdf', note: T.t('nuty_dla_obsady') }]).concat([{ name: T.t('materia') + ((T.S.materials[v] || []).length + 1), note: 'Dodany w panelu' }]); T.toast(T.t('materia_dodany')); },
    hAdd: () => { if (!T.need('harm')) return; T.S.ui.modal = { kind: 'hadd' }; T.S.p.h.add = { tpl: 'tp1', title: T.t('pr_ba_tutti'), d: 16, start: '10:00', end: '13:00', hall: 'koncertowa', kind: 'proba', series: '' }; T.S.p.h.tplNew = null; },
    hTpl: (v) => { const t = D.TEMPLATES.find((x) => x.id === v); Object.assign(T.S.p.h.add, { tpl: v, title: t.name, start: t.start, end: t.end, hall: t.hall, kind: t.kind }); },
    hTplNew: () => { T.S.p.h.tplNew = { name: '', kind: 'koncert', start: '19:00', end: '21:00', hall: 'koncertowa' }; },
    hTplKind: (v) => { if (T.S.p.h.tplNew) T.S.p.h.tplNew.kind = v; },
    hTplSave: () => {
      const f = T.S.p.h.tplNew; if (!f || !f.name.trim()) { T.toast(T.t('wpisz_nazw_szablonu')); return; }
      const id = 'tp' + Date.now().toString(36);
      D.TEMPLATES.push({ id, name: f.name.trim(), kind: f.kind, dur: '', start: f.start, end: f.end, hall: f.hall });
      T.S.p.h.tplNew = null;
      T.A.hTpl(id);
      T.toast('Szablon zapisany: ' + f.name.trim() + '.');
    },
    hAddSave: () => {
      if (!T.need('harm')) return;
      const S = T.S, a = S.p.h.add;
      const e = { id: 'x' + Date.now().toString(36), d: +a.d, kind: a.kind, title: a.title || T.t('nowe_wydarzenie'), start: a.start, end: a.end, hall: a.hall, prog: 'ny', fresh: true, series: (a.series || '').trim() };
      if (a.kind === 'sekcyjna') e.sections = ['sk2'];
      if (a.kind === 'kameralny') e.sections = ['kw'];
      S.ev.push(e);
      S.notif.push({ id: 'n-add-' + e.id, to: 'ev:' + e.id, ic: 'cal', title: T.t('nowe_wydarzenie'), text: e.title + ', ' + D.day(e.d) + ' ' + e.start + '–' + e.end + '.', time: T.t('teraz'), href: 'app/wydarzenie/' + e.id });
      S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: Pn.role().n, what: T.t('nowe_wydarzenie_colon') + e.title, diff: D.day(e.d) + ', ' + e.start + '–' + e.end + ', ' + D.HALLS[e.hall].name, obj: T.t('harmonogram') });
      S.ui.modal = null; S.p.h.view = 'month';
      T.toast(T.t('dodano_colon') + e.title + ', ' + D.day(e.d) + T.t('obsada_zobaczy_w_grafiku'));
    },
    hAddMode: (v) => { T.S.p.h.addMode = v; },
    cycleSave: () => {
      if (!T.need('harm')) return;
      const S = T.S, f = S.cycleForm, team = D.TEAMS.find((t) => t[0] === f.team), items = cycleItems(), id0 = Date.now().toString(36);
      items.forEach((x, i) => {
        const e = { id: 'c' + id0 + i, d: x.d, kind: f.team === 'sym' ? x.kind : x.kind === 'koncert' ? 'kameralny' : 'sekcyjna', title: x.title, start: x.start, end: x.end, hall: x.hall, prog: 'ny', fresh: true, cycle: id0, series: f.title };
        if (f.team !== 'sym') e.sections = ['kw'];
        S.ev.push(e);
      });
      S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: Pn.role().n, what: T.t('nowy_cykl_colon') + f.title, diff: items.length + T.t('wydarze_2') + D.range(items[0].d, items[items.length - 1].d) + T.t('sk_ad_3') + team[1], obj: T.t('harmonogram') });
      S.ui.modal = null; S.p.h.view = 'month';
      T.toast(T.t('dodano_cykl') + f.title + '”: ' + items.length + T.t('wydarze_dla_sk_adu') + team[1] + '.');
    }
  });
  const cycleItems = () => {
    const f = T.S.cycleForm, c = D.CYCLES.find((x) => x.id === f.tpl) || D.CYCLES[0];
    return c.items.map((it) => { const d = +f.d + it[0], hall = it[1] === 'koncert' ? f.hall : f.hall === 'foyer' ? 'foyer' : 'koncertowa'; return { d, kind: it[1], title: it[1] === 'koncert' ? f.title : it[2] + ': ' + f.title, start: it[3], end: it[4], hall, clash: d >= 1 && d <= 31 ? hallClash(null, d, it[3], it[4], hall) : [] }; });
  };
  Pn.modals.hadd = function () {
    const a = T.S.p.h.add, clash = hallClash(null, +a.d, a.start, a.end, a.hall);
    const mode = T.S.p.h.addMode || 'one';
    const modeTabs = tabs([['one', T.t('pojedyncze_wydarzenie')], ['cycle', T.t('cykl_koncert_z_pr_bami')]], mode, 'hAddMode');
    if (mode === 'cycle') {
      const f = T.S.cycleForm, items = cycleItems(), bad = items.filter((x) => x.clash.length), out = items.some((x) => x.d < 1 || x.d > 31);
      return '<h2 class="serif" style="font-size:28px">' + T.t('nowe_wydarzenie') + '</h2>' + modeTabs
        + '<div class="fld"><span class="lbl">' + T.t('szablon_cyklu') + '</span><div style="display:flex;gap:6px;flex-wrap:wrap">' + D.CYCLES.map((c) => '<button type="button" class="chip' + (f.tpl === c.id ? ' on' : '') + '" data-a="set" data-v="cycleForm.tpl|' + c.id + '">' + c.name + '</button>').join('') + '</div></div>'
        + '<div class="grid" style="grid-template-columns:1fr 1fr;gap:10px"><div class="fld" style="grid-column:1/-1"><label for="cT">' + T.t('nazwa_koncertu') + '</label><input id="cT" class="in" data-m="cycleForm.title" data-live value="' + esc(f.title) + '"></div><div class="fld"><label for="cD">' + T.t('dzie_koncertu') + '</label><select id="cD" class="in" data-m="cycleForm.d">' + dayOpts(f.d) + '</select></div><div class="fld"><label for="cH">' + T.t('sala_koncertu') + '</label><select id="cH" class="in" data-m="cycleForm.hall">' + hallOpts(f.hall) + '</select></div><div class="fld" style="grid-column:1/-1"><span class="lbl">' + T.t('sk_ad_przypisany_do_ca_ego_cyklu') + '</span><div class="seg">' + D.TEAMS.map((t) => '<button type="button" class="' + (f.team === t[0] ? 'on' : '') + '" style="flex:1" data-a="set" data-v="cycleForm.team|' + t[0] + '">' + t[1] + ' · ' + t[2] + '</button>').join('') + '</div></div></div>'
        + '<div class="tw"><table class="tbl"><thead><tr><th scope="col" style="width:20%">' + T.t('dzie') + '</th><th scope="col">' + T.t('wydarzenie') + '</th><th scope="col" style="width:18%">' + T.t('godzina') + '</th><th scope="col" style="width:24%">' + T.t('sala') + '</th></tr></thead><tbody>' + items.map((x) => '<tr><td class="tn">' + (x.d >= 1 && x.d <= 31 ? D.day(x.d) + ' ' + D.wds(x.d) : '<span class="b wn">' + T.t('poza_grudniem') + '</span>') + '</td><td>' + esc(x.title) + '</td><td class="tn">' + x.start + '–' + x.end + '</td><td>' + D.HALLS[x.hall].name + (x.clash.length ? ' <span class="b wn">' + T.t('zaj_ta') + '</span>' : '') + '</td></tr>').join('') + '</tbody></table></div>'
        + (out ? '<div class="note wn">' + T.t('cz_pr_b_wypada_przed_1_grudnia_przesu_konc') + '</div>' : bad.length ? '<div class="note wn">' + ic('alert') + T.t('kolizje_sal_colon') + bad.map((x) => D.day(x.d) + ' (' + x.clash.map((c) => esc(c.title)).join(', ') + ')').join('; ') + '.</div>' : '<div class="note ok">' + ic('check') + ' ' + items.length + ' ' + T.t('wydarze_bez_kolizji_ca_a_obsada_dostanie_j') + '</div>')
        + '<div class="acts"><button type="button" class="btn g" data-a="pnClose">' + T.t('anuluj') + '</button><button type="button" class="btn" data-a="cycleSave"' + (out || !f.title.trim() ? ' disabled' : '') + '>Dodaj cykl (' + items.length + ')</button></div>';
    }
    const neu = T.S.p.h.tplNew;
    return '<h2 class="serif" style="font-size:28px">' + T.t('nowe_wydarzenie') + '</h2>' + modeTabs + '<div class="fld"><span class="lbl">' + T.t('z_szablonu') + '</span><div style="display:flex;gap:6px;flex-wrap:wrap">' + D.TEMPLATES.map((t) => '<button type="button" class="chip' + (a.tpl === t.id ? ' on' : '') + '" aria-pressed="' + (a.tpl === t.id) + '" data-a="hTpl" data-v="' + t.id + '">' + t.name + (t.dur ? ' · ' + t.dur : '') + '</button>').join('') + '<button type="button" class="chip" data-a="hTplNew">' + T.t('nowy_szablon') + '</button></div></div>'
      + (neu ? '<div class="box" style="padding:12px;gap:8px"><b>' + T.t('nowy_szablon') + '</b><input class="in" placeholder="' + T.t('nazwa') + '" data-m="p.h.tplNew.name" value="' + esc(neu.name) + '"><div style="display:flex;gap:6px;flex-wrap:wrap">' + [['koncert', T.t('koncert')], ['proba', T.t('pr_ba')], ['przesluchanie', T.t('przes_uchanie')]].map((k) => '<button type="button" class="chip' + (neu.kind === k[0] ? ' on' : '') + '" data-a="hTplKind" data-v="' + k[0] + '">' + k[1] + '</button>').join('') + '</div><button type="button" class="btn sm" data-a="hTplSave">' + T.t('zapisz_szablon') + '</button></div>' : '')
      + '<div class="grid" style="grid-template-columns:1fr 1fr;gap:10px"><div class="fld" style="grid-column:1/-1"><label for="aT">' + T.t('nazwa') + '</label><input id="aT" class="in" data-m="p.h.add.title" value="' + esc(a.title) + '"></div><div class="fld" style="grid-column:1/-1"><label for="aC">' + T.t('cykl') + '</label><input id="aC" class="in" data-m="p.h.add.series" value="' + esc(a.series || '') + '" placeholder="np. Koncerty symfoniczne"></div><div class="fld" style="grid-column:1/-1"><label for="aD">' + T.t('dzie') + '</label><select id="aD" class="in" data-m="p.h.add.d">' + dayOpts(a.d) + '</select></div><div class="fld"><label for="aS">' + T.t('pocz_tek') + '</label><input id="aS" type="time" class="in" data-m="p.h.add.start" data-live value="' + a.start + '"></div><div class="fld"><label for="aE">' + T.t('koniec') + '</label><input id="aE" type="time" class="in" data-m="p.h.add.end" data-live value="' + a.end + '"></div><div class="fld" style="grid-column:1/-1"><label for="aH">' + T.t('sala') + '</label><select id="aH" class="in" data-m="p.h.add.hall">' + hallOpts(a.hall) + '</select></div></div>'
      + (clash.length ? '<div class="note wn">' + ic('alert') + ' ' + D.HALLS[a.hall].name + T.t('jest_zaj_ta') + D.day(+a.d) + ': ' + clash.map((c) => esc(c.title) + ' ' + T.evTime(c)).join(', ') + '. ' + T.t('wybierz_inn_sal_albo_godzin') + '</div>' : '<div class="note ok">' + ic('check') + T.t('sala_wolna') + '</div>')
      + '<div class="acts"><button type="button" class="btn g" data-a="pnClose">' + T.t('anuluj') + '</button><button type="button" class="btn" data-a="hAddSave">' + (clash.length ? T.t('dodaj_mimo_kolizji') : T.t('dodaj_do_harmonogramu')) + '</button></div>';
  };

  /* ---------- Obsada i angaże ---------- */
  Pn.screens.obsada = function () {
    const S = T.S, o = S.p.o;
    const gapsN = Pn.gapEvents().length, accN = S.offers.filter((x) => x.st === 'acc').length;
    let h = Pn.head(T.t('doanga_2'), T.t('anga_e_go_ci_spoza_etatu_oraz_braki_w_sk_a'));
    h += tabs([['angaze', T.t('anga_e'), accN ? accN + ' do umowy' : '', 'v'], ['braki', 'Braki', gapsN || '', 'wn']], o.tab === 'event' || o.tab === 'offers' || o.tab === 'matrix' ? (o.tab === 'offers' ? 'angaze' : 'braki') : o.tab, 'oTabOnly');
    if (o.tab === 'offers' || o.tab === 'angaze') return h + angazePanel();
    return h + brakiPanel();
  };
  function angazePanel() {
    const S = T.S, o = S.p.o;
    const evs = Pn.upcoming().filter(T.isTutti);
    const e = T.ev(o.ev) || evs[0];
    let h = '<div style="display:flex;gap:8px;overflow-x:auto;padding-bottom:4px" role="group" aria-label="' + T.t('wydarzenie') + '">' + evs.map((x) => '<button type="button" class="chip' + (x.id === e.id ? ' on' : '') + '" aria-pressed="' + (x.id === e.id) + '" style="flex:none;min-height:44px;border-radius:12px" data-a="oEv" data-v="' + x.id + '">' + D.day(x.d) + ' · ' + esc(x.title) + (Pn.guestShort(x) ? ' <span class="b wn" title="' + T.t('brakuje_go_ci') + '">●</span>' : '') + '</button>').join('') + '</div>';
    const pos = Pn.guestPos(e);
    if (Pn.staffingGaps(e).length) h += '<div class="note wn">' + T.t('zg_oszony_sk_ad_jest_niepe_ny') + ' ' + Pn.staffingGaps(e).map((g) => g.sec.name + ' ' + (g.c.need - g.gap) + '/' + g.c.need).join(', ') + '. ' + T.t('uzupe_nienie_etatu_jest_w_sk_adzie_go_ci_w') + '</div>';
    h += '<div class="tw"><table class="tbl"><thead><tr><th>' + T.t('stanowisko_go_cia') + '</th><th class="r">' + T.t('przyj_te_miejsca') + '</th></tr></thead><tbody>'
      + (pos.length ? pos.map((row) => '<tr><td>' + esc(row.title) + '</td><td class="r tn"' + (row.accepted_count < row.quantity ? ' style="color:#8A3D08;font-weight:700"' : '') + '>' + row.accepted_count + '/' + row.quantity + '</td></tr>').join('') : '<tr><td colspan="2" class="mut">' + T.t('brak_stanowisk_go_ci_na_tym_wydarzeniu') + '</td></tr>')
      + '</tbody></table></div>';
    return h + offersTable();
  }
  function brakiPanel() {
    const S = T.S, o = S.p.o;
    const evs = Pn.upcoming().filter(T.isTutti);
    const secs = D.SECTIONS.filter((s) => D.PEOPLE.some((p) => p.sec === s.id));
    const e = T.ev(o.ev) || evs[0];
    let h = '<p class="mut" style="margin:0;font-size:13px">„…”: ' + T.t('sk_ad_jeszcze_niezg_oszony') + ' · „−' + T.t('k_2_brakuje_dw_ch_os_b') + ' · ' + T.t('liczby_graj_cy_wymagani_brak_pojawia_si_po') + '</p>';
    h += '<div class="tw"><table class="tbl"><thead><tr><th>' + T.t('wydarzenie') + '</th>' + secs.map((s) => '<th>' + esc(s.name) + '</th>').join('') + '</tr></thead><tbody>'
      + evs.map((ev) => '<tr' + (ev.id === e.id ? ' class="sel"' : '') + '><th scope="row" style="text-align:left"><button type="button" class="btn g sm" data-a="oEv" data-v="' + ev.id + '">' + D.day(ev.d) + ' · ' + esc(T.copy(ev.title)) + '</button></th>'
        + secs.map((s) => {
          const c = T.cast(ev, s.id);
          if (!c.need) return '<td class="mut">·</td>';
          if (!Pn.lineupSubmitted(ev, s.id)) return '<td><button type="button" class="b" data-a="oCell" data-v="' + ev.id + '|' + s.id + '">…</button></td>';
          if (c.gap) return '<td><button type="button" class="b wn" data-a="oCell" data-v="' + ev.id + '|' + s.id + '">−' + c.gap + '</button></td>';
          return '<td><button type="button" class="b ok" data-a="oCell" data-v="' + ev.id + '|' + s.id + '">' + Math.min(c.have, c.need) + '/' + c.need + '</button></td>';
        }).join('') + '</tr>').join('')
      + '</tbody></table></div>';
    h += '<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(460px,100%),1fr));align-items:start">';
    h += '<section class="box"><div class="hd"><h2>' + esc(e.title) + ', ' + D.wd(e.d) + ' ' + D.day(e.d) + '</h2></div><div class="tw"><table class="tbl"><thead><tr><th>' + T.t('sekcja_2') + '</th><th class="r">' + T.t('stan') + '</th><th></th></tr></thead><tbody>'
      + secs.map((s) => {
        const c = T.cast(e, s.id); if (!c.need) return '';
        if (!Pn.lineupSubmitted(e, s.id)) return '<tr><th scope="row" style="text-align:left">' + s.name + '</th><td class="r"><span class="b">' + T.t('czeka_na_sk_ad') + '</span></td><td><a class="btn l sm" href="#/panel/sklad">' + T.t('sk_ad') + '</a></td></tr>';
        return '<tr' + (o.fill === s.id ? ' class="sel"' : '') + '><th scope="row" style="text-align:left">' + s.name + '</th><td class="r tn">' + (c.gap ? '<span class="b wn">−' + c.gap + '</span>' : '<span class="b ok">' + T.t('komplet') + '</span>') + '</td><td>' + (c.gap ? '<button type="button" class="btn sm" data-a="oFill" data-v="' + s.id + '">' + T.t('uzupe_nij') + ' ' + c.gap + '</button>' : '') + '</td></tr>';
      }).join('')
      + '</tbody></table></div><p class="mut" style="margin:0;font-size:13px">' + T.t('etat_uzupe_nia_si_w_sk_adzie_tu_zaprasza_s') + '</p></section>';
    h += '<section class="box">' + fillPanel(e) + '</section></div>';
    return h;
  }
  function fillPanel(e) {
    const S = T.S, o = S.p.o;
    if (!o.fill) return '<h2>' + T.t('uzupe_nianie_brak_w') + '</h2><p class="note">' + T.t('wybierz_sekcj_z_brakiem_po_zg_oszeniu_sk_a') + '</p><div class="kpis">' + Pn.kpi(Pn.staffingGaps(e).reduce((a, g) => a + g.gap, 0), 'miejsc do obsadzenia') + Pn.kpi(S.offers.filter((x) => x.evs.includes(e.id) && (x.st === 'acc' || x.st === 'dec')).length, 'odpowiedzi w aplikacji') + '</div>';
    if (!Pn.lineupSubmitted(e, o.fill)) return '<h2>' + T.t('uzupe_nianie_brak_w') + '</h2><p class="note">' + T.t('brak_pojawi_si_po_zg_oszeniu_sk_adu_tej_se') + ' <a href="#/panel/sklad">' + T.t('otworz_sklad') + '</a>.</p>';
    const sec = D.sec(o.fill), c = T.cast(e, o.fill);
    let h = '<div class="hd"><h2>' + sec.name + ': ' + Math.min(c.have, c.need) + '/' + c.need + '</h2><button type="button" class="ib" data-a="oFill" data-v="" aria-label="' + T.t('zamknij_uzupe_nianie') + '">' + ic('x') + '</button></div>';
    if (c.absent.length) h += '<div class="note">' + ic('calx') + ' Nieobecni: ' + c.absent.map((p) => p.n).join(', ') + ' (' + T.t('rodzaj_widz_kadry_3') + '</div>';
    const related = S.offers.filter((x) => x.sec === o.fill && x.evs.includes(e.id));
    if (related.length) h += '<h3 style="margin:4px 0 0;font-size:14px">' + T.t('anga_e_na_to_wydarzenie') + '</h3>' + related.map((x) => offerRow(x)).join('');
    h += '<h3 style="margin:4px 0 0;font-size:14px">' + T.t('z_etatu') + '</h3><p class="mut" style="margin:0;font-size:14px">' + T.t('wszyscy_z_etatu_tej_sekcji_s_ju_w_obsadzie') + '</p>';
    const cands = Pn.freeAll().filter((f) => f.secs.includes(o.fill));
    h += '<h3 style="margin:4px 0 0;font-size:14px">' + T.t('z_bazy_wykonawc_w') + '</h3>' + (cands.length ? cands.map((f) => {
      const has = S.offers.find((x) => x.who === f.id && x.evs.includes(e.id) && x.st !== 'dec');
      const busy = T.blockOn(f.id, e.d);
      const ok = f.status === 'Aktywny' || f.status === 'Bez konta';
      const booked = T.gigsOf(f.id).map((g) => D.day(g.d) + ' ' + (g.kind === T.t('lub') ? T.t('lub') : 'gala')).join(', ');
      return '<div class="task" style="padding:12px"><span class="av r">' + D.ini(f.n) + '</span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="t">' + f.n + '</span><span class="s">' + f.instr.join(', ') + ' · ' + f.city + ', do ' + f.range + ' km · ostatnio: ' + f.last + (booked ? T.t('zaj_ty') + esc(booked) : '') + (f.acc === false ? T.t('brak_konta_zaproszenie_w_aplikacji_po_za') : '') + '</span></span>' + (has ? T.badgeFor(has.st) : busy ? '<span class="b">' + esc(busy) + '</span>' : !ok ? '<span class="b">' + f.status + '</span>' : '<button type="button" class="btn sm" data-a="oOffer" data-v="' + f.id + '">' + T.t('wy_lij_propozycj_2') + '</button>') + '</div>';
    }).join('') : '<p class="note">' + T.t('w_bazie_nie_ma_os_b_z_tym_instrumentem') + ' <a href="#/panel/baza">' + T.t('zapro_kogo_do_bazy') + '</a>.</p>');
    if (o.offer && o.offer.ev === e.id && o.offer.sec === o.fill) h += offerForm(e);
    return h;
  }
  function offerRow(x) {
    const p = D.person(x.who);
    let act = '';
    if (x.st === 'sent') act = '<button type="button" class="btn l sm" data-a="oSim" data-v="' + x.id + '" title="' + T.t('w_demo_symuluje_odpowied_wykonawcy') + '">' + T.t('symuluj_przyj_cie') + '</button>';
    if (x.st === 'acc') act = '<button type="button" class="btn sm" data-a="oContract" data-v="' + x.id + '">' + ic('file') + ' Umowa</button>';
    return '<div class="task" style="padding:12px"><span class="av r">' + D.ini(p.n) + '</span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="t">' + p.n + ' · ' + T.zl(x.rate) + '</span><span class="s">' + x.evs.map((id) => D.day(T.ev(id).d)).join(', ') + T.t('wys_ano') + D.fmtDue(x.sent) + (x.st === 'sent' ? T.t('odpowied_do') + D.fmtDue(x.due) : '') + (x.decWhy ? T.t('pow_d_3') + x.decWhy : '') + '</span><span style="margin-top:4px">' + T.badgeFor(x.st) + T.badgeMail(x) + '</span></span>' + act + '</div>';
  }
  function offerForm(e) {
    const f = T.S.p.o.offer, p = D.person(f.who), last = T.lastRate(f.who);
    const sameProg = T.engagementEvents(e);
    return '<div class="box" style="background:#FAF8F8;gap:10px"><b>' + T.t('propozycja_dla') + p.n + '</b><div class="fld"><span class="lbl">' + T.t('wydarzenia') + '</span>' + sameProg.map((x) => { const on = f.evs.includes(x.id); return '<button type="button" class="opt" style="text-align:left;padding:10px" role="checkbox" aria-checked="' + on + '" data-a="oEvToggle" data-v="' + x.id + '"><span class="chk' + (on ? ' on' : '') + '">' + (on ? ic('check') : '') + '</span><span style="flex:1;font-size:14px">' + esc(x.title) + ', ' + D.day(x.d) + ' · ' + T.evTime(x) + '</span></button>'; }).join('') + '</div>'
      + '<div class="grid" style="grid-template-columns:1fr 1fr;gap:10px"><div class="fld"><label for="oR">' + T.t('stawka_brutto_z') + '</label><input id="oR" class="in tn" inputmode="numeric" data-m="p.o.offer.rate" data-live placeholder="' + T.t('wpisz_kwot_value') + '" value="' + esc(f.rate) + '">' + (last ? '<button type="button" class="btn g sm" style="align-self:flex-start" data-a="oLastRate">' + T.t('jak_ostatnio') + T.zl(last) + '</button>' : '') + '</div><div class="fld"><label for="oD">' + T.t('odpowied_do_2') + '</label><select id="oD" class="in" data-m="p.o.offer.due">' + ['11 gru', '12 gru', '14 gru', '16 gru'].map((d) => '<option value="' + d + '"' + (d === f.due ? ' selected' : '') + '>' + D.fmtDue(d) + '</option>').join('') + '</select></div><div class="fld" style="grid-column:1/-1"><label for="oT">' + T.t('szablon_umowy') + '</label><select id="oT" class="in" data-m="p.o.offer.tpl">' + D.CONTRACTS.map((c) => '<option value="' + c.id + '"' + (c.id === f.tpl ? ' selected' : '') + '>' + c.name + '</option>').join('') + '</select></div></div>'
      + '<p class="mut" style="margin:0;font-size:13px">' + p.n + ' ' + T.t('z_kontem_dostanie_zaproszenie_w_aplikacji') + '</p><div style="display:flex;gap:8px"><button type="button" class="btn" data-a="oSend"' + (f.evs.length && /\d/.test(f.rate) ? '' : ' disabled') + '>' + ic('send') + ' ' + T.t('wy_lij_propozycj_2') + '</button><button type="button" class="btn g" data-a="oOfferCancel">' + T.t('anuluj') + '</button></div></div>';
  }
  function matrix() {
    const S = T.S, sec = S.ui.mxSec || 'sk2';
    const evs = Pn.upcoming().filter(T.isTutti);
    const people = D.PEOPLE.filter((p) => p.sec === sec);
    const extra = [...new Set(S.offers.filter((o) => o.sec === sec && o.st !== 'dec').map((o) => o.who))].map((id) => D.person(id));
    const cell = (p, e) => {
      const ab = T.absentOn(p.id, e.d), off = T.offerFor(p.id, e.id);
      if (off) return off.st === 'sent' ? '<span class="cell q" title="propozycja czeka">?</span>' : off.st === 'dec' ? '<span class="cell n">–</span>' : '<span class="cell z" title="' + T.t('zast_pstwo_5') + '">Z</span>';
      if (!p.etat) return '<span class="cell n">·</span>';
      return ab ? '<span class="cell a" title="' + T.t('nieobecno_6') + '">N</span>' : '<span class="cell p" title="gra">G</span>';
    };
    let h = '<div style="display:flex;gap:6px;flex-wrap:wrap">' + ['sk1', 'sk2', 'alt', 'vc', 'hr'].map((s) => '<button type="button" class="chip' + (sec === s ? ' on' : '') + '" aria-pressed="' + (sec === s) + '" data-a="mxSec" data-v="' + s + '">' + D.sec(s).name + '</button>').join('') + '</div>';
    h += '<div class="tw"><table class="tbl mx"><thead><tr><th scope="col" style="width:24%">' + T.t('wykonawca') + '</th>' + evs.map((e) => '<th scope="col">' + D.day(e.d) + '<br><span style="font-weight:500">' + esc(e.title.split(':')[0]).slice(0, 18) + '</span></th>').join('') + '</tr></thead><tbody>'
      + people.concat(extra).map((p) => '<tr><th scope="row" style="text-align:left;font-weight:600">' + p.n + '<br><span class="mut" style="font-weight:500;font-size:12px">' + (p.etat ? p.pos : 'spoza etatu') + '</span></th>' + evs.map((e) => '<td>' + cell(p, e) + '</td>').join('') + '</tr>').join('')
      + '<tr><th scope="row" style="text-align:left">' + T.t('stan_sekcji') + '</th>' + evs.map((e) => { const c = T.cast(e, sec); return '<td><span class="b ' + (c.gap ? 'wn' : 'ok') + '">' + Math.min(c.have, c.need) + '/' + c.need + '</span></td>'; }).join('') + '</tr></tbody></table></div>';
    h += '<div class="leg"><span><span class="cell p">G</span> gra</span><span><span class="cell a">N</span> ' + T.t('nieobecno') + '</span><span><span class="cell z">Z</span> ' + T.t('zast_pstwo_2') + '</span><span><span class="cell q">?</span> propozycja czeka</span></div>';
    return h;
  }
  function offersTable() {
    const S = T.S;
    return '<div class="tw"><table class="tbl"><thead><tr><th scope="col" style="width:18%">' + T.t('osoba') + '</th><th scope="col" style="width:24%">' + T.t('wydarzenia') + '</th><th scope="col" style="width:12%">' + T.t('sekcja_2') + '</th><th scope="col" class="r" style="width:10%">' + T.t('stawka') + '</th><th scope="col" style="width:10%">' + T.t('wys_ano_2') + '</th><th scope="col" style="width:13%">' + T.t('status') + '</th><th scope="col">' + T.t('dzia_anie') + '</th></tr></thead><tbody>'
      + S.offers.slice().reverse().map((x) => '<tr><td><b>' + D.person(x.who).n + '</b></td><td>' + esc(T.offerTitle(x)) + '<br><span class="mut" style="font-size:13px">' + x.evs.map((id) => { const ev = T.ev(id); return ev ? D.day(ev.d) : id; }).join(', ') + '</span></td><td>' + (x.role || D.sec(x.sec).name) + '</td><td class="r tn">' + T.zl(x.rate) + '</td><td class="mut">' + D.fmtDue(x.sent) + '</td><td>' + T.badgeFor(x.st) + '</td><td>' + (x.st === 'acc' ? '<button type="button" class="btn sm" data-a="oContract" data-v="' + x.id + '">' + T.t('umowa') + '</button>' : x.st === 'sent' ? (T.S.remind[x.id] ? '<span class="b">' + T.t('przypomniano') + '</span>' : '<button type="button" class="btn l sm" data-a="oRemind" data-v="' + x.id + '">' + T.t('przypomnij') + '</button>') : x.st === 'signed' ? '<button type="button" class="btn g sm" data-a="oPdf" data-v="' + x.id + '">' + ic('download') + (x.pdf ? T.t('pobrano_cap') : ' PDF') + '</button>' : '<span class="mut">–</span>') + '</td></tr>').join('')
      + '</tbody></table></div><p class="mut" style="margin:0;font-size:13px">' + T.t('umowy_generuj_si_z_szablon_w_administracja') + ' → ' + T.t('szablony_um_w_wykonawca_podpisuje_je_w_apl') + '</p>';
  }
  Pn.freeAll = () => D.FREE.concat(T.S.freeAdded || []);
  T.lastRate = (who) => { const l = T.S.offers.filter((x) => x.who === who && x.rate).pop(); return l ? l.rate : 0; };
  /* Shared by the office panel and the inspector's phone. Without an account the offer goes by e-mail. */
  T.sendOffer = function (f, by) {
    const S = T.S, p = D.person(f.who);
    const anchor = T.ev(f.ev) || T.ev((f.evs || [])[0]);
    if (!anchor) return null;
    const requested = (f.evs || []).slice();
    if (!requested.length || requested.some((id) => !T.sameEngagementScope(anchor, T.ev(id)))) return null;
    const evs = requested.slice().sort((a, b) => T.ev(a).d - T.ev(b).d);
    const off = { id: 'o' + Date.now().toString(36), who: f.who, evs: evs, sec: f.sec, rate: parseInt(String(f.rate).replace(/\D/g, ''), 10) || 0, st: 'sent', sent: T.t('dzi'), due: f.due, tpl: f.tpl, why: f.why || T.t('nieobecno') };
    if (T.inviteRoute(p.mail) === 'mail') off.mail = true;
    S.offers.push(off);
    S.notif.push({ id: 'n-' + off.id, to: f.who, ic: 'briefcase', title: T.t('propozycja_anga_u'), text: T.offerTitle(off) + ' · ' + T.zl(off.rate) + T.t('odpowiedz_do_kropka') + D.fmtDue(off.due) + '.', time: T.t('teraz'), href: 'app/angaz/' + off.id });
    S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: by, what: T.t('propozycja_anga_u_2') + p.n + (off.mail ? ' (mailem)' : ''), diff: T.offerTitle(off) + ', ' + D.sec(off.sec).name + ', ' + T.zl(off.rate), obj: T.t('obsada') });
    return off;
  };
  Object.assign(T.A, {
    oTabOnly: (v) => { T.S.p.o.tab = v; },
    oEv: (v) => { T.S.p.o.ev = v; T.S.p.o.fill = null; T.S.p.o.offer = null; },
    oFill: (v) => { T.S.p.o.fill = v || null; T.S.p.o.offer = null; },
    oCell: (v) => { const [ev, sec] = v.split('|'); T.S.p.o.ev = ev; T.S.p.o.fill = sec; T.S.p.o.offer = null; T.S.p.o.tab = 'braki'; },
    mxSec: (v) => { T.S.ui.mxSec = v; },
    oOffer: (v) => {
      const S = T.S, e = T.ev(S.p.o.ev) || Pn.upcoming().find(T.isTutti), f = D.person(v);
      const evs = T.engagementEvents(e, true, S.p.o.fill).map((x) => x.id);
      S.p.o.offer = { who: v, ev: e.id, sec: S.p.o.fill, evs: evs.length ? evs : [e.id], rate: '', due: '12 gru', tpl: 'u1' };
    },
    oLastRate: () => { const f = T.S.p.o.offer; f.rate = String(T.lastRate(f.who)); },
    oOfferCancel: () => { T.S.p.o.offer = null; },
    oEvToggle: (v) => {
      const f = T.S.p.o.offer, e = T.ev(f.ev) || T.ev(f.evs[0]) || T.ev(T.S.p.o.ev);
      if (!e || !T.engagementEvents(e).map((x) => x.id).includes(v)) return;
      f.evs = f.evs.includes(v) ? f.evs.filter((x) => x !== v) : f.evs.concat([v]);
    },
    oSend: () => {
      const S = T.S, off = T.sendOffer(S.p.o.offer, Pn.role().n);
      if (!off) { T.toast(T.t('brak_wydarze_w_zakresie_anga_u')); return; }
      S.p.o.offer = null;
      T.toast(T.t('propozycja_zapisana') + D.person(off.who).n + T.t('osoba_z_kontem_odpowie'));
      if (T.scenHook) T.scenHook('oSend', off);
    },
    oSim: (v) => {
      const x = T.offerById(v);
      if (!T.setOfferSt(x, 'acc')) return;
      T.officeTask({ key: 'umowa-' + x.id, roles: ['kadry'], title: 'Umowa do przygotowania: ' + D.person(x.who).n, s: T.offerTitle(x) + ' · ' + T.zl(x.rate), act: 'oTab', v: 'offers', cta: T.t('anga_e_i_umowy') });
      T.toast(D.person(x.who).n + T.t('propozycja_przyj_ta_w_aplikacji_symulacja'));
      if (T.scenHook) T.scenHook('oSim', x);
    },
    oRemind: (v) => {
      const x = T.offerById(v);
      if (!x || x.st !== 'sent') return;
      T.S.remind[v] = true;
      T.S.notif.push({ id: 'n-rem-' + v, to: x.who, ic: 'bell', title: T.t('przypomnienie_o_anga_u'), text: T.offerTitle(x), time: T.t('teraz'), href: 'app/angaz/' + x.id });
      T.toast(T.t('przypomnienie_wys_ane_2') + D.person(x.who).n + '.');
    },
    oPdf: (v) => {
      const x = T.offerById(v); if (!x) return;
      const p = D.person(x.who), tpl = (D.CONTRACTS.find((c) => c.id === x.tpl) || D.CONTRACTS[0]);
      const text = x.contractText || (tpl.name + '\n\nUmowa z ' + p.n + '\n' + T.offerTitle(x) + '\nStawka: ' + T.zl(x.rate) + '\nWydarzenia: ' + x.evs.map((id) => { const e = T.ev(id); return e ? e.title + ' ' + D.day(e.d) : id; }).join(', '));
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
      a.download = 'umowa-' + x.id + '.txt';
      a.click();
      x.pdf = true;
      T.toast(T.t('pobrano_umow') + p.n + '.');
    },
    oContract: (v) => {
      const x = T.offerById(v);
      if (!T.setOfferSt(x, 'sign')) return;
      const tpl = D.CONTRACTS.find((c) => c.id === x.tpl) || D.CONTRACTS[0];
      const body = (T.S.tplBody && T.S.tplBody[x.tpl]) || tpl.name;
      const p = D.person(x.who);
      x.contractName = tpl.name;
      x.contractText = body + '\n\n' + p.n + '\n' + T.offerTitle(x) + '\nStawka: ' + T.zl(x.rate) + '\nWydarzenia: ' + x.evs.map((id) => { const e = T.ev(id); return e ? e.title + ' ' + D.day(e.d) : id; }).join(', ');
      x.contractAt = T.t('dzi');
      T.closeTasks('umowa-' + x.id);
      T.S.notif.push({ id: 'n-c-' + x.id, to: x.who, ic: 'sign', title: 'Umowa do podpisu', text: T.offerTitle(x) + T.t('umowa_czeka_na_tw_j_podpis'), time: T.t('teraz'), href: 'app/angaz/' + x.id });
      T.S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: Pn.role().n, what: 'Umowa do podpisu: ' + p.n, diff: tpl.name, obj: 'Umowy' });
      T.toast(T.t('umowa_wygenerowana_z_szablonu_i_wys_ana_do'));
      if (T.scenHook) T.scenHook('oContract', x);
    }
  });

  /* ---------- Zespoły stałe ---------- */
  const NOACC = ['weronika.kos', 'emil.was', 'marta.lipa'];
  Pn.screens.sklady = function () {
    const S = T.S, sk = S.p.sk;
    const list = D.ENSEMBLES || [];
    const cur = list.find((x) => x.id === sk.team) || list[0];
    let h = Pn.head(T.t('zespo_y'), T.t('zespo_y_sta_e_to_grupy_etatowe_z_przypi_ci'));
    h += '<div class="tw"><table class="tbl"><thead><tr><th>' + T.t('zesp') + '</th><th>' + T.t('typ') + '</th><th class="r">' + T.t('sekcje') + '</th><th class="r">' + T.t('cz_onkowie') + '</th><th>' + T.t('przypi_cie') + '</th></tr></thead><tbody>'
      + list.map((t) => '<tr class="click' + (cur && cur.id === t.id ? ' sel' : '') + '" data-a="skTeam" data-v="' + t.id + '"><td><b>' + esc(t.name) + '</b></td><td>' + esc(t.kindLabel) + '</td><td class="r tn">' + t.sections + '</td><td class="r tn">' + t.members + '</td><td class="mut">' + esc(t.pins) + '</td></tr>').join('')
      + '</tbody></table></div>';
    if (!cur) return h;
    const mem = cur.id === 'sym' ? D.PEOPLE.filter((p) => p.etat).slice(0, 12) : D.PEOPLE.filter((p, i) => i % 7 === (cur.id === 'kam' ? 0 : 3)).slice(0, cur.members);
    h += '<section class="box"><div class="hd"><h2>' + esc(cur.name) + '</h2><span class="mut" style="font-size:13px">' + esc(cur.pins) + '</span></div>';
    h += '<div class="tw"><table class="tbl"><thead><tr><th>' + T.t('osoba') + '</th><th>' + T.t('sekcja_2') + '</th><th>' + T.t('konto_w_aplikacji') + '</th></tr></thead><tbody>'
      + mem.map((p) => '<tr><td><b>' + p.n + '</b></td><td>' + (p.sec ? D.sec(p.sec).name : '—') + '</td><td>' + (NOACC.includes(p.id) ? '<span class="b wn">' + T.t('czeka_na_pierwsze_logowanie') + '</span>' : '<span class="b ok">' + T.t('aktywne') + '</span>') + '</td></tr>').join('')
      + '</tbody></table></div></section>';
    return h;
  };
  Object.assign(T.A, {
    skTeam: (v) => { T.S.p.sk.team = v; },
    skSec: (v) => { T.S.p.sk.sec = v; T.S.p.sk.picked = {}; },
    skPick: (v) => { T.S.p.sk.picked[v] = !T.S.p.sk.picked[v]; },
    skClear: () => { T.S.p.sk.picked = {}; },
    skToChamber: () => {
      const ids = Object.keys(T.S.p.sk.picked).filter((k) => T.S.p.sk.picked[k]);
      T.S.chamber = T.S.chamber || [];
      ids.forEach((id) => { if (T.S.chamber.indexOf(id) < 0) T.S.chamber.push(id); });
      T.S.p.sk.picked = {};
      T.S.p.sk.team = 'kam';
      T.toast(T.t('dodano_do_zespo_u_kameralnego_w_telefonie'));
    },
    skMoveOpen: () => {
      const cur = T.S.p.sk.sec;
      T.S.ui.secTarget = (D.SECTIONS.find((s) => s.id !== cur) || D.SECTIONS[0]).id;
      T.S.ui.modal = { kind: 'skmove' };
    },
    skMoveSave: () => {
      const ids = Object.keys(T.S.p.sk.picked).filter((k) => T.S.p.sk.picked[k]);
      const to = T.S.ui.secTarget;
      if (!ids.length || !to) return;
      T.S.secMoved = T.S.secMoved || {};
      ids.forEach((id) => { T.S.secMoved[id] = to; });
      T.S.p.sk.picked = {};
      T.S.p.sk.sec = to;
      T.S.ui.modal = null;
      T.syncPeople();
      T.S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: Pn.role().n, what: T.t('przeniesienie_do_sekcji') + D.sec(to).name, diff: ids.length + ' os.', obj: T.t('sk_ady') });
      T.toast('Przeniesiono ' + ids.length + T.t('os_do_sekcji') + D.sec(to).name + T.t('czat_sekcji_liczy_nowy_sk_ad'));
    },
    skInvite: () => {
      const ids = Object.keys(T.S.p.sk.picked).filter((k) => T.S.p.sk.picked[k]);
      const mail = ids.filter((id) => NOACC.includes(id)).length, push = ids.length - mail;
      T.S.p.sk.picked = {};
      T.S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: Pn.role().n, what: 'Zaproszenia do aplikacji: ' + ids.length + ' os.', diff: (push ? push + ' push' : '') + (push && mail ? ', ' : '') + (mail ? mail + ' mail' : ''), obj: T.t('sk_ady') });
      T.toast((push ? push + T.t('os_ma_aplikacj_i_dostanie_push_z_pro_b_o') : '') + (mail ? mail + T.t('os_bez_aktywnego_konta_dostanie_mail_z_li') : ''));
    }
  });

  /* ---------- Baza wykonawców ---------- */
  Pn.screens.baza = function () {
    const S = T.S, b = S.p.b, q = (b.q || '').toLowerCase();
    const instr = ['all', 'Skrzypce', T.t('alt_wka'), 'Wiolonczela', 'Kontrabas', 'Waltornia', 'Harfa', 'Perkusja'];
    const rows = Pn.freeAll().filter((f) => (b.instr === 'all' || f.instr.includes(b.instr)) && (!q || (f.n + ' ' + f.city).toLowerCase().includes(q)));
    const own = S.jobs.filter((j) => j.own);
    let h = Pn.head(T.t('baza_wykonawc_w'), T.t('profile_kt_re_wykonawcy_prowadz_w_aplikacj'), S.p.b2 === 'ogl' ? '<button type="button" class="btn" disabled>' + T.t('nowe_og_oszenie') + '</button>' : '<button type="button" class="btn" data-a="modal" data-v="binv">' + ic('plus') + ' ' + T.t('zapro_do_bazy') + '</button>');
    h += tabs([['baza', T.t('baza'), Pn.freeAll().length], ['ogl', T.t('og_oszenia')]], S.p.b2, 'b2Tab');
    if (S.p.b2 === 'ogl') return h + jobsPanel(own);
    h += '<div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;justify-content:space-between"><div style="display:flex;gap:6px;flex-wrap:wrap">' + instr.map((i) => '<button type="button" class="chip' + (b.instr === i ? ' on' : '') + '" aria-pressed="' + (b.instr === i) + '" data-a="bInstr" data-v="' + i + '">' + (i === 'all' ? 'Wszystkie instrumenty' : i) + '</button>').join('') + '</div><div style="position:relative;width:min(280px,100%)"><label class="sr" for="bQ">' + T.t('szukaj') + '</label><input id="bQ" class="in" style="min-height:40px;padding-left:38px" placeholder="' + T.t('nazwisko_lub_miasto') + '" data-m="p.b.q" data-live value="' + esc(b.q) + '"><span style="position:absolute;left:12px;top:10px;color:#6E6166">' + ic('search') + '</span></div></div>';
    h += '<div class="tw"><table class="tbl"><thead><tr><th scope="col" style="width:22%">' + T.t('osoba') + '</th><th scope="col" style="width:18%">' + T.t('instrumenty') + '</th><th scope="col" style="width:16%">' + T.t('miasto_i_zasi_g') + '</th><th scope="col" style="width:17%">' + T.t('ostatnia_wsp_praca') + '</th><th scope="col">' + T.t('status') + '</th></tr></thead><tbody>'
      + (rows.length ? rows.map((f) => '<tr class="click' + (S.ui.drawer && S.ui.drawer.id === f.id ? ' sel' : '') + '" data-a="drawer" data-v="free|' + f.id + '" tabindex="0"><td><b>' + f.n + '</b><br><span class="mut" style="font-size:12px">' + (f.type || 'Muzyk orkiestrowy') + '</span></td><td>' + f.instr.join(', ') + '</td><td>' + f.city + ' · ' + f.range + ' km</td><td class="mut">' + f.last + '</td><td><span class="b ' + (f.status === 'Aktywny' ? 'ok' : 'wn') + '">' + f.status + '</span></td></tr>').join('') : '<tr><td colspan="5" class="mut" style="padding:24px;text-align:center">' + T.t('nikt_nie_pasuje_do_filtr_w') + '</td></tr>')
      + '</tbody></table></div>';
    return h;
  };
  Pn.drawers.free = function (id) {
    const f = Pn.freeAll().find((x) => x.id === id); if (!f) return '';
    const hist = T.S.offers.filter((o) => o.who === id);
    const pr = T.prof(id);
    let b = '<div style="display:flex;gap:8px;flex-wrap:wrap"><span class="b ' + (f.status === 'Aktywny' ? 'ok' : 'wn') + '">' + f.status + '</span><span class="b v">' + (f.type || 'Muzyk orkiestrowy') + '</span>' + f.instr.map((i) => '<span class="b">' + i + '</span>').join('') + '</div>' + T.photos(pr.photos, 64) + '<p style="margin:0;line-height:1.55;color:#4A3D42">' + esc(f.bio) + '</p>';
    if (pr.yt.length) b += '<div style="display:flex;flex-direction:column;gap:6px">' + pr.yt.map((t) => T.yt(t)).join('') + '</div>';
    const gigs = T.gigsOf(id);
    b += '<div>' + '<div class="irow">' + ic('pin') + '<span>' + f.city + ', dojazd do ' + f.range + ' km</span></div>' + '<div class="irow">' + ic('phone') + '<span>' + (f.tel ? f.tel : T.t('udost_pniany_po_akceptacji_anga_u')) + '</span></div>' + '<div class="irow">' + ic('mail') + '<span>' + f.mail + '</span></div>' + (id === 'tomasz.jaworek' ? '<div class="irow">' + ic('calx') + '<span>' + T.t('niedost_pny_24_26_gru_i_5_9_sty') + '<br><span class="mut" style="font-size:13px">' + T.t('ustawione_przez_wykonawc_w_aplikacji') + '</span></span></div>' : '') + (gigs.length ? '<div class="irow">' + ic('cal') + '<span>' + T.t('zaj_te_grania') + ' ' + gigs.map((g) => D.day(g.d) + ' ' + (g.kind === T.t('lub') ? T.t('lub') : 'gala') + ' · ' + g.with).join('<br>') + '</span></div>' : '') + '</div>';
    b += '<h3 style="margin:4px 0 0;font-size:15px">' + T.t('anga_e') + '</h3>' + (hist.length ? hist.map((o) => '<div class="li" style="min-height:48px"><span style="flex:1">' + esc(T.offerTitle(o)) + '<br><span class="mut" style="font-size:12px">' + T.zl(o.rate) + ' · ' + D.fmtDue(o.sent) + '</span></span>' + T.badgeFor(o.st) + '</div>').join('') : '<p class="mut" style="margin:0">' + T.t('w_tym_sezonie_jeszcze_bez_anga_y') + '</p>');
    const evs = Pn.upcoming().filter((e) => Pn.guestShort(e) && f.secs.some((s) => Pn.staffingGaps(e).some((g) => g.sec.id === s)) && !T.blockOn(f.id, e.d));
    const foot = '<button type="button" class="btn" data-a="bInviteSel" data-v="' + id + '">' + T.t('zapro_do_bazy') + '</button>' + (evs.length && (f.status === 'Aktywny' || f.status === 'Bez konta') ? '<span class="lbl" style="width:100%">' + T.t('zapro_do_obsady_gdzie_brakuje') + ' ' + f.instr[0].toLowerCase() + '</span>' + evs.slice(0, 3).map((e) => '<button type="button" class="btn sm" data-a="bToFill" data-v="' + e.id + '|' + f.secs.find((s) => Pn.staffingGaps(e).some((g) => g.sec.id === s)) + '|' + f.id + '">' + D.day(e.d) + ' · ' + esc(e.title.split(':')[0]) + '</button>').join('') : '<span class="mut" style="font-size:13px">' + T.t('brak_wydarze_z_wolnymi_miejscami_go_ci_dla') + '</span>');
    return Pn.drawer(f.n, T.t('baza_wykonawc_w'), b, foot);
  };
  Pn.modals.binv = function () {
    const m = T.S.ui.binv || (T.S.ui.binv = { mail: '', instr: 'Skrzypce', msg: T.t('dzie_dobry_zapraszamy_do_bazy_wykonawc_w_f') });
    const valid = /.+@.+\..+/.test(m.mail);
    const check = '<p class="mut" style="margin:0;font-size:13px">' + T.t('e_mail_i_numer_zapisuj_zaproszenie_do_orga') + '</p>';
    return '<h2 class="serif" style="font-size:28px">' + T.t('zapro_do_bazy') + '</h2><div class="fld"><label for="biM">' + T.t('e_mail_wykonawcy') + '</label><input id="biM" class="in" type="email" data-m="ui.binv.mail" data-live value="' + esc(m.mail) + '" placeholder="imie.nazwisko@example.org"></div><div class="fld"><label for="biP">' + T.t('numer_telefonu') + '</label><input id="biP" class="in" type="tel" data-m="ui.binv.phone" value="' + esc(m.phone || '') + '" placeholder="' + T.t('numer_telefonu') + '"></div><div class="fld"><label for="biI">' + T.t('instrument') + '</label><select id="biI" class="in" data-m="ui.binv.instr">' + ['Skrzypce', T.t('alt_wka'), 'Wiolonczela', 'Kontrabas', 'Flet', T.t('ob_j'), 'Klarnet', 'Fagot', 'Waltornia', T.t('tr_bka'), 'Puzon', 'Harfa', 'Perkusja'].map((i) => '<option' + (i === m.instr ? ' selected' : '') + '>' + i + '</option>').join('') + '</select></div>' + check + '<div class="acts"><button type="button" class="btn g" data-a="pnClose">' + T.t('anuluj') + '</button><button type="button" class="btn" data-a="bInvite"' + (valid ? '' : ' disabled') + '>' + T.t('zapisz_zaproszenie') + '</button></div>';
  };
  Object.assign(T.A, {
    bInstr: (v) => { T.S.p.b.instr = v; },
    bToFill: (v, el) => { const [ev, sec, who] = v.split('|'); T.A.goFill(ev + '|' + sec, el); T.A.oOffer(who); },
    bInvite: () => {
      const m = T.S.ui.binv, name = m.mail.split('@')[0].split(/[._-]/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
      (T.S.freeAdded = T.S.freeAdded || []).push({ id: 'f' + Date.now().toString(36), n: name, type: 'Muzyk orkiestrowy', instr: [m.instr], secs: [], city: T.t('do_uzupe_nienia'), range: 0, last: 'brak', status: 'Zaproszona', acc: false, ver: 'none', mail: m.mail, tel: m.phone || '', bio: T.t('zaproszenie_zapisane_osoba'), free: true });
      T.S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: Pn.role().n, what: T.t('zaproszenie_do_bazy') + m.mail, diff: T.t('zapisane_w_organizacji'), obj: T.t('baza_wykonawc_w') });
      T.S.ui.binv = null; T.S.ui.modal = null;
      T.toast(T.t('zaproszenie_zapisane_osoba'));
    },
    bInviteSel: (id) => {
      const f = Pn.freeAll().find((x) => x.id === id); if (!f) return;
      T.toast(T.t('zaproszenie_zapisane') + f.n + (f.acc ? T.t('dostanie_w_aplikacji') : T.t('zobaczy_je_po_za_o_eniu_konta')));
    },
    b2Tab: (v) => { T.S.p.b2 = v; T.S.ui.drawer = null; },
    verOk: (v) => {
      if (!T.need('weryf')) return;
      const p = T.prof(v); p.ver = 'ok'; p.by = T.t('dokument_to_samo_ci_i_dyplom_sprawdzone_pr');
      T.S.notif.push({ id: 'n-ver-' + v, to: v, ic: 'shield', title: 'Profil zweryfikowany', text: T.t('kadry_potwierdzi_y_tw_j_profil'), time: T.t('teraz'), href: 'app/weryfikacja' });
      T.toast(T.t('profil_zweryfikowany_wykonawca_dosta_oznac'));
    },
    jobSel: (v) => { T.S.ui.jobSel = v; },
    jobPublish: () => {
      const S = T.S, f = S.jobForm;
      S.jobs.unshift({ id: 'j' + Date.now().toString(36), inst: 'Filharmonia Demo', own: true, kind: f.kind, title: f.title, instr: f.instr, city: 'Katowice', when: f.when || 'do ustalenia', body: f.body || T.t('szczeg_y_w_aplikacji'), apps: [], fresh: true });
      S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: Pn.role().n, what: T.t('og_oszenie_na_rynku_pracy') + f.title, diff: f.kind + ', ' + f.instr, obj: 'Rynek pracy' });
      S.jobForm = { kind: T.t('zast_pstwo'), title: '', instr: 'Skrzypce', when: '', body: '' };
      S.ui.modal = null; S.ui.jobSel = S.jobs[0].id;
      T.toast(T.t('og_oszenie_opublikowane_widz_je_wykonawcy'));
    },
    jobInvite: (v) => {
      const [jid, who] = v.split('|'), j = T.S.jobs.find((x) => x.id === jid);
      (j.picked = j.picked || {})[who] = true;
      T.S.notif.push({ id: 'n-j-' + jid + who, to: who, ic: 'briefcase', title: T.t('odpowied_na_zg_oszenie'), text: j.title + T.t('zapraszamy_do_rozmowy_szczeg_y_w_wiadomo'), time: T.t('teraz'), href: 'app/ogloszenie/' + jid });
      T.toast(D.person(who).n + T.t('dosta_odpowied') + (T.inviteRoute(D.person(who).mail) === 'push' ? ' w aplikacji.' : ' mailem.'));
    }
  });
  function jobsPanel() {
    return '<p class="mut" style="margin:0">' + T.t('zast_pstwa_przes_uchania_i_wsp_praca_sta_a') + '</p>'
      + '<p class="mut">' + T.t('publikacja_i_lista_zg_osze_nie_maj_endpoin') + '</p>'
      + '<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(380px,100%),1fr));align-items:start"><section class="box"><h2>' + T.t('opublikowane') + '</h2><p class="mut" style="margin:0">' + T.t('brak_og_osze') + '</p></section>'
      + '<section class="box"><h2>' + T.t('zg_oszenia') + '</h2><p class="mut" style="margin:0">' + T.t('pojawi_si_tu_gdy_og_oszenie_b_dzie_w_api_s') + '</p></section></div>';
  }
  Pn.modals.jobadd = function () {
    const f = T.S.jobForm;
    return '<h2 class="serif" style="font-size:28px">' + T.t('nowe_og_oszenie') + '</h2>'
      + '<div class="fld"><span class="lbl">' + T.t('rodzaj') + '</span><div class="seg">' + [T.t('zast_pstwo'), T.t('przes_uchanie'), T.t('wsp_praca_sta_a')].map((k) => '<button type="button" class="' + (f.kind === k ? 'on' : '') + '" style="flex:1" data-a="set" data-v="jobForm.kind|' + k + '">' + k + '</button>').join('') + '</div></div>'
      + '<div class="fld"><label for="jT">' + T.t('tytu') + '</label><input id="jT" class="in" data-m="jobForm.title" data-live value="' + esc(f.title) + '" placeholder="' + T.t('np_alt_wka_na_koncert_noworoczny') + '"></div>'
      + '<div class="grid" style="grid-template-columns:1fr 1fr;gap:10px"><div class="fld"><label for="jI">' + T.t('instrument_lub_rola') + '</label><select id="jI" class="in" data-m="jobForm.instr">' + ['Skrzypce', T.t('alt_wka'), 'Wiolonczela', 'Kontrabas', 'Waltornia', 'Harfa', 'Perkusja', 'Konferansjer', 'Solista'].map((i) => '<option' + (i === f.instr ? ' selected' : '') + '>' + i + '</option>').join('') + '</select></div><div class="fld"><label for="jW">' + T.t('termin') + '</label><input id="jW" class="in" data-m="jobForm.when" value="' + esc(f.when) + '" placeholder="np. 29–31 gru 2026"></div></div>'
      + '<div class="fld"><label for="jB">' + T.t('opis') + '</label><textarea id="jB" class="in" rows="3" data-m="jobForm.body">' + esc(f.body) + '</textarea></div>'
      + '<p class="mut" style="margin:0;font-size:13px">' + T.t('bez_wide_ek_stawek_stawk_ustalasz_w_propoz') + '</p>'
      + '<div class="acts"><button type="button" class="btn g" data-a="pnClose">' + T.t('anuluj') + '</button><button type="button" class="btn" data-a="jobPublish"' + (f.title.trim() ? '' : ' disabled') + '>' + T.t('opublikuj') + '</button></div>';
  };

  /* ---------- Komunikaty ---------- */
  const AUD = { all: [T.t('ca_a_orkiestra'), 62, 'engaged'], wro: [T.t('obsada_wyjazdu_do_wroc_awia'), 58, 'ev:e4'], leads: [T.t('kierownicy_sekcji'), 16, 'leads'], sk2: ['Skrzypce II', 9, 'sec:sk2'] };
  Pn.screens.komunikaty = function () {
    const S = T.S, k = S.p.k;
    let h = Pn.head(T.t('komunikaty'), T.t('komunikat_trafia_do_aplikacji_i_jako_powia'), k.compose ? '' : '<button type="button" class="btn" data-a="kNew">' + ic('megaphone') + ' Nowy komunikat</button>');
    h += '<div style="display:flex;flex-wrap:wrap-reverse;align-items:flex-end;gap:16px">';
    h += '<section class="box" style="padding:8px;gap:2px;flex:1 1 300px;min-width:0" aria-label="' + T.t('wys_ane_komunikaty') + '">' + S.news.map((n) => '<button type="button" class="li" style="padding:12px;border-radius:12px;flex-direction:column;align-items:stretch;gap:6px;' + (!k.compose && k.sel === n.id ? 'background:#F5ECEF' : '') + '" data-a="kSel" data-v="' + n.id + '"><span style="display:flex;justify-content:space-between;gap:8px"><b style="font-size:15px">' + esc(n.title) + '</b>' + (n.mand ? '<span class="b vv">' + T.t('obowi_zkowy_3') + '</span>' : '') + '</span><span class="mut" style="font-size:13px">' + n.from + ' · ' + n.date + ' · ' + n.to + '</span><span class="bar' + (n.read === n.n ? ' ok' : '') + '"><i style="width:' + Math.round(n.read / n.n * 100) + '%"></i></span><span class="mut tn" style="font-size:12px">' + n.read + '/' + n.n + ' ' + T.t('przeczyta_o_2') + '</span></button>').join('') + '</section>';
    h += '<section class="box" style="flex:2 1 420px;min-width:0">' + (k.compose ? compose() : newsDetail(S.news.find((n) => n.id === k.sel) || S.news[0])) + '</section></div>';
    return h;
  };
  function newsRecipientsCount(n) {
    const ids = Array.isArray(n.recipientIds) && n.recipientIds.length ? n.recipientIds : T.newsRecipients(n);
    return ids.length || n.n || 0;
  }
  function newsDetail(n) {
    const unread = D.PEOPLE.filter((p) => !n.readBy[p.id] && T.newsHits(p, n)).slice(0, Math.max(0, n.n - n.read));
    return '<div class="hd"><h2 class="serif" style="font-size:26px">' + esc(n.title) + '</h2>' + (n.mand ? '<span class="b vv">' + T.t('obowi_zkowy_3') + '</span>' : '') + '</div><span class="mut" style="font-size:13px">' + n.from + ', ' + n.fromR + ' · ' + n.date + ' · do: ' + n.to + ' (' + n.n + ')</span><p style="margin:0;line-height:1.6">' + esc(n.body) + '</p>'
      + '<div class="kpis">' + Pn.kpi(n.read + '/' + n.n, T.t('przeczyta_o_2')) + Pn.kpi(Math.round(n.read / n.n * 100) + '%', T.t('potwierdze')) + Pn.kpi(n.n - n.read, 'jeszcze nie') + '</div>'
      + (unread.length ? '<div class="hd"><h3 style="margin:0;font-size:15px">Nie przeczytali (' + (n.n - n.read) + ')</h3>' + (n.mand ? (n.reminded ? '<span class="b ok">' + ic('check') + ' ' + T.t('przypomnienie_wys_ane_3') + '</span>' : '<button type="button" class="btn sm" data-a="kRemind" data-v="' + n.id + '">' + ic('bell') + ' ' + T.t('wy_lij_przypomnienie') + '</button>') : '') + '</div><div style="display:flex;gap:6px;flex-wrap:wrap">' + unread.slice(0, 24).map((p) => '<span class="b">' + p.n + ' · ' + D.sec(p.sec).name + '</span>').join('') + (unread.length > 24 ? '<span class="b">+' + (unread.length - 24) + '</span>' : '') + '</div>' : '<p class="note ok">' + T.t('wszyscy_przeczytali') + '</p>');
  }
  function compose() {
    const f = T.S.p.k.form, a = AUD[f.to];
    return '<div class="hd"><h2 class="serif" style="font-size:26px">' + T.t('nowy_komunikat') + '</h2><button type="button" class="ib" data-a="kCancel" aria-label="' + T.t('anuluj') + '">' + ic('x') + '</button></div>'
      + '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:20px;align-items:start"><div style="display:flex;flex-direction:column;gap:12px"><div class="fld"><span class="lbl">' + T.t('do_kogo') + '</span><div style="display:flex;gap:6px;flex-wrap:wrap">' + Object.keys(AUD).map((x) => '<button type="button" class="chip' + (f.to === x ? ' on' : '') + '" aria-pressed="' + (f.to === x) + '" data-a="kTo" data-v="' + x + '">' + AUD[x][0] + ' · ' + AUD[x][1] + '</button>').join('') + '</div></div>'
      + '<div class="fld"><label for="kT">' + T.t('tytu') + '</label><input id="kT" class="in" data-m="p.k.form.title" data-live value="' + esc(f.title) + '" placeholder="np. Zmiana stroju na koncert 31 grudnia"></div><div class="fld"><label for="kB">' + T.t('tre') + '</label><textarea id="kB" class="in" rows="5" data-m="p.k.form.body" data-live placeholder="' + T.t('kr_tko_i_konkretnie_szczeg_y_wydarze_s_w_g') + '">' + esc(f.body) + '</textarea></div>'
      + '<p class="mut" style="margin:0;font-size:13px">' + T.t('ka_dy_komunikat_trafia_do_aplikacji_i_jako') + '</p>'
      + '<button type="button" class="opt" style="text-align:left" role="checkbox" aria-checked="' + f.mand + '" data-a="kFlag" data-v="mand"><span class="chk' + (f.mand ? ' on' : '') + '">' + (f.mand ? ic('check') : '') + '</span><span style="flex:1"><b>' + T.t('obowi_zkowy_2') + '</b><br><span class="mut" style="font-size:13px">' + T.t('przypi_ty_w_aplikacji_z_przyciskiem_przecz') + '</span></span></button>'
      + '<div style="display:flex;gap:8px"><button type="button" class="btn" data-a="kSend"' + (f.title.trim() && f.body.trim() ? '' : ' disabled') + '>' + ic('send') + T.t('wy_lij_do') + a[1] + ' ' + T.t('os_b_2') + '</button><button type="button" class="btn g" data-a="kDraft">' + T.t('zapisz_szkic') + '</button></div>' + ((T.S.p.k.drafts || []).length ? '<div class="note">Szkice: ' + T.S.p.k.drafts.map((d, i) => '<button type="button" class="btn g sm" data-a="kDraftOpen" data-v="' + i + '">' + esc(d.title || T.t('bez_tytu_u')) + '</button>').join(' ') + '</div>' : '') + '</div>'
      + '<div style="display:flex;flex-direction:column;gap:10px"><span class="lbl">' + T.t('podgl_d_w_telefonie') + '</span><div style="background:#2A2024;border-radius:24px;padding:16px;display:flex;flex-direction:column;gap:10px"><div class="push" style="position:static"><span class="av">T</span><span style="display:flex;flex-direction:column;gap:1px;flex:1"><span style="display:flex;justify-content:space-between"><b>' + (f.mand ? T.t('komunikat_obowi_zkowy') : T.t('komunikat')) + '</b><span style="font-size:12px;color:#6E6166">' + T.t('teraz') + '</span></span><span>' + esc(f.title || T.t('tytu_komunikatu')) + '</span></span></div><div style="background:#FFFFFF;border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:8px' + (f.mand ? ';border:2px solid #5A1730' : '') + '">' + (f.mand ? '<span class="b vv" style="align-self:flex-start">' + T.t('komunikat_obowi_zkowy') + '</span>' : '') + '<b>' + esc(f.title || T.t('tytu_komunikatu')) + '</b><span style="font-size:14px;color:#4A3D42;line-height:1.5;white-space:pre-wrap">' + esc(f.body || T.t('tre_komunikatu_pojawi_si_tutaj')) + '</span><span class="mut" style="font-size:12px">' + Pn.role().n + ', ' + Pn.role().r.toLowerCase() + '</span>' + (f.mand ? '<span class="btn sm" style="pointer-events:none">' + T.t('przeczyta_em') + '</span>' : '') + '</div></div></div></div>';
  }
  Object.assign(T.A, {
    kNew: () => { T.S.p.k.compose = true; },
    kCancel: () => { T.S.p.k.compose = false; },
    kSel: (v) => { T.S.p.k.sel = v; T.S.p.k.compose = false; },
    kTo: (v) => { T.S.p.k.form.to = v; },
    kFlag: (v) => { T.S.p.k.form[v] = !T.S.p.k.form[v]; },
    kDraft: () => {
      const f = T.S.p.k.form;
      if (!f.title.trim() && !f.body.trim()) { T.toast('Szkic jest pusty.'); return; }
      T.S.p.k.drafts = T.S.p.k.drafts || [];
      T.S.p.k.drafts.unshift({ title: f.title, body: f.body, to: f.to, mand: f.mand, push: f.push });
      T.toast('Szkic zapisany.');
    },
    kDraftOpen: (i) => {
      const d = (T.S.p.k.drafts || [])[+i]; if (!d) return;
      Object.assign(T.S.p.k.form, d);
      T.S.p.k.compose = true;
    },
    hTpl: (id) => {
      const e = T.ev(id); if (!e) return;
      T.S.p.pl.templates = T.S.p.pl.templates || [];
      T.S.p.pl.templates.unshift({ title: e.title, kind: e.kind, prog: e.prog });
      T.toast('Szablon zapisany: ' + e.title + T.t('u_yjesz_go_przy_dodawaniu_cyklu_w_planowa'));
    },
    kRemind: (v) => { const n = T.S.news.find((x) => x.id === v); if (!n || !n.mand) { T.toast(T.t('przypomnienie_wysy_a_si_tylko_przy_komunik')); return; } n.reminded = true; T.toast(T.t('przypomnienie_wys_ane_do') + (n.n - n.read) + T.t('os_b_3')); if (T.scenHook) T.scenHook('kRemind', n); },
    kSend: () => {
      const S = T.S, f = S.p.k.form, a = AUD[f.to], r = Pn.role();
      if (f.mand && !T.need('komMand')) return;
      if (!f.mand && !D.can('komMand') && !D.can('komSec')) { T.toast(T.t('brak_uprawnie')); return; }
      const n = { id: 'k' + Date.now().toString(36), from: r.n, fromR: r.r.toLowerCase(), date: T.t('dzi_4') + D.NOW, title: f.title.trim(), body: f.body.trim(), mand: f.mand, to: a[0], aud: f.to, n: a[1], read: 0, readBy: {} };
      T.snapNewsAudience(n);
      S.news.unshift(n);
      S.notif.push({ id: 'n-' + n.id, to: a[2], ic: 'megaphone', title: f.mand ? T.t('komunikat_obowi_zkowy') : T.t('komunikat'), text: n.title, time: T.t('teraz'), href: 'app/czat' });
      S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: r.n, what: T.t('komunikat') + (f.mand ? T.t('obowi_zkowy') : '') + T.t('wys_any'), diff: n.title + ' · ' + a[0], obj: T.t('komunikaty') });
      S.p.k = { sel: n.id, compose: false, drafts: S.p.k.drafts || [], form: { to: 'all', title: '', body: '', mand: true, push: true } };
      T.toast(T.t('wys_ane_do') + n.n + T.t('os_b_statystyki_przeczytania_zobaczysz_tu'));
      if (T.scenHook) T.scenHook('kSend', n);
    }
  });

  /* ---------- Sale, nuty, diety ---------- */
  Pn.screens.zasoby = function () {
    const S = T.S, z = S.p.z;
    const diets = D.FLAGS.diety && z.tab === 'diety';
    const saleTabs = [['sale', T.t('sale_i_obiekty'), Object.keys(D.HALLS).filter((k) => !D.HALLS[k].ext).length], ['nuty', T.t('nuty_i_pliki')]];
    if (D.FLAGS.diety) saleTabs.push(['diety', T.t('diety_i_koszty_etap_3'), S.p.costsOk ? '' : T.t('do_akceptacji'), 'wn']);
    let h = Pn.head(diets ? T.t('diety_i_koszty') : T.t('sale_i_nuty'), diets ? T.t('kwoty_wyjazd_w_i_trasy_diety_hotel_i_autok') : 'Kartoteka sal i biblioteka nut.', z.tab === 'sale' ? '<button type="button" class="btn" data-a="hallAddOpen">' + ic('plus') + ' ' + T.t('dodaj_sal_obiekt') + '</button>' : diets ? T.etap(3) : '<button type="button" class="btn" data-a="nutyUpload">' + ic('plus') + ' Wgraj plik</button>');
    h += tabs(saleTabs, z.tab === 'szukaj' || (z.tab === 'diety' && !D.FLAGS.diety) ? 'sale' : z.tab, 'zTabOnly');
    if (z.tab === 'sale' || z.tab === 'szukaj' || (z.tab === 'diety' && !D.FLAGS.diety)) {
      const funnel = { green: 'Zweryfikowana', yellow: T.t('do_uzupe_nienia_2'), red: 'Wstrzymana', black: T.t('niedost_pna') };
      h += '<div class="tw"><table class="tbl"><thead><tr><th>' + T.t('sala_koncertowa_obiekt') + '</th><th>' + T.t('kod') + '</th><th>' + T.t('miasto') + '</th><th>' + T.t('kierownik_techniczny') + '</th><th>' + T.t('status_sali') + '</th><th></th></tr></thead><tbody>'
        + Object.keys(D.HALLS).filter((k) => !D.HALLS[k].ext).map((k) => {
          const hl = D.HALLS[k];
          return '<tr class="click" data-a="drawer" data-v="hall|' + k + '"><td><b>' + esc(hl.name) + '</b><br><span class="mut" style="font-size:12px">' + esc(hl.email || 'Brak e-maila') + ' · ' + esc(hl.addr || T.t('adres_do_uzupe_nienia')) + '</span></td><td><span class="b">' + esc(hl.code || '—') + '</span></td><td>' + esc(hl.city || '—') + '</td><td>' + esc(hl.techName || '—') + '</td><td><span class="b ' + (hl.funnel === 'green' ? 'ok' : hl.funnel === 'yellow' ? 'wn' : '') + '">' + (funnel[hl.funnel] || 'Zweryfikowana') + '</span></td><td><button type="button" class="btn l sm" data-a="drawer" data-v="hall|' + k + '">' + T.t('karta_sali') + '</button></td></tr>';
        }).join('')
        + '</tbody></table></div>';
      h += '<p class="mut" style="margin:0;font-size:13px">' + T.t('wynajem_sal_klientom_i_wyszukiwanie_sal_w') + '</p>';
    } else if (z.tab === 'nuty') {
      const lib = D.NUTY || { path: '', folders: [], files: [] };
      const path = (S.p.z.nutyPath != null ? S.p.z.nutyPath : lib.path) || '';
      const folders = lib.folders.filter((f) => (f.parent || '') === path);
      const files = lib.files.filter((f) => f.path === path).concat((S.filesAdded || []).filter((f) => (f.path || '') === path).map((f) => ({ name: f.work, note: f.ed || T.t('wgrany_dzi'), path: f.path })));
      h += '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button type="button" class="btn g sm" data-a="nutyPath" data-v="">' + T.t('biblioteka') + '</button>'
        + (path ? path.split('/').map((seg, i, arr) => {
          const pth = arr.slice(0, i + 1).join('/');
          const folder = lib.folders.find((f) => f.path === pth);
          return '<button type="button" class="btn g sm" data-a="nutyPath" data-v="' + esc(pth) + '">' + esc(folder ? folder.name : seg) + '</button>';
        }).join('') : '')
        + '</div>';
      h += folders.map((f) => '<button type="button" class="li" style="min-height:44px;width:100%;text-align:left" data-a="nutyPath" data-v="' + esc(f.path) + '"><span style="flex:1"><b>' + esc(f.name) + '</b><br><span class="mut" style="font-size:12px">' + T.t('folder') + '</span></span></button>').join('');
      h += files.length ? '<div class="tw"><table class="tbl"><thead><tr><th>' + T.t('plik') + '</th><th>' + T.t('opis') + '</th></tr></thead><tbody>' + files.map((f) => '<tr><td><b>' + esc(f.name) + '</b></td><td class="mut">' + esc(f.note || '') + '</td></tr>').join('') + '</tbody></table></div>' : (folders.length ? '' : '<p class="mut">' + T.t('ten_folder_jest_pusty_wgraj_plik') + '</p>');
    } else {
      const base = [[T.t('autokar_2_50_miejsc_wroc_aw_i_z_powrotem'), 4200], [T.t('diety_58_os_b_45_z'), 2610], [T.t('posi_ek_przed_koncertem_58_35_z'), 2030], [T.t('ubezpieczenie_instrument_w_w_transporcie'), 1020]];
      const rows = S.p.costRows || (S.p.costRows = base.map((r) => r.slice()));
      const tot = rows.reduce((a, r) => a + (+r[1] || 0), 0), dyr = S.role === 'dyrekcja', edit = !!S.p.costsBack && S.role === 'inspektor';
      h += '<section class="box"><div class="hd"><h2>' + T.t('koncert_wyjazdowy_wroc_aw_13_grudnia') + '</h2>' + (S.p.costsOk ? '<span class="b ok">' + ic('check') + ' ' + T.t('zaakceptowane_przez_dyrekcj') + '</span>' : '<span class="b wn">' + (S.p.costsBack ? 'do poprawy' : T.t('czeka_na_akceptacj_dyrekcji')) + '</span>') + '</div><div class="tw"><table class="tbl"><thead><tr><th scope="col" style="width:70%">' + T.t('pozycja') + '</th><th scope="col" class="r">' + T.t('kwota') + '</th></tr></thead><tbody>' + rows.map((r, i) => '<tr><td>' + esc(r[0]) + '</td><td class="r tn">' + (edit ? '<label class="sr" for="cost-' + i + '">Kwota: ' + esc(r[0]) + '</label><input id="cost-' + i + '" class="in tn" style="max-width:140px;margin-left:auto;text-align:right" type="number" min="0" step="10" data-m="p.costRows.' + i + '.1" data-live value="' + (+r[1] || 0) + '">' : T.zl(+r[1] || 0)) + '</td></tr>').join('') + '<tr><th scope="row" style="text-align:left">' + T.t('razem') + '</th><td class="r tn"><b>' + T.zl(tot) + '</b></td></tr></tbody></table></div>'
        + '<p class="mut" style="margin:0;font-size:13px">' + T.t('lista_os_b_do_diet_pochodzi_z_obsady_wyjaz') + '</p>'
        + (S.p.costsOk ? '' : S.p.costsBack ? (edit ? '<div class="note wn">' + T.t('dyrekcja_odes_a_a_kosztorys') + ' ' + esc(S.p.costsBack.at) + '. ' + T.t('popraw_kwoty_i_wy_lij_now_wersj') + '</div><button type="button" class="btn" data-a="costsResubmit">' + ic('send') + ' ' + T.t('wy_lij_ponownie_do_dyrekcji') + '</button>' : '<div class="note wn">' + T.t('odes_ano_do_inspektora') + ' ' + esc(S.p.costsBack.at) + '. Zadanie jest na jego pulpicie.</div>') : dyr ? '<div style="display:flex;gap:8px"><button type="button" class="btn" data-a="costsOk">' + ic('check') + ' ' + T.t('akceptuj_koszty') + '</button><button type="button" class="btn l" data-a="costsBack">' + T.t('ode_lij_do_poprawy') + '</button></div>' : '<div class="note v">' + T.t('koszty_akceptuje_dyrekcja_prze_cz_rol_w_me') + '</div>') + '</section>';
    }
    return h;
  };
  Pn.drawers.hall = function (k) {
    const S = T.S, hl = D.HALLS[k]; if (!hl) return '';
    const t = hl.tech || {};
    let b = T.photos(hl.photos || 0, 70) + '<p style="margin:0;line-height:1.55;color:#4A3D42">' + esc(hl.desc || '') + '</p>';
    b += '<div><div class="irow">' + ic('users') + '<span>' + hl.cap + ' miejsc</span></div><div class="irow">' + ic('pin') + '<span>' + esc(hl.addr) + '</span></div></div>';
    b += '<h3 style="margin:4px 0 0;font-size:15px">' + T.t('dane_techniczne') + '</h3><div class="tw"><table class="tbl"><tbody>' + [[T.t('scena'), t.stage], [T.t('akustyka'), t.acoustic], [T.t('nag_o_nienie'), t.sound], [T.t('wiat_o_2'), t.light], [T.t('zaplecze'), t.back]].map((r) => '<tr><th scope="row" style="text-align:left;width:34%">' + r[0] + '</th><td>' + esc(r[1] || '–') + '</td></tr>').join('') + '</tbody></table></div>';
    let cal = (T.locale === 'en' ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd']).map((w) => '<span class="wd">' + w + '</span>').join('');
    for (let d = 1; d <= 31; d++) {
      const evs = S.ev.filter((e) => e.hall === k && e.d === d).concat(rentals(d, k));
      const cls = evs.length >= 2 || (evs.length && evs.some((e) => e.kind === 'koncert')) ? 'bz' : evs.length ? 'pt' : 'f';
      cal += '<span class="' + cls + '"' + (d === 1 ? ' style="grid-column-start:2"' : '') + ' title="' + d + ' ' + T.t('gru') + (evs.length ? ': ' + esc(evs.map((e) => e.title).join(', ')) : ': ' + T.t('wolne')) + '">' + d + '</span>';
    }
    b += '<h3 style="margin:4px 0 0;font-size:15px">' + T.t('dost_pno_grudzie_2026') + '</h3><div class="dcal">' + cal + '</div><div class="leg"><span><i style="--c:#1E6B47"></i>' + T.t('wolne') + '</span><span><i style="--c:#8A3D08"></i>' + T.t('cz_ciowo_zaj_te') + '</span><span><i style="--c:#B5A7AC"></i>' + T.t('zaj_te') + '</span></div>';
    b += '<p class="mut" style="margin:0;font-size:13px">' + T.t('kalendarz_liczy_si_z_harmonogramu_w_etapie') + '</p>';
    return Pn.drawer(esc(hl.name), T.t('karta_sali'), b, '<button type="button" class="btn" data-a="hAddOpen" data-v="' + k + '">' + ic('plus') + ' ' + T.t('zarezerwuj_termin') + '</button><button type="button" class="btn l" data-a="hallEdit" data-v="' + k + '">' + ic('edit') + ' ' + T.t('edytuj') + '</button>');
  };
  Pn.modals.halladd = function () {
    const f = T.S.hallForm;
    const fld = (k, l, ph, wide) => '<div class="fld"' + (wide ? ' style="grid-column:1/-1"' : '') + '><label for="hf' + k + '">' + l + '</label><input id="hf' + k + '" class="in" data-m="hallForm.' + k + '"' + (k === 'name' || k === 'cap' ? ' data-live' : '') + ' value="' + esc(f[k]) + '" placeholder="' + ph + '"></div>';
    const editing = !!T.S.ui.hallEdit;
    return '<h2 class="serif" style="font-size:28px">' + (editing ? T.t('edytuj_sal') : T.t('dodaj_sal')) + '</h2><div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">' + fld('name', T.t('nazwa'), T.t('np_sala_balowa'), true) + fld('cap', T.t('liczba_miejsc'), 'np. 240') + fld('stage', T.t('scena'), 'np. 10 × 6 m')
      + '<div class="fld" style="grid-column:1/-1"><label for="hfdesc">' + T.t('opis') + '</label><textarea id="hfdesc" class="in" rows="2" data-m="hallForm.desc" placeholder="' + T.t('do_czego_s_u_y_co_wyr_nia_sal') + '">' + esc(f.desc) + '</textarea></div>'
      + fld('acoustic', T.t('akustyka'), T.t('np_pog_os_1_6_s')) + fld('sound', T.t('nag_o_nienie'), T.t('np_8_kana_w')) + fld('light', T.t('wiat_o_2'), 'np. 32 punkty') + fld('back', T.t('zaplecze'), 'np. 2 garderoby') + '</div>'
      + '<div style="display:flex;gap:8px;align-items:center"><button type="button" class="btn g sm" data-a="hallFill">' + T.t('wype_nij_przyk_adem') + '</button><span class="mut" style="font-size:13px">' + T.t('zdj_cia_dodasz_po_zapisaniu') + '</span></div>'
      + '<div class="acts"><button type="button" class="btn g" data-a="pnClose">' + T.t('anuluj') + '</button><button type="button" class="btn" data-a="hallSave"' + (f.name.trim() && +f.cap > 0 ? '' : ' disabled') + '>' + (T.S.ui.hallEdit ? T.t('zapisz') : T.t('dodaj_sal')) + '</button></div>';
  };
  Pn.modals.skmove = function () {
    const ids = Object.keys(T.S.p.sk.picked).filter((k) => T.S.p.sk.picked[k]);
    const cur = T.S.ui.secTarget || '';
    return '<h2 class="serif" style="font-size:28px">' + T.t('przenie_do_sekcji') + '</h2><p class="mut" style="margin:0">' + ids.length + ' ' + T.t('os_zmiana_wchodzi_do_sk_adu_i_do_czatu_sek') + '</p><div class="fld"><label for="skTo">' + T.t('sekcja_docelowa') + '</label><select id="skTo" class="in" data-m="ui.secTarget">' + D.SECTIONS.map((s) => '<option value="' + s.id + '"' + (s.id === cur ? ' selected' : '') + '>' + s.name + '</option>').join('') + '</select></div><div class="acts"><button type="button" class="btn g" data-a="pnClose">' + T.t('anuluj') + '</button><button type="button" class="btn" data-a="skMoveSave"' + (ids.length ? '' : ' disabled') + '>' + T.t('przenie') + '</button></div>';
  };
  Pn.modals.skadd = function () {
    const name = T.S.p.sk.addName || '';
    return '<h2 class="serif" style="font-size:28px">' + T.t('dodaj_osob') + '</h2><p class="mut" style="margin:0">' + T.t('osoba_trafi_do_sekcji') + esc(D.sec(T.S.p.sk.sec).name) + '. ' + T.t('czat_sekcji_liczy_sk_ad_przy_nast_pnym_otw') + '</p><div class="fld"><label for="skN">' + T.t('imi_i_nazwisko') + '</label><input id="skN" class="in" data-m="p.sk.addName" data-live value="' + esc(name) + '" placeholder="np. Jan Kowalski"></div><div class="acts"><button type="button" class="btn g" data-a="pnClose">' + T.t('anuluj') + '</button><button type="button" class="btn" data-a="skAddSave"' + (name.trim().split(/\s+/).length >= 2 ? '' : ' disabled') + '>' + T.t('dodaj_do_sk_adu') + '</button></div>';
  };
  Pn.modals.imslp = function () {
    const S = T.S, q = S.imslp.q.toLowerCase();
    const res = [['Beethoven, VII Symfonia A-dur op. 92', 'IMSLP #01530 · Breitkopf & Härtel, 1862', 20], ['Beethoven, Uwertura „Egmont” op. 84', 'IMSLP #02217 · Breitkopf & Härtel', 18], ['Mozart, Symfonia nr 40 g-moll KV 550', 'IMSLP #00894 · Neue Mozart-Ausgabe', 14], [T.t('czajkowski_dziadek_do_orzech_w_suita_op_71'), 'IMSLP #18440 · Jurgenson, 1892', 22], ['Dvořák, Symfonia nr 9 e-moll op. 95', 'IMSLP #04212 · Simrock, 1894', 21], ['Moniuszko, Mazur z opery „Halka”', 'IMSLP #31876 · Gebethner i Wolff', 16]]
      .filter((r) => !q.trim() || q.split(/\s+/).filter((w) => w.length > 2).some((w) => r[0].toLowerCase().includes(w.slice(0, 5))));
    const added = (w) => S.filesAdded.some((f) => f.work === w);
    return '<h2 class="serif" style="font-size:28px">' + T.t('petrucci_music_library_imslp') + '</h2><p class="mut" style="margin:-6px 0 0">' + T.t('nuty_z_domeny_publicznej_po_dodaniu_ka_dy') + '</p>'
      + '<div class="fld"><label for="imq">' + T.t('szukaj_utworu') + '</label><input id="imq" class="in" data-m="imslp.q" data-live value="' + esc(S.imslp.q) + '" placeholder="' + T.t('kompozytor_tytu') + '"></div>'
      + '<div style="display:flex;flex-direction:column;gap:6px;max-height:300px;overflow:auto">' + (res.length ? res.map((r) => '<div class="task" style="padding:10px"><span class="av r">' + ic('file') + '</span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="t">' + esc(r[0]) + '</span><span class="s">' + esc(r[1]) + ' · partytura + ' + r[2] + ' partii</span></span>' + (added(r[0]) ? '<span class="b ok">' + T.t('dodano') + '</span>' : '<button type="button" class="btn sm" data-a="imslpAdd" data-v="' + esc(r[0]) + '|' + esc(r[1]) + '|' + r[2] + '">' + ic('download') + ' Pobierz</button>') + '</div>').join('') : '<p class="note">' + T.t('nic_nie_znaleziono_sprawd_pisowni_albo_dod') + '</p>') + '</div>'
      + '<p class="mut" style="margin:0;font-size:12px">' + T.t('w_demo_wyniki_s_przyk_adowe_w_wersji_docel') + '</p><div class="acts"><button type="button" class="btn g" data-a="pnClose">' + T.t('zamknij') + '</button></div>';
  };
  Object.assign(T.A, {
    hallAddOpen: () => { T.S.ui.hallEdit = ''; T.S.hallForm = { name: '', cap: '', desc: '', stage: '', acoustic: '', sound: '', light: '', back: '' }; T.S.ui.modal = { kind: 'halladd' }; },
    hallFill: () => { Object.assign(T.S.hallForm, { name: T.t('sala_balowa'), cap: '240', desc: T.t('historyczna_sala_na_i_pi_trze_z_parkietem'), stage: 'podest 10 × 6 m', acoustic: T.t('pog_os_1_6_s'), sound: T.t('k_8_kana_w_2_monitory'), light: '32 punkty LED', back: '2 garderoby, winda towarowa' }); },
    hallEdit: (k) => {
      const hl = D.HALLS[k]; if (!hl) return;
      const t = hl.tech || {};
      T.S.hallForm = { name: hl.name, cap: String(hl.cap || ''), desc: hl.desc || '', stage: t.stage || '', acoustic: t.acoustic || '', sound: t.sound || '', light: t.light || '', back: t.back || '' };
      T.S.ui.hallEdit = k;
      T.S.ui.drawer = null;
      T.S.ui.modal = { kind: 'halladd' };
    },
    hallSave: () => {
      const S = T.S, f = S.hallForm, edit = S.ui.hallEdit, k = edit || ('h' + Date.now().toString(36));
      const prev = D.HALLS[k] || {};
      S.hallsAdded[k] = Object.assign({}, prev, { name: f.name.trim(), cap: +f.cap, addr: prev.addr || 'ul. Orkiestrowa 1', desc: f.desc, tech: { stage: f.stage, acoustic: f.acoustic, sound: f.sound, light: f.light, back: f.back }, photos: prev.photos || 0 });
      S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: Pn.role().n, what: (edit ? T.t('zmiana_sali_colon') : T.t('nowa_sala_colon')) + f.name, diff: f.cap + T.t('miejsc_spacja'), obj: T.t('sale') });
      S.hallForm = { name: '', cap: '', desc: '', stage: '', acoustic: '', sound: '', light: '', back: '' };
      S.ui.hallEdit = '';
      T.syncHalls();
      S.ui.modal = null; S.ui.drawer = { kind: 'hall', id: k };
      T.toast(edit ? T.t('zapisano_kart_sali') : T.t('sala_dodana_mo_esz_j_wybiera_w_harmonogram'));
    },
    skAddOpen: () => { T.S.p.sk.addName = ''; T.S.ui.modal = { kind: 'skadd' }; },
    skAddSave: () => {
      const name = (T.S.p.sk.addName || '').trim();
      if (name.split(/\s+/).length < 2) { T.toast(T.t('podaj_imi_i_nazwisko')); return; }
      const id = name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l').replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '');
      if (D.PEOPLE.some((p) => p.id === id)) { T.toast(name + T.t('ju_jest_w_sk_adzie')); return; }
      const sec = T.S.p.sk.sec || 'sk1';
      const person = { id, n: name, sec, pos: 'Tutti', pul: null, etat: true, tel: '', mail: id.replace(/\./g, '') + '@example.org', since: 2026 };
      T.S.staffAdded = T.S.staffAdded || [];
      T.S.staffAdded.push(person);
      D.PEOPLE.push(person);
      T.S.ui.modal = null;
      T.S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: Pn.role().n, what: T.t('nowa_osoba_w_sk_adzie') + name, diff: D.sec(sec).name, obj: T.t('sk_ady') });
      T.toast(name + T.t('jest_w_sk_adzie') + D.sec(sec).name + '.');
    },
    imslpAdd: (v) => {
      const [work, ed, n] = v.split('|');
      T.S.filesAdded.push({ work, ed, parts: 'Partytura + ' + n + ' partii', ev: 'nieprzypisane' });
      T.S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: Pn.role().n, what: T.t('nuty_z_petrucci') + work, diff: ed, obj: T.t('nuty') });
      T.toast(T.t('pobrano_z_imslp') + work + '.');
    },
    helpSel: (v) => { T.S.ui.helpSel = v; },
    helpReply: () => {
      const body = (T.S.ui.helpBody || '').trim();
      if (!body) { T.toast(T.t('wpisz_wiadomo')); return; }
      T.S.helpTickets = T.S.helpTickets || (D.HELP0 || []).map((t) => Object.assign({}, t, { messages: t.messages.slice() }));
      const t = T.S.helpTickets.find((x) => x.id === (T.S.ui.helpSel || (T.S.helpTickets[0] && T.S.helpTickets[0].id)));
      if (!t) return;
      t.messages.push({ who: 'organization', name: Pn.role().n, text: body, at: T.t('dzi_2') + D.NOW });
      t.status = 'IN_PROGRESS';
      T.S.ui.helpBody = '';
      T.toast(T.t('wiadomo_dodana_do_w_tku'));
    },
    helpSend: () => {
      const body = (T.S.ui.helpNew || '').trim();
      const subject = (T.S.ui.helpSubject || '').trim();
      if (!subject || !body) { T.toast('Podaj temat i opis.'); return; }
      T.S.helpTickets = T.S.helpTickets || (D.HELP0 || []).map((t) => Object.assign({}, t, { messages: t.messages.slice() }));
      const id = 't' + Date.now().toString(36);
      T.S.helpTickets.unshift({ id, subject, category: T.S.ui.helpTopic || 'Inne', status: 'OPEN', at: T.t('dzi_2') + D.NOW, messages: [{ who: 'organization', name: Pn.role().n, text: body, at: T.t('dzi_2') + D.NOW }] });
      T.S.ui.helpSel = id; T.S.ui.helpSubject = ''; T.S.ui.helpNew = '';
      T.toast(T.t('zg_oszenie_utworzone_odpowied_pojawi_si_w'));
    },
    zTabOnly: (v) => { T.S.p.z.tab = v; },
    nutyPath: (v) => { T.S.p.z.nutyPath = v; },
    nutyUpload: () => {
      const path = T.S.p.z.nutyPath || '';
      T.S.filesAdded = T.S.filesAdded || [];
      T.S.filesAdded.push({ work: 'Nuty_' + Date.now().toString(36) + '.pdf', ed: T.t('wgrany_dzi'), path: path });
      T.S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: Pn.role().n, what: T.t('wgrano_plik_nut'), diff: path || T.t('biblioteka'), obj: T.t('nuty') });
      T.toast(T.t('plik_wgrany'));
    },
    costsOk: () => {
      if (T.S.role !== 'dyrekcja' || T.S.p.costsOk) { T.toast(T.t('koszty_akceptuje')); return; }
      T.S.p.costsOk = true; T.S.p.costsBack = null;
      T.closeTasks((t) => String(t.key || '').indexOf('koszty-wro') === 0);
      const total = (T.S.p.costRows || []).reduce((a, r) => a + (+r[1] || 0), 0);
      T.S.costTotal = total;
      T.S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: Pn.role().n, what: T.t('zaakceptowa_a_koszty_wyjazdu_do_wroc_awia'), diff: T.zl(total || 9860), obj: T.t('diety_i_koszty') });
      T.toast(T.t('koszty_zaakceptowane_ksi_gowo_dosta_a_kosz'));
    },
    costsBack: () => {
      if (T.S.role !== 'dyrekcja' || T.S.p.costsOk) { T.toast(T.t('koszty_odsy_a_dyrekcja_przed_akceptacj')); return; }
      T.closeTasks((t) => String(t.key || '').indexOf('koszty-wro-review') === 0);
      T.S.p.costsBack = { at: T.t('dzi_2') + D.NOW, who: Pn.role().n };
      T.officeTask({ key: 'koszty-wro', roles: ['inspektor'], title: T.t('kosztorys_do_poprawy_wroc_aw'), s: T.t('dyrekcja_odes_a_a_kosztorys_wyjazdu'), act: 'zTab', v: 'diety', cta: T.t('koszty') });
      T.S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: Pn.role().n, what: T.t('odes_a_a_kosztorys_wyjazdu_do_wroc_awia'), diff: 'do poprawy', obj: T.t('diety_i_koszty') });
      T.toast('Kosztorys jest na pulpicie inspektora.');
    },
    costsResubmit: () => {
      if (T.S.role !== 'inspektor' || !T.S.p.costsBack) { T.toast(T.t('kosztorys_poprawia_inspektor_po_odes_aniu')); return; }
      T.S.p.costsBack = null; T.S.p.costsOk = false;
      T.closeTasks((t) => t.key === 'koszty-wro' || String(t.key || '').indexOf('koszty-wro-review') === 0);
      const total = (T.S.p.costRows || []).reduce((a, r) => a + (+r[1] || 0), 0);
      T.S.costTotal = total;
      T.officeTask({ key: 'koszty-wro-review-' + Date.now().toString(36), roles: ['dyrekcja'], title: T.t('kosztorys_po_poprawkach_wroc_aw'), s: T.t('inspektor_wys_a_now_wersj') + T.zl(total), act: 'zTab', v: 'diety', cta: T.t('sprawd_koszty') });
      T.S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: Pn.role().n, what: T.t('wys_a_poprawiony_kosztorys_wyjazdu_do_wroc'), diff: T.zl(total), obj: T.t('diety_i_koszty') });
      T.toast(T.t('poprawiony_kosztorys_wys_any_do_dyrekcji'));
    }
  });

  /* ---------- Administracja ---------- */
  Pn.screens.administracja = function () {
    const S = T.S, a = S.p.a;
    let h = Pn.head(T.t('administracja'), T.t('kartoteka_pracownik_w_szablony_um_w_histor'));
    const adminTab = a.tab === 'role' || a.tab === 'apl' ? 'staff' : a.tab;
    h += tabs([['staff', 'Pracownicy'], ['tpl', T.t('szablony_um_w')], ['hist', 'Historia zmian'], ['help', T.t('pomoc')]], adminTab, 'aTabOnly');
    if (adminTab === 'staff') {
      h += '<p class="note">' + T.t('kartoteka_obejmuje_muzyk_w_biuro_i_zaplecz') + '</p>';
      h += '<div class="tw"><table class="tbl"><thead><tr><th>' + T.t('osoba') + '</th><th>' + T.t('stanowisko') + '</th><th>' + T.t('sekcja_dzia') + '</th><th>' + T.t('e_mail') + '</th><th>' + T.t('konto') + '</th></tr></thead><tbody>'
        + D.PEOPLE.filter((p) => p.etat).map((p) => '<tr><td><b>' + p.n + '</b></td><td>' + T.t('muzyk') + '</td><td>' + (p.sec ? D.sec(p.sec).name : '—') + '</td><td class="mut">' + p.mail + '</td><td>' + (NOACC.includes(p.id) ? '<span class="b wn">' + T.t('zaproszony') + '</span>' : '<span class="b ok">' + T.t('aktywne') + '</span>') + '</td></tr>').join('')
        + D.OFFICE.map((o) => '<tr><td><b>' + o.n + '</b></td><td>' + esc(o.type) + '</td><td>' + (o.cat === 'tech' ? T.t('zaplecze') : T.t('biuro')) + '</td><td class="mut">' + o.mail + '</td><td><span class="b ok">' + T.t('panel') + '</span></td></tr>').join('')
        + '</tbody></table></div>';
    } else if (adminTab === 'tpl') {
      const t = D.CONTRACTS.find((c) => c.id === a.tpl) || D.CONTRACTS[0];
      h += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:16px;align-items:start"><section class="box" style="padding:8px;gap:2px">' + D.CONTRACTS.map((c) => '<button type="button" class="li" style="padding:12px;border-radius:12px;' + (c.id === t.id ? 'background:#F5ECEF' : '') + '" data-a="aTpl" data-v="' + c.id + '"><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="t" style="font-size:15px">' + c.name + '</span><span class="s">' + T.t('u_yto') + ' ' + c.used + ' razy · zmiana ' + c.upd + '</span></span></button>').join('') + '</section>'
        + '<section class="box" style="grid-column:span 2"><div class="hd"><h2>' + t.name + '</h2><button type="button" class="btn l sm" data-a="tplEdit" data-v="' + t.id + '">' + ic('edit') + ' ' + T.t('edytuj') + '</button></div><div style="padding:18px;border-radius:12px;background:#FAF8F8;line-height:1.7;font-size:14px;white-space:pre-wrap">' + esc(tplText(t.id)) + '</div><p class="mut" style="margin:0;font-size:13px">' + T.t('pola_w_nawiasach_klamrowych_wype_niaj_si_z') + ' ' + ((S.tplBody || {})[t.id] ? ' Ostatni zapis jest w tym szablonie.' : T.t('tre_przyk_adowa_ostateczn_ustala_dzia_pra')) + '</p></section></div>';
    } else if (adminTab === 'hist') {
      const objs = ['all'].concat([...new Set(S.hist.map((x) => x.obj))]);
      const f = S.ui.hf || 'all';
      h += '<div style="display:flex;gap:6px;flex-wrap:wrap">' + objs.map((o) => '<button type="button" class="chip' + (f === o ? ' on' : '') + '" aria-pressed="' + (f === o) + '" data-a="hf" data-v="' + o + '">' + (o === 'all' ? 'Wszystko' : o) + '</button>').join('') + '</div><div class="tw"><table class="tbl"><thead><tr><th scope="col" style="width:14%">' + T.t('kiedy') + '</th><th scope="col" style="width:18%">' + T.t('kto') + '</th><th scope="col" style="width:30%">' + T.t('co') + '</th><th scope="col" style="width:26%">' + T.t('zmiana_2') + '</th><th scope="col">' + T.t('obszar') + '</th></tr></thead><tbody>' + S.hist.filter((x) => f === 'all' || x.obj === f).map((x) => '<tr><td class="mut tn">' + x.at + '</td><td><b>' + x.who + '</b></td><td>' + esc(x.what) + '</td><td class="tn">' + esc(x.diff) + '</td><td><span class="b">' + x.obj + '</span></td></tr>').join('') + '</tbody></table></div>';
    } else {
      const tickets = (S.helpTickets || D.HELP0 || []).slice();
      const sel = tickets.find((t) => t.id === S.ui.helpSel) || tickets[0];
      const stLab = { OPEN: T.t('nowe'), IN_PROGRESS: 'W toku', RESOLVED: T.t('rozwi_zane'), CLOSED: T.t('zamkni_te') };
      h += '<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr));align-items:start"><section class="box" style="padding:8px;gap:2px">'
        + tickets.map((t) => '<button type="button" class="li" style="padding:12px;border-radius:12px;flex-direction:column;align-items:stretch;gap:4px;' + (sel && sel.id === t.id ? 'background:#F5ECEF' : '') + '" data-a="helpSel" data-v="' + t.id + '"><b>' + esc(t.subject) + '</b><span class="mut" style="font-size:13px">' + esc(t.category) + ' · ' + (stLab[t.status] || t.status) + ' · ' + esc(t.at) + '</span></button>').join('')
        + '</section><section class="box">'
        + (sel ? '<div class="hd"><h2>' + esc(sel.subject) + '</h2><span class="b">' + (stLab[sel.status] || sel.status) + '</span></div>' + sel.messages.map((m) => '<div class="note' + (m.who === 'support' ? ' v' : '') + '"><b>' + esc(m.name) + '</b> · ' + esc(m.at) + '<br>' + esc(m.text) + '</div>').join('') + '<div class="fld"><label for="hpB">' + T.t('odpowied_w_w_tku') + '</label><textarea id="hpB" class="in" rows="3" data-m="ui.helpBody">' + esc(S.ui.helpBody || '') + '</textarea></div><button type="button" class="btn" data-a="helpReply">' + T.t('wy_lij_2') + '</button>' : '<p class="mut">' + T.t('brak_zg_osze') + '</p>')
        + '<hr style="border:0;border-top:1px solid #F0EAEC"><h3 style="margin:0;font-size:15px">' + T.t('nowe_zg_oszenie') + '</h3><div class="fld"><label for="hpT">' + T.t('temat') + '</label><input id="hpT" class="in" data-m="ui.helpSubject" value="' + esc(S.ui.helpSubject || '') + '"></div><div class="fld"><label for="hpC">' + T.t('kategoria') + '</label><select id="hpC" class="in" data-m="ui.helpTopic"><option>' + T.t('koncerty_i_obsada') + '</option><option>' + T.t('powiadomienia_i_e_maile') + '</option><option>' + T.t('aplikacja_mobilna_i_integracje') + '</option><option>' + T.t('inne') + '</option></select></div><div class="fld"><label for="hpN">' + T.t('opis') + '</label><textarea id="hpN" class="in" rows="3" data-m="ui.helpNew"></textarea></div><button type="button" class="btn" data-a="helpSend">' + T.t('utw_rz_zg_oszenie') + '</button></section></div>';
    }
    return h;
  };
  const TPL0 = T.t('umowa_nr_numer_zawarta_data_mi_dzy_filharm');
  const tplText = (id) => ((T.S.tplBody || {})[id]) || TPL0;
  Pn.modals.tpledit = function () {
    const id = T.S.ui.tplEdit, t = D.CONTRACTS.find((c) => c.id === id) || D.CONTRACTS[0];
    return '<h2 class="serif" style="font-size:28px">' + T.t('edytuj_szablon') + '</h2><p class="mut" style="margin:0">' + esc(t.name) + '. Zostaw pola {numer}, {data}, {imie_nazwisko}, {partia}, {lista_wydarzen}, {stawka}.</p><div class="fld"><label for="tplB">' + T.t('tre') + '</label><textarea id="tplB" class="in" rows="8" data-m="ui.tplDraft">' + esc(T.S.ui.tplDraft || '') + '</textarea></div><div class="acts"><button type="button" class="btn g" data-a="pnClose">' + T.t('anuluj') + '</button><button type="button" class="btn" data-a="tplSave">' + T.t('zapisz_szablon') + '</button></div>';
  };
  Pn.modals.ofinv = function () {
    const roles = D.PERM_COLS.map((c) => c[1]);
    const role = T.S.ui.ofRole || roles[1];
    return '<h2 class="serif" style="font-size:28px">' + T.t('zapro_do_panelu') + '</h2><p class="mut" style="margin:0">' + T.t('osoba_dostanie_mail_z_linkiem_do_czasu_akc') + '</p><div class="fld"><label for="ofN">' + T.t('imi_i_nazwisko') + '</label><input id="ofN" class="in" data-m="ui.ofName" data-live value="' + esc(T.S.ui.ofName || '') + '"></div><div class="fld"><label for="ofM">' + T.t('e_mail') + '</label><input id="ofM" class="in" data-m="ui.ofMail" data-live value="' + esc(T.S.ui.ofMail || '') + '"></div><div class="fld"><label for="ofR">' + T.t('rola') + '</label><select id="ofR" class="in" data-m="ui.ofRole">' + roles.map((r) => '<option' + (r === role ? ' selected' : '') + '>' + r + '</option>').join('') + '</select></div><div class="acts"><button type="button" class="btn g" data-a="pnClose">' + T.t('anuluj') + '</button><button type="button" class="btn" data-a="ofInvSave"' + ((T.S.ui.ofName || '').trim().split(/\s+/).length >= 2 && /@/.test(T.S.ui.ofMail || '') ? '' : ' disabled') + '>' + T.t('wy_lij_zaproszenie') + '</button></div>';
  };
  Object.assign(T.A, {
    aTabOnly: (v) => { T.S.p.a.tab = v; },
    aTpl: (v) => { T.S.p.a.tpl = v; },
    hf: (v) => { T.S.ui.hf = v; },
    tplEdit: (id) => { T.S.ui.tplEdit = id; T.S.ui.tplDraft = tplText(id); T.S.ui.modal = { kind: 'tpledit' }; },
    tplSave: () => {
      const id = T.S.ui.tplEdit, body = (T.S.ui.tplDraft || '').trim();
      if (!id || !body) { T.toast(T.t('wpisz_tre_szablonu')); return; }
      T.S.tplBody = T.S.tplBody || {};
      T.S.tplBody[id] = body;
      T.S.ui.modal = null;
      const t = D.CONTRACTS.find((c) => c.id === id);
      T.S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: Pn.role().n, what: 'Zmiana szablonu: ' + (t ? t.name : id), diff: T.t('zapisano_tre'), obj: 'Umowy' });
      T.toast(T.t('szablon_zapisany_nowe_umowy_bior_t_tre'));
    },
    ofInvOpen: () => { T.S.ui.ofName = ''; T.S.ui.ofMail = ''; T.S.ui.ofRole = T.t('inspektor'); T.S.ui.modal = { kind: 'ofinv' }; },
    ofInvSave: () => {
      const n = (T.S.ui.ofName || '').trim(), mail = (T.S.ui.ofMail || '').trim(), roleLabel = T.S.ui.ofRole || T.t('inspektor');
      if (n.split(/\s+/).length < 2 || !/@/.test(mail)) { T.toast(T.t('podaj_imi_nazwisko_i_e_mail')); return; }
      const roleMap = { Inspektor: 'inspektor', Kadry: 'kadry', 'Dyrekcja': 'dyrekcja', Biblioteka: 'biblioteka', Promocja: 'promocja', 'Zaplecze tech.': 'tech', 'Kierownik sekcji': 'kierownik' };
      const roleId = roleMap[roleLabel] || 'inspektor';
      const inviteId = 'oi' + Date.now().toString(36);
      (T.S.officeInvites = T.S.officeInvites || []).unshift({ id: inviteId, n, mail, role: roleLabel, roleId, status: 'pending', at: D.NOW });
      T.recordMail({ to: mail, greet: n.split(' ')[0], from: Pn.role().n, fromRole: 'biuro', fromMail: 'biuro@example.org', subject: T.t('zaproszenie_do_panelu_filharmonii'), place: roleLabel, placeNote: T.t('uprawnienia_zaczn_dzia_a_po_akceptacji'), lead: T.t('filharmonia_demo_zaprasza_ci_do_panelu_biu') + roleLabel + T.t('link_prowadzi_do_ustawienia_has_a'), noAccount: true, inviteKind: 'office', inviteId });
      T.S.ui.modal = null;
      T.S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: Pn.role().n, what: T.t('zaproszenie_do_panelu') + n, diff: roleLabel + ' · ' + mail, obj: T.t('administracja') });
      T.toast(T.t('zaproszenie_zapisane_colon') + n + '.');
    }
  });
})();
