/* Future modules (concept): client marketplace (phone), band manager panel, hall bookings. */
(function () {
  const T = window.T, D = T.D, esc = T.esc, ic = T.ic;

  const BANDS = [
    { id: 'aurora', n: 'Kwartet Aurora', type: 'Zespół kameralny', kind: 'Kwartet smyczkowy', city: 'Katowice', rating: '4,9', rev: 38, free: true, ver: true, photos: 4, yt: ['Kwartet Aurora, Libertango', 'Vivaldi, Zima, cz. II'], tags: ['klasyka', 'muzyka filmowa', 'pop na kwartet'], about: 'Czworo muzyków orkiestrowych, gramy razem od 2019 roku. Ceremonie, koktajle i koncerty w plenerze.', manager: 'Marta Zawada', members: [['Marta Zawada', 'I skrzypce'], ['Paweł Grzelak', 'II skrzypce'], ['Ida Szwed', 'altówka'], ['Bruno Kaczmarek', 'wiolonczela']] },
    { id: 'nocturne', n: 'Trio Nocturne', type: 'Zespół kameralny', kind: 'Fortepian, skrzypce, wiolonczela', city: 'Kraków', rating: '4,8', rev: 21, free: true, ver: true, photos: 3, yt: ['Piazzolla, Oblivion'], tags: ['jazz', 'klasyka'], about: 'Trio fortepianowe na kolacje i wieczory.', members: [] },
    { id: 'lumen', n: 'Duo Lumen', type: 'Zespół kameralny', kind: 'Harfa i flet', city: 'Wrocław', rating: '5,0', rev: 9, free: false, ver: false, photos: 2, yt: [], tags: ['ceremonie', 'klasyka'], about: 'Kameralny duet na ceremonie.', members: [] },
    { id: 'tj', n: 'Tomasz Jaworek', type: 'Solista', kind: 'Skrzypek solo', city: 'Kraków', rating: '4,9', rev: 14, free: true, ver: false, photos: 2, yt: ['Bach, Partita d-moll: Chaconne'], tags: ['ceremonie', 'muzyka filmowa'], about: 'Skrzypek orkiestrowy, gra też solo na ceremoniach.', members: [] },
    { id: 'km', n: 'Karolina Maj', type: 'Konferansjer', kind: 'Konferansjerka, prowadzenie koncertów', city: 'Katowice', rating: '4,9', rev: 22, free: true, ver: true, photos: 3, yt: ['Gala noworoczna 2026, fragment'], tags: ['gale', 'koncerty familijne', 'festiwale'], about: 'Dziennikarka muzyczna. Prowadzi gale, koncerty familijne i noworoczne, także po angielsku.', members: [] },
    { id: 'aw', n: 'Aleksander Wiśniowski', type: 'Dyrygent', kind: 'Dyrygent gościnny', city: 'Katowice', rating: '5,0', rev: 6, free: true, ver: true, photos: 2, yt: ['Beethoven, VII Symfonia, finał'], tags: ['symfonika', 'koncerty noworoczne'], about: 'Dyrygent etatowy Filharmonii Demo. Przyjmuje zaproszenia do prowadzenia orkiestr festiwalowych i projektów.', members: [] }
  ];
  const PKG = { cer: ['Ceremonia, do 1 godziny', 2200], std: ['Ceremonia i koktajl, do 3 godzin', 3200], kon: ['Koncert, 90 minut', 4500] };
  T.F = { BANDS, PKG };
  const dateKey = (s) => {
    const text = String(s || '').trim().toLowerCase();
    let m = text.match(/^(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})$/);
    if (m) return m[3] + '-' + String(+m[2]).padStart(2, '0') + '-' + String(+m[1]).padStart(2, '0');
    m = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (m) return m[1] + '-' + String(+m[2]).padStart(2, '0') + '-' + String(+m[3]).padStart(2, '0');
    const months = { stycznia: 1, lutego: 2, marca: 3, kwietnia: 4, maja: 5, czerwca: 6, lipca: 7, sierpnia: 8, września: 9, października: 10, listopada: 11, grudnia: 12 };
    m = text.match(/^(\d{1,2})\s+([a-ząćęłńóśźż]+)\s+(\d{4})$/);
    return m && months[m[2]] ? m[3] + '-' + String(months[m[2]]).padStart(2, '0') + '-' + String(+m[1]).padStart(2, '0') : text;
  };
  const isFree = (b, date, exceptId) => {
    if (!b || !b.free) return false;
    const key = dateKey(date);
    if (['2027-06-11', '2027-06-19', '2027-06-26'].includes(key)) return false;
    return !(T.S.f.clientInq || []).some((q) => q.band === b.id && q.id !== exceptId && ['acc', 'offer', 'booked'].includes(q.st) && dateKey(q.date) === key);
  };
  T.F.isFree = isFree;
  const price = (m) => {
    const pkg = m.pkg || 'std', base = PKG[pkg][1], km = Math.round((+m.km || 0) * 2 * 2.5), ex = (m.extra && m.extra.sound ? 400 : 0) + (m.extra && m.extra.first ? 300 : 0), tot = base + km + ex;
    return { pkg, pkgLabel: PKG[pkg][0], base, km, ex, tot, dep: Math.round(tot * 0.3), extras: { sound: !!(m.extra && m.extra.sound), first: !!(m.extra && m.extra.first) }, hours: +m.hours || 3 };
  };
  const loadInquiryQuote = (q) => {
    if (!q || !q.live) return;
    const m = T.S.f.m;
    m.pkg = +q.hours <= 1 ? 'cer' : 'std';
    m.km = +q.km || 0;
    m.extra = { sound: false, first: false };
  };
  T.F.price = price;

  const sub = () => {
    const onArr = T.S.f.m.tab === 'arr';
    return '<div class="wrap" style="max-width:none;display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:14px max(16px,2vw);background:#FDF6EF;border-bottom:1px solid #F0E2D3"><span class="b wn">Koncepcja</span><span style="font-size:14px;color:#5C2A07;flex:1;min-width:240px">Kolejny etap: panel managera zespołu i szybkie aranżacje AI na skład kameralny klasyczny.</span><nav style="display:flex;gap:6px;flex-wrap:wrap" aria-label="Moduły przyszłe"><a class="chip' + (onArr ? '' : ' on') + '" style="text-decoration:none" href="#/future/manager"' + (onArr ? '' : ' aria-current="page"') + '>Panel managera zespołu</a><a class="chip' + (onArr ? ' on' : '') + '" style="text-decoration:none" href="#/future/manager" data-a="mTab" data-v="arr"' + (onArr ? ' aria-current="page"' : '') + '>Aranżacje AI</a><a class="chip" style="text-decoration:none" href="#/sala">Konto zarządcy sali ' + ic('chev') + '</a><a class="chip" style="text-decoration:none" href="#/klient/web">Dla klientów ' + ic('chev') + '</a></nav></div>';
  };

  /* ---------- client marketplace (phone) ---------- */
  const STEPS = [['search', 'Wyszukiwanie'], ['results', 'Wyniki'], ['profile', 'Profil zespołu'], ['inquiry', 'Zapytanie'], ['sent', 'Zapytanie wysłane'], ['offer', 'Oferta'], ['booked', 'Rezerwacja']];
  function bookInquiry(q) {
    q.st = 'booked';
    const band = BANDS.find((x) => x.id === q.band);
    const n = Math.max(1, (band && band.members && band.members.length) || 1);
    q.split = { n, each: Math.round(((q.offer && q.offer.tot) || 0) / n) };
  }
  function rynekScreen() {
    const r = T.S.f.r, q = r.q, b = BANDS.find((x) => x.id === r.pick) || BANDS[0];
    if (r.step === 'pay') r.step = 'offer';
    const m = T.S.f.m, pr = price(m), live = r.inquiryId ? (T.S.f.clientInq || []).find((x) => x.id === r.inquiryId) : (T.S.f.clientInq || []).find((x) => x.live && x.channel === 'mobile' && x.band === r.pick), offerSent = !!(live && live.offer) || (!live && !!m.sent.q1);
    const bar = (back, label) => '<div class="ph-bar"><button type="button" class="back" data-a="rStep" data-v="' + back + '">' + ic('back') + '<span>' + label + '</span></button><span class="ttl"></span></div>';
    let h = '', foot = '', top = '';
    if (r.step === 'search') {
      top = '<div class="ph-head"><div><h1 class="serif">Znajdź wykonawców</h1><div class="ph-sub">muzycy, zespoły, dyrygenci, konferansjerzy</div></div></div>';
      h = '<div class="fld"><span class="lbl">Rodzaj wydarzenia</span><div style="display:flex;gap:6px;flex-wrap:wrap">' + ['Wesele', 'Festiwal', 'Firmowe', 'Koncert'].map((x) => '<button type="button" class="chip' + (q.type === x ? ' on' : '') + '" aria-pressed="' + (q.type === x) + '" data-a="rQ" data-v="type|' + x + '">' + x + '</button>').join('') + '</div></div>'
        + '<div class="fld"><label for="rD">Data</label><input id="rD" class="in" data-m="f.r.q.date" value="' + esc(q.date) + '"></div><div class="fld"><label for="rC">Miejscowość</label><input id="rC" class="in" data-m="f.r.q.city" value="' + esc(q.city) + '"></div><div class="fld"><label for="rB">Budżet do (zł)</label><input id="rB" class="in tn" inputmode="numeric" data-m="f.r.q.budget" value="' + esc(q.budget) + '"></div>'
        + '<div class="fld"><span class="lbl">Skład</span><div style="display:flex;gap:6px;flex-wrap:wrap">' + ['Solista', 'Duet', 'Trio', 'Kwartet', 'Zespół'].map((x) => '<button type="button" class="chip' + (q.size === x ? ' on' : '') + '" aria-pressed="' + (q.size === x) + '" data-a="rQ" data-v="size|' + x + '">' + x + '</button>').join('') + '</div></div>';
      foot = '<button type="button" class="btn w" data-a="rStep" data-v="results">' + ic('search') + ' Pokaż wyniki (' + BANDS.length + ')</button>';
    } else if (r.step === 'results') {
      top = bar('search', 'Zmień kryteria');
      h = '<div><h1 class="ph-big serif">' + BANDS.length + ' propozycji</h1><div class="mut" style="font-size:14px">' + esc(q.type) + ' · ' + esc(q.date) + ' · ' + esc(q.city) + '</div></div>'
        + BANDS.map((x) => { const free = isFree(x, q.date); return '<button type="button" class="evt" data-a="rPick" data-v="' + x.id + '"' + (free ? '' : ' style="opacity:.7"') + '><span class="av" style="width:56px;height:56px;border-radius:16px">' + ic(x.type === 'Zespół kameralny' ? 'users' : x.type === 'Konferansjer' ? 'megaphone' : 'user') + '</span><span style="flex:1;display:flex;flex-direction:column;gap:3px;align-items:flex-start"><span class="t">' + x.n + '</span><span class="s">' + x.kind + ' · ' + x.city + '</span><span style="display:flex;gap:6px;flex-wrap:wrap"><span class="b v">' + x.type + '</span>' + (x.ver ? '<span class="b ok">' + ic('shield') + '</span>' : '') + '<span class="b">' + ic('star') + ' ' + x.rating + '</span>' + (free ? '<span class="b ok">wolny</span>' : '<span class="b">zajęty</span>') + '</span></span>' + T.chev() + '</button>'; }).join('')
        + '<p class="mut" style="font-size:13px;margin:0">Wyniki uwzględniają kalendarze zespołów. Zajęty termin widać od razu, bez pisania zapytania.</p>';
    } else if (r.step === 'profile') {
      top = bar('results', 'Wyniki');
      h = '<div style="height:150px;border-radius:18px;background:linear-gradient(135deg,#5A1730,#3E0E21);display:flex;align-items:flex-end;padding:16px;color:#FFFFFF"><span class="serif" style="font-size:30px">' + b.n + '</span></div><div style="display:flex;gap:6px;flex-wrap:wrap"><span class="b">' + b.kind + '</span><span class="b">' + b.city + '</span><span class="b">' + ic('star') + ' ' + b.rating + ' (' + b.rev + ' opinii)</span></div><p style="margin:0;color:#4A3D42;line-height:1.55">' + b.about + '</p>'
        + '<div style="display:flex;gap:6px;flex-wrap:wrap">' + b.tags.map((t) => '<span class="b v">' + t + '</span>').join('') + '</div>'
        + T.photos(b.photos || 1, 56) + (b.yt && b.yt.length ? b.yt.map((t) => T.yt(t)).join('') : '')
        + '<h2 style="margin:4px 0 0;font-size:16px">Pakiety</h2>' + Object.keys(PKG).map((k) => '<div class="opt" style="padding:12px"><span style="flex:1">' + PKG[k][0] + '</span><span class="mut" style="font-size:13px">cena w ofercie</span></div>').join('')
        + (b.members.length ? '<h2 style="margin:4px 0 0;font-size:16px">Skład</h2><div>' + b.members.map((x) => '<div class="li" style="min-height:48px"><span class="av r">' + D.ini(x[0]) + '</span><span style="flex:1">' + x[0] + '<br><span class="mut" style="font-size:12px">' + x[1] + '</span></span></div>').join('') + '</div>' : '')
        + '<h2 style="margin:4px 0 0;font-size:16px">Czerwiec 2027</h2><div style="display:flex;gap:4px;flex-wrap:wrap">' + [5, 6, 11, 12, 13, 19, 20, 26, 27].map((d) => { const busy = [11, 19, 26].includes(d), hold = d === 12 && offerSent; return '<span class="b ' + (d === 12 ? 'vv' : busy ? '' : 'ok') + '" style="height:30px;min-width:44px;justify-content:center">' + d + (busy ? ' zajęte' : hold ? ' wstępnie' : '') + '</span>'; }).join('') + '</div>'
        + '<div class="note">„Grali na naszym ślubie w lipcu. Punktualnie, pięknie, z utworami, o które prosiliśmy.” <span class="mut">· Opinia przykładowa</span></div>';
      foot = isFree(b, q.date) ? '<button type="button" class="btn w" data-a="rStep" data-v="inquiry">Zapytaj o termin</button>' : '<button type="button" class="btn w" disabled>Termin zajęty</button>';
    } else if (r.step === 'inquiry') {
      top = bar('profile', b.n);
      h = '<h1 class="ph-big serif">Zapytanie o termin</h1><div class="note">' + ic('cal') + ' ' + esc(q.type) + ', ' + esc(q.date) + '</div><div class="fld"><label for="rP">Miejsce</label><input id="rP" class="in" data-m="f.r.inq.place" value="' + esc(r.inq.place) + '"></div>'
        + '<div class="fld"><span class="lbl">Ile godzin grania</span><div style="display:flex;gap:6px">' + ['1', '2', '3'].map((x) => '<button type="button" class="chip' + (r.inq.hours === x ? ' on' : '') + '" aria-pressed="' + (r.inq.hours === x) + '" data-a="rHours" data-v="' + x + '">' + x + ' h</button>').join('') + '</div></div>'
        + '<div class="fld"><label for="rM">Wiadomość</label><textarea id="rM" class="in" rows="4" data-m="f.r.inq.msg">' + esc(r.inq.msg) + '</textarea></div><p class="mut" style="font-size:13px;margin:0">Zapytanie jest bezpłatne i do niczego nie zobowiązuje. Zespoły odpowiadają zwykle w ciągu doby.</p>';
      foot = '<button type="button" class="btn w" data-a="rSend">' + ic('send') + ' Wyślij zapytanie</button>';
    } else if (r.step === 'sent' || r.step === 'offer') {
      const hasOffer = !!(live && live.offer) || offerSent || r.st === 'offer';
      const accepted = hasOffer || !!(live && (live.st === 'acc' || live.st === 'booked'));
      const booked = r.st === 'booked' || !!(live && live.st === 'booked');
      top = '<div class="ph-head"><div><h1 class="serif">Zapytania</h1><div class="ph-sub">' + esc(q.type) + ' · ' + esc(q.date) + '</div></div></div>';
      const tl = (ok, t, s) => '<div style="display:flex;gap:12px"><span style="flex:none;width:24px;height:24px;border-radius:999px;display:flex;align-items:center;justify-content:center;background:' + (ok ? '#E6F2EB' : '#F2EEEF') + ';color:' + (ok ? '#14482F' : '#6E6166') + '">' + (ok ? ic('check') : '') + '</span><span style="display:flex;flex-direction:column;padding-bottom:12px"><b style="font-size:15px;font-weight:600">' + t + '</b><span class="mut" style="font-size:13px">' + s + '</span></span></div>';
      h = '<div class="card" style="padding:14px;display:flex;flex-direction:column;gap:4px"><b>' + b.n + '</b><span class="mut" style="font-size:13px">' + esc(r.inq.place) + ' · ' + r.inq.hours + ' h</span></div><div>' + tl(true, 'Zapytanie wysłane', 'dziś') + tl(accepted, 'Zespół przyjął zapytanie', accepted ? 'dziś' : 'zwykle w ciągu doby') + tl(hasOffer, 'Oferta od zespołu', hasOffer ? 'dziś' : 'po przyjęciu') + tl(booked, 'Rezerwacja potwierdzona', '') + '</div>';
      if (hasOffer) {
        const p2 = (live && live.offer) || m.sent.q1 || pr;
        h += '<div class="card" style="padding:16px;display:flex;flex-direction:column;gap:8px;border:2px solid #5A1730"><span class="b vv" style="align-self:flex-start">Oferta</span><b style="font-size:17px">' + PKG[m.pkg][0] + '</b><div style="display:flex;justify-content:space-between"><span>Pakiet</span><span class="tn">' + T.zl(p2.base) + '</span></div><div style="display:flex;justify-content:space-between"><span>Dojazd</span><span class="tn">' + T.zl(p2.km) + '</span></div>' + (p2.ex ? '<div style="display:flex;justify-content:space-between"><span>Dodatki</span><span class="tn">' + T.zl(p2.ex) + '</span></div>' : '') + '<div style="display:flex;justify-content:space-between;border-top:1px solid #E9E2E4;padding-top:8px"><b>Razem</b><b class="tn">' + T.zl(p2.tot) + '</b></div><span class="mut" style="font-size:13px">Oferta ważna 7 dni. Przyjęcie rezerwuje termin.</span></div>';
        const sid = (live && live.score) || (!live && m.sent.scoreId);
        if (sid) h += scoreBlock(sid);
        foot = booked ? '<a class="btn w" href="#/klient/mobile" data-a="rTab" data-v="booked">' + ic('check') + ' Zobacz rezerwację</a>' : (live && live.st === 'exp' ? '' : '<button type="button" class="btn w" data-a="rAccept">Przyjmuję ofertę</button><button type="button" class="btn g w" style="margin-top:6px" data-a="phToast" data-v="Wiadomość do zespołu otworzy się w czacie.">Zadaj pytanie</button>');
      } else {
        h += '<div class="note v">' + b.n + ' dostał zapytanie w swoim panelu. Zobacz, jak wygląda to po stronie zespołu.</div><a class="btn l w" href="#/future/manager">Otwórz panel managera zespołu</a>';
        foot = '<button type="button" class="btn w" data-a="rFake">W demo: zespół wysyła ofertę</button>';
      }
    } else if (r.step === 'acct') {
      top = '<div class="ph-head"><div><h1 class="serif">Konto</h1><div class="ph-sub">opłata za aplikację</div></div></div>';
      h = '<h1 class="ph-big serif">Opłata za aplikację</h1><p class="mut" style="margin:0;line-height:1.5">To opłata za konto organizatora. Rezerwacja terminu u zespołu nie jest płatnością.</p>' + T.feeCard('client');
    } else {
      const p2 = (live && live.offer) || m.sent.q1 || pr;
      top = '<div class="ph-head"><div><h1 class="serif">Rezerwacje</h1></div></div>';
      h = '<div style="display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;padding:8px 0"><span class="av" style="width:64px;height:64px;border-radius:20px;background:#E6F2EB;color:#14482F">' + ic('check') + '</span><h1 class="ph-big serif">Termin zarezerwowany</h1><span class="mut">' + b.n + ' · ' + esc(q.date) + '</span></div>'
        + '<div>' + '<div class="irow">' + ic('pin') + '<span>' + esc(r.inq.place) + '</span></div><div class="irow">' + ic('clock') + '<span>' + r.inq.hours + ' h grania · ' + PKG[m.pkg][0].toLowerCase() + '</span></div><div class="irow">' + ic('coins') + '<span>' + T.zl(p2.tot) + ' brutto</span></div></div>'
        + (live && live.split ? '<div class="note">W zespole: ' + T.zl(live.split.each) + ' na osobę spośród ' + live.split.n + '. Podział jest poza Tutti.</div>' : '')
        + '<button type="button" class="btn l w" data-a="phToast" data-v="Umowa (PDF) pobrana.">' + ic('file') + ' Umowa z zespołem</button><button type="button" class="btn g w" data-a="rCancel">Odwołaj rezerwację</button>';
    }
    const tabsHtml = '<nav class="tabbar" aria-label="Zakładki klienta">' + [['search', 'Szukaj', 'search'], ['sent', 'Zapytania', 'chat'], ['booked', 'Rezerwacje', 'cal'], ['acct', 'Konto', 'user']].map((t) => { const on = t[0] === r.step || (t[0] === 'search' && ['search', 'results', 'profile', 'inquiry'].includes(r.step)) || (t[0] === 'sent' && r.step === 'offer'); return '<a href="#/klient/mobile" data-a="rTab" data-v="' + t[0] + '"' + (on ? ' class="on" aria-current="page"' : '') + '><i>' + ic(t[2]) + '</i><span>' + t[1] + '</span></a>'; }).join('') + '</nav>';
    return '<div class="phone"><div class="scr"><div class="safe"></div>' + top + '<div class="ph-body" data-sk="r:' + r.step + '">' + h + '</div>' + (foot ? '<div class="ph-foot">' + foot + '</div>' : '') + tabsHtml + T.Ph.overlays() + '</div></div>';
  }
  Object.assign(T.A, {
    rStep: (v) => { T.S.f.r.step = v; },
    rQ: (v) => { const [k, x] = v.split('|'); T.S.f.r.q[k] = x; },
    rPick: (v) => { T.S.f.r.pick = v; T.S.f.r.step = 'profile'; },
    rHours: (v) => { T.S.f.r.inq.hours = v; T.S.f.m.hours = +v; T.S.f.m.pkg = +v === 1 ? 'cer' : 'std'; },
    rSend: () => {
      const r = T.S.f.r, b = BANDS.find((x) => x.id === r.pick) || BANDS[0];
      if (!isFree(b, r.q.date)) { T.toast('Ten termin jest już zajęty u wybranego zespołu.', 'ph'); return; }
      r.step = 'sent'; r.st = 'sent';
      const item = { id: 'ci' + Date.now().toString(36), band: b.id, channel: 'mobile', live: true, who: 'Klient z aplikacji', what: r.q.type + ', ' + r.q.date, where: r.inq.place, hours: +r.inq.hours || 2, km: 20, st: 'new', at: 'teraz', msg: r.inq.msg, date: r.q.date };
      (T.S.f.clientInq = T.S.f.clientInq || []).unshift(item);
      r.inquiryId = item.id;
      T.S.f.m.band = b.id; T.S.f.m.sel = item.id; T.S.f.m.tab = 'inbox';
      T.toast('Zapytanie wysłane do: ' + b.n + '.', 'ph');
    },
    rFake: () => {
      const m = T.S.f.m, r = T.S.f.r;
      const q = (T.S.f.clientInq || []).find((x) => x.id === r.inquiryId && x.channel === 'mobile');
      if (!q || !['new', 'acc'].includes(q.st)) { T.toast('Brak aktywnego zapytania mobile do oferty.', 'ph'); return; }
      if (q.st === 'new') q.st = 'acc';
      const pr = price(m);
      q.st = 'offer'; q.offer = pr; q.offerDay = D.TODAY;
      r.st = 'offer'; r.step = 'offer';
      T.toast('Nowa oferta od ' + ((BANDS.find((x) => x.id === r.pick) || BANDS[0]).n) + '.', 'ph');
    },
    rAccept: () => {
      const r = T.S.f.r;
      const q = (T.S.f.clientInq || []).find((x) => x.id === r.inquiryId);
      if (!q || q.channel !== 'mobile' || q.st !== 'offer' || !q.offer) { T.toast('Tej oferty nie da się zaakceptować z aplikacji mobile.', 'ph'); return; }
      if (q.offerDay != null && D.TODAY > q.offerDay + 7) { q.st = 'exp'; T.toast('Oferta wygasła po 7 dniach. Termin jest wolny.', 'ph'); return; }
      bookInquiry(q);
      r.st = 'booked'; r.step = 'booked';
      if (T.S.cl) T.S.cl.sent[q.band] = { st: 'booked', id: q.id };
      T.toast('Rezerwacja potwierdzona.', 'ph');
    },
    rCancel: () => {
      const r = T.S.f.r;
      const q = (T.S.f.clientInq || []).find((x) => x.id === r.inquiryId);
      if (!q || q.st !== 'booked') { T.toast('Nie ma rezerwacji do odwołania.', 'ph'); return; }
      q.st = 'off';
      r.st = 'none'; r.step = 'search';
      if (T.S.cl && T.S.cl.sent && T.S.cl.sent[q.band] && T.S.cl.sent[q.band].id === q.id) delete T.S.cl.sent[q.band];
      T.toast('Rezerwacja odwołana. Termin wrócił do puli.', 'ph');
    },
    rTab: (v) => { const r = T.S.f.r; if (v === 'search') r.step = 'search'; else if (v === 'sent') r.step = r.st === 'none' ? 'search' : r.st === 'booked' ? 'sent' : r.st === 'offer' ? 'offer' : 'sent'; else if (v === 'booked') r.step = r.st === 'booked' ? 'booked' : r.step; else r.step = 'acct'; if (v === 'booked' && r.st !== 'booked') T.toast('Nie masz jeszcze rezerwacji.', 'ph'); },
    rReset: () => { T.S.f.r.step = 'search'; T.S.f.r.st = 'none'; T.S.f.r.inquiryId = null; }
  });
  const RNOTES = {
    search: 'Klient zaczyna od wydarzenia, a nie od listy zespołów: rodzaj, data, miejsce, budżet. Dzięki temu wyniki od razu uwzględniają dostępność.',
    results: 'Wynik pokazuje typ wykonawcy, weryfikację, oceny i to, czy termin jest wolny. Bez stawek „od”: cenę klient dostaje w ofercie dopasowanej do wydarzenia.',
    profile: 'Profil odpowiada na pytania przed zapytaniem: zdjęcia, nagrania YouTube, pakiety, skład i wolne terminy. Stąd jeden przycisk: „Zapytaj o termin”.',
    inquiry: 'Zapytanie przenosi kryteria z wyszukiwania. Klient dopisuje tylko miejsce, długość i życzenia.',
    sent: 'Oś czasu mówi, co dalej i kiedy. Zapytanie trafia do panelu managera zespołu, gdzie powstaje oferta z kalkulacją.',
    offer: 'Oferta z rozbiciem ceny. Jest ważna 7 dni. Przyjęcie od razu rezerwuje termin.',
    acct: 'Opłata za konto organizatora. Rezerwacja terminu u zespołu nie przechodzi przez bramkę.',
    booked: 'Rezerwacja trzyma termin. Odwołanie zwalnia go z powrotem do puli.'
  };
  Object.assign(T.F, { rynekScreen, STEPS, RNOTES });
  T.V.future = function () { return sub() + manager(); };

  /* ---------- chamber AI arrangements (concept) ---------- */
  const PIECES = [
    { id: 'oboj', title: 'Obój Gabriela', who: 'Ennio Morricone, z filmu Misja', from: 'obój i orkiestra smyczkowa', lead: 'Melodia oboju' },
    { id: 'zima', title: 'Zima, część II', who: 'Antonio Vivaldi', from: 'skrzypce solo i smyczki', lead: 'Melodia skrzypiec solo' },
    { id: 'air', title: 'Aria na strunie G', who: 'Johann Sebastian Bach', from: 'orkiestra smyczkowa', lead: 'Melodia pierwszych skrzypiec' },
    { id: 'kanon', title: 'Kanon D-dur', who: 'Johann Pachelbel', from: 'trzy skrzypce i basso continuo', lead: 'Melodia pierwszych skrzypiec' },
    { id: 'eine', title: 'Eine kleine Nachtmusik, I', who: 'Wolfgang Amadeus Mozart', from: 'kwartet smyczkowy', lead: 'Melodia pierwszych skrzypiec' }
  ];
  const INST = [['vn', 'skrzypce'], ['va', 'altówka'], ['vc', 'wiolonczela'], ['cb', 'kontrabas'], ['fl', 'flet'], ['ob', 'obój'], ['kl', 'klarnet'], ['pf', 'fortepian'], ['hp', 'harfa']];
  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
  const HOUSE = ['I skrzypce', 'II skrzypce', 'altówka', 'wiolonczela'];
  const ownVoices = (b) => (b && b.members && b.members.length ? b.members.map((x) => x[1]) : b && b.kind ? b.kind.split(',').map((s) => s.trim()).filter(Boolean) : HOUSE.slice());
  const voiceNote = (name, i, piece) => {
    if (i === 0) return piece.lead + ', w oryginalnej wysokości.';
    if (/kontrabas/i.test(name)) return 'Bas oktawę niżej niż wiolonczela w oryginale. Klucz basowy.';
    if (/II skrzypce/i.test(name) || (/skrzypce/i.test(name) && i > 0)) return 'Drugi głos: tercje i szóstki, rytm akompaniamentu.';
    if (/altów/i.test(name)) return 'Głos środkowy. Klucz altowy.';
    if (/wiolonczel/i.test(name)) return 'Bas melodyczny. Klucz basowy.';
    if (/fortepian/i.test(name)) return 'Akompaniament harmoniczny.';
    if (/flet|harf|obój|klarnet/i.test(name)) return 'Głos w skali tego instrumentu.';
    return 'Głos uproszczony pod ten instrument.';
  };
  const voicesFrom = (counts) => {
    const out = [];
    INST.forEach(([k, label]) => {
      const n = Math.max(0, Math.min(6, +((counts || {})[k]) || 0));
      if (!n) return;
      if (n === 1) out.push(label);
      else for (let i = 0; i < n; i++) out.push(ROMAN[i] + ' ' + label);
    });
    return out;
  };
  const arrState = (key) => {
    const blank = { piece: 'oboj', line: 'custom', counts: { vn: 2, cb: 1 }, ready: false };
    if (key === 'c') { T.S.chamberArr = Object.assign(blank, T.S.chamberArr || {}); T.S.chamberArr.counts = Object.assign({ vn: 2, cb: 1 }, T.S.chamberArr.counts); return T.S.chamberArr; }
    const m = T.S.f.m; m.arr = Object.assign(blank, m.arr || {}); m.arr.counts = Object.assign({ vn: 2, cb: 1 }, m.arr.counts); return m.arr;
  };
  const partFits = (p, name) => {
    const n = String(name || '').toLowerCase(), sec = p && p.sec;
    if (sec === 'sk1') return /^i skrzypce$|^skrzypce$/.test(n);
    if (sec === 'sk2') return /^ii skrzypce$/.test(n);
    if (sec === 'alt') return /altów/.test(n);
    if (sec === 'vc') return /wiolonczel/.test(n);
    if (sec === 'kb') return /kontrabas/.test(n);
    if (sec === 'fl') return /flet/.test(n);
    if (sec === 'ob') return /ob[oó]j/.test(n);
    if (sec === 'kl') return /klarnet/.test(n);
    if (sec === 'fp') return /fortepian/.test(n);
    if (sec === 'hf') return /harf/.test(n);
    return false;
  };
  const inChamber = (p) => p && (T.S.chamber || []).indexOf(p.id) >= 0;
  function publishScore(opts) {
    const piece = opts.piece, voices = opts.voices.map((name, i) => ({ name, note: voiceNote(name, i, piece) }));
    const rec = { id: 'sc' + Date.now().toString(36), title: piece.title, piece: piece.id, voices, band: opts.band, bandName: opts.bandName, at: 'dziś', who: opts.who, client: opts.client || '' };
    (T.S.scores = T.S.scores || []).unshift(rec);
    if (opts.band === 'filharmonia') {
      (T.S.chamber || []).forEach((id) => {
        const person = D.PERS && Object.keys(D.PERS).map((k) => D.PERS[k]).find((x) => x.id === id);
        const hit = person && voices.find((v) => partFits(person, v.name));
        if (hit) T.S.notif.push({ id: 'n-' + rec.id + '-' + id, to: id, ic: 'file', title: 'Nowa partia kameralna', text: piece.title + ': ' + hit.name + '. Jest w nutach przy wydarzeniu.', time: 'teraz', href: 'app/aranzacja' });
      });
    }
    return rec;
  }
  function scoreBlock(id) {
    const s = (T.S.scores || []).find((x) => x.id === id); if (!s) return '';
    return '<div class="note ok">' + ic('check') + ' Aranżacja: ' + esc(s.title) + ' na ' + esc(s.voices.map((v) => v.name).join(', ')) + '.</div><div>' + s.voices.map((v) => '<div class="irow">' + ic('file') + '<span>' + esc(v.name) + '<br><span class="mut" style="font-size:12px">' + esc(v.note) + '</span></span></div>').join('') + '</div>';
  }
  function arrForm(key, own) {
    const arr = arrState(key), piece = PIECES.find((p) => p.id === arr.piece) || PIECES[0];
    const custom = voicesFrom(arr.counts);
    let h = '<div class="fld"><span class="lbl">Utwór</span><div style="display:flex;gap:6px;flex-wrap:wrap">' + PIECES.map((p) => '<button type="button" class="chip' + (p.id === piece.id ? ' on' : '') + '" aria-pressed="' + (p.id === piece.id) + '" data-a="arrSet" data-v="' + key + '|piece|' + p.id + '">' + p.title + '</button>').join('') + '</div><span class="mut" style="font-size:13px">' + piece.who + ' · oryginał: ' + piece.from + '</span></div>';
    h += '<div class="fld"><span class="lbl">Skład</span><div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="chip' + (arr.line === 'own' ? ' on' : '') + '" data-a="arrSet" data-v="' + key + '|line|own">Skład zespołu: ' + esc(own.join(', ')) + '</button><button type="button" class="chip' + (arr.line !== 'own' ? ' on' : '') + '" data-a="arrSet" data-v="' + key + '|line|custom">Inny skład</button></div>';
    if (arr.line !== 'own') {
      h += '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">' + INST.map(([k, label]) => { const n = +(arr.counts[k] || 0); return '<span class="b" style="gap:6px;height:36px">' + label + ' <button type="button" class="ib" data-a="arrCount" data-v="' + key + '|' + k + '|-1" aria-label="Mniej: ' + label + '">−</button><b class="tn">' + n + '</b><button type="button" class="ib" data-a="arrCount" data-v="' + key + '|' + k + '|1" aria-label="Więcej: ' + label + '">+</button></span>'; }).join('') + '</div>';
      h += '<p class="mut" style="margin:0;font-size:13px">' + (custom.length ? esc(custom.join(', ')) + '.' : 'Wybierz co najmniej dwa instrumenty.') + '</p>';
    }
    return h + '</div>';
  }
  function arrResult(key, bandId) {
    const hit = (T.S.scores || []).find((s) => s.band === bandId && s.piece === arrState(key).piece && s.id === arrState(key).scoreId);
    if (!hit) return '';
    return '<div class="note ok">' + ic('check') + ' ' + esc(hit.title) + ' na ' + hit.voices.length + ' ' + (hit.voices.length < 5 ? 'osoby' : 'osób') + ': ' + esc(hit.voices.map((v) => v.name).join(', ')) + '. Gotowe w 8 s. Partie są w bibliotece nut.</div><div class="tw"><table class="tbl"><thead><tr><th scope="col" style="width:28%">Partia</th><th scope="col">Co robi w aranżacji</th></tr></thead><tbody>' + hit.voices.map((v) => '<tr><td><b>' + esc(v.name) + '</b></td><td>' + esc(v.note) + '</td></tr>').join('') + '</tbody></table></div>';
  }
  function arrPane(b) {
    const chamber = b.type === 'Zespół kameralny';
    let h = '<section class="box"><div class="hd"><h2 class="serif" style="font-size:28px">Aranżacja na skład</h2><span class="b wn">Plan na przyszłość</span></div>';
    h += '<p style="margin:0;max-width:72ch;line-height:1.55">Zespół kameralny klasyczny wybiera utwór i skład, także taki, na który nie ma wydania. Partie trafiają do biblioteki, a przy prośbie klienta także do jego oferty.</p>';
    if (!chamber) return h + '<div class="note">To narzędzie jest dla zespołów kameralnych klasycznych. ' + esc(b.n) + ' nie składa partii na kilka instrumentów.</div></section>';
    const ask = T.S.f.m.arrAsk;
    if (ask && ask.band === b.id) h += '<div class="note wn">Klient ' + esc(ask.who) + ' ma w ofercie aranżację na życzenie. Wygeneruj ją, a partie pojawią się u klienta.</div>';
    h += arrForm('m', ownVoices(b));
    h += '<button type="button" class="btn" data-a="arrGo" data-v="m">' + ic('music') + ' Generuj aranżację</button>';
    h += arrResult('m', b.id);
    return h + '</section>';
  }
  T.F.chamberForm = function () {
    let h = '<section class="box"><div class="hd"><h2>Aranżacja zespołu kameralnego</h2></div><p style="margin:0">Ten sam generator, co u zespołów z zewnątrz. Po zapisie partia pasująca do instrumentu jest w telefonie członka i w bibliotece nut.</p>';
    h += arrForm('c', HOUSE);
    h += '<button type="button" class="btn" data-a="arrGo" data-v="c">' + ic('music') + ' Generuj aranżację</button>';
    h += arrResult('c', 'filharmonia');
    return h + '</section>';
  };
  T.F.inChamber = inChamber;
  T.F.scoreBlock = scoreBlock;
  T.F.phoneParts = (p) => (inChamber(p) ? (T.S.scores || []).filter((s) => s.band === 'filharmonia' && s.voices.some((v) => partFits(p, v.name))) : []);
  T.F.myVoice = (p, s) => s.voices.find((v) => partFits(p, v.name));
  T.Ph.screens.aranzacja = function () {
    const p = T.me();
    if (!inChamber(p)) return { html: T.Ph.bar('app/wiecej', 'Więcej', '') + T.Ph.body('arr-no', '<div class="note">Aranżacje ma zespół kameralny Filharmonii. Dołącz z profilu albo poczekaj, aż biuro doda Cię do składu.</div>'), tab: 'wiecej' };
    const mine = T.F.phoneParts(p);
    let h = '<h1 class="ph-big serif">Aranżacja zespołu</h1><p class="mut" style="margin:0;font-size:14px">Utwór na skład zespołu albo na dowolny zestaw instrumentów. Twoja partia wraca do nut przy wydarzeniu.</p>';
    h += arrForm('c', HOUSE);
    h += '<button type="button" class="btn w" data-a="arrGo" data-v="c">' + ic('music') + ' Generuj aranżację</button>';
    if (mine.length) h += '<h2 style="margin:8px 0 0;font-size:16px">Twoje partie</h2>' + mine.map((s) => { const v = s.voices.find((x) => partFits(p, x.name)); return '<div class="card" style="padding:12px"><b>' + esc(s.title) + '</b><br><span class="mut" style="font-size:13px">' + esc(v.name) + ' · ' + esc(v.note) + '</span></div>'; }).join('');
    return { html: T.Ph.bar('app/wiecej', 'Więcej', '') + T.Ph.body('arr-ph', h), tab: 'wiecej' };
  };

  /* ---------- band manager (web) ---------- */
  const INQ = [
    { id: 'q1', who: 'Karolina Wiśniewska', what: 'Wesele, 12 czerwca 2027', where: 'Dwór pod Lipami, Katowice', hours: 3, km: 40, st: 'new', at: 'dziś 9:05', msg: 'Ceremonia o 15:00, potem koktajl. Prosimy o utwory klasyczne i filmowe.' },
    { id: 'q2', who: 'Festiwal Letni Demo', what: 'Koncert plenerowy, 3 lipca 2027', where: 'Park Miejski, Gliwice', hours: 2, km: 30, st: 'offer', at: '7 gru', msg: 'Szukamy kwartetu na scenę kameralną festiwalu, 2 sety po 45 minut.' },
    { id: 'q3', who: 'Firma Demo sp. z o.o.', what: 'Gala firmowa, 15 stycznia 2027', where: 'Hotel Demo, Katowice', hours: 2, km: 10, st: 'dec', at: '2 gru', msg: 'Muzyka do kolacji, 2 godziny.' }
  ];
  const bandInq = () => {
    const band = T.S.f.m.band || 'aurora';
    const own = (T.S.f.clientInq || []).filter((x) => x.band === band);
    return own.concat(band === 'aurora' ? INQ : []);
  };
  const managerInquiry = (id, allowed) => {
    const m = T.S.f.m, band = m.band || 'aurora';
    const q = (T.S.f.clientInq || []).find((x) => x.id === id && x.live && x.band === band);
    if (!q) return null;
    if (allowed && !allowed.includes(q.st)) return null;
    return q;
  };
  function manager() {
    const m = T.S.f.m, list = bandInq(), q = list.find((x) => x.id === m.sel) || list[0], pr = price(m), b = BANDS.find((x) => x.id === (m.band || 'aurora')) || BANDS[0];
    const fresh = list.filter((x) => (x.id === 'q1' ? !m.sent.q1 : x.st === 'new')).length;
    const tabsH = '<div class="tabs" role="tablist">' + [['inbox', 'Zapytania', fresh ? fresh + ' nowe' : '', 4], ['cal', 'Kalendarz', '', 4], ['team', 'Skład', '', 4], ['arr', 'Aranżacje', '', 6], ['sale', 'Sale', '', 5]].map((t) => '<button type="button" role="tab" aria-selected="' + (m.tab === t[0]) + '" class="' + (m.tab === t[0] ? 'on' : '') + '" data-a="mTab" data-v="' + t[0] + '">' + t[1] + ' ' + T.etap(t[3]) + (t[2] ? ' <span class="b vv">' + t[2] + '</span>' : '') + '</button>').join('') + '</div>';
    let h = '<div class="pmain" style="max-width:1400px;margin:0 auto"><div class="phead"><div><span class="b wn">Koncepcja</span><h1 class="serif" style="margin-top:6px">' + b.n + '</h1><p>Panel managera zespołu: zapytania od klientów, oferty z kalkulacją, kalendarz, skład i aranżacja utworu klasycznego na konkretny skład. Manager może jednocześnie grać w tym zespole' + (b.manager ? '. ' + esc(b.manager) + ' zarządza i gra.' : '.') + '</p><div class="seg" role="group" aria-label="Zespół" style="margin-top:8px">' + BANDS.map((x) => '<button type="button" class="' + (x.id === b.id ? 'on' : '') + '" data-a="mBand" data-v="' + x.id + '">' + x.n + '</button>').join('') + '</div></div></div>' + tabsH;
    if (m.tab === 'inbox') {
      h += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:16px;align-items:start"><section class="box" style="padding:8px;gap:2px">' + (list.length ? list.map((x) => { const st = x.id === 'q1' ? (m.sent.q1 ? 'offer' : 'new') : x.st; return '<button type="button" class="li" style="padding:12px;border-radius:12px;flex-direction:column;align-items:stretch;gap:4px;' + (q && x.id === q.id ? 'background:#F5ECEF' : '') + '" data-a="mSel" data-v="' + x.id + '"><span style="display:flex;justify-content:space-between;gap:8px"><b style="font-size:15px">' + x.who + '</b>' + (st === 'new' ? '<span class="b vv">nowe</span>' : st === 'acc' ? '<span class="b ok">przyjęte</span>' : st === 'offer' ? '<span class="b wn">oferta wysłana</span>' : st === 'booked' ? '<span class="b ok">rezerwacja potwierdzona</span>' : '<span class="b">odrzucone</span>') + '</span><span class="mut" style="font-size:13px">' + x.what + ' · ' + x.at + '</span></button>'; }).join('') : '<p class="note">Brak zapytań dla ' + b.n + '.</p>') + '</section>';
      h += q ? '<section class="box" style="grid-column:span 2"><div class="hd"><h2 class="serif" style="font-size:26px">' + q.what + '</h2><span class="mut" style="font-size:13px">' + q.who + '</span></div><div class="note">„' + esc(q.msg) + '”</div><div class="kpis">' + Pn_kpi(q.where || '–', 'miejsce') + Pn_kpi(q.hours + ' h', 'grania') + Pn_kpi(q.id === 'q1' ? '4/4' : '–', 'członków wolnych') + '</div>' + (q.live && q.st === 'new' ? '<button type="button" class="btn" data-a="mAccept" data-v="' + q.id + '">' + ic('check') + ' Przyjmij zapytanie</button><p class="mut" style="margin:0;font-size:13px">Zadanie na pulpicie filharmonii powstaje tylko wtedy, gdy ktoś ze składu jest na etacie.</p>' : q.live && q.st === 'acc' ? '<span class="b ok">Przyjęte.</span>' : '') : '<section class="box"><p class="note">Wybierz zespół, który dostał zapytanie.</p>';
      if (q && (q.id === 'q1' || q.live) && q.st !== 'dec' && (!q.live || q.st !== 'new')) {
        h += '<h3 style="margin:4px 0 0;font-size:15px">Oferta</h3><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:16px"><div style="display:flex;flex-direction:column;gap:10px"><div class="fld"><label for="mP">Pakiet</label><select id="mP" class="in" data-m="f.m.pkg">' + Object.keys(PKG).map((k) => '<option value="' + k + '"' + (k === m.pkg ? ' selected' : '') + '>' + PKG[k][0] + ' · ' + T.zl(PKG[k][1]) + '</option>').join('') + '</select></div><div class="fld"><label for="mK">Dojazd w jedną stronę (km)</label><input id="mK" class="in tn" type="number" min="0" data-m="f.m.km" data-live value="' + m.km + '"></div>'
          + '<button type="button" class="opt" style="text-align:left;padding:10px" role="checkbox" aria-checked="' + m.extra.sound + '" data-a="mExtra" data-v="sound"><span class="chk' + (m.extra.sound ? ' on' : '') + '">' + (m.extra.sound ? ic('check') : '') + '</span><span style="flex:1;font-size:14px">Nagłośnienie na zewnątrz · 400 zł</span></button><button type="button" class="opt" style="text-align:left;padding:10px" role="checkbox" aria-checked="' + m.extra.first + '" data-a="mExtra" data-v="first"><span class="chk' + (m.extra.first ? ' on' : '') + '">' + (m.extra.first ? ic('check') : '') + '</span><span style="flex:1;font-size:14px">Aranżacja utworu na życzenie · 300 zł</span></button>' + (m.extra.first ? '<p class="mut" style="margin:0;font-size:13px">Po wysłaniu oferty aranżacja czeka w zakładce Aranżacje. Klient zobaczy partie, gdy je wygenerujesz.</p>' : '') + '</div>'
          + '<div class="box" style="background:#FAF8F8;gap:8px"><div style="display:flex;justify-content:space-between"><span>Pakiet</span><span class="tn">' + T.zl(pr.base) + '</span></div><div style="display:flex;justify-content:space-between"><span>Dojazd: ' + m.km + ' km × 2 × 2,50 zł</span><span class="tn">' + T.zl(pr.km) + '</span></div><div style="display:flex;justify-content:space-between"><span>Dodatki</span><span class="tn">' + T.zl(pr.ex) + '</span></div><div style="display:flex;justify-content:space-between;border-top:1px solid #E9E2E4;padding-top:8px"><b>Razem</b><b class="tn serif" style="font-size:24px">' + T.zl(pr.tot) + '</b></div><span class="mut" style="font-size:13px">Oferta ważna 7 dni. Podział w zespole, poza Tutti: ' + T.zl(Math.round(pr.tot / Math.max(1, b.members.length || 1))) + ' na osobę' + (q.split ? '. Przy rezerwacji zapisano ' + T.zl(q.split.each) + '.' : '') + '</span>'
          + ((q.live ? q.offer : m.sent.q1) ? '<span class="b ok" style="align-self:flex-start">' + ic('check') + ' oferta wysłana: ' + T.zl((q.live ? q.offer : m.sent.q1).tot) + '</span>' + (q.st === 'booked' ? '<span class="b ok" style="align-self:flex-start">' + ic('check') + ' rezerwacja' + (q.split ? ' · ' + T.zl(q.split.each) + ' na osobę' : '') + '</span>' : '') + '<a class="btn l sm" style="align-self:flex-start" href="#/klient/' + (q.live && String(q.who).indexOf('strony') >= 0 ? 'web' : 'mobile') + '" data-a="rStep" data-v="' + (q.st === 'booked' ? 'booked' : 'offer') + '">Zobacz u klienta</a>' : '<button type="button" class="btn" data-a="mSend" data-v="' + q.id + '">' + ic('send') + ' Wyślij ofertę</button>') + '</div></div>';
      }
      h += '</section></div>';
    } else if (m.tab === 'cal') {
      const busy = { 5: 'Wesele, Bielsko', 11: 'Koncert w kościele', 19: 'Festiwal, Kraków', 26: 'Wesele, Opole' };
      const june = {};
      list.forEach((x) => { const hit = ((x.date || '') + ' ' + (x.what || '')).match(/(\d{1,2})\s*czerw/i); if (hit) june[+hit[1]] = (x.st === 'booked' ? '' : x.offer || x.st === 'offer' || x.st === 'acc' ? 'Wstępnie: ' : '') + (x.what || 'Zapytanie'); });
      if (b.id === 'aurora' && (m.sent.q1 || T.S.f.r.st === 'booked') && T.S.f.r.pick === 'aurora') june[12] = T.S.f.r.st === 'booked' ? 'Wesele, Katowice' : 'Wstępnie: wesele';
      let g = '<div class="mg">' + ['pon', 'wt', 'śr', 'czw', 'pt', 'sob', 'nd'].map((w) => '<div class="wd">' + w + '</div>').join('') + '<div class="d out"></div>';
      for (let d = 1; d <= 30; d++) { g += '<div class="d" style="min-height:84px"><span class="n">' + d + '</span>' + (busy[d] ? '<span class="ev" style="--c:#5A1730;--cb:#F5ECEF">' + busy[d] + '</span>' : '') + (june[d] ? '<span class="ev" style="--c:#8A3D08;--cb:#FCEFE4">' + esc(june[d]) + '</span>' : '') + '</div>'; }
      for (let i = 0; i < 4; i++) g += '<div class="d out"></div>';
      const other = list.filter((x) => !/czerw/i.test((x.date || '') + ' ' + (x.what || '')) && x.st !== 'dec');
      const bandGigs = T.bandGigs(b.id);
      h += '<h2 class="serif" style="margin:0;font-size:28px">Czerwiec 2027</h2><div style="overflow-x:auto"><div style="min-width:700px">' + g + '</div></div>' + (other.length ? '<div class="note">Poza czerwcem: ' + other.map((x) => esc(x.what || x.date) + ' · ' + (x.st === 'booked' ? 'rezerwacja' : x.offer || x.st === 'offer' ? 'oferta' : x.st === 'acc' ? 'przyjęte' : 'zapytanie')).join('; ') + '</div>' : '') + (bandGigs.length ? '<div class="note">Grudzień 2026, z grafiku Tomasza Jaworka: ' + bandGigs.map((x) => D.day(x.d) + ' ' + esc(x.title) + ' · ' + esc(x.place) + ' · ' + esc(x.role)).join('; ') + '. Te dni są u niego zajęte w telefonie i w bazie filharmonii.</div>' : '') + '<p class="mut" style="margin:0;font-size:13px">Wysłana oferta blokuje termin wstępnie, akceptacja klienta zamienia go w rezerwację.</p>';
    } else if (m.tab === 'arr') {
      h += arrPane(b);
    } else if (m.tab === 'sale') {
      if (!T.VS.st().sel.mgr) h += '<div class="note v">Zespół organizuje własny koncert, np. 12 czerwca 2027 z zapytania klientki. Szukaj sali w bazie venue-scout. Zapytanie do sali z zarządcą trafia do jego skrzynki, a do pozostałych na kontakt z karty.</div>';
      h += T.VS.view('mgr');
    } else {
      const memberWhen = (name) => {
        const idGuess = String(name || '').toLowerCase().replace(/\s+/g, '.');
        const own = (T.gigsOf(idGuess) || []).concat(name === 'Tomasz Jaworek' || b.id === 'tj' ? T.bandGigs('tj') : []).slice().sort((a, c) => a.d - c.d)[0];
        return own ? '<span class="b wn">' + D.day(own.d) + ' · ' + (own.kind === 'ślub' ? 'ślub' : 'gala') + '</span>' : '<span class="b ok">wolny</span>';
      };
      h += '<div class="tw"><table class="tbl"><thead><tr><th scope="col" style="width:34%">Wykonawca</th><th scope="col" style="width:28%">Instrument</th><th scope="col" style="width:22%">Najbliższy termin</th><th scope="col">Udział</th></tr></thead><tbody>' + (b.members.length ? b.members.map((x) => '<tr><td><b>' + x[0] + '</b>' + (b.manager && x[0] === b.manager ? ' <span class="b v">manager, gra</span>' : '') + '</td><td>' + x[1] + '</td><td>' + memberWhen(x[0]) + '</td><td class="tn">' + Math.round(100 / b.members.length) + '%</td></tr>').join('') : '<tr><td colspan="4" class="mut">Ten wykonawca występuje sam. Zastępcę dobierzesz z bazy wykonawców filharmonii, gdy ktoś wypadnie.</td></tr>') + (b.id !== 'tj' ? '<tr><td><b>Tomasz Jaworek</b></td><td>' + (b.id === 'lumen' ? 'skrzypce, gościnnie' : 'solo') + '</td><td>' + memberWhen('Tomasz Jaworek') + '</td><td class="tn">gość</td></tr>' : '') + '</tbody></table></div><p class="mut" style="margin:0;font-size:13px">' + (b.manager ? esc(b.manager) + ' prowadzi zespół i sama w nim gra. ' : '') + 'Każdy członek ma własny najbliższy termin. Gość pojawia się tylko, gdy jest przypisany do zespołu.</p>';
    }
    return h + '</div>' + (T.S.ui.toast ? '' : '');
  }
  const Pn_kpi = (v, l) => '<div class="kpi"><b class="tn" style="font-size:20px;font-family:Inter,sans-serif;font-weight:700">' + v + '</b><span>' + l + '</span></div>';
  Object.assign(T.A, {
    mTab: (v) => { T.S.f.m.tab = v; },
    mSel: (v) => { T.S.f.m.sel = v; loadInquiryQuote((T.S.f.clientInq || []).find((q) => q.id === v)); },
    mBand: (v) => { T.S.f.m.band = v; const list = bandInq(); T.S.f.m.sel = list[0] ? list[0].id : ''; loadInquiryQuote(list[0]); },
    mAccept: (id) => {
      const q = managerInquiry(id || T.S.f.m.sel, ['new']);
      if (!q) { T.toast('Można przyjąć tylko nowe zapytanie tego zespołu.'); return; }
      if (!isFree(BANDS.find((x) => x.id === q.band), q.date, q.id)) { T.toast('Termin jest już wstępnie zajęty.'); return; }
      q.st = 'acc';
      if (q.channel === 'web' && T.S.cl) T.S.cl.sent[q.band] = { st: 'acc', id: q.id };
      if (q.channel === 'mobile' && T.S.f.r.inquiryId === q.id) T.S.f.r.st = 'acc';
      const b = BANDS.find((x) => x.id === q.band);
      const hit = ((b && b.members) || []).map((x) => D.PEOPLE.find((p) => p.n === x[0] && (p.etat || p.office))).filter(Boolean);
      if (hit.length) {
        T.officeTask({ key: 'inq-' + q.id, roles: ['inspektor', 'kadry'], title: 'Zespół przyjął zapytanie: ' + (b ? b.n : q.band), s: q.who + ' · ' + q.what + '. Na etacie: ' + hit.map((p) => p.n).join(', ') + '.', act: 'goPanel', v: 'obsada', cta: 'Obsada' });
        T.toast('Przyjęte. Na pulpicie filharmonii jest sprawa, bo ktoś ze składu jest na etacie.');
      } else T.toast('Przyjęte. To zespół spoza etatu, pulpit filharmonii nie dostaje sprawy.');
    },
    mExtra: (v) => { T.S.f.m.extra[v] = !T.S.f.m.extra[v]; },
    arrSet: (v) => {
      const p = v.split('|'), key = p[0], field = p[1], val = p[2];
      const st = arrState(key);
      st[field] = val; st.ready = false; st.scoreId = '';
    },
    arrCount: (v) => {
      const p = v.split('|'), st = arrState(p[0]);
      st.line = 'custom'; st.ready = false; st.scoreId = '';
      st.counts[p[1]] = Math.max(0, Math.min(6, (+st.counts[p[1]] || 0) + (+p[2] || 0)));
    },
    arrGo: (key) => {
      key = key || 'm';
      const house = key === 'c';
      const b = house ? null : (BANDS.find((x) => x.id === (T.S.f.m.band || 'aurora')) || BANDS[0]);
      if (!house && b.type !== 'Zespół kameralny') { T.toast('Aranżacje AI są dla zespołów kameralnych klasycznych.'); return; }
      const st = arrState(key);
      const piece = PIECES.find((p) => p.id === st.piece) || PIECES[0];
      const voices = st.line === 'own' ? (house ? HOUSE.slice() : ownVoices(b)) : voicesFrom(st.counts);
      if (voices.length < 2) { T.toast('Skład potrzebuje co najmniej dwóch instrumentów.'); return; }
      const ask = !house && T.S.f.m.arrAsk && T.S.f.m.arrAsk.band === b.id ? T.S.f.m.arrAsk : null;
      const rec = publishScore({ piece, voices, band: house ? 'filharmonia' : b.id, bandName: house ? 'Zespół kameralny Filharmonii' : b.n, who: house ? (T.me().n || 'Zespół') : b.n, client: ask ? ask.who : '' });
      st.ready = true; st.scoreId = rec.id; st.piece = piece.id;
      if (ask) {
        const q = bandInq().find((x) => x.id === ask.id);
        if (q) q.score = rec.id;
        if (ask.id === 'q1') T.S.f.m.sent.scoreId = rec.id;
        T.S.f.m.arrAsk = null;
      }
      T.toast(house ? 'Aranżacja jest w telefonie osób z pasującą partią i w bibliotece nut.' : 'Aranżacja jest w bibliotece nut' + (ask ? ' i przy ofercie klienta.' : '.'));
    },
    mSend: (id) => {
      const m = T.S.f.m, pr = price(m), sel = id || m.sel;
      const b = BANDS.find((x) => x.id === (m.band || 'aurora')) || BANDS[0];
      if (sel === 'q1' && b.id === 'aurora') {
        m.sent.q1 = pr;
        pr.offerDay = D.TODAY;
        if (T.S.f.r.st !== 'booked' && T.S.f.r.pick === 'aurora') { T.S.f.r.st = 'offer'; if (['sent', 'offer'].includes(T.S.f.r.step)) T.S.f.r.step = 'offer'; }
        T.toast('Oferta wysłana. Klient zobaczy ją w aplikacji.');
        return;
      }
      const q = managerInquiry(sel, ['acc']);
      if (!q) { T.toast('Ofertę można wysłać tylko po przyjęciu zapytania tego zespołu.'); return; }
      q.st = 'offer'; q.offer = pr; q.offerDay = D.TODAY;
      if (q.channel === 'web' && T.S.cl) T.S.cl.sent[q.band] = { st: 'offer', id: q.id, tot: pr.tot, pkg: pr.pkgLabel };
      if (q.channel === 'mobile' && T.S.f.r.inquiryId === q.id && T.S.f.r.st !== 'booked') { T.S.f.r.st = 'offer'; T.S.f.r.step = 'offer'; }
      if (m.extra.first && b.type === 'Zespół kameralny') {
        q.wantArr = true;
        m.arrAsk = { id: q.id, who: q.who, band: b.id };
        m.tab = 'arr';
        T.toast('Oferta wysłana. Aranżacja na życzenie czeka w zakładce Aranżacje.');
      } else T.toast('Oferta wysłana. Klient zobaczy ją w aplikacji.');
    }
  });

  /* ---------- hall bookings (web) ---------- */
  const EXT = [{ id: 'x1', room: 'foyer', d: 15, start: '09:00', end: '15:00', client: 'Konferencja Stowarzyszenia Demo', kind: 'Wynajem komercyjny', st: 'potwierdzona' }, { id: 'x2', room: 'kameralna', d: 19, start: '18:00', end: '23:00', client: 'Gala firmowa Demo sp. z o.o.', kind: 'Wynajem komercyjny', st: 'wstępna' }];
  function sale(bare) {
    const s = T.S.f.s, days = [14, 15, 16, 17, 18, 19, 20], rooms = ['koncertowa', 'kameralna', 'proby', 'foyer'];
    const ext = EXT.concat(s.extra);
    const f = s.form, clash = T.S.ev.filter((e) => e.d === +f.d && e.hall === f.room && f.start < (e.end || e.start) && e.start < f.end).concat(ext.filter((x) => x.d === +f.d && x.room === f.room && f.start < x.end && x.start < f.end));
    let h = bare ? '<div style="display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap"><p class="mut" style="margin:0;max-width:80ch">Sale Filharmonii Demo w tygodniu: próby i koncerty z harmonogramu oraz wynajem zewnętrzny, także przyjęty z wyszukiwarki sal. Próby mają pierwszeństwo.</p><button type="button" class="btn" data-a="sAdd">' + ic('plus') + ' Rezerwacja zewnętrzna</button></div>'
      : '<div class="pmain" style="max-width:1400px;margin:0 auto"><div class="phead"><div><span class="b wn">Koncepcja</span><h1 class="serif" style="margin-top:6px">Obsługa sal</h1><p>Siatka sal na tydzień: próby i koncerty z harmonogramu oraz wynajem zewnętrzny. Próby mają pierwszeństwo, a każdy wynajem widać też w harmonogramie jako blokadę.</p></div><button type="button" class="btn" data-a="sAdd">' + ic('plus') + ' Rezerwacja zewnętrzna</button></div>';
    h += '<div class="leg"><span><i style="--c:#5A1730"></i>Wydarzenia Filharmonii</span><span><i style="--c:#2F4F7A"></i>Wynajem potwierdzony</span><span><i style="--c:#8A3D08"></i>Wynajem wstępny</span></div>';
    h += '<div class="tw"><table class="tbl" style="min-width:900px"><thead><tr><th scope="col" style="width:14%">Sala</th>' + days.map((d) => '<th scope="col">' + D.wds(d) + ' ' + d + ' gru</th>').join('') + '</tr></thead><tbody>' + rooms.map((rm) => '<tr><th scope="row" style="text-align:left;vertical-align:top"><b>' + D.HALLS[rm].name + '</b><br><span class="mut" style="font-size:12px;font-weight:500">' + D.HALLS[rm].cap + ' miejsc</span></th>' + days.map((d) => '<td style="vertical-align:top;padding:6px"><div style="display:flex;flex-direction:column;gap:4px">' + T.S.ev.filter((e) => e.d === d && e.hall === rm).map((e) => '<span class="ev" style="--c:#5A1730;--cb:#F5ECEF;white-space:normal"><b>' + e.start + '</b> ' + esc(e.title) + '</span>').join('') + ext.filter((x) => x.d === d && x.room === rm).map((x) => '<span class="ev" style="--c:' + (x.st === 'potwierdzona' ? '#2F4F7A' : '#8A3D08') + ';--cb:' + (x.st === 'potwierdzona' ? '#E8EEF6' : '#FCEFE4') + ';white-space:normal"><b>' + x.start + '</b> ' + esc(x.client) + '</span>').join('') + '</div></td>').join('') + '</tr>').join('') + '</tbody></table></div>';
    if (s.add) {
      h += '<section class="box" style="max-width:720px"><div class="hd"><h2>Nowa rezerwacja zewnętrzna</h2><button type="button" class="ib" data-a="sAdd" aria-label="Zamknij">' + ic('x') + '</button></div><div class="grid" style="grid-template-columns:1fr 1fr;gap:10px"><div class="fld" style="grid-column:1/-1"><label for="sC">Klient</label><input id="sC" class="in" data-m="f.s.form.client" value="' + esc(f.client) + '"></div><div class="fld"><label for="sR">Sala</label><select id="sR" class="in" data-m="f.s.form.room">' + rooms.map((x) => '<option value="' + x + '"' + (x === f.room ? ' selected' : '') + '>' + D.HALLS[x].name + '</option>').join('') + '</select></div><div class="fld"><label for="sD">Dzień</label><select id="sD" class="in" data-m="f.s.form.d">' + days.map((d) => '<option value="' + d + '"' + (d === +f.d ? ' selected' : '') + '>' + d + ' gru, ' + D.wds(d) + '</option>').join('') + '</select></div><div class="fld"><label for="sS">Od</label><input id="sS" class="in" type="time" data-m="f.s.form.start" data-live value="' + f.start + '"></div><div class="fld"><label for="sE">Do</label><input id="sE" class="in" type="time" data-m="f.s.form.end" data-live value="' + f.end + '"></div></div>'
        + (clash.length ? '<div class="note wn">' + ic('alert') + ' Kolizja: ' + clash.map((c) => esc(c.title || c.client) + ' ' + c.start + '–' + (c.end || '')).join(', ') + '. Wynajem w tym czasie wymaga zgody inspektora.</div>' : '<div class="note ok">' + ic('check') + ' Sala wolna. Rezerwacja wstępna zablokuje termin w harmonogramie.</div>')
        + '<div style="display:flex;gap:8px"><button type="button" class="btn" data-a="sSave">' + (clash.length ? 'Wyślij do inspektora' : 'Zapisz jako wstępną') + '</button><button type="button" class="btn g" data-a="sAdd">Anuluj</button></div></section>';
    }
    return bare ? h : h + '</div>';
  }
  Object.assign(T.F, { sale, EXT });
  Object.assign(T.A, {
    sAdd: () => { T.S.f.s.add = !T.S.f.s.add; },
    sSave: () => {
      const s = T.S.f.s, f = s.form;
      if (T.minutes(f.start) == null || T.minutes(f.end) == null || T.minutes(f.end) <= T.minutes(f.start)) { T.toast('Podaj poprawny zakres godzin.'); return; }
      const month = +(f.month || 12), year = +(f.year || (month === 1 ? 2027 : 2026)), day = +f.d;
      const clash = T.S.ev.some((e) => e.d === day && e.hall === f.room && T.timeOverlap(f.start, f.end, e.start, e.end || e.start))
        || EXT.concat(s.extra).some((x) => ((x.month != null ? +x.month : 12) === month) && ((x.day != null ? +x.day : +x.d) === day) && x.room === f.room && T.timeOverlap(f.start, f.end, x.start, x.end));
      const rec = { id: 'x' + Date.now().toString(36), room: f.room, d: day, day, month, year, start: f.start, end: f.end, client: f.client, kind: f.kind, st: clash ? 'pending_approval' : 'wstępna' };
      s.add = false;
      if (clash) {
        (T.S.rentalRequests = T.S.rentalRequests || []).push(rec);
        T.officeTask({ key: 'sala-' + rec.id, roles: ['inspektor'], title: 'Wynajem wymaga zgody: ' + f.client, s: (D.HALLS[f.room] ? D.HALLS[f.room].name : f.room) + ', ' + day + ' gru ' + f.start + '–' + f.end, act: 'rentalApprove', v: rec.id, cta: 'Zatwierdź wynajem' });
        T.toast('Wysłane do inspektora: termin koliduje. Rezerwacja nie blokuje sali przed zgodą.');
        return;
      }
      s.extra.push(rec);
      T.toast('Zapisano rezerwację wstępną. Widać ją w harmonogramie biura.');
    },
    rentalApprove: (id) => {
      const req = (T.S.rentalRequests || []).find((x) => x.id === id && x.st === 'pending_approval');
      if (!req) { T.toast('Brak oczekującego wynajmu.'); return; }
      const clash = T.S.ev.some((e) => e.d === +req.d && e.hall === req.room && T.timeOverlap(req.start, req.end, e.start, e.end || e.start))
        || EXT.concat(T.S.f.s.extra || []).some((x) => x.room === req.room && ((x.month != null ? +x.month : 12) === +(req.month || 12)) && ((x.day != null ? +x.day : +x.d) === +req.d) && T.timeOverlap(req.start, req.end, x.start, x.end));
      if (clash) { T.toast('Harmonogram się zmienił: nadal jest kolizja.'); return; }
      req.st = 'wstępna';
      T.S.f.s.extra.push(Object.assign({}, req));
      T.closeTasks('sala-' + req.id);
      T.toast('Wynajem zatwierdzony i wpisany do harmonogramu.');
    },
    rentalReject: (id) => {
      const req = (T.S.rentalRequests || []).find((x) => x.id === id && x.st === 'pending_approval');
      if (!req) return;
      req.st = 'rejected';
      T.closeTasks('sala-' + req.id);
      T.toast('Wynajem odrzucony.');
    }
  });
})();
