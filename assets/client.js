/* Client area: people looking for performers and halls (web + mobile), plus the hall owner panel. */
(function () {
  const T = window.T, D = T.D, esc = T.esc, ic = T.ic, VS = T.VS;
  const TYPES = [['all', 'Wszyscy'], ['Zespół kameralny', 'Zespoły'], ['Solista', 'Soliści'], ['Dyrygent', 'Dyrygenci'], ['Konferansjer', 'Konferansjerzy']];
  const st = () => { const c = T.S.cl; c.sent = c.sent || {}; c.active = c.active || {}; return c; };
  const bands = () => { const c = st(), q = (c.city || '').trim().toLowerCase(); return T.F.BANDS.filter((b) => (c.type === 'all' || b.type === c.type) && (!q || b.city.toLowerCase().includes(q))); };
  const bandIc = (b) => ic(b.type === 'Zespół kameralny' ? 'users' : b.type === 'Konferansjer' ? 'megaphone' : 'user');
  const hue = (s) => [...s].reduce((a, ch) => a + ch.charCodeAt(0), 0) * 37 % 360;
  const snap = () => { const m = VS.META; return m.count + ' sal z cennikiem w ' + m.cities + ' miastach powyżej 50 tys. mieszkańców' + (m.at ? ' (zrzut z ' + new Date(m.at).toLocaleDateString('pl-PL') + ')' : ''); };

  /* ---------- web ---------- */
  function web() {
    const c = st(), tab = c.tab === 'sale' ? 'sale' : c.tab === 'acct' ? 'acct' : 'wyk';
    let h = '<div class="cnav2"><span style="display:flex;align-items:center;gap:8px;color:#5A1730">' + T.logo(24) + '<b style="color:#1E1519">Tutti</b><span class="mut" style="font-size:13px">dla organizatorów</span></span><nav style="display:flex;gap:4px;flex:1" aria-label="Serwis klienta">'
      + [['wyk', 'Wykonawcy', 4], ['sale', 'Sale do wynajęcia', 5]].map((t) => '<button type="button" class="chip' + (tab === t[0] ? ' on' : '') + '" aria-pressed="' + (tab === t[0]) + '" data-a="clTab" data-v="' + t[0] + '">' + t[1] + ' ' + T.etap(t[2]) + '</button>').join('')
      + '</nav><a class="btn g sm" href="#/sala">Prowadzisz salę? Osobne konto</a><button type="button" class="btn g sm" data-a="clTab" data-v="acct">Konto</button></div>';
    if (tab === 'acct') {
      return h + '<div style="padding:28px;max-width:560px;display:flex;flex-direction:column;gap:12px"><h1 class="serif" style="margin:0">Opłata za aplikację</h1><p class="mut" style="margin:0">Konto organizatora. Rezerwacja terminu u zespołu nie jest płatnością.</p>' + T.feeCard('client') + '</div>';
    }
    if (tab === 'wyk') {
      const b = c.sel && T.F.BANDS.find((x) => x.id === c.sel);
      if (b) return h + webBand(b);
      const list = bands();
      h += '<div class="chero"><h1 class="serif">Wykonawcy na Twoje wydarzenie</h1><span style="color:#4A3D42;max-width:70ch">Zespoły kameralne, soliści, dyrygenci i konferansjerzy z profilami zweryfikowanymi przez instytucje. Cenę dostajesz w ofercie dopasowanej do terminu.</span>'
        + '<div class="csearch"><div class="fld"><span class="lbl">Kogo szukasz</span><div style="display:flex;gap:6px;flex-wrap:wrap">' + TYPES.map((t) => '<button type="button" class="chip' + (c.type === t[0] ? ' on' : '') + '" aria-pressed="' + (c.type === t[0]) + '" data-a="set" data-v="cl.type|' + t[0] + '">' + t[1] + '</button>').join('') + '</div></div>'
        + '<div class="fld" style="flex:0 1 220px"><label for="clCity">Miasto</label><input id="clCity" class="in" data-m="cl.city" data-live value="' + esc(c.city) + '" placeholder="np. Katowice"></div><div class="fld" style="flex:0 1 200px"><label for="clDate">Termin</label><input id="clDate" class="in" data-m="cl.inq.date" data-live value="' + esc(c.inq.date) + '"></div></div></div>';
      h += '<div style="padding:24px;display:flex;flex-direction:column;gap:14px"><span class="mut" style="font-size:14px">' + list.length + ' ' + (list.length === 1 ? 'wynik' : 'wyników') + '</span>'
        + (list.length ? '<div class="cgrid">' + list.map((x) => { const free = T.F.isFree(x, c.inq.date); return '<button type="button" class="ccard" data-a="set" data-v="cl.sel|' + x.id + '"><span class="img" style="--h:' + hue(x.id) + '"><span class="serif" style="font-size:24px">' + x.n + '</span></span><span class="bd"><span style="display:flex;gap:6px;flex-wrap:wrap"><span class="b v">' + x.type + '</span>' + (x.ver ? '<span class="b ok">' + ic('shield') + ' zweryfikowany</span>' : '') + '</span><span class="mut" style="font-size:13px">' + x.kind + ' · ' + x.city + '</span><span style="display:flex;gap:6px;flex-wrap:wrap"><span class="b">' + ic('star') + ' ' + x.rating + ' (' + x.rev + ')</span>' + (free ? '<span class="b ok">wolny w tym terminie</span>' : '<span class="b">termin zajęty</span>') + (c.sent[x.id] ? '<span class="b vv">zapytanie wysłane</span>' : '') + '</span></span></button>'; }).join('') + '</div>' : '<div class="note">Nikt nie pasuje do filtrów. Zmień typ albo miasto.</div>')
        + '</div>';
      return h;
    }
    const sel = VS.st().sel.web;
    if (!sel) h += '<div class="chero" style="background:#FDF6EF"><h1 class="serif">Sale do wynajęcia</h1><span style="color:#4A3D42;max-width:72ch">Filharmonie, teatry, domy kultury i kluby. Dane i stawki pochodzą z publicznych źródeł zebranych przez venue-scout albo od zarządcy sali. Kalendarz wolnych terminów mają sale prowadzone przez zarządcę.</span><span class="mut" style="font-size:13px">' + snap() + '</span></div>';
    return h + '<div style="padding:24px;display:flex;flex-direction:column;gap:14px">' + VS.view('web') + '</div>';
  }
  function bandQ(id) {
    const c = st(), active = (c.active || {})[id] || (c.sent[id] && c.sent[id].id);
    return active ? (T.S.f.clientInq || []).find((x) => x.id === active) : (T.S.f.clientInq || []).find((x) => x.band === id && x.channel === 'web');
  }
  function webBand(b) {
    const c = st(), q = bandQ(b.id), sent = c.sent[b.id] || q;
    const cal = [5, 6, 11, 12, 13, 19, 20, 26, 27].map((d) => { const busy = [11, 19, 26].includes(d); return '<span class="b ' + (busy ? '' : 'ok') + '" style="height:30px;min-width:52px;justify-content:center">' + d + ' cze' + (busy ? ' · zajęte' : '') + '</span>'; }).join('');
    let h = '<div style="padding:16px 24px;border-bottom:1px solid #F0EAEC"><button type="button" class="btn g sm" data-a="set" data-v="cl.sel|">' + ic('back') + ' Wszyscy wykonawcy</button></div>';
    h += '<div style="padding:24px;display:grid;grid-template-columns:minmax(0,1.6fr) minmax(280px,1fr);gap:24px;align-items:start" class="cdet"><div style="display:flex;flex-direction:column;gap:14px">'
      + '<div style="display:flex;gap:14px;align-items:center"><span class="av" style="width:64px;height:64px;border-radius:18px">' + bandIc(b) + '</span><div><h1 class="serif" style="margin:0;font-size:34px">' + b.n + '</h1><span class="mut">' + b.kind + ' · ' + b.city + '</span></div></div>'
      + '<div style="display:flex;gap:6px;flex-wrap:wrap"><span class="b v">' + b.type + '</span>' + (b.ver ? '<span class="b ok">' + ic('shield') + ' zweryfikowany przez instytucję</span>' : '<span class="b">profil niezweryfikowany</span>') + '<span class="b">' + ic('star') + ' ' + b.rating + ' (' + b.rev + ' opinii)</span></div>'
      + T.photos(b.photos || 1, 110) + '<p style="margin:0;line-height:1.6;color:#4A3D42">' + b.about + '</p><div style="display:flex;gap:6px;flex-wrap:wrap">' + b.tags.map((t) => '<span class="b v">' + t + '</span>').join('') + '</div>'
      + (b.yt.length ? '<h2 style="margin:4px 0 0;font-size:17px">Nagrania</h2><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:8px">' + b.yt.map((t) => T.yt(t)).join('') + '</div>' : '')
      + (b.members.length ? '<h2 style="margin:4px 0 0;font-size:17px">Skład</h2><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:6px">' + b.members.map((x) => '<div class="li" style="min-height:48px"><span class="av r">' + D.ini(x[0]) + '</span><span style="flex:1">' + x[0] + '<br><span class="mut" style="font-size:12px">' + x[1] + '</span></span></div>').join('') + '</div>' : '')
      + '<h2 style="margin:4px 0 0;font-size:17px">Czerwiec 2027</h2><div style="display:flex;gap:4px;flex-wrap:wrap">' + cal + '</div></div>';
    const scoreBit = q && q.score && T.F.scoreBlock ? T.F.scoreBlock(q.score) : '';
    const offerBox = q && q.st === 'booked' ? '<div class="note ok">' + ic('check') + ' Rezerwacja potwierdzona. ' + T.zl(q.offer.tot) + ' brutto.</div>' + (q.split ? '<p class="mut" style="margin:0;font-size:13px">W zespole: ' + T.zl(q.split.each) + ' na osobę spośród ' + q.split.n + '. Podział jest poza Tutti.</p>' : '') + scoreBit + '<button type="button" class="btn l" data-a="clCancel" data-v="' + q.id + '">Odwołaj rezerwację</button>' : q && q.st === 'exp' ? '<div class="note">Oferta wygasła po 7 dniach. Termin jest wolny.</div>' : q && q.st === 'off' ? '<div class="note">Rezerwacja odwołana. Termin wrócił do puli.</div>' : q && q.offer ? '<div class="note v"><b>Oferta: ' + T.zl(q.offer.tot) + '</b><br>Ważna 7 dni. Przyjęcie rezerwuje termin.</div>' + scoreBit + '<button type="button" class="btn" data-a="clAccept" data-v="' + q.id + '">Przyjmuję ofertę</button>' : q && q.st === 'acc' ? '<div class="note ok">' + ic('check') + ' Zespół przyjął zapytanie. Oferta jest w przygotowaniu.</div><a class="btn l sm" href="#/future/manager">Panel zespołu</a>' : sent ? '<div class="note ok">' + ic('check') + ' Zapytanie wysłane. Zespół zobaczy je w swoim panelu.</div><a class="btn l sm" href="#/future/manager">Panel zespołu</a>' : '';
    h += '<aside class="box" style="position:sticky;top:76px"><h2 class="serif" style="font-size:24px;margin:0">Zapytaj o termin</h2>'
      + (offerBox ? offerBox
        : !T.F.isFree(b, c.inq.date) ? '<div class="note">Termin ' + esc(c.inq.date) + ' jest zajęty. Zmień datę w wyszukiwarce.</div>'
        : '<div class="fld"><label for="cqD">Termin</label><input id="cqD" class="in" data-m="cl.inq.date" value="' + esc(c.inq.date) + '"></div><div class="fld"><label for="cqM">Wiadomość</label><textarea id="cqM" class="in" rows="4" data-m="cl.inq.msg">' + esc(c.inq.msg) + '</textarea></div><p class="mut" style="margin:0;font-size:13px">Bez stawek z góry: wykonawca przygotuje ofertę dla Twojego wydarzenia. Zapytanie nic nie kosztuje.</p><button type="button" class="btn" data-a="clSend" data-v="' + b.id + '">' + ic('send') + ' Wyślij zapytanie</button>')
      + '</aside></div>';
    return h;
  }

  /* ---------- mobile: halls ---------- */
  const sampleScout = () => (VS.raw.find((x) => x.capacity && x.technical && x.equipment.length && x.rental.pricing.length > 1) || VS.raw[0] || {}).key;
  const hallStep = () => { const k = VS.st().sel.phone, x = k && VS.get(k); return !x ? 'list' : x.managed ? 'managed' : 'scout'; };
  function hallPhone() {
    const top = '<div class="ph-head"><div><h1 class="serif">Sale</h1><div class="ph-sub">' + VS.META.count + ' sal z cennikiem · venue-scout</div></div></div>';
    const tabs = '<nav class="tabbar" aria-label="Zakładki klienta">' + [['wyk', 'Wykonawcy', 'users'], ['sale', 'Sale', 'pin'], ['acct', 'Konto', 'user']].map((t) => '<a href="#/klient/mobile" data-a="clTab" data-v="' + t[0] + '"' + (t[0] === 'sale' ? ' class="on" aria-current="page"' : '') + '><i>' + ic(t[2]) + '</i><span>' + t[1] + '</span></a>').join('') + '</nav>';
    return '<div class="phone"><div class="scr"><div class="safe"></div>' + top + '<div class="ph-body" data-sk="cl:vs:' + (VS.st().sel.phone || '') + '">' + VS.view('phone') + '</div>' + tabs + T.Ph.overlays() + '</div></div>';
  }
  const HNOTES = {
    list: 'Asystent venue-scout rozumie zwykłe zdanie: miasto, liczbę osób, rodzaj sali i wyposażenie. Odpowiada jak bot: klucze sal, wynajem tak/nie/nieznane, stawka ze źródłem i pola, których brakuje. Filtry pod spodem pokazują, jak zrozumiał pytanie.',
    managed: 'Sala z zarządcą ma kalendarz dostępności. Klient wybiera tylko wolny albo wstępnie zajęty dzień, a zapytanie trafia do skrzynki zarządcy sali.',
    scout: 'Sala tylko z bazy venue-scout: stawki są dosłownym tekstem ze źródła z linkiem, puste pola są podpisane. Dostępności nikt nie zgaduje, więc karta mówi „zapytaj”, a zapytanie idzie na kontakt z karty.'
  };

  /* ---------- hall owner panel ---------- */
  const FIELDS = [['name', 'Nazwa', 'in'], ['city', 'Miasto', 'in'], ['address', 'Adres', 'in'], ['capacity', 'Liczba miejsc', 'in'], ['website', 'Strona sali', 'in'], ['email', 'E-mail do rezerwacji', 'in'], ['spaces', 'Przestrzenie (jedna w linii: nazwa; miejsca)', 'ta'], ['technical', 'Dane techniczne: scena, akustyka, nagłośnienie, światło', 'ta'], ['equipment', 'Wyposażenie (jedno w linii)', 'ta'], ['backstage', 'Zaplecze: garderoby, rozładunek, parking', 'ta'], ['conditions', 'Warunki (jeden w linii)', 'ta'], ['howToInquire', 'Jak zapytać o termin', 'ta']];
  const mineList = () => VS.mine();
  function mark(f) {
    const v = VS.st(), val = String(v.form[f] == null ? '' : v.form[f]).trim(), o = v.orig && VS.scout(v.orig);
    if (!val) return '<span class="b wn">uzupełnij</span>';
    if (!o) return '';
    return String(VS.formFrom(o)[f] || '').trim() === val ? '<span class="b vsb">z venue-scout</span>' : '<span class="b ok">zmienione przez zarządcę</span>';
  }
  function ownerMine() {
    const v = VS.st(), a = VS.acct(), q = v.oq.trim().toLowerCase(), taken = new Set(Object.keys(v.own)), halls = mineList(), listEmpty = !halls.length;
    const hits = q.length < 2 ? [] : VS.raw.filter((r) => !taken.has(r.key) && (r.name + ' ' + r.city).toLowerCase().includes(q)).slice(0, 8);
    let h = '<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(380px,100%),1fr));gap:16px;align-items:start">';
    h += '<section class="box"><div class="hd"><h2>Sale tego konta</h2><button type="button" class="btn sm" data-a="vsNew">' + ic('plus') + ' Dodaj nową salę</button></div>' + halls.map((x) => '<div class="li" style="flex-wrap:wrap;gap:8px;min-height:56px"><span style="flex:1;min-width:180px;display:flex;flex-direction:column;gap:3px"><b>' + esc(x.name) + '</b><span class="mut" style="font-size:12px">' + esc(x.city) + ' · ' + (VS.KIND[x.kind] || '') + (x.capacity ? ' · ' + x.capacity + ' miejsc' : '') + '</span><span>' + VS.origin(x) + '</span></span><span style="display:flex;gap:6px;flex-wrap:wrap">' + (x.origin === 'owner' ? '<button type="button" class="btn g sm" data-a="vsEdit" data-v="' + x.key + '">Edytuj</button>' : '') + '<button type="button" class="btn g sm" data-a="vsMine" data-v="' + x.key + '">' + ic('cal') + ' Kalendarz</button><a class="btn g sm" href="#/klient/web" data-a="vsPreview" data-v="' + x.key + '">Podgląd u klienta</a></span></div>').join('')
      + (listEmpty ? '<div class="note">To konto nie prowadzi jeszcze żadnej sali. Przejmij kartę z bazy albo dodaj nową. Sala może należeć do domu kultury, klubu, filharmonii, teatru albo innej instytucji.</div>' : '<p class="mut" style="margin:0;font-size:13px">' + (a.id === 'fd' ? 'Sale Filharmonii Demo mają kalendarz z harmonogramu instytucji. Opis edytuje biuro, w zakładce „Sale i nuty”.' : 'Widzisz tylko sale przypisane do ' + esc(a.org) + '. Inne konta zarządców ich nie widzą.') + '</p>') + '</section>';
    h += '<section class="box"><div class="hd"><h2>Znajdź swoją salę w bazie venue-scout</h2></div><p class="mut" style="margin:0;font-size:14px">Bot zebrał ' + VS.META.count + ' kart z publicznych stron. Jeśli Twoja sala tam jest, przejmij kartę: formularz wypełni się danymi bota, a Ty poprawisz to, co się zmieniło.</p>'
      + '<div class="fld"><label for="vsOq">Nazwa sali albo miasto</label><input id="vsOq" class="in" data-m="vs.oq" data-live value="' + esc(v.oq) + '" placeholder="np. Teatr Śląski albo Wrocław"></div>'
      + (q.length < 2 ? '' : hits.length ? '<div>' + hits.map((r) => '<div class="li" style="gap:8px;min-height:52px"><span style="flex:1;display:flex;flex-direction:column;gap:2px"><b style="font-size:14px">' + esc(r.name) + '</b><span class="mut" style="font-size:12px">' + esc(r.city) + ' · ' + r.rental.pricing.length + ' poz. cennika · ' + VS.missing(VS.scout(r.key)).length + ' pustych pól</span></span><button type="button" class="btn sm" data-a="vsClaim" data-v="' + r.key + '">To moja sala</button></div>').join('') + '</div>' : '<div class="note">Brak takiej sali w bazie. Dodaj ją jako nową.</div>')
      + '<div class="fld"><label for="vsUrl">Albo wypełnij z adresu strony</label><div style="display:flex;gap:8px"><input id="vsUrl" class="in" style="flex:1" data-m="vs.url" data-enter="vsUrlGo" value="' + esc(v.url) + '" placeholder="https://…"><button type="button" id="vsUrlGo" class="btn l" data-a="vsFromUrl">Wypełnij</button></div></div></section></div>';
    return h;
  }
  function ownerForm() {
    const v = VS.st(), f = v.form;
    if (!f) return '<div class="note">Najpierw wybierz salę: przejmij kartę z venue-scout albo dodaj nową.</div><button type="button" class="btn" style="align-self:flex-start" data-a="set" data-v="vs.otab|mine">Moja sala</button>';
    const o = v.orig && VS.scout(v.orig);
    const fld = (x) => '<div class="fld"' + (x[2] === 'ta' ? ' style="grid-column:1/-1"' : '') + '><span style="display:flex;gap:8px;align-items:center;justify-content:space-between"><label for="vf-' + x[0] + '">' + x[1] + '</label>' + mark(x[0]) + '</span>' + (x[2] === 'ta' ? '<textarea id="vf-' + x[0] + '" class="in" rows="3" data-m="vs.form.' + x[0] + '">' + esc(f[x[0]]) + '</textarea>' : '<input id="vf-' + x[0] + '" class="in" data-m="vs.form.' + x[0] + '" data-live value="' + esc(f[x[0]]) + '"' + (x[0] === 'capacity' ? ' inputmode="numeric"' : '') + '>') + '</div>';
    let h = '<div class="note v" style="display:block;line-height:1.7">' + (o ? 'Karta przejęta z venue-scout: <b>' + esc(o.key) + '</b>. Bot znalazł ją na: ' + o.sources.map((s) => VS.src(s.url)).join(', ') + '. Pola, których źródło nie podaje, mają znacznik „uzupełnij”.' : 'Nowa sala na koncie ' + esc(VS.acct().org) + '. Rodzaj jest ustawiony według instytucji: dom kultury, klub, filharmonia, teatr albo inna. Możesz go zmienić.') + '</div>';
    h += '<section class="box"><div class="hd"><h2>Dane sali</h2></div><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:12px">' + FIELDS.slice(0, 3).map(fld).join('')
      + '<div class="fld"><label for="vf-kind">Rodzaj</label><select id="vf-kind" class="in" data-m="vs.form.kind">' + Object.keys(VS.KIND).map((k) => '<option value="' + k + '"' + (k === f.kind ? ' selected' : '') + '>' + VS.KIND[k] + '</option>').join('') + '</select></div>'
      + FIELDS.slice(3).map(fld).join('') + '</div></section>';
    h += '<section class="box"><div class="hd"><h2>Cennik</h2>' + (f.pricing.some((p) => p.amountText.trim()) ? '' : '<span class="b wn">uzupełnij</span>') + '</div><p class="mut" style="margin:0;font-size:13px">Wpisz stawkę tak, jak w cenniku sali: kwota i za co. Tutti niczego nie przelicza.</p>'
      + f.pricing.map((p, i) => { const sp = o && o.pricing[i]; return '<div class="grid vsprow" style="grid-template-columns:minmax(0,2fr) minmax(0,1.2fr) minmax(0,1fr) auto;gap:8px;align-items:end"><div class="fld"><label for="vp' + i + 'l">Pozycja</label><input id="vp' + i + 'l" class="in" data-m="vs.form.pricing.' + i + '.label" value="' + esc(p.label) + '" placeholder="np. Sala główna, koncert"></div><div class="fld"><label for="vp' + i + 'a">Kwota</label><input id="vp' + i + 'a" class="in" data-m="vs.form.pricing.' + i + '.amountText" data-live value="' + esc(p.amountText) + '" placeholder="np. 2 500 zł netto"></div><div class="fld"><label for="vp' + i + 'u">Jednostka</label><input id="vp' + i + 'u" class="in" data-m="vs.form.pricing.' + i + '.unit" value="' + esc(p.unit) + '" placeholder="godzina, wydarzenie"></div><button type="button" class="ib" data-a="vsPriceDel" data-v="' + i + '" aria-label="Usuń pozycję ' + (i + 1) + '">' + ic('trash') + '</button>' + (sp && sp.sourceUrl ? '<span style="grid-column:1/-1;font-size:12px" class="mut">venue-scout: „' + esc(sp.amountText || '') + '” ' + VS.src(sp.sourceUrl) + '</span>' : '') + '</div>'; }).join('')
      + '<button type="button" class="btn g sm" style="align-self:flex-start" data-a="vsPriceAdd">' + ic('plus') + ' Pozycja cennika</button></section>';
    h += '<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn" data-a="vsPublish">' + ic('check') + ' ' + (v.edit && v.own[v.edit] ? 'Zapisz i opublikuj' : 'Opublikuj salę') + '</button><button type="button" class="btn g" data-a="vsDrop">Odrzuć zmiany</button></div><p class="mut" style="margin:0;font-size:13px">Po publikacji sala pojawia się u klientów, managerów zespołów i inspektorów ze znaczkiem „zweryfikowane przez zarządcę” i z kalendarzem dostępności.</p>';
    return h;
  }
  function ownerCal() {
    const v = VS.st(), list = mineList(), x = list.find((y) => y.key === v.mine) || list[0];
    if (!x) return '<div class="note">Najpierw dodaj albo przejmij salę na tym koncie. Kalendarz prowadzi zarządca instytucji, nie klient.</div>';
    let h = '<div class="fld" style="max-width:420px"><label for="vsMine">Sala</label><select id="vsMine" class="in" data-m="vs.mine">' + list.map((y) => '<option value="' + y.key + '"' + (y.key === x.key ? ' selected' : '') + '>' + esc(y.name) + '</option>').join('') + '</select></div>';
    h += '<section class="box" style="max-width:520px">' + VS.cal(x, 'edit') + '<p class="mut" style="margin:0;font-size:13px">Kliknij dzień, żeby zmienić stan: wolne, wstępnie zajęte, zajęte. ' + (x.origin === 'tutti' ? 'Stan bazowy wynika z harmonogramu Filharmonii: próby i koncerty blokują salę.' : 'Klienci widzą te same kolory przy wyborze terminu.') + '</p></section>';
    return h;
  }
  function ownerInbox() {
    const v = VS.st(), a = VS.acct(), keys = new Set(mineList().map((x) => x.key)), inq = v.inq.filter((q) => keys.has(q.key)), ST = { new: '<span class="b vv">nowe</span>', ok: '<span class="b ok">zaakceptowane wstępnie</span>', no: '<span class="b">odrzucone</span>' };
    if (!inq.length) return '<div class="note">Brak zapytań do sal konta ' + esc(a.org) + '. Klient, manager zespołu i inspektor wysyłają je ze swojego konta, z karty sali, która ma kalendarz.</div>' + (a.id === 'fd' ? '<div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn l sm" href="#/klient/web" data-a="vsPreview" data-v="fd-kameralna">Otwórz kartę jako klient</a><a class="btn l sm" href="#/future/manager" data-a="set" data-v="f.m.tab|sale">Otwórz jako manager zespołu</a></div>' : '');
    return '<div style="display:flex;flex-direction:column;gap:10px">' + inq.map((q) => '<section class="box" style="gap:8px"><div style="display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap"><span style="display:flex;flex-direction:column;gap:2px"><b>' + esc(q.who) + ' · ' + VS.dateLabel(q.date) + '</b><span class="mut" style="font-size:13px">' + esc(q.hall) + ' · od: ' + esc(q.from) + ' · ' + esc(q.at) + '</span></span>' + ST[q.st] + '</div><div class="note">„' + esc(q.msg) + '”</div>'
      + (q.st === 'new' ? '<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn sm" data-a="vsAccept" data-v="' + q.id + '">' + ic('check') + ' Akceptuj wstępnie</button><button type="button" class="btn g sm" data-a="vsReject" data-v="' + q.id + '">Odrzuć</button></div>' : '') + '</section>').join('') + '</div>';
  }
  function ownerRez(a) {
    const v = VS.st(), keys = new Set(mineList().map((x) => x.key)), ok = v.inq.filter((q) => q.st === 'ok' && keys.has(q.key));
    let h = ok.length ? '<div style="display:flex;flex-direction:column;gap:8px">' + ok.map((q) => '<section class="box" style="gap:4px"><b>' + esc(q.hall) + '</b><span class="mut" style="font-size:13px">' + esc(VS.dateLabel(q.date)) + (q.start ? ' · ' + q.start + '–' + q.end : '') + ' · ' + esc(q.who) + '</span><span class="b ok">przyjęte wstępnie</span></section>').join('') + '</div>' : '<div class="note">Brak przyjętych rezerwacji na koncie ' + esc(a.org) + '.</div>';
    if (a.id === 'fd') h += T.F.sale(true);
    return h;
  }
  const overlaps = (a1, a2, b1, b2) => T.timeOverlap(a1, a2, b1, b2);
  const ownsVenue = (x) => VS.owns(x);
  const venueClash = (q, x, start, end) => {
    const parts = String(q.date).split('-'), month = +parts[0] || 12, day = +parts[1] || 0;
    if (!day || !x || !x.hall) return [];
    const eventDay = month === 1 ? 31 + day : month === 12 ? day : null;
    const evs = eventDay == null ? [] : T.S.ev.filter((e) => e.hall === x.hall && e.d === eventDay && overlaps(start, end, e.start, e.end || e.start));
    const rents = ((T.F && T.F.EXT) || []).concat((T.S.f.s && T.S.f.s.extra) || []).filter((r) => r.room === x.hall && ((r.month != null ? +r.month : 12) === month) && ((r.day != null ? +r.day : +r.d) === day) && overlaps(start, end, r.start, r.end));
    return evs.concat(rents);
  };
  function owner() {
    const v = VS.st(), a = VS.acct(), keys = new Set(mineList().map((x) => x.key)), tab = ['mine', 'dane', 'kal', 'zap', 'rez'].includes(v.otab) ? v.otab : 'mine', nu = v.inq.filter((q) => q.st === 'new' && keys.has(q.key)).length;
    const tabs = '<div class="tabs" role="tablist">' + [['mine', 'Sale konta'], ['dane', 'Dane i cennik'], ['kal', 'Kalendarz'], ['zap', 'Zapytania', nu], ['rez', 'Rezerwacje']].map((t) => '<button type="button" role="tab" aria-selected="' + (tab === t[0]) + '" class="' + (tab === t[0] ? 'on' : '') + '" data-a="set" data-v="vs.otab|' + t[0] + '">' + t[1] + (t[2] ? ' <span class="b vv">' + t[2] + '</span>' : '') + '</button>').join('') + '</div>';
    const body = tab === 'mine' ? ownerMine() : tab === 'dane' ? ownerForm() : tab === 'kal' ? ownerCal() : tab === 'zap' ? ownerInbox() : ownerRez(a);
    const who = '<div class="box" style="padding:14px 16px;gap:8px"><div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;justify-content:space-between"><div style="display:flex;flex-direction:column;gap:2px"><span class="b ok">Konto instytucji</span><b>' + esc(a.n) + '</b><span class="mut" style="font-size:13px;display:block">' + esc(a.org) + ' · ' + VS.KIND[a.kind] + ' · ' + esc(a.city) + '</span><span class="mut" style="font-size:13px;display:block">' + esc(a.mail) + '</span></div><div class="fld" style="margin:0;min-width:240px"><label for="vsAcct">Demo: inne konto zarządcy</label><select id="vsAcct" class="in" data-ac="vsAcct">' + VS.ACCOUNTS.map((x) => '<option value="' + x.id + '"' + (x.id === a.id ? ' selected' : '') + '>' + esc(x.org) + ' · ' + VS.KIND[x.kind] + '</option>').join('') + '</select></div></div><p class="mut" style="margin:0;font-size:13px">To nie jest konto klienta. Loguje się tu instytucja, która prowadzi salę: dom kultury, klub, filharmonia, teatr albo inna. Klient tylko wysyła zapytanie.</p></div>';
    return '<div class="pmain" style="max-width:1400px;margin:0 auto"><div class="phead"><div><span style="display:flex;gap:6px;flex-wrap:wrap"><span class="b v">Zarządca sali</span>' + T.etap(5) + '</span><h1 class="serif" style="margin-top:6px">' + esc(a.org) + '</h1><p>Osobne konto zarządcy. Przejmuje kartę znalezioną przez venue-scout albo dodaje nową salę, uzupełnia dane techniczne i cennik, prowadzi kalendarz i odpowiada na zapytania.</p></div></div>' + who + tabs + body + '</div>';
  }

  T.V.sala = function () { return owner(); };
  T.V.klient = function (r) {
    const c = st(), view = r.screen === 'mobile' ? 'mobile' : 'web';
    const sub = '<div class="wrap" style="max-width:none;display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:14px max(16px,2vw);background:#F5ECEF;border-bottom:1px solid #E9DCE1"><span class="b v">Dla klientów</span>' + T.etap('4–5') + '<span style="font-size:14px;color:#3E0E21;flex:1;min-width:240px">Wykonawcy są etapem 4, sale etapem 5. Zarządca sali ma osobne konto instytucji.</span><nav class="seg" aria-label="Wersja">' + [['web', 'Web'], ['mobile', 'Mobile']].map((x) => '<a class="' + (x[0] === view ? 'on' : '') + '" style="text-decoration:none;display:flex;gap:6px;align-items:center" href="#/klient/' + x[0] + '"' + (x[0] === view ? ' aria-current="page"' : '') + '>' + x[1] + '</a>').join('') + '</nav></div>';
    if (!T.appReady('client')) return sub + '<div class="wrap" style="padding:28px 16px;max-width:640px;display:flex;flex-direction:column;gap:12px"><h1 class="serif" style="margin:0">Najpierw opłata za konto</h1><p style="margin:0;line-height:1.55">Szukanie wykonawców i sal otwiera się po opłaceniu konta organizatora.</p>' + T.feeCard('client') + '</div>';
    if (view === 'web') { const sel = VS.st().sel.web; return sub + '<div class="cweb"><div class="browser"><div class="bar2"><i></i><i></i><i></i><span class="url">tutti.pl/' + (c.tab === 'sale' ? 'sale' + (sel ? '/' + sel : '') : 'wykonawcy' + (c.sel ? '/' + c.sel : '')) + '</span></div>' + web() + '</div></div>'; }
    const tab = c.tab === 'sale' ? 'sale' : 'wyk';
    const tabSeg = '<div class="seg" role="tablist">' + [['wyk', 'Wykonawcy', 4], ['sale', 'Sale', 5]].map((t) => '<button type="button" role="tab" aria-selected="' + (tab === t[0]) + '" class="' + (tab === t[0] ? 'on' : '') + '" style="flex:1" data-a="clTab" data-v="' + t[0] + '">' + t[1] + ' ' + T.etap(t[2]) + '</button>').join('') + '</div>';
    let left, phone, note;
    if (tab === 'wyk') {
      const s = T.S.f.r.step;
      left = '<p style="margin:0;color:#4A3D42;line-height:1.55">Organizator szuka wykonawcy na konkretny termin: zespołu, solisty, dyrygenta albo konferansjera. Katalog korzysta z profili i kalendarzy, które wykonawcy już mają w Tutti.</p><nav class="scrlist" aria-label="Kroki">' + T.F.STEPS.map((x) => '<a href="#/klient/mobile" data-a="rStep" data-v="' + x[0] + '"' + (x[0] === s ? ' class="on" aria-current="step"' : '') + '><span>' + x[1] + '</span>' + T.chev() + '</a>').join('') + '</nav>';
      phone = T.F.rynekScreen();
      note = T.F.RNOTES[s] || '';
    } else {
      const s = hallStep();
      left = '<p style="margin:0;color:#4A3D42;line-height:1.55">Wyszukiwarka sal na bazie venue-scout: ' + snap() + '. Sale z zarządcą mają kalendarz. Zarządca odpowiada z osobnego konta.</p><nav class="scrlist" aria-label="Kroki">' + [['list', 'Asystent i lista sal'], ['managed', 'Sala z kalendarzem'], ['scout', 'Sala z bazy venue-scout']].map((x) => '<a href="#/klient/mobile" data-a="clVs" data-v="' + x[0] + '"' + (x[0] === s ? ' class="on" aria-current="step"' : '') + '><span>' + x[1] + '</span>' + T.chev() + '</a>').join('') + '</nav><a class="btn l sm" style="align-self:flex-start" href="#/sala">Konto zarządcy sali</a>';
      phone = hallPhone();
      note = HNOTES[s];
    }
    return sub + '<div class="stage"><aside class="side-info"><div><span class="b v">Dla klientów</span><h1 class="serif" style="margin-top:8px">Aplikacja klienta</h1></div>' + tabSeg + left + '</aside>'
      + '<div style="display:flex;flex-direction:column;gap:12px;align-items:center">' + phone + '</div>'
      + '<aside class="side-info side-note"><span class="b">Dlaczego tak</span><p style="margin:0;line-height:1.6;color:#4A3D42">' + note + '</p></aside></div>';
  };

  const fill = (x, origKey, edit) => { const v = VS.st(); v.form = VS.formFrom(x); if (!v.form.pricing.length) v.form.pricing = [{ label: '', amountText: '', unit: '' }]; v.orig = origKey || ''; v.edit = edit || ''; v.otab = 'dane'; };
  Object.assign(T.A, {
    clTab: (v) => {
      if (v === 'acct' && T.route().screen === 'mobile') { T.S.cl.tab = 'wyk'; T.S.f.r.step = 'acct'; return; }
      T.S.cl.tab = v;
    },
    clVs: (s) => { const v = VS.st(); T.S.cl.tab = 'sale'; v.sel.phone = s === 'list' ? '' : s === 'managed' ? 'fd-kameralna' : sampleScout(); v.iq.phone.pick = ''; },
    clAccept: (id) => {
      const c = st(), q = (T.S.f.clientInq || []).find((x) => x.id === id);
      if (!q || q.channel !== 'web' || q.st !== 'offer' || !q.offer || c.active[q.band] !== q.id) {
        T.toast('Tej oferty nie da się zaakceptować z wersji web.');
        return;
      }
      if (q.offerDay != null && D.TODAY > q.offerDay + 7) { q.st = 'exp'; T.toast('Oferta wygasła po 7 dniach. Termin jest wolny.'); return; }
      const band = T.F.BANDS.find((x) => x.id === q.band);
      const n = Math.max(1, (band && band.members && band.members.length) || 1);
      q.split = { n, each: Math.round(q.offer.tot / n) };
      q.st = 'booked';
      c.sent[q.band] = { st: 'booked', id: q.id };
      T.toast('Rezerwacja potwierdzona. Zespół dostał informację.');
    },
    clCancel: (id) => {
      const c = st(), q = (T.S.f.clientInq || []).find((x) => x.id === id);
      if (!q || q.channel !== 'web' || q.st !== 'booked') { T.toast('Nie ma rezerwacji do odwołania.'); return; }
      q.st = 'off';
      if (c.sent[q.band] && c.sent[q.band].id === q.id) delete c.sent[q.band];
      if (c.active[q.band] === q.id) delete c.active[q.band];
      T.toast('Rezerwacja odwołana. Termin wrócił do puli.');
    },
    clSend: (v) => {
      const c = st(); c.active = c.active || {};
      const b = T.F.BANDS.find((x) => x.id === v);
      if (b && !T.F.isFree(b, c.inq.date)) { T.toast('Ten termin jest już zajęty u wybranego zespołu.'); return; }
      const item = { id: 'ci' + Date.now().toString(36), band: v, channel: 'web', live: true, who: 'Klient ze strony', what: 'Zapytanie, ' + c.inq.date, where: 'podane w wiadomości', hours: 2, km: 0, st: 'new', at: 'teraz', msg: c.inq.msg, date: c.inq.date };
      (T.S.f.clientInq = T.S.f.clientInq || []).unshift(item);
      c.sent[v] = { st: 'new', id: item.id }; c.active[v] = item.id;
      T.S.f.m.band = v; T.S.f.m.sel = item.id; T.S.f.m.tab = 'inbox';
      T.toast('Zapytanie wysłane do: ' + (b ? b.n : v) + '. Zobaczy je zarządca tego zespołu.');
    },
    vsPreview: (key) => { T.S.cl.tab = 'sale'; T.A.vsOpen('web|' + key); },
    vsMine: (key) => { const v = VS.st(); v.mine = key; v.otab = 'kal'; v.calM = 12; },
    vsClaim: (key) => { const x = VS.scout(key); if (!x) return; fill(x, key, key); T.toast('Karta przejęta z venue-scout. Uzupełnij pola oznaczone „uzupełnij”.'); },
    vsEdit: (key) => {
      const x = VS.get(key);
      if (!x || !VS.canEdit(x)) { T.toast('Nie możesz edytować tej sali na tym koncie.'); return; }
      fill(x, x.claimedFrom, key);
    },
    vsNew: () => { const v = VS.st(); v.form = VS.blankForm(); v.orig = ''; v.edit = ''; v.otab = 'dane'; },
    vsAcct: (id) => { const v = VS.st(); v.acct = id; v.mine = ''; v.form = null; v.orig = ''; v.edit = ''; v.otab = 'mine'; },
    vsFromUrl: () => {
      const v = VS.st(), h = VS.host(/^https?:/.test(v.url) ? v.url : 'https://' + v.url), r = h && VS.raw.find((x) => VS.host(x.website || '') === h);
      if (r) { T.A.vsClaim(r.key); return; }
      v.form = Object.assign(VS.blankForm(), { website: v.url }); v.orig = ''; v.edit = ''; v.otab = 'dane';
      T.toast('Tej strony nie ma w bazie. venue-scout przeszukałby ją narzędziem crawl_site, w mockupie wypełnij dane ręcznie.');
    },
    vsDrop: () => { const v = VS.st(); v.form = null; v.orig = ''; v.edit = ''; v.otab = 'mine'; },
    vsPriceAdd: () => { VS.st().form.pricing.push({ label: '', amountText: '', unit: '' }); },
    vsPriceDel: (i) => { const p = VS.st().form.pricing; p.splice(+i, 1); if (!p.length) p.push({ label: '', amountText: '', unit: '' }); },
    vsPublish: () => {
      const v = VS.st(), f = v.form;
      if (!f.name.trim() || !f.city.trim()) { T.toast('Podaj nazwę i miasto sali.'); return; }
      if (!f.pricing.some((p) => p.amountText.trim())) { T.toast('Dodaj co najmniej jedną stawkę z cennika.'); return; }
      const key = v.edit || 'own-' + f.name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) + '-' + Date.now().toString(36).slice(-4);
      const existing = v.own[key];
      if (existing && existing.owner && existing.owner !== VS.acct().id) { T.toast('Ta sala należy do innego zarządcy.'); return; }
      if (v.edit && !VS.canEdit(existing || VS.get(v.edit))) { T.toast('Nie możesz nadpisać tej sali.'); return; }
      v.own[key] = VS.recordFrom(key, f, v.orig ? VS.scout(v.orig) : null);
      v.mine = key; v.form = null; v.orig = ''; v.edit = ''; v.otab = 'kal'; v.calM = 12;
      T.toast('Opublikowano: ' + f.name.trim() + '. Ustaw teraz wolne terminy.');
    },
    vsAccept: (id) => {
      const v = VS.st(), q = v.inq.find((x) => x.id === id), x = q && VS.get(q.key);
      if (!q || q.st !== 'new' || !ownsVenue(x)) { T.toast('To zapytanie nie jest dostępne na tym koncie zarządcy.'); return; }
      const msg = q.msg || '';
      const tm = msg.match(/(\d{1,2})[:.](\d{2})/);
      let start = '18:00', end = '22:00';
      if (tm) { start = String(+tm[1]).padStart(2, '0') + ':' + tm[2]; end = String(Math.min(+tm[1] + 4, 23)).padStart(2, '0') + ':' + tm[2]; }
      else if (/rano|porank/i.test(msg)) { start = '10:00'; end = '14:00'; }
      else if (/popołud/i.test(msg)) { start = '14:00'; end = '18:00'; }
      const marked = ((v.cal[q.key] || {})[q.date]), reserved = v.inq.some((i) => i.id !== q.id && i.key === q.key && i.date === q.date && i.st === 'ok');
      const clash = venueClash(q, x, start, end);
      if (marked === 'hold' || marked === 'busy' || reserved || clash.length) {
        T.toast('Nie można zaakceptować: termin koliduje z wydarzeniem albo inną rezerwacją.');
        return;
      }
      q.st = 'ok';
      (v.cal[q.key] = v.cal[q.key] || {})[q.date] = 'hold';
      q.start = start; q.end = end;
      const parts = String(q.date).split('-'), month = parts.length >= 2 ? +parts[0] : 12, day = parts.length >= 2 ? +parts[1] : 0;
      if (x && x.origin === 'tutti' && day) T.S.f.s.extra.push({ id: 'x' + Date.now().toString(36), room: x.hall, d: day, month: month || 12, start, end, client: q.who + ' (z wyszukiwarki sal)', kind: 'Wynajem', st: 'wstępna' });
      T.toast('Zaakceptowano wstępnie: ' + VS.dateLabel(q.date) + ', ' + start + '–' + end + '. Termin jest zablokowany.');
    },
    vsReject: (id) => {
      const q = VS.st().inq.find((x) => x.id === id), x = q && VS.get(q.key);
      if (!q || q.st !== 'new' || !ownsVenue(x)) { T.toast('To zapytanie nie jest dostępne na tym koncie zarządcy.'); return; }
      q.st = 'no'; T.toast('Zapytanie odrzucone. Nadawca zobaczy to przy karcie sali.');
    }
  });
})();
