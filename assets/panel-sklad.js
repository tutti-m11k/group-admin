/* Panel Skład: macierz sezonu, przydział miejsc, zapis cyklu. */
(function () {
  const T = window.T, D = T.D, esc = T.esc, ic = T.ic, Pn = T.Pn;
  const STATUS = { draft: T.t('przygotowanie'), submitted: T.t('zg_oszony_2'), approved: T.t('zatwierdzony'), published: T.t('opublikowany_2') };
  const TONE = { draft: '', submitted: 'v', approved: 'ok', published: 'ok' };
  const FIXED = { 'Kierownik sekcji': 1, 'Zastępca kierownika': 1, 'Solista grupy': 1 };

  const L = () => {
    if (Pn.ensureLineSeed) Pn.ensureLineSeed();
    T.S.p.line = T.S.p.line || { series: '', status: '', open: null, draft: null, assign: false, mode: 'random', seats: 'rotate', ask: null, data: {} };
    return T.S.p.line;
  };
  const key = (ev, sec) => ev + '|' + sec;
  const people = (sec) => D.PEOPLE.filter((p) => p.sec === sec);
  const isFixed = (p) => !!(p && FIXED[p.pos]);
  const absent = (pid, ev) => !!T.absentOn(pid, ev.d);
  const seasonEvents = () => T.S.ev.filter((e) => !e.outSeason && (e.kind === 'koncert' || e.kind === 'wyjazd' || e.kind === 'kameralny' || e.kind === 'edukacja' || e.kind === 'przesluchanie')).sort((a, b) => a.d - b.d || String(a.start).localeCompare(String(b.start)));
  const seriesOf = (e) => (e.series || '').trim();
  const cycleOf = (e) => {
    const name = seriesOf(e);
    if (!name) return [];
    return seasonEvents().filter((x) => seriesOf(x) === name);
  };
  const rec = (ev, sec) => {
    const st = L(), k = key(ev.id, sec);
    if (!st.data[k]) {
      const ids = people(sec).map((p) => p.id);
      st.data[k] = { ids: ids.slice(), status: ((ev.id === 'e3' || ev.id === 'e4' || ev.id === 'e9') || (ev.id === 'tc2' && sec === 'sk1')) ? 'submitted' : 'draft' };
    }
    return st.data[k];
  };
  const canEdit = (row) => row.status === 'draft' || row.status === 'approved' || row.status === 'published';
  const rotateIds = (ids, sec, steps) => {
    const by = {};
    people(sec).forEach((p) => { by[p.id] = p; });
    const tuttiIdx = [], tutti = [];
    ids.forEach((id, i) => { if (!isFixed(by[id])) { tuttiIdx.push(i); tutti.push(id); } });
    if (tutti.length < 2 || !steps) return ids.slice();
    const n = tutti.length, shift = ((steps % n) + n) % n;
    const rotated = shift ? tutti.slice(n - shift).concat(tutti.slice(0, n - shift)) : tutti;
    const next = ids.slice();
    tuttiIdx.forEach((i, p) => { next[i] = rotated[p]; });
    return next;
  };
  const assignIds = (sec, ev, mode, prev) => {
    const mem = people(sec).filter((p) => !absent(p.id, ev));
    const fixed = mem.filter(isFixed);
    let tutti = mem.filter((p) => !isFixed(p));
    if (mode === 'random') tutti = tutti.slice().sort(() => Math.random() - 0.5);
    else if (mode === 'fixed') tutti = tutti.slice().sort((a, b) => a.n.localeCompare(b.n, T.locale === 'en' ? 'en' : 'pl'));
    else {
      const known = (prev || []).filter((id) => tutti.some((p) => p.id === id));
      const fresh = tutti.filter((p) => known.indexOf(p.id) < 0).sort((a, b) => a.n.localeCompare(b.n, T.locale === 'en' ? 'en' : 'pl')).map((p) => p.id);
      tutti = (known.length ? rotateIds(known, sec, 1) : []).concat(fresh).map((id) => tutti.find((p) => p.id === id)).filter(Boolean);
    }
    return fixed.concat(tutti).slice(0, D.sec(sec).target).map((p) => p.id);
  };
  const required = (sec) => D.sec(sec).target;
  const emptySeats = (ids, sec) => Math.max(0, required(sec) - ids.length);

  Pn.screens.sklad = function () {
    const st = L(), sea = T.S.p.h.season || 'now';
    let h = Pn.head(T.t('sk_ad'), T.t('kto_z_etatu_gra_na_wydarzeniach_sezonu_zap'));
    h += '<div style="display:flex;gap:6px;flex-wrap:wrap">'
      + [['arch', '2025/2026 · ' + T.t('archiwum')], ['now', '2026/2027 · ' + T.t('opublikowany')], ['draft', '2027/2028 · ' + T.t('wersja_robocza')]].map((x) => '<button type="button" class="chip' + (sea === x[0] ? ' on' : '') + '" data-a="hSeason" data-v="' + x[0] + '">' + x[1] + '</button>').join('')
      + '</div>';
    if (sea !== 'now') return h + '<div class="note">' + T.t('sk_ady_wydarze_s_w_sezonie_2026_2027') + '</div>';
    const all = seasonEvents();
    const series = [];
    all.forEach((e) => { const n = seriesOf(e); if (n && series.indexOf(n) < 0) series.push(n); });
    series.sort((a, b) => a.localeCompare(b, T.locale === 'en' ? 'en' : 'pl'));
    h += '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><label class="mut" for="sklSeries">' + T.t('cykl') + '</label><select id="sklSeries" class="in" style="width:auto;min-height:40px" data-ac="sklSeries"><option value="">' + T.t('wszystkie_cykle') + '</option>'
      + series.map((n) => '<option value="' + esc(n) + '"' + (st.series === n ? ' selected' : '') + '>' + esc(n) + '</option>').join('')
      + '</select>'
      + '<button type="button" class="chip' + (!st.status ? ' on' : '') + '" data-a="sklStatus" data-v="">' + T.t('wszystkie') + '</button>'
      + Object.keys(STATUS).map((s) => '<button type="button" class="chip' + (st.status === s ? ' on' : '') + '" data-a="sklStatus" data-v="' + s + '">' + STATUS[s] + '</button>').join('')
      + '</div>';
    const rows = all.filter((e) => {
      if (st.series && seriesOf(e) !== st.series) return false;
      if (!st.status) return true;
      return D.SECTIONS.some((s) => rec(e, s.id).status === st.status);
    });
    const secs = D.SECTIONS.filter((s) => people(s.id).length);
    h += '<div class="tw"><table class="tbl"><thead><tr><th scope="col">' + T.t('wydarzenie') + '</th>' + secs.map((s) => '<th scope="col">' + esc(s.name) + '</th>').join('') + '</tr></thead><tbody>'
      + (rows.length ? rows.map((e) => '<tr><th scope="row" style="text-align:left"><button type="button" class="btn g sm" data-a="sklOpen" data-v="' + e.id + '|">' + esc(e.title) + '</button><br><span class="mut" style="font-size:12px">' + D.day(e.d) + (seriesOf(e) ? ' · ' + esc(seriesOf(e)) : '') + '</span></th>'
        + secs.map((s) => {
          const row = rec(e, s.id);
          return '<td><button type="button" class="b ' + (TONE[row.status] || '') + '" data-a="sklOpen" data-v="' + e.id + '|' + s.id + '" title="' + STATUS[row.status] + '">' + row.ids.length + '/' + required(s.id) + '</button></td>';
        }).join('') + '</tr>').join('') : '<tr><td colspan="' + (secs.length + 1) + '" class="mut">' + T.t('brak_wydarze_dla_tego_filtra') + '</td></tr>')
      + '</tbody></table></div>';
    h += '<p class="mut" style="margin:0;font-size:13px">' + T.t('liczby_osoby_w_sk_adzie_wymagane') + '</p>';
    return h;
  };

  Pn.drawers.lineup = function (id) {
    const [evId, secId] = String(id || '').split('|');
    const e = T.ev(evId); if (!e) return '';
    const st = L();
    const sec = secId || (D.SECTIONS.find((s) => people(s.id).length) || D.SECTIONS[0]).id;
    const row = rec(e, sec);
    const ids = st.draft || row.ids;
    const mem = people(sec);
    const by = {};
    mem.forEach((p) => { by[p.id] = p; });
    const chosen = ids.map((pid) => by[pid]).filter(Boolean);
    const free = mem.filter((p) => ids.indexOf(p.id) < 0);
    const holes = emptySeats(ids, sec);
    let b = '<div style="display:flex;gap:6px;flex-wrap:wrap">' + D.SECTIONS.filter((s) => people(s.id).length).map((s) => {
      const r = rec(e, s.id);
      return '<button type="button" class="chip' + (s.id === sec ? ' on' : '') + '" data-a="sklOpen" data-v="' + e.id + '|' + s.id + '">' + esc(s.name) + ' ' + r.ids.length + '/' + required(s.id) + '</button>';
    }).join('') + '</div>';
    b += '<p class="mut" style="margin:0;font-size:13px">' + D.wd(e.d) + ', ' + D.day(e.d) + (seriesOf(e) ? T.t('cykl_spacja') + esc(seriesOf(e)) : '') + ' · <span class="b ' + (TONE[row.status] || '') + '">' + STATUS[row.status] + '</span></p>';
    if (row.status === 'approved') b += '<div class="note">' + T.t('zapis_zdejmie_zatwierdzenie_i_wr_ci_sk_ad') + '</div>';
    if (row.status === 'submitted') b += '<div class="note wn">' + T.t('sk_ad_czeka_na_decyzj_inspektora') + '</div>';
    b += '<h3 style="margin:8px 0 0;font-size:15px">' + T.t('miejsca') + '</h3>';
    chosen.forEach((p, i) => {
      b += '<div class="li" style="min-height:44px"><span class="tn mut" style="width:22px">' + (i + 1) + '.</span><span style="flex:1"><b>' + esc(p.n) + '</b><br><span class="mut" style="font-size:12px">' + esc(p.pos) + '</span></span>'
        + (absent(p.id, e) ? '<span class="b wn">' + T.t('nieobecno') + '</span>' : '')
        + (canEdit(row) ? '<button type="button" class="btn g sm" data-a="sklMove" data-v="' + i + '|-1">↑</button><button type="button" class="btn g sm" data-a="sklMove" data-v="' + i + '|1">↓</button><button type="button" class="btn g sm" data-a="sklDrop" data-v="' + p.id + '">−</button>' : '')
        + '</div>';
    });
    for (let i = 0; i < holes; i++) b += '<div class="li" style="min-height:44px"><span class="tn mut" style="width:22px">' + (chosen.length + i + 1) + '.</span><span class="mut" style="flex:1">' + T.t('miejsce_na_doanga') + '</span></div>';
    if (holes && (row.status === 'submitted' || row.status === 'approved' || row.status === 'published')) b += '<a class="btn l" href="#/panel/obsada" data-a="sklHire" data-v="' + e.id + '|' + sec + '|' + holes + '">' + T.t('doanga_3') + ' ' + esc(D.sec(sec).name) + ', ' + holes + '</a>';
    else if (holes) b += '<p class="mut" style="margin:0;font-size:13px">' + T.t('braki_pojawi_si_w_doanga_u_po_zg_oszeniu_s') + '</p>';
    if (st.ret != null) {
      b += '<div class="box" style="padding:12px;gap:8px"><label for="sklRet">' + T.t('co_trzeba_poprawi') + '</label><textarea id="sklRet" class="in" rows="3" data-m="p.line.ret" data-live placeholder="' + T.t('np_zamie_drugi_pulpit') + '">' + esc(st.ret) + '</textarea><div class="acts"><button type="button" class="btn g" data-a="sklRetCancel">' + T.t('anuluj') + '</button><button type="button" class="btn" data-a="sklRetSave"' + (String(st.ret).trim() ? '' : ' disabled') + '>' + T.t('wy_lij_do_poprawy') + '</button></div></div>';
    }
    if (canEdit(row)) {
      b += '<h3 style="margin:8px 0 0;font-size:15px">' + T.t('dost_pni_w_sekcji') + '</h3>';
      b += free.length ? free.map((p) => '<div class="li" style="min-height:40px"><span style="flex:1">' + esc(p.n) + '</span><button type="button" class="btn g sm" data-a="sklAdd" data-v="' + p.id + '">+</button></div>').join('') : '<p class="mut">' + T.t('wszyscy_z_sekcji_s_w_sk_adzie') + '</p>';
    }
    if (st.assign && canEdit(row)) {
      b += '<div class="box" style="padding:12px;gap:8px"><b>' + T.t('przydziel_miejsca') + '</b><div class="seg">'
        + [['random', 'Losowo'], ['rotate', 'Rotacyjnie'], ['fixed', T.t('sta_e')]].map((m) => '<button type="button" class="' + (st.mode === m[0] ? 'on' : '') + '" data-a="sklMode" data-v="' + m[0] + '">' + m[1] + '</button>').join('')
        + '</div><p class="mut" style="margin:0;font-size:13px">' + (st.mode === 'fixed' ? T.t('miejsca_zostaj_takie_same_na_ca_ym_cyklu') : st.mode === 'rotate' ? T.t('koncertmistrz_zostaje_tutti_przesuwaj_si_o') : T.t('losowy_przydzia_z_zachowaniem_roli')) + '</p>'
        + '<button type="button" class="btn sm" data-a="sklApply">' + T.t('zastosuj') + '</button></div>';
    }
    if (st.ask) {
      const ask = st.ask, cycle = ask.concerts;
      b += '<div class="box" style="padding:12px;gap:8px;background:#FAF8F8" role="dialog" aria-labelledby="cycT"><b id="cycT">' + (ask.thenSubmit ? T.t('na_kt_re_koncerty_zg_osi_sk_ad') : T.t('na_kt_re_koncerty_zapisa_sk_ad')) + '</b>';
      b += '<p style="margin:0;font-size:14px;line-height:1.45">' + T.t('ten_koncert_nale_y_do_cyklu') + esc(ask.series) + '”. ' + (st.seats === 'fixed' ? T.t('miejsca_zostaj_takie_same_na_zaznaczonych') : T.t('tutti_przesuwaj_si_wed_ug_miejsca_koncertu')) + '</p>';
      b += '<button type="button" class="btn' + (ask.pick ? ' l' : '') + '" data-a="cycOnly">' + (ask.thenSubmit ? T.t('zg_o_tylko_na_ten_koncert') : T.t('zapisz_tylko_na_ten_koncert')) + '</button>';
      b += '<button type="button" class="btn' + (ask.pick ? '' : ' l') + '" data-a="cycPick">' + T.t('zaznacz_koncerty_z_cyklu') + '</button>';
      if (ask.pick) {
        b += cycle.map((c, i) => {
        const on = ask.selected.indexOf(c.id) >= 0;
        return '<button type="button" class="li" style="min-height:40px;width:100%;text-align:left" data-a="cycToggle" data-v="' + c.id + '"' + (c.editable ? '' : ' disabled') + '><span class="chk' + (on ? ' on' : '') + '">' + (on ? ic('check') : '') + '</span><span>' + (i + 1) + '. ' + D.day(c.d) + ' · ' + esc(c.title) + (c.id === e.id ? ' · ten koncert' : '') + (c.editable ? '' : T.t('czeka_na_decyzj')) + '</span></button>';
      }).join('');
      }
      b += '<div class="acts"><button type="button" class="btn g" data-a="cycCancel">' + T.t('anuluj') + '</button><button type="button" class="btn" data-a="cycSave"' + (ask.pick && !ask.selected.length ? ' disabled' : '') + '>' + (ask.thenSubmit ? T.t('zg_o_zaznaczone') : T.t('zapisz_zaznaczone')) + '</button></div></div>';
    }
    const foot = (canEdit(row) ? '<button type="button" class="btn l" data-a="sklAssign">' + T.t('przydziel_losowo') + '</button>' : '')
      + (canEdit(row) && st.draft ? '<button type="button" class="btn l" data-a="sklSave">' + T.t('zapisz_sk_ad') + '</button>' : '')
      + (row.status === 'draft' && ids.length ? '<button type="button" class="btn" data-a="sklSubmit">' + T.t('zg_o_sk_ad') + '</button>' : '')
      + ((row.status === 'submitted' || row.status === 'approved') && st.ret == null && D.can('skladReview') ? '<button type="button" class="btn l" data-a="sklRetOpen">' + T.t('zwr_do_poprawy') + '</button>' : '')
      + (row.status === 'submitted' && D.can('skladReview') ? '<button type="button" class="btn" data-a="sklApprove">' + T.t('zatwierd') + '</button>' : '')
      + (row.status === 'approved' && D.can('skladReview') ? '<button type="button" class="btn" data-a="sklPublish">' + T.t('opublikuj') + '</button>' : '');
    return Pn.drawer(esc(e.title), T.t('sk_ad_wydarzenia'), b, foot);
  };

  const openDraft = () => {
    const st = L(), open = st.open; if (!open) return null;
    const e = T.ev(open.ev), row = rec(e, open.sec);
    if (!st.draft) st.draft = row.ids.slice();
    return { st, e, row, ids: st.draft };
  };
  const askCycle = (thenSubmit) => {
    const cur = openDraft(); if (!cur) return false;
    const cycle = cycleOf(cur.e);
    if (cycle.length < 2) return false;
    const concerts = cycle.map((ev, i) => ({ id: ev.id, title: ev.title, d: ev.d, cycleIndex: i, editable: canEdit(rec(ev, cur.st.open.sec)) }));
    const writable = concerts.filter((c) => c.editable);
    if (writable.length < 2) return false;
    cur.st.ask = { series: seriesOf(cur.e), thenSubmit, concerts, currentIndex: concerts.find((c) => c.id === cur.e.id).cycleIndex, pick: true, selected: writable.map((c) => c.id) };
    return true;
  };
  const writeOne = (evId, sec, ids, thenSubmit) => {
    const row = rec(T.ev(evId), sec);
    row.ids = ids.slice();
    if (row.status === 'approved' || row.status === 'published') row.status = 'draft';
    if (thenSubmit && row.status === 'draft') row.status = 'submitted';
  };

  Object.assign(T.A, {
    sklSeries: (v) => { L().series = v; },
    sklStatus: (v) => { L().status = v; },
    sklOpen: (v) => {
      const [ev, sec] = String(v).split('|');
      const st = L();
      st.open = { ev, sec: sec || (D.SECTIONS.find((s) => people(s.id).length) || {}).id };
      st.draft = null; st.assign = false; st.ask = null;
      T.S.ui.drawer = { kind: 'lineup', id: ev + '|' + st.open.sec };
    },
    sklAssign: () => { L().assign = !L().assign; },
    sklMode: (v) => { L().mode = v; L().seats = v === 'fixed' ? 'fixed' : 'rotate'; },
    sklApply: () => {
      const cur = openDraft(); if (!cur) return;
      const prev = cur.ids;
      cur.st.draft = assignIds(cur.st.open.sec, cur.e, cur.st.mode, prev);
      cur.st.assign = false;
      T.toast(cur.st.mode === 'fixed' ? T.t('miejsca_sta_e') : cur.st.mode === 'rotate' ? 'Miejsca rotacyjne.' : 'Miejsca losowe.');
    },
    sklMove: (v) => {
      const cur = openDraft(); if (!cur) return;
      const [i, d] = v.split('|').map(Number), next = cur.ids.slice(), j = i + d;
      if (j < 0 || j >= next.length) return;
      const item = next.splice(i, 1)[0]; next.splice(j, 0, item); cur.st.draft = next;
    },
    sklDrop: (v) => { const cur = openDraft(); if (cur) cur.st.draft = cur.ids.filter((id) => id !== v); },
    sklAdd: (v) => { const cur = openDraft(); if (cur && cur.ids.indexOf(v) < 0) cur.st.draft = cur.ids.concat([v]); },
    sklHire: (v) => {
      const [ev, sec] = v.split('|');
      T.S.p.o.ev = ev; T.S.p.o.fill = sec; T.S.p.o.tab = 'braki'; T.S.ui.drawer = null;
      T.go('panel/obsada');
    },
    sklSave: () => {
      const cur = openDraft(); if (!cur) return;
      if (askCycle(false)) return;
      writeOne(cur.e.id, cur.st.open.sec, cur.ids, false);
      cur.st.draft = null;
      T.toast(T.t('sk_ad_zapisany_2'));
    },
    sklSubmit: () => {
      const cur = openDraft(); if (!cur) return;
      if (cur.st.draft && askCycle(true)) return;
      writeOne(cur.e.id, cur.st.open.sec, cur.ids, true);
      cur.st.draft = null;
      T.toast(T.t('sk_ad_zg_oszony_do_inspektora_2'));
    },
    cycOnly: () => { const st = L(); if (st.ask) { st.ask.pick = false; st.ask.selected = [st.open.ev]; } },
    cycPick: () => { const st = L(); if (st.ask) { st.ask.pick = true; st.ask.selected = st.ask.concerts.filter((c) => c.editable).map((c) => c.id); } },
    cycToggle: (v) => {
      const ask = L().ask; if (!ask) return;
      const i = ask.selected.indexOf(v);
      if (i >= 0) ask.selected.splice(i, 1); else ask.selected.push(v);
    },
    cycCancel: () => { L().ask = null; },
    cycSave: () => {
      const cur = openDraft(); if (!cur || !cur.st.ask) return;
      const ask = cur.st.ask, chosen = ask.pick ? ask.selected.slice() : [cur.e.id];
      if (!chosen.length) return;
      chosen.forEach((id) => {
        const concert = ask.concerts.find((c) => c.id === id);
        if (!concert || !concert.editable) return;
        const steps = concert.cycleIndex - ask.currentIndex;
        const ids = cur.st.seats === 'fixed' ? cur.ids : rotateIds(cur.ids, cur.st.open.sec, steps);
        writeOne(id, cur.st.open.sec, ids, ask.thenSubmit);
      });
      cur.st.ask = null; cur.st.draft = null;
      T.toast(ask.thenSubmit ? T.t('sk_ad_zapisany_i_zg_oszony_na_wybrane_konc') : T.t('sk_ad_zapisany_na_wybrane_koncerty'));
    },
    sklApprove: () => { const cur = openDraft(); if (!cur) return; cur.row.status = 'approved'; T.toast(T.t('sk_ad_zatwierdzony')); },
    sklPublish: () => { const cur = openDraft(); if (!cur) return; cur.row.status = 'published'; T.toast(T.t('sk_ad_opublikowany')); },
    sklRetOpen: () => { L().ret = ''; },
    sklRetCancel: () => { L().ret = null; },
    sklRetSave: () => {
      const cur = openDraft(); if (!cur) return;
      const note = String(L().ret || '').trim(); if (!note) return;
      cur.row.status = 'draft'; cur.row.note = note; L().ret = null; cur.st.draft = null;
      T.S.hist.unshift({ at: T.t('dzi_teraz'), who: Pn.role().n, what: T.t('sk_ad_zwr_cony_do_poprawy') + cur.e.title, diff: note, obj: T.t('sk_ad') });
      T.toast(T.t('sk_ad_zwr_cony_do_poprawy_2'));
    }
  });
})();
