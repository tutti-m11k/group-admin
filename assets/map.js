/* Flow map: every key screen as a clickable node, transitions inside a lane and data flows between lanes. */
(function () {
  const T = window.T, esc = T.esc, ic = T.ic;
  const W = 150, H = 56, X = [180, 376, 572, 768, 964, 1160, 1356];
  const Y = { i: 60, a1: 210, a2: 330, a3: 450, b1: 590, b2: 720, be: 870, c: 1030 };
  /* [lane, column, title, subtitle, route, persona or [action, value], later] */
  const N = {
    braki: ['i', 0, 'Składy', 'filtr braków', 'app/braki', 'inspektor'],
    mprop: ['i', 1, 'Propozycje', 'przyjęcie albo odmowa', 'app/propozycje', 'inspektor'],
    hire: ['i', 2, 'Szukaj', 'zaproszenie do bazy', 'app/szukaj', 'inspektor'],
    tech: ['i', 4, 'Grafik montaży', 'późniejszy etap', 'app/grafik', 'technik', 1],
    rider: ['i', 5, 'Rider techniczny', 'późniejszy etap', 'app/wydarzenie/e3', 'technik', 1],
    start: ['a1', 0, 'Start i dostęp', 'zaproszenie, rejestracja', 'app/start'],
    grafik: ['a1', 1, 'Grafik', 'lista i kalendarz', 'app/grafik', 'muzyk'],
    wyd: ['a1', 2, 'Wydarzenie', 'zmiana, nuty, obecność', 'app/wydarzenie/e2', 'muzyk'],
    nnew: ['a1', 3, 'Zgłoś nieobecność', 'koncert i próby', 'app/nieobecnosc-nowa', 'muzyk'],
    nlist: ['a1', 4, 'Nieobecności', 'osoba i termin', 'app/nieobecnosci', 'muzyk'],
    sek: ['a1', 5, 'Moja sekcja', 'kierownik sekcji', 'app/sekcja', 'kierownik'],
    prof: ['a1', 6, 'Profil', 'konto wykonawcy', 'app/profil', 'freelancer'],
    norma: ['a2', 0, 'Norma koncertowa', 'koncerty z grafiku', 'app/norma', 'muzyk'],
    pow: ['a2', 1, 'Powiadomienia', 'prowadzą do kontekstu', 'app/powiadomienia', 'muzyk'],
    ang: ['a2', 2, 'Angaż i umowa', 'przyjmij, podpisz', 'app/angaz/o5', 'freelancer'],
    joby: ['a2', 3, 'Moje joby', 'późniejszy etap', 'app/joby', 'freelancer', 1],
    kom: ['a2', 4, 'Komunikaty', 'z potwierdzeniem', 'app/komunikaty', 'muzyk'],
    czat: ['a2', 5, 'Czat', 'sekcje i wydarzenia', 'app/czat', 'muzyk'],
    rpr: ['a2', 6, 'Rynek pracy', 'późniejszy etap', 'app/rynek-pracy', 'freelancer', 1],
    trasa: ['a3', 0, 'Plan trasy', 'hotele i koncerty', 'app/trasa', 'muzyk'],
    pul: ['b1', 0, 'Pulpit', 'kolejka spraw', 'panel/pulpit'],
    harm: ['b1', 1, 'Harmonogram', 'sezon i trasa', 'panel/harmonogram'],
    sklad: ['b1', 2, 'Skład', 'szkic do publikacji', 'panel/sklad'],
    obs: ['b1', 3, 'Doangaż', 'Angaże i Braki', 'panel/obsada'],
    nreg: ['b1', 4, 'Nieobecności', 'rejestr, prywatność', 'panel/nieobecnosci', ['set', 'p.nb.tab|rej']],
    komP: ['b1', 5, 'Komunikaty', 'kto nie przeczytał', 'panel/komunikaty'],
    baza: ['b1', 6, 'Baza wykonawców', 'zaproś do bazy', 'panel/baza', ['set', 'p.b2|baza']],
    skl: ['b2', 0, 'Zespoły', 'stałe zespoły, cykl', 'panel/sklady'],
    zas: ['b2', 1, 'Sale i nuty', 'CRM sal, foldery nut', 'panel/zasoby'],
    adm: ['b2', 2, 'Administracja', 'kartoteka, pomoc', 'panel/administracja'],
    url: ['b2', 3, 'Urlopy', 'wpisuje kadry', 'panel/nieobecnosci', ['set', 'p.nb.tab|urlopy']],
    ofinv: ['b2', 4, 'Zaproszenie do biura', 'rola i panel', 'panel/administracja', ['aTabOnly', 'staff']],
    ogl: ['b2', 5, 'Ogłoszenia', 'późniejszy etap', 'panel/baza', ['set', 'p.b2|ogl'], 1],
    diety: ['b2', 6, 'Diety i koszty', 'późniejszy etap', 'panel/zasoby', ['zTab', 'diety'], 1],
    ready: ['i', 6, 'Scena gotowa', 'późniejszy etap', 'app/wydarzenie/e3', 'technik', 1],
    beAuth: ['be', 0, 'Logowanie', 'telefon i panel', 'architektura'],
    beStaff: ['be', 1, 'Doangaż API', 'telefon i panel', 'architektura'],
    beLine: ['be', 2, 'Składy API', 'publikacja', 'architektura'],
    beAbs: ['be', 3, 'Nieobecności API', 'prywatność', 'architektura'],
    beSch: ['be', 4, 'Grafik API', 'sezon i ICS', 'architektura'],
    beChat: ['be', 5, 'Czat i komunikaty', 'telefon i panel', 'architektura'],
    beWork: ['be', 6, 'Angaż i zaproszenie', 'konto, umowa', 'architektura'],
    kweb: ['c', 0, 'Wykonawcy (web)', 'późniejszy etap', 'klient/web', ['set', 'cl.tab|wyk'], 1],
    ksale: ['c', 1, 'Szukaj sali', 'późniejszy etap', 'klient/web', ['set', 'cl.tab|sale'], 1],
    vinq: ['c', 2, 'Zapytania o salę', 'późniejszy etap', 'sala', ['set', 'vs.otab|zap'], 1],
    own: ['c', 3, 'Zarządca sali', 'późniejszy etap', 'sala', ['set', 'vs.otab|mine'], 1],
    kmob: ['c', 4, 'Klient w telefonie', 'późniejszy etap', 'klient/mobile', ['set', 'cl.tab|wyk'], 1],
    man: ['c', 5, 'Manager zespołu', 'późniejszy etap', 'future/manager', ['mTab', 'inbox'], 1],
    arr: ['c', 6, 'Aranżacje AI', 'późniejszy etap', 'future/manager', ['mTab', 'arr'], 1]
  };
  /* Whose screen this box is. A filter keeps these and the boxes they exchange data with. */
  const R = {
    braki: ['inspektor'], mprop: ['inspektor'], hire: ['inspektor'], tech: ['tech'], rider: ['tech'],
    start: ['muzyk', 'kierownik', 'freelancer', 'dyrygent', 'konferansjer', 'inspektor'],
    grafik: ['muzyk', 'kierownik', 'dyrygent', 'konferansjer', 'inspektor'], wyd: ['muzyk', 'kierownik', 'freelancer', 'dyrygent', 'konferansjer', 'inspektor'],
    trasa: ['muzyk', 'kierownik', 'dyrygent', 'konferansjer', 'tech', 'inspektor', 'kadry', 'dyrekcja'],
    nnew: ['muzyk', 'kierownik', 'inspektor'], nlist: ['muzyk', 'kierownik', 'inspektor'], sek: ['kierownik'],
    prof: ['freelancer', 'muzyk'], norma: ['muzyk'], pow: ['muzyk', 'kierownik', 'freelancer', 'dyrygent', 'konferansjer', 'inspektor'],
    ang: ['freelancer'], joby: ['freelancer'], kom: ['muzyk', 'kierownik', 'inspektor'], czat: ['muzyk', 'kierownik', 'inspektor'], rpr: ['freelancer'],
    pul: ['inspektor', 'kadry', 'dyrekcja'], harm: ['inspektor', 'dyrekcja'], sklad: ['inspektor', 'dyrekcja'], obs: ['inspektor', 'kadry', 'dyrekcja'],
    nreg: ['inspektor', 'kadry', 'dyrekcja'], komP: ['inspektor', 'dyrekcja'], baza: ['inspektor', 'kadry', 'dyrekcja'],
    ogl: ['inspektor', 'kadry', 'dyrekcja'], skl: ['inspektor', 'kadry', 'dyrekcja'], zas: ['inspektor', 'dyrekcja'],
    adm: ['inspektor', 'kadry', 'dyrekcja'], url: ['kadry'], diety: ['dyrekcja'],
    ofinv: ['inspektor', 'kadry', 'dyrekcja'], ready: ['tech', 'inspektor'],
    beAuth: [], beStaff: [], beLine: [], beAbs: [], beSch: [], beChat: [], beWork: [],
    kweb: ['klient'], ksale: ['klient'], vinq: ['zarzadca'], own: ['zarzadca'], kmob: ['klient'], man: ['manager'], arr: ['manager']
  };
  const WHO = [['all', 'Wszyscy'], ['muzyk', 'Muzyk'], ['kierownik', 'Kierownik sekcji'], ['freelancer', 'Spoza etatu'], ['dyrygent', 'Dyrygent'], ['konferansjer', 'Konferansjer'], ['inspektor', 'Inspektor'], ['kadry', 'Kadry'], ['dyrekcja', 'Dyrekcja'], ['tech', 'Technika'], ['klient', 'Klient'], ['manager', 'Manager zespołu'], ['zarzadca', 'Zarządca sali']];
  let YY = Object.assign({}, Y);
  const box = (k) => { const n = N[k]; const y = YY[n[0]]; return { x: X[n[1]], y: y, cx: X[n[1]] + W / 2, cy: y + H / 2 }; };
  function keep(k, who) {
    if (!who || who === 'all') return 'on';
    if ((R[k] || []).indexOf(who) >= 0) return 'on';
    const touch = E.some((e) => {
      const other = e[0] === k ? e[1] : e[1] === k ? e[0] : '';
      return other && (R[other] || []).indexOf(who) >= 0;
    });
    return touch ? 'touch' : '';
  }
  /* [from, to, kind, label] · s: inside a lane, d: between lanes, d2: both ways */
  const E = [
    ['braki', 'mprop', 's', 'odpowiedź w aplikacji'], ['tech', 'rider', 's'], ['rider', 'ready', 's', 'gotowość sceny'],
    ['start', 'grafik', 's'], ['grafik', 'wyd', 's'], ['wyd', 'nnew', 's', 'Nie mogę być'], ['nnew', 'nlist', 's'],
    ['pow', 'wyd', 's', 'otwiera wydarzenie'], ['kom', 'czat', 's', 'przypięty'],
    ['pul', 'harm', 's'], ['harm', 'sklad', 's'], ['sklad', 'obs', 's', 'doangaż z braku'], ['nreg', 'obs', 's', 'Uzupełnij skład'], ['baza', 'obs', 's', 'zaproś do obsady'],
    ['sklad', 'grafik', 'd', 'publikacja składu'], ['url', 'nreg', 's'], ['adm', 'ofinv', 's', 'zaproszenie'], ['ofinv', 'pul', 'd', 'aktywacja roli'],
    ['nnew', 'nreg', 'd', 'zgłoszenie'], ['nreg', 'nlist', 'd', 'status nieobecności'], ['harm', 'pow', 'd', 'zmiana z różnicą'], ['obs', 'ang', 'd2', 'przyjęcie albo odmowa'], ['braki', 'obs', 'd2', 'te same braki'], ['komP', 'kom', 'd', 'obowiązkowy'], ['ogl', 'rpr', 'd2', 'ogłoszenie'],
    ['zas', 'ksale', 'd', 'podgląd klienta'], ['zas', 'own', 'd', 'konto zarządcy'], ['ksale', 'vinq', 'd', 'zapytanie'], ['vinq', 'own', 's', 'akceptuj'], ['own', 'ksale', 'd', 'publikacja z kalendarzem', 'below'], ['man', 'vinq', 'd', 'manager zespołu pyta', 'above'],
    ['kmob', 'man', 'd', 'zapytanie i oferta'], ['kweb', 'man', 'd', 'zapytanie do zespołu'], ['joby', 'man', 'd', 'joby gościa'], ['trasa', 'harm', 'd', 'edycja planu'], ['harm', 'diety', 's', 'kwoty trasy'], ['diety', 'pul', 'd', 'korekta kosztów'], ['own', 'harm', 'd', 'wynajem / zgoda'], ['baza', 'man', 'd', 'wspólne profile'],
    ['ready', 'pul', 'd', 'status sceny'], ['tech', 'pul', 'd', 'zgłoszenie tech.'],
    ['man', 'arr', 's', 'skład kameralny'],
    ['start', 'beAuth', 'd', 'sesja'], ['braki', 'beStaff', 'd', 'zapis braku'], ['obs', 'beStaff', 'd', 'ten sam zapis'], ['hire', 'beWork', 'd', 'zaproszenie'], ['baza', 'beWork', 'd', 'mail i telefon'],
    ['sklad', 'beLine', 'd', 'status składu'], ['grafik', 'beSch', 'd', 'opublikowany sezon'], ['nnew', 'beAbs', 'd', 'blok koncertu'], ['nreg', 'beAbs', 'd', 'rejestr'],
    ['czat', 'beChat', 'd', 'wiadomość'], ['komP', 'beChat', 'd', 'komunikat'], ['ang', 'beWork', 'd', 'odpowiedź'], ['harm', 'beSch', 'd', 'termin']
  ];
  function edge(e) {
    const [f, t, kind, label, arc] = e, a = box(f), b = box(t);
    let d, lx, ly;
    if (arc) { const s = arc === 'below' ? 1 : -1, y = s > 0 ? a.y + H : a.y, yt = s > 0 ? b.y + H + 6 : b.y - 6, c = y + s * 52; d = 'M' + a.cx + ' ' + y + ' C ' + a.cx + ' ' + c + ', ' + b.cx + ' ' + c + ', ' + b.cx + ' ' + yt; lx = (a.cx + b.cx) / 2; ly = y + s * 38; }
    else if (f === 'baza' && t === 'obs') { d = 'M' + (a.x + 40) + ' ' + (a.y + H) + ' C ' + (a.x + 40) + ' ' + (a.y + H + 48) + ', ' + b.cx + ' ' + (b.y + H + 48) + ', ' + b.cx + ' ' + (b.y + H + 6); lx = 1180; ly = a.y + H + 36; }
    else if (f === 'baza' && t === 'man') { d = 'M' + (a.x + 110) + ' ' + (a.y + H) + ' L ' + (a.x + 110) + ' ' + (b.y - 6); lx = a.x + 110; ly = (YY.be + H + YY.c) / 2; }
    else if (f === 'kweb' && t === 'man') { d = 'M' + a.cx + ' ' + a.y + ' C ' + a.cx + ' ' + (a.y - 40) + ', ' + b.cx + ' ' + (b.y - 40) + ', ' + b.cx + ' ' + b.y; lx = (a.cx + b.cx) / 2; ly = a.y - 32; }
    else if (f === 'joby' && t === 'man') {
      const rail = 1528, mid = YY.a2 + H + 18, gapY = YY.c - 50;
      d = 'M' + a.cx + ' ' + (a.y + H) + ' L ' + a.cx + ' ' + mid + ' L ' + rail + ' ' + mid + ' L ' + rail + ' ' + gapY + ' L ' + b.cx + ' ' + gapY + ' L ' + b.cx + ' ' + (b.y - 6);
      lx = 1410; ly = (YY.b1 + H + YY.b2) / 2;
    }
    else if (f === 'own' && t === 'harm') { d = 'M' + a.cx + ' ' + a.y + ' C ' + a.cx + ' ' + (YY.be + 20) + ', ' + b.cx + ' ' + (YY.b1 + H + 30) + ', ' + b.cx + ' ' + (b.y + H); lx = (a.cx + b.cx) / 2 - 40; ly = YY.c - 28; }
    else if (f === 'harm' && t === 'diety') { const y = YY.b2 + H + 14; d = 'M' + a.cx + ' ' + (a.y + H) + ' L ' + a.cx + ' ' + y + ' L ' + (b.cx) + ' ' + y + ' L ' + b.cx + ' ' + (b.y + H); lx = b.x - 70; ly = y + 4; }
    else if (f === 'braki' && t === 'obs') { const gap = (a.y + H + b.y) / 2; d = 'M' + a.cx + ' ' + (a.y + H) + ' C ' + a.cx + ' ' + gap + ', ' + b.cx + ' ' + gap + ', ' + b.cx + ' ' + (b.y - 6); lx = (a.cx + b.cx) / 2; ly = gap - 12; }
    else if (a.y === b.y) { const ltr = b.x > a.x; const x1 = ltr ? a.x + W : a.x, x2 = ltr ? b.x - 6 : b.x + W + 6; d = 'M' + x1 + ' ' + a.cy + ' L ' + x2 + ' ' + b.cy; lx = (x1 + x2) / 2; ly = a.y - 12; }
    else if (a.x === b.x) { const down = b.y > a.y; const y1 = down ? a.y + H : a.y, y2 = down ? b.y - 6 : b.y + H + 6; d = 'M' + a.cx + ' ' + y1 + ' L ' + b.cx + ' ' + y2; lx = a.cx; ly = (y1 + y2) / 2; }
    else {
      const down = b.y > a.y;
      const y1 = down ? a.y + H : a.y, y2 = down ? b.y - 6 : b.y + H + 6, mid = (y1 + y2) / 2;
      d = 'M' + a.cx + ' ' + y1 + ' L ' + a.cx + ' ' + mid + ' L ' + b.cx + ' ' + mid + ' L ' + b.cx + ' ' + y2;
      lx = (a.cx + b.cx) / 2; ly = mid - 16;
    }
    const dashed = kind !== 's';
    const col = dashed ? '#5A1730' : '#8A7A80';
    let s = '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + (dashed ? 1.8 : 1.5) + '"' + (dashed ? ' stroke-dasharray="6 5"' : '') + ' marker-end="url(#mk' + (dashed ? 'v' : 'g') + ')"' + (kind === 'd2' ? ' marker-start="url(#mkvs)"' : '') + '/>';
    if (label) { const w = label.length * 6.6 + 14; s += '<rect x="' + (lx - w / 2) + '" y="' + (ly - 11) + '" width="' + w + '" height="20" rx="10" fill="#FFFFFF" stroke="' + (dashed ? '#E3CBD3' : '#E9E2E4') + '"/><text x="' + lx + '" y="' + (ly + 3.5) + '" text-anchor="middle" font-size="11.5" font-weight="600" fill="' + (dashed ? '#5A1730' : '#4A3D42') + '">' + esc(label) + '</text>'; }
    return s;
  }
  function node(k, mode) {
    const n = N[k], b = box(k), fut = n[6] === 1 || n[4].indexOf('future/') === 0;
    const act = ' data-a="mapOpen" data-v="' + k + '"';
    const touch = mode === 'touch';
    return '<g opacity="' + (touch ? '0.22' : '1') + '"><a href="#/' + n[4] + '"' + act + ' aria-label="' + esc(n[2] + ': ' + n[3] + (touch ? ', styk z inną rolą' : '')) + '"><rect class="nd" x="' + b.x + '" y="' + b.y + '" width="' + W + '" height="' + H + '" rx="12" fill="' + (touch ? '#F7F4F5' : '#FFFFFF') + '" stroke="' + (fut ? '#C99A6E' : touch ? '#E4DCE0' : '#D9C6CC') + '" stroke-width="1.2"' + (fut ? ' stroke-dasharray="5 4"' : '') + '/><text x="' + (b.x + 12) + '" y="' + (b.y + 24) + '" font-size="14" font-weight="600">' + esc(n[2]) + '</text><text x="' + (b.x + 12) + '" y="' + (b.y + 42) + '" font-size="11.5" fill="#6E6166" style="fill:#6E6166">' + esc(n[3]) + '</text></a></g>';
  }
  const BANDS = [
    { lanes: ['i'], top: 20, h: 120, fill: '#F3F0F6', title: 'Telefon: biuro', sub: 'inspektor: Składy, Szukaj, Propozycje' },
    { lanes: ['a1', 'a2', 'a3'], top: 160, h: 360, fill: '#FBF6F8', title: 'Aplikacja wykonawcy', sub: 'telefon, iOS i Android' },
    { lanes: ['b1', 'b2'], top: 540, h: 290, fill: '#F7F5F3', title: 'Panel biura', sub: 'przeglądarka' },
    { lanes: ['be'], top: 840, h: 140, fill: '#EEF4F1', title: 'Backend', sub: 'FastAPI, te same zapisy dla telefonu i panelu' },
    { lanes: ['c'], top: 990, h: 140, fill: '#FDF6EF', title: 'Klienci, manager, zarządcy', sub: 'późniejszy etap' }
  ];
  function svg(who) {
    const vis = {};
    Object.keys(N).forEach((k) => { vis[k] = keep(k, who); });
    const filtering = who && who !== 'all';
    YY = Object.assign({}, Y);
    let drop = 0;
    const drawn = BANDS.map((band) => {
      const alive = !filtering || Object.keys(N).some((k) => vis[k] && band.lanes.indexOf(N[k][0]) >= 0);
      if (!alive) { drop += band.h; return null; }
      const top = band.top - drop;
      band.lanes.forEach((l) => { YY[l] = Y[l] - drop; });
      return Object.assign({}, band, { top: top });
    }).filter(Boolean);
    const legendY = 1172 - drop;
    const vbH = Math.max(legendY + 36, 280);
    let s = '<svg viewBox="0 0 1560 ' + vbH + '" role="img" aria-labelledby="mapT mapD" xmlns="http://www.w3.org/2000/svg" font-family="Inter, system-ui, sans-serif"><title id="mapT">Mapa flow Tutti</title><desc id="mapD">Ekrany telefonu biura, aplikacji wykonawcy, panelu biura i moduły backendu. Linie ciągłe to przejścia w obrębie jednej części, przerywane to dane między częściami. Kreskowane prostokąty to późniejszy etap.</desc>'
      + '<defs><marker id="mkg" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#8A7A80"/></marker><marker id="mkv" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#5A1730"/></marker><marker id="mkvs" viewBox="0 0 10 10" refX="2" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M10 0L0 5L10 10z" fill="#5A1730"/></marker></defs>';
    drawn.forEach((b) => { s += '<rect x="10" y="' + b.top + '" width="1540" height="' + b.h + '" rx="18" fill="' + b.fill + '"/><text x="30" y="' + (b.top + 30) + '" font-size="17" font-family="Libre Caslon Display, Georgia, serif" fill="#1E1519">' + b.title.split(': ').map((p, i) => '<tspan x="30" dy="' + (i ? 20 : 0) + '">' + p + '</tspan>').join('') + '</text><text x="30" y="' + (b.top + (b.title.indexOf(': ') >= 0 ? 70 : 50)) + '" font-size="12" fill="#6E6166">' + b.sub + '</text>'; });
    s += E.filter((e) => vis[e[0]] && vis[e[1]]).map(edge).join('') + Object.keys(N).filter((k) => vis[k]).map((k) => node(k, vis[k])).join('');
    s += '<g transform="translate(30 ' + legendY + ')"><line x1="0" y1="0" x2="40" y2="0" stroke="#8A7A80" stroke-width="1.5" marker-end="url(#mkg)"/><text x="52" y="4" font-size="12.5" fill="#4A3D42">przejście w jednej części</text><line x1="260" y1="0" x2="300" y2="0" stroke="#5A1730" stroke-width="1.8" stroke-dasharray="6 5" marker-end="url(#mkv)"/><text x="312" y="4" font-size="12.5" fill="#4A3D42">powiadomienie albo dane między częściami</text><rect x="640" y="-9" width="34" height="18" rx="5" fill="#FFFFFF" stroke="#C99A6E" stroke-dasharray="5 4"/><text x="686" y="4" font-size="12.5" fill="#4A3D42">kolejny etap / koncepcja</text><text x="900" y="4" font-size="12.5" fill="#6E6166">Kliknij ekran. Telefon i panel zapisują ten sam backend.</text></g>';
    return s + '</svg>';
  }
  const PHONE = { muzyk: 'muzyk', kierownik: 'kierownik', freelancer: 'freelancer', dyrygent: 'dyrygent', konferansjer: 'konferansjer', inspektor: 'inspektor', tech: 'technik', technik: 'technik' };
  const OFFICE = ['inspektor', 'kadry', 'dyrekcja'];
  const ALT = { wyd: { konferansjer: 'app/wydarzenie/e3', freelancer: 'app/wydarzenie/e5' } };
  function canOpen(screen, role) {
    if (!screen || screen === 'pulpit') return true;
    if (screen === 'zasoby') return T.D.can('sale', role) || T.D.can('nuty', role);
    const map = { harmonogram: 'harm', planowanie: 'sezon', sklad: 'sezon', obsada: 'obsada', sklady: 'sklady', baza: 'ogl', nieobecnosci: 'nieob', komunikaty: 'komMand', administracja: 'admin' };
    return map[screen] ? T.D.can(map[screen], role) : true;
  }
  function pickRole(screen, actor, roles, primary) {
    if (primary && OFFICE.indexOf(actor) >= 0 && canOpen(screen, actor)) return actor;
    if (!primary && OFFICE.indexOf(T.S.role) >= 0 && canOpen(screen, T.S.role)) return T.S.role;
    const tagged = roles.filter((r) => OFFICE.indexOf(r) >= 0 && canOpen(screen, r));
    return tagged[0] || OFFICE.find((r) => canOpen(screen, r)) || T.S.role;
  }
  Object.assign(T.A, {
    mapWho: (v) => { T.S.ui = T.S.ui || {}; T.S.ui.mapWho = v; },
    mapOpen: (k) => {
      const n = N[k];
      if (!n) return;
      const filter = (T.S.ui && T.S.ui.mapWho) || 'all';
      const roles = R[k] || [];
      const primary = filter !== 'all' && roles.indexOf(filter) >= 0;
      const baked = typeof n[5] === 'string' ? n[5] : '';
      const actor = primary ? filter : (baked || roles[0] || '');
      let route = (ALT[k] && ALT[k][actor]) || n[4];
      /* Reset stale context so map entry always lands on the advertised screen. */
      if (T.S.p && T.S.p.pl) T.S.p.pl.ev = T.S.p.pl.ev || 'p1';
      if (T.S.p && T.S.p.o) { T.S.p.o.offer = null; }
      if (T.S.ui) { T.S.ui.drawer = null; T.S.ui.modal = null; T.S.ui.ps = null; T.S.ui.pm = null; }
      if (k === 'start') {
        T.S.onb = 'choose';
        if (T.S.onbData) { T.S.onbData.path = 'invite'; T.S.onbData.inviteKind = ''; T.S.onbData.inviteId = ''; }
      } else if (k === 'ofinv') {
        T.S.p.a.tab = 'role';
      } else if (k === 'obs') {
        T.S.p.o.tab = 'event'; T.S.p.o.fill = null; T.S.p.o.offer = null;
      } else if (k === 'man') {
        T.S.f.m.tab = 'inbox';
      } else if (k === 'trasa' && OFFICE.indexOf(actor) >= 0) {
        T.S.role = actor;
        route = canOpen('harmonogram', actor) ? 'panel/harmonogram' : 'panel/administracja';
      } else if (route.indexOf('panel/') === 0) T.S.role = pickRole(route.split('/')[1], actor, roles, primary);
      else if (route.indexOf('app/') === 0 && PHONE[actor]) T.S.who = PHONE[actor];
      if (Array.isArray(n[5]) && T.A[n[5][0]]) T.A[n[5][0]](n[5][1]);
      T.go(route);
    }
  });
  T.V.mapa = function () {
    const who = (T.S.ui && T.S.ui.mapWho) || 'all';
    const label = (WHO.find((x) => x[0] === who) || WHO[0])[1];
    const own = who === 'all' ? 0 : Object.keys(N).filter((k) => (R[k] || []).indexOf(who) >= 0).length;
    const ownWord = own === 1 ? '1 ekran' : (own % 10 >= 2 && own % 10 <= 4 && (own % 100 < 12 || own % 100 > 14) ? own + ' ekrany' : own + ' ekranów');
    const rules = [['Każdy ekran ma następny krok i drogę powrotu', 'Na telefonie przycisk akcji jest na dole karty, powrót w lewym górnym rogu. W panelu szczegóły otwierają się w bocznej szufladzie, więc lista zostaje na miejscu.'], ['Powiadomienie prowadzi do kontekstu', 'Push o zmianie otwiera tę próbę, propozycja angażu otwiera tę propozycję. Nigdy ogólną listę.'], ['Akcję zaczyna się tam, gdzie pojawia się potrzeba', '„Uzupełnij skład” z nieobecności otwiera skład albo doangaż z wybranym koncertem i sekcją. W telefonie inspektora brak na Składach prowadzi do wyboru osób, a Szukaj zostaje zaproszeniem do bazy.'], ['Nieodwracalne zawsze z potwierdzeniem', 'Anulowanie nieobecności, nowy link kalendarza, usunięcie konta i zapis zmiany w harmonogramie pokazują skutek, zanim się wykonają.']];
    return '<section class="sec" style="padding-top:36px"><div class="wrap" style="display:flex;flex-direction:column;gap:20px;max-width:1560px"><div><h1 class="serif" style="margin:0;font-size:clamp(34px,4vw,48px)">Mapa flow</h1><p class="mut" style="margin:6px 0 0;max-width:80ch">Ekrany telefonu i panelu oraz moduły backendu, które je zapisują. Każdy prostokąt otwiera ekran albo architekturę. Filtr zostawia jedną rolę: pełne prostokąty to jej ekrany, jaśniejsze to styki z innymi. Kreskowane prostokąty to późniejszy etap.</p></div>'
      + '<div class="mapfilters" style="display:flex;gap:6px;flex-wrap:wrap" role="group" aria-label="Filtr roli">' + WHO.map((x) => '<button type="button" class="chip' + (who === x[0] ? ' on' : '') + '" aria-pressed="' + (who === x[0]) + '" data-a="mapWho" data-v="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>'
      + (who === 'all' ? '' : '<p class="mut" style="margin:0">Pokazujesz: <b style="color:#1E1519">' + label + '</b>. ' + ownWord + ' tej roli, reszta widoczna tylko tam, gdzie wymienia z nią dane.</p>')
      + '<div class="mapwrap">' + svg(who) + '</div>'
      + '<div><h2 class="serif" style="margin:12px 0 0">Zasady nawigacji</h2></div><div class="dec">' + rules.map((x, i) => '<div><span class="k">' + (i + 1) + '</span><p><b>' + x[0] + '.</b> ' + x[1] + '</p></div>').join('') + '</div>'
      + '<div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn" href="#/scen/nieobecnosc">' + ic('play') + ' Scenariusz: nieobecność i doangaż</a><a class="btn l" href="#/scen/komunikat">Scenariusz: komunikat obowiązkowy</a><a class="btn l" href="#/scen/zmiana">Scenariusz: zmiana w harmonogramie</a><a class="btn l" href="#/scen/braki">Scenariusz: braki w składzie</a></div>'
      + '<div style="padding-bottom:48px">' + T.allFlows() + '</div></div></section>';
  };
})();
