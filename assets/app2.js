/* Musician app (phone): Czat, Komunikaty, Nieobecności, Więcej, Angaże, Moja sekcja. */
(function () {
  const T = window.T, D = T.D, esc = T.esc, ic = T.ic, Ph = T.Ph;
  const sw = (on, act, v, label) => '<button type="button" class="sw' + (on ? ' on' : '') + '" role="switch" aria-checked="' + !!on + '" aria-label="' + esc(label) + '" data-a="' + act + '"' + (v != null ? ' data-v="' + v + '"' : '') + '></button>';
  const kindIc = { sec: 'music', orch: 'home', ev: 'cal', grp: 'users' };

  /* ---------- Czat ---------- */
  function lastMsg(id) {
    const l = (T.S.chat.msgs[id] || []).filter((m) => !m.divider);
    const m = l[l.length - 1];
    if (!m) return [T.t('brak_wiadomo_ci'), ''];
    return [(m.who === T.me().n ? 'Ty' : m.who.split(' ')[0]) + ': ' + m.text, m.time];
  }
  Ph.screens.czat = function () {
    const S = T.S, p = T.me();
    let h = '';
    const mand = T.newsFor(p).filter((k) => k.mand);
    if (mand.length || p.etat) {
      mand.forEach((k) => {
        h += '<div class="card" style="border:2px solid #5A1730;padding:16px;display:flex;flex-direction:column;gap:10px"><div style="display:flex;justify-content:space-between;align-items:center"><span class="b vv">' + ic('megaphone') + ' ' + T.t('komunikat_obowi_zkowy') + '</span><span class="mut" style="font-size:12px">' + k.date + '</span></div><b style="font-size:17px;line-height:1.3">' + k.title + '</b><p style="margin:0;font-size:15px;line-height:1.5;color:#4A3D42">' + esc(k.body) + '</p><span class="mut" style="font-size:13px">' + k.from + ', ' + k.fromR + '</span><button type="button" class="btn w" data-a="newsRead" data-v="' + k.id + '">' + T.t('potwierdzam_przeczytanie') + '</button></div>';
      });
      const done = S.news.filter((k) => k.mand && k.readBy[p.id] && k.readAt);
      done.forEach((k) => { h += '<a class="note ok" style="display:flex;gap:8px;align-items:center;text-decoration:none" href="#/app/komunikaty">' + ic('check') + '<span style="flex:1">' + k.title.split(',')[0] + ': przeczytane ' + k.readAt + '</span>' + T.chev() + '</a>'; });
      const nu = T.newsFor(p).length;
      h += '<a class="li" href="#/app/komunikaty"><span class="av">' + ic('megaphone') + '</span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="t">' + T.t('komunikaty') + '</span><span class="s">' + T.t('od_dyrekcji_inspektora_i_kierownika_sekcji') + '</span></span>' + (nu ? '<span class="b vv">' + nu + '</span>' : '') + T.chev() + '</a>';
    }
    const chs = Ph.channels();
    if (chs.length) {
      h += '<h2 class="grp-h">' + T.t('rozmowy') + '</h2><div>' + chs.map((c) => {
        const lm = lastMsg(c.id), un = S.chat.read[p.id + ':' + c.id] ? 0 : c.unread || 0;
        return '<a class="li" href="#/app/rozmowa/' + c.id + '"><span class="av">' + (c.kind === 'dm' ? D.ini(c.name) : ic(kindIc[c.kind] || 'users')) + '</span><span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px"><span style="display:flex;justify-content:space-between;gap:8px"><span class="t" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(c.name) + '</span><span class="mut nw" style="font-size:12px">' + lm[1] + '</span></span><span style="display:flex;justify-content:space-between;gap:8px;align-items:center"><span class="s" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(lm[0]) + '</span>' + (un ? '<span class="b vv" aria-label="' + un + ' nieprzeczytane">' + un + '</span>' : '') + (S.chat.muted[p.id + ':' + c.id] ? '<span class="mut nw" style="font-size:12px">' + T.t('wyciszony') + '</span>' : '') + '</span></span></a>';
      }).join('') + '</div>';
      h += '<p class="mut" style="margin:0;font-size:13px">' + T.t('czaty_orkiestry_sekcji_i_wydarze_tworz_si') + '</p>';
    } else {
      h += '<div style="margin:auto 0;text-align:center;display:flex;flex-direction:column;gap:10px;align-items:center;padding:20px"><span class="av" style="width:64px;height:64px;border-radius:20px">' + ic('chat') + '</span><h2 class="serif" style="margin:0;font-size:24px">' + T.t('tu_pojawi_si_czaty') + '</h2><p class="mut" style="margin:0">' + T.t('gdy_do_czysz_do_obsady_wydarzenia_dostanie') + '</p></div>';
    }
    const right = (p.etat ? '<button type="button" class="ib" data-a="phSheet" data-v="newchat" aria-label="' + T.t('nowy_czat') + '">' + ic('chatplus') + '</button>' : '') + Ph.bell();
    return { html: Ph.head(T.t('czat'), p.etat ? 'Filharmonia Demo' : T.t('twoje_anga_e'), right) + Ph.body('czat', h), tab: 'czat' };
  };
  Ph.sheets.newchat = () => '<h2 style="margin:0;font-size:19px">' + T.t('nowy_czat') + '</h2>'
    + '<a class="li" href="#/app/nowy-czat" data-a="phClose"><span class="av">' + ic('users') + '</span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="t">' + T.t('czat_grupowy') + '</span><span class="s">' + T.t('wybierz_osoby_z_instytucji') + '</span></span>' + T.chev() + '</a>'
    + '<a class="li" href="#/app/rozmowa/wro" data-a="phClose"><span class="av">' + ic('cal') + '</span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="t">' + T.t('czat_wydarzenia') + '</span><span class="s">' + T.t('tworzy_biuro_dla_wyjazd_w_i_cykli_wroc_aw') + '</span></span>' + T.chev() + '</a>';
  Object.assign(T.A, {
    newsRead: (v) => {
      const k = T.S.news.find((x) => x.id === v), p = T.me();
      if (!k || !p) return;
      if (!T.newsHits(p, k)) { T.toast('Ten komunikat nie jest skierowany do Ciebie.', 'ph'); return; }
      k.readBy = k.readBy || {};
      if (!k.readBy[p.id]) {
        k.readBy[p.id] = true;
        const recipients = T.newsRecipients(k);
        k.n = Math.max(k.n || 0, recipients.length);
        k.read = Math.min(k.n, Object.keys(k.readBy).filter((id) => recipients.includes(id)).length);
        k.readAt = T.t('dzi_o') + D.NOW;
      }
      T.toast(T.t('dzi_kujemy_biuro_widzi_e_komunikat_dotar'), 'ph');
    }
  });
  Ph.notes.czat = T.t('komunikat_obowi_zkowy_jest_przypi_ty_na_g');

  Ph.screens.rozmowa = function (r) {
    const S = T.S, p = T.me();
    Ph.ensureChats();
    const c = S.chat.list.find((x) => x.id === r.arg);
    if (!c || !Ph.canChat(c, p)) return { html: Ph.bar('app/czat', T.t('czat'), '') + Ph.body('nochat', '<p class="note">' + T.t('nie_ma_takiego_czatu') + '</p>'), tab: null };
    S.chat.read[p.id + ':' + c.id] = true;
    const msgs = S.chat.msgs[c.id] || [];
    let h = msgs.length ? msgs.map((m) => {
      if (m.divider) return '<div class="divd">' + T.t('nieprzeczytane_2') + '</div>';
      const mine = m.who === p.n;
      return '<div class="bub ' + (mine ? 'm' : 'o') + '">' + (mine ? '' : '<span class="w">' + esc(m.who) + '</span>') + '<span>' + esc(m.text) + '</span><small>' + m.time + '</small></div>';
    }).join('') : '<p class="mut" style="margin:auto 0;text-align:center">' + T.t('czat_jest_gotowy_napisz_pierwsz_wiadomo') + '</p>';
    const canWrite = Ph.canWriteChat(c, p);
    const comp = !canWrite ? '<div class="ph-foot note" style="border-radius:0;margin:0">' + ic('lock') + ' ' + T.t('w_tym_czacie_pisz_dyrekcja_i_inspektor_odp') + '</div>'
      : '<div class="compose"><label class="sr" for="msg">' + T.t('wiadomo') + '</label><input id="msg" class="in" placeholder="' + T.t('napisz_wiadomo_autocomplete') + '" autocomplete="off" data-m="chat.draft" data-enter="chatSend" value="' + esc(S.chat.draft) + '"><button type="button" class="send" data-a="chatSend" data-v="' + c.id + '" aria-label="' + T.t('wy_lij') + '">' + ic('send') + '</button></div>';
    const bar = '<div class="ph-bar" style="border-bottom:1px solid #F0EAEC"><a class="back" href="#/app/czat" aria-label="' + T.t('wr_do_czat_w') + '">' + ic('back') + '</a><span style="flex:1;min-width:0;display:flex;flex-direction:column"><b style="font-size:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(c.name) + '</b><span class="mut" style="font-size:12px">' + c.meta + '</span></span><a class="ib" href="#/app/czat-opcje/' + c.id + '" aria-label="Opcje czatu">' + ic('gear') + '</a></div>';
    return { html: bar + '<div class="ph-body" data-sk="ph:chat-' + c.id + '" data-chat style="background:#FAF8F8;gap:8px;padding-top:14px">' + h + '</div>' + comp, tab: null };
  };
  T.A.chatSend = function (v, el) {
    const t = (T.S.chat.draft || '').trim();
    if (!t) return false;
    const id = v && v.length < 20 && T.S.chat.msgs[v] ? v : (T.here(el && el.closest('[data-frame]') ? { frame: 'phone' } : null).arg);
    const c = T.S.chat.list.find((x) => x.id === id);
    if (!Ph.canWriteChat(c)) { T.toast(T.t('nie_mo_esz_pisa_w_tym_czacie'), 'ph'); return false; }
    (T.S.chat.msgs[id] = T.S.chat.msgs[id] || []).push({ who: T.me().n, text: t, time: T.t('teraz') });
    T.S.chat.draft = '';
    setTimeout(() => { const b = document.querySelector('[data-chat]'); if (b) b.scrollTop = b.scrollHeight; }, 0);
  };
  Ph.notes.rozmowa = T.t('separator_nieprzeczytane_pokazuje_od_kt_re');

  Ph.screens['czat-opcje'] = function (r) {
    const S = T.S, p = T.me();
    Ph.ensureChats();
    const c = S.chat.list.find((x) => x.id === r.arg);
    if (!c || !Ph.canChat(c, p)) return { html: Ph.bar('app/czat', T.t('czat'), '') + Ph.body('nochat2', '<p class="note">' + T.t('nie_ma_takiego_czatu') + '</p>'), tab: null };
    const muted = !!S.chat.muted[p.id + ':' + c.id];
    const mem = c.kind === 'sec' ? D.PEOPLE.filter((x) => x.sec === c.id).map((x) => [x.n, x.pos + (x.pul ? ' · pulpit ' + x.pul : '')]) : [['Piotr Wrona', 'Inspektor orkiestry'], ['Joanna Lis', 'Kadry'], [p.n + ' (Ty)', p.role]];
    let h = '<div><span class="mut" style="font-size:13px">' + ({ sec: T.t('czat_sekcji'), orch: T.t('czat_ca_ej_orkiestry'), ev: T.t('czat_wydarzenia'), dm: T.t('rozmowa_prywatna'), grp: T.t('czat_grupowy') }[c.kind]) + '</span><h1 class="ph-big serif">' + esc(c.name) + '</h1></div>';
    h += '<div class="opt"><span style="flex:1;display:flex;flex-direction:column;gap:2px"><b>' + T.t('wycisz_powiadomienia') + '</b><span class="mut" style="font-size:13px">' + T.t('nie_dostaniesz_pushy_z_tego_czatu_komunika') + '</span></span>' + sw(muted, 'chatMute', c.id, T.t('wycisz_powiadomienia')) + '</div>';
    h += '<h2 style="margin:4px 0 0;font-size:15px">' + T.t('uczestnicy_dot') + c.count + '</h2><div>' + mem.slice(0, 10).map((m) => '<div class="li" style="min-height:52px"><span class="av r">' + D.ini(m[0]) + '</span><span style="flex:1;display:flex;flex-direction:column"><span style="font-size:15px">' + esc(m[0]) + '</span><span class="mut" style="font-size:12px">' + m[1] + '</span></span></div>').join('') + '</div>';
    h += '<p class="note">' + c.rule + '</p>';
    if (c.kind === 'grp') h += '<button type="button" class="btn g w" data-a="phToast" data-v="' + T.t('opu_ci_a_czat_w_demo_bez_skutku') + '">' + T.t('opu_czat') + '</button>';
    return { html: Ph.bar('app/rozmowa/' + c.id, T.t('czat'), '') + Ph.body('chopt-' + c.id, h), tab: null };
  };
  T.A.chatMute = (v) => {
    const c = T.S.chat.list.find((x) => x.id === v);
    if (!Ph.canChat(c)) { T.toast(T.t('ten_czat_nie_jest_dost_pny_na_tym_koncie'), 'ph'); return; }
    const k = T.me().id + ':' + v; T.S.chat.muted[k] = !T.S.chat.muted[k];
    T.toast(T.S.chat.muted[k] ? T.t('czat_wyciszony') : T.t('powiadomienia_z_czatu_w_czone'), 'ph');
  };

  Ph.screens.komunikaty = function () {
    const S = T.S, p = T.me();
    const list = S.news.filter((k) => T.newsHits(p, k));
    const h = list.map((k) => {
      const read = !!k.readBy[p.id];
      return '<div class="card" style="padding:14px;display:flex;flex-direction:column;gap:6px' + (k.mand && !read ? ';border:2px solid #5A1730' : '') + '"><div style="display:flex;justify-content:space-between;gap:8px;font-size:12px" class="mut"><span>' + k.from + ', ' + k.fromR + '</span><span>' + k.date + '</span></div><b style="font-size:16px;line-height:1.3">' + esc(k.title) + '</b><span style="font-size:14px;line-height:1.5;color:#4A3D42">' + esc(k.body) + '</span><div style="display:flex;gap:6px;flex-wrap:wrap">' + (k.mand ? (read ? '<span class="b ok">' + T.t('obowi_zkowy_2') + ' · przeczytany</span>' : '<span class="b vv">' + T.t('obowi_zkowy_2') + '</span>') : '<span class="b">' + k.to + '</span>') + '</div>' + (k.mand && !read ? '<button type="button" class="btn sm" style="align-self:flex-start" data-a="newsRead" data-v="' + k.id + '">' + T.t('potwierdzam_przeczytanie') + '</button>' : '') + '</div>';
    }).join('');
    return { html: Ph.bar('app/czat', T.t('czat'), T.t('komunikaty')) + Ph.body('news', h), tab: null };
  };
  Ph.notes.komunikaty = T.t('komunikaty_s_oddzielone_od_rozm_w_pisz_je');

  Ph.screens['nowy-czat'] = function () {
    const S = T.S, c = S.chat;
    const secs = [['all', 'Wszyscy']].concat(D.SECTIONS.map((s) => [s.id, s.name]));
    const people = D.PEOPLE.filter((x) => x.id !== T.me().id && (c.sec === 'all' || x.sec === c.sec));
    const n = Object.keys(c.picked).filter((k) => c.picked[k]).length;
    let h = '<h1 class="ph-big serif">' + T.t('nowy_czat_grupowy') + '</h1><div class="fld"><label for="gname">' + T.t('nazwa_opcjonalnie') + '</label><input id="gname" class="in" placeholder="np. Kwartet w foyer" data-m="chat.gname" value="' + esc(c.gname) + '"></div>'
      + '<div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:2px" role="group" aria-label="Filtr sekcji">' + secs.map((s) => '<button type="button" class="chip' + (c.sec === s[0] ? ' on' : '') + '" aria-pressed="' + (c.sec === s[0]) + '" data-a="ncSec" data-v="' + s[0] + '" style="flex:none">' + s[1] + '</button>').join('') + '</div>'
      + '<div>' + people.map((x) => { const on = !!c.picked[x.id]; return '<button type="button" class="li" role="checkbox" aria-checked="' + on + '" data-a="ncPick" data-v="' + x.id + '" style="min-height:56px"><span style="flex:1;display:flex;flex-direction:column"><span style="font-size:15px">' + x.n + '</span><span class="mut" style="font-size:12px">' + D.sec(x.sec).name + ' · ' + x.pos + '</span></span><span class="chk' + (on ? ' on' : '') + '">' + (on ? ic('check') : '') + '</span></button>'; }).join('') + '</div>';
    const foot = '<div class="ph-foot"><button type="button" class="btn w" data-a="ncCreate"' + (n ? '' : ' disabled') + '>' + (n ? T.t('utw_rz_czat') + (n + 1) + ' os.)' : T.t('wybierz_co_najmniej_jedn_osob')) + '</button></div>';
    return { html: Ph.bar('app/czat', T.t('anuluj'), '') + Ph.body('newchat', h) + foot, tab: null };
  };
  Object.assign(T.A, {
    ncSec: (v) => { T.S.chat.sec = v; },
    ncPick: (v) => { T.S.chat.picked[v] = !T.S.chat.picked[v]; },
    chatTo: (name, el) => {
      const who = D.PEOPLE.find((x) => x.n === name) || D.OFFICE.find((x) => x.n === name) || D.person(name);
      const me = T.me();
      const peer = who && who.id ? who.id : name;
      const id = 'dm-' + [me.id, peer].sort().join('-').replace(/\./g, '_');
      const existing = T.S.chat.list.find((c) => c.id === id);
      if (!existing) {
        T.S.chat.list.push({ id, name: who && who.n ? who.n : name, kind: 'dm', meta: 'rozmowa prywatna', count: 2, unread: 0, people: [me.id, peer], rule: T.t('rozmow_prywatn_widzicie_tylko_wy') });
        T.S.chat.msgs[id] = [];
      } else if (!Array.isArray(existing.people)) existing.people = [me.id, peer];
      T.go('app/rozmowa/' + id, el);
    },
    ncCreate: (v, el) => {
      const c = T.S.chat, ids = Object.keys(c.picked).filter((k) => c.picked[k]);
      const id = 'g' + Date.now().toString(36);
      const name = (c.gname || '').trim() || ids.map((k) => D.person(k).n.split(' ')[0]).join(', ');
      c.list.push({ id, name, kind: 'grp', meta: (ids.length + 1) + T.t('osoby_czat_grupowy'), count: ids.length + 1, unread: 0, people: [T.me().id].concat(ids), rule: T.t('czat_grupowy_mo_esz_w_ka_dej_chwili_opu_ci') });
      c.msgs[id] = []; c.picked = {}; c.gname = '';
      T.go('app/rozmowa/' + id, el);
    }
  });
  Ph.notes['nowy-czat'] = T.t('czat_grupowy_z_filtrem_sekcji_tak_jak_na_m');

  /* ---------- Nieobecności ---------- */
  const monthDays = (m) => (m === 0 ? { name: T.t('grudzie_2026'), off: 1, n: 31, base: 0 } : { name: T.t('stycze_2027'), off: 4, n: 31, base: 31 });
  Ph.screens.nieobecnosci = function () {
    const S = T.S, p = T.me();
    if (!p.etat) {
      const acc = T.tourAccess(p);
      const h = acc
        ? '<div class="note">' + T.t('masz_podpisany_anga') + ' ' + esc(acc.name) + '. ' + T.t('aplikacja_dzia_a_do') + ' <b>' + D.dayLong(acc.until) + '</b>, ' + T.t('do_ko_ca_dnia_po_ostatnim_koncercie_w_tym') + '</div><a class="btn l w" href="#/app/trasa">' + T.t('plan_trasy') + '</a>'
        : p.id === 'tomasz.jaworek'
          ? '<p class="note">' + T.t('wykonawcy_spoza_etatu_zaznaczaj_tu_terminy') + '</p>'
            + '<div class="evt" style="cursor:default">' + Ph.dt(24) + '<span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="t">' + T.t('24_26_gru') + '</span><span class="s">' + T.t('niedost_pny') + ' · ' + T.t('wi_ta') + '</span></span></div>'
            + '<div class="evt" style="cursor:default">' + Ph.dt(36) + '<span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="t">' + T.t('5_9_sty') + '</span><span class="s">' + T.t('niedost_pny') + ' · trasa z kwartetem</span></span></div>'
            + '<button type="button" class="btn l w" data-a="phToast" data-v="' + T.t('w_wersji_docelowej_wybierasz_terminy_w_kal') + '">' + ic('plus') + ' ' + T.t('dodaj_niedost_pno') + '</button>'
          : '<p class="note">' + T.t('gdy_dostaniesz_anga_termin_zajmie_grafik_t') + '</p>';
      return { html: Ph.head(T.t('dost_pno'), acc ? T.t('anga_na_tras') : T.t('terminy_bez_anga_y'), Ph.bell()) + Ph.body('dost', h), tab: 'nieobecnosci' };
    }
    const view = S.ui.absView || 'mine';
    const mine = S.abs.filter((a) => a.who === p.id).sort((a, b) => b.f - a.f);
    const up = mine.filter((a) => a.t >= D.TODAY && a.st !== 'anul'), past = mine.filter((a) => !(a.t >= D.TODAY && a.st !== 'anul'));
    const item = (a, named) => named
      ? '<div class="evt" style="cursor:default">' + Ph.dt(a.f, a.st === 'anul') + '<span style="flex:1;display:flex;flex-direction:column;gap:3px;align-items:flex-start"><span class="t">' + D.person(a.who).n + '</span><span class="s">' + D.range(a.f, a.t) + '</span>' + T.badgeFor(a.st) + '</span></div>'
      : '<a class="evt" href="#/app/nieobecnosc/' + a.id + '">' + Ph.dt(a.f, a.st === 'anul') + '<span style="flex:1;display:flex;flex-direction:column;gap:3px;align-items:flex-start"><span class="t">' + a.type + '</span><span class="s">' + D.range(a.f, a.t) + '</span>' + T.badgeFor(a.st) + '</span>' + T.chev() + '</a>';
    const tabs = [['mine', T.t('moje')]].concat(p.lead ? [['section', T.t('sekcja_cap')]] : []).concat(p.office ? [['institution', T.t('instytucja')]] : []).concat([['leave', T.t('urlop')]]);
    let h = '<div style="display:flex;gap:6px;flex-wrap:wrap">' + tabs.map((t) => '<button type="button" class="chip' + (view === t[0] ? ' on' : '') + '" data-a="absView" data-v="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>';
    h += '<p class="mut" style="margin:0;font-size:14px;display:flex;gap:8px">' + ic('shield') + '<span>' + T.t('rodzaj_i_komentarz_widz_tylko_kadry_kierow') + '</span></p>';
    if (view === 'leave') {
      const lv = T.leave(p.id);
      h += '<div class="card" style="padding:14px;display:flex;flex-direction:column;gap:8px"><b>' + T.t('urlop_wypoczynkowy') + '</b><span class="mut" style="font-size:12px">' + T.t('z_twoich_zg_osze_i_wpis_w_kadr') + '</span><div style="display:flex;gap:16px"><span><b class="serif tn" style="font-size:28px">' + lv.usedReg + '</b><br><span class="mut" style="font-size:12px">' + T.t('wykorzystane') + '</span></span><span><b class="serif tn" style="font-size:28px">' + lv.planned + '</b><br><span class="mut" style="font-size:12px">' + T.t('zaplanowane') + '</span></span><span><b class="serif tn" style="font-size:28px">' + lv.pending + '</b><br><span class="mut" style="font-size:12px">' + T.t('oczekuje') + '</span></span></div><span class="mut" style="font-size:12px">' + T.t('dni_kalendarzowe_z_rejestru_wymiaru_rocznego_api') + '</span></div>';
      const vac = mine.filter((a) => a.type === 'Urlop wypoczynkowy' && a.st !== 'anul');
      h += vac.length ? vac.map((a) => item(a)).join('') : '<div class="note">' + T.t('brak_urlopu_w_rejestrze_zg_o_urlop_w_zak_a') + '</div>';
    } else if (view === 'institution') {
      const rows = S.abs.filter((a) => a.st !== 'anul' && a.t >= D.TODAY).sort((a, b) => a.f - b.f);
      h += rows.length ? rows.map((a) => item(a, true)).join('') : '<div class="note">' + T.t('nikt_nie_jest_nieobecny') + '</div>';
    } else if (view === 'section') {
      const rows = S.abs.filter((a) => a.sec === p.sec && a.st !== 'anul' && a.t >= D.TODAY).sort((a, b) => a.f - b.f);
      h += rows.length ? rows.map((a) => item(a, true)).join('') : '<div class="note">' + T.t('brak_zg_osze_w_sekcji') + '</div>';
    } else {
      h += up.length ? '<h2 class="grp-h">' + T.t('nadchodz_ce') + '</h2>' + up.map((a) => item(a)).join('') : '<div class="note">' + T.t('nie_masz_zaplanowanych_nieobecno_ci') + '</div>';
      if (past.length) h += '<h2 class="grp-h">' + T.t('wcze_niejsze') + '</h2>' + past.map((a) => item(a)).join('');
    }
    return { html: Ph.head(T.t('nieobecno_ci'), T.t('twoje_zg_oszenia'), '<a class="btn sm" href="#/app/nieobecnosc-nowa" data-a="absNew">' + ic('plus') + ' ' + T.t('zg_o') + '</a>') + Ph.body('abs', h), tab: 'nieobecnosci' };
  };
  Ph.notes.nieobecnosci = T.t('lista_zg_osze_ze_statusem_zg_oszona_przyj');
  Ph.screens.dostepnosc = function () {
    const p = T.me();
    let h = '<div class="note">' + T.t('organizatorzy_widz_ci_w_wyszukiwarce_tylko') + '</div>';
    if (p.id === 'tomasz.jaworek') {
      h += '<h2 class="grp-h">' + T.t('niedost_pny_a') + '</h2>';
      h += '<div class="evt" style="cursor:default">' + Ph.dt(24) + '<span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="t">' + T.t('24_26_gru') + '</span><span class="s">' + T.t('urlop_inne_zobowi_zania') + '</span></span></div>';
      h += '<div class="evt" style="cursor:default">' + Ph.dt(36) + '<span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="t">' + T.t('5_9_sty') + '</span><span class="s">' + T.t('urlop_inne_zobowi_zania') + '</span></span></div>';
    } else {
      h += '<div class="note">' + T.t('brak_zadeklarowanych_termin_w_dodaj_okresy') + '</div>';
    }
    h += '<button type="button" class="btn l w" data-a="phToast" data-v="' + T.t('wybierz_zakres_dat_w_kt_rych_mo_esz_przyj') + '">' + ic('plus') + ' ' + T.t('dodaj_termin') + '</button>';
    return { html: (T.isFreelancer(p) ? Ph.head(T.t('dost_pno'), T.t('terminy_w_kt_re_mo_esz_gra_go_cinnie'), Ph.bell()) : Ph.bar('app/wiecej', T.t('wi_cej'), T.t('dost_pno'))) + Ph.body('dost', h), tab: T.isFreelancer(p) ? 'dostepnosc' : null };
  };
  Ph.notes.dostepnosc = T.t('dost_pno_to_terminy_anga_y_go_cinnych_nieo');

  Ph.screens['nieobecnosc-nowa'] = function (r) {
    const S = T.S, p = T.me(), f = S.absForm;
    if (r.arg && f.ev !== r.arg) { const e = T.ev(r.arg); if (e) { f.ev = r.arg; f.f = e.d; f.t = e.d; f.m = e.d > 31 ? 1 : 0; } }
    const md = monthDays(f.m || 0);
    let cells = '';
    for (let i = 0; i < md.off; i++) cells += '<span class="e"></span>';
    for (let d = 1; d <= md.n; d++) {
      const n = md.base + d, inR = f.f && n >= f.f && n <= (f.t || f.f), end = n === f.f || n === f.t;
      const has = S.ev.some((e) => e.d === n && T.plays(p, e));
      cells += '<button type="button" class="' + (inR ? 'rg' + (end ? ' e' : '') : has ? 'o' : '') + (n === D.TODAY ? ' td' : '') + '" data-a="absPick" data-v="' + n + '"' + (n < D.TODAY ? ' disabled style="opacity:.35"' : '') + ' aria-label="' + D.dayLong(n) + (has ? ', masz wydarzenie' : '') + '"' + (inR ? ' aria-pressed="true"' : '') + '>' + d + '</button>';
    }
    const t = f.t || f.f;
    const conf = f.f ? S.ev.filter((e) => e.d >= f.f && e.d <= t && T.plays(p, e)) : [];
    let h = '<h1 class="ph-big serif">' + T.t('zg_o_nieobecno') + '</h1>';
    h += '<div style="display:flex;justify-content:space-between;align-items:center"><b>' + md.name + '</b><div style="display:flex"><button type="button" class="ib" data-a="absMonth" data-v="0" aria-label="' + T.t('poprzedni_miesi_c') + '"' + (f.m ? '' : ' disabled style="opacity:.3"') + '>' + ic('back') + '</button><button type="button" class="ib" data-a="absMonth" data-v="1" aria-label="' + T.t('nast_pny_miesi_c') + '"' + (f.m ? ' disabled style="opacity:.3"' : '') + '>' + ic('chev') + '</button></div></div>';
    h += '<div class="cal">' + (T.locale === 'en' ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd']).map((w) => '<span class="wd">' + w + '</span>').join('') + cells + '</div>';
    h += '<p class="mut" style="margin:-4px 0 0;font-size:13px">' + (f.f ? 'Termin: <b style="color:#1E1519">' + D.range(f.f, t) + '</b>' + (f.t ? '' : T.t('stuknij_drugi_dzie_eby_wybra_zakres')) : T.t('stuknij_pierwszy_i_ostatni_dzie_szare_t_o')) + '</p>';
    h += '<div class="fld"><span class="lbl" id="absTypeL">' + T.t('rodzaj') + '</span><div style="display:flex;gap:6px;flex-wrap:wrap" role="radiogroup" aria-labelledby="absTypeL">' + D.ABS_TYPES.map((x) => '<button type="button" class="chip' + (f.type === x ? ' on' : '') + '" role="radio" aria-checked="' + (f.type === x) + '" data-a="absType" data-v="' + x + '">' + x + '</button>').join('') + '</div></div>';
    h += '<div class="fld"><label for="absCom">' + T.t('komentarz_dla_kadr_opcjonalnie') + '</label><textarea id="absCom" class="in" rows="3" data-m="absForm.com" placeholder="' + T.t('np_numer_zwolnienia_osoba_pod_opiek') + '">' + esc(f.com) + '</textarea></div>';
    h += '<div class="note v" style="display:flex;gap:8px">' + ic('shield') + '<span>' + T.t('rodzaj_i_komentarz_zobacz_tylko_kadry_kier') + '</span></div>';
    if (conf.length) h += '<div class="note wn"><b>' + T.t('w_tym_terminie_grasz') + '</b><br>' + conf.map((e) => e.title + ', ' + D.day(e.d)).join('<br>') + '<br><span style="font-size:13px">' + T.t('inspektor_zobaczy_brak_w_sk_adzie_tego_ter') + '</span></div>';
    const ok = f.f && f.type;
    return { html: Ph.bar('app/nieobecnosci', T.t('anuluj'), '') + Ph.body('absnew', h) + '<div class="ph-foot"><button type="button" class="btn w" data-a="absSubmit"' + (ok ? '' : ' disabled') + '>' + (ok ? T.t('zg_o_nieobecno') : T.t('wybierz_termin_i_rodzaj')) + '</button></div>', tab: null };
  };
  Object.assign(T.A, {
    absNew: () => { T.S.absForm = { f: null, t: null, type: '', com: '', ev: null, m: 0 }; },
    absView: (v) => { T.S.ui.absView = v; },
    absMonth: (v) => { T.S.absForm.m = +v; },
    absPick: (v) => { const f = T.S.absForm, n = +v; if (!f.f || f.t) { f.f = n; f.t = null; } else if (n < f.f) { f.f = n; } else { f.t = n; } },
    absType: (v) => { T.S.absForm.type = v; },
    absSubmit: (v, el) => {
      const f = T.S.absForm, p = T.me();
      if (!p || !p.etat || !p.sec) { T.toast(T.t('nieobecno_zg_asza_pracownik_etatowy'), 'ph'); return; }
      if (!f || !f.f || !f.type || !(D.ABS_TYPES || []).includes(f.type)) { T.toast(T.t('wybierz_termin_i_rodzaj_nieobecno_ci'), 'ph'); return; }
      const from = +f.f, until = +(f.t || f.f);
      if (!Number.isFinite(from) || !Number.isFinite(until) || until < from || from < D.TODAY) { T.toast(T.t('termin_nieobecno_ci_jest_nieprawid_owy'), 'ph'); return; }
      const a = { id: 'a' + Date.now().toString(36), who: p.id, sec: p.sec, type: f.type, f: from, t: until, com: (f.com || '').trim(), st: 'zgl', at: T.t('dzi_4') + D.NOW, isNew: true, seen: {} };
      T.S.abs.push(a);
      const lead = D.leadOf(p.sec);
      const phone = Object.keys(D.PERS).map((k) => D.PERS[k].id);
      const leadSees = lead && lead.id !== p.id && phone.indexOf(lead.id) >= 0;
      const to = leadSees ? lead.id : (p.id === 'piotr.wrona' ? 'magdalena.gil' : 'piotr.wrona');
      T.S.notif.push({ id: 'n-' + a.id, to, ic: 'calx', title: T.t('nieobecno_w_sekcji'), text: p.n + ', ' + D.sec(p.sec).name + ': ' + D.range(a.f, a.t) + T.t('rodzaj_widz_kadry') + (leadSees ? '' : T.t('kierownik_sekcji_nie_ma_aplikacji_wi_c_zg') + D.person(to).n.split(' ')[0] + '.'), time: T.t('teraz'), href: 'app/sekcja' });
      T.S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: p.n, what: T.t('zg_oszenie_nieobecno_ci_w_aplikacji'), diff: D.range(a.f, a.t), obj: T.t('nieobecno_ci') });
      T.S.absForm = { f: null, t: null, type: '', com: '', ev: null, m: 0 };
      T.toast(T.t('zg_oszone_powiadomienie_dosta') + D.person(to).n + T.t('a_zg_oszenie_jest_w_rejestrze_kadr'), 'ph');
      T.go('app/nieobecnosc/' + a.id, el);
      if (T.scenHook) T.scenHook('absSubmit', a);
    }
  });
  Ph.notes['nieobecnosc-nowa'] = T.t('termin_wybiera_si_w_kalendarzu_z_zaznaczon');

  const ownAbsence = (id) => T.S.abs.find((a) => a.id === id && a.who === T.me().id);
  Ph.screens.nieobecnosc = function (r) {
    const S = T.S, a = ownAbsence(r.arg);
    if (!a) return { html: Ph.bar('app/nieobecnosci', T.t('nieobecno_ci'), '') + Ph.body('absd', '<p class="note">' + T.t('nie_ma_takiego_zg_oszenia') + '</p>'), tab: null };
    const p = T.me();
    const aff = S.ev.filter((e) => e.d >= a.f && e.d <= a.t && T.plays(p, e));
    const step = (done, t, s) => '<div style="display:flex;gap:12px"><span style="flex:none;width:24px;height:24px;border-radius:999px;display:flex;align-items:center;justify-content:center;background:' + (done ? '#E6F2EB' : '#F2EEEF') + ';color:' + (done ? '#14482F' : '#6E6166') + '">' + (done ? ic('check') : '') + '</span><span style="display:flex;flex-direction:column;gap:1px;padding-bottom:12px"><b style="font-size:15px;font-weight:600">' + t + '</b><span class="mut" style="font-size:13px">' + s + '</span></span></div>';
    let h = '<div style="display:flex;gap:8px">' + T.badgeFor(a.st) + '</div><h1 class="ph-big serif">' + a.type + '</h1><div class="mut" style="margin-top:-6px">' + D.range(a.f, a.t) + '</div>';
    if (a.com) h += '<div class="note">„' + esc(a.com) + '”<br><span class="mut" style="font-size:12px">' + T.t('widz_tylko_kadry') + '</span></div>';
    h += '<div>' + step(true, T.t('zg_oszona'), a.at) + step(a.st !== 'anul', T.t('kierownik_sekcji_i_kadry_powiadomieni'), T.t('zaraz_po_zg_oszeniu')) + (a.st === 'anul' ? step(true, T.t('anulowana_cap'), T.t('przez_ciebie')) : a.st === 'odr' ? step(true, T.t('odrzucona_przez_kadry'), T.t('mo_esz_zg_osi_nieobecno_od_nowa')) : a.st === 'uzup' ? step(false, T.t('kadry_prosz_o_uzupe_nienie'), T.t('dopisz_komentarz_w_nowym_zg_oszeniu')) : step(a.st === 'ok', a.st === 'ok' ? T.t('przyj_ta_przez_kadry') : T.t('czeka_na_kadry'), a.st === 'ok' ? 'Joanna Lis' : T.t('zwykle_w_ci_gu_jednego_dnia_roboczego'))) + '</div>';
    if (a.st === 'uzup') h += '<div class="note wn">' + T.t('kadry_prosz_o_uzupe_nienie_tego_zg_oszenia') + '</div>';
    if (a.st === 'odr') h += '<div class="note">' + T.t('kadry_odrzuci_y_zg_oszenie_w_obsadzie_zn_w') + '</div>';
    if (aff.length && a.st !== 'anul') h += '<h2 style="margin:0;font-size:15px">' + T.t('obejmuje') + '</h2>' + aff.map(Ph.evCard).join('');
    const can = a.st !== 'anul' && a.t >= D.TODAY;
    return { html: Ph.bar('app/nieobecnosci', T.t('nieobecno_ci'), '') + Ph.body('absd-' + a.id, h) + (can ? '<div class="ph-foot"><button type="button" class="btn l w" data-a="absCancelAsk" data-v="' + a.id + '">' + T.t('anuluj_zg_oszenie') + '</button></div>' : ''), tab: null };
  };
  Object.assign(T.A, {
    absCancelAsk: (v) => {
      if (!ownAbsence(v)) { T.toast(T.t('to_zg_oszenie_nie_jest_dost_pne_na_tym_kon'), 'ph'); return; }
      T.S.ui.pm = { title: T.t('anulowa_zg_oszenie'), text: T.t('kierownik_sekcji_i_kadry_dostan_informacj'), ok: T.t('anuluj_zg_oszenie'), act: 'absCancel', v, danger: true };
    },
    absCancel: (v) => {
      const a = ownAbsence(v);
      if (!a) { T.S.ui.pm = null; T.toast(T.t('to_zg_oszenie_nie_jest_dost_pne_na_tym_kon'), 'ph'); return; }
      a.st = 'anul'; a.isNew = false; T.S.ui.pm = null;
      T.toast(T.t('zg_oszenie_anulowane_kierownik_sekcji_i_ka'), 'ph');
    }
  });
  Ph.notes.nieobecnosc = T.t('szczeg_y_zg_oszenia_z_osi_statusu_kto_ju_w');

  /* ---------- Więcej ---------- */
  Ph.screens.wiecej = function (r, ctx) {
    const p = T.me(), off = Ph.offersOpen();
    if (p.office && Ph.screens['insp-wiecej']) return Ph.screens['insp-wiecej'](r, ctx);
    const row = (href, icon, t, s, badge, act, stage) => '<a class="li" href="#/app/' + href + '"' + (act ? ' data-a="' + act + '"' : '') + '><span class="av">' + ic(icon) + '</span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="t">' + t + '</span>' + (s ? '<span class="s">' + s + '</span>' : '') + '</span>' + T.etap(stage || T.stageOf('app/' + href.split('/')[0])) + (badge ? '<span class="b vv">' + badge + '</span>' : '') + T.chev() + '</a>';
    let h = '<a class="card" href="#/app/profil" style="display:flex;gap:14px;align-items:center;padding:16px;text-decoration:none;color:#1E1519"><span class="av" style="width:56px;height:56px;border-radius:999px;font-size:18px">' + D.ini(p.n) + '</span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><b style="font-size:18px">' + p.n + '</b><span class="mut" style="font-size:14px">' + p.role + '</span></span>' + T.chev() + '</a>' + T.instBar(p);
    const myGigs = T.gigsOf(p.id);
    h += '<div>' + (T.onTour(p) ? row('trasa', 'bus', T.tour().name, T.t('k_5_koncert_w_pr_by_na_miejscu_hotele_i_godz'), '', '', 1) : '')
      + (p.lead ? row('sekcja', 'users', T.t('moja_sekcja'), T.t('obsada_pulpity_i_nieobecno_ci')) : '')
      + (p.cat === 'tech' ? row('grafik', 'gear', T.t('monta_e_i_ridery'), T.t('ustawienie_sceny')) : '')
      + (p.cat === 'wyk' ? row('joby', 'music', T.t('moje_joby'), T.t('przyj_te_anga_e_z_api_luby_bez_endpointu'), '', '', 2) : '')
      + (p.cat === 'wyk' ? row('rynek-pracy', 'search', T.t('rynek_pracy'), T.t('og_oszenia_instytucji_bez_endpointu'), '', '', 2) : '')
      + (p.cat === 'wyk' && p.etat ? row('norma', 'pulse', T.t('norma_koncertowa'), T.t('koncerty_z_grafiku_w_kt_rych_grasz')) : '')
      + (p.etat ? row('komunikaty', 'megaphone', T.t('komunikaty'), T.t('od_dyrekcji_i_inspektora')) : '')
      + (T.F && T.F.inChamber && T.F.inChamber(p) ? row('aranzacja', 'music', T.t('aran_acje_zespo_u'), T.t('utw_r_klasyczny_na_konkretny_sk_ad')) : '')
      + row('kontakty', 'phone', T.t('kontakty'), p.etat ? T.t('biuro_i_twoja_sekcja') : T.t('biuro_filharmonii_demo'))
      + row('angaze', 'briefcase', T.t('anga_e'), T.t('propozycje_i_umowy_od_innych_zespo_w'))
      + row('dostepnosc', 'cal', T.t('dost_pno'), T.t('terminy_w_kt_re_mo_esz_gra_go_cinnie'))
      + row('profil', 'user', T.t('profil_i_wizyt_wka'), p.cat === 'wyk' ? T.t('wizyt_wka_dane_rozliczeniowe_zgody') : 'Dane, zgody, eksport danych')
      + row('oplata', 'coins', T.t('op_ata_za_aplikacj'), T.appCovered(p) ? 'pokrywa filharmonia' : T.employedHere(p) ? T.t('p_aci_filharmonia_w_administracji') : (T.appPayOf('person', p.id) ? T.t('op_acone_na_ten_miesi_c') : T.t('k_19_z_miesi_cznie_blik_albo_karta')))
      + row('ustawienia', 'gear', T.t('ustawienia'), 'Powiadomienia, motyw, konto')
      + '<button type="button" class="li" data-a="phToast" data-v="' + T.t('pomoc_otworzy_si_w_przegl_darce_z_formular') + '"><span class="av">' + ic('help') + '</span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="t">' + T.t('pomoc') + '</span><span class="s">' + T.t('pytania_i_zg_oszenie_problemu') + '</span></span>' + T.chev() + '</button></div>';
    h += '<p class="mut" style="margin:0;font-size:12px;text-align:center">' + T.t('tutti_wersja_demo_filharmonia_demo') + '</p>';
    return { html: Ph.bar('app/grafik', T.t('grafik'), '') + Ph.head(T.t('wi_cej'), '', Ph.bell()) + Ph.body('more', h), tab: 'wiecej' };
  };
  Ph.screens.oplata = function () {
    const p = T.me();
    const h = T.instBar(p) + '<h1 class="ph-big serif">' + T.t('op_ata_za_aplikacj') + '</h1><p class="mut" style="margin:0;line-height:1.5">' + (T.employedHere(p) ? 'Konto na etacie, w biurze albo w technice pokrywa filharmonia.' : T.t('go_i_wykonawca_spoza_etatu_p_ac_za_w_asne_2')) + '</p>' + T.feeCard('person', p.id);
    return { html: Ph.bar('app/wiecej', T.t('wi_cej'), 'Aplikacja') + Ph.body('fee', h), tab: null };
  };
  Ph.notes.oplata = T.t('filharmonia_pokrywa_etat_biuro_i_technik_g');
  Ph.notes.wiecej = T.t('menu_wi_cej_z_miro_uporz_dkowane_od_rzeczy');

  Ph.screens.kontakty = function () {
    const p = T.me(), q = (T.S.ui.cq || '').toLowerCase();
    const groups = [[T.t('biuro'), D.OFFICE.map((o) => [o.n, o.r])]];
    if (p.etat) {
      groups.push([D.sec(p.sec).name, D.PEOPLE.filter((x) => x.sec === p.sec && x.id !== p.id).map((x) => [x.n, x.pos + (x.pul ? ' · pulpit ' + x.pul : '')])]);
      groups.push([T.t('kierownicy_sekcji'), D.PEOPLE.filter((x) => x.pos === 'Kierownik sekcji' && x.sec !== p.sec).map((x) => [x.n, D.sec(x.sec).name])]);
    }
    let h = '<div style="position:relative"><label class="sr" for="cq">' + T.t('szukaj_kontaktu') + '</label><input id="cq" class="in" placeholder="' + T.t('szukaj_osoby') + '" style="padding-left:40px" data-m="ui.cq" data-live value="' + esc(T.S.ui.cq || '') + '"><span style="position:absolute;left:12px;top:13px;color:#6E6166">' + ic('search') + '</span></div>';
    groups.forEach((g) => {
      const l = g[1].filter((x) => !q || x[0].toLowerCase().includes(q));
      if (!l.length) return;
      h += '<h2 class="grp-h">' + g[0] + '</h2><div>' + l.map((x) => { const called = (T.S.calls || []).some((c) => c.name === x[0]); return '<div class="li" style="min-height:56px"><span class="av r">' + D.ini(x[0]) + '</span><span style="flex:1;display:flex;flex-direction:column"><span style="font-size:15px">' + x[0] + '</span><span class="mut" style="font-size:12px">' + x[1] + (called ? T.t('rozmowa_dzi') : '') + '</span></span><button type="button" class="ib" data-a="phCall" data-v="' + esc(x[0]) + T.t('aria_label_zadzwo') + esc(x[0]) + '">' + ic('phone') + '</button><button type="button" class="ib" data-a="chatTo" data-v="' + esc(x[0]) + '" aria-label="Napisz: ' + esc(x[0]) + '">' + ic('chat') + '</button></div>'; }).join('') + '</div>';
    });
    return { html: Ph.bar('app/wiecej', T.t('wi_cej'), T.t('kontakty')) + Ph.body('contacts', h), tab: null };
  };
  Ph.notes.kontakty = T.t('kontakty_s_u_o_one_wed_ug_tego_do_kogo_wyk');
  Ph.sheets.call = function () {
    const n = T.S.ui.callWith || '';
    return '<h2 style="margin:0;font-size:19px">' + T.t('po_czenie') + '</h2><p style="margin:0;font-size:16px">' + esc(n) + '</p><p class="mut" style="margin:0;font-size:14px">' + T.t('rozmowa_trwa_w_demo_nie_wybieramy_numeru_z') + '</p><button type="button" class="btn w" data-a="phCallEnd">' + T.t('zako_cz') + '</button>';
  };

  Ph.screens.profil = function () {
    const S = T.S, p = T.me();
    const row = (href, icon, t, s) => '<a class="li" href="#/app/' + href + '"><span class="av">' + ic(icon) + '</span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="t">' + t + '</span><span class="s">' + s + '</span></span>' + T.chev() + '</a>';
    const d = D.person(p.id), pr = T.prof(p.id), wyk = p.cat === 'wyk', card = T.bioOf(p.id);
    const bio = card.text || p.bio || d.bio || T.t('uzupe_nij_kilka_zda_o_sobie');
    const instr = card.instr || (d.instr || [p.type]).join(', ');
    let h = '<div style="display:flex;flex-direction:column;align-items:center;gap:6px;padding:8px 0"><span class="av" style="width:80px;height:80px;border-radius:999px;font-size:26px">' + D.ini(p.n) + '</span><h1 class="serif" style="margin:0;font-size:28px">' + p.n + '</h1><span class="mut">' + p.role + '</span><span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center"><span class="b v">' + D.CATS[p.cat || 'wyk'].name + ': ' + p.type + '</span>' + (wyk ? T.verBadge(p.id) : '') + '</span></div>';
    h += '<div class="card" style="padding:14px;display:flex;flex-direction:column;gap:6px"><div style="display:flex;justify-content:space-between;align-items:center"><b>' + T.t('wizyt_wka_zawodowa') + '</b><a class="btn g sm" href="#/app/wizytowka">' + ic('edit') + ' ' + T.t('edytuj') + '</a></div><span style="font-size:14px;line-height:1.5;color:#4A3D42">' + esc(bio) + '</span><span class="mut" style="font-size:13px">' + esc(instr) + ((S.bioSaved || {})[T.bioKey(p.id)] ? ' · zapisano ' + esc((S.bioSaved || {})[T.bioKey(p.id)]) : '') + '</span></div>';
    if (wyk) {
      h += '<div class="card" style="padding:14px;display:flex;flex-direction:column;gap:10px"><div style="display:flex;justify-content:space-between;align-items:center"><b>' + T.t('zdj_cia') + '</b><button type="button" class="btn g sm" data-a="profPhoto">' + ic('upload') + ' ' + T.t('dodaj') + '</button></div>' + T.photos(pr.photos, 64) + '<span class="mut" style="font-size:12px">' + T.t('instytucje_widz_je_w_bazie_wykonawc_w_i_pr') + '</span></div>';
      h += '<div class="card" style="padding:14px;display:flex;flex-direction:column;gap:8px"><b>' + T.t('nagrania_youtube') + '</b>' + (pr.yt.length ? pr.yt.map((t, i) => '<div style="display:flex;gap:6px;align-items:center"><span style="flex:1;min-width:0">' + T.yt(t) + '</span><button type="button" class="ib" data-a="ytDel" data-v="' + i + '" aria-label="' + T.t('usu_nagranie') + '">' + ic('trash') + '</button></div>').join('') : '<span class="mut" style="font-size:13px">' + T.t('dodaj_link_do_nagrania_eby_instytucje_mog') + '</span>')
        + '<div style="display:flex;gap:6px"><label class="sr" for="ytIn">' + T.t('link_youtube') + '</label><input id="ytIn" class="in" style="min-height:40px" placeholder="https://youtu.be/..." data-m="ytDraft" data-live value="' + esc(S.ytDraft) + '"><button type="button" class="btn sm" data-a="ytAdd"' + (/youtu/.test(S.ytDraft) ? '' : ' disabled') + '>' + T.t('dodaj') + '</button></div></div>';
    }
    h += '<div>' + (wyk ? row('weryfikacja', 'shield', 'Weryfikacja profilu', T.t('dokument_w_api_nie_przyjmuje')) : '') + (wyk && p.etat ? row('norma', 'pulse', T.t('norma_koncertowa'), T.t('koncerty_z_grafiku_w_kt_rych_grasz')) : '') + row('rozliczenia', 'coins', 'Dane rozliczeniowe', T.t('konto_urz_d_skarbowy_widz_kadry_i_ksi_gowo')) + row('zgody', 'shield', 'Zgody', T.t('regulamin_prywatno_komunikacja')) + '</div>';
    if (p.etat && (S.chamber || []).indexOf(p.id) >= 0) h += '<a class="note ok" href="#/app/aranzacja">' + ic('check') + ' ' + T.t('jeste_w_zespole_kameralnym_aran_acje_i_two') + '</a>';
    else if (p.etat && (S.chamberNo || {})[p.id]) h += '<div class="note">' + T.t('zaproszenie_do_zespo_u_kameralnego_odrzuco') + '</div>';
    else if (p.etat) h += '<div class="card" style="padding:14px;display:flex;flex-direction:column;gap:10px"><b>' + T.t('zaproszenie_do_zespo_u') + '</b><span style="font-size:14px;color:#4A3D42">' + T.t('zesp_kameralny_filharmonii_demo_zaprasza_c') + '</span><div style="display:flex;gap:8px"><button type="button" class="btn sm" data-a="invite" data-v="ok">' + T.t('do_czam') + '</button><button type="button" class="btn l sm" data-a="invite" data-v="no">' + T.t('nie_teraz') + '</button></div></div>';
    h += '<button type="button" class="li" data-a="exportAsk"><span class="av">' + ic('download') + '</span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="t">' + T.t('pobierz_swoje_dane') + '</span><span class="s">' + T.t('plik_json_profil_grafik_nieobecno_ci_wiado') + '</span></span>' + T.chev() + '</button>';
    return { html: Ph.bar('app/wiecej', T.t('wi_cej'), T.t('profil')) + Ph.body('profile', h), tab: null };
  };
  Object.assign(T.A, {
    profPhoto: () => { T.prof(T.me().id).photos++; T.toast(T.t('zdj_cie_dodane_do_profilu'), 'ph'); },
    ytAdd: () => { const pr = T.prof(T.me().id); pr.yt.push(T.t('nowe_nagranie') + ' · ' + T.S.ytDraft.replace(/^https?:\/\//, '').slice(0, 28)); T.S.ytDraft = ''; T.toast(T.t('nagranie_dodane_instytucje_zobacza_je_w_twoim_pr'), 'ph'); },
    ytDel: (v) => { T.prof(T.me().id).yt.splice(+v, 1); },
    invite: (v) => {
      const id = T.me().id;
      if (v === 'ok') { T.S.chamber = T.S.chamber || []; if (T.S.chamber.indexOf(id) < 0) T.S.chamber.push(id); T.toast(T.t('jeste_w_zespole_kameralnym_aran_acje_s_w_w'), 'ph'); }
      else { T.S.chamberNo = T.S.chamberNo || {}; T.S.chamberNo[id] = true; T.toast(T.t('zaproszenie_odrzucone'), 'ph'); }
    },
    bioSave: () => {
      const id = T.bioKey(T.me().id);
      T.S.bioSaved = T.S.bioSaved || {};
      T.S.bioSaved[id] = T.t('dzi_4') + D.NOW;
      T.toast(T.t('wizyt_wka_zapisana_wida_j_w_profilu'), 'ph');
    },
    phCall: (name) => { T.S.ui.callWith = name; T.S.ui.ps = 'call'; },
    phCallEnd: () => {
      const name = T.S.ui.callWith || '';
      if (name) (T.S.calls = T.S.calls || []).unshift({ name, at: D.NOW });
      T.S.ui.ps = null;
      T.toast(name ? T.t('po_czenie_z') + name + T.t('zako_czone') : T.t('zako_czono'), 'ph');
    },
    exportAsk: () => { T.S.ui.pm = { title: T.t('pobra_twoje_dane'), text: T.t('przygotujemy_plik_json_z_profilem_grafikie'), ok: 'Przygotuj plik', act: 'exportDo' }; },
    exportDo: () => { T.S.ui.pm = null; T.toast('Plik gotowy: tutti-dane-' + T.me().id + '.json', 'ph'); }
  });
  Ph.notes.profil = T.t('profil_wykonawcy_wizyt_wka_zdj_cia_nagrani');

  Ph.screens.wizytowka = function () {
    const S = T.S, b = T.bioOf(T.me().id), k = T.bioKey(T.me().id);
    const saved = (S.bioSaved || {})[k];
    const h = '<h1 class="ph-big serif">' + T.t('wizyt_wka_zawodowa') + '</h1>' + (saved ? '<div class="note ok">' + ic('check') + ' Zapisano ' + esc(saved) + '.</div>' : '') + '<div class="fld"><label for="bio">' + T.t('o_mnie') + '</label><textarea id="bio" class="in" rows="5" data-m="bio.' + k + '.text">' + esc(b.text) + '</textarea></div><div class="fld"><label for="instr">' + T.t('instrumenty') + '</label><input id="instr" class="in" data-m="bio.' + k + '.instr" value="' + esc(b.instr) + '"></div><div class="fld"><label for="edu">' + T.t('wykszta_cenie') + '</label><input id="edu" class="in" data-m="bio.' + k + '.edu" value="' + esc(b.edu) + '"></div>'
      + '<div class="opt"><span style="flex:1;display:flex;flex-direction:column;gap:2px"><b>' + T.t('pokazuj_innym_instytucjom') + '</b><span class="mut" style="font-size:13px">' + T.t('wizyt_wk_zobacz_instytucje_z_kt_rymi_wsp_p') + '</span></span>' + sw(S.consents.share, 'consent', 'share', 'Pokazuj innym instytucjom') + '</div>';
    return { html: Ph.bar('app/profil', T.t('profil'), '') + Ph.body('bio', h) + '<div class="ph-foot"><button type="button" class="btn w" data-a="bioSave">' + T.t('zapisz') + '</button></div>', tab: null };
  };
  Ph.screens.rozliczenia = function () {
    const rows = [['Numer konta', 'PL •• •••• •••• •••• •••• 4821'], ['PESEL', '•••••••••12'], [T.t('urz_d_skarbowy'), T.t('us_demo_r_dmie_cie')], ['Adres do korespondencji', T.t('ul_przyk_adowa_5_12_miasto_demo')]];
    const h = '<h1 class="ph-big serif">' + T.t('dane_rozliczeniowe') + '</h1><div class="note v" style="display:flex;gap:8px">' + ic('lock') + '<span>' + T.t('te_dane_widz_tylko_kadry_i_ksi_gowo_pe_ne') + '</span></div><div>' + rows.map((r) => '<div class="irow" style="flex-direction:column;gap:2px"><span class="mut" style="font-size:13px">' + r[0] + '</span><span class="tn">' + r[1] + '</span></div>').join('') + '</div><button type="button" class="btn l w" data-a="phToast" data-v="' + T.t('zmian_danych_potwierdzisz_kodem_sms_kadry') + '">' + ic('edit') + ' ' + T.t('zmie_dane') + '</button>';
    return { html: Ph.bar('app/profil', T.t('profil'), '') + Ph.body('billing', h), tab: null };
  };
  Ph.screens.zgody = function () {
    const S = T.S;
    const fixed = (t, s) => '<div class="opt"><span style="flex:1;display:flex;flex-direction:column;gap:2px"><b>' + t + '</b><span class="mut" style="font-size:13px">' + s + '</span></span><span class="b ok">' + ic('check') + ' zaakceptowano</span></div>';
    const h = '<h1 class="ph-big serif">' + T.t('zgody') + '</h1>' + fixed('Regulamin aplikacji', T.t('wymagany_2_wrze_nia_2024')) + fixed(T.t('polityka_prywatno_ci'), T.t('wymagana_2_wrze_nia_2024'))
      + '<div class="opt"><span style="flex:1;display:flex;flex-direction:column;gap:2px"><b>' + T.t('informacje_o_nowych_funkcjach') + '</b><span class="mut" style="font-size:13px">' + T.t('opcjonalnie_najwy_ej_raz_w_miesi_cu') + '</span></span>' + sw(S.consents.mkt, 'consent', 'mkt', 'Informacje o nowych funkcjach') + '</div>'
      + '<div class="opt"><span style="flex:1;display:flex;flex-direction:column;gap:2px"><b>' + T.t('wizyt_wka_dla_innych_instytucji') + '</b><span class="mut" style="font-size:13px">' + T.t('opcjonalnie') + '</span></span>' + sw(S.consents.share, 'consent', 'share', T.t('wizyt_wka_dla_innych_instytucji')) + '</div>'
      + '<p class="mut" style="font-size:13px;margin:0">' + T.t('wycofanie_zgody_opcjonalnej_nie_wp_ywa_na') + '</p>';
    return { html: Ph.bar('app/profil', T.t('profil'), '') + Ph.body('consents', h), tab: null };
  };
  T.A.consent = (v) => { T.S.consents[v] = !T.S.consents[v]; };

  Ph.screens.ustawienia = function () {
    const S = T.S;
    const tg = (t, s, k) => '<div class="opt"><span style="flex:1;display:flex;flex-direction:column;gap:2px"><b>' + t + '</b><span class="mut" style="font-size:13px">' + s + '</span></span>' + (k ? sw(S.prefs[k], 'pref', k, t) : '<span class="b">' + ic('lock') + ' zawsze</span>') + '</div>';
    let h = '<h1 class="ph-big serif">' + T.t('ustawienia') + '</h1><div class="fld"><span class="lbl">' + T.t('motyw') + '</span><div class="seg" role="group" aria-label="' + T.t('motyw') + '">' + [['sys', T.t('systemowy')], ['light', T.t('jasny')], ['dark', T.t('ciemny')]].map((x) => '<button type="button" class="' + (S.prefs.theme === x[0] ? 'on' : '') + '" aria-pressed="' + (S.prefs.theme === x[0]) + '" data-a="theme" data-v="' + x[0] + '" style="flex:1">' + x[1] + '</button>').join('') + '</div></div>';
    h += '<div class="fld"><span class="lbl">' + T.t('j_zyk') + '</span><div class="seg" role="group" aria-label="' + T.t('j_zyk_2') + '"><button type="button" class="' + (T.locale === 'pl' ? 'on' : '') + '" data-a="locale" data-v="pl" style="flex:1">Polski</button><button type="button" class="' + (T.locale === 'en' ? 'on' : '') + '" data-a="locale" data-v="en" style="flex:1">English</button></div></div>';
    h += '<h2 class="grp-h">' + T.t('powiadomienia') + '</h2>' + tg(T.t('zmiany_w_grafiku'), T.t('godzina_sala_odwo_anie')) + tg(T.t('komunikaty_obowi_zkowe'), T.t('od_dyrekcji_i_inspektora')) + tg(T.t('czaty'), T.t('mo_na_te_wyciszy_pojedynczy_czat'), 'chats') + tg(T.t('propozycje_anga_u'), T.t('nowe_oferty_i_umowy_do_podpisu'), 'offers');
    h += '<h2 class="grp-h">' + T.t('konto') + '</h2><div><button type="button" class="li" data-a="phToast" data-v="' + T.t('wys_ali_my_link_do_zmiany_has_a_na_tw_j_ad') + '"><span class="av">' + ic('lock') + '</span><span class="t" style="flex:1">' + T.t('zmie_has_o') + '</span>' + T.chev() + '</button><button type="button" class="li" data-a="logoutAsk"><span class="av">' + ic('logout') + '</span><span class="t" style="flex:1">' + T.t('wyloguj') + '</span>' + T.chev() + '</button><button type="button" class="li" data-a="deleteAsk"><span class="av" style="background:#FCEFE4;color:#8A3D08">' + ic('trash') + '</span><span class="t" style="flex:1;color:#8A3D08">' + T.t('usu_konto') + '</span>' + T.chev() + '</button></div>';
    return { html: Ph.bar('app/wiecej', T.t('wi_cej'), T.t('ustawienia')) + Ph.body('settings', h), tab: null };
  };
  Object.assign(T.A, {
    theme: (v) => { T.S.prefs.theme = v; if (v === 'dark') T.toast(T.t('ciemny_motyw_b_dzie_w_wersji_docelowej'), 'ph'); },
    pref: (v) => { T.S.prefs[v] = !T.S.prefs[v]; },
    logoutAsk: () => { T.S.ui.pm = { title: T.t('wylogowa_si'), text: T.t('przestaniesz_dostawa_powiadomienia_na_tym'), ok: T.t('wyloguj'), act: 'logoutDo' }; },
    logoutDo: (v, el) => { T.S.ui.pm = null; T.S.onb = 'choose'; T.go('app/start', el); },
    deleteAsk: () => { T.S.ui.pm = { title: T.t('usun_konto'), text: T.t('stracisz_dost_p_do_grafiku_czat_w_i_wiadom'), ok: T.t('usu_konto'), act: 'deleteDo', danger: true }; },
    deleteDo: () => { T.S.ui.pm = null; T.toast(T.t('wys_ano_pro_b_o_usuni_cie_konta_kadry_potw'), 'ph'); }
  });
  Ph.notes.ustawienia = T.t('zmiany_w_grafiku_i_komunikaty_obowi_zkowe');

  /* ---------- Moje joby (jeden wykonawca spoza etatu) ---------- */
  Ph.screens.joby = function () {
    const p = T.me(), gigs = T.gigsOf(p.id);
    if (!gigs.length) return { html: Ph.bar('app/wiecej', T.t('wi_cej'), T.t('moje_joby')) + Ph.body('joby0', '<div class="note">' + T.t('tu_pojawi_si_twoje_w_asne_grania_luby_gale') + '</div>'), tab: null };
    const card = (g) => Ph.gigCard(g);
    const phil = Ph.myOffers().filter((o) => ['acc', 'sign', 'signed'].includes(o.st));
    let h = '<p class="mut" style="margin:0">' + T.t('grania_poza_etatem_luby_s_z_twoim_kwartete') + '</p>';
    h += '<h2 class="grp-h">' + T.t('luby') + ' · kwartet i solo</h2>' + gigs.filter((g) => g.kind === T.t('lub')).map(card).join('');
    h += '<h2 class="grp-h">' + T.t('inny_zesp') + '</h2>' + gigs.filter((g) => g.kind === 'gala').map(card).join('');
    h += '<h2 class="grp-h">' + T.t('filharmonia') + '</h2>' + (phil.length ? phil.map((o) => '<a class="evt" href="#/app/angaz/' + o.id + '">' + Ph.dt(T.ev(o.evs[0]).d) + '<span style="flex:1;display:flex;flex-direction:column;gap:3px;align-items:flex-start"><span class="t">' + esc(o.role || T.t('doanga_2')) + '</span><span class="s">' + o.evs.map((id) => D.day(T.ev(id).d)).join(', ') + ' · ' + T.zl(o.rate) + '</span>' + T.badgeFor(o.st) + '</span>' + T.chev() + '</a>').join('') : '<p class="note">' + T.t('brak_podpisanego_doanga_u') + '</p>');
    const open = Ph.myOffers().filter((o) => o.st === 'sent');
    if (open.length) h += '<p class="mut" style="margin:0;font-size:13px">Czeka jeszcze ' + open.length + ' ' + T.t('propozycja_jest_w_propozycjach_anga_u_nie') + '</p>';
    return { html: Ph.bar('app/wiecej', T.t('wi_cej'), T.t('moje_joby')) + Ph.body('joby', h), tab: null };
  };
  Ph.screens.job = function (r) {
    const g = T.gigsOf(T.me().id).find((x) => x.id === r.arg);
    if (!g) return { html: Ph.bar('app/joby', T.t('joby'), '') + Ph.body('jobx', '<p class="note">' + T.t('nie_ma_takiego_grania') + '</p>'), tab: null };
    const wed = g.kind === T.t('lub');
    let h = '<div style="display:flex;gap:8px;flex-wrap:wrap"><span class="b v">' + (wed ? T.t('lub_2') : 'Gala') + '</span><span class="b">' + esc(g.with) + '</span></div>';
    h += '<h1 class="ph-big serif">' + esc(g.title) + '</h1><div class="mut" style="margin-top:-6px">' + esc(g.role) + '</div>';
    h += '<div>' + Ph.row('clock', g.start + '–' + g.end, D.wd(g.d) + ', ' + D.dayLong(g.d)) + Ph.row('pin', esc(g.place), '') + Ph.row('users', esc(g.with), wed ? T.t('kwartet_na_ceremoni_i_twoje_solo') : T.t('grasz_w_sk_adzie_tego_zespo_u_nie_w_aurorz')) + Ph.row('coins', T.zl(g.pay) + ' brutto', T.t('ustalone_z_zespo_em')) + '</div>';
    if (g.solo) h += '<div class="note v"><b>' + T.t('solo') + '</b><br>' + esc(g.solo) + '</div>';
    if (g.set) h += '<div class="note"><b>' + (wed ? 'Kwartet' : 'Program') + '</b><br>' + esc(g.set) + '</div>';
    return { html: Ph.bar('app/joby', T.t('joby'), '') + Ph.body('job-' + g.id, h), tab: null };
  };
  Ph.notes.joby = T.t('jeden_wykonawca_zbiera_tu_w_asne_grania_z');
  Ph.notes.job = T.t('karta_jednego_grania_z_kim_o_kt_rej_gdzie');

  /* ---------- Angaże ---------- */
  const evList = (o) => o.evs.map((id) => T.ev(id)).filter(Boolean);
  const offerTitle = (o) => { const e = evList(o); const pr = e[0] && D.PROG[e[0].prog]; return pr && e.length > 1 ? pr.name : e[0].title; };
  const ownOffer = (id) => T.S.offers.find((o) => o.id === id && o.who === T.me().id);
  T.offerTitle = offerTitle;
  Ph.screens.angaze = function () {
    const mine = Ph.myOffers();
    const card = (o) => '<a class="evt" href="#/app/angaz/' + o.id + '">' + Ph.dt(evList(o)[0].d) + '<span style="flex:1;display:flex;flex-direction:column;gap:3px;align-items:flex-start"><span class="t">' + offerTitle(o) + '</span><span class="s">' + evList(o).map((e) => D.day(e.d)).join(', ') + ' · ' + T.zl(o.rate) + '</span>' + T.badgeFor(o.st) + '</span>' + T.chev() + '</a>';
    const grp = [[T.t('czekaj_na_twoj_odpowied'), ['sent']], ['Umowy do podpisu', ['sign']], [T.t('przyj_te'), ['acc', 'signed']], [T.t('termin_min'), ['exp']], ['Odrzucone', ['dec']]];
    let h = '';
    grp.forEach((g) => { const l = mine.filter((o) => g[1].includes(o.st)); if (l.length) h += '<h2 class="grp-h">' + g[0] + '</h2>' + l.map(card).join(''); });
    if (!h) h = '<div class="note">' + T.t('na_razie_nie_masz_propozycji_gdy_instytucj') + '</div>';
    if (mine.some((o) => o.st === 'signed')) h += '<div class="note">' + T.t('podpisane_umowy_zostaj_w_tym_archiwum_tak') + '</div>';
    h += '<p class="mut" style="margin:0;font-size:13px">' + T.t('propozycja_odpowied_i_umowa_s_w_jednym_mie') + '</p>';
    return { html: (T.isFreelancer(T.me()) ? Ph.head(T.t('anga_e'), T.t('propozycje_i_umowy'), Ph.bell()) : Ph.bar('app/wiecej', T.t('wi_cej'), T.t('propozycje_anga_u'))) + Ph.body('offers', h), tab: T.isFreelancer(T.me()) ? 'angaze' : null };
  };
  Ph.notes.angaze = T.t('propozycje_anga_u_pogrupowane_wed_ug_tego');

  Ph.screens.angaz = function (r) {
    const o = ownOffer(r.arg);
    if (!o) return { html: Ph.bar('app/angaze', T.t('anga_e'), '') + Ph.body('o', '<p class="note">' + T.t('brak_propozycji') + '</p>'), tab: null };
    const evs = evList(o), p = D.person(o.who);
    let h = '<div style="display:flex;gap:8px;flex-wrap:wrap">' + T.badgeFor(o.st) + '<span class="b">' + T.t('od_piotr_wrona_inspektor') + '</span></div><h1 class="ph-big serif">' + offerTitle(o) + '</h1><div class="mut" style="margin-top:-6px">' + (o.role || D.sec(o.sec).name) + ' · Filharmonia Demo</div>';
    h += '<div>' + evs.map((e) => Ph.row(e.kind === 'wyjazd' ? 'bus' : e.kind === 'koncert' ? 'music' : 'clock', e.title + ', ' + D.wd(e.d) + ' ' + D.day(e.d), T.evTime(e) + ' · ' + D.HALLS[e.hall].name)).join('') + Ph.row('coins', T.zl(o.rate) + T.t('brutto_za_ca_o'), (D.FLAGS.diety && evs.some((e) => e.kind === 'wyjazd') ? T.t('dieta_za_wyjazd_wed_ug_regulaminu') : '') + T.t('umowa_o_dzie_o')) + (o.st === 'sent' ? Ph.row('clock', T.t('odpowiedz_do_spacja') + D.fmtDue(o.due), T.t('potem_propozycja')) : '') + '</div>';
    let foot = '';
    if (o.st === 'sent') foot = '<button type="button" class="btn w" data-a="offerAcc" data-v="' + o.id + '">' + T.t('przyjmuj') + '</button><button type="button" class="btn g w" style="margin-top:6px" data-a="phSheet" data-v="decline">' + T.t('odrzucam') + '</button>';
    else if (o.st === 'acc') h += '<div class="note v" style="display:flex;gap:8px">' + ic('clock') + '<span>' + T.t('przyj_te_kadry_przygotowuj_umow_z_szablonu') + '</span></div>';
    else if (o.st === 'sign') {
      const tplName = o.contractName || (D.CONTRACTS.find((c) => c.id === o.tpl) || D.CONTRACTS[0]).name;
      const signedOk = T.S.ui.signOfferId === o.id;
      h += '<div class="card" style="padding:16px;display:flex;flex-direction:column;gap:8px;font-size:14px;line-height:1.55;background:#FAF8F8"><b style="font-size:15px">' + esc(tplName) + ' nr FD/2026/12/0' + (40 + T.S.offers.indexOf(o)) + '</b>' + (o.contractText ? '<span style="white-space:pre-wrap">' + esc(o.contractText) + '</span>' : '<span>' + T.t('zawarta_9_grudnia_2026_r_mi_dzy_filharmoni') + ' <b>' + p.n + '</b>.</span><span><b>§ 1.</b> ' + T.t('wykonawca_wykona_parti') + ' ' + (o.role || D.sec(o.sec).name) + ' w wydarzeniach: ' + evs.map((e) => e.title + ' (' + D.day(e.d) + ')').join(', ') + '.</span><span><b>§ 2.</b> Wynagrodzenie: ' + T.zl(o.rate) + ' ' + T.t('brutto_p_atne_w_ci_gu_14_dni_od_wykonania') + '</span><span><b>§ 3.</b> ' + T.t('godziny_pr_b_i_zbi_rek_wykonawca_dostaje_w') + '</span>') + '<span class="mut" style="font-size:12px">' + T.t('tre_pochodzi_ze_snapshotu_umowy') + '</span></div>';
      h += '<button type="button" class="opt" style="width:100%;text-align:left" role="checkbox" aria-checked="' + !!signedOk + '" data-a="signTick" data-v="' + o.id + '"><span class="chk' + (signedOk ? ' on' : '') + '">' + (signedOk ? ic('check') : '') + '</span><span style="flex:1;font-size:15px">' + T.t('przeczyta_em_am_umow_i_j_akceptuj') + '</span></button>';
      foot = '<button type="button" class="btn w" data-a="offerSign" data-v="' + o.id + '"' + (signedOk ? '' : ' disabled') + '>' + ic('sign') + ' ' + T.t('podpisuj_umow') + '</button>';
    } else if (o.st === 'exp') h += '<div class="note">' + T.t('termin_min_propozycja_trafi_a_do_kolejnej') + '</div>';
    else if (o.st === 'signed') {
      h += '<div class="note ok" style="display:flex;gap:8px">' + ic('check') + '<span>' + T.t('umowa_podpisana_pdf_zostaje_na_koncie_tak') + '</span></div>';
      foot = '<a class="btn w" href="#/app/grafik">' + T.t('zobacz_w_grafiku') + '</a><button type="button" class="btn g w" style="margin-top:6px" data-a="phToast" data-v="' + T.t('pobrano_umow_pdf') + '">' + ic('download') + ' ' + T.t('pobierz_umow') + '</button>';
    } else if (o.st === 'dec') h += '<div class="note">' + T.t('propozycja_odrzucona_inspektor_dosta_infor') + '</div>';
    return { html: Ph.bar('app/angaze', T.t('anga_e'), '') + Ph.body('o-' + o.id, h) + (foot ? '<div class="ph-foot">' + foot + '</div>' : ''), tab: null };
  };
  Ph.sheets.decline = () => '<h2 style="margin:0;font-size:19px">' + T.t('dlaczego_odrzucasz') + '</h2><p class="mut" style="margin:0;font-size:14px">' + T.t('inspektor_zobaczy_pow_d_to_pomaga_w_kolejn') + '</p>' + [T.t('termin_mi_nie_pasuje'), 'Stawka jest za niska', 'Za daleko', T.t('inny_pow_d')].map((x) => '<button type="button" class="btn l w" data-a="offerDec" data-v="' + x + '">' + x + '</button>').join('');
  Object.assign(T.A, {
    offerAcc: (v) => {
      const o = ownOffer(v);
      if (!o || !T.setOfferSt(o, 'acc')) { T.toast(T.t('tej_propozycji_nie_da_si_teraz_przyj'), 'ph'); return; }
      T.S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: D.person(o.who).n, what: T.t('przyj_cie_propozycji_anga_u_w_aplikacji'), diff: offerTitle(o) + ', ' + T.zl(o.rate), obj: T.t('obsada') });
      T.officeTask({ key: 'umowa-' + o.id, roles: ['kadry'], title: 'Umowa do przygotowania: ' + D.person(o.who).n, s: offerTitle(o) + ' · ' + T.zl(o.rate), act: 'oTab', v: 'offers', cta: T.t('anga_e_i_umowy') });
      T.toast(T.t('przyj_te_kadry_przygotuj_umow_i_wy_l_j_do'), 'ph');
      if (T.scenHook) T.scenHook('offerAcc', o);
    },
    offerDec: (v) => {
      const r = T.here(document.querySelector('[data-frame="phone"]') ? { frame: 'phone' } : null);
      const o = r.arg ? ownOffer(r.arg) : Ph.myOffers().find((x) => x.st === 'sent');
      if (!o || !T.setOfferSt(o, 'dec')) { T.S.ui.ps = null; T.toast(T.t('tej_propozycji_nie_da_si_odrzuci'), 'ph'); return; }
      o.decWhy = v;
      T.S.ui.ps = null;
      T.toast(T.t('odrzucone_inspektor_zobaczy_pow_d') + v.toLowerCase() + '.', 'ph');
    },
    signTick: (v) => {
      const id = v || (T.here({}).arg);
      T.S.ui.signOfferId = T.S.ui.signOfferId === id ? '' : id;
    },
    offerSign: (v) => {
      const o = ownOffer(v);
      if (!o || o.st !== 'sign' || T.S.ui.signOfferId !== o.id) { T.toast(T.t('najpierw_potwierd_przeczytanie_tej_umowy'), 'ph'); return; }
      if (!T.setOfferSt(o, 'signed')) { T.toast(T.t('tej_umowy_nie_da_si_podpisa'), 'ph'); return; }
      T.S.ui.signOfferId = '';
      T.closeTasks((t) => t.key === 'umowa-' + o.id || t.key === 'podpis-' + o.id);
      T.S.hist.unshift({ at: T.t('dzi_2') + D.NOW, who: D.person(o.who).n, what: 'Podpis umowy w aplikacji', diff: offerTitle(o), obj: 'Umowy' });
      T.toast(T.t('umowa_podpisana_kadry_widz_status_w_obsadz'), 'ph');
      if (T.scenHook) T.scenHook('offerSign', o);
    }
  });
  Ph.notes.angaz = T.t('jeden_w_tek_od_propozycji_do_podpisanej_um');

  /* ---------- Moja sekcja (kierownik) ---------- */
  Ph.screens.sekcja = function (r) {
    const S = T.S, p = T.me();
    if (!p.lead) return { html: Ph.bar('app/wiecej', T.t('wi_cej'), '') + Ph.body('sec-no', '<div class="note">' + T.t('ten_ekran_widzi_kierownik_sekcji') + '</div><button type="button" class="btn w" data-a="persona" data-v="kierownik">' + T.t('poka_jako_magdalena_gil') + '</button>'), tab: null };
    const evs = S.ev.filter((e) => e.d >= D.TODAY && (T.isTutti(e) || (e.sections || []).includes(p.sec)));
    const sel = T.ev(S.ui.sev || r.arg) || T.ev('e3');
    const c = T.cast(sel, p.sec);
    const members = D.PEOPLE.filter((x) => x.sec === p.sec);
    let h = '<p class="mut" style="margin:0;font-size:14px">' + T.t('obsada_i_nieobecno_ci_przychodz_z_biura_po') + '</p>';
    h += '<div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:2px" role="group" aria-label="' + T.t('wydarzenie') + '">' + evs.map((e) => '<button type="button" class="chip' + (e.id === sel.id ? ' on' : '') + '" aria-pressed="' + (e.id === sel.id) + '" data-a="sev" data-v="' + e.id + '" style="flex:none">' + D.day(e.d) + ' · ' + (e.kind === 'koncert' || e.kind === 'wyjazd' ? 'koncert' : e.kind === 'gen' ? 'generalna' : T.t('pr_ba_2')) + '</button>').join('') + '</div>';
    h += '<div class="card" style="padding:16px;display:flex;flex-direction:column;gap:8px"><span class="mut" style="font-size:13px">' + D.wd(sel.d) + ', ' + D.day(sel.d) + ' · ' + T.evTime(sel) + '</span><b style="font-size:18px">' + sel.title + '</b><div><b class="serif tn" style="font-size:28px">' + Math.min(c.have, c.need) + '/' + c.need + '</b><br><span class="mut" style="font-size:13px">' + T.t('obsada_2') + '</span></div>'
      + (c.gap ? '<div class="note wn">' + T.t('brakuje_spacja') + c.gap + ' ' + (c.gap === 1 ? 'osoby' : T.t('os_b_2')) + '.</div>' : '') + '</div>';
    h += '<h2 class="grp-h">' + T.t('sk_ad_na_to_wydarzenie') + '</h2><div>' + members.map((x) => {
      const ab = T.absentOn(x.id, sel.d);
      const st = ab ? '<span class="b">' + T.t('nieobecno_5') + '</span>' : '<span class="b ok">' + T.t('gra') + '</span>';
      return '<div class="li" style="min-height:52px"><span class="av r">' + D.ini(x.n) + '</span><span style="flex:1;display:flex;flex-direction:column"><span style="font-size:15px">' + x.n + (x.id === p.id ? ' (Ty)' : '') + '</span><span class="mut" style="font-size:12px">' + x.pos + ' · pulpit ' + x.pul + '</span></span>' + st + '</div>';
    }).join('') + c.extra.map((o) => '<div class="li" style="min-height:52px"><span class="av r">' + D.ini(D.person(o.who).n) + '</span><span style="flex:1;display:flex;flex-direction:column"><span style="font-size:15px">' + D.person(o.who).n + '</span><span class="mut" style="font-size:12px">' + T.t('zast_pstwo_spoza_etatu') + '</span></span><span class="b v">' + T.t('anga_2') + '</span></div>').join('') + '</div>';
    h += '<p class="mut" style="margin:0;font-size:13px">' + T.t('przy_nieobecno_ci_widzisz_sam_termin_rodza') + '</p>';
    h += '<h2 class="grp-h">' + T.t('rozsadzenie_pulpit_w') + '</h2><p class="mut" style="margin:-6px 0 0;font-size:13px">' + T.t('stuknij_dwie_osoby_eby_zamieni_je_miejscam') + '</p><div style="display:grid;grid-template-columns:28px 1fr 1fr;gap:6px;align-items:center">';
    for (let i = 0; i < 5; i++) {
      h += '<span class="mut tn" style="font-size:13px;text-align:center">' + (i + 1) + '</span>' + [0, 1].map((j) => { const id = S.seats[i * 2 + j], on = S.seatSel === i * 2 + j; return '<button type="button" class="chip" style="justify-content:flex-start;border-radius:10px;min-height:40px;' + (on ? 'border-color:#5A1730;background:#F5ECEF' : '') + '" data-a="seat" data-v="' + (i * 2 + j) + '" aria-pressed="' + on + '">' + D.person(id).n + '</button>'; }).join('');
    }
    h += '</div>';
    const sa = S.abs.filter((a) => a.sec === p.sec && a.st !== 'anul' && a.t >= D.TODAY);
    h += '<h2 class="grp-h">' + T.t('nieobecno_ci_w_sekcji') + '</h2>' + (sa.length ? '<div>' + sa.map((a) => '<div class="li" style="min-height:52px"><span style="flex:1;display:flex;flex-direction:column"><span style="font-size:15px">' + D.person(a.who).n + '</span><span class="mut" style="font-size:12px">' + D.range(a.f, a.t) + ' · ' + T.t('rodzaj_widz_kadry_2') + '</span></span>' + T.badgeFor(a.st) + '</div>').join('') + '</div>' : '<p class="note">' + T.t('brak_zg_osze') + '</p>');
    return { html: Ph.bar('app/wiecej', T.t('wi_cej'), T.t('moja_sekcja_dot') + D.sec(p.sec).name) + Ph.body('sec', h), tab: null };
  };
  Object.assign(T.A, {
    sev: (v) => { T.S.ui.sev = v; },
    seat: (v) => { const S = T.S, i = +v; if (S.seatSel == null) { S.seatSel = i; return; } if (S.seatSel !== i) { const t = S.seats[i]; S.seats[i] = S.seats[S.seatSel]; S.seats[S.seatSel] = t; T.toast(T.t('zamienione_sekcja_zobaczy_nowe_pulpity_w_s'), 'ph'); } S.seatSel = null; }
  });
  Ph.notes.sekcja = T.t('widok_kierownika_sekcji_obsada_na_wybrane');
})();
