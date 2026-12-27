/* System architecture derived from the Tutti mock screens. */
(function () {
  const T = window.T;
  const jump = (id, label) => '<button type="button" class="chip" data-a="archGo" data-v="' + id + '">' + label + '</button>';
  const h2 = (id, title) => '<h2 class="serif" id="arch-' + id + '" style="margin:8px 0 0;scroll-margin-top:84px">' + title + '</h2>';
  const note = (cls, html) => '<div class="note' + (cls ? ' ' + cls : '') + '">' + html + '</div>';
  const table = (heads, rows) => '<div class="tw"><table class="tbl"><thead><tr>' + heads.map((h) => '<th scope="col">' + h + '</th>').join('') + '</tr></thead><tbody>'
    + rows.map((r) => '<tr>' + r.map((c, i) => (i ? '<td>' : '<td><b>') + c + (i ? '' : '</b>') + '</td>').join('') + '</tr>').join('')
    + '</tbody></table></div>';
  const za = '<span class="b wn">Założenie</span> ';
  let flowSeq = 0;
  function flowFig(title, caption, nodes, edges) {
    const CW = 168, RH = 92, BW = 152, BH = 56, ox = 6, oy = 8;
    let maxC = 0, maxR = 0;
    nodes.forEach((n) => { if (n.c > maxC) maxC = n.c; if (n.r > maxR) maxR = n.r; });
    const width = ox + maxC * CW + BW + ox;
    const height = oy + maxR * RH + BH + oy;
    const pos = {};
    nodes.forEach((n) => { pos[n.id] = { x: ox + n.c * CW, y: oy + n.r * RH }; });
    const uid = 'fg' + (++flowSeq);
    const tone = { ok: ['#F3FAF6', '#1F7A4D'], stop: ['#FFF8EE', '#8A5A00'], next: ['#FFF8EE', '#C99A6E'], pay: ['#FBF6F8', '#5A1730'] };
    let svg = '<svg style="width:min(100%,570px);height:auto" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="' + T.esc(title) + '"><defs><marker id="' + uid + '" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#5A1730"/></marker></defs>';
    edges.forEach((e) => {
      const a = pos[e[0]], b = pos[e[1]];
      const acy = a.y + BH / 2, bcy = b.y + BH / 2;
      let d;
      if (a.y === b.y) {
        const ltr = b.x >= a.x, x1 = ltr ? a.x + BW : a.x, x2 = ltr ? b.x - 7 : b.x + BW + 7;
        d = 'M' + x1 + ' ' + acy + ' L' + x2 + ' ' + bcy;
      } else if (a.x === b.x) {
        const down = b.y > a.y, y1 = down ? a.y + BH : a.y, y2 = down ? b.y - 7 : b.y + BH + 7;
        d = 'M' + (a.x + BW / 2) + ' ' + y1 + ' L' + (b.x + BW / 2) + ' ' + y2;
      } else {
        const ltr = b.x > a.x, x1 = ltr ? a.x + BW : a.x, x2 = ltr ? b.x - 7 : b.x + BW + 7, mid = (x1 + x2) / 2;
        d = 'M' + x1 + ' ' + acy + ' C ' + mid + ' ' + acy + ', ' + mid + ' ' + bcy + ', ' + x2 + ' ' + bcy;
      }
      svg += '<path d="' + d + '" fill="none" stroke="#5A1730" stroke-width="1.6"' + (e[2] ? ' stroke-dasharray="5 4"' : '') + ' marker-end="url(#' + uid + ')"/>';
    });
    nodes.forEach((n) => {
      const p = pos[n.id], col = tone[n.tone] || ['#FFFFFF', '#D9C6CC'];
      svg += '<rect x="' + p.x + '" y="' + p.y + '" width="' + BW + '" height="' + BH + '" rx="12" fill="' + col[0] + '" stroke="' + col[1] + '" stroke-width="1.4"' + (n.tone === 'next' ? ' stroke-dasharray="5 4"' : '') + '/>';
      svg += '<text x="' + (p.x + BW / 2) + '" y="' + (n.d ? p.y + 23 : p.y + 33) + '" text-anchor="middle" font-size="13" font-weight="600" fill="#1E1519">' + T.esc(n.t) + '</text>';
      if (n.d) svg += '<text x="' + (p.x + BW / 2) + '" y="' + (p.y + 41) + '" text-anchor="middle" font-size="11" fill="#6E6166">' + T.esc(n.d) + '</text>';
    });
    return '<article class="archflow"><h3>' + T.esc(title) + '</h3><p class="mut" style="margin:0">' + T.esc(caption) + '</p><div class="archsvg">' + svg + '</svg></div></article>';
  }

  T.A.archGo = function (v) {
    const el = document.getElementById('arch-' + v);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return false;
  };
  T.A.archTab = function (v) {
    T.S.ui = T.S.ui || {};
    T.S.ui.archTab = v === 'diagram' ? 'diagram' : 'opis';
  };
  function systemDiagram() {
    const esc = T.esc;
    const box = (x, y, w, h, t, d, stroke) => {
      const ty = d ? y + Math.round(h * 0.42) : y + Math.round(h * 0.62);
      let o = '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="12" fill="#FFFFFF" stroke="' + (stroke || '#D9C6CC') + '" stroke-width="1.3"/>';
      o += '<text x="' + (x + w / 2) + '" y="' + ty + '" text-anchor="middle" font-size="13.5" font-weight="600" fill="#1E1519">' + esc(t) + '</text>';
      if (d) o += '<text x="' + (x + w / 2) + '" y="' + (y + Math.round(h * 0.74)) + '" text-anchor="middle" font-size="11.5" fill="#6E6166">' + esc(d) + '</text>';
      return o;
    };
    const badge = (x, y, n) => '<circle cx="' + x + '" cy="' + y + '" r="11" fill="#5A1730"/><text x="' + x + '" y="' + (y + 4) + '" text-anchor="middle" font-size="12" font-weight="700" fill="#FFFFFF">' + n + '</text>';
    const mods = [
      ['Identity', 'sesja, zaproszenia, zgody'],
      ['Institution', 'członkostwo, sekcje, role'],
      ['Schedule', 'sezon, grafik, trasa'],
      ['Casting', 'oferta, umowa, dostęp'],
      ['Absence', 'nieobecność, urlop'],
      ['Comms', 'czat, komunikat, push'],
      ['Venue', 'sala, kalendarz, hold'],
      ['Marketplace', 'zapytanie, job, aranżacja'],
      ['Tech', 'rider, scena gotowa'],
      ['Costs', 'kosztorys trasy'],
      ['Billing', 'abonament aplikacji'],
      ['Calendar', 'Google oraz ICS']
    ];
    let modsSvg = '';
    mods.forEach((m, i) => {
      const c = i % 4, r = Math.floor(i / 4);
      modsSvg += box(36 + c * 204, 492 + r * 90, 192, 76, m[0], m[1]);
    });
    const side = [
      ['Redis i worker', 'po commicie: push, mail, PDF'],
      ['Magazyn plików', 'umowa, nuty, zdjęcia'],
      ['Bramka płatności', 'intencja i webhook paid'],
      ['Google Calendar', 'wydarzenia i zajętość'],
      ['Apple i ICS', 'sam grafik, bez powrotu']
    ];
    let sideSvg = '', arrows = '';
    side.forEach((m, i) => {
      const y = 474 + i * 58;
      sideSvg += box(968, y, 428, 52, m[0], m[1], i === 2 || i === 3 ? '#5A1730' : '#D9C6CC');
      const cy = y + 26, both = i === 2 || i === 3, dash = i !== 2 && i !== 3;
      arrows += '<line x1="884" y1="' + cy + '" x2="960" y2="' + cy + '" stroke="#5A1730" stroke-width="1.7"' + (dash ? ' stroke-dasharray="5 4"' : '') + ' marker-end="url(#as)"' + (both ? ' marker-start="url(#asb)"' : '') + '/>';
      if (i) arrows += badge(912, cy, i + 3);
    });
    arrows += badge(912, 500, 3);
    const apps = [
      [36, 'Wykonawca', 'muzyk, gość, dyrygent'],
      [248, 'Inspektor', 'braki i obsada'],
      [460, 'Technika', 'rider i scena']
    ].map((a) => box(a[0], 108, 200, 84, a[1], a[2])).join('')
      + [
        [712, 'Panel', '/panel'],
        [882, 'Organizator', '/organizator'],
        [1052, 'Zarządca', '/sale'],
        [1222, 'Zespół', '/zespol']
      ].map((a) => box(a[0], 108, 160, 84, a[1], a[2])).join('');
    const auth = [
      [67, 'E-mail i hasło', 'wykonawca i biuro', '#D9C6CC'],
      [329, 'Google', 'logowanie klienta', '#D9C6CC'],
      [591, 'Token zaproszenia', 'dołączenie do instytucji', '#D9C6CC'],
      [853, 'Cookie HttpOnly', 'przeglądarka · założenie', '#C99A6E'],
      [1115, 'Bearer', 'telefon · założenie', '#C99A6E']
    ].map((a) => box(a[0], 304, 250, 56, a[1], a[2], a[3])).join('');
    let s = '<svg style="min-width:1280px" viewBox="0 0 1520 930" role="img" aria-labelledby="sysT sysD" xmlns="http://www.w3.org/2000/svg" font-family="Inter, system-ui, sans-serif">';
    s += '<title id="sysT">Diagram systemu Tutti</title><desc id="sysD">Aplikacje telefonu i przeglądarki, autentykacja, backend NestJS, PostgreSQL oraz usługi obok: worker, pliki, bramka, Google Calendar, Apple i ICS.</desc>';
    s += '<defs><marker id="as" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#5A1730"/></marker><marker id="asb" viewBox="0 0 10 10" refX="2" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M10 0 L0 5 L10 10 z" fill="#5A1730"/></marker></defs>';
    s += '<rect x="16" y="16" width="1400" height="200" rx="18" fill="#FBF6F8"/>';
    s += '<text x="36" y="46" font-size="20" font-family="Libre Caslon Display, Georgia, serif" fill="#1E1519">Aplikacje</text>';
    s += '<text x="160" y="46" font-size="13" fill="#6E6166">telefon i przeglądarka, jeden kontrakt JSON</text>';
    s += '<text x="36" y="92" font-size="12" font-weight="700" fill="#5A1730">React Native · telefon</text>';
    s += '<text x="712" y="92" font-size="12" font-weight="700" fill="#5A1730">React · jedna aplikacja, cztery powłoki</text>';
    s += '<line x1="688" y1="84" x2="688" y2="196" stroke="#E3CBD3"/>' + apps;
    s += '<rect x="16" y="252" width="1400" height="124" rx="18" fill="#F7F5F3"/>';
    s += '<text x="36" y="282" font-size="20" font-family="Libre Caslon Display, Georgia, serif" fill="#1E1519">Autentykacja</text>';
    s += '<text x="196" y="282" font-size="13" fill="#6E6166">tożsamość raz, rola z członkostwa przy każdym żądaniu</text>' + auth;
    s += '<rect x="16" y="406" width="860" height="372" rx="18" fill="#F3F0F6"/>';
    s += '<text x="36" y="440" font-size="20" font-family="Libre Caslon Display, Georgia, serif" fill="#1E1519">Backend</text>';
    s += '<text x="130" y="440" font-size="13" fill="#6E6166">NestJS · TypeScript · monolit modularny · jedna transakcja na krok</text>' + modsSvg;
    s += '<rect x="948" y="406" width="468" height="372" rx="18" fill="#FDF6EF"/>';
    s += '<text x="968" y="440" font-size="20" font-family="Libre Caslon Display, Georgia, serif" fill="#1E1519">Obok transakcji</text>';
    s += '<text x="968" y="460" font-size="13" fill="#6E6166">wychodzi po zapisie w bazie</text>' + sideSvg + arrows;
    s += '<rect x="16" y="814" width="860" height="100" rx="18" fill="#F3FAF6" stroke="#1F7A4D" stroke-width="1.2"/>';
    s += '<text x="36" y="854" font-size="20" font-family="Libre Caslon Display, Georgia, serif" fill="#1E1519">PostgreSQL</text>';
    s += '<text x="180" y="854" font-size="13" fill="#6E6166">jedna baza, wiele instytucji</text>';
    s += '<text x="36" y="882" font-size="13" fill="#3E5248">Relacje i klucze obce. JSONB tylko tam, gdzie makieta trzyma snapshot: umowa, odbiorcy, oferta, sezon.</text>';
    s += '<line x1="700" y1="216" x2="700" y2="246" stroke="#5A1730" stroke-width="1.8" marker-end="url(#as)"/>' + badge(700, 234, 1);
    s += '<line x1="430" y1="376" x2="430" y2="400" stroke="#5A1730" stroke-width="1.8" marker-end="url(#as)"/>' + badge(430, 388, 2);
    s += '<line x1="430" y1="778" x2="430" y2="808" stroke="#5A1730" stroke-width="1.8" marker-end="url(#as)"/>' + badge(430, 796, 8);
    s += '<path d="M1416 500 H1472 V116 H1408" fill="none" stroke="#5A1730" stroke-width="1.7" stroke-dasharray="5 4" marker-end="url(#as)"/>';
    s += '<text x="1484" y="300" font-size="12" font-weight="600" fill="#5A1730" transform="rotate(90 1484 300)">push, mail, deep link</text>';
    s += '</svg>';
    const flows = [
      ['1', 'Aplikacje → autentykacja.', 'Każde żądanie idzie po HTTPS jako JSON i niesie sesję. Telefon i przeglądarka wołają ten sam kontrakt.'],
      ['2', 'Autentykacja → backend.', 'Hasło, Google klienta albo token zaproszenia. Serwer bierze rolę z członkostwa, nie z ukrytego przycisku.'],
      ['3', 'Backend → worker → aplikacja.', 'Po commit: push, mail, PDF i odświeżenie ICS. Deep link otwiera konkretny ekran, nie listę.'],
      ['4', 'Backend → pliki.', 'Umowa, nuty, zdjęcia i dokument tożsamości. IMSLP zostaje linkiem, nie kopią w magazynie.'],
      ['5', 'Backend ↔ bramka.', 'Opłata za aplikację. Abonament zapisuje się po webhooku paid. Numer karty nie wchodzi do bazy. Rezerwacja występu nie przechodzi przez bramkę.'],
      ['6', 'Backend ↔ Google.', 'OAuth na osobę. Wydarzenia Tutti idą do Google, zajętość wraca i blokuje termin.'],
      ['7', 'Backend → Apple i ICS.', 'Sekretny link i Kalendarz Apple tylko odbierają grafik. Zmiana w Apple nie wraca.'],
      ['8', 'Backend → PostgreSQL.', 'Jeden commit na krok. Drugie kliknięcie nie dubluje oferty, podpisu, publikacji ani płatności.']
    ];
    return '<p style="margin:0;max-width:82ch;line-height:1.55">Jeden obraz systemu. Każdy proces z makiet — obsada, nieobecność, sezon, sala, płatność, kalendarz — idzie tą samą drogą: aplikacja, autentykacja, moduł, baza. Numery na strzałkach są rozpisane pod rysunkiem.</p>'
      + '<div class="archsys">' + s + '</div>'
      + '<ol class="archleg">' + flows.map((f) => '<li><span class="n">' + f[0] + '</span><span><b>' + f[1] + '</b> ' + f[2] + '</span></li>').join('') + '</ol>'
      + note('wn', za + 'Cookie HttpOnly na web i bearer na telefonie nie mają osobnego ekranu wylogowania ze wszystkich urządzeń. Nazwa operatora bramki i dostawcy modelu dla aranżacji nie jest wybrana na makiecie: na rysunku zostaje port, nie vendor.');
  }

  T.allFlows = function () {
    return h2('flowy', 'Wszystkie flow')
      + '<p style="margin:0;max-width:78ch;line-height:1.55">Każdy wdrożony proces telefonu, panelu i backendu. Ramka to stan albo ekran, strzałka to jeden zapis. Kreskowane ramki to późniejszy etap.</p>'
      + '<div class="archkey"><span><i></i><b>zapis w transakcji</b></span><span><i class="d"></i><b>skutek po zapisie</b> · push, mail, webhook bramki</span><span><i style="border-top-color:#C99A6E;border-top-style:dashed"></i>koncepcja z przyszłych modułów</span></div>'
      + '<div class="archflows">'
      + flowFig('Zaproszenie i konto', 'Jedno konto w Tutti. Zaproszenie niesie mail i telefon. Profil dostaje angaż. Brak profilu dostaje zaproszenie do bazy, bez etatu.', [
        { id: 'z', c: 0, r: 0, t: 'Zaproszenie', d: 'mail i telefon' },
        { id: 'k', c: 1, r: 0, t: 'Jedno konto', d: 'e-mail i zgody' },
        { id: 'w', c: 2, r: 0, t: 'Wykonawca', d: 'profil, bez etatu', tone: 'ok' },
        { id: 'b', c: 1, r: 1, t: 'Rola biura', d: 'panel instytucji' },
        { id: 'a', c: 2, r: 1, t: 'Angaż', d: 'gdy jest profil', tone: 'ok' }
      ], [['z', 'k'], ['k', 'w'], ['k', 'b'], ['w', 'a']])
      + flowFig('Nieobecność i urlop', 'Zgłoszenie z telefonu obejmuje koncert i jego próby. Rodzaj i komentarz widzą kadry i osoba zgłaszająca. Inspektor widzi osobę i termin. Urlop wpisują kadry na podane daty.', [
        { id: 'z', c: 0, r: 0, t: 'Zgłoszenie', d: 'blok koncertu' },
        { id: 'g', c: 1, r: 0, t: 'Grafik', d: 'dzień zajęty' },
        { id: 'r', c: 2, r: 0, t: 'Rejestr', d: 'osoba i termin', tone: 'ok' },
        { id: 'a', c: 0, r: 1, t: 'Anulowanie', d: 'po potwierdzeniu', tone: 'stop' },
        { id: 'u', c: 2, r: 1, t: 'Urlop', d: 'wpisują kadry' }
      ], [['z', 'g'], ['g', 'r'], ['z', 'a'], ['u', 'r']])
      + flowFig('Doangaż z braku', 'Telefon i panel zapisują ten sam angaż. SMS tylko otwiera Wiadomości. Propozycje pokazują przyjęcie albo odmowę. Przyjęcie zajmuje miejsce. Oczekujące zaproszenie braku nie zmniejsza.', [
        { id: 'l', c: 0, r: 0, t: 'Brak sekcji', d: 'wymagane minus skład' },
        { id: 'w', c: 1, r: 0, t: 'Wybór osób', d: 'najwyżej tyle, ile brakuje' },
        { id: 's', c: 2, r: 0, t: 'SMS albo mail', d: 'bez potwierdzenia' },
        { id: 'a', c: 3, r: 0, t: 'Przyjęcie', d: 'miejsce zajęte', tone: 'ok' },
        { id: 'x', c: 3, r: 1, t: 'Odmowa', d: 'zostaje na koncercie', tone: 'stop' },
        { id: 'b', c: 2, r: 1, t: 'Baza', d: 'brak profilu, bez angażu' }
      ], [['l', 'w'], ['w', 's'], ['s', 'a'], ['s', 'x'], ['w', 'b']])
      + flowFig('Angaż i umowa', 'Przyjęcie angażu z sekcji od razu tworzy umowę. Plan dnia otwiera przyjęty angaż albo opublikowany skład. Grafik etatu wymaga opublikowanego składu.', [
        { id: 'o', c: 0, r: 0, t: 'Propozycja', d: 'stawka i termin' },
        { id: 'a', c: 1, r: 0, t: 'Przyjęcie', d: 'w aplikacji', tone: 'ok' },
        { id: 'p', c: 2, r: 0, t: 'Umowa', d: 'do akceptacji' },
        { id: 'd', c: 3, r: 0, t: 'Plan dnia', d: 'angaż albo skład', tone: 'ok' },
        { id: 'x', c: 1, r: 1, t: 'Odrzucenie', d: 'miejsce wolne', tone: 'stop' }
      ], [['o', 'a'], ['a', 'p'], ['a', 'd'], ['o', 'x']])
      + flowFig('Sezon i skład', 'Skład idzie szkic, zgłoszony, zatwierdzony, opublikowany. Muzyk gra dopiero po publikacji. Nieopublikowany sezon znika z grafiku telefonu.', [
        { id: 's', c: 0, r: 0, t: 'Szkic', d: 'sezon i skład' },
        { id: 'z', c: 1, r: 0, t: 'Zgłoszony', d: 'kierownik sekcji' },
        { id: 't', c: 2, r: 0, t: 'Zatwierdzony', d: 'inspektor' },
        { id: 'p', c: 3, r: 0, t: 'Opublikowany', d: 'jeden zapis' },
        { id: 'g', c: 4, r: 0, t: 'Grafik', d: 'muzyk gra', tone: 'ok' },
        { id: 'e', c: 1, r: 1, t: 'Szkic składu', d: 'brak publikacji', tone: 'stop' }
      ], [['s', 'z'], ['z', 't'], ['t', 'p'], ['p', 'g'], ['s', 'e']])
      + flowFig('Zmiana w harmonogramie', 'Nowa godzina albo sala niesie różnicę. Powiadomienie otwiera tę próbę, a muzyk zostawia „widzę zmianę”.', [
        { id: 'e', c: 0, r: 0, t: 'Edycja', d: 'godzina albo sala' },
        { id: 'r', c: 1, r: 0, t: 'Różnica', d: 'przed i po' },
        { id: 'n', c: 2, r: 0, t: 'Powiadomienie', d: 'do tej obsady' },
        { id: 'w', c: 3, r: 0, t: 'Widzę zmianę', d: 'potwierdzenie', tone: 'ok' }
      ], [['e', 'r'], ['r', 'n', 1], ['n', 'w']])
      + flowFig('Komunikat', 'Lista odbiorców jest zdjęciem z chwili wysyłki. Późniejsza zmiana obsady jej nie rusza. Obowiązkowy dochodzi mimo wyciszenia czatu.', [
        { id: 't', c: 0, r: 0, t: 'Treść', d: 'zwykły albo obowiązkowy' },
        { id: 's', c: 1, r: 0, t: 'Odbiorcy', d: 'snapshot' },
        { id: 'd', c: 2, r: 0, t: 'Dostarczenie', d: 'push i czat' },
        { id: 'p', c: 3, r: 0, t: 'Potwierdzenie', d: 'kto przeczytał', tone: 'ok' }
      ], [['t', 's'], ['s', 'd', 1], ['d', 'p']])
      + flowFig('Czat', 'Sekcja, wydarzenie i trasa: pisze członek. Orkiestra: pisze biuro, wykonawca tylko czyta.', [
        { id: 's', c: 0, r: 0, t: 'Sekcja i wydarzenie', d: 'albo trasa' },
        { id: 'm', c: 1, r: 0, t: 'Członek pisze', d: 'może wyciszyć', tone: 'ok' },
        { id: 'o', c: 0, r: 1, t: 'Orkiestra', d: 'kanał instytucji' },
        { id: 'b', c: 1, r: 1, t: 'Biuro pisze', d: 'wskazane osoby' },
        { id: 'c', c: 2, r: 1, t: 'Wykonawca czyta', d: 'bez wysyłki', tone: 'stop' }
      ], [['s', 'm'], ['o', 'b'], ['b', 'c']])
      + flowFig('Zapytanie o występ', 'Późniejszy etap. Telefon i panel jeszcze tego nie robią.', [
        { id: 'n', c: 0, r: 0, t: 'Nowe', d: 'termin, bez stawek', tone: 'next' },
        { id: 'a', c: 1, r: 0, t: 'Przyjęte', d: 'manager zespołu', tone: 'next' },
        { id: 'o', c: 2, r: 0, t: 'Oferta', d: 'ważna 7 dni', tone: 'next' },
        { id: 'b', c: 3, r: 0, t: 'Rezerwacja', d: 'bez przedpłaty', tone: 'next' },
        { id: 'e', c: 2, r: 1, t: 'Wygasła', d: 'termin wolny', tone: 'next' },
        { id: 'x', c: 3, r: 1, t: 'Odwołanie', d: 'termin wraca', tone: 'next' }
      ], [['n', 'a'], ['a', 'o'], ['o', 'b', 1], ['o', 'e'], ['b', 'x']])
      + flowFig('Wynajem sali', 'Późniejszy etap. Telefon i panel jeszcze tego nie robią.', [
        { id: 's', c: 0, r: 0, t: 'Szukaj sali', d: 'katalog albo własna', tone: 'next' },
        { id: 'q', c: 1, r: 0, t: 'Zapytanie', d: 'osobne ID', tone: 'next' },
        { id: 'w', c: 2, r: 0, t: 'Właściciel', d: 'nie klient', tone: 'next' },
        { id: 'g', c: 3, r: 0, t: 'Godziny', d: 'nakładanie', tone: 'next' },
        { id: 'h', c: 4, r: 0, t: 'Hold', d: 'wolny termin', tone: 'next' },
        { id: 'r', c: 5, r: 0, t: 'Rezerwacja', d: 'koniec', tone: 'next' },
        { id: 'k', c: 3, r: 1, t: 'Kolizja', d: 'bez zapisu', tone: 'next' }
      ], [['s', 'q'], ['q', 'w'], ['w', 'g'], ['g', 'h'], ['h', 'r'], ['g', 'k']])
      + flowFig('Opłata za aplikację', 'Późniejszy etap. Telefon i panel jeszcze tego nie robią.', [
        { id: 'p', c: 0, r: 0, t: 'Wykonawca', d: '19 zł / miesiąc', tone: 'next' },
        { id: 'f', c: 0, r: 1, t: 'Filharmonia', d: '490 zł / miesiąc', tone: 'next' },
        { id: 'k', c: 0, r: 2, t: 'Organizator', d: '9 zł / miesiąc', tone: 'next' },
        { id: 'b', c: 1, r: 1, t: 'Bramka', d: 'BLIK albo karta', tone: 'next' },
        { id: 'o', c: 2, r: 1, t: 'Opłacone', d: 'status, nie karta', tone: 'next' }
      ], [['p', 'b'], ['f', 'b'], ['k', 'b'], ['b', 'o', 1]])
      + flowFig('Kalendarze', 'Sekretny link ICS oddaje grafik osoby. Logowanie Google jest osobne. Synchronizacji Google Calendar nie ma.', [
        { id: 't', c: 0, r: 0, t: 'Wydarzenia Tutti', d: 'grafik osoby' },
        { id: 'a', c: 1, r: 0, t: 'ICS', d: 'tylko odbiór', tone: 'ok' },
        { id: 'g', c: 1, r: 1, t: 'Google Calendar', d: 'późniejszy etap', tone: 'next' }
      ], [['t', 'a', 1], ['t', 'g']])
      + flowFig('Rynek pracy', 'Późniejszy etap. Telefon i panel jeszcze tego nie robią.', [
        { id: 'o', c: 0, r: 0, t: 'Ogłoszenie', d: 'instrument, miasto', tone: 'next' },
        { id: 'z', c: 1, r: 0, t: 'Zgłoszenie', d: 'profil wykonawcy', tone: 'next' },
        { id: 'b', c: 2, r: 0, t: 'Baza', d: 'status zgłoszenia', tone: 'next' }
      ], [['o', 'z'], ['z', 'b']])
      + flowFig('Technika i scena', 'Późniejszy etap. Telefon i panel jeszcze tego nie robią.', [
        { id: 'r', c: 0, r: 0, t: 'Rider', d: 'kierownik brygady', tone: 'next' },
        { id: 's', c: 1, r: 0, t: 'Scena gotowa', d: 'trwały zapis', tone: 'next' },
        { id: 'p', c: 2, r: 0, t: 'Pulpit', d: 'zadanie techniki', tone: 'next' },
        { id: 'u', c: 0, r: 1, t: 'Usterka', d: 'zgłoszenie', tone: 'next' },
        { id: 'd', c: 1, r: 1, t: 'Zadanie done', d: 'znika z kolejki', tone: 'next' }
      ], [['r', 's'], ['s', 'p', 1], ['u', 'd']])
      + flowFig('Kosztorys trasy', 'Późniejszy etap. Diety i koszty są wyłączone do osobnej decyzji.', [
        { id: 'p', c: 0, r: 0, t: 'Pozycje', d: 'suma trasy', tone: 'next' },
        { id: 'w', c: 1, r: 0, t: 'Wersja', d: 'do recenzji', tone: 'next' },
        { id: 'a', c: 2, r: 0, t: 'Akceptacja', d: 'tylko dyrekcja', tone: 'next' },
        { id: 'k', c: 1, r: 1, t: 'Korekta', d: 'wraca do inspektora', tone: 'next' }
      ], [['p', 'w'], ['w', 'a'], ['w', 'k']])
      + flowFig('Własny job', 'Późniejszy etap. Telefon jeszcze tego nie robi.', [
        { id: 'j', c: 0, r: 0, t: 'Ślub albo gala', d: 'poza instytucją', tone: 'next' },
        { id: 'w', c: 1, r: 0, t: 'Tylko właściciel', d: 'stawka i miejsce', tone: 'next' },
        { id: 'd', c: 2, r: 0, t: 'Dzień zajęty', d: 'widać w grafiku', tone: 'next' }
      ], [['j', 'w'], ['w', 'd']])
      + flowFig('Aranżacja na skład', 'Moduł z przyszłych ekranów. Partie schodzą do nut i mogą wejść do oferty zespołu.', [
        { id: 's', c: 0, r: 0, t: 'Skład kameralny', d: 'albo liczniki', tone: 'next' },
        { id: 'g', c: 1, r: 0, t: 'Generuj partie', d: 'port, bez vendora', tone: 'next' },
        { id: 'n', c: 2, r: 0, t: 'Nuty i oferta', d: 'plik partii', tone: 'next' }
      ], [['s', 'g'], ['g', 'n', 1]])
      + '</div>';
  };
  T.V.architektura = function () {
    const entities = [
      ['Konto', 'E-mail, hasło, logowanie Google u klienta, zgody, urządzenia push.', 'Start, mail, ustawienia, klient'],
      ['Osoba', 'Imię, miasto, instrumenty, bio, wykształcenie, zdjęcia, linki YouTube, status weryfikacji.', 'Profil, wizytówka, baza, rynek pracy'],
      ['Instytucja', 'Filharmonia, dom kultury, klub albo zespół (Aurora). Jedno konto zarządcy należy do instytucji.', 'Panel, sala, manager'],
      ['Członkostwo', 'Kategoria (wykonawca, biuro, technika), typ, etat albo gość, sekcja, rola biura, pulpit.', 'Składy, administracja, zaproszenie'],
      ['Zaproszenie', 'Adres, rola, kanał mail albo push, token. Istniejące konto dołącza instytucję, nowe zakłada hasło.', 'Start, baza, zaproszenie do biura'],
      ['Sekcja', 'Nazwa i stan etatowy (np. 14/16). Zasila czat sekcji.', 'Składy, obsada'],
      ['Sezon i program', 'Szkic 2027/28, utwory, dyrygent. Publikacja robi snapshot składu.', 'Planowanie, grafik'],
      ['Wydarzenie', 'Rodzaj, data i godziny, sala, strój, nuty, potwierdzenie obecności, zmiana z różnicą.', 'Grafik, harmonogram'],
      ['Trasa', 'Odcinki: próby, koncerty, powrót. Wyjazd, hotel, przerwa, punkty godzinowe.', 'Trasa, harmonogram'],
      ['Obsada', 'Wymagana liczba na sekcję i przypisanie osoby. Źródło: etat albo angaż.', 'Obsada, sekcja'],
      ['Nieobecność', 'Zakres dat, rodzaj, komentarz, status. Rodzaj widzą tylko kadry.', 'Nieobecności, urlopy'],
      ['Doangaż z braku', 'Inspektor wybiera osoby w Składach. SMS otwiera Wiadomości i nie tworzy potwierdzenia wysłania. Osoba z kontem dostaje zaproszenie w Tutti. Propozycje pokazują przyjęcie albo odmowę.', 'Składy, Szukaj, Propozycje'],
      ['Oferta angażu', 'Osoba, wydarzenia jednego programu i jednego zakresu trasy, stawka, termin, status.', 'Obsada, angaż'],
      ['Umowa', 'Szablon, snapshot treści, checkbox podpisu tej oferty, PDF.', 'Angaż, administracja'],
      ['Dostęp czasowy', 'Gość po signed widzi grafik, czat, nuty i trasę do końca dnia po ostatnim koncercie.', 'Grafik, trasa'],
      ['Kanał czatu', 'Sekcja, orkiestra (tylko odczyt dla wykonawcy), wydarzenie, trasa, DM, grupa. Wyciszenie.', 'Czat'],
      ['Komunikat', 'Treść, obowiązkowość, snapshot odbiorców, potwierdzenia, przypomnienie.', 'Komunikaty, czat'],
      ['Powiadomienie', 'Tytuł, treść, głęboki link do konkretnego ekranu.', 'Dzwonek, push'],
      ['Zadanie biura', 'Kolejka pulpitu: umowa, zgłoszenie, technika, kosztorys. Zamyka się akcją, nie ręcznie.', 'Pulpit'],
      ['Historia', 'Kto, kiedy, obiekt, różnica.', 'Administracja'],
      ['Sala', 'Opis, pojemność, technika, zdjęcia. Własna albo przejęta z katalogu.', 'Sale, zarządca'],
      ['Kalendarz sali', 'Dzień i godziny: wolne, hold, wynajem. Kolizja blokuje zapis.', 'Zarządca, klient'],
      ['Zapytanie o salę', 'Osobne ID, kanał, status new → acc → offer → booked.', 'Klient, zarządca'],
      ['Zapytanie do zespołu', 'Termin, godziny, km, pakiet, dodatki. Snapshot oferty. Ten sam automat stanów.', 'Klient, manager'],
      ['Własny job', 'Ślub albo gala wykonawcy, poza instytucją. Widzi tylko właściciel.', 'Moje joby'],
      ['Ogłoszenie', 'Instytucja publikuje, wykonawca zgłasza profil.', 'Rynek pracy, baza'],
      ['Rider i scena', 'Rider brygady, „scena gotowa”, zgłoszenie problemu zamykające zadanie.', 'Technika, wydarzenie'],
      ['Kosztorys', 'Pozycje, suma, wersje, akceptacja dyrekcji, odesłanie do inspektora.', 'Diety i koszty'],
      ['Aranżacja', 'Utwór na skład albo na liczniki instrumentów. Partie trafiają do nut i oferty.', 'Przyszłe moduły'],
      ['Rezerwacja terminu', 'Przyjęcie oferty blokuje dzień. Oferta wygasa po 7 dniach. Odwołanie zwalnia termin. Bez przedpłaty.', 'Oferta klienta, panel zespołu'],
      ['Opłata za aplikację', 'Abonament: filharmonia 490 zł pokrywa etat, biuro i technikę. Gość i wykonawca spoza etatu 19 zł. Organizator 9 zł. Założenie: kwoty. Faktura brutto na NIP płatnika.', 'Telefon wykonawcy, panel Administracja, konto klienta'],
      ['Połączenie kalendarza', 'Google dwukierunkowo. Apple i sekretny link tylko z Tutti na zewnątrz.', 'Grafik, arkusz kalendarza']
    ];

    const actions = [
      ['Wejście', 'Rejestracja, logowanie, przyjęcie zaproszenia wykonawcy albo pracownika biura, zgody, włączenie push.'],
      ['Grafik', 'Lista i kalendarz, filtr wydarzeń osoby, potwierdzenie obecności, „widzę zmianę”, sekretny link ICS, Kalendarz Apple w jedną stronę, Kalendarz Google w obie strony.'],
      ['Angaż', 'Przyjęcie, odrzucenie, przejście do podpisu, podpis powiązany z ID oferty, pobranie PDF.'],
      ['Nieobecność', 'Zakres dat, rodzaj, podgląd skutków w grafiku, anulowanie po potwierdzeniu. Kadry wpisują urlop.'],
      ['Czat', 'Lista kanałów członka, wiadomość, wyciszenie. Orkiestra: zapis tylko biuro i wskazane tożsamości.'],
      ['Obsada', 'Wybór wydarzenia i sekcji, zaznaczenie terminów w jednym zakresie, stawka, wysyłka, przypomnienie, umowa.'],
      ['Sezon', 'Dobór składu, przyjęcie niepustego lineupu na każdy koncert, publikacja snapshotu.'],
      ['Harmonogram', 'Edycja godziny i sali z różnicą, powiadomienie obsady, edycja odcinków trasy.'],
      ['Sale', 'Edycja karty, publikacja, dni kalendarza — tylko właściciel. Akceptacja wynajmu przed zapisem kolizji.'],
      ['Klient', 'Filtr wykonawcy albo sali, profil, zapytanie bez stawek z góry, akceptacja oferty własnego kanału. Przyjęcie rezerwuje termin bez płatności.'],
      ['Manager', 'Skrzynka, przyjęcie zapytania, pakiet i dodatki, wysyłka oferty, kalendarz zespołu.'],
      ['Technika', 'Rider, potwierdzenie sceny, zgłoszenie usterki.']
    ];

    const hidden = [
      ['Autoryzacja', 'Każdy ekran ma rolę. Serwer powtarza regułę handlera: członkostwo, właściciel sali, kanał zapytania, status oferty. Tożsamość nie jest wyborem z listy.'],
      ['Wielodostępność', 'Jedna osoba ma wiele członkostw: etat w filharmonii, gość na trasie, manager zespołu. Konto jest globalne, dane instytucji nie.'],
      ['Powiadomienia', 'Push i mail z linkiem. Obowiązkowy komunikat i zmiana grafiku idą mimo wyciszenia czatu. Deep link otwiera rekord, nie listę.'],
      ['Pliki', 'PDF nut, umowa, dokumenty weryfikacji. Nuty: partia sekcji, partytura dyrygenta, scenariusz konferansjera. IMSLP to link zewnętrzny, nie kopia.'],
      ['Kalendarz', 'Google jest dwukierunkowy: wydarzenia Tutti idą do Google, zajętość z Google wraca i blokuje termin. Apple oraz sekretny link ICS są tylko odbiorem grafiku.'],
      ['Prywatność', 'Rodzaj i komentarz nieobecności tylko dla kadr. Dokument tożsamości tylko dla weryfikacji. Job prywatny tylko dla właściciela.'],
      ['Spójność stanów', 'Oferta: sent → acc → sign → signed. Zapytanie: new → acc → offer → booked. acc i sign obsadzają miejsce; nuty, czat, wydarzenie i trasa wymagają aktywnego signed.'],
      ['Idempotencja', 'Drugie przyjęcie oferty, drugi podpis i druga publikacja sezonu nie dublują skutków.'],
      ['Audyt', 'Historia zmian jest widoczna w administracji. Zapis przy mutacji harmonogramu, obsady, nieobecności, sezonu.'],
      ['Płatności', 'Tylko abonament aplikacji. Filharmonia pokrywa etat, biuro i technikę. Gość, wykonawca spoza etatu i organizator płacą za własne konto. BLIK albo karta. Numer karty i kod BLIK nie wracają do Tutti. Rezerwacja występu nie jest płatnością.']
    ];

    const schema = [
      ['users', 'id uuid, email citext unique, password_hash text null, google_sub text null, status', '—'],
      ['people', 'id, user_id null, display_name, city, bio, instruments text[], education, verification', 'user_id → users'],
      ['person_assets', 'kind photo|youtube|id_doc|diploma|reference, url, visibility public|restricted', 'person_id → people'],
      ['institutions', 'name, city, kind orchestra|venue|ensemble', '—'],
      ['memberships', 'category, type, employment etat|guest|staff, role_key null, status, desk', 'person_id, institution_id, section_id'],
      ['sections', 'code, name, target_count int', 'institution_id'],
      ['invitations', 'email, kind, role_key, token_hash, channel mail|push, status, expires_at', 'institution_id, section_id'],
      ['consents', 'key, granted bool, granted_at', 'user_id'],
      ['push_devices', 'platform, token', 'user_id'],
      ['seasons', 'name, status draft|published, published_at', 'institution_id'],
      ['programmes', 'code, title, conductor_name', 'institution_id, season_id null'],
      ['works / score_files', 'composer, title, source library|imslp|ai; part_key, storage_key, version', 'programme_id → work → file'],
      ['events', 'kind, title, starts_at, ends_at, meet_at, dress_code, confirm_required', 'programme_id, tour_id, hall_id'],
      ['event_revisions + acks', 'before jsonb, after jsonb, reason, notify; acked_at', 'event_id, person_id'],
      ['tours / tour_legs', 'name, access_until date; depart, hotel, check-in, pause jsonb, marks jsonb', 'tour_id, event_id null'],
      ['cast_needs', 'needed int', 'PK (event_id, section_id)'],
      ['assignments', 'source roster|engagement, status, desk', 'event_id, person_id unique, offer_id null'],
      ['absences', 'type, starts_on, ends_on date, comment, status', 'person_id, institution_id'],
      ['substitute_requests', 'status open|accepted|rejected', 'event_id, section_id, requested_by'],
      ['offers', 'rate_cents, currency, status, due_on, reason, template_snapshot jsonb', 'person_id, institution_id, section_id'],
      ['offer_events', '—', 'PK (offer_id, event_id)'],
      ['contracts', 'body_snapshot, signed_at, pdf_key', 'offer_id unique'],
      ['access_grants', 'active_from, active_until date', 'person_id, offer_id, institution_id'],
      ['channels / members / messages', 'kind, read_only; muted, last_read_at; body, created_at', 'institution_id, ref'],
      ['announcements / receipts', 'title, body, mandatory, audience jsonb', 'author membership; person_id'],
      ['notifications', 'title, body, href, read_at', 'person_id'],
      ['tasks', 'assignee_role, title, status, ref_type, ref_id', 'institution_id'],
      ['audit_log', 'actor, object_type, object_id, summary, diff, at', 'institution_id'],
      ['halls', 'name, capacity, address, tech jsonb, source owned|catalog, external bool', 'operator institution_id'],
      ['hall_holds', 'starts_at, ends_at, status hold|booked', 'hall_id, inquiry_id null'],
      ['venue_inquiries', 'channel, status, request jsonb, offer jsonb', 'hall_id, client user_id'],
      ['gig_inquiries', 'channel web|mobile, status, request jsonb, offer_snapshot jsonb', 'ensemble institution_id, client user_id'],
      ['availability_blocks', 'starts_on, ends_on, reason', 'person_id albo ensemble'],
      ['private_gigs', 'title, starts_at, place, rate_cents', 'owner person_id'],
      ['job_posts / applications', 'title, instrument, city, when_text, body; status', 'institution_id; person_id'],
      ['season_events / lineups', 'concert_on, title; person_id', 'season_id; snapshot przy publikacji'],
      ['riders / stage_ready / tech_issues', 'payload jsonb; ready_at; body, status', 'event_id'],
      ['cost_sheets / lines', 'status, version; label, amount_cents', 'tour_id albo event_id'],
      ['calendar_feeds', 'token_hash, rotated_at, direction outbound', 'person_id · ICS i Apple'],
      ['calendar_links', 'provider google, account_email, two_way bool, sync_cursor, last_sync_at', 'person_id unique'],
      ['external_busy', 'starts_at, ends_at, title, external_id', 'calendar_link_id · blokuje personBusy'],
      ['payments', 'purpose app_fee, payer person|institution|client, amount_cents, method blik|card, status, provider_ref, nip', 'jeden aktywny app_fee na płatnika; etat pokrywa institution'],
      ['arrangements', 'piece, line preset|custom, counts jsonb, status, score_file_id', 'ensemble, inquiry_id null']
    ];

    const endpoints = [
      ['POST', '/v1/auth/register', 'Konto wykonawcy albo klienta. Zgody wymagane osobno od opcjonalnych.'],
      ['POST', '/v1/auth/login', 'E-mail i hasło. Zwraca sesję i listę członkostw.'],
      ['POST', '/v1/auth/google', 'Logowanie klienta kontem Google. Widoczne jako intencja na serwisie klienta.'],
      ['POST', '/v1/invitations/{token}/accept', 'Jedno konto. Wykonawca albo rola biura, zgodnie z kind zaproszenia. Link wygasa po 14 dniach.'],
      ['GET', '/v1/me/schedule', 'Wydarzenia, w których osoba gra albo ma aktywny signed. Gość po active_until dostaje pustą listę.'],
      ['POST', '/v1/events/{id}/ack', '„Widzę zmianę” albo potwierdzenie obecności. Tylko osoba z obsady.'],
      ['GET', '/v1/me/calendar.ics', 'Sekretny token, tylko odbiór. Wydarzenia osoby, aktualizacja po zmianie godziny.'],
      ['POST', '/v1/me/calendars/google', 'Start OAuth. Po zgodzie link jest two_way. Tutti wypycha wydarzenia, Google oddaje zajętość.'],
      ['POST', '/v1/me/calendars/google/disconnect', 'Kasuje link i external_busy tej osoby.'],
      ['POST', '/v1/inquiries/{id}/book', 'Przyjęcie oferty zapisuje rezerwację bez płatności. Oferta wygasa po 7 dniach. Odwołanie zwalnia termin.'],
      ['POST', '/v1/billing/app', 'Abonament konta. Body: payer person|institution|client i method. Drugi raz w tym okresie nie pobiera.'],
      ['POST', '/v1/absences', 'Zgłoszenie. Walidacja etatu, dat i rodzaju. Skutek liczony po stronie serwera.'],
      ['POST', '/v1/offers', 'Body: person, eventIds, section, rate. Odrzuca mieszany program albo trasę. Bez zapisu częściowego.'],
      ['POST', '/v1/offers/{id}/accept', 'sent → acc. Drugi raz 200 bez nowego skutku. Inny stan: 409.'],
      ['POST', '/v1/offers/{id}/contract', 'acc → sign. Snapshot szablonu. Zadanie kadr się zamyka albo powstaje.'],
      ['POST', '/v1/offers/{id}/sign', 'Wymaga sign i checkboxa tej oferty. Tworzy PDF, assignment i access_grant.'],
      ['GET', '/v1/channels/{id}/messages', 'Tylko członek. Zapis odrzucony, gdy read_only i autor nie jest biurem.'],
      ['POST', '/v1/announcements', 'Zapisuje audience snapshot. Późniejsza zmiana obsady nie rusza listy odbiorców.'],
      ['POST', '/v1/seasons/{id}/publish', 'Każde wydarzenie ma niepusty lineup. Tworzy wydarzenia cyklu i snapshot.'],
      ['PATCH', '/v1/halls/{id}', '403, gdy operator sesji nie jest właścicielem.'],
      ['POST', '/v1/halls/{id}/holds', 'Sprawdza nakładanie godzin. Kolizja nie wchodzi do kalendarza przed akceptacją.'],
      ['POST', '/v1/inquiries/{id}/accept', 'Pilnuje zespołu albo sali, kanału i dozwolonego stanu. Rezerwację można odwołać: status off zwalnia termin.'],
      ['POST', '/v1/events/{id}/stage-ready', 'Trwały rekord, nie flaga sesji.'],
      ['POST', '/v1/cost-sheets/{id}/approve', 'Tylko rola dyrekcji. Nowa wersja zamyka poprzedni review.']
    ];

    const flow = [
      ['Odczyt ekranu', 'GET wydarzenia z cast_needs, assignments, absences nachodzącymi na datę i offers w locie. Luka = needed − aktywne przypisania − osoby z przyjętą nieobecnością.'],
      ['Kontekst z telefonu', '„Uzupełnij obsadę” niesie eventId i sectionId. Serwer nie ufa filtrom z klienta: sprawdza, że wydarzenie należy do instytucji sesji.'],
      ['Dobór osoby', 'Baza: membership gościa albo osoby spoza etatu, weryfikacja, brak kolizji (nieobecność, prywatny job, inny angaż). Brak konta nie blokuje oferty: kanał schodzi na mail.'],
      ['Zakres', 'Klient przysyła listę eventIds. Serwer bierze pierwsze wydarzenie jako kotwicę i wymaga tego samego programme_id i tego samego tour_id (oba puste albo równe). Inaczej 422 i zero wierszy.'],
      ['Zapis oferty', 'Jedna transakcja: offers + offer_events + notification albo kolejka maila + audit. Status sent. Stawka tylko na ofercie, nie w cenniku osoby.'],
      ['Odpowiedź w aplikacji', 'Accept tworzy assignment ze statusem planned i źródłem engagement. Decline zwalnia. Sign buduje umowę z template_snapshot, nie z bieżącego edytora szablonu.'],
      ['Podpis', 'Sprawdza offerId z checkboxa. Status signed, PDF do object storage, access_grant.active_until = dzień po ostatnim wydarzeniu oferty, zadanie „przygotuj umowę” → done, powiadomienie kadr.'],
      ['Skutek obok', 'Grafik gościa, czat wydarzenia, nuty partii i trasa czytają ten sam predykat: signed i data ≤ active_until. Etat omija grant. acc i sign pokazują się w obsadzie, ale nie otwierają tych drzwi.']
    ];

    const tab = (T.S.ui && T.S.ui.archTab) === 'diagram' ? 'diagram' : 'opis';
    const tabs = '<div class="tabs" role="tablist" aria-label="Części architektury">' + [['opis', 'Opis'], ['diagram', 'Diagram systemu']].map((t) => '<button type="button" role="tab" id="arch-tab-' + t[0] + '" aria-selected="' + (tab === t[0]) + '" aria-controls="arch-panel-' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '" data-a="archTab" data-v="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>';
    const head = '<section class="sec" style="padding-top:36px"><div class="wrap" style="display:flex;flex-direction:column;gap:22px;max-width:' + (tab === 'diagram' ? '1540px' : '1180px') + ';padding-bottom:64px">'
      + '<div><span class="b v">Backend i baza</span><h1 class="serif" style="margin:10px 0 0;font-size:clamp(34px,4vw,48px)">Architektura systemu</h1>'
      + '<p class="mut" style="margin:8px 0 0;max-width:78ch">Odczyt makiet Tutti: aplikacja wykonawcy, panel biura, serwis klienta, konto zarządcy sali i panel managera zespołu. Poniżej tylko to, co ekrany wymuszają, plus założenia oznaczone wprost.</p></div>'
      + tabs;
    if (tab === 'diagram') return head + '<div id="arch-panel-diagram" role="tabpanel" aria-labelledby="arch-tab-diagram" style="display:flex;flex-direction:column;gap:16px">' + systemDiagram() + '</div></div></section>';
    return head + '<div id="arch-panel-opis" role="tabpanel" aria-labelledby="arch-tab-opis" style="display:flex;flex-direction:column;gap:22px">'
      + '<div style="display:flex;gap:6px;flex-wrap:wrap">' + jump('analiza', '1. Analiza') + jump('baza', '2. Baza') + jump('api', '3. Architektura i API') + jump('przeplyw', 'Przepływ obsady') + '</div>'
      + note('v', '<b>Skala.</b> ' + za + 'Makiety nie podają liczby użytkowników. Projekt jest na MVP: około 50 instytucji i 1 000 aktywnych kont, sezon z setkami wydarzeń, katalog sal z wielu miast. Model jest wielodostępny od pierwszej migracji. To nie jest układ enterprise: jeden region, jedna baza, bez osobnego SLA.')
      + note('', '<b>Stos.</b> React Native na telefonie wykonawcy, inspektora i techniki. React na panel biura, serwis klienta i konto zarządcy — jedna aplikacja web, trzy powłoki, wspólne wywołania API. Rdzeń: TypeScript, NestJS, PostgreSQL, Redis, worker kolejek, magazyn plików zgodny z S3. Wyszukiwanie sal i ludzi: Postgres (FTS i pg_trgm), bez osobnego silnika.')

      + h2('analiza', 'Krok 1. Analiza funkcjonalna')
      + '<h3 style="margin:0;font-size:18px">Encje</h3>'
      + table(['Encja', 'Co trzyma', 'Gdzie widać'], entities)
      + '<h3 style="margin:0;font-size:18px">Akcje użytkownika</h3>'
      + table(['Obszar', 'Akcje z makiet'], actions)
      + '<h3 style="margin:0;font-size:18px">Wymagania spoza etykiety przycisku</h3>'
      + table(['Temat', 'Wniosek'], hidden)
      + note('wn', '<b>Poza zakresem.</b> ' + za + 'Czat wideo i księgowanie diet jako moduł finansowy. Diety są flagą wyłączoną w tej wersji makiet; kosztorys trasy zostaje, bo ekran akceptacji jest narysowany. Dostawca modelu dla aranżacji AI nie jest wskazany — zostawiam port „generuj partie”, nie wybór vendora. Nazwa operatora bramki też nie jest na ekranie: zostaje port „płatność”, nie wybór vendora.')

      + h2('baza', 'Krok 2. Baza danych')
      + note('ok', '<b>PostgreSQL, nie dokumentowa baza.</b> Reguły makiet są relacyjne i transakcyjne: oferta nie może mieszać trasy z sezonem lokalnym, podpis tworzy obsadę i dostęp albo nic, zapytanie nie cofa się z booked, sala ma jednego operatora. Klucze obce, unikalność (event, person), zakresy dat i blokady nakładania godzin są naturalne w SQL. JSONB zostaje tam, gdzie makieta i tak robi snapshot: szablon umowy, odbiorcy komunikatu, pakiet oferty, publikacja sezonu. Osobna baza dokumentów rozbiłaby te zapisy na dwa commity.')
      + table(['Tabela', 'Kluczowe pola', 'Relacja'], schema)
      + '<div class="dec">'
      + '<div><span class="k">1</span><p><b>Konto a osoba a członkostwo.</b> User loguje się raz. Person jest profilem publicznym i kadrowym. Membership mówi, w której instytucji, w jakiej sekcji i z jaką rolą. Zaproszenie biurowe nie tworzy drugiego onboardingu wykonawcy: kind=office ustawia role_key i powłokę panelu.</p></div>'
      + '<div><span class="k">2</span><p><b>Czas.</b> Wydarzenia mają starts_at i ends_at w timestamptz. Nieobecności i dostępność mają daty. Porównanie „dzień numer 12” między grudniem a czerwcem nie istnieje. Kolizja sali to nakładanie przedziałów, nie cały dzień.</p></div>'
      + '<div><span class="k">3</span><p><b>Snapshoty.</b> offer.template_snapshot, announcement.audience, gig_inquiry.offer_snapshot, season published copy. Odczyt historii nie liczy się z bieżącego formularza ani z dzisiejszej obsady.</p></div>'
      + '<div><span class="k">4</span><p><b>Indeksy.</b> memberships(institution_id, person_id), events(institution_id, starts_at), assignments(event_id), absences(person_id, starts_on, ends_on), offers(person_id, status), hall_holds(hall_id, starts_at), gig_inquiries(ensemble_id, status). Wyszukiwarka: GIN po mieście, typie i instrumentach.</p></div>'
      + '</div>'

      + h2('api', 'Krok 3. Architektura i API')
      + '<p style="margin:0;max-width:78ch;line-height:1.55">Monolit modularny. Jedna usługa HTTP, moduły z własnymi tabelami i fasadą, jedna transakcja na przypadek użycia. Mikroserwisy na tym etapie rozcięłyby podpis angażu między obsadę, plik PDF i powiadomienie. Kolejka jest obok, nie zamiast transakcji: po commicie worker wysyła push, mail, składa PDF i odświeża ICS.</p>'
      + table(['Moduł', 'Odpowiedzialność', 'Nie robi'], [
        ['Identity', 'Sesja, zaproszenia, zgody, urządzenia.', 'Nie nadaje ról artystycznych.'],
        ['Institution', 'Członkostwa, sekcje, role biura, uprawnienia ekranów.', 'Nie trzyma grafiku.'],
        ['Schedule', 'Sezon, program, wydarzenie, trasa, rewizje, potwierdzenia.', 'Nie wysyła oferty.'],
        ['Casting', 'Luki, oferty, umowy, przypisania, grant dostępu.', 'Nie redaguje szablonu w locie przy podpisie.'],
        ['Absence', 'Wnioski, urlopy kadr, widoczność rodzaju.', 'Nie publikuje diagnozy inspektorowi.'],
        ['Comms', 'Kanały, ogłoszenia, powiadomienia, mute.', 'Nie liczy odbiorców przy każdym odczycie.'],
        ['Venue', 'Karta, właściciel, hold, zapytanie o salę.', 'Nie miesza konta najemcy z operatorem.'],
        ['Marketplace', 'Wizytówka, ogłoszenia, joby, zapytania zespołu, aranżacje.', 'Nie ustala stawki „od” w wyszukiwarce.'],
        ['Tech', 'Rider, scena gotowa, usterka → zadanie.', 'Nie trzyma stanu w sesji UI.'],
        ['Costs', 'Arkusz, wersja, akceptacja dyrekcji.', 'Nie księguje płatności.']
      ])
      + note('', '<b>Aplikacje klienckie.</b> RN: grafik, czat, angaż, technika, skrót inspektora. React: /panel, /organizator, /sale, /zespol. Ten sam kontrakt JSON. Uprawnienie liczy serwer z członkostwa; ukrycie przycisku w UI jest tylko wygodą.')
      + '<h3 style="margin:0;font-size:18px">Endpointy, które niosą reguły makiet</h3>'
      + '<p class="mut" style="margin:0">CRUD list pomijam. Ścieżki są zasobowe, błędy domenowe to 403, 409 (zły stan) i 422 (zła lista wydarzeń).</p>'
      + table(['Metoda', 'Ścieżka', 'Opis'], endpoints)
      + note('', '<b>Bramka i Google.</b> Bramka obsługuje tylko abonament aplikacji. Filharmonia pokrywa etat, biuro i technikę; gość i organizator płacą za własne konto. Dane instrumentu płatniczego nie wchodzą do Postgresa. Rezerwacja występu powstaje przy przyjęciu oferty i da się ją odwołać. Google: OAuth na osobę, wypchnięcie wydarzeń Tutti i odbiór zajętości do external_busy. Gdy zajętość nachodzi na dzień obsady, pulpit dostaje sprawę. Apple i ICS nie mają kanału zwrotnego.')
      + note('wn', za + 'Sesja: ciasteczko HttpOnly na web, bearer na React Native. Odświeżanie i wylogowanie ze wszystkich urządzeń nie mają ekranu — standard konta, nie funkcja z makiety. Katalog venue-scout wchodzi jobem importu do halls.source=catalog, nie zapytaniem synchronicznym przy każdym wyszukaniu. Nazwa operatora płatności nie jest wybrana na makiecie.')

      + h2('przeplyw', 'Najbardziej złożony ekran: obsada i angaż')
      + '<p style="margin:0;max-width:78ch;line-height:1.55">Panel „Obsada i angaże” spina nieobecność, lukę sekcji, ofertę, umowę i telefon wykonawcy. Sezon i kalendarz sali są szerokie, ale nie spinają tylu automatów stanów naraz.</p>'
      + '<div class="dec">' + flow.map((x, i) => '<div><span class="k">' + (i + 1) + '</span><p><b>' + x[0] + '.</b> ' + x[1] + '</p></div>').join('') + '</div>'
      + note('ok', '<b>Jedna transakcja na krok.</b> Accept, contract i sign commitują wiersze domenowe albo zwracają błąd i nie zostawiają powiadomienia. Mail i push wychodzą z outboxa po commit. Dzięki temu drugi klik „Przyjmij” i mieszane ID trasy nie zostawiają śladu — tak jak w regułach mockupu.')
      + '<p class="mut" style="margin:0;font-size:13px">Źródło: ekrany w tym mockupie (grafik, angaż, obsada, sezon, sale, klient, manager, technika, koszty). Instytucje i osoby na makietach są fikcyjne.</p>'
      + '</div></div></section>';
  };
})();
