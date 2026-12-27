/* Office web panel, part 3: annual leave (statistics, entry by HR) and season planning with lineup selection. */
(function () {
  const T = window.T, D = T.D, esc = T.esc, ic = T.ic, Pn = T.Pn;
  const tabs = (list, cur, act) => '<div class="tabs" role="tablist">' + list.map((t) => '<button type="button" role="tab" aria-selected="' + (t[0] === cur) + '" class="' + (t[0] === cur ? 'on' : '') + '" data-a="' + act + '" data-v="' + t[0] + '">' + t[1] + (t[2] ? ' <span class="b ' + (t[3] || '') + '">' + t[2] + '</span>' : '') + '</button>').join('') + '</div>';
  const SECS = ['sk1', 'sk2', 'alt', 'vc', 'kb', 'hr', 'fl', 'ob'];
  const secChips = (cur, act, all) => '<div style="display:flex;gap:6px;flex-wrap:wrap">' + (all ? [['all', T.t('wszystkie_sekcje')]] : []).concat(SECS.filter((s) => D.PEOPLE.some((p) => p.sec === s)).map((s) => [s, D.sec(s).name])).map((s) => '<button type="button" class="chip' + (cur === s[0] ? ' on' : '') + '" aria-pressed="' + (cur === s[0]) + '" data-a="' + act + '" data-v="' + s[0] + '">' + s[1] + '</button>').join('') + '</div>';

  /* ---------- Urlopy ---------- */
  Pn.nbTabs = () => tabs([['rej', T.t('rejestr_zg_osze'), T.S.abs.filter((a) => a.st === 'zgl').length || '', 'vv'], ['urlopy', 'Urlopy wypoczynkowe']], T.S.p.nb.tab, 'nbTab');
  Pn.leavePanel = function () {
    const S = T.S, f = S.p.nb, kad = Pn.isKadry(), dyr = S.role === 'dyrekcja';
    if (!kad && !dyr) return '<div class="note v" style="display:flex;gap:10px;align-items:center">' + ic('eyeoff') + '<span style="flex:1">' + T.t('statystyki_urlop_w_widz_kadry_i_dyrekcja_i') + '</span><button type="button" class="btn sm" data-a="role" data-v="kadry">' + T.t('poka_jako_kadry') + '</button></div>';
    const leaveRows = S.abs.filter((a) => /urlop/i.test(a.type) && a.st !== 'anul' && a.st !== 'odr');
    const accepted = leaveRows.filter((a) => a.st === 'ok').length;
    const peopleN = [...new Set(leaveRows.map((a) => a.who))].length;
    let h = '<div class="kpis">' + Pn.kpi(accepted, T.t('urlop_w_przyj_tych')) + Pn.kpi(peopleN, T.t('os_b_z_urlopem')) + '</div>';
    h += '<p class="mut" style="margin:0;font-size:13px">' + T.t('urlopy_przyj_te_i_oczekuj_ce_z_rejestru_na') + '</p>';
    h += '<div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;justify-content:space-between">' + secChips(f.lsec, 'nbLsec', true) + (kad ? '<button type="button" class="btn" data-a="leaveOpen">' + ic('plus') + ' ' + T.t('wpisz_urlop_wypoczynkowy') + '</button>' : '<span class="mut" style="font-size:13px">' + T.t('urlopy_wpisuj_kadry') + '</span>') + '</div>';
    h += '<div class="tw"><table class="tbl"><thead><tr><th scope="col" style="width:28%">' + T.t('osoba') + '</th><th scope="col" style="width:18%">' + T.t('sekcja_2') + '</th><th scope="col">' + T.t('termin') + '</th><th scope="col">' + T.t('status') + '</th></tr></thead><tbody>'
      + (leaveRows.filter((a) => f.lsec === 'all' || a.sec === f.lsec).length ? leaveRows.filter((a) => f.lsec === 'all' || a.sec === f.lsec).map((a) => '<tr><td><b>' + D.person(a.who).n + '</b>' + (a.byHr && a.isNewHr ? ' <span class="b ok">' + T.t('wpisano_dzi') + '</span>' : '') + '</td><td>' + D.sec(a.sec).name + '</td><td class="tn">' + D.range(a.f, a.t) + '</td><td>' + T.badgeFor(a.st) + '</td></tr>').join('') : '<tr><td colspan="4" class="mut">' + T.t('w_tym_filtrze_nie_ma_urlop_w') + '</td></tr>')
      + '</tbody></table></div>';
    h += '<p class="mut" style="margin:0;font-size:13px">' + T.t('wpisany_urlop_trafia_do_rejestru_jako_przy') + '</p>';
    return h;
  };
  Pn.modals.leaveadd = function () {
    const S = T.S, f = S.leaveForm, p = D.person(f.who);
    const from = +f.f, to = Math.max(+f.f, +f.t), days = to - from + 1;
    const aff = S.ev.filter((e) => e.d >= from && e.d <= to && T.plays(Object.assign({ etat: true }, p), e));
    const dayOpts = (sel) => Array.from({ length: 62 }, (_, i) => i + 1).filter((d) => d >= D.TODAY).map((d) => '<option value="' + d + '"' + (d === +sel ? ' selected' : '') + '>' + D.day(d) + ', ' + D.wds(d) + '</option>').join('');
    const people = D.PEOPLE.filter((x) => S.p.nb.lsec === 'all' || x.sec === S.p.nb.lsec);
    let h = '<h2 class="serif" style="font-size:28px">' + T.t('urlop_wypoczynkowy') + '</h2><div class="grid" style="grid-template-columns:1fr 1fr;gap:10px"><div class="fld" style="grid-column:1/-1"><label for="lvW">' + T.t('osoba') + '</label><select id="lvW" class="in" data-m="leaveForm.who">' + people.map((x) => '<option value="' + x.id + '"' + (x.id === f.who ? ' selected' : '') + '>' + x.n + ' · ' + D.sec(x.sec).name + '</option>').join('') + '</select></div><div class="fld"><label for="lvF">' + T.t('od') + '</label><select id="lvF" class="in" data-m="leaveForm.f">' + dayOpts(f.f) + '</select></div><div class="fld"><label for="lvT">' + T.t('do') + '</label><select id="lvT" class="in" data-m="leaveForm.t">' + dayOpts(f.t) + '</select></div></div>';
    h += '<div class="kpis">' + Pn.kpi(days, 'dni urlopu') + '</div>';
    h += aff.length ? '<div class="note wn"><b>W tym terminie ' + p.n.split(' ')[0] + ' gra:</b><br>' + aff.map((e) => esc(e.title) + ', ' + D.day(e.d)).join('<br>') + '<br><span style="font-size:13px">' + T.t('inspektor_zobaczy_brak_w_obsadzie_bez_rodz') + '</span></div>' : '<div class="note ok">' + ic('check') + T.t('brak_kolizji') + '</div>';
    h += '<div class="acts"><button type="button" class="btn g" data-a="pnClose">' + T.t('anuluj') + '</button><button type="button" class="btn" data-a="leaveSave">' + T.t('wpisz_urlop') + '</button></div>';
    return h;
  };
  Object.assign(T.A, {
    nbLsec: (v) => { T.S.p.nb.lsec = v; },
    leaveOpen: () => { if (!T.need('urlopy')) return; const S = T.S, sec = S.p.nb.lsec; const first = D.PEOPLE.find((p) => sec === 'all' || p.sec === sec); S.leaveForm = { who: first ? first.id : 'anna.nowak', f: 28, t: 30 }; S.ui.modal = { kind: 'leaveadd' }; },
    leaveSave: () => {
      if (!T.need('urlopy')) return;
      const S = T.S, f = S.leaveForm, p = D.person(f.who), from = +f.f, to = Math.max(+f.f, +f.t);
      const a = { id: 'l' + Date.now().toString(36), who: p.id, sec: p.sec, type: 'Urlop wypoczynkowy', f: from, t: to, com: T.t('wpisane_przez_kadry'), st: 'ok', at: T.t('dzi_4') + D.NOW, byHr: true, isNewHr: true };
      S.abs.push(a);
      S.notif.push({ id: 'n-' + a.id, to: p.id, ic: 'calx', title: T.t('urlop_wpisany'), text: T.t('kadry_wpisa_y_urlop_wypoczynkowy') + D.range(from, to) + '.', time: T.t('teraz'), href: 'app/nieobecnosc/' + a.id });
      S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: Pn.role().n, what: T.t('nieobecno_4') + p.n, diff: D.range(from, to) + ' · ' + (to - from + 1) + T.t('dni_spacja'), obj: T.t('urlopy') });
      S.ui.modal = null;
      T.toast(T.t('urlop_wpisany_dot') + p.n + T.t('dosta_powiadomienie_obsada_uwzgl_dnia_nie'));
      if (T.scenHook) T.scenHook('leaveSave', a);
    }
  });

  /* ---------- Planowanie sezonu ---------- */
  const draftIso = (item) => {
    if (!item) return '';
    if (item.iso) return item.iso;
    const raw = String(item.date || '');
    const m = raw.match(/(\d{1,2})\s*(gru|sty|lis|cze|paź|paz|mar|Dec|Jan|Nov|Jun|Oct|Mar)/i) || raw.match(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{1,2})/i);
    if (!m) return '';
    const months = { gru: 12, sty: 1, lis: 11, cze: 6, paz: 10, 'paź': 10, dec: 12, jan: 1, nov: 11, jun: 6, oct: 10, feb: 2, mar: 3, apr: 4, may: 5, jul: 7, aug: 8, sep: 9 };
    const mon = (m[2] && months[m[2].toLowerCase()] ? m[2] : m[1]).toLowerCase();
    const d = +(months[m[2] && months[m[2].toLowerCase()] ? m[1] : m[2]]);
    const month = months[mon];
    if (!month || !d) return '';
    const year = month === 1 ? 2028 : 2027;
    return year + '-' + String(month).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  };
  const avail = (id, ev) => {
    const item = draftAll().find((x) => x.id === ev);
    const iso = draftIso(item);
    if (!iso) return '';
    const a = T.S.abs.find((x) => {
      if (x.who !== id || x.st === 'anul' || x.st === 'odr') return false;
      const from = T.dayToIso(x.f), to = T.dayToIso(x.t);
      return from && to && iso >= from && iso <= to;
    });
    if (a) return /urlop/i.test(a.type) ? 'urlop' : T.t('nieobecno');
    const busy = T.personBusy(id, iso);
    return busy ? T.t('zaj_ty_2') : '';
  };
  const ratio = (id) => { const n = D.norm(id); return n.played / n.norm; };
  const pickKey = (ev, id) => ev + ':' + id;
  const draftAll = () => D.DRAFT.concat((T.S.p.pl && T.S.p.pl.added) || []);
  Pn.screens.planowanie = function () {
    return Pn.screens.sklad ? Pn.screens.sklad() : '';
  };
  Pn.screens.planowanieLegacy = function () {
    const S = T.S, pl = S.p.pl, list = draftAll(), ev = list.find((x) => x.id === pl.ev) || list[0], sec = D.sec(pl.sec);
    const mem = D.PEOPLE.filter((p) => p.sec === pl.sec);
    const picked = mem.filter((p) => pl.pick[pickKey(ev.id, p.id)]);
    const pub = !!pl.published;
    let h = Pn.head(T.t('planowanie_sezonu_2027_28'), pub ? T.t('sezon_opublikowany_wykonawcy_widz_koncerty') : T.t('wersja_robocza_widoczna_tylko_dla_biura_pr'), '<button type="button" class="btn l" data-a="plCycle">' + ic('plus') + ' ' + T.t('dodaj_cykl_z_szablonu') + '</button>' + (S.role === 'dyrekcja' ? '<button type="button" class="btn" data-a="plPublish"' + (pub ? ' disabled' : '') + '>' + (pub ? T.t('sezon_opublikowany') : T.t('opublikuj_sezon_2027_28')) + '</button>' : (pub ? '<span class="b ok">' + T.t('sezon_opublikowany') + '</span>' : '')));
    h += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:16px;align-items:start"><nav class="box" style="padding:8px;gap:2px" aria-label="' + T.t('koncerty_sezonu') + '">' + list.map((x) => '<button type="button" class="li" style="padding:12px;border-radius:12px;flex-direction:column;align-items:stretch;gap:3px;' + (x.id === ev.id ? 'background:#F5ECEF' : '') + '" data-a="plEv" data-v="' + x.id + '"><span style="display:flex;justify-content:space-between;gap:8px"><b style="font-size:15px">' + esc(x.title) + '</b>' + (pl.acc[x.id] ? '<span class="b ok">' + T.t('sk_ad_przyj_ty_2') + '</span>' : '') + '</span><span class="mut" style="font-size:13px">' + D.fmtDue(x.date) + ' · ' + esc(x.cond) + '</span></button>').join('') + '</nav>';
    h += '<section class="box" style="grid-column:span 2"><div class="hd"><div><h2 class="serif" style="font-size:26px">' + esc(ev.title) + '</h2><span class="mut" style="font-size:13px">' + D.fmtDue(ev.date) + ' · ' + esc(ev.prog) + ' · ' + T.t('dyryguje_lower') + esc(ev.cond) + ' · ' + T.t('cykl_koncert_5_pr_b') + '</span></div>' + (pl.acc[ev.id] ? '<span class="b ok">' + ic('check') + ' ' + T.t('sk_ad_przyj_ty_2') + '</span>' : '') + '</div>';
    const over = SECS.filter((s) => D.PEOPLE.some((p) => p.sec === s)).map((s) => { const m = D.PEOPLE.filter((p) => p.sec === s), un = m.filter((p) => avail(p.id, ev.id)).length, pk = m.filter((p) => pl.pick[pickKey(ev.id, p.id)]).length; return [s, D.sec(s).target, m.length, un, pk]; });
    h += '<div class="tw"><table class="tbl"><thead><tr><th scope="col" style="width:24%">' + T.t('sekcja_2') + '</th><th scope="col" class="r">' + T.t('potrzeba') + '</th><th scope="col" class="r">' + T.t('w_sk_adzie') + '</th><th scope="col" class="r">' + T.t('niedost_pni') + '</th><th scope="col" class="r">' + T.t('wybrani') + '</th><th scope="col">' + T.t('stan') + '</th></tr></thead><tbody>' + over.map((o) => '<tr class="click' + (o[0] === pl.sec ? ' sel' : '') + '" data-a="plSec" data-v="' + o[0] + '"><th scope="row" style="text-align:left;font-weight:600">' + D.sec(o[0]).name + '</th><td class="r tn">' + o[1] + '</td><td class="r tn">' + o[2] + '</td><td class="r tn">' + (o[3] ? '<b style="color:#8A3D08">' + o[3] + '</b>' : '0') + '</td><td class="r tn">' + o[4] + '</td><td>' + (o[4] >= o[1] ? '<span class="b ok">' + T.t('komplet') + '</span>' : o[2] - o[3] < o[1] ? '<span class="b wn">zabraknie ' + (o[1] - (o[2] - o[3])) + ', ' + T.t('potrzebne_anga_e') + '</span>' : '<span class="b">' + T.t('do_wyboru') + '</span>') + '</td></tr>').join('') + '</tbody></table></div>';
    h += '<div class="hd" style="margin-top:6px"><h3 style="margin:0;font-size:17px">' + sec.name + ': wybrano ' + picked.length + ' z ' + sec.target + '</h3><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn sm" data-a="plOpt">' + ic('sliders') + ' ' + T.t('dobierz_optymalny_sk_ad') + '</button><button type="button" class="btn g sm" data-a="plOptAll">' + T.t('wszystkie_sekcje') + '</button></div></div>';
    h += '<div class="tw"><table class="tbl"><thead><tr><th scope="col" style="width:6%"><span class="sr">' + T.t('wybierz') + '</span></th><th scope="col" style="width:26%">' + T.t('osoba') + '</th><th scope="col" style="width:18%">' + T.t('pozycja') + '</th><th scope="col" style="width:24%">' + T.t('norma_koncertowa') + '</th><th scope="col">' + T.t('dost_pno') + '</th></tr></thead><tbody>'
      + mem.slice().sort((a, b) => ratio(a.id) - ratio(b.id)).map((p) => { const k = pickKey(ev.id, p.id), on = !!pl.pick[k], un = avail(p.id, ev.id); return '<tr' + (on ? ' class="sel"' : '') + '><td><button type="button" class="chk' + (on ? ' on' : '') + '" role="checkbox" aria-checked="' + on + '" aria-label="Wybierz: ' + p.n + '" data-a="plPick" data-v="' + p.id + '"' + (un ? ' disabled style="opacity:.35"' : '') + '>' + (on ? ic('check') : '') + '</button></td><td><b>' + p.n + '</b></td><td>' + p.pos + '</td><td>' + T.normBar(p.id) + '</td><td>' + (un ? '<span class="b wn">' + un + '</span>' : '<span class="b ok">' + T.t('dost_pny') + '</span>') + '</td></tr>'; }).join('')
      + '</tbody></table></div>';
    h += '<p class="mut" style="margin:0;font-size:13px">„' + T.t('optymalny_sk_ad_wybiera_kierownika_sekcji') + '</p>';
    h += '<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn" data-a="plAccept"' + (pl.acc[ev.id] ? ' disabled' : '') + '>' + ic('check') + ' ' + T.t('przyjmij_sk_ad_na_koncert_i_5_pr_b') + '</button><a class="btn l" href="#/panel/obsada">' + T.t('braki_uzupe_nisz_w_obsadzie') + '</a></div></section></div>';
    return h;
  };
  Pn.notes.planowanie = T.t('planowanie_sezonu_czy_przegl_d_kadrowy_z_n');
  const optimal = (ev, s) => {
    const pl = T.S.p.pl, mem = D.PEOPLE.filter((p) => p.sec === s && !avail(p.id, ev));
    mem.forEach((p) => { delete pl.pick[pickKey(ev, p.id)]; });
    D.PEOPLE.filter((p) => p.sec === s).forEach((p) => { delete pl.pick[pickKey(ev, p.id)]; });
    const lead = mem.filter((p) => p.pos === 'Kierownik sekcji'), rest = mem.filter((p) => p.pos !== 'Kierownik sekcji').sort((a, b) => ratio(a.id) - ratio(b.id));
    lead.concat(rest).slice(0, D.sec(s).target).forEach((p) => { pl.pick[pickKey(ev, p.id)] = true; });
  };
  Object.assign(T.A, {
    plEv: (v) => { T.S.p.pl.ev = v; },
    plSec: (v) => { T.S.p.pl.sec = v; },
    plPick: (v) => { const pl = T.S.p.pl, k = pickKey(pl.ev, v); pl.pick[k] = !pl.pick[k]; },
    plOpt: () => { const pl = T.S.p.pl; optimal(pl.ev, pl.sec); T.toast(T.t('dobrano_sk_ad') + D.sec(pl.sec).name + T.t('najpierw_osoby_najdalej')); },
    plOptAll: () => { const pl = T.S.p.pl; SECS.forEach((s) => optimal(pl.ev, s)); T.toast(T.t('dobrano_sk_ady_wszystkich_sekcji')); },
    plCycle: () => {
      if (!T.need('sezon')) return;
      const id = 'px' + Date.now().toString(36);
      const tpl = (T.S.p.pl.templates || [])[0];
      const concertIso = '2027-12-12';
      const item = { id, date: '12 gru 2027', iso: concertIso, cycleId: 'c5', title: tpl ? tpl.title : T.t('koncert_z_szablonu'), prog: tpl && tpl.prog ? (D.PROG[tpl.prog] ? D.PROG[tpl.prog].name : tpl.prog) : T.t('cykl_koncert_i_5_pr_b'), cond: T.t('aleksander_wi_niowski'), occurrences: [-5, -4, -3, -2, -1, 0].map((off, i) => {
        const d = new Date(2027, 11, 12 + off);
        const iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
        return { id: id + '-o' + i, offset: off, iso, kind: off === 0 ? 'koncert' : 'proba', title: (off === 0 ? T.t('koncert_colon') : T.t('pr_ba_3') + (5 + off) + ': ') + (tpl ? tpl.title : T.t('koncert_z_szablonu')) };
      }) };
      T.S.p.pl.added = T.S.p.pl.added || [];
      T.S.p.pl.added.push(item);
      T.S.p.pl.ev = id;
      T.S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: Pn.role().n, what: 'Cykl w sezonie 2027/28: ' + item.title, diff: item.date + T.t('koncert_5_pr_b_2'), obj: T.t('planowanie_sezonu') });
      T.toast(T.t('dodano_cykl_do_sezonu_2027_28_5_pr_b_i_kon'));
    },
    plPublish: () => {
      if (!Pn.canPublishSeason()) { T.toast(T.t('brak_uprawnie_sezon_publikuje_inspektor_dy')); return; }
      if (T.S.p.pl.published) return;
      const list = draftAll();
      const missing = list.filter((ev) => !(T.S.p.pl.lineups && T.S.p.pl.lineups[ev.id] && T.S.p.pl.lineups[ev.id].personIds && T.S.p.pl.lineups[ev.id].personIds.length));
      if (missing.length) { T.toast(T.t('najpierw_przyjmij_niepusty_sk_ad_dla_ka_de') + missing.length + T.t('bez_sk_adu')); return; }
      const snap = list.map((ev) => {
        const lineup = T.S.p.pl.lineups[ev.id];
        const occ = (ev.occurrences && ev.occurrences.length) ? ev.occurrences : [{ id: ev.id, iso: draftIso(ev) || '2027-12-12', kind: 'koncert', title: ev.title }];
        return { id: ev.id, title: ev.title, date: ev.date, iso: draftIso(ev), personIds: lineup.personIds.slice(), occurrences: occ.map((o) => Object.assign({}, o, { personIds: lineup.personIds.slice() })) };
      });
      T.S.p.pl.published = true;
      T.S.p.pl.publishedAt = T.t('dzi_2') + D.NOW;
      T.S.p.pl.publishedSnap = snap;
      T.S.notif.push({ id: 'n-sezon-' + Date.now().toString(36), to: 'engaged', ic: 'megaphone', title: T.t('sezon_2027_28_opublikowany'), text: Pn.role().n + T.t('opublikowa_sezon_koncerty_s_w_grafiku_w_s'), time: T.t('teraz'), href: 'app/grafik' });
      T.S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: Pn.role().n, what: T.t('opublikowa_a_sezon_2027_28'), diff: snap.length + T.t('koncert_w_2') + snap.reduce((a, e) => a + (e.occurrences || []).length, 0) + T.t('wyst_pie'), obj: T.t('planowanie_sezonu') });
      T.toast(T.t('sezon_opublikowany_powiadomienie'));
    },
    plAccept: () => {
      if (!T.need('sezon')) return;
      const S = T.S, pl = S.p.pl, ev = draftAll().find((x) => x.id === pl.ev);
      if (!ev || pl.published) { T.toast(T.t('nie_mo_na_zmieni_sk_adu_po_publikacji')); return; }
      const personIds = Object.keys(pl.pick).filter((k) => k.startsWith(ev.id + ':') && pl.pick[k]).map((k) => k.slice(ev.id.length + 1));
      if (!personIds.length) { T.toast(T.t('przyj_cie_wymaga_co_najmniej_jednej_wybran')); return; }
      pl.acc[ev.id] = true;
      pl.lineups = pl.lineups || {};
      pl.lineups[ev.id] = { personIds, acceptedAt: T.t('dzi_2') + D.NOW, acceptedBy: Pn.role().n };
      S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: Pn.role().n, what: T.t('sk_ad_przyj_ty') + ev.title, diff: personIds.length + T.t('os_b_z_etatu') + ev.date, obj: T.t('planowanie_sezonu') });
      T.toast(T.t('sk_ad_przyj_ty') + personIds.length + T.t('os_b_po_publikacji_sezonu_dostan_wydarzen'));
    }
  });
})();
