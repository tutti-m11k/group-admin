/* Phone, part 3: inspector's office-in-the-phone, technical staff, job market, verification, concert norm. */
(function () {
  const T = window.T, D = T.D, esc = T.esc, ic = T.ic, Ph = T.Ph;
  const Pn = () => T.Pn;
  const short = (e) => esc(e.title.split(':')[0]);
  const card = (inner, extra) => '<div class="card" style="padding:14px;display:flex;flex-direction:column;gap:8px' + (extra || '') + '">' + inner + '</div>';
  const kpi = (n, l) => '<span><b class="serif tn" style="font-size:28px">' + n + '</b><br><span class="mut" style="font-size:12px">' + l + '</span></span>';
  const officeOnly = (k) => ({ html: Ph.bar('app/grafik', T.t('grafik'), '') + Ph.body('only-' + k, '<div class="note">' + T.t('ten_ekran_nale_y_do_panelu_biura_w_telefon') + '</div><button type="button" class="btn w" data-a="persona" data-v="inspektor">' + T.t('poka_jako_piotr_wrona') + '</button>'), tab: null });

  const inspNav = (on) => '<div class="seg" role="tablist" aria-label="' + T.t('praca_inspektora') + '">' + [['braki', T.t('sk_ady')], ['szukaj', T.t('szukaj')], ['propozycje', T.t('propozycje')]].map((x) => '<a href="#/app/' + x[0] + '"' + (on === x[0] ? ' class="on" aria-current="page"' : '') + ' style="flex:1;display:flex;align-items:center;justify-content:center;text-decoration:none">' + x[1] + '</a>').join('') + '</div>';

  /* ---------- Składy telefonu: kierownik i inspektor ---------- */
  const STLAB = { draft: T.t('w_przygotowaniu'), submitted: T.t('zg_oszony'), approved: T.t('zatwierdzony'), published: T.t('opublikowany') };
  const lineRow = (e, sec) => {
    if (Pn().ensureLineSeed) Pn().ensureLineSeed();
    T.S.p.line = T.S.p.line || { data: {} };
    T.S.p.line.data = T.S.p.line.data || {};
    const k = e.id + '|' + sec;
    if (!T.S.p.line.data[k]) T.S.p.line.data[k] = { ids: D.PEOPLE.filter((p) => p.sec === sec).map((p) => p.id), status: Pn().lineupStatus(e, sec) };
    return T.S.p.line.data[k];
  };
  const lineupItem = (e, sec) => {
    const row = lineRow(e, sec), need = D.sec(sec).target;
    const seated = row.ids.filter((id) => !T.absentOn(id, e.d)).length;
    return { e, sec, row, need, seated, missing: Math.max(0, need - seated), hasGap: seated < need, status: row.status };
  };
  const lineupSecs = (p) => (p.office ? D.SECTIONS.filter((s) => D.PEOPLE.some((x) => x.sec === s.id)) : D.SECTIONS.filter((s) => s.id === p.sec));
  const lineupItems = (p) => {
    const out = [];
    Pn().upcoming().filter(T.isTutti).forEach((e) => lineupSecs(p).forEach((s) => out.push(lineupItem(e, s.id))));
    return out;
  };
  const gapSwitch = (only) => '<div style="display:flex;gap:6px"><button type="button" class="chip' + (only ? ' on' : '') + '" data-a="gapsOnly" data-v="1">' + T.t('tylko_braki') + '</button><button type="button" class="chip' + (only ? '' : ' on') + '" data-a="gapsOnly" data-v="0">' + T.t('wszystkie_sk_ady') + '</button></div>';
  function lineupList(p, base, only, nav) {
    const items = lineupItems(p).filter((it) => !only || it.hasGap);
    let h = nav || '';
    h += gapSwitch(only);
    if (!items.length) h += '<div class="note ok">' + (only ? T.t('nikt_nie_brakuje_w_widocznych_sk_adach_wsz') : T.t('brak_sk_ad_w_do_zg_oszenia')) + '</div>';
    else if (only) {
      const by = {};
      items.forEach((it) => { (by[it.e.id] = by[it.e.id] || []).push(it); });
      h += Object.keys(by).map((id) => {
        const rows = by[id], e = rows[0].e, n = rows.reduce((a, x) => a + x.missing, 0);
        return '<a class="evt" href="#/app/' + base + '/' + e.id + '">' + Ph.dt(e.d) + '<span style="flex:1;display:flex;flex-direction:column;gap:4px;align-items:flex-start"><span class="t">' + esc(e.title) + '</span><span class="s">' + T.evTime(e) + '</span><span class="b wn">' + T.t('brakuje_spacja') + n + '</span></span>' + T.chev() + '</a>';
      }).join('');
    } else {
      const todo = items.filter((it) => it.status === 'draft'), rest = items.filter((it) => it.status !== 'draft');
      const card = (it) => '<a class="evt" href="#/app/' + base + '/' + it.e.id + '/' + it.sec + '">' + Ph.dt(it.e.d) + '<span style="flex:1;display:flex;flex-direction:column;gap:4px;align-items:flex-start"><span class="t">' + esc(it.e.title) + '</span><span class="s">' + T.evTime(it.e) + ' · ' + D.sec(it.sec).name + ' · ' + it.seated + ' z ' + it.need + '</span><span class="b">' + STLAB[it.status] + '</span>' + (it.missing ? '<span class="b wn">' + T.t('brakuje_lower') + it.missing + '</span>' : '') + '</span>' + T.chev() + '</a>';
      if (todo.length) h += '<h2 class="grp-h">' + T.t('do_zg_oszenia') + '</h2>' + todo.map(card).join('');
      if (rest.length) h += '<h2 class="grp-h">' + T.t('zg_oszone_i_opublikowane') + '</h2>' + rest.map(card).join('');
    }
    h += '<p class="mut" style="margin:0;font-size:13px">' + T.t('oczekuj_ce_zaproszenie_nie_zmniejsza_braku') + '</p>';
    return h;
  }
  function lineupGaps(e, p, base, nav) {
    const rows = lineupSecs(p).map((s) => lineupItem(e, s.id)).filter((it) => it.hasGap);
    let h = nav || '';
    h += '<div><span class="mut" style="font-size:13px">' + D.wd(e.d) + ', ' + D.day(e.d) + ' · ' + T.evTime(e) + '</span><h1 class="ph-big serif">' + esc(e.title) + '</h1></div>';
    h += rows.length ? rows.map((it) => '<a class="li" href="#/app/' + base + '/' + e.id + '/' + it.sec + '"><span style="flex:1"><span class="t">' + D.sec(it.sec).name + '</span><br><span class="s">' + T.t('brakuje_spacja') + it.missing + '</span></span>' + T.chev() + '</a>').join('') : '<div class="note ok">' + T.t('w_tym_koncercie_wszystkie_miejsca_s_obsadz') + '</div>';
    return h;
  }
  function lineupDetail(e, sec, p, base, nav) {
    const S = T.S, it = lineupItem(e, sec), row = it.row;
    const canEdit = (p.office || (p.lead && p.sec === sec)) && (row.status === 'draft' || row.status === 'approved' || row.status === 'published');
    const chosen = (S.ui.lineDraft && S.ui.lineDraft.k === e.id + '|' + sec) ? S.ui.lineDraft.ids : row.ids;
    const members = D.PEOPLE.filter((x) => x.sec === sec);
    const chosenPeople = chosen.map((id) => D.person(id)).filter(Boolean);
    const etatFree = members.filter((x) => chosen.indexOf(x.id) < 0 && !T.absentOn(x.id, e.d));
    const others = members.filter((x) => chosen.indexOf(x.id) < 0 && etatFree.indexOf(x) < 0);
    const seated = chosenPeople.filter((x) => !T.absentOn(x.id, e.d)).length;
    const missing = Math.max(0, it.need - seated);
    const dirty = !!(S.ui.lineDraft && S.ui.lineDraft.k === e.id + '|' + sec);
    let h = nav || '';
    h += '<div class="card" style="padding:14px;display:flex;flex-direction:column;gap:8px"><b>' + D.sec(sec).name + '</b><span class="mut" style="font-size:13px">' + D.wd(e.d) + ', ' + D.day(e.d) + ' · ' + T.evTime(e) + '</span><div style="display:flex;gap:6px;flex-wrap:wrap"><span class="b">' + STLAB[row.status] + '</span><span class="b">' + seated + ' z ' + it.need + '</span>' + (missing ? '<span class="b wn">' + T.t('brakuje_lower') + missing + '</span>' : '') + '</div>';
    if (row.note && row.status === 'draft') h += '<div class="note wn">Do poprawy: ' + esc(row.note) + '</div>';
    if (!canEdit) h += '<p class="mut" style="margin:0;font-size:13px">' + (row.status === 'submitted' || row.status === 'approved' ? T.t('sk_ad_czeka_na_decyzj_inspektora') : T.t('ten_sk_ad_mo_esz_tylko_przegl_da')) + '</p>';
    else if (row.status === 'published') h += '<p class="mut" style="margin:0;font-size:13px">' + T.t('zmiana_os_b_cofa_sk_ad_do_przygotowania_i') + '</p>';
    h += '</div>';
    h += '<h2 class="grp-h">' + T.t('w_sk_adzie') + '</h2>' + (chosenPeople.length ? chosenPeople.map((x) => '<button type="button" class="li" style="width:100%;text-align:left" data-a="lineToggle" data-v="' + e.id + '|' + sec + '|' + x.id + '"' + (canEdit ? '' : ' disabled') + '><span class="chk on">' + ic('check') + '</span><span style="flex:1">' + x.n + (T.absentOn(x.id, e.d) ? '<br><span class="b wn">' + T.t('nieobecno') + '</span>' : '') + '</span></button>').join('') : '<p class="note">' + T.t('zaznacz_osoby_z_listy_poni_ej') + '</p>');
    if (canEdit && etatFree.length) {
      h += '<h2 class="grp-h">' + T.t('wolny_etat_na_ca_y_blok') + '</h2><p class="mut" style="margin:0;font-size:13px">' + T.t('koncert_i_pr_by_dopisz_do_sk_adu_z_bazy_te') + '</p>';
      h += etatFree.map((x) => '<button type="button" class="li" style="width:100%;text-align:left" data-a="lineToggle" data-v="' + e.id + '|' + sec + '|' + x.id + '"><span class="chk"></span><span style="flex:1">' + x.n + '</span></button>').join('');
    }
    if (canEdit && others.length) {
      h += '<h2 class="grp-h">' + T.t('pozostali_w_sekcji') + '</h2>' + others.map((x) => '<button type="button" class="li" style="width:100%;text-align:left" data-a="lineToggle" data-v="' + e.id + '|' + sec + '|' + x.id + '"><span class="chk"></span><span style="flex:1">' + x.n + (T.absentOn(x.id, e.d) ? T.t('nieobecno_3') : '') + '</span></button>').join('');
    }
    if (p.office && missing > 0) h += coverBlock(e, sec, missing);
    let foot = '';
    if (canEdit) {
      foot = (dirty ? '<button type="button" class="btn l w" data-a="lineSave" data-v="' + e.id + '|' + sec + '">' + T.t('zapisz') + '</button>' : '')
        + ((row.status === 'draft' || (row.status === 'published' && dirty)) ? '<button type="button" class="btn w" data-a="lineSubmit" data-v="' + e.id + '|' + sec + '"' + (chosen.length ? '' : ' disabled') + '>' + T.t('zg_o_sk_ad') + '</button>' : '');
    }
    return { html: Ph.bar('app/' + base + (base === 'braki' && S.ui.gapsOnly !== false ? '/' + e.id : ''), T.t('sk_ady'), '') + Ph.body('lu-' + e.id + '-' + sec, h) + (foot ? '<div class="ph-foot">' + foot + '</div>' : ''), tab: p.office ? 'inspektor' : 'sklady' };
  }
  function coverBlock(e, sec, missing) {
    const S = T.S, picked = S.ui.coverIds || [];
    const instr = D.secInstr(sec);
    const people = Pn().freeAll().filter((f) => (f.instr || []).includes(instr) && !D.PEOPLE.some((p) => p.mail && f.mail && p.mail === f.mail));
    let h = '';
    if (!S.ui.coverStep) {
      h += '<h2 class="grp-h">' + T.t('kogo_zaprosi') + '</h2><p class="mut" style="margin:0;font-size:13px">' + T.t('szablon_i_wyb_r_mail_albo_sms_pojawi_si_po') + ' ' + missing + '.</p>';
      h += people.length ? people.map((f) => {
        const on = picked.includes(f.id);
        return '<button type="button" class="opt" style="text-align:left;width:100%" data-a="coverPick" data-v="' + f.id + '|' + missing + '"><span class="chk' + (on ? ' on' : '') + '">' + (on ? ic('check') : '') + '</span><span style="flex:1">' + f.n + '<br><span class="mut" style="font-size:12px">' + (f.mail ? f.mail : 'Brak maila') + '</span></span></button>';
      }).join('') : '<p class="note">' + T.t('nikt_z_tym_instrumentem_nie_jest_w_bazie') + '</p>';
      h += '<button type="button" class="btn w" data-a="coverNext"' + (picked.length ? '' : ' disabled') + '>' + T.t('dalej') + '</button>';
    } else {
      const chosen = people.filter((f) => picked.includes(f.id));
      h += '<h2 class="grp-h">' + T.t('szablon') + '</h2><div class="note">Filharmonia Demo zaprasza na ' + esc(e.title) + '. ' + T.t('konto_zak_adasz_w_tutti') + '</div>';
      h += chosen.map((f) => '<div class="li"><span style="flex:1"><b>' + f.n + '</b><br><span class="mut" style="font-size:12px">' + (f.mail ? T.t('mail_albo_sms_osoba_z_kontem_dostaje_te_za') : T.t('brak_maila_sms_numer_mo_na_dopisa')) + '</span></span></div>').join('');
      h += '<p class="mut" style="margin:0;font-size:13px">' + T.t('sms_otwiera_wiadomo_ci_z_numerem_i_tekstem') + '</p>';
      h += '<button type="button" class="btn w" data-a="coverSms">' + T.t('otw_rz_sms') + '</button>';
      h += '<button type="button" class="btn l w" data-a="coverReply" data-v="acc|' + e.id + '|' + sec + '">' + T.t('symuluj_przyj_cie_w_aplikacji') + '</button>';
      h += '<button type="button" class="btn g w" data-a="coverReply" data-v="dec|' + e.id + '|' + sec + '">' + T.t('symuluj_odmow') + '</button>';
    }
    return h;
  }
  Ph.screens.braki = function (r) {
    const p = T.me(), only = T.S.ui.gapsOnly !== false, nav = inspNav('braki');
    if (r.arg && r.arg2 && T.ev(r.arg)) return lineupDetail(T.ev(r.arg), r.arg2, p, 'braki', nav);
    if (r.arg && T.ev(r.arg)) return { html: Ph.bar('app/braki', T.t('sk_ady'), '') + Ph.body('braki-' + r.arg, lineupGaps(T.ev(r.arg), p, 'braki', nav)), tab: 'inspektor' };
    return { html: Ph.head(T.t('sk_ady'), p.n + T.t('inspektor_dot'), Ph.bell()) + Ph.body('braki', lineupList(p, 'braki', only, nav)), tab: 'inspektor' };
  };
  Ph.screens.sklady = function (r) {
    const p = T.me();
    if (!p.lead) return { html: Ph.bar('app/grafik', T.t('grafik'), '') + Ph.body('skl-no', '<div class="note">' + T.t('ten_ekran_widzi_kierownik_sekcji') + '</div>'), tab: null };
    const only = T.S.ui.leadGaps === true;
    if (r.arg && T.ev(r.arg)) return lineupDetail(T.ev(r.arg), p.sec, p, 'sklady', '');
    return { html: Ph.head(T.t('sk_ady'), D.sec(p.sec).name, Ph.bell()) + Ph.body('sklady', lineupList(p, 'sklady', only)), tab: 'sklady' };
  };
  Ph.notes.braki = T.t('inspektor_otwiera_sk_ady_braki_to_filtr_li');
  Ph.notes.sklady = T.t('kierownik_sekcji_zg_asza_sk_ad_braki_to_fi');

  /* ---------- Inspektor: Szukaj = Zaproś do bazy ---------- */
  Ph.screens.szukaj = function () {
    const S = T.S, mail = S.ui.bazaMail || '', phone = S.ui.bazaPhone || '';
    const mailOk = /.+@.+\..+/.test(mail), phoneOk = phone.replace(/\D/g, '').length >= 9;
    let h = inspNav('szukaj');
    h += '<p class="mut" style="margin:0">' + T.t('dopisujesz_osob_spoza_orkiestry_e_mail_i_n') + '</p>';
    if (!S.ui.zapros) h += '<button type="button" class="btn w" data-a="set" data-v="ui.zapros|1">' + T.t('zapro') + '</button>';
    else {
      h += '<h2 class="grp-h">' + T.t('szablon_wiadomo_ci') + '</h2><div class="note">' + T.t('filharmonia_demo_zaprasza_ci_do_bazy_wykon_3') + '</div>';
      h += '<div class="fld"><label for="bM">' + T.t('e_mail') + '</label><input id="bM" class="in" type="email" data-m="ui.bazaMail" data-live value="' + esc(mail) + '"></div>';
      h += '<div class="fld"><label for="bP">' + T.t('numer_telefonu') + '</label><input id="bP" class="in" inputmode="tel" data-m="ui.bazaPhone" data-live value="' + esc(phone) + '"></div>';
      h += '<button type="button" class="btn w" data-a="bazaAdd"' + (mailOk && phoneOk ? '' : ' disabled') + '>' + T.t('dodaj_do_bazy') + '</button>';
      h += '<button type="button" class="btn l w" data-a="bazaSms"' + (phoneOk ? '' : ' disabled') + '>' + T.t('wy_lij_sms') + '</button>';
      h += '<p class="mut" style="margin:0;font-size:13px">' + T.t('sms_otwiera_wiadomo_ci_z_numerem_i_tekstem_2') + '</p>';
    }
    return { html: Ph.head(T.t('szukaj'), T.t('zapro_do_bazy'), Ph.bell()) + Ph.body('szukaj', h), tab: 'inspektor' };
  };
  Ph.notes.szukaj = T.t('szukaj_nie_pokazuje_listy_pracownik_w_inst');

  /* ---------- Inspektor: nowa propozycja ---------- */
  Ph.screens['propozycja-nowa'] = function () {
    const S = T.S, m = S.mo;
    if (!m) return { html: Ph.bar('app/szukaj', T.t('szukaj'), '') + Ph.body('mo-none', '<p class="note">' + T.t('wybierz_osob_w_wyszukiwarce') + '</p>'), tab: 'szukaj' };
    const p = D.person(m.who), e = T.ev(m.ev), last = T.lastRate(m.who);
    const same = T.engagementEvents(e);
    let h = '<div><span class="mut" style="font-size:13px">' + T.t('propozycja_anga_u') + '</span><h1 class="ph-big serif">' + p.n + '</h1><span class="mut">' + D.sec(m.sec).name + ' · ' + T.verBadge(m.who) + '</span></div>';
    h += '<div class="fld"><span class="lbl">' + T.t('wydarzenia') + '</span>' + same.map((x) => { const on = m.evs.includes(x.id); return '<button type="button" class="opt" style="text-align:left;width:100%" role="checkbox" aria-checked="' + on + '" data-a="moEv" data-v="' + x.id + '"><span class="chk' + (on ? ' on' : '') + '">' + (on ? ic('check') : '') + '</span><span style="flex:1;font-size:14px">' + esc(x.title) + ', ' + D.day(x.d) + '<br><span class="mut" style="font-size:12px">' + T.evTime(x) + '</span></span></button>'; }).join('') + '</div>';
    h += '<div class="fld"><label for="moR">' + T.t('stawka_brutto_za_ca_o_z') + '</label><input id="moR" class="in tn" inputmode="numeric" placeholder="' + T.t('wpisz_kwot_data_m') + '" data-m="mo.rate" data-live value="' + esc(m.rate) + '">' + (last ? '<button type="button" class="btn g sm" style="align-self:flex-start" data-a="moLast">' + T.t('jak_ostatnio') + T.zl(last) + '</button>' : '') + '</div>';
    h += '<div class="fld"><span class="lbl">' + T.t('odpowied_do_2') + '</span><div class="seg">' + ['11 gru', '12 gru', '14 gru'].map((d) => '<button type="button" class="' + (m.due === d ? 'on' : '') + '" style="flex:1" data-a="set" data-v="mo.due|' + d + '">' + D.fmtDue(d) + '</button>').join('') + '</div></div>';
    h += '<div class="note' + (p.acc === false ? ' v' : '') + '" style="display:flex;gap:8px">' + ic(p.acc === false ? 'mail' : 'bell') + '<span>' + (p.acc === false ? p.n + T.t('nie_ma_konta_w_tutti_dostanie_mail_z_prop') : p.n + ' dostanie push i odpowie w aplikacji.') + '</span></div>';
    const ok = m.evs.length && /\d/.test(m.rate);
    return { html: Ph.bar('app/szukaj/' + m.ev + '/' + m.sec, T.t('szukaj'), '') + Ph.body('mo-' + m.who, h) + '<div class="ph-foot"><button type="button" class="btn w" data-a="moSend"' + (ok ? '' : ' disabled') + '>' + ic('send') + (ok ? T.t('wy_lij_propozycj') : T.t('wpisz_stawk')) + '</button></div>', tab: null };
  };
  Ph.notes['propozycja-nowa'] = T.t('propozycja_z_telefonu_ma_te_same_pola_co_w');

  /* ---------- Inspektor: wysłane propozycje ---------- */
  Ph.screens.propozycje = function () {
    const list = T.S.offers.filter((o) => o.st === 'acc' || o.st === 'dec').slice().reverse();
    let h = inspNav('propozycje');
    h += '<p class="mut" style="margin:0">' + T.t('wida_tylko_przyj_cie_albo_odmow_w_aplikacj') + '</p>';
    h += list.length ? list.map((o) => {
      const p = D.person(o.who);
      return '<div class="li"><span class="av r">' + D.ini(p.n) + '</span><span style="flex:1"><span class="t">' + p.n + '</span><br><span class="s">' + esc(T.offerTitle(o)) + '</span><br><span>' + (o.st === 'acc' ? T.t('przyj_te_w_aplikacji') : 'Odrzucone w aplikacji') + '</span></span></div>';
    }).join('') : '<p class="note">' + T.t('nikt_jeszcze_nie_przyj_ani_nie_odrzuci_zap') + '</p>';
    return { html: Ph.head(T.t('propozycje'), T.t('odpowied_w_tutti'), Ph.bell()) + Ph.body('mprop', h), tab: 'inspektor' };
  };
  Ph.notes.propozycje = T.t('lista_pokazuje_wy_cznie_przyj_cie_albo_odm');

  /* ---------- Inspektor: zatrudnij ---------- */
  Ph.screens.zatrudnij = function () {
    const h = '<h1 class="ph-big serif">' + T.t('zapro_do_bazy') + '</h1><p class="mut" style="margin:-4px 0 0">' + T.t('etat_nie_powstaje_z_telefonu_nowa_osoba_id') + '</p><a class="btn w" href="#/app/szukaj">' + T.t('otworz_szukaj') + '</a>';
    return { html: Ph.bar('app/wiecej', T.t('wi_cej'), '') + Ph.body('hire', h), tab: 'wiecej' };
  };
  Ph.notes.zatrudnij = T.t('telefon_nie_tworzy_etatu_zaproszenie_osoby');

  Ph.screens['insp-wiecej'] = function () {
    const p = T.me();
    const row = (href, icon, t, s) => '<a class="li" href="' + href + '"><span class="av">' + ic(icon) + '</span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="t">' + t + '</span><span class="s">' + s + '</span></span>' + T.etap(T.stageOf(href)) + T.chev() + '</a>';
    const plays = T.playsAsMusician(p);
    let h = '<div class="card" style="display:flex;gap:14px;align-items:center;padding:16px"><span class="av" style="width:56px;height:56px;border-radius:999px;font-size:18px">' + D.ini(p.n) + '</span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><b style="font-size:18px">' + p.n + '</b><span class="mut" style="font-size:14px">' + (plays ? T.t('inspektor_orkiestry_gra_w_alt_wkach') : 'Inspektor orkiestry') + '</span></span></div>';
    if (plays) h += '<h2 class="grp-h">' + T.t('jako_muzyk') + '</h2><div>' + row('#/app/trasa', 'bus', T.tour().name, T.t('plan_dnia_z_grafiku_hotel_i_przerwa_jako_p')) + row('#/app/norma', 'cal', 'Norma koncertowa', T.t('koncerty_z_grafiku_w_kt_rych_grasz')) + '</div>';
    h += '<h2 class="grp-h">' + T.t('jako_inspektor') + '</h2><div>' + row('#/app/braki', 'alert', T.t('sk_ady'), T.t('filtr_brak_w_zaproszenie_mailem_albo_sms_e')) + row('#/app/szukaj', 'search', T.t('szukaj'), T.t('zapro_do_bazy_e_mail_i_telefon')) + row('#/app/propozycje', 'briefcase', T.t('propozycje'), T.t('tylko_przyj_cie_albo_odmowa_w_aplikacji')) + row('#/app/angaze', 'briefcase', T.t('anga_e'), T.t('propozycje_i_umowy_od_innych_zespo_w')) + row('#/app/dostepnosc', 'cal', T.t('dost_pno'), T.t('terminy_w_kt_re_mo_esz_gra_go_cinnie')) + row('#/app/kontakty', 'phone', T.t('kontakty'), T.t('biuro_kierownicy_sekcji')) + row('#/app/ustawienia', 'gear', T.t('ustawienia'), T.t('powiadomienia_konto')) + '</div>';
    h += '<p class="note">' + T.t('praca_biura_jest_w_jednej_zak_adce_sk_ady') + '</p>';
    return { html: Ph.bar('app/grafik', T.t('grafik'), '') + Ph.head(T.t('wi_cej'), '', Ph.bell()) + Ph.body('imore', h), tab: 'wiecej' };
  };
  Ph.notes['insp-wiecej'] = T.t('inspektor_ma_w_telefonie_pomniejszony_pane');
  Ph.notes['insp-grafik'] = T.t('inspektor_jest_te_muzykiem_gra_w_alt_wkach');

  Object.assign(T.A, {
    moNew: (v) => {
      const [who, ev, sec] = v.split('|'), e = T.ev(ev);
      const evs = T.engagementEvents(e, true, sec).map((x) => x.id);
      T.S.mo = { who, ev, sec, evs: evs.length ? evs : [ev], rate: '', due: '12 gru', tpl: 'u1' };
    },
    moEv: (v) => {
      const m = T.S.mo, anchor = T.ev(m.ev) || T.ev((m.evs || [])[0]);
      if (!anchor || !T.engagementEvents(anchor).some((x) => x.id === v)) return;
      m.evs = m.evs.includes(v) ? m.evs.filter((x) => x !== v) : m.evs.concat([v]);
    },
    moLast: () => { T.S.mo.rate = String(T.lastRate(T.S.mo.who)); },
    gapsOnly: (v) => { T.S.ui.gapsOnly = v !== '0'; T.S.ui.leadGaps = v !== '0'; T.S.ui.coverStep = false; T.S.ui.coverIds = []; },
    coverPick: (v) => {
      const [id, lim] = String(v).split('|'), ids = T.S.ui.coverIds || (T.S.ui.coverIds = []), i = ids.indexOf(id), limit = +lim || 1;
      if (i >= 0) ids.splice(i, 1);
      else if (ids.length >= limit) T.toast(T.t('mo_na_zaprosi_najwy_ej') + limit + '.', 'ph');
      else ids.push(id);
    },
    lineToggle: (v) => {
      const [ev, sec, id] = String(v).split('|'), e = T.ev(ev); if (!e) return;
      const row = (T.S.p.line && T.S.p.line.data && T.S.p.line.data[ev + '|' + sec]) || { ids: [] };
      const cur = (T.S.ui.lineDraft && T.S.ui.lineDraft.k === ev + '|' + sec) ? T.S.ui.lineDraft.ids.slice() : row.ids.slice();
      const i = cur.indexOf(id); if (i >= 0) cur.splice(i, 1); else cur.push(id);
      T.S.ui.lineDraft = { k: ev + '|' + sec, ids: cur };
    },
    lineSave: (v) => {
      const [ev, sec] = String(v).split('|'), e = T.ev(ev); if (!e || !T.S.ui.lineDraft) return;
      const row = T.S.p.line.data[ev + '|' + sec];
      row.ids = T.S.ui.lineDraft.ids.slice();
      if (row.status === 'approved' || row.status === 'published') row.status = 'draft';
      T.S.ui.lineDraft = null; T.toast(T.t('sk_ad_zapisany'), 'ph');
    },
    lineSubmit: (v) => {
      const [ev, sec] = String(v).split('|');
      if (T.S.ui.lineDraft && T.S.ui.lineDraft.k === ev + '|' + sec) T.S.p.line.data[ev + '|' + sec].ids = T.S.ui.lineDraft.ids.slice();
      T.S.p.line.data[ev + '|' + sec].status = 'submitted';
      T.S.ui.lineDraft = null; T.toast(T.t('sk_ad_zg_oszony_do_inspektora'), 'ph');
    },
    coverNext: () => { if ((T.S.ui.coverIds || []).length) T.S.ui.coverStep = true; },
    coverSms: () => { T.S.ui.smsOpened = true; T.toast(T.t('wiadomo_ci_otwarte_z_numerem_i_tekstem_pot'), 'ph'); },
    coverReply: (v, el) => {
      const [st, ev, sec] = v.split('|'), id = (T.S.ui.coverIds || [])[0], person = D.person(id);
      if (!person) return;
      T.sendOffer({ who: id, ev, sec, evs: [ev], rate: '0', due: 'przed koncertem' }, T.t('piotr_wrona_telefon'));
      const off = T.S.offers.find((o) => o.who === id && o.evs.includes(ev));
      if (off) off.st = st === 'dec' ? 'dec' : 'acc';
      T.S.ui.coverStep = false; T.S.ui.coverIds = [];
      T.toast(st === 'dec' ? 'Odrzucone w aplikacji.' : T.t('przyj_te_w_aplikacji_2'), 'ph');
      T.go('app/propozycje', el);
    },
    bazaAdd: () => {
      const mail = T.S.ui.bazaMail || '', phone = T.S.ui.bazaPhone || '';
      const name = mail.split('@')[0].split(/[._-]/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
      (T.S.freeAdded = T.S.freeAdded || []).push({ id: 'f' + Date.now().toString(36), n: name, type: 'Muzyk orkiestrowy', instr: ['Skrzypce'], secs: [], city: T.t('do_uzupe_nienia'), range: 0, last: 'brak', status: 'Zaproszony do bazy', acc: false, ver: 'none', mail, phone, bio: T.t('zaproszenie_do_bazy_bez_anga_u'), free: true });
      T.toast(T.t('dodano_do_bazy_to_zaproszenie_nie_anga_i_n'), 'ph');
    },
    bazaSms: () => { T.toast(T.t('wiadomo_ci_otwarte_z_numerem_i_tekstem_pot'), 'ph'); },
    moSend: (v, el) => {
      const off = T.sendOffer(T.S.mo, T.t('piotr_wrona_telefon'));
      if (!off) { T.toast(T.t('wybierz_wydarzenia_z_tego_samego_anga_u'), 'ph'); return; }
      T.S.mo = null;
      T.toast(T.t('osoba_z_kontem_dostaje_zaproszenie_w_tutti'), 'ph');
      T.go('app/braki', el);
      if (T.scenHook) T.scenHook('oSend', off);
    },
    moRemind: (v) => { const o = T.S.offers.find((x) => x.id === v); if (!o || o.st !== 'sent') return; T.S.remind[v] = true; T.toast(T.t('przypomnienie_wys_ane') + (o.mail ? 'mailem.' : 'pushem.'), 'ph'); },
    hireSend: () => {
      const S = T.S, f = S.hireForm, route = T.inviteRoute(f.mail), kind = f.kind || 'baza';
      const name = f.mail.split('@')[0].split(/[._-]/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
      if (kind === 'baza') (S.freeAdded = S.freeAdded || []).push({ id: 'f' + Date.now().toString(36), n: name, type: 'Muzyk orkiestrowy', instr: [f.instr], secs: [], city: T.t('do_uzupe_nienia'), range: 0, last: 'brak', status: route === 'push' ? 'Czeka na potwierdzenie' : 'Zaproszony mailem', acc: route === 'push', ver: 'none', mail: f.mail, bio: 'Zaproszenie z telefonu inspektora.', free: true });
      if (route === 'mail') T.recordMail({ to: f.mail, greet: name.split(' ')[0], from: 'Piotr Wrona', fromRole: 'inspektor', fromMail: 'p.wrona@example.org', subject: T.t('filharmonia_demo_zaprasza_ci_do_tutti'), place: f.instr, placeNote: T.t('profil_uzupe_nisz_po_rejestracji'), lead: T.t('filharmonia_demo_zaprasza_ci_do_bazy_wykon_2') });
      else S.notif.push({ id: 'n-h' + Date.now().toString(36), to: 'joanna.lis', ic: 'briefcase', title: T.t('nowe_zatrudnienie'), text: name + ', ' + f.instr + T.t('przygotuj_umow_etatow'), time: T.t('teraz'), href: 'panel/obsada' });
      T.officeTask({ roles: kind === 'etat' ? ['kadry'] : ['inspektor'], title: (kind === 'etat' ? T.t('umowa_etatowa') : T.t('nowa_osoba_w_bazie')) + name, s: f.instr + ' · ' + (route === 'push' ? T.t('ma_konto_w_tutti') : T.t('zaproszenie_mailem')), act: kind === 'etat' ? 'goPanel' : 'b2Go', v: kind === 'etat' ? 'obsada' : 'baza', cta: kind === 'etat' ? T.t('obsada') : T.t('baza') });
      S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: T.t('piotr_wrona_telefon'), what: (kind === 'etat' ? T.t('zatrudnienie_colon') : T.t('zaproszenie_do_bazy')) + f.mail, diff: route === 'push' ? T.t('konto_istnieje_push') : T.t('brak_konta_mail'), obj: kind === 'etat' ? T.t('sk_ady') : T.t('baza_wykonawc_w') });
      S.hireForm = { mail: '', instr: 'Skrzypce', kind };
      T.toast((route === 'push' ? T.t('push_wys_any') : T.t('mail_wys_any_jest_w_zak_adce_przyk_adowy_m')) + (kind === 'etat' ? T.t('kadry_dosta_y_zadanie_przygotowania_umowy') : T.t('osoba_pojawi_si_w_bazie_po_potwierdzeniu')), 'ph');
    }
  });

  /* ---------- Obsługa techniczna ---------- */
  const minus = (t, h) => { const [a, b] = t.split(':').map(Number), m = a * 60 + b - h * 60; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const plus = (t, h) => minus(t, -h);
  const setupH = (e) => (e.kind === 'koncert' || e.kind === 'wyjazd' || e.kind === 'edukacja' ? 2 : 1);
  const riderSuggest = function (e) {
    const tot = T.castTotal(e), need = tot.need || 4, hall = D.HALLS[e.hall];
    const host = e.kind === 'koncert' || e.kind === 'edukacja';
    return {
      chairs: need + (T.isTutti(e) ? ' i podest dyrygenta' : '') + ', obsada ' + tot.have + '/' + need,
      stands: Math.ceil(need * 0.6) + T.t('smyczki_po_dwie'),
      gear: e.prog === 'sw' || e.prog === 'ny' ? 'Celesta i dzwony rurowe, transport z magazynu' : e.kind === 'kameralny' ? 'Fortepian nastrojony na 17:00' : T.t('kot_y_i_perkusja_z_magazynu'),
      mic: host ? T.t('mikrofon_bezprzewodowy_dla_konferansjera_w') : T.t('bez_nag_o_nienia_mowy'),
      sound: hall && hall.tech ? hall.tech.sound + T.t('wiat_o') + hall.tech.light : T.t('nag_o_nienie_gospodarza_sali')
    };
  };
  const riderOf = (id) => { const r = (T.S.riders || {})[id]; return r && r.by ? r : null; };
  Ph.screens['tech-grafik'] = function () {
    const S = T.S, p = T.me();
    const evs = S.ev.filter((e) => e.d >= D.TODAY && T.plays(p, e)).sort((a, b) => a.d - b.d || a.start.localeCompare(b.start));
    let h = '<p class="mut" style="margin:0;font-size:13px">' + T.t('monta_zaczyna_si_2_h_przed_koncertem_i_1_h') + '</p>' + (T.onTour(p) ? '<a class="evt" href="#/app/trasa"><span class="av">' + ic('bus') + '</span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="t">' + esc(T.tour().name) + '</span><span class="s">' + D.range(T.tour().from, T.tour().to) + ' · ' + T.t('pr_by_na_miejscu_5_koncert_w_hotele') + '</span></span>' + T.chev() + '</a>' : '');
    let last = 0;
    evs.forEach((e) => {
      if (e.d !== last) { h += '<h2 class="grp-h">' + D.wd(e.d) + ', ' + D.day(e.d) + '</h2>'; last = e.d; }
      const ready = !!T.stageReadyOf(e.id);
      const rid = riderOf(e.id);
      h += '<a class="evt" href="#/app/wydarzenie/' + e.id + '"><span class="dt" style="width:58px"><b style="font-size:15px">' + minus(e.start, setupH(e)) + '</b><small>' + T.t('monta') + '</small></span><span style="flex:1;display:flex;flex-direction:column;gap:3px;align-items:flex-start"><span class="t">' + esc(e.title) + '</span><span class="s">' + D.HALLS[e.hall].name + ' · ' + T.evTime(e) + '</span>' + (ready ? '<span class="b ok">' + ic('check') + ' scena gotowa</span>' : '') + (rid ? '<span class="b ok">' + T.t('rider_zapisany') + '</span>' : '<span class="b wn">' + T.t('brak_ridera') + '</span>') + '</span>' + T.chev() + '</a>';
    });
    return { html: Ph.head(T.t('monta_e'), p.n + ' · ' + p.type, Ph.bell()) + Ph.body('tgraf', h), tab: 'grafik' };
  };
  Ph.notes['tech-grafik'] = T.t('brygada_ma_ten_sam_grafik_z_godzin_monta_u');
  Ph.screens['tech-ev'] = function (r) {
    const S = T.S, p = T.me(), e = T.ev(r.arg);
    if (p.cat !== 'tech' || !Ph.canEvent(e, p)) return { html: Ph.bar('app/grafik', T.t('monta_e'), '') + Ph.body('no-tev', '<p class="note">' + T.t('nie_ma_takiego_wydarzenia_w_twoim_grafiku') + '</p>'), tab: null };
    const hall = D.HALLS[e.hall], ready = !!T.stageReadyOf(e.id);
    let h = '<div style="display:flex;gap:8px;flex-wrap:wrap"><span class="b v">' + ({ koncert: 'Koncert', proba: T.t('pr_ba'), gen: T.t('pr_ba_generalna'), wyjazd: T.t('wyjazd'), sekcyjna: T.t('pr_ba_sekcyjna'), kameralny: T.t('koncert_kameralny'), edukacja: 'Koncert edukacyjny' }[e.kind] || T.t('wydarzenie')) + '</span>' + (ready ? '<span class="b ok">' + T.t('scena_gotowa_2') + '</span>' : '') + '</div><h1 class="ph-big serif">' + esc(e.title) + '</h1>';
    h += '<div>' + Ph.row('clock', T.t('monta_od') + minus(e.start, setupH(e)), 'wydarzenie ' + T.evTime(e) + T.t('demonta_do') + plus(e.end || e.start, 1)) + Ph.row('pin', hall.name, hall.addr) + (e.tour ? '<a class="evt" href="#/app/trasa"><span class="av">' + ic('bus') + '</span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="t">' + T.t('plan_trasy') + '</span><span class="s">' + T.t('przejazdy_i_hotel') + '</span></span>' + T.chev() + '</a>' : '') + '</div>';
    const saved = riderOf(e.id), chief = !!p.lead;
    h += '<h2 style="margin:6px 0 0;font-size:16px">' + T.t('rider_techniczny') + '</h2>';
    if (chief) {
      T.S.riders = T.S.riders || {};
      const cur = T.S.riders[e.id] || {};
      const sug = riderSuggest(e);
      const fld = (k, label) => '<div class="fld"><label for="rd-' + k + '">' + label + '</label><input id="rd-' + k + '" class="in" data-m="riders.' + e.id + '.' + k + '" data-live value="' + esc(cur[k] || '') + '" placeholder="' + esc(sug[k]) + '"></div>';
      h += '<p class="mut" style="margin:0;font-size:13px">' + T.t('wype_nia_kierownik_brygady_propozycja_w_po') + '</p>'
        + fld('chairs', T.t('krzes_a')) + fld('stands', 'Pulpity') + fld('gear', 'Instrumenty') + fld('mic', T.t('nag_o_nienie_mowy')) + fld('sound', T.t('d_wi_k_i_wiat_o'))
        + '<button type="button" class="btn l w" data-a="riderSuggest" data-v="' + e.id + '">' + T.t('wstaw_propozycj_z_obsady') + '</button>'
        + (saved ? '<p class="mut" style="margin:0;font-size:13px">Ostatni zapis: ' + esc(saved.at) + '.</p>' : '');
    } else if (saved) {
      h += '<div>' + [['users', T.t('krzes_a'), saved.chairs], ['file', 'Pulpity', saved.stands], ['music', 'Instrumenty', saved.gear], ['megaphone', T.t('nag_o_nienie_mowy'), saved.mic], ['pulse', T.t('d_wi_k_i_wiat_o'), saved.sound]].map((x) => Ph.row(x[0], x[1], x[2])).join('') + '</div>';
      h += '<p class="mut" style="margin:0;font-size:13px">' + T.t('wype_ni') + ' ' + esc(saved.by) + ', ' + esc(saved.at) + '.</p>';
    } else {
      h += '<div class="note wn">' + T.t('kierownik_brygady_jeszcze_nie_wype_ni_ride') + '</div>';
    }
    if (hall.tech) h += card('<b>' + T.t('sala_dane_techniczne') + '</b><span style="font-size:13px;line-height:1.6;color:#4A3D42">' + T.t('scena_colon') + hall.tech.stage + '<br>' + T.t('akustyka_colon') + hall.tech.acoustic + '<br>' + T.t('zaplecze_colon') + hall.tech.back + '</span>');
    h += '<div>' + Ph.row('phone', 'Inspicjentka: Irena Kot', '+48 600 900 122') + Ph.row('user', T.t('inspektor_piotr_wrona'), T.t('zmiany_obsady_i_godzin')) + '</div>';
    const foot = (chief ? '<button type="button" class="btn w" data-a="riderSave" data-v="' + e.id + '">' + ic('check') + ' ' + T.t('zapisz_rider') + '</button>' : '') + (ready ? '<button type="button" class="btn g w" style="margin-top:6px" data-a="techReady" data-v="' + e.id + '">' + T.t('cofnij_gotowo') + '</button>' : '<button type="button" class="btn l w" style="margin-top:6px" data-a="techReady" data-v="' + e.id + '">' + ic('check') + ' ' + T.t('scena_gotowa') + '</button>') + '<button type="button" class="btn l w" style="margin-top:6px" data-a="phSheet" data-v="techrep">' + T.t('zg_o_problem') + '</button>';
    return { html: Ph.bar('app/grafik', T.t('monta_e'), '') + Ph.body('tev-' + e.id, h) + '<div class="ph-foot">' + foot + '</div>', tab: null };
  };
  Ph.sheets.techrep = function () {
    const e = T.ev(T.here().arg);
    if (T.me().cat !== 'tech' || !Ph.canEvent(e)) return '<p class="note">' + T.t('to_wydarzenie_nie_jest_dost_pne_na_tym_kon') + '</p>';
    const cat = T.S.ui.techCat || T.t('d_wi_k');
    return '<h2 style="margin:0;font-size:19px">' + T.t('zg_o_problem') + '</h2><p class="mut" style="margin:0;font-size:14px">' + esc(e.title) + ', ' + D.day(e.d) + '. ' + T.t('zg_oszenie_trafi_do_inspektora') + '</p><div class="fld"><span class="lbl">' + T.t('czego_dotyczy') + '</span><div style="display:flex;gap:6px;flex-wrap:wrap">' + [T.t('d_wi_k'), T.t('wiat_o_2'), 'Scena', T.t('instrument')].map((x) => '<button type="button" class="chip' + (cat === x ? ' on' : '') + '" data-a="set" data-v="ui.techCat|' + x + '">' + x + '</button>').join('') + '</div></div><div class="fld"><label for="trB">' + T.t('opis') + '</label><textarea id="trB" class="in" rows="3" data-m="ui.techTxt" placeholder="' + T.t('co_nie_dzia_a_i_gdzie_na_scenie') + '">' + esc(T.S.ui.techTxt || '') + '</textarea></div><button type="button" class="btn w" data-a="techSend" data-v="' + e.id + '">' + ic('send') + ' ' + T.t('wy_lij_do_inspektora') + '</button>';
  };
  Ph.notes['tech-wydarzenie'] = T.t('rider_wype_nia_kierownik_brygady_i_zapisuj');
  T.A.riderSuggest = (id) => {
    const e = T.ev(id); if (!e) return;
    if (T.me().cat !== 'tech' || !T.me().lead || !Ph.canEvent(e)) return;
    T.S.riders = T.S.riders || {};
    const prev = T.S.riders[id] || {};
    T.S.riders[id] = Object.assign({}, prev, riderSuggest(e));
    T.toast(T.t('wstawiono_propozycj_z_obsady_zapisz_rider'), 'ph');
  };
  T.A.riderSave = (id) => {
    const e = T.ev(id);
    if (T.me().cat !== 'tech' || !T.me().lead || !Ph.canEvent(e)) { T.toast(T.t('rider_zapisuje'), 'ph'); return; }
    const r = (T.S.riders || {})[id] || {};
    if (!e || !String(r.chairs || '').trim() || !String(r.stands || '').trim() || !String(r.gear || '').trim()) { T.toast(T.t('uzupe_nij_krzes_a_pulpity_i_instrumenty'), 'ph'); return; }
    r.by = T.me().n; r.at = T.t('dzi_4') + D.NOW;
    T.S.riders[id] = r;
    T.S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: T.me().n, what: T.t('rider_techniczny_colon') + e.title, diff: D.day(e.d), obj: T.t('zaplecze_techniczne') });
    T.toast(T.t('rider_zapisany_cz_onkowie_brygady_widz_go'), 'ph');
  };
  T.A.techSend = (v) => {
    const e = T.ev(v), text = (T.S.ui.techTxt || '').trim(), cat = T.S.ui.techCat || T.t('d_wi_k');
    if (T.me().cat !== 'tech' || !Ph.canEvent(e)) { T.toast(T.t('to_wydarzenie_nie_jest_dost_pne_na_tym_kon'), 'ph'); return; }
    if (!text) { T.toast('Opisz problem.', 'ph'); return; }
    const issue = { id: 'ti' + Date.now().toString(36), ev: e.id, cat, text, who: T.me().n, at: 'teraz', status: 'open' };
    (T.S.techIssues = T.S.techIssues || []).unshift(issue);
    T.officeTask({ key: 'tech-' + issue.id, roles: ['inspektor'], title: 'Problem techniczny: ' + cat, s: e.title + ' · ' + text.slice(0, 90), act: 'drawer', v: 'tech|' + issue.id, cta: T.t('zg_oszenia') });
    T.S.ui.ps = null; T.S.ui.techTxt = '';
    T.toast(T.t('zg_oszenie_jest_na_pulpicie_inspektora'), 'ph');
  };
  T.A.techReady = (v) => {
    const e = T.ev(v);
    if (T.me().cat !== 'tech' || !Ph.canEvent(e)) { T.toast(T.t('to_wydarzenie_nie_jest_dost_pne_na_tym_kon'), 'ph'); return; }
    const cur = T.stageReadyOf(v);
    const next = T.setStageReady(v, !cur, T.me().n);
    if (next) T.S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: T.me().n, what: 'Scena gotowa: ' + e.title, diff: D.day(e.d), obj: T.t('zaplecze_techniczne') });
    T.toast(next ? T.t('inspektor_i_inspicjentka_wiedz_e_scena_jes') : T.t('cofni_to'), 'ph');
  };
  T.A.techResolve = (id) => {
    if (!(T.S.role === 'inspektor' || (T.me() && T.me().office))) { T.toast(T.t('zg_oszenie_zamyka_inspektor')); return; }
    const issue = (T.S.techIssues || []).find((x) => x.id === id);
    if (!issue || issue.status === 'resolved') return;
    issue.status = 'resolved';
    issue.resolvedAt = T.t('dzi_2') + D.NOW;
    issue.resolvedBy = (T.Pn && T.Pn.role && T.Pn.role().n) || T.me().n;
    T.closeTasks('tech-' + id);
    T.toast(T.t('zg_oszenie_techniczne_zamkni_te'));
  };

  /* ---------- Rynek pracy ---------- */
  Ph.screens['rynek-pracy'] = function () {
    const S = T.S, p = T.me(), mine = Ph.jobsFor().map((j) => j.id);
    const list = S.jobs.filter((j) => S.jobF === 'all' || (S.jobF === 'dla' ? mine.includes(j.id) : j.apps.includes(p.id)));
    let h = '<div style="display:flex;gap:6px">' + [['all', 'Wszystkie'], ['dla', 'Dla mnie'], ['moje', T.t('moje_zg_oszenia')]].map((x) => '<button type="button" class="chip' + (S.jobF === x[0] ? ' on' : '') + '" data-a="set" data-v="jobF|' + x[0] + '">' + x[1] + '</button>').join('') + '</div>';
    h += list.length ? list.map((j) => {
      const applied = j.apps.includes(p.id), fresh = !applied && !S.ui['jseen' + j.id] && mine.includes(j.id);
      return '<a class="card" href="#/app/ogloszenie/' + j.id + '" style="padding:14px;display:flex;flex-direction:column;gap:6px;text-decoration:none;color:#1E1519"><span style="display:flex;justify-content:space-between;gap:8px"><span class="mut" style="font-size:12px">' + esc(j.inst) + ' · ' + j.city + '</span>' + (applied ? '<span class="b ok">' + T.t('zg_oszono') + '</span>' : fresh ? '<span class="b vv">' + T.t('nowe') + '</span>' : '') + '</span><b style="font-size:16px;line-height:1.3">' + esc(j.title) + '</b><span style="display:flex;gap:6px;flex-wrap:wrap"><span class="b">' + j.kind + '</span><span class="b">' + j.instr + '</span><span class="b">' + j.when + '</span></span></a>';
    }).join('') : '<p class="note">' + T.t('brak_og_osze_w_tym_filtrze') + '</p>';
    h += '<p class="mut" style="margin:0;font-size:13px">' + T.t('og_oszenia_publikuj_instytucje_z_panelu_bi') + '</p>';
    return { html: Ph.bar('app/wiecej', T.t('wi_cej'), 'Rynek pracy') + Ph.body('jobs', h), tab: 'wiecej' };
  };
  Ph.notes['rynek-pracy'] = T.t('rynek_pracy_dla_wykonawc_w_zast_pstwa_prze');
  Ph.screens.ogloszenie = function (r) {
    const S = T.S, p = T.me(), j = S.jobs.find((x) => x.id === r.arg) || S.jobs[0], pr = T.prof(p.id);
    S.ui['jseen' + j.id] = true;
    const applied = j.apps.includes(p.id);
    let h = '<div style="display:flex;gap:6px;flex-wrap:wrap"><span class="b v">' + j.kind + '</span><span class="b">' + j.instr + '</span></div><h1 class="ph-big serif">' + esc(j.title) + '</h1>';
    h += '<div>' + Ph.row('home', j.inst, j.city) + Ph.row('cal', j.when, '') + '</div><p style="margin:0;line-height:1.55;color:#4A3D42">' + esc(j.body) + '</p>';
    h += card('<b>' + T.t('instytucja_zobaczy') + '</b><span style="font-size:13px;color:#4A3D42;line-height:1.5">' + pr.photos + T.t('zdj') + pr.yt.length + T.t('nagra_youtube') + (pr.ver === 'ok' ? 'profil zweryfikowany' : 'profil niezweryfikowany') + '</span>' + (pr.ver !== 'ok' ? '<a class="btn g sm" style="align-self:flex-start" href="#/app/weryfikacja">' + ic('shield') + ' Zweryfikuj profil</a>' : ''));
    const foot = applied ? '<div class="note ok" style="margin:0">' + ic('check') + ' ' + T.t('zg_oszenie_wys_ane_odpowied_przyjdzie_w_po') + '</div>' : '<button type="button" class="btn w" data-a="jobApply" data-v="' + j.id + '">' + ic('send') + ' ' + T.t('zg_aszam_si') + '</button>';
    return { html: Ph.bar('app/rynek-pracy', 'Rynek pracy', '') + Ph.body('job-' + j.id, h) + '<div class="ph-foot">' + foot + '</div>', tab: null };
  };
  Ph.notes.ogloszenie = T.t('zg_oszenie_jednym_stukni_ciem_bo_profil_ju');
  T.A.jobApply = (v) => {
    const j = T.S.jobs.find((x) => x.id === v), p = T.me();
    if (!j.apps.includes(p.id)) j.apps.push(p.id);
    T.toast(T.t('zg_oszenie_wys_ane_do') + j.inst + '.', 'ph');
  };

  /* ---------- Weryfikacja ---------- */
  Ph.screens.weryfikacja = function () {
    let h = '<h1 class="ph-big serif">' + T.t('weryfikacja_profilu') + '</h1>';
    h += '<p class="mut" style="margin:-4px 0 0">' + T.t('dokument_w_to_samo_ci_i_dyplomu_api_nie_pr') + '</p>';
    h += '<div class="note">' + T.t('etat_w_instytucji_jest_potwierdzeniem_wsp') + '</div>';
    h += '<div class="li"><span style="flex:1"><span class="t">' + T.t('dokument_to_samo_ci') + '</span><br><span class="s">' + T.t('api_nie_przyjmuje_zdj_cia_dowodu') + '</span></span></div>';
    h += '<div class="li"><span style="flex:1"><span class="t">' + T.t('dyplom_lub_za_wiadczenie') + '</span><br><span class="s">' + T.t('api_nie_przyjmuje_skanu_dyplomu') + '</span></span></div>';
    h += '<div class="li"><span style="flex:1"><span class="t">' + T.t('rekomendacja_instytucji') + '</span><br><span class="s">' + T.t('opcjonalnie_te_bez_endpointu') + '</span></span></div>';
    return { html: Ph.bar('app/profil', T.t('profil'), '') + Ph.body('ver', h), tab: null };
  };
  Ph.notes.weryfikacja = T.t('ekran_m_wi_wprost_e_api_nie_przyjmuje_doku');
  Object.assign(T.A, {
    verDoc: (v) => { const d = T.S.ui.verDocs = T.S.ui.verDocs || {}; d[v] = !d[v]; },
    verSend: () => { T.prof(T.me().id).ver = 'pending'; T.S.ui.verDocs = {}; T.officeTask({ key: 'wer-' + T.me().id, roles: ['kadry'], title: 'Weryfikacja profilu: ' + T.me().n, s: T.t('dokumenty_czekaj_w_bazie_wykonawc_w'), act: 'b2Go', v: 'baza', cta: T.t('baza') }); T.toast(T.t('dokumenty_wys_ane_do_kadr'), 'ph'); },
    verAsk: (v) => { T.officeTask({ key: 'wer-' + v, roles: ['kadry'], title: 'Weryfikacja profilu: ' + D.person(v).n, s: T.t('dokumenty_czekaj_w_bazie_wykonawc_w'), act: 'b2Go', v: 'baza', cta: T.t('baza') }); T.toast(T.t('pro_ba_jest_na_pulpicie_kadr_zatwierdz_pro'), 'ph'); }
  });

  /* ---------- Norma koncertowa ---------- */
  Ph.screens.norma = function () {
    const p = T.me();
    if (p.office && p.plays === false) return { html: Ph.bar('app/wiecej', T.t('wi_cej'), '') + Ph.body('norma-deny', '<p class="note">' + T.t('norma_koncertowa_jest_w_widoku_muzyka_inspektor_') + '</p>'), tab: null };
    const played = T.concertsFromSchedule(p);
    const plan = T.S.ev.filter((e) => e.d >= D.TODAY && T.plays(p, e) && T.concertKinds[e.kind]);
    let h = '<h1 class="ph-big serif">' + T.t('norma_koncertowa') + '</h1>';
    h += '<p class="mut" style="margin:0">' + T.t('liczba_to_koncerty_w_kt_rych_grasz_z_grafi') + '</p>';
    h += card('<b class="serif tn" style="font-size:28px">' + played + '</b><span class="mut" style="font-size:13px">' + T.t('koncert_w_w_grafiku') + '</span>');
    h += '<h2 class="grp-h">' + T.t('koncerty_w_grafiku') + '</h2>' + (plan.length ? plan.map(Ph.evCard).join('') : '<p class="note">' + T.t('brak_zaplanowanych_koncert_w') + '</p>');
    return { html: Ph.bar('app/wiecej', T.t('wi_cej'), '') + Ph.body('norma', h), tab: null };
  };
  Ph.notes.norma = 'Telefon liczy koncerty z grafiku. Rocznej normy API nie zwraca.';

  ['braki', 'szukaj', 'propozycja-nowa', 'propozycje', 'zatrudnij'].forEach((k) => {
    const f = Ph.screens[k];
    Ph.screens[k] = (r, ctx) => (T.me().office ? f(r, ctx) : officeOnly(k));
  });
})();
