/* Hall catalog built on the venue-scout snapshot: search, the simulated assistant, availability and shared views. */
(function () {
  const T = window.T, D = T.D, esc = T.esc, ic = T.ic;
  const RAW = window.T_VENUES || [], META = window.T_VENUES_META || { count: RAW.length, cities: 0, at: '' };
  const KIND = { filharmonia: 'Filharmonia', teatr: 'Teatr / opera', dom_kultury: 'Dom kultury', klub: 'Klub', hala: 'Hala', inna: 'Inna' };
  const CAPS = [['all', 'Dowolna'], ['100', 'od 100'], ['300', 'od 300'], ['800', 'od 800']];
  const MONTHS = { 12: ['grudzień 2026', 'grudnia', 2], 1: ['styczeń 2027', 'stycznia', 5] };
  const CTX = {
    web: { who: 'Klient serwisu', iq: { who: 'Fundacja Demo', date: '', pick: '', msg: 'Koncert kameralny dla około 200 osób, wieczorem, z próbą w dniu koncertu.' } },
    phone: { who: 'Klient serwisu (telefon)', iq: { who: 'Fundacja Demo', date: '', pick: '', msg: 'Koncert kameralny dla około 200 osób, wieczorem.' } },
    mgr: { who: 'Kwartet Aurora (manager zespołu)', iq: { who: 'Kwartet Aurora', date: '12 czerwca 2027', pick: '', msg: 'Koncert kwartetu smyczkowego, około 150 osób, próba akustyczna 2 godziny przed.' } },
    panel: { who: 'Filharmonia Demo (inspektor)', iq: { who: 'Filharmonia Demo', date: '', pick: '', msg: 'Koncert gościnny orkiestry: około 70 osób na scenie, dwie próby, garderoby dla sekcji.' } }
  };
  const TUTTI_PRICE = {
    koncertowa: [['Sala koncertowa, wydarzenie do 6 godzin', '9 000 zł netto', 'wydarzenie'], ['Próba z obsługą sceny', '1 200 zł netto', 'godzina']],
    kameralna: [['Sala kameralna z fortepianem Steinway D', '2 400 zł netto', 'do 4 godzin'], ['Konferencja bez fortepianu', '350 zł netto', 'godzina']],
    proby: [['Sala prób A', '180 zł netto', 'godzina']],
    foyer: [['Foyer, wydarzenie lub bankiet', '1 500 zł netto', 'do 5 godzin']]
  };
  const EX = ['sala na 300 osób w Katowicach z nagłośnieniem', 'filharmonia z cennikiem do 8 godzin', 'klub jazzowy we Wrocławiu', 'sala w Rzeszowie od 600 miejsc'];

  const ACCOUNTS = [
    { id: 'fd', n: 'Anna Leśniewska', org: 'Filharmonia Demo', kind: 'filharmonia', city: 'Katowice', mail: 'wynajem@filharmonia-demo.example' },
    { id: 'dk', n: 'Hanna Król', org: 'Dom Kultury Lutnia', kind: 'dom_kultury', city: 'Katowice', mail: 'hanna.krol@lutnia.example' },
    { id: 'klub', n: 'Igor Biel', org: 'Klub Nuta', kind: 'klub', city: 'Wrocław', mail: 'igor.biel@nuta.example' }
  ];
  const st = () => {
    const S = T.S;
    if (!S.vs) S.vs = {};
    const v = S.vs;
    if (!ACCOUNTS.some((a) => a.id === v.acct)) v.acct = 'fd';
    ['ask', 'sel', 'sent', 'own', 'cal'].forEach((k) => { v[k] = v[k] || {}; });
    v.f = v.f || {}; v.chat = v.chat || {}; v.iq = v.iq || {};
    v.inq = v.inq || [];
    v.calM = v.calM || 12;
    ['oq', 'url', 'mine', 'orig', 'edit'].forEach((k) => { if (v[k] == null) v[k] = ''; });
    v.otab = v.otab || 'mine';
    if (v.form === undefined) v.form = null;
    Object.keys(CTX).forEach((c) => {
      v.f[c] = v.f[c] || { city: 'all', kind: 'all', cap: 'all', q: '' };
      v.chat[c] = v.chat[c] || [];
      v.iq[c] = v.iq[c] || JSON.parse(JSON.stringify(CTX[c].iq));
      if (v.ask[c] == null) v.ask[c] = '';
      if (v.sel[c] == null) v.sel[c] = '';
    });
    return v;
  };

  const lines = (s) => String(s || '').split('\n').map((x) => x.trim()).filter(Boolean);
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
  const fromScout = (r) => ({
    key: r.key, name: r.name, city: r.city, address: r.address, kind: r.kind, capacity: r.capacity, website: r.website,
    email: r.contactEmail, phone: r.contactPhone, technical: r.technical, equipment: r.equipment || [], backstage: r.backstage,
    available: r.rental.available, spaces: r.rental.spaces || [], pricing: r.rental.pricing || [], conditions: r.rental.conditions || [],
    howToInquire: r.rental.howToInquire, sources: r.sources || [], confidence: r.confidence, updatedAt: r.updatedAt, origin: 'scout', managed: false
  });
  const fromTutti = (k) => {
    const hl = D.HALLS[k], t = hl.tech || {};
    return {
      key: 'fd-' + k, hall: k, name: hl.name + ', Filharmonia Demo', city: 'Katowice', address: hl.addr, kind: k === 'proby' ? 'inna' : 'filharmonia', capacity: hl.cap, website: null,
      email: 'sale@filharmonia-demo.example', phone: null,
      technical: [t.stage && 'Scena: ' + t.stage, t.acoustic && 'Akustyka: ' + t.acoustic, t.light && 'Światło: ' + t.light].filter(Boolean).join('. ') || null,
      equipment: t.sound ? ['nagłośnienie: ' + t.sound] : [], backstage: t.back || null, available: true,
      spaces: [{ name: hl.name, capacity: hl.cap, uses: hl.desc || null }],
      pricing: (TUTTI_PRICE[k] || [['Wynajem sali', 'wycena indywidualna', null]]).map((p) => ({ label: p[0], amountText: p[1], unit: p[2], sourceUrl: null })),
      conditions: ['Próby i koncerty Filharmonii mają pierwszeństwo.'], howToInquire: 'Formularz zapytania poniżej. Odpowiedź w ciągu 2 dni roboczych.',
      sources: [], photos: hl.photos || 0, origin: 'tutti', managed: true
    };
  };

  const acct = () => ACCOUNTS.find((a) => a.id === st().acct) || ACCOUNTS[0];
  const owns = (x, accountId) => {
    const id = accountId || acct().id;
    if (!x) return false;
    if (x.origin === 'tutti') return id === 'fd';
    if (x.origin === 'owner') return x.owner === id;
    return false;
  };
  const canEdit = (x) => !!(x && x.origin === 'owner' && owns(x));
  const mine = () => {
    const a = acct(), own = Object.values(st().own).filter((o) => o.published && o.owner === a.id);
    return (a.id === 'fd' ? Object.keys(D.HALLS).filter((k) => !D.HALLS[k].ext).map(fromTutti) : []).concat(own);
  };
  const all = () => {
    const v = st();
    const own = Object.values(v.own).filter((o) => o.published);
    const taken = new Set(own.map((o) => o.key));
    const tutti = Object.keys(D.HALLS).filter((k) => !D.HALLS[k].ext).map(fromTutti);
    return tutti.concat(own, RAW.map(fromScout).filter((x) => !taken.has(x.key)));
  };
  const get = (key) => all().find((x) => x.key === key) || null;
  const scout = (key) => { const r = RAW.find((x) => x.key === key); return r ? fromScout(r) : null; };
  const filled = (x) => (x.capacity ? 1 : 0) + (x.technical ? 1 : 0) + (x.equipment.length ? 1 : 0) + (x.backstage ? 1 : 0);
  const missing = (x) => [!x.capacity && 'liczba miejsc', !x.technical && 'dane techniczne', !x.equipment.length && 'wyposażenie', !x.backstage && 'zaplecze', x.available == null && 'czy wynajmuje'].filter(Boolean);
  const text = (x) => [x.name, x.technical, x.backstage, x.equipment.join(' '), x.spaces.map((s) => s.name + ' ' + (s.uses || '')).join(' ')].join(' ').toLowerCase();

  function search(f) {
    const q = (f.q || '').toLowerCase().split(/\s+/).filter(Boolean);
    return all().filter((x) => (f.city === 'all' || x.city === f.city) && (f.kind === 'all' || x.kind === f.kind)
      && (f.cap === 'all' || (x.capacity || 0) >= +f.cap) && q.every((w) => text(x).includes(w)))
      .sort((a, b) => (b.managed - a.managed) || (filled(b) - filled(a)) || a.city.localeCompare(b.city, 'pl') || a.name.localeCompare(b.name, 'pl'));
  }
  const cities = () => [...new Set(all().map((x) => x.city))].sort((a, b) => a.localeCompare(b, 'pl'));

  /* The assistant reads the request the way the bot would: place, size, kind and equipment words. */
  function parse(s) {
    const t = s.toLowerCase(), f = { city: 'all', kind: 'all', cap: 'all', q: '' };
    const city = cities().find((c) => t.includes(c.toLowerCase().slice(0, Math.max(4, c.length - 2))));
    if (city) f.city = city;
    const n = t.match(/(\d[\d\s]{1,5})\s*(os|osób|osoby|miejsc|widz|krzes)/) || t.match(/od\s*(\d{2,5})/);
    if (n) f.cap = String(parseInt(n[1].replace(/\s/g, ''), 10));
    if (/filharmon/.test(t)) f.kind = 'filharmonia';
    else if (/teatr|oper/.test(t)) f.kind = 'teatr';
    else if (/klub|jazz|rock|blues/.test(t)) f.kind = 'klub';
    else if (/hal[aię]|aren/.test(t)) f.kind = 'hala';
    else if (/dom kultury|ośrod/.test(t)) f.kind = 'dom_kultury';
    const eq = [['nagłośn', 'nagłośn'], ['oświetl', 'oświetl'], ['światł', 'świat'], ['fortepian', 'fortepian'], ['garderob', 'garderob'], ['projektor', 'projektor']].filter((w) => t.includes(w[0])).map((w) => w[1]);
    f.q = eq.join(' ');
    return f;
  }

  function ask(ctx, q) {
    const v = st(), f = parse(q), loose = Object.assign({}, f, { cap: 'all' });
    const res = search(f), skipped = f.cap !== 'all' ? search(loose).filter((x) => !x.capacity).length : 0;
    v.f[ctx] = f; v.sel[ctx] = '';
    v.chat[ctx].push({ who: 'me', text: q }, { who: 'bot', ctx, f, keys: res.map((x) => x.key), skipped });
    v.chat[ctx] = v.chat[ctx].slice(-6);
    return res;
  }

  const MSTATE = { free: 'f', hold: 'pt', busy: 'bz' };
  function dayNumForMonth(m, d) {
    if (+m === 12) return +d;
    if (+m === 1) return 31 + (+d);
    return null;
  }
  function rentalOnDay(e, m, d) {
    if (e.year != null && e.month != null && e.day != null) return +e.year === (+m === 1 ? 2027 : 2026) && +e.month === +m && +e.day === +d;
    if (+m === 12) return +e.d === +d;
    return false;
  }
  function dayState(x, m, d) {
    if (!x.managed) return null;
    const own = st().cal[x.key] || {};
    if (own[m + '-' + d]) return own[m + '-' + d];
    if (x.origin === 'tutti') {
      const day = dayNumForMonth(m, d);
      const evs = day == null ? [] : T.S.ev.filter((e) => e.hall === x.hall && e.d === day);
      const pending = (T.S.rentalRequests || []).filter((e) => e.st === 'pending_approval' && e.room === x.hall && rentalOnDay(e, m, d));
      const ext = ((T.F && T.F.EXT) || []).concat(T.S.f.s.extra || []).filter((e) => e.room === x.hall && rentalOnDay(e, m, d));
      const n = evs.length + ext.length;
      if (n >= 2 || evs.some((e) => e.kind === 'koncert')) return 'busy';
      if (n || pending.length) return 'hold';
      return 'free';
    }
    return 'free';
  }
  const dateLabel = (md) => { const [m, d] = String(md).split('-'); return MONTHS[m] ? d + ' ' + MONTHS[m][1] + (m === '1' ? ' 2027' : ' 2026') : md; };
  function cal(x, mode, ctx) {
    const v = st(), m = +v.calM, pick = ctx && v.iq[ctx] ? v.iq[ctx].pick : '';
    let h = '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">' + [12, 1].map((k) => '<button type="button" class="chip' + (m === k ? ' on' : '') + '" aria-pressed="' + (m === k) + '" data-a="set" data-v="vs.calM|' + k + '">' + MONTHS[k][0] + '</button>').join('') + '</div>';
    let g = ['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd'].map((w) => '<span class="wd">' + w + '</span>').join('');
    for (let d = 1; d <= 31; d++) {
      const s = dayState(x, m, d), cls = MSTATE[s], pos = d === 1 ? ' style="grid-column-start:' + MONTHS[m][2] + '"' : '', md = m + '-' + d;
      const lbl = d + ' ' + MONTHS[m][1] + ', ' + (s === 'free' ? 'wolne' : s === 'hold' ? 'wstępnie zajęte' : 'zajęte');
      if (mode === 'edit') g += '<button type="button" class="' + cls + '"' + pos + ' data-a="vsDay" data-v="' + x.key + '|' + md + '" aria-label="' + lbl + '. Kliknij, żeby zmienić.">' + d + '</button>';
      else if (mode === 'pick' && m === 12 && d < D.TODAY) g += '<span class="' + cls + '"' + pos + ' style="opacity:.4" title="' + d + ' grudnia, minęło">' + d + '</span>';
      else if (mode === 'pick' && s === 'free') g += '<button type="button" class="' + cls + (pick === md ? ' sel' : '') + '"' + pos + ' aria-pressed="' + (pick === md) + '" data-a="set" data-v="vs.iq.' + ctx + '.pick|' + md + '" aria-label="' + lbl + '">' + d + '</button>';
      else g += '<span class="' + cls + '"' + pos + ' title="' + lbl + '">' + d + '</span>';
    }
    return h + '<div class="dcal" style="flex:none">' + g + '</div><div class="leg"><span><i style="--c:#1E6B47"></i>wolne</span><span><i style="--c:#8A3D08"></i>wstępnie</span><span><i style="--c:#B5A7AC"></i>zajęte</span></div>';
  }

  const origin = (x) => x.origin === 'tutti' ? '<span class="b v">Filharmonia Demo</span>' : x.origin === 'owner' ? '<span class="b ok">' + ic('check') + ' zweryfikowane przez zarządcę</span>' : '<span class="b vsb">z publicznych źródeł (venue-scout)' + ({ high: ' · pewność wysoka', medium: ' · pewność średnia', low: ' · pewność niska' }[x.confidence] || '') + '</span>';
  const avail = (x) => x.managed ? '<span class="b ok">' + ic('cal') + ' kalendarz</span>' : '<span class="b">dostępność: zapytaj</span>';
  const unit = (p) => {
    const u = p.unit === 'h' ? 'godzina' : p.unit, a = String(p.amountText || '').toLowerCase();
    if (!u) return '';
    return a.includes(u.toLowerCase().slice(0, 4)) || (u === 'godzina' && /godz|\/\s*h|\dh\b|\sh\b/.test(a)) ? '' : u;
  };
  const price = (p) => '<span class="tn">' + esc(p.amountText || 'kwota niepodana') + '</span>' + (unit(p) ? ' <span class="mut">· ' + esc(unit(p)) + '</span>' : '');
  const src = (u) => u ? '<a class="vssrc" href="' + esc(u) + '" target="_blank" rel="noopener">' + ic('link') + ' ' + esc(host(u)) + '</a>' : '';
  const hue = (s) => [...s].reduce((a, ch) => a + ch.charCodeAt(0), 0) * 37 % 360;
  const plural = (n, one, few, many) => n === 1 ? one : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) ? few : many;
  const capTxt = (x) => x.capacity ? x.capacity + ' miejsc' : 'liczba miejsc nieznana';

  function botReply(m) {
    const xs = m.keys.map(get).filter(Boolean);
    const where = m.f.city !== 'all' ? ' w mieście ' + esc(m.f.city) : '';
    if (!xs.length) return '<p>Nie mam w bazie sali' + where + ', która spełnia te warunki' + (m.skipped ? '. Pominąłem ' + m.skipped + ' ' + plural(m.skipped, 'salę', 'sale', 'sal') + ' bez podanej liczby miejsc' : '') + '. Spróbuj innego miasta albo mniejszej widowni.</p>';
    let h = '<p>Znalazłem ' + xs.length + ' ' + plural(xs.length, 'salę', 'sale', 'sal') + where + '. Klucze kart z bazy:</p><ul>';
    h += xs.slice(0, 3).map((x) => { const p = x.pricing[0], miss = missing(x); return '<li><button type="button" class="lnk" data-a="vsOpen" data-v="' + m.ctx + '|' + x.key + '">' + esc(x.name) + '</button> <span class="mut">(' + esc(x.key) + ')</span><br>wynajem: ' + (x.available === true ? 'tak' : x.available === false ? 'nie' : 'nieznane') + (p ? ' · ' + esc(p.amountText || '') + (unit(p) ? ' / ' + esc(unit(p)) : '') + (p.sourceUrl ? ' · źródło: ' + esc(host(p.sourceUrl)) : '') : '') + (miss.length ? '<br><span class="mut">brak w źródle: ' + miss.join(', ') + '</span>' : '') + '</li>'; }).join('');
    h += '</ul>' + (xs.length > 3 ? '<p class="mut">Pozostałe ' + (xs.length - 3) + ' są na liście poniżej.</p>' : '');
    if (m.skipped) h += '<p class="mut">Pominąłem ' + m.skipped + ' ' + plural(m.skipped, 'salę', 'sale', 'sal') + ' bez podanej liczby miejsc.</p>';
    return h + '<p class="mut">Dostępności nie znam. Kalendarz mają tylko sale prowadzone przez zarządcę.</p>';
  }

  const QW = { 'nagłośn': 'nagłośnienie', 'oświetl': 'oświetlenie', 'świat': 'światło', 'garderob': 'garderoby' };
  const qLabel = (q) => q.split(' ').map((w) => QW[w] || w).join(', ');
  function searchBox(ctx) {
    const v = st(), f = v.f[ctx], chat = v.chat[ctx].slice(-2), ph = ctx === 'phone';
    let h = '<div class="vsask' + (ph ? ' ph' : '') + '"><div class="vshd"><span class="av" style="width:32px;height:32px;border-radius:10px">' + ic('search') + '</span><span style="display:flex;flex-direction:column"><b>Zapytaj venue-scout</b><span class="mut" style="font-size:12px">asystent bazy sal · ' + META.count + ' sal z cennikiem w ' + META.cities + ' miastach</span></span></div>';
    h += chat.map((m) => m.who === 'me' ? '<div class="vsmsg me">' + esc(m.text) + '</div>' : '<div class="vsmsg bot">' + botReply(m) + '</div>').join('');
    h += '<div class="vsin"><label class="sr" for="vsq-' + ctx + '">Zapytanie do venue-scout</label><input id="vsq-' + ctx + '" class="in" data-m="vs.ask.' + ctx + '" data-enter="vsgo-' + ctx + '" value="' + esc(v.ask[ctx]) + '" placeholder="np. ' + EX[ctx === 'mgr' ? 2 : 0] + '"><button type="button" id="vsgo-' + ctx + '" class="btn" data-a="vsAsk" data-v="' + ctx + '" aria-label="Zapytaj">' + ic('send') + '</button></div>';
    if (!chat.length) h += '<div style="display:flex;gap:6px;flex-wrap:wrap">' + EX.slice(0, ph ? 2 : 4).map((e) => '<button type="button" class="chip" data-a="vsAskEx" data-v="' + ctx + '|' + e + '">' + e + '</button>').join('') + '</div>';
    h += '</div>';
    const capOn = CAPS.some((c) => c[0] === f.cap);
    h += '<div class="vsflt"><div class="fld" style="flex:0 1 200px"><label for="vsc-' + ctx + '">Miasto</label><select id="vsc-' + ctx + '" class="in" data-m="vs.f.' + ctx + '.city"><option value="all">Wszystkie miasta</option>' + cities().map((c) => '<option' + (c === f.city ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></div>'
      + '<div class="fld"><span class="lbl">Rodzaj</span><div style="display:flex;gap:6px;flex-wrap:wrap">' + [['all', 'Wszystkie']].concat(Object.keys(KIND).map((k) => [k, KIND[k]])).filter((k) => !ph || ['all', 'filharmonia', 'teatr', 'dom_kultury', 'klub'].includes(k[0])).map((k) => '<button type="button" class="chip' + (f.kind === k[0] ? ' on' : '') + '" aria-pressed="' + (f.kind === k[0]) + '" data-a="set" data-v="vs.f.' + ctx + '.kind|' + k[0] + '">' + k[1] + '</button>').join('') + '</div></div>'
      + '<div class="fld"><span class="lbl">Liczba miejsc</span><div style="display:flex;gap:6px;flex-wrap:wrap">' + CAPS.map((c) => '<button type="button" class="chip' + (f.cap === c[0] ? ' on' : '') + '" aria-pressed="' + (f.cap === c[0]) + '" data-a="set" data-v="vs.f.' + ctx + '.cap|' + c[0] + '">' + c[1] + '</button>').join('') + (capOn ? '' : '<button type="button" class="chip on" data-a="set" data-v="vs.f.' + ctx + '.cap|all">od ' + esc(f.cap) + ' ' + ic('x') + '</button>') + (f.q ? '<button type="button" class="chip on" data-a="set" data-v="vs.f.' + ctx + '.q|" aria-label="Usuń filtr: ' + esc(qLabel(f.q)) + '">' + esc(qLabel(f.q)) + ' ' + ic('x') + '</button>' : '') + '</div></div></div>';
    return h;
  }

  function card(x, ctx) {
    const p = x.pricing[0];
    if (ctx === 'phone') return '<button type="button" class="evt" data-a="vsOpen" data-v="phone|' + x.key + '"><span class="av" style="width:52px;height:52px;border-radius:14px">' + ic(x.kind === 'klub' ? 'music' : 'pin') + '</span><span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;align-items:flex-start"><span class="t">' + esc(x.name) + '</span><span class="s">' + esc(x.city) + ' · ' + capTxt(x) + '</span>' + (p ? '<span class="s">' + price(p) + '</span>' : '') + '<span style="display:flex;gap:4px;flex-wrap:wrap">' + avail(x) + (x.origin !== 'scout' ? origin(x) : '') + '</span></span>' + T.chev() + '</button>';
    return '<button type="button" class="ccard" data-a="vsOpen" data-v="' + ctx + '|' + x.key + '"><span class="img" style="--h:' + hue(x.key) + ';height:96px"><span class="serif" style="font-size:20px;line-height:1.1">' + esc(x.name) + '</span></span><span class="bd"><span class="mut" style="font-size:13px">' + esc(x.city) + ' · ' + KIND[x.kind] + ' · ' + capTxt(x) + '</span>' + (p ? '<span style="font-size:14px">' + price(p) + (x.pricing.length > 1 ? ' <span class="mut">+' + (x.pricing.length - 1) + '</span>' : '') + '</span>' : '') + '<span style="display:flex;gap:6px;flex-wrap:wrap">' + origin(x) + avail(x) + (st().sent[ctx + ':' + x.key] ? '<span class="b vv">zapytanie wysłane</span>' : '') + '</span></span></button>';
  }
  function list(ctx) {
    const xs = search(st().f[ctx]);
    if (!xs.length) return '<div class="note">Żadna sala nie pasuje do filtrów. Zmień miasto albo liczbę miejsc.</div>';
    return '<span class="mut" style="font-size:13px">' + xs.length + ' ' + plural(xs.length, 'sala', 'sale', 'sal') + '</span>' + (ctx === 'phone' ? xs.map((x) => card(x, ctx)).join('') : '<div class="cgrid">' + xs.map((x) => card(x, ctx)).join('') + '</div>');
  }

  function inquiryForm(x, ctx) {
    const v = st(), q = v.iq[ctx], sent = v.sent[ctx + ':' + x.key];
    if (sent === 'inq') {
      const r = v.inq.find((i) => i.key === x.key && i.ctx === ctx), s = r ? r.st : 'new';
      return '<div class="note ' + (s === 'no' ? 'wn' : 'ok') + '">' + ic(s === 'no' ? 'alert' : 'check') + ' ' + (s === 'ok' ? 'Zarządca zaakceptował wstępnie: ' + dateLabel(r.date) + '. Termin jest zablokowany w kalendarzu sali.' : s === 'no' ? 'Zarządca odrzucił zapytanie o ' + dateLabel(r.date) + '. Wybierz inny dzień.' : 'Zapytanie o ' + (r ? dateLabel(r.date) : 'termin') + ' trafiło do zarządcy sali. Czeka na odpowiedź.') + '</div>'
        + (s === 'no' ? '<button type="button" class="btn l sm" style="align-self:flex-start" data-a="set" data-v="vs.sent.' + ctx + ':' + x.key + '|">Nowe zapytanie</button>' : '<a class="btn l sm" style="align-self:flex-start" href="#/sala" data-a="set" data-v="vs.otab|zap">Zobacz na koncie zarządcy</a>');
    }
    if (sent === 'mail') return '<div class="note ok">' + ic('mail') + ' Zapytanie wyślemy na kontakt z karty sali. Ta sala nie ma jeszcze zarządcy w Tutti.</div>';
    const ok = x.managed ? !!q.pick : !!String(q.date).trim();
    return (x.managed ? '<p class="mut" style="margin:0;font-size:13px">' + (q.pick ? 'Wybrany dzień: <b>' + dateLabel(q.pick) + '</b>.' : 'Wybierz wolny dzień w kalendarzu.') + '</p>' : '<div class="fld"><label for="vqd-' + ctx + '">Termin</label><input id="vqd-' + ctx + '" class="in" data-m="vs.iq.' + ctx + '.date" data-live value="' + esc(q.date) + '" placeholder="np. 14 marca 2027"></div>')
      + '<div class="fld"><label for="vqw-' + ctx + '">Organizator</label><input id="vqw-' + ctx + '" class="in" data-m="vs.iq.' + ctx + '.who" value="' + esc(q.who) + '"></div><div class="fld"><label for="vqm-' + ctx + '">Wiadomość</label><textarea id="vqm-' + ctx + '" class="in" rows="3" data-m="vs.iq.' + ctx + '.msg">' + esc(q.msg) + '</textarea></div>'
      + (x.managed ? '' : '<p class="mut" style="margin:0;font-size:13px">Sala nie ma zarządcy w Tutti. Zapytanie pójdzie na kontakt z karty: ' + esc(x.howToInquire || x.email || x.website || 'brak w źródle') + '</p>')
      + '<button type="button" class="btn" data-a="vsInquire" data-v="' + ctx + '|' + x.key + '"' + (ok ? '' : ' disabled') + '>' + ic('send') + ' Zapytaj o termin</button>';
  }
  function detail(x, ctx) {
    const ph = ctx === 'phone', miss = x.origin === 'scout' ? missing(x) : [];
    const sec = (t) => '<h3 style="margin:6px 0 0;font-size:' + (ph ? 15 : 16) + 'px">' + t + '</h3>';
    let info = '<div style="display:flex;gap:6px;flex-wrap:wrap">' + origin(x) + '<span class="b">' + KIND[x.kind] + '</span><span class="b">' + capTxt(x) + '</span>' + (x.available === true ? '<span class="b ok">wynajem: tak</span>' : x.available === false ? '<span class="b">wynajem: nie</span>' : '<span class="b">wynajem: nieznane</span>') + '</div>';
    if (x.photos) info += T.photos(x.photos, ph ? 64 : 90);
    if (x.spaces.length) info += sec('Przestrzenie') + '<div>' + x.spaces.map((s) => '<div class="vsrow"><span>' + esc(s.name) + (s.uses ? '<br><span class="mut" style="font-size:12px">' + esc(s.uses) + '</span>' : '') + '</span><b class="tn">' + (s.capacity ? s.capacity + ' miejsc' : '–') + '</b></div>').join('') + '</div>';
    if (x.technical) info += sec('Dane techniczne') + '<p style="margin:0;line-height:1.55;color:#4A3D42">' + esc(x.technical) + '</p>';
    if (x.equipment.length) info += sec('Wyposażenie') + '<div style="display:flex;gap:6px;flex-wrap:wrap">' + x.equipment.map((e) => '<span class="b">' + esc(e) + '</span>').join('') + '</div>';
    if (x.backstage) info += sec('Zaplecze') + '<p style="margin:0;line-height:1.55;color:#4A3D42">' + esc(x.backstage) + '</p>';
    info += sec('Cennik') + '<div>' + x.pricing.map((p) => '<div class="vsrow"><span>' + esc(p.label) + (p.sourceUrl ? '<br>' + src(p.sourceUrl) : '') + '</span><b>' + price(p) + '</b></div>').join('') + '</div>'
      + (x.origin === 'scout' ? '<p class="mut" style="margin:0;font-size:12px">Stawki są dosłownym tekstem ze źródła. venue-scout ich nie przelicza.</p>' : x.origin === 'owner' ? '<p class="mut" style="margin:0;font-size:12px">Cennik od zarządcy sali.</p>' : '');
    if (x.conditions.length) info += sec('Warunki') + '<ul style="margin:0;padding-left:18px;line-height:1.5">' + x.conditions.map((c) => '<li>' + esc(c) + '</li>').join('') + '</ul>';
    if (miss.length) info += '<div class="note">Źródło nie podaje: ' + miss.join(', ') + '. venue-scout nie uzupełnia tych pól sam.</div>';
    if (x.sources.length) info += sec('Źródła') + '<div style="display:flex;flex-direction:column;gap:4px">' + x.sources.map((s) => '<span style="font-size:13px">' + esc(s.title || host(s.url)) + ' ' + src(s.url) + '</span>').join('') + '</div>';
    const side = sec(x.managed ? 'Dostępność' : 'Dostępność: zapytaj') + (x.managed ? cal(x, 'pick', ctx) : '<p class="mut" style="margin:0;font-size:13px">venue-scout nie zna kalendarza tej sali. Gdy zarządca przejmie kartę w Tutti, wolne terminy pojawią się tutaj.</p>') + sec('Zapytanie') + inquiryForm(x, ctx);
    const head = '<div style="display:flex;flex-direction:column;gap:4px"><button type="button" class="btn g sm" style="align-self:flex-start" data-a="set" data-v="vs.sel.' + ctx + '|">' + ic('back') + ' Wszystkie sale</button><h2 class="serif" style="margin:0;font-size:' + (ph ? 26 : 32) + 'px;line-height:1.1">' + esc(x.name) + '</h2><span class="mut" style="font-size:14px">' + esc(x.address || x.city) + '</span></div>';
    if (ph) return head + info + side;
    return head + '<div class="cdet" style="display:grid;grid-template-columns:minmax(0,1.5fr) minmax(280px,1fr);gap:24px;align-items:start"><div style="display:flex;flex-direction:column;gap:10px;min-width:0">' + info + '</div><aside class="box" style="position:sticky;top:76px;gap:10px">' + side + '</aside></div>';
  }
  function view(ctx) {
    const v = st(), x = v.sel[ctx] && get(v.sel[ctx]);
    if (x) return detail(x, ctx);
    return searchBox(ctx) + list(ctx);
  }

  /* ---------- hall owner: form draft and publishing ---------- */
  const blankForm = () => { const a = acct(); return { name: '', city: a.city, address: '', kind: a.kind, capacity: '', website: '', email: a.mail, technical: '', equipment: '', backstage: '', spaces: '', pricing: [{ label: '', amountText: '', unit: '' }], conditions: '', howToInquire: '' }; };
  const formFrom = (x) => ({ name: x.name, city: x.city, address: x.address || '', kind: x.kind, capacity: x.capacity ? String(x.capacity) : '', website: x.website || '', email: x.email || '', technical: x.technical || '', equipment: x.equipment.join('\n'), backstage: x.backstage || '', spaces: x.spaces.map((s) => s.name + (s.capacity ? '; ' + s.capacity : '')).join('\n'), pricing: x.pricing.map((p) => ({ label: p.label || '', amountText: p.amountText || '', unit: p.unit || '' })), conditions: x.conditions.join('\n'), howToInquire: x.howToInquire || '' });
  function recordFrom(key, f, base) {
    return {
      key, name: f.name.trim(), city: f.city.trim(), address: f.address.trim() || null, kind: KIND[f.kind] ? f.kind : 'inna', capacity: parseInt(f.capacity, 10) || null,
      website: f.website.trim() || null, email: f.email.trim() || null, phone: null, technical: f.technical.trim() || null, equipment: lines(f.equipment), backstage: f.backstage.trim() || null, available: true,
      spaces: lines(f.spaces).map((l) => { const [n, c] = l.split(';'); return { name: n.trim(), capacity: parseInt(c, 10) || null, uses: null }; }),
      pricing: f.pricing.filter((p) => p.label.trim() || p.amountText.trim()).map((p) => ({ label: p.label.trim() || 'Wynajem', amountText: p.amountText.trim() || null, unit: p.unit.trim() || null, sourceUrl: null })),
      conditions: lines(f.conditions), howToInquire: f.howToInquire.trim() || null, sources: base ? base.sources : [], confidence: null,
      origin: 'owner', managed: true, published: true, claimedFrom: base ? base.key : null, owner: acct().id
    };
  }

  T.VS = { META, KIND, ACCOUNTS, all, mine, owns, canEdit, acct, get, scout, search, parse, ask, card, view, searchBox, list, detail, cal, dayState, dateLabel, missing, origin, price, src, host, st, formFrom, blankForm, recordFrom, raw: RAW };

  document.addEventListener('keydown', (e) => {
    const el = e.target;
    if (e.key === 'Enter' && el.dataset && el.dataset.enter) { e.preventDefault(); const b = document.getElementById(el.dataset.enter); if (b) b.click(); }
  });

  Object.assign(T.A, {
    vsAsk: (ctx) => { const v = st(), q = String(v.ask[ctx] || '').trim(); if (q) { ask(ctx, q); v.ask[ctx] = ''; } },
    vsAskEx: (val) => { const i = val.indexOf('|'), ctx = val.slice(0, i); st().ask[ctx] = val.slice(i + 1); T.A.vsAsk(ctx); },
    vsOpen: (val) => { const i = val.indexOf('|'), ctx = val.slice(0, i), v = st(); v.sel[ctx] = val.slice(i + 1); v.iq[ctx].pick = ''; const x = get(v.sel[ctx]); if (x && x.managed) v.calM = 12; },
    vsInquire: (val) => {
      const i = val.indexOf('|'), ctx = val.slice(0, i), key = val.slice(i + 1), v = st(), x = get(key), q = v.iq[ctx];
      if (!x) return;
      if (x.managed) {
        const id = 'vq' + Date.now().toString(36);
        v.inq.unshift({ id, key, ctx, hall: x.name, from: CTX[ctx].who, who: q.who, date: q.pick, msg: q.msg, st: 'new', at: 'dziś ' + D.NOW });
        v.sent[ctx + ':' + key] = id;
        T.toast('Zapytanie o ' + dateLabel(q.pick) + ' trafiło do zarządcy: ' + x.name + '.', ctx === 'phone' ? 'ph' : undefined);
      } else {
        v.sent[ctx + ':' + key] = 'mail';
        T.toast('Zapytanie wyślemy na kontakt z karty: ' + x.name + '.', ctx === 'phone' ? 'ph' : undefined);
      }
      q.pick = '';
    },
    vsDay: (val) => {
      const [key, md] = val.split('|'), v = st(), x = get(key);
      if (!x || !x.managed || !owns(x)) { T.toast('Nie możesz zmieniać kalendarza tej sali.'); return; }
      const cur = dayState(x, +md.split('-')[0], +md.split('-')[1]);
      (v.cal[key] = v.cal[key] || {})[md] = { free: 'hold', hold: 'busy', busy: 'free' }[cur || 'free'];
    }
  });
})();
