/* Musician app (phone): shell, tab bar, overlays, Grafik, event detail, notifications, onboarding. */
(function () {
  const T = window.T, D = T.D, esc = T.esc, ic = T.ic;
  const Ph = T.Ph = { screens: {}, sheets: {}, notes: {} };
  T.me = () => D.PERS[T.S.who];

  /* ---------- small builders ---------- */
  Ph.head = (title, sub, right) => '<div class="ph-head"><div><h1 class="serif">' + title + '</h1>' + (sub ? '<div class="ph-sub">' + sub + '</div>' : '') + '</div><div style="display:flex;gap:2px">' + (right || '') + '</div></div>';
  Ph.bar = (href, label, title, right) => '<div class="ph-bar"><a class="back" href="#/' + href + '">' + ic('back') + '<span>' + label + '</span></a><span class="ttl">' + (title || '') + '</span>' + (right || '') + '</div>';
  Ph.body = (key, html, extra) => '<div class="ph-body" data-sk="ph:' + key + '"' + (extra || '') + '>' + html + '</div>';
  Ph.bell = function () {
    const n = Ph.notifs().filter((x) => !x.read).length;
    return '<a class="ib" href="#/app/powiadomienia" aria-label="' + T.t('powiadomienia') + (n ? ', ' + n + ' ' + T.t('nowe') : '') + '">' + ic('bell') + (n ? '<span class="dot"></span>' : '') + '</a>';
  };
  Ph.row = (icon, main, sub) => '<div class="irow">' + ic(icon) + '<div style="display:flex;flex-direction:column;gap:2px"><span>' + main + '</span>' + (sub ? '<span class="mut" style="font-size:13px">' + sub + '</span>' : '') + '</div></div>';
  Ph.dt = (d, muted) => '<div class="dt"' + (muted ? ' style="background:#EFEAEB;color:#6E6166"' : '') + '><b>' + (d > 31 ? d - 31 : d) + '</b><small>' + D.wds(d) + (d > 31 ? (T.locale === 'en' ? ' Jan' : ' sty') : '') + '</small></div>';

  /* ---------- counters ---------- */
  Ph.ensureChats = function () {
    const S = T.S;
    D.SECTIONS.forEach((s) => {
      if (!S.chat.list.some((c) => c.id === s.id)) {
        const n = D.PEOPLE.filter((p) => p.sec === s.id).length;
        S.chat.list.push({ id: s.id, name: s.name, kind: 'sec', meta: n + T.t('os_b_czat_sekcji'), count: n, unread: 0, rule: T.t('czat_sekcji_tworzy_si_sam_ze_sk_adu_gdy_kt') });
      }
      if (!S.chat.msgs[s.id]) S.chat.msgs[s.id] = [];
    });
  };
  Ph.canChat = function (c, p) {
    p = p || T.me();
    if (!c || !p) return false;
    if (c.kind === 'dm' || c.kind === 'grp') {
      if (Array.isArray(c.people)) return c.people.indexOf(p.id) >= 0;
      return c.id === 'dm' && p.id === 'anna.nowak';
    }
    if (c.kind === 'sec') return !!p.etat && c.id === p.sec;
    if (c.kind === 'orch') return !!p.etat && (p.cat === 'wyk' || !!p.sec);
    if (c.kind === 'ev') return !!(c.ev && T.ev(c.ev) && T.plays(p, T.ev(c.ev)));
    return false;
  };
  Ph.channels = function () {
    Ph.ensureChats();
    const p = T.me();
    return T.S.chat.list.filter((c) => Ph.canChat(c, p));
  };
  Ph.chatUnread = function () {
    const p = T.me();
    const ch = Ph.channels().reduce((a, c) => a + (T.S.chat.read[p.id + ':' + c.id] ? 0 : c.unread || 0), 0);
    return ch + T.newsFor(p).filter((k) => k.mand).length;
  };
  Ph.canEvent = (e, p) => !!(e && (p || T.me()) && ((p || T.me()).office || T.plays(p || T.me(), e)));
  Ph.canWriteChat = function (c, p) {
    p = p || T.me();
    if (!Ph.canChat(c, p)) return false;
    if (!c.ro) return true;
    return !!(p.office || ['piotr.wrona', 'barbara.zielinska'].includes(p.id));
  };
  Ph.canTour = function (p) {
    p = p || T.me();
    if (!p) return false;
    if (p.office) return true;
    if (p.etat) return T.onTour(p);
    const acc = T.tourAccess(p);
    return !!(acc && acc.active);
  };
  Ph.myOffers = () => T.S.offers.filter((o) => o.who === T.me().id);
  Ph.jobsFor = function () {
    const p = T.me(), d = D.person(p.id);
    const instr = p.type === T.t('konferansjer') ? [T.t('konferansjer')] : p.type === T.t('dyrygent') ? [T.t('dyrygent')] : (d.instr || (p.sec ? [D.sec(p.sec).name.split(' ')[0]] : ['Skrzypce']));
    return T.S.jobs.filter((j) => instr.some((i) => j.instr.toLowerCase().startsWith(i.toLowerCase().slice(0, 5))));
  };
  Ph.jobsNew = () => (T.me().cat === 'wyk' ? Ph.jobsFor().filter((j) => !j.apps.includes(T.me().id) && !T.S.ui['jseen' + j.id]).length : 0);
  Ph.offersOpen = () => Ph.myOffers().filter((o) => o.st === 'sent' || o.st === 'sign').length;
  Ph.notifs = function () {
    const p = T.me();
    return T.S.notif.filter((n) => T.hears(p, n.to)).map((n) => Object.assign({}, n, { read: n.read || !!T.S.nread[p.id + ':' + n.id] }));
  };

  /* ---------- tab bar and overlays ---------- */
  Ph.home = function (p) {
    p = p || T.me();
    return T.isFreelancer(p) ? 'dzis' : 'grafik';
  };
  Ph.tabbar = function (active) {
    const p = T.me();
    const bar = (tabs, five) => '<nav class="tabbar' + (five ? ' t5' : '') + '" aria-label="' + T.t('g_wne_zak_adki') + '">' + tabs.map((t) => '<a href="#/' + t[3] + '"' + (t[0] === active ? ' class="on" aria-current="page"' : '') + '><i>' + ic(t[2]) + '</i><span>' + t[1] + '</span>' + (t[4] ? '<em class="cnt" aria-label="' + t[4] + ' nowe">' + t[4] + '</em>' : '') + '</a>').join('') + '</nav>';
    if (T.isFreelancer(p)) {
      return bar([
        ['dzis', T.t('dzi_3'), 'cal', 'app/dzis', 0],
        ['angaze', T.t('anga_e'), 'briefcase', 'app/angaze', Ph.offersOpen()],
        ['dostepnosc', T.t('dost_pno'), 'calx', 'app/dostepnosc', 0],
        ['profil', T.t('profil'), 'user', 'app/profil', 0]
      ]);
    }
    if (p.office) {
      const gaps = T.Pn ? T.Pn.gapEvents().length : 0;
      return bar([['grafik', T.t('grafik'), 'cal', 'app/grafik', 0], ['inspektor', T.t('inspektor'), 'alert', 'app/braki', gaps], ['czat', T.t('czat'), 'chat', 'app/czat', 0], ['nieobecnosci', T.t('nieobecno_ci'), 'calx', 'app/nieobecnosci', 0], ['wiecej', T.t('wi_cej'), 'menu', 'app/wiecej', 0]], true);
    }
    const chatN = Ph.chatUnread();
    const tabs = [['grafik', T.t('grafik'), 'cal', 'app/grafik', 0]];
    if (p.lead) tabs.push(['sklady', T.t('sk_ady'), 'users', 'app/sklady', 0]);
    tabs.push(['czat', T.t('czat'), 'chat', 'app/czat', chatN], ['nieobecnosci', T.t('nieobecno_ci'), 'calx', 'app/nieobecnosci', 0], ['wiecej', T.t('wi_cej'), 'menu', 'app/wiecej', 0]);
    return bar(tabs, tabs.length === 5);
  };
  Ph.overlays = function () {
    const u = T.S.ui;
    let h = '';
    if (u.ps && Ph.sheets[u.ps]) h += '<div class="overlay"><button type="button" class="shut" data-a="phClose" aria-label="' + T.t('zamknij') + '"></button><div class="sheet" role="dialog" aria-modal="true"><span class="grab"></span>' + Ph.sheets[u.ps]() + '</div></div>';
    if (u.pm) h += '<div class="overlay c"><div class="dlg" role="alertdialog" aria-modal="true" aria-labelledby="pmT"><h2 id="pmT">' + u.pm.title + '</h2><p>' + u.pm.text + '</p><div class="acts"><button type="button" class="btn g" data-a="phClose">' + T.t('anuluj') + '</button><button type="button" class="btn' + (u.pm.danger ? '" style="background:#8A3D08;border-color:#8A3D08' : '') + '" data-a="' + u.pm.act + '" data-v="' + esc(u.pm.v || '') + '">' + u.pm.ok + '</button></div></div></div>';
    if (u.pt) h += '<div class="toast" role="status">' + u.pt + '</div>';
    if (u.push) h += '<a class="push" href="#/' + u.push.href + '" data-a="pushOpen"><span class="av">T</span><span style="display:flex;flex-direction:column;gap:1px;flex:1"><span style="display:flex;justify-content:space-between"><b>' + u.push.title + '</b><span style="font-size:12px;color:#6E6166">' + T.t('teraz') + '</span></span><span>' + u.push.text + '</span></span></a>';
    return h;
  };
  Object.assign(T.A, {
    phSheet: (v) => { T.S.ui.ps = v; },
    phClose: () => { T.S.ui.ps = null; T.S.ui.pm = null; },
    pushOpen: () => { T.S.ui.push = null; },
    persona: (v) => { T.S.who = v; T.S.inst = 'fd'; T.S.ui.ps = null; T.S.ui.pm = null; },
    personaIf: (v) => { if (T.S.who !== v) { T.S.who = v; T.S.ui.ps = null; T.S.ui.pm = null; } }
  });

  /* ---------- the phone ---------- */
  Ph.render = function (ctx) {
    const r = T.here(ctx);
    const home = Ph.home();
    let name = r.screen || home;
    if (!Ph.screens[name]) name = home;
    const out = Ph.screens[name](r, ctx || {});
    const hasBack = out.html.startsWith('<div class="ph-bar"');
    return '<div class="phone"><div class="scr">' + (out.noSafe || hasBack ? '' : '<div class="safe"></div>') + out.html + (out.tab ? Ph.tabbar(out.tab) : '') + Ph.overlays() + '</div></div>';
  };

  /* ---------- Grafik ---------- */
  function evCard(e) {
    const p = T.me();
    const leg = T.legByEv(e.id);
    const hall = D.HALLS[e.hall] ? T.copy(D.HALLS[e.hall].name) : '';
    if (!T.plays(p, e)) return '<div class="evt off">' + Ph.dt(e.d, true) + '<div style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="t" style="font-size:15px;font-weight:500">' + T.t('wydarzenie_instytucji') + '</span><span class="s">' + T.evTime(e) + ' · ' + T.t('nie_grasz') + '</span></div></div>';
    const abs = T.absentOn(p.id, e.d);
    let badge = '';
    if (e.change && !T.S.ack[p.id + ':' + e.id]) badge = '<span class="b wn">' + ic('clock') + ' ' + (e.change.plan ? T.t('zmiana_planu_trasy') : T.t('zmiana_godziny')) + '</span>';
    else if (abs) badge = '<span class="b">' + T.t('zg_oszona_nieobecno') + '</span>';
    const off = T.offerFor(p.id, e.id, ['acc', 'sign', 'signed']);
    if (off && !badge) badge = off.st === 'signed' ? '<span class="b ok">' + T.t('anga_umowa_podpisana') + '</span>' : '<span class="b v">' + T.t('anga_umowa_w_toku') + '</span>';
    return '<a class="evt' + (abs ? ' abs' : '') + '" href="#/app/wydarzenie/' + e.id + '">' + Ph.dt(e.d) + '<span style="flex:1;display:flex;flex-direction:column;gap:3px;align-items:flex-start"><span class="t">' + T.copy(e.title) + '</span><span class="s">' + T.evTime(e) + ' · ' + hall + '</span>' + badge + '</span>' + T.chev() + '</a>';
  }
  Ph.evCard = evCard;
  Ph.gigCard = function (g) {
    const tag = g.kind === T.t('lub') ? T.t('lub_3') + g.with + ' i solo' : 'Gala · ' + g.with;
    return '<a class="evt" href="#/app/job/' + g.id + '">' + Ph.dt(g.d) + '<span style="flex:1;display:flex;flex-direction:column;gap:3px;align-items:flex-start"><span class="t">' + esc(g.title) + '</span><span class="s">' + g.start + '–' + g.end + ' · ' + esc(g.place) + '</span><span class="b v">' + esc(tag) + '</span></span>' + T.chev() + '</a>';
  };

  Ph.screens.dzis = function () {
    const p = T.me();
    if (!T.isFreelancer(p)) return Ph.screens.grafik({ screen: 'grafik' }, {});
    const offers = Ph.myOffers ? Ph.myOffers() : (T.S.offers || []).filter((o) => o.who === p.id);
    const upcoming = offers.filter((o) => ['acc', 'sign', 'signed'].includes(o.st)).map((o) => T.ev((o.evs || [])[0])).filter((e) => e && e.d >= D.TODAY).sort((a, b) => a.d - b.d);
    const pending = offers.filter((o) => o.st === 'sent');
    const contracts = offers.filter((o) => o.st === 'sign');
    const next = upcoming[0];
    const first = (p.n || '').split(' ')[0];
    let h = '<span class="mut" style="font-size:13px;font-weight:600">' + D.wd(D.TODAY) + ', ' + D.dayLong(D.TODAY) + '</span>'
      + '<h1 class="ph-big serif">' + T.t('dzie_dobry_2') + ' ' + esc(first) + '</h1>'
      + '<div style="display:flex;gap:8px">'
      + '<a class="card" href="#/app/angaze" style="flex:1;padding:12px;text-decoration:none;color:#1E1519"><b class="serif tn" style="font-size:24px">' + upcoming.length + '</b><br><span class="mut" style="font-size:12px">' + T.t('potwierdzone') + '</span></a>'
      + '<a class="card" href="#/app/angaze" style="flex:1;padding:12px;text-decoration:none;color:#1E1519"><b class="serif tn" style="font-size:24px">' + pending.length + '</b><br><span class="mut" style="font-size:12px">' + T.t('do_odpowiedzi') + '</span></a>'
      + '<a class="card" href="#/app/angaze" style="flex:1;padding:12px;text-decoration:none;color:#1E1519"><b class="serif tn" style="font-size:24px">' + contracts.length + '</b><br><span class="mut" style="font-size:12px">' + T.t('umowy') + '</span></a></div>';
    if (!next) h += '<div class="note">' + (pending.length ? T.t('masz_propozycje_czekaj_ce_na_odpowied') : T.t('gdy_organizator_wy_le_propozycj_anga_u_zob')) + '</div>';
    else h += '<a class="today" href="#/app/wydarzenie/' + next.id + '"><span class="b" style="background:rgba(255,255,255,.16);color:#FFFFFF">' + T.t('najbli_szy_koncert') + '</span><span class="serif" style="font-size:26px;line-height:1.15">' + next.title + '</span><span style="font-size:15px;color:#F5E9EC">' + T.evTime(next) + ' · ' + D.HALLS[next.hall].name + '</span></a>';
    if (contracts.length) h += '<h2 class="grp-h">' + T.t('umowy_do_podpisu') + '</h2>' + contracts.map((o) => '<a class="evt" href="#/app/angaz/' + o.id + '">' + Ph.dt(T.ev(o.evs[0]).d) + '<span style="flex:1"><span class="t">' + esc(T.offerTitle ? T.offerTitle(o) : o.role || 'Umowa') + '</span></span>' + T.chev() + '</a>').join('');
    if (pending.length) h += '<h2 class="grp-h">' + T.t('czekaj_na_twoj_odpowied') + '</h2>' + pending.slice(0, 3).map((o) => '<a class="evt" href="#/app/angaz/' + o.id + '">' + Ph.dt(T.ev(o.evs[0]).d) + '<span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="t">' + esc(T.offerTitle ? T.offerTitle(o) : o.role || 'Propozycja') + '</span><span class="s">' + T.zl(o.rate) + '</span></span>' + T.chev() + '</a>').join('');
    if (upcoming.length > 1) h += '<h2 class="grp-h">' + T.t('kolejne_koncerty') + '</h2>' + upcoming.slice(1, 5).map(Ph.evCard).join('');
    return { html: Ph.head(T.t('dzi_3'), p.n, Ph.bell()) + Ph.body('dzis', h), tab: 'dzis' };
  };
  Ph.notes.dzis = T.t('wykonawca_spoza_etatu_startuje_od_dzi_najb');

  Ph.screens.grafik = function (r, ctx) {
    const S = T.S, g = S.g, p = T.me(), filt = (g.by && g.by[p.id]) || 'moje';
    if (p.cat === 'tech' && Ph.screens['tech-grafik']) return Ph.screens['tech-grafik'](r, ctx);
    if ((T.S.inst || 'fd') === 'tj' && p.id === 'tomasz.jaworek') return { html: Ph.head(T.t('zesp'), 'Tomasz Jaworek') + Ph.body('team', T.instBar(p) + '<h1 class="ph-big serif">' + T.t('zespol_tomasza_jaworka') + '</h1><p class="mut" style="margin:0;line-height:1.5">' + T.t('to_druga_instytucja_tego_konta_grafik_filharmoni') + '</p><a class="btn w" href="#/future/manager">' + T.t('otw_rz_panel_zespo_u') + '</a>'), tab: 'grafik' };
    const sub = 'Filharmonia Demo · ' + (p.sec ? D.sec(p.sec).name : p.etat ? p.type.toLowerCase() : T.t('wsp_praca'));
    const head = Ph.head(T.t('grafik'), sub, '<button type="button" class="ib" data-a="phSheet" data-v="cal" aria-label="' + T.t('grafik_w_twoim_kalendarzu') + '">' + ic('calplus') + '</button>' + Ph.bell());
    const ctrl = '<div style="flex:none;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:0 16px 10px">'
      + '<div class="seg" role="group" aria-label="' + T.t('widok_grafiku') + '"><button type="button" class="' + (g.view === 'list' ? 'on' : '') + '" aria-pressed="' + (g.view === 'list') + '" data-a="gView" data-v="list">' + T.t('lista') + '</button><button type="button" class="' + (g.view === 'cal' ? 'on' : '') + '" aria-pressed="' + (g.view === 'cal') + '" data-a="gView" data-v="cal">' + T.t('kalendarz') + '</button></div>'
      + (p.etat ? '<button type="button" class="chip' + (filt === 'moje' ? ' on' : '') + '" aria-pressed="' + (filt === 'moje') + '" data-a="gFilter">' + (filt === 'moje' ? ic('check') + ' ' : '') + T.t('tylko_moje') + '</button>' : '') + '</div>';
    const evs = S.ev.filter((e) => e.d >= D.TODAY).sort((a, b) => a.d - b.d || a.start.localeCompare(b.start));
    const vis = evs.filter((e) => filt === 'all' || T.plays(p, e));
    const tr0 = T.tour();
    const legs = T.onTour(p) && tr0 ? (tr0.legs || []).filter((l) => !l.ev) : [];
    const legCard = (l) => '<a class="evt" href="#/app/trasa">' + Ph.dt(l.d) + '<span style="flex:1;display:flex;flex-direction:column;gap:3px;align-items:flex-start"><span class="t">' + esc(l.title) + '</span><span class="s">' + T.t('wyjazd_spacja') + esc(l.depart) + T.t('przyjazd_ok') + esc(l.arrive) + '</span><span class="b v">' + T.t('trasa_dot') + esc(tr0.name) + '</span></span>' + T.chev() + '</a>';
    const mix = (a, b, skip) => vis.filter((e) => e.d >= a && e.d <= b && !(skip && e.id === skip)).map((e) => ({ d: e.d, start: e.start, html: evCard(e) })).concat(legs.filter((l) => l.d >= a && l.d <= b).map((l) => ({ d: l.d, start: l.depart, html: legCard(l) }))).sort((x, y) => x.d - y.d || String(x.start).localeCompare(String(y.start)));
    let body = '';
    if (g.view === 'list') {
      if (!vis.length && !legs.length) {
        body = '<div style="margin:auto 0;display:flex;flex-direction:column;align-items:center;gap:12px;text-align:center;padding:24px 12px">' + '<span class="av" style="width:64px;height:64px;border-radius:20px">' + ic('cal') + '</span><h2 class="serif" style="margin:0;font-size:24px">' + T.t('na_razie_pusto') + '</h2><p class="mut" style="margin:0">' + T.t('gdy_przyjmiesz_propozycj_anga_u_wydarzenia') + '</p><a class="btn l" href="#/app/angaze">' + T.t('zobacz_propozycje_anga_u') + '</a></div>';
      } else {
        const today = vis.find((e) => e.d === D.TODAY && T.plays(p, e));
        if (today) {
          body += '<a class="today" href="#/app/wydarzenie/' + today.id + '"><span style="display:flex;justify-content:space-between;align-items:center"><span class="b" style="background:rgba(255,255,255,.16);color:#FFFFFF">' + T.t('dzi_3') + T.t('za_48_min') + '</span><span style="font-size:13px;color:#F2DDE3">' + T.t('roda_9_gru') + '</span></span><span class="serif" style="font-size:26px;line-height:1.15">' + T.copy(today.title) + '</span><span style="font-size:15px;color:#F5E9EC">' + T.evTime(today) + ' · ' + T.copy(D.HALLS[today.hall].name) + '</span><span style="font-size:14px;color:#F2DDE3">' + [D.PROG[today.prog] && D.PROG[today.prog].name, p.type === T.t('dyrygent') ? T.t('prowadzisz_pr_b') : T.seatBit(p)].filter(Boolean).join(' · ') + '</span></a>';
        }
        const groups = [[T.t('ten_tydzie'), 10, 13], [T.t('przysz_y_tydzie'), 14, 20], [T.t('koniec_grudnia'), 21, 31], [T.t('stycze'), 32, 50]];
        groups.forEach(([label, a, b]) => {
          const list = mix(a, b, today && today.id);
          if (list.length) body += '<h2 class="grp-h">' + label + '</h2>' + list.map((x) => x.html).join('');
        });
        if (filt === 'all') body += '<p class="mut" style="margin:4px 0 0;font-size:13px">' + T.t('wydarzenia_w_kt_rych_nie_grasz_s_wyszarzon') + '</p>';
        if (S.p.pl.published && S.p.pl.publishedSnap) {
          const mine = S.p.pl.publishedSnap.filter((x) => (x.personIds || []).includes(p.id));
          if (mine.length) {
            body += '<h2 class="grp-h">' + T.t('sezon_2027_28') + '</h2>' + mine.map((x) => {
              const bits = String(x.date || '').split(' ');
              return '<div class="evt" style="cursor:default"><div class="dt"><b style="font-size:13px">' + esc(bits[0] || '') + '</b><small>' + esc(bits.slice(1).join(' ')) + '</small></div><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="t">' + esc(x.title) + '</span><span class="s">' + ((x.occurrences || []).length ? (x.occurrences.length - 1) + T.t('pr_b_koncert') : T.t('w_twoim_sk_adzie')) + '</span></span><span class="b ok">' + T.t('opublikowany_2') + '</span></div>';
            }).join('');
          }
        }
      }
    } else {
      const month = g.month ? 1 : 0;
      const off = month ? 4 : 1;
      const base = month ? 31 : 0;
      const sel = g.day;
      let cells = '';
      for (let i = 0; i < off; i++) cells += '<span class="e"></span>';
      for (let n = 1; n <= 31; n++) {
        const d = base + n;
        const dayEv = S.ev.filter((e) => e.d === d);
        const mine = dayEv.some((e) => T.plays(p, e)) || legs.some((l) => l.d === d);
        const abs = T.absentOn(p.id, d);
        const cls = [abs ? 'x' : mine ? 'm' : dayEv.length ? 'o' : '', d === D.TODAY ? 'td' : '', d === sel ? 'sel' : ''].join(' ');
        cells += '<button type="button" class="' + cls + '" data-a="gDay" data-v="' + d + '" aria-label="' + D.dayLong(d) + (mine ? ', ' + T.t('grasz') : dayEv.length ? ', ' + T.t('inne_wydarzenia') : '') + (abs ? T.t('nieobecno_2') : '') + '"' + (d === sel ? ' aria-pressed="true"' : '') + '>' + n + '</button>';
      }
      const dayList = mix(sel, sel);
      body = '<div style="display:flex;justify-content:space-between;align-items:center"><h2 class="serif" style="margin:0;font-size:24px">' + (month ? T.t('stycze_2027') : T.t('grudzie_2026')) + '</h2><div style="display:flex"><button type="button" class="ib" data-a="gCalMonth" data-v="0" aria-label="' + T.t('grudzie_2') + '"' + (month ? '' : ' disabled style="opacity:.3"') + '>' + ic('back') + '</button><button type="button" class="ib" data-a="gCalMonth" data-v="1" aria-label="' + T.t('stycze_2') + '"' + (month ? ' disabled style="opacity:.3"' : '') + '>' + ic('chev') + '</button></div></div>'
        + '<div class="cal">' + (T.locale === 'en' ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd']).map((w) => '<span class="wd">' + w + '</span>').join('') + cells + '</div>'
        + '<div class="leg" style="justify-content:center"><span><i style="--c:#5A1730"></i>' + T.t('grasz') + '</span><span><i style="--c:#DCD2D5"></i>' + T.t('inne_wydarzenia') + '</span><span><i style="--c:#EBDCE1"></i>' + T.t('nieobecno_5') + '</span><span><i style="--c:#1E1519;background:#FFFFFF;border:2px solid #1E1519"></i>' + T.t('dzi_3') + '</span></div>'
        + '<h2 class="grp-h">' + D.wd(sel) + ', ' + D.dayLong(sel) + '</h2>' + (dayList.length ? dayList.map((x) => x.html).join('') : '<p class="note">' + T.t('tego_dnia_nic_nie_ma_w_grafiku') + '</p>');
    }
    const acc = T.tourAccess(p);
    if (acc) body = '<div class="note">' + T.t('anga_podpisany') + ' ' + esc(acc.name) + '. ' + T.t('aplikacja_dzia_a_do') + ' <b>' + D.dayLong(acc.until) + '</b>, ' + T.t('do_ko_ca_dnia_po_ostatnim_koncercie') + '</div>' + body;
    return { html: head + ctrl + Ph.body('grafik-' + g.view, body), tab: 'grafik' };
  };
  Object.assign(T.A, {
    gView: (v) => { T.S.g.view = v; },
    gFilter: () => { const id = T.me().id, g = T.S.g; g.by = g.by || {}; const cur = g.by[id] || 'moje'; g.by[id] = cur === 'moje' ? 'all' : 'moje'; },
    gDay: (v) => { T.S.g.day = +v; },
    gCalMonth: (v) => {
      const m = +v;
      T.S.g.month = m;
      if (m === 1 && T.S.g.day <= 31) T.S.g.day = 38;
      if (m === 0 && T.S.g.day > 31) T.S.g.day = D.TODAY;
    },
    nutyGet: (v) => { T.S.filesGot = T.S.filesGot || {}; T.S.filesGot[v] = true; T.toast(T.t('pobrano_colon') + v + '.', 'ph'); }
  });
  Ph.notes.grafik = T.t('grafik_pokazuje_pr_by_i_koncerty_plakietki');

  Ph.sheets.cal = () => {
    return '<h2 style="margin:0;font-size:19px">' + T.t('grafik_w_twoim_kalendarzu') + '</h2><p class="mut" style="margin:0;font-size:14px;line-height:1.5">' + T.t('apple_i_sekretny_link_tylko_odbieraj_grafi') + '</p>'
      + '<button type="button" class="btn l w" data-a="calAdd" data-v="Apple">' + ic('calplus') + ' ' + T.t('dodaj_do_kalendarza_apple') + '</button>'
      + '<button type="button" class="btn g w" data-a="calModal" data-v="copy">' + ic('copy') + ' ' + T.t('skopiuj_sekretny_link') + '</button>'
      + '<button type="button" class="btn g w" data-a="calModal" data-v="regen">' + ic('refresh') + ' ' + T.t('wygeneruj_nowy_link') + '</button>'
      + '<p class="note" style="margin:0">' + T.t('link_jest_prywatny_i_jednokierunkowy_kto_g') + '</p>'
      + '<div class="note">' + T.etap(2) + ' ' + T.t('dwukierunkowa_synchronizacja_z_kalendarzem') + '</div>';
  };
  Object.assign(T.A, {
    gcalOn: () => {
      const p = T.me();
      T.S.gcal = { personId: p.id, email: (p.id || 'konto') + '@gmail.com', twoWay: true, at: T.t('dzi_2') + D.NOW, busy: [{ id: 'g1', d: 11, start: '16:00', end: '17:00', title: 'Lekcja prywatna' }] };
      T.toast(T.t('kalendarz_google_po_czony_lekcja_11_grudni'), 'ph');
    },
    gcalOff: () => { T.S.gcal = null; T.toast(T.t('kalendarz_google_od_czony_zaj_to_z_google'), 'ph'); },
    calAdd: (v) => { T.S.ui.ps = null; T.toast(T.t('kalendarz_spacja') + v + T.t('dosta_subskrypcj_nowe_wydarzenia_pojawi_s'), 'ph'); },
    calModal: (v) => {
      T.S.ui.ps = null;
      T.S.ui.pm = v === 'copy'
        ? { title: T.t('skopiowa_sekretny_link'), text: T.t('ka_dy_kto_ma_ten_link_zobaczy_tw_j_grafik'), ok: T.t('skopiuj'), act: 'calDone', v: 'copy' }
        : { title: T.t('wygenerowa_nowy_link'), text: T.t('stary_link_przestanie_dzia_a_kalendarze_do'), ok: T.t('wygeneruj'), act: 'calDone', v: 'regen', danger: true };
    },
    calDone: (v) => { T.S.ui.pm = null; T.toast(v === 'copy' ? T.t('link_skopiowany') : T.t('nowy_link_gotowy_stary_ju_nie_dzia_a'), 'ph'); }
  });

  /* ---------- event detail ---------- */
  Ph.screens.wydarzenie = function (r, ctx) {
    const S = T.S, p = T.me();
    const e = T.ev(r.arg);
    if (!Ph.canEvent(e, p)) return { html: Ph.bar('app/grafik', T.t('grafik'), '') + Ph.body('noev', '<p class="note">' + T.t('nie_ma_takiego_wydarzenia_w_twoim_grafiku') + '</p>'), tab: null };
    if (p.cat === 'tech' && Ph.screens['tech-ev']) return Ph.screens['tech-ev'](r, ctx);
    const k = T.kind(e), hall = D.HALLS[e.hall], prog = D.PROG[e.prog];
    const key = p.id + ':' + e.id;
    const chatId = e.chat || (p.etat ? 'orch' : null);
    const right = chatId ? '<a class="ib" href="#/app/rozmowa/' + chatId + '" aria-label="' + T.t('czat_wydarzenia') + '">' + ic('chat') + '</a>' : '';
    let h = '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="b" style="background:' + k.cb + ';color:' + k.c + '">' + k.label + '</span><span class="mut" style="font-size:14px">' + D.wd(e.d) + ', ' + D.dayLong(e.d) + '</span></div>'
      + '<h1 class="ph-big serif">' + T.copy(e.title) + '</h1>' + (prog && e.title !== prog.name ? '<div class="mut" style="margin-top:-6px">' + prog.name + '</div>' : '');
    if (e.change && !S.ack[key]) {
      h += e.change.plan
        ? '<div class="note wn" style="display:flex;flex-direction:column;gap:8px"><b style="display:flex;gap:6px;align-items:center">' + ic('clock') + ' Zmiana planu trasy</b><span>' + esc(e.change.text || '') + T.t('zapisa') + esc(e.change.by) + ', ' + esc(e.change.at) + '.</span><button type="button" class="btn sm" style="align-self:flex-start;background:#8A3D08;border-color:#8A3D08" data-a="evAck" data-v="' + key + '">' + T.t('widz_zmian') + '</button></div>'
        : '<div class="note wn" style="display:flex;flex-direction:column;gap:8px"><b style="display:flex;gap:6px;align-items:center">' + ic('clock') + ' Zmiana godziny</b><span>Teraz <b>' + e.start + '–' + e.end + '</b>, ' + T.t('by_o_3') + ' ' + e.was + T.t('zmieni') + e.change.by + ', ' + e.change.at + T.t('pow_d') + e.change.why + '.</span><button type="button" class="btn sm" style="align-self:flex-start;background:#8A3D08;border-color:#8A3D08" data-a="evAck" data-v="' + key + '">' + T.t('widz_zmian') + '</button></div>';
    } else if (e.change) {
      h += '<div class="note ok" style="display:flex;gap:8px;align-items:center">' + ic('check') + '<span>' + (e.change.plan ? 'Zmiana planu trasy' : 'Zmiana godziny') + ' ' + T.t('przyj_ta_do_wiadomo_ci_biuro_to_widzi') + '</span></div>';
    }
    const abs = T.absentOn(p.id, e.d);
    if (abs) h += '<div class="note" style="display:flex;gap:8px;align-items:flex-start">' + ic('calx') + '<span>' + T.t('masz_zg_oszon_nieobecno_w_tym_terminie') + D.range(abs.f, abs.t) + '). ' + T.t('inspektor_wie_e_trzeba_uzupe_ni_obsad') + '</span></div>';
    const leg = T.legByEv(e.id);
    const clock = T.tourClock(leg).map((bit) => Ph.row('clock', esc(bit.at || '—'), esc(bit.text))).join('');
    h += '<div>' + Ph.row('clock', T.evTime(e) + (e.meet ? T.t('zbi_rka') + e.meet : ''), e.change && !e.change.plan ? T.t('by_o') + e.was : (e.kind === 'koncert' || e.kind === 'wyjazd' ? T.t('koniec_oko_o') + e.end : ''))
      + Ph.row('pin', hall.name, hall.addr + (hall.ext ? '' : ' · <button type="button" class="btn g sm" style="min-height:28px;padding:0 6px" data-a="phToast" data-v="' + T.t('otwieramy_nawigacj_do_ul_orkiestrowej_1') + '">' + T.t('nawiguj') + '</button>'))
      + (e.bus ? Ph.row('bus', T.t('dojazd'), e.bus) : '')
      + clock
      + (e.tour && T.tour() ? '<a class="evt" href="#/app/trasa"><span class="av">' + ic('bus') + '</span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="t">' + esc(T.tour().name) + '</span><span class="s">Plan dnia z grafiku · ' + D.range(T.tour().from, T.tour().to) + '</span></span>' + T.chev() + '</a>' : '')
      + (e.dress ? Ph.row('shirt', e.dress) : '')
      + (p.type === T.t('dyrygent') ? Ph.row('music', T.t('prowadzisz'), (prog && prog.ensembles && prog.ensembles.length ? prog.ensembles.join(', ') : T.t('zesp_z_programu')))
        : p.type === T.t('konferansjer') ? Ph.row('megaphone', T.t('prowadzenie_koncertu'), T.t('wej_cie_na_scen_o') + e.start)
        : p.etat ? Ph.row('users', e.sections ? D.sec(e.sections[0]).name : T.t('orkiestra_w_pe_nym_sk_adzie'), T.seatBit(p) ? 'Ty: ' + T.seatBit(p) : '') : Ph.row('briefcase', T.t('anga') + (T.offerFor(p.id, e.id) ? D.sec(T.offerFor(p.id, e.id).sec).name : ''), 'Miejsce i pulpit poda kierownik sekcji'))
      + '</div>';
    if (prog && ((prog.ensembles && prog.ensembles.length) || (prog.hosts && prog.hosts.length) || (prog.soloists && prog.soloists.length))) {
      h += '<h2 style="margin:6px 0 0;font-size:16px">' + T.t('sk_ad') + '</h2><div class="card" style="padding:14px;display:flex;flex-direction:column;gap:10px">'
        + (prog.ensembles && prog.ensembles.length ? '<div><span class="mut" style="font-size:13px">' + T.t('zespo_y') + '</span><br><b>' + esc(prog.ensembles.join(', ')) + '</b></div>' : '')
        + (prog.hosts && prog.hosts.length ? '<div><span class="mut" style="font-size:13px">' + T.t('konferansjerzy') + '</span><br><b>' + esc(prog.hosts.join(', ')) + '</b></div>' : '')
        + (prog.soloists && prog.soloists.length ? '<div><span class="mut" style="font-size:13px">' + T.t('soli_ci') + '</span><br><b>' + esc(prog.soloists.join(', ')) + '</b></div>' : '')
        + '</div>';
    }
    if (p.lead && T.isTutti(e)) {
      const c = T.cast(e, p.sec);
      h += '<a class="evt" href="#/app/sekcja/' + e.id + '"><span class="av">' + ic('users') + '</span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="t">' + T.t('twoja_sekcja_colon') + Math.min(c.have, c.need) + '/' + c.need + '</span><span class="s">' + (c.gap ? T.t('brakuje_spacja') + c.gap + T.t('os_b') : T.t('obsada_kompletna')) + '</span></span>' + T.chev() + '</a>';
    }
    if (prog) h += '<div style="display:flex;flex-direction:column;gap:6px"><h2 style="margin:6px 0 0;font-size:16px">' + T.t('program') + '</h2>' + prog.items.map((it) => '<div style="display:flex;flex-direction:column;padding:8px 0;border-bottom:1px solid #F0EAEC"><span class="mut" style="font-size:13px">' + it[0] + '</span><span>' + it[1] + '</span></div>').join('') + '<span class="mut" style="font-size:13px">' + T.t('dyryguje_spacja') + prog.cond + '</span></div>';
    const files = prog ? D.filesFor(p, e.prog) : [];
    const chamberParts = T.F && T.F.phoneParts ? T.F.phoneParts(p) : [];
    if (files.length || chamberParts.length) h += '<div style="display:flex;flex-direction:column;gap:8px"><h2 style="margin:6px 0 0;font-size:16px">' + (p.type === T.t('konferansjer') ? T.t('twoje_materia_y') : p.type === T.t('dyrygent') ? T.t('partytury') : T.t('twoje_nuty')) + '</h2>' + files.map((f) => { const got = T.S.filesGot && T.S.filesGot[f[0]]; return '<button type="button" class="opt" style="text-align:left;width:100%" data-a="nutyGet" data-v="' + esc(f[0]) + '"><span class="av" style="width:36px;height:36px;border-radius:10px' + (f[1] === 'imslp' ? ';background:#E8EEF6;color:#2F4F7A' : '') + '">' + ic(got ? 'check' : 'file') + '</span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span style="font-size:14px;font-weight:600">' + esc(f[0]) + '</span><span class="mut" style="font-size:12px">' + (got ? T.t('pobrano_dot') : '') + f[2] + ' · ' + D.SRC[f[1]] + (f[1] === 'imslp' ? ' · Petrucci / IMSLP' : '') + '</span></span>' + ic(got ? 'check' : 'download') + '</button>'; }).join('') + chamberParts.map((s) => { const part = T.F.myVoice(p, s) || s.voices[0]; const label = s.title + ' · ' + part.name; const got = T.S.filesGot && T.S.filesGot[label]; return '<button type="button" class="opt" style="text-align:left;width:100%" data-a="nutyGet" data-v="' + esc(label) + '"><span class="av" style="width:36px;height:36px;border-radius:10px">' + ic(got ? 'check' : 'file') + '</span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span style="font-size:14px;font-weight:600">' + esc(label) + '</span><span class="mut" style="font-size:12px">' + (got ? T.t('pobrano_dot') : '') + esc(part.note) + ' · ' + D.SRC.ai + '</span></span>' + ic(got ? 'check' : 'download') + '</button>'; }).join('') + (files.some((f) => f[1] === 'imslp') ? '<p class="mut" style="margin:0;font-size:12px">' + T.t('utwory_z_domeny_publicznej_pobieramy_z_pet') + '</p>' : '') + '</div>';
    if (e.note) h += '<div class="note v"><b>' + T.t('od_inspektora') + '</b><br>' + e.note + '</div>';
    if (p.office) {
      h += '<h2 style="margin:6px 0 0;font-size:16px">' + T.t('zaplecze') + ' ' + T.etap(2) + '</h2><div class="note">' + T.t('rider_techniczny_i_gotowo_sceny_s_p_niejsz') + '</div>';
    }
    let foot = '';
    if (T.plays(p, e) && !abs && p.etat) {
      foot = '<a class="btn g w" href="#/app/nieobecnosc-nowa/' + e.id + '">' + T.t('nie_mog_by') + '</a>';
    }
    return { html: Ph.bar('app/grafik', T.t('grafik'), '', right) + Ph.body('ev-' + e.id, h) + (foot ? '<div class="ph-foot">' + foot + '</div>' : ''), tab: null };
  };
  Object.assign(T.A, {
    evAck: (v) => {
      const bits = String(v).split(':'), e = T.ev(bits.slice(1).join(':'));
      if (bits[0] !== T.me().id || !Ph.canEvent(e)) { T.toast(T.t('to_wydarzenie_nie_jest_dost_pne_na_tym_kon'), 'ph'); return; }
      T.S.ack[v] = true; T.toast(T.t('dzi_kujemy_inspektor_widzi_e_zmiana_do_cie'), 'ph');
    },
    evConf: (v) => {
      const bits = String(v).split(':'), e = T.ev(bits.slice(1).join(':'));
      if (bits[0] !== T.me().id || !Ph.canEvent(e)) { T.toast(T.t('to_wydarzenie_nie_jest_dost_pne_na_tym_kon'), 'ph'); return; }
      T.S.conf[v] = !T.S.conf[v]; if (T.S.conf[v]) T.toast(T.t('obecno_potwierdzona'), 'ph');
    },
    phToast: (v) => { T.toast(v, 'ph'); }
  });
  Ph.notes.wydarzenie = T.t('karta_wydarzenia_godzina_sala_str_j_progra');

  Ph.screens.trasa = function () {
    const p = T.me(), tr = T.tour();
    if (p.office && p.plays === false) return { html: Ph.bar('app/wiecej', T.t('wi_cej'), '') + Ph.body('trasa-deny', '<p class="note">' + T.t('trasa_jest_w_widoku_muzyka_inspektor_bez_roli_mu') + '</p>'), tab: null };
    if (!tr) return { html: Ph.bar('app/grafik', T.t('grafik'), '') + Ph.body('trasa', '<p class="note">' + T.t('brak_trasy') + '</p>'), tab: null };
    if (!Ph.canTour(p) && !T.playsAsMusician(p)) return { html: Ph.bar('app/grafik', T.t('grafik'), '') + Ph.body('trasa-deny', '<p class="note">' + T.t('plan_dnia_jest_dost_pny_dla_obsady_z_aktyw') + '</p>'), tab: null };
    const items = [];
    (tr.legs || []).forEach((leg) => {
      if (leg.ev) {
        const e = T.ev(leg.ev);
        if (e) items.push({ at: e.start, title: e.title, loc: D.HALLS[e.hall] ? D.HALLS[e.hall].name : '', d: e.d, ev: e.id });
      } else if (leg.depart) {
        items.push({ at: leg.depart, title: leg.title, loc: '', d: leg.d });
      }
    });
    let h = '<h1 class="ph-big serif">' + T.t('plan_trasy') + '</h1>'
      + '<p class="mut" style="margin:0">' + T.t('plan_dnia_pochodzi_z_grafiku_hotel_i_przer') + '</p>';
    h += '<h2 class="grp-h">' + T.t('plan_dnia') + '</h2>';
    h += items.length ? items.map((it) => '<div class="card" style="padding:14px;display:flex;flex-direction:column;gap:4px"><span class="mut" style="font-size:13px">' + D.dayLong(it.d) + '</span><b>' + esc(it.at || '—') + ' · ' + esc(it.title) + (it.loc ? ' · ' + esc(it.loc) : '') + '</b>' + (it.ev ? '<a class="btn l sm" style="align-self:flex-start" href="#/app/wydarzenie/' + it.ev + '">' + T.t('karta_wydarzenia') + '</a>' : '') + '</div>').join('') : '<div class="note">' + T.t('otw_rz_koncert_w_grafiku_eby_wczyta_plan_d') + '</div>';
    const preview = (tr.legs || []).filter((l) => l.hotel || (l.pause && l.pause.on));
    if (preview.length) {
      h += '<h2 class="grp-h">' + T.t('podgl_d_hotelu_i_przerwy') + '</h2><p class="mut" style="margin:0;font-size:13px">' + T.t('to_podgl_d_na_telefonie_osobnego_api_hotel') + '</p>';
      h += preview.map((leg) => '<div class="note">' + D.day(leg.d) + (leg.hotel ? ' · hotel: ' + esc(leg.hotel) : '') + (leg.pause && leg.pause.on ? ' · przerwa ' + esc(leg.pause.min) + ' min o ' + esc(leg.pause.at) : '') + '</div>').join('');
    }
    return { html: Ph.bar('app/grafik', T.t('grafik'), '') + Ph.body('trasa', h), tab: null };
  };
  Object.assign(T.A, { tourSelf: () => {
    if (!Ph.canTour(T.me()) || !T.onTour(T.me())) { T.toast(T.t('zg_oszenie_jazdy_jest_tylko_dla_obsady_tra'), 'ph'); return; }
    const id = T.me().id; T.S.tourOwn = T.S.tourOwn || {}; T.S.tourOwn[id] = !T.S.tourOwn[id];
    T.toast(T.S.tourOwn[id] ? T.t('zaznaczone_jedziesz_w_asnym_samochodem_biu') : T.t('wracasz_na_list_autokaru'), 'ph');
  } });
  Ph.notes.trasa = T.t('telefon_pokazuje_plan_dnia_z_grafiku_hotel');

  /* ---------- notifications ---------- */
  Ph.screens.powiadomienia = function () {
    const list = Ph.notifs().slice().reverse();
    const unread = list.filter((n) => !n.read).length;
    let h = '<div style="display:flex;justify-content:space-between;align-items:center"><span class="mut" style="font-size:14px">' + (unread ? unread + T.t('nowe_unread') : T.t('wszystko_przeczytane')) + '</span>' + (unread ? '<button type="button" class="btn g sm" data-a="nAll">' + T.t('oznacz_wszystkie') + '</button>' : '') + '</div>';
    h += list.length ? list.map((n) => '<a class="li" href="#/' + n.href + '" data-a="nRead" data-v="' + n.id + '" style="align-items:flex-start' + (n.read ? '' : ';background:#FBF5F7;border-radius:12px;padding-left:10px;padding-right:10px') + '"><span class="av" style="width:40px;height:40px;border-radius:12px">' + ic(n.ic) + '</span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span style="display:flex;justify-content:space-between;gap:8px"><b style="font-size:15px">' + n.title + '</b><span class="mut nw" style="font-size:12px">' + n.time + '</span></span><span style="font-size:14px;color:#4A3D42;line-height:1.4">' + n.text + '</span></span>' + (n.read ? '' : '<span class="sr">' + T.t('nieprzeczytane') + '</span>') + '</a>').join('') : '<p class="note">' + T.t('brak_powiadomie') + '</p>';
    h += '<p class="mut" style="font-size:13px;margin:4px 0 0">' + T.t('ka_de_powiadomienie_otwiera_dok_adnie_to_m') + '</p>';
    return { html: Ph.bar('app/grafik', T.t('wr'), T.t('powiadomienia')) + Ph.body('notif', h), tab: null };
  };
  Object.assign(T.A, {
    nRead: (v) => { T.S.nread[T.me().id + ':' + v] = true; },
    nAll: () => { Ph.notifs().forEach((n) => { T.S.nread[T.me().id + ':' + n.id] = true; }); }
  });
  Ph.notes.powiadomienia = T.t('centrum_powiadomie_zbiera_to_co_przysz_o_p');

  /* ---------- onboarding ---------- */
  /* Paths: invitation (account exists or not), self sign-up, login. Each path is a list of step keys. */
  const PATHS = { inviteNew: ['invite', 'pass', 'cons', 'push', 'done'], inviteHas: ['invite', 'login-inv', 'push', 'done'], self: ['self', 'code', 'pass', 'cons', 'push', 'done'], login: ['login'] };
  Ph.onbPath = () => { const o = T.S.onbData; return o.path === 'invite' ? (o.has ? PATHS.inviteHas : PATHS.inviteNew) : PATHS[o.path] || PATHS.login; };
  Ph.screens.start = function () {
    const S = T.S, o = S.onbData;
    if (typeof S.onb !== 'string') S.onb = 'choose';
    const step = S.onb, path = Ph.onbPath(), idx = path.indexOf(step);
    const dots = step === 'choose' || o.path === 'login' ? '' : '<div style="display:flex;gap:6px;justify-content:center" aria-label="Krok ' + (idx + 1) + ' z ' + path.length + '">' + path.map((x, i) => '<span style="width:' + (i === idx ? 22 : 8) + 'px;height:8px;border-radius:999px;background:' + (i <= idx ? '#5A1730' : '#E2D8DB') + '"></span>').join('') + '</div>';
    const next = path[idx + 1] || 'done';
    const self = o.path === 'self';
    let h = '', foot = '';
    if (step === 'choose') {
      h = '<div style="margin:auto 0;display:flex;flex-direction:column;gap:18px;align-items:flex-start">'
        + '<span style="color:#5A1730">' + T.logo(56) + '</span>'
        + '<h1 class="ph-big serif" style="font-size:38px">Tutti</h1>'
        + '<p style="margin:0;color:#4A3D42;font-size:16px;line-height:1.55">' + T.t('grafik_nuty_czaty_i_anga_e_dla_wykonawc_w') + '</p></div>';
      foot = '<button type="button" class="btn w" data-a="onbGo" data-v="invite">' + ic('mail') + ' ' + T.t('mam_zaproszenie') + '</button>'
        + '<button type="button" class="btn l w" style="margin-top:8px" data-a="onbGo" data-v="self">' + T.t('za_konto_samodzielnie') + '</button>'
        + '<button type="button" class="btn g w" style="margin-top:4px" data-a="onbGo" data-v="login">' + T.t('mam_konto_zaloguj_si') + '</button>'
        + '<a href="#/app/mail" style="display:block;text-align:center;margin-top:10px;font-size:14px">' + T.t('zobacz_przyk_adowy_mail') + '</a>';
    } else if (step === 'invite') {
      h = '<div style="display:flex;flex-direction:column;gap:16px;align-items:flex-start">'
        + '<span class="av" style="width:56px;height:56px;border-radius:18px">' + ic('music') + '</span>'
        + '<h1 class="ph-big serif" style="font-size:32px">' + T.t('filharmonia_demo_zaprasza_ci_do_tutti') + '</h1>'
        + '<p style="margin:0;color:#4A3D42;font-size:15px;line-height:1.55">' + T.t('zaproszenie_wys_a_a') + ' ' + esc(o.invite ? o.invite.from : 'Joanna Lis') + (o.invite ? '' : T.t('z_kadr')) + ' na adres <b>' + esc(o.mail) + '</b>. ' + T.t('przysz_o') + ' ' + (o.has ? T.t('pushem_bo_masz_ju_aplikacj') : T.t('mailem_z_linkiem')) + '.</p>'
        + '<div class="note" style="width:100%">' + ic('users') + ' ' + esc(o.invite ? o.invite.place : 'Skrzypce I · tutti · pulpit 3') + (o.invite && o.invite.placeNote ? '<br><span class="mut">' + esc(o.invite.placeNote) + '</span>' : '') + '</div>'
        + '<div class="note ' + (o.has ? 'ok' : 'v') + '" style="width:100%;display:flex;gap:8px">' + ic(o.has ? 'check' : 'info') + '<span><b>' + T.t('sprawdzili_my_adres') + '</b> ' + (o.has ? T.t('masz_ju_konto_tutti_zaloguj_si_a_filharmon') : T.t('nie_ma_jeszcze_konta_z_tym_adresem_ustawis')) + '</span></div>'
        + (o.invite ? '<a href="#/app/mail" style="font-size:14px">' + T.t('zobacz_mail_z_kt_rego_przyszed_ten_link') + '</a>' : '')
        + '<div class="fld" style="width:100%"><span class="lbl">' + T.t('w_demo_symuluj_wynik_sprawdzenia') + '</span><div class="seg"><button type="button" class="' + (o.has ? '' : 'on') + '" style="flex:1" data-a="onbHas" data-v="0">' + T.t('brak_konta') + '</button><button type="button" class="' + (o.has ? 'on' : '') + '" style="flex:1" data-a="onbHas" data-v="1">' + T.t('konto_istnieje') + '</button></div></div></div>';
      foot = '<button type="button" class="btn w" data-a="onb" data-v="' + next + '">' + (o.has ? T.t('zaloguj_i_przyjmij') : T.t('przyjmuj_zaproszenie')) + '</button>';
    } else if (step === 'login-inv' || step === 'login') {
      const ok = /.+@.+\..+/.test(o.mail) && o.lpass.length >= 4;
      h = '<h1 class="ph-big serif">' + T.t('zaloguj_si') + '</h1>' + (step === 'login-inv' ? '<p class="mut" style="margin:-4px 0 0">' + T.t('po_zalogowaniu_filharmonia_demo_pojawi_si') + '</p>' : '')
        + '<div class="fld"><label for="ol1">' + T.t('e_mail') + '</label><input id="ol1" class="in" type="email" data-m="onbData.mail" data-live value="' + esc(o.mail) + '"></div>'
        + '<div class="fld"><label for="ol2">' + T.t('has_o') + '</label><input id="ol2" class="in" type="password" data-m="onbData.lpass" data-live value="' + esc(o.lpass) + '"></div>'
        + '<button type="button" class="btn g sm" style="align-self:flex-start" data-a="onbLFill">' + T.t('wpisz_przyk_adowe_dane') + '</button>'
        + '<button type="button" class="btn g sm" style="align-self:flex-start" data-a="phToast" data-v="' + T.t('link_do_zmiany_has_a_wys_any_na_tw_j_e_mai') + '">' + T.t('nie_pami_tam_has_a') + '</button>';
      foot = step === 'login' ? '<a class="btn w' + (ok ? '' : '" aria-disabled="true" style="opacity:.45;pointer-events:none') + '" href="#/app/grafik" data-a="onbEnd">' + T.t('zaloguj') + '</a>' : '<button type="button" class="btn w" data-a="onb" data-v="' + next + '"' + (ok ? '' : ' disabled') + '>' + T.t('zaloguj_i_do_cz') + '</button>';
    } else if (step === 'self') {
      h = '<h1 class="ph-big serif">' + T.t('nowe_konto') + '</h1><p class="mut" style="margin:-4px 0 0">' + T.t('bez_zaproszenia_za_o_ysz_konto_wykonawcy_p') + '</p>'
        + '<div class="fld"><label for="os1">' + T.t('adres_e_mail') + '</label><input id="os1" class="in" type="email" data-m="onbData.mail" value="' + esc(o.mail) + '"></div>'
        + '<div class="fld"><label for="osF">' + T.t('kod_instytucji_opcjonalnie') + '</label><input id="osF" class="in" data-m="onbData.facility" value="' + esc(o.facility || '') + '"></div>'
        + '<p class="mut" style="margin:0;font-size:13px">' + T.t('kod_instytucji_z_zaproszenia_albo_kod_od_b') + '</p>'
        + '<p class="note">' + T.t('je_li_pod_tym_adresem_czeka_ju_zaproszenie') + '</p>';
      foot = '<button type="button" class="btn w" data-a="onbCodeAsk"' + (/.+@.+\..+/.test(o.mail) ? '' : ' disabled') + '>' + T.t('wy_lij_kod_weryfikacyjny') + '</button>';
    } else if (step === 'code') {
      h = '<h1 class="ph-big serif">' + T.t('kod_z_e_maila') + '</h1><p class="mut" style="margin:-4px 0 0">' + T.t('kod_weryfikacyjny_wys_ali_my_na') + ' ' + esc(o.mail) + '.</p>'
        + '<div class="fld"><label for="osC">' + T.t('kod_z_wiadomo_ci_e_mail') + '</label><input id="osC" class="in" inputmode="numeric" data-m="onbData.code" data-live value="' + esc(o.code || '') + '"></div>'
        + '<button type="button" class="btn g sm" style="align-self:flex-start" data-a="onbCodeFill">' + T.t('wpisz_przyk_adowy_kod') + '</button>';
      foot = '<button type="button" class="btn w" data-a="onb" data-v="' + next + '"' + ((o.code || '').trim() ? '' : ' disabled') + '>' + T.t('dalej') + '</button>';
    } else if (step === 'pass') {
      const ok1 = o.pass.length >= 10, ok2 = /[0-9]/.test(o.pass) && /[A-ZĄĆĘŁŃÓŚŹŻ]/.test(o.pass), ok3 = o.pass && o.pass === o.pass2;
      const rule = (ok, t) => '<span style="display:flex;gap:6px;align-items:center;color:' + (ok ? '#1E6B47' : '#6E6166') + '">' + ic(ok ? 'check' : 'info') + t + '</span>';
      h = '<h1 class="ph-big serif">' + T.t('ustaw_has_o') + '</h1><p class="mut" style="margin:-4px 0 0">Konto: ' + esc(o.mail) + '</p>'
        + '<div class="fld"><label for="op1">' + T.t('has_o') + '</label><input id="op1" class="in" type="password" autocomplete="new-password" data-m="onbData.pass" data-live value="' + esc(o.pass) + '"></div>'
        + '<div class="fld"><label for="op2">' + T.t('powt_rz_has_o') + '</label><input id="op2" class="in" type="password" autocomplete="new-password" data-m="onbData.pass2" data-live value="' + esc(o.pass2) + '"></div>'
        + '<div style="display:flex;flex-direction:column;gap:6px;font-size:14px">' + rule(ok1, T.t('co_najmniej_10_znak_w')) + rule(ok2, 'Wielka litera i cyfra') + rule(ok3, T.t('oba_pola_s_takie_same')) + '</div>'
        + '<button type="button" class="btn g sm" style="align-self:flex-start" data-a="onbFill">' + T.t('wpisz_przyk_adowe_has_o') + '</button>';
      foot = '<button type="button" class="btn w" data-a="onb" data-v="' + next + '"' + (ok1 && ok2 && ok3 ? '' : ' disabled') + '>' + T.t('dalej') + '</button>';
    } else if (step === 'cons') {
      const cb = (k, t, req) => '<button type="button" class="opt" style="width:100%;text-align:left" role="checkbox" aria-checked="' + !!o[k] + '" data-a="onbCheck" data-v="' + k + '"><span class="chk' + (o[k] ? ' on' : '') + '">' + (o[k] ? ic('check') : '') + '</span><span style="flex:1;font-size:15px;line-height:1.4">' + t + (req ? ' <span class="b v">' + T.t('wymagane') + '</span>' : ' <span class="b">' + T.t('opcjonalnie') + '</span>') + '</span></button>';
      h = '<h1 class="ph-big serif">' + T.t('zgody') + '</h1><p class="mut" style="margin:-4px 0 0">' + T.t('mo_esz_je_zmieni_p_niej_w_profilu') + '</p>'
        + cb('reg', T.t('akceptuj_regulamin_aplikacji'), true)
        + cb('priv', T.t('zapozna_am_si_z_polityk_prywatno_ci'), true)
        + cb('mkt', T.t('chc_dostawa_informacje_o_nowych_funkcjach'), false)
        + '<div style="display:flex;gap:4px;flex-wrap:wrap"><button type="button" class="btn g sm" data-a="phToast" data-v="' + T.t('regulamin_otworzy_si_w_przegl_darce') + '">' + ic('file') + ' Regulamin</button><button type="button" class="btn g sm" data-a="phToast" data-v="' + T.t('polityka_prywatno_ci_otworzy_si_w_przegl_d') + '">' + ic('shield') + ' ' + T.t('polityka_prywatno_ci') + '</button></div>'
        + '<p class="note">' + (self ? T.t('tw_j_profil_widz_instytucje_dopiero_wtedy') : T.t('instytucja_przetwarza_twoje_dane_eby_plano')) + '</p>';
      foot = '<button type="button" class="btn w" data-a="onb" data-v="' + next + '"' + (o.reg && o.priv ? '' : ' disabled') + '>' + T.t('dalej') + '</button>';
    } else if (step === 'push') {
      h = '<div style="margin:auto 0;display:flex;flex-direction:column;gap:16px">'
        + '<span class="av" style="width:64px;height:64px;border-radius:20px">' + ic('bell') + '</span>'
        + '<h1 class="ph-big serif">' + T.t('powiadomienia') + '</h1>'
        + '<p style="margin:0;color:#4A3D42;line-height:1.55">' + T.t('wysy_amy_je_tylko_w_sprawach_kt_re_dotycz') + '</p>'
        + '<div style="display:flex;flex-direction:column;gap:10px">' + [['clock', 'Zmiana godziny lub sali w Twoim grafiku'], ['megaphone', T.t('komunikaty_obowi_zkowe_od_dyrekcji_i_inspe')], ['briefcase', T.t('propozycje_anga_u')], ['chat', T.t('wiadomo_ci_z_czat_w_kt_re_mo_esz_wyciszy')]].map((x) => '<div style="display:flex;gap:10px;align-items:center">' + ic(x[0]) + '<span>' + x[1] + '</span></div>').join('') + '</div></div>';
      foot = '<button type="button" class="btn w" data-a="onbPush" data-v="yes">' + T.t('w_cz_powiadomienia') + '</button><button type="button" class="btn g w" style="margin-top:6px" data-a="onbPush" data-v="no">' + T.t('nie_teraz') + '</button>';
    } else {
      const office = o.inviteKind === 'office' || o.path === 'office';
      h = '<div style="margin:auto 0;display:flex;flex-direction:column;gap:16px">'
        + '<span class="av" style="width:64px;height:64px;border-radius:20px;background:#E6F2EB;color:#14482F">' + ic('check') + '</span>'
        + '<h1 class="ph-big serif">' + T.t('wszystko_gotowe') + '</h1>'
        + '<div style="display:flex;flex-direction:column">' + (office
          ? Ph.row('briefcase', 'Konto biurowe: ' + (o.officeRole || (o.invite && o.invite.place) || 'rola'), esc(o.mail || '')) + Ph.row('shield', 'Uprawnienia panelu', T.t('zaczn_dzia_a_po_aktywacji_zaproszenia')) + Ph.row('grid', 'Panel Filharmonii Demo', 'harmonogram, obsada, komunikaty')
          : self
          ? Ph.row('user', 'Konto wykonawcy: ' + o.type.toLowerCase(), T.t('uzupe_nij_profil_zdj_cia_nagrania_youtube')) + Ph.row('briefcase', T.t('rynek_pracy'), T.t('k_3_og_oszenia_pasuj_do_twojego_profilu')) + Ph.row('mail', 'Zaproszenia od instytucji', T.t('przyjd_pushem_bo_masz_ju_konto'))
          : Ph.row('users', 'Skrzypce I, pulpit 3', 'kierownik sekcji: Magdalena Gil') + Ph.row('cal', T.t('k_11_wydarze_do_ko_ca_grudnia'), T.t('najbli_sze_dzi_10_00_pr_ba_tutti')))
          + (office ? '' : Ph.row('bell', o.push === 'yes' ? T.t('powiadomienia_w_czone') : T.t('powiadomienia_wy_czone'), o.push === 'yes' ? '' : T.t('w_czysz_je_w_ustawieniach'))) + '</div></div>';
      foot = office ? '<a class="btn w" href="#/panel/pulpit" data-a="onbEnd">' + T.t('aktywuj_i_otw_rz_panel') + '</a>'
        : self ? '<a class="btn w" href="#/app/dzis" data-a="onbEnd">' + T.t('przejd_do_dzi') + '</a><a class="btn g w" style="margin-top:6px" href="#/app/profil" data-a="onbEnd">' + T.t('uzupe_nij_profil') + '</a>'
        : '<a class="btn w" href="#/app/grafik" data-a="onbEnd">' + T.t('przejd_do_grafiku') + '</a>';
    }
    const prev = step === 'choose' ? null : idx > 0 ? path[idx - 1] : 'choose';
    const top = '<div style="flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 12px 6px">' + (prev && step !== 'done' ? '<button type="button" class="back" data-a="onb" data-v="' + prev + '">' + ic('back') + 'Wstecz</button>' : '<span style="width:44px"></span>') + dots + '<span style="width:44px"></span></div>';
    return { html: top + Ph.body('onb-' + step, h, ' style="padding:12px 24px 24px"') + '<div class="ph-foot">' + foot + '</div>', tab: null };
  };
  Object.assign(T.A, {
    onb: (v) => { T.S.onb = v; },
    onbGo: (v) => { T.S.onbData.path = v; T.S.onb = v === 'self' ? 'self' : v === 'login' ? 'login' : 'invite'; T.S.onbData.invite = null; T.S.onbData.code = ''; if (v === 'self') T.S.onbData.mail = 'nowy.wykonawca@example.org'; else T.S.onbData.mail = 'anna.nowak@example.org'; },
    onbCodeAsk: () => { T.S.onb = 'code'; T.toast(T.t('kod_weryfikacyjny_wys_ali_my_na_tw_j_e_mai'), 'ph'); },
    onbCodeFill: () => { T.S.onbData.code = '482193'; },
    onbHas: (v) => { T.S.onbData.has = v === '1'; },
    onbType: (v) => { T.S.onbData.type = v; },
    onbFill: () => { T.S.onbData.pass = 'Skrzypce2026!'; T.S.onbData.pass2 = 'Skrzypce2026!'; },
    onbLFill: () => { T.S.onbData.lpass = 'Skrzypce2026!'; },
    onbCheck: (v) => { T.S.onbData[v] = !T.S.onbData[v]; },
    onbPush: (v) => { T.S.onbData.push = v; T.S.onb = 'done'; },
    onbEnd: () => {
      const o = T.S.onbData || {};
      T.S.onb = 'choose';
      if (o.inviteKind === 'office' && o.inviteId) {
        const inv = (T.S.officeInvites || []).find((x) => x.id === o.inviteId);
        if (!inv || inv.status === 'active') { T.toast(T.t('to_zaproszenie_do_biura_jest_ju_wykorzysta'), 'ph'); return; }
        inv.status = 'active';
        T.S.officeIdentity = { id: 'oi-' + inv.id, n: inv.n, mail: inv.mail, role: inv.role, roleId: inv.roleId };
        T.S.role = inv.roleId || 'inspektor';
        T.S.who = 'inspektor';
        T.toast('Konto biurowe aktywne: ' + inv.n + ' · ' + inv.role, 'ph');
        location.hash = '#/panel/pulpit';
        return;
      }
      if (o.path === 'self') { T.S.who = 'freelancer'; T.toast(T.t('konto_utworzone_w_demo_pokazujemy_je_jako'), 'ph'); }
    },
    mailOpen: () => {
      const m = T.mails().find((x) => x.id === T.S.ui.mailSel) || T.mails()[0];
      if (!T.inviteLive(m)) { T.toast(T.t('link_wygas_po_14_dniach_popro_o_nowe_zapro'), 'ph'); return; }
      T.S.onbData = T.S.onbData || {};
      if (m.inviteKind === 'office') {
        T.S.onbData.path = 'office';
        T.S.onbData.inviteKind = 'office';
        T.S.onbData.inviteId = m.inviteId || '';
        T.S.onbData.has = !m.noAccount;
        T.S.onbData.mail = m.to;
        T.S.onbData.name = m.greet || '';
        T.S.onbData.officeRole = m.place || '';
        T.S.onbData.invite = { from: m.from, place: m.place, placeNote: m.placeNote || '', kind: 'office' };
        T.S.onb = 'done';
        T.toast(T.t('zaproszenie_do_panelu_biura') + (m.place || 'rola') + T.t('potwierd_na_ko_cu_onboardingu'), 'ph');
        return;
      }
      T.S.onbData.path = 'invite';
      T.S.onbData.inviteKind = '';
      T.S.onbData.inviteId = '';
      T.S.onbData.has = !m.noAccount;
      T.S.onbData.mail = m.to;
      T.S.onbData.invite = { from: m.from, place: m.place, placeNote: m.placeNote || '' };
      T.S.onb = 'invite';
    }
  });
  Ph.notes.start = T.t('trzy_drogi_wej_cia_zaproszenie_z_maila_alb');

  Ph.screens.mail = function () {
    const list = T.mails(), sel = list.find((m) => m.id === T.S.ui.mailSel) || list[0];
    const line = (k, v) => '<div style="display:flex;gap:8px;font-size:13px;line-height:1.4"><span class="mut" style="width:42px;flex:none">' + k + '</span><span>' + v + '</span></div>';
    const chips = list.length > 1 ? '<div style="display:flex;gap:6px;flex-wrap:wrap">' + list.map((m) => '<button type="button" class="chip' + (m.id === sel.id ? ' on' : '') + '" data-a="mailSel" data-v="' + m.id + '">' + esc(m.to.split('@')[0]) + '</button>').join('') + '</div>' : '';
    const live = T.inviteLive(sel);
    const h = '<p class="mut" style="margin:0;font-size:13px">' + (sel.id === 'laura' ? T.t('skrzynka_laury_wilk_nie_ma_konta_w_tutti_w') : T.t('ostatnio_wys_any_mail_otwiera_si_ten_sam_l')) + '</p>'
      + chips
      + '<article class="card" style="padding:16px;display:flex;flex-direction:column;gap:12px">'
      + '<h1 class="serif" style="margin:0;font-size:22px;line-height:1.25">' + esc(sel.subject) + '</h1>'
      + line(T.t('od'), '<b>' + esc(sel.from) + '</b>' + (sel.fromRole ? ', ' + esc(sel.fromRole) : '') + '<br><span class="mut">' + esc(sel.fromMail) + '</span>')
      + line(T.t('do'), esc(sel.to))
      + line('Data', esc(sel.at))
      + '<div style="height:1px;background:#F0EAEC"></div>'
      + '<p style="margin:0;font-size:15px;line-height:1.55">' + T.t('dzie_dobry_2') + ' ' + esc(sel.greet) + ',</p>'
      + '<p style="margin:0;font-size:15px;line-height:1.55">' + esc(sel.lead) + '</p>'
      + '<div class="note" style="margin:0">' + ic('users') + ' ' + esc(sel.place) + (sel.placeNote ? '<br><span class="mut">' + esc(sel.placeNote) + '</span>' : '') + '</div>'
      + (sel.noAccount ? '<p style="margin:0;font-size:15px;line-height:1.55">' + T.t('nie_masz_jeszcze_konta_pod_tym_adresem_lin') + (live ? '.' : T.t('ten_ju_wygas')) + '</p>' : '')
      + (live ? '<a class="btn w" href="#/app/start" data-a="mailOpen">' + T.t('otw_rz_zaproszenie') + '</a>' : '<p class="note" style="margin:0">' + T.t('link_wygas_po_14_dniach_popro_o_nowe_zapro') + '</p>')
      + '<p class="mut" style="margin:0;font-size:12px">' + T.t('je_li_to_nie_ty_zignoruj_t_wiadomo_wysy_a') + '</p>'
      + '</article>';
    return { html: Ph.head('Mail', T.t('przyk_adowe_zaproszenie')) + Ph.body('mail', h), tab: null };
  };
  Object.assign(T.A, { mailSel: (v) => { T.S.ui.mailSel = v; } });
  Ph.notes.mail = T.t('mail_kt_ry_dostaje_osoba_bez_konta_domy_ln');

  /* ---------- page: app area ---------- */
  const SCREENS = [
    [T.t('wej_cie'), [['start', T.t('pierwsze_uruchomienie')], ['mail', T.t('przyk_adowy_mail')]]],
    [T.t('grafik'), [['dzis', T.t('dzi_3'), 'freelancer'], ['grafik', T.t('lista_i_kalendarz')], ['trasa', T.t('plan_dnia_trasy')], ['wydarzenie/e2', T.t('pr_ba_ze_zmian_godziny')], ['wydarzenie/e3', T.t('karta_koncertu')], ['wydarzenie/tc1', T.t('koncert_na_trasie')], ['powiadomienia', T.t('powiadomienia')]]],
    [T.t('czat'), [['czat', T.t('czaty_i_komunikat_obowi_zkowy')], ['rozmowa/sk1', T.t('rozmowa_sekcji')], ['komunikaty', T.t('komunikaty')], ['nowy-czat', T.t('nowy_czat_grupowy')]]],
    [T.t('nieobecno_ci'), [['nieobecnosci', T.t('lista_zg_osze')], ['nieobecnosc-nowa', T.t('nowe_zg_oszenie')]]],
    [T.t('wi_cej'), [['wiecej', T.t('menu')], ['oplata', T.t('op_ata_za_aplikacj')], ['kontakty', T.t('kontakty')], ['profil', T.t('profil')], ['dostepnosc', T.t('dost_pno'), 'freelancer'], ['norma', T.t('norma_koncertowa')], ['joby', T.t('moje_joby_p_niejszy_etap'), 'freelancer'], ['angaze', T.t('anga_e_propozycje_anga_u')], ['ustawienia', T.t('ustawienia')]]],
    [T.t('rynek_pracy'), [['rynek-pracy', T.t('og_oszenia_p_niejszy_etap'), 'freelancer'], ['ogloszenie/j1', T.t('szczeg_y_og_oszenia_p_niejszy_etap'), 'freelancer']]],
    [T.t('kierownik_sekcji'), [['sklady', T.t('sk_ady'), 'kierownik'], ['sekcja', T.t('moja_sekcja'), 'kierownik']]],
    [T.t('inspektor_biuro_w_telefonie'), [['grafik', T.t('w_asny_grafik_gra_w_alt_wkach'), 'inspektor'], ['braki', T.t('sk_ady_filtr_brak_w'), 'inspektor'], ['szukaj', T.t('zapro_do_bazy'), 'inspektor'], ['propozycje', T.t('przyj_cia_i_odmowy'), 'inspektor'], ['nieobecnosci', T.t('moje_instytucja_urlop'), 'inspektor'], ['wiecej', T.t('wi_cej'), 'inspektor']]],
    [T.t('kierownik_brygady'), [['wydarzenie/e1', T.t('rider_p_niejszy_etap'), 'technik'], ['grafik', T.t('grafik_monta_y_p_niejszy_etap'), 'technik']]],
    [T.t('cz_onek_brygady'), [['grafik', T.t('grafik_monta_y_p_niejszy_etap'), 'brygada'], ['wydarzenie/e1', T.t('rider_p_niejszy_etap'), 'brygada']]]
  ];
  T.V.app = function () {
    const r = T.route();
    const cur = r.path.replace(/^app\/?/, '') || 'grafik';
    const scr = r.screen || 'grafik';
    if (!D.PERS[T.S.who] || D.PERS[T.S.who].hidden) T.S.who = 'muzyk';
    const vis = Object.keys(D.PERS).filter((k) => !D.PERS[k].hidden);
    const pers = ['wyk', 'biuro', 'tech'].map((c) => {
      const ks = vis.filter((k) => (D.PERS[k].cat || 'wyk') === c);
      return ks.length ? '<span class="pers-h">' + D.CATS[c].name + '</span>' + ks.map((k) => '<button type="button" class="' + (T.S.who === k ? 'on' : '') + '" aria-pressed="' + (T.S.who === k) + '" data-a="persona" data-v="' + k + '"><b>' + D.PERS[k].n + '</b><span>' + T.copy(D.PERS[k].label) + '</span></button>').join('') : '';
    }).join('');
    const list = SCREENS.map((g) => '<h2>' + g[0] + '</h2>' + g[1].map((s) => { const st = T.stageOf('app/' + s[0].split('/')[0]); return '<a href="#/app/' + s[0] + '"' + ((cur === s[0] || (s[0] === scr && !cur.includes('/'))) && (!s[2] || T.S.who === s[2]) ? ' class="on" aria-current="page"' : '') + (s[2] ? ' data-a="personaIf" data-v="' + s[2] + '"' : '') + '><span>' + s[1] + '</span>' + T.etap(st) + T.chev() + '</a>'; }).join('')).join('');
    const note = (D.PERS[T.S.who].cat === 'tech' && Ph.notes['tech-' + scr]) || (D.PERS[T.S.who].office && Ph.notes['insp-' + scr]) || Ph.notes[scr] || '';
    const mini = '<div class="mini"><label for="persSel" class="lbl">' + T.t('patrzysz_jako') + '</label><select id="persSel" class="in" data-ac="persona">' + vis.map((k) => '<option value="' + k + '"' + (T.S.who === k ? ' selected' : '') + '>' + D.PERS[k].n + ' (' + T.copy(D.PERS[k].label).toLowerCase() + ')</option>').join('') + '</select></div>';
    return '<div class="stage">'
      + '<aside class="side-info" aria-label="' + T.t('nawigacja_po_mockupie') + '"><div><span class="b v">' + T.t('aplikacja_mobilna') + '</span><h1 class="serif" style="margin-top:8px">' + T.t('aplikacja_wykonawcy') + '</h1><p class="mut" style="margin:6px 0 0;font-size:13px">' + T.t('jedna_aplikacja_dla_wykonawc_w_inspektora') + '</p></div><div class="persona" role="group" aria-label="' + T.t('perspektywa') + '">' + pers + '</div><nav class="scrlist" aria-label="' + T.t('ekrany') + '">' + list + '</nav></aside>'
      + '<div style="display:flex;flex-direction:column;gap:12px;align-items:center">' + mini + Ph.render(null) + '</div>'
      + '<aside class="side-info side-note" aria-label="Opis ekranu"><span class="b">' + T.t('dlaczego_tak') + '</span><p style="margin:0;line-height:1.6;color:#4A3D42">' + note + '</p><p class="mut" style="margin:0;font-size:13px">' + T.t('telefon_dzia_a_naprawd_zak_adki_przyciski') + '</p></aside>'
      + '</div>';
  };
})();
