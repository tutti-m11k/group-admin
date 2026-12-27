/* Cross-role scenarios: phone and panel side by side, step by step. */
(function () {
  const T = window.T, D = T.D, ic = T.ic;
  D.PERS.ewa = { id: 'ewa.baran', n: 'Ewa Baran', role: 'Skrzypce II · zastępca kierownika · pulpit 1', sec: 'sk2', etat: true, label: 'Wykonawca z etatu', hidden: true };

  const find = {
    abs: () => T.S.abs.find((a) => a.sc === 'nb'),
    off: () => T.S.offers.find((o) => o.sc === 'nb'),
    news: () => T.S.news.find((k) => k.sc === 'km'),
    br: () => T.S.offers.find((o) => o.sc === 'br')
  };
  const BR = { who: 'aleksandra.sadowska', ev: 'e9', sec: 'sk2' };
  const dropBr = () => { T.S.offers = T.S.offers.filter((o) => o.sc !== 'br'); T.S.mo = null; };
  const ensureBr = (st) => {
    let o = find.br();
    if (!o) { o = T.sendOffer({ who: BR.who, ev: BR.ev, sec: BR.sec, evs: [BR.ev], rate: '1100', due: '12 gru', tpl: 'u1', why: 'brak w obsadzie' }, 'Piotr Wrona (telefon)'); o.sc = 'br'; }
    if (st) o.st = st;
    return o;
  };
  const brPanel = () => { T.S.p.o = Object.assign(T.S.p.o, { ev: BR.ev, fill: BR.sec, tab: 'event', offer: null }); };
  const drop = () => {
    const S = T.S;
    S.abs = S.abs.filter((a) => a.sc !== 'nb');
    S.offers = S.offers.filter((o) => o.sc !== 'nb');
    S.notif = S.notif.filter((n) => !n.sc);
  };
  const ensureAbs = (st) => {
    let a = find.abs();
    if (!a) { a = { id: 'sc-eb', sc: 'nb', who: 'ewa.baran', sec: 'sk2', type: 'Zwolnienie lekarskie', f: 10, t: 13, com: 'Zwolnienie od lekarza, kopia u kadr.', st: 'zgl', at: 'dziś ' + D.NOW, isNew: true }; T.S.abs.push(a); }
    if (st) { a.st = st; if (st === 'ok') a.isNew = false; }
    return a;
  };
  const ensureOff = (st) => {
    ensureAbs('ok');
    let o = find.off();
    if (!o) { o = { id: 'sc-tj', sc: 'nb', who: 'tomasz.jaworek', evs: ['e2', 'e3', 'e4'], sec: 'sk2', rate: 2300, st: 'sent', sent: 'dziś', due: '10 gru', tpl: 'u1', why: 'nieobecność' }; T.S.offers.push(o); }
    if (st) o.st = st;
    return o;
  };
  const ensureNews = () => {
    let k = find.news();
    if (!k) { k = { id: 'sc-km', sc: 'km', from: 'Piotr Wrona', fromR: 'inspektor orkiestry', date: 'dziś ' + D.NOW, title: 'Wrocław: autokar spod hotelu Demo', body: 'Autokar odjeżdża spod hotelu Demo przy ul. Kolejowej 3, a nie spod wejścia służbowego. Zbiórka bez zmian, o 12:00.', mand: true, to: 'Obsada wyjazdu do Wrocławia', n: 58, read: 0, readBy: {} }; T.S.news.unshift(k); }
    return k;
  };
  const ch8 = () => { const e = T.ev('e8b'); return e && e.sc === 'zm'; };
  const resetE8b = () => { const e = T.ev('e8b'), o = D.EVENTS.find((x) => x.id === 'e8b'); Object.keys(e).forEach((k) => delete e[k]); Object.assign(e, JSON.parse(JSON.stringify(o))); Object.keys(T.S.ack).forEach((k) => { if (k.endsWith(':e8b')) delete T.S.ack[k]; }); };
  const applyE8b = () => { const e = T.ev('e8b'); if (e.sc === 'zm') return; e.was = '10:00–12:30'; e.start = '11:30'; e.end = '14:00'; e.change = { by: 'Piotr Wrona', at: 'dziś, ' + D.NOW, why: 'nagranie radiowe w sali do 11:00' }; e.sc = 'zm'; };
  const frames = (who, phone, role, panel) => { const S = T.S; S.who = who; S.role = role; S.fr.phone = phone; S.fr.panel = panel; S.ui.ps = null; S.ui.pm = null; S.ui.modal = null; S.ui.drawer = null; };

  const SC = {
    nieobecnosc: {
      title: 'Nieobecność i doangaż',
      lead: 'Ewa Baran ze Skrzypiec II jest chora od 10 do 13 grudnia. W tym czasie są próba generalna i dwa koncerty.',
      steps: [
        { t: 'Ewa zgłasza nieobecność', s: 'telefon Ewy · panel kadr', hint: 'W telefonie wybierz rodzaj i kliknij „Zgłoś nieobecność”.', why: 'Formularz pokazuje od razu, które próby i koncerty obejmuje zgłoszenie. Ewa nie musi dzwonić do inspektora ani pisać do kadr osobno.',
          pre: () => { drop(); T.S.absForm = { f: 10, t: 13, type: '', com: '', ev: null, m: 0 }; frames('ewa', 'app/nieobecnosc-nowa', 'kadry', 'panel/nieobecnosci'); },
          done: () => !!find.abs(), act: () => { ensureAbs(); T.S.fr.phone = 'app/nieobecnosc/sc-eb'; } },
        { t: 'Kadry widzą pełne zgłoszenie', s: 'panel kadr', hint: 'W panelu kliknij „Przyjmij do wiadomości”.', why: 'Kadry widzą rodzaj i komentarz, bo to ich praca. Status w telefonie Ewy zmienia się w tej samej chwili.',
          pre: () => { const a = ensureAbs('zgl'); frames('ewa', 'app/nieobecnosc/' + a.id, 'kadry', 'panel/nieobecnosci'); T.S.ui.drawer = { kind: 'abs', id: a.id }; },
          done: () => find.abs() && find.abs().st === 'ok', act: () => { ensureAbs('ok'); } },
        { t: 'Inspektor widzi termin i braki', s: 'panel inspektora', hint: 'W panelu kliknij „Uzupełnij” przy koncercie 11 grudnia.', why: 'Ta sama nieobecność w innej roli: rodzaj znika, zostaje termin i skutek dla obsady. „Uzupełnij” otwiera obsadę z wybranym koncertem i sekcją.',
          pre: () => { const a = ensureAbs('ok'); drop(); T.S.abs.push(a); frames('ewa', 'app/grafik', 'inspektor', 'panel/nieobecnosci'); T.S.ui.drawer = { kind: 'abs', id: a.id }; },
          done: () => T.parse(T.S.fr.panel).screen === 'obsada' && T.S.p.o.fill === 'sk2', act: () => { T.S.p.o = Object.assign(T.S.p.o, { ev: 'e3', fill: 'sk2', tab: 'event', offer: null }); T.S.fr.panel = 'panel/obsada'; T.S.ui.drawer = null; } },
        { t: 'Propozycja dla Tomasza', s: 'panel inspektora · telefon Tomasza', hint: 'W panelu kliknij „Wyślij propozycję” przy Tomaszu Jaworku, a potem „Wyślij propozycję” w formularzu.', why: 'Kandydaci z bazy są przefiltrowani po instrumencie i dostępności. Stawka, termin odpowiedzi i szablon umowy podpowiadają się same.',
          pre: () => { ensureAbs('ok'); T.S.offers = T.S.offers.filter((o) => o.sc !== 'nb'); T.S.p.o = Object.assign(T.S.p.o, { ev: 'e3', fill: 'sk2', tab: 'event', offer: null }); frames('freelancer', 'app/grafik', 'inspektor', 'panel/obsada'); },
          done: () => !!find.off(), act: () => { const o = ensureOff('sent'); T.push({ title: 'Propozycja angażu', text: 'Świąteczna podróż · ' + T.zl(o.rate) + '. Odpowiedz do ' + o.due + '.', href: 'app/angaz/' + o.id }); } },
        { t: 'Tomasz przyjmuje w telefonie', s: 'telefon Tomasza · panel', hint: 'W telefonie kliknij „Przyjmuję”.', why: 'Odpowiedź to jedno stuknięcie. Inspektor widzi ją w obsadzie od razu, bez telefonów i maili.',
          pre: () => { const o = ensureOff('sent'); T.S.p.o = Object.assign(T.S.p.o, { ev: 'e3', fill: 'sk2', tab: 'event', offer: null }); frames('freelancer', 'app/angaz/' + o.id, 'inspektor', 'panel/obsada'); },
          done: () => find.off() && find.off().st !== 'sent', act: () => { ensureOff('acc'); } },
        { t: 'Umowa i pełna obsada', s: 'panel kadr · telefon Tomasza', hint: 'W panelu kliknij „Wyślij umowę do podpisu”, potem w telefonie zaznacz akceptację i podpisz.', why: 'Umowa powstaje z szablonu, z danymi z propozycji. Po podpisie Tomasz ma trzy wydarzenia w grafiku z nutami i zbiórką, a Skrzypce II wracają do 10/10.',
          pre: () => { const o = ensureOff(); if (o.st === 'sent') o.st = 'acc'; T.S.p.o = Object.assign(T.S.p.o, { ev: 'e3', fill: 'sk2', tab: 'event', offer: null }); T.S.ui.signOk = false; frames('freelancer', 'app/angaz/' + o.id, 'kadry', 'panel/obsada'); },
          done: () => find.off() && find.off().st === 'signed', act: () => { ensureOff('signed'); T.S.fr.phone = 'app/grafik'; } }
      ]
    },
    komunikat: {
      title: 'Komunikat obowiązkowy',
      lead: 'Przed wyjazdem do Wrocławia zmienia się miejsce zbiórki. Musi to wiedzieć każda z 58 osób w obsadzie.',
      steps: [
        { t: 'Inspektor pisze komunikat', s: 'panel inspektora', hint: 'W panelu sprawdź podgląd i kliknij „Wyślij do 58 osób”.', why: 'Podgląd pokazuje, jak komunikat będzie wyglądał w telefonie. Obowiązkowy dostaje przycisk potwierdzenia i przychodzi nawet przy wyciszonym czacie.',
          pre: () => { T.S.news = T.S.news.filter((k) => k.sc !== 'km'); T.S.p.k = { sel: 'k1', compose: true, form: { to: 'wro', title: 'Wrocław: autokar spod hotelu Demo', body: 'Autokar odjeżdża spod hotelu Demo przy ul. Kolejowej 3, a nie spod wejścia służbowego. Zbiórka bez zmian, o 12:00.', mand: true, push: true } }; frames('muzyk', 'app/czat', 'inspektor', 'panel/komunikaty'); },
          done: () => !!find.news(), act: () => { const k = ensureNews(); T.S.p.k.compose = false; T.S.p.k.sel = k.id; T.push({ title: 'Komunikat obowiązkowy', text: k.title, href: 'app/czat' }); } },
        { t: 'Anna potwierdza przeczytanie', s: 'telefon Anny', hint: 'W telefonie kliknij „Potwierdzam przeczytanie” w przypiętym komunikacie.', why: 'Komunikat wisi na górze czatu, dopóki wykonawca go nie potwierdzi. Nie ginie między wiadomościami sekcji.',
          pre: () => { const k = ensureNews(); delete k.readBy['anna.nowak']; k.read = 0; T.S.p.k.compose = false; T.S.p.k.sel = k.id; frames('muzyk', 'app/czat', 'inspektor', 'panel/komunikaty'); },
          done: () => find.news() && find.news().readBy['anna.nowak'], act: () => { const k = ensureNews(); k.readBy['anna.nowak'] = true; k.readAt = 'dziś o ' + D.NOW; k.read = Math.max(k.read, 1); } },
        { t: 'Biuro widzi, kto nie przeczytał', s: 'panel inspektora · dwie godziny później', hint: 'W panelu kliknij „Przypomnij nieprzeczytanym”.', why: 'Lista nieprzeczytanych zastępuje obdzwanianie. Przypomnienie idzie tylko do tych 17 osób.',
          pre: () => { const k = ensureNews(); k.readBy['anna.nowak'] = true; k.readAt = k.readAt || 'dziś o ' + D.NOW; delete k.readBy['magdalena.gil']; k.read = 41; k.reminded = false; T.S.p.k.compose = false; T.S.p.k.sel = k.id; frames('kierownik', 'app/grafik', 'inspektor', 'panel/komunikaty'); },
          done: () => find.news() && find.news().reminded, act: () => { const k = ensureNews(); k.reminded = true; T.push({ title: 'Przypomnienie: komunikat obowiązkowy', text: k.title, href: 'app/czat' }); } },
        { t: 'Przypomnienie dociera', s: 'telefon Magdaleny', hint: 'W telefonie otwórz powiadomienie albo Czat i potwierdź przeczytanie.', why: 'Kierownik sekcji też dostaje przypomnienie. Po potwierdzeniu licznik w panelu rośnie, a resztę inspektor złapie na próbie.',
          pre: () => { const k = ensureNews(); k.reminded = true; delete k.readBy['magdalena.gil']; k.read = 41; T.S.p.k.compose = false; T.S.p.k.sel = k.id; frames('kierownik', 'app/czat', 'inspektor', 'panel/komunikaty'); },
          done: () => find.news() && find.news().readBy['magdalena.gil'], act: () => { const k = ensureNews(); k.readBy['magdalena.gil'] = true; k.read = 42; k.readAt = 'dziś o ' + D.NOW; } }
      ]
    },
    zmiana: {
      title: 'Zmiana w harmonogramie',
      lead: 'Próba generalna 30 grudnia musi zacząć się o 11:30 zamiast o 10:00, bo radio nagrywa w sali.',
      steps: [
        { t: 'Inspektor przesuwa próbę', s: 'panel inspektora', hint: 'W panelu sprawdź podgląd powiadomienia i kliknij „Zapisz i powiadom”.', why: 'Przed zapisem panel pokazuje, ile osób dostanie push i jak będzie brzmiał. Kolizja sali sprawdza się od razu.',
          pre: () => { resetE8b(); T.S.p.h.view = 'month'; T.S.p.h.notify = true; T.S.p.h.edit = { id: 'e8b', d: 30, start: '11:30', end: '14:00', hall: 'koncertowa', why: 'nagranie radiowe w sali do 11:00' }; frames('muzyk', 'app/grafik', 'inspektor', 'panel/harmonogram'); T.S.ui.drawer = { kind: 'hev', id: 'e8b' }; },
          done: () => ch8(), act: () => { applyE8b(); T.S.p.h.edit = null; T.push({ title: 'Zmiana: Próba generalna', text: '30 gru, 11:30–14:00 (było 10:00–12:30).', href: 'app/wydarzenie/e8b' }); } },
        { t: 'Push z różnicą', s: 'telefon Anny', hint: 'W telefonie stuknij powiadomienie (albo wydarzenie 30 grudnia) i kliknij „Widzę zmianę”.', why: 'Push otwiera tę konkretną próbę, nie listę. Nowa godzina stoi obok starej, a potwierdzenie to jedno stuknięcie.',
          pre: () => { applyE8b(); delete T.S.ack['anna.nowak:e8b']; T.S.p.h.edit = null; frames('muzyk', 'app/grafik', 'inspektor', 'panel/harmonogram'); T.S.ui.drawer = { kind: 'hev', id: 'e8b' }; T.push({ title: 'Zmiana: Próba generalna', text: '30 gru, 11:30–14:00 (było 10:00–12:30).', href: 'app/wydarzenie/e8b' }); },
          done: () => !!T.S.ack['anna.nowak:e8b'], act: () => { T.S.ack['anna.nowak:e8b'] = true; T.S.fr.phone = 'app/wydarzenie/e8b'; } },
        { t: 'Biuro widzi potwierdzenia', s: 'panel inspektora', hint: 'W panelu kliknij „Przypomnij pozostałym”.', why: 'Licznik „Widzę zmianę” pokazuje, do kogo zmiana dotarła. Przypomnienie idzie tylko do osób, które jeszcze nie potwierdziły.',
          pre: () => { applyE8b(); T.S.ack['anna.nowak:e8b'] = true; T.S.ui.hRem = null; frames('kierownik', 'app/grafik', 'inspektor', 'panel/harmonogram'); T.S.ui.drawer = { kind: 'hev', id: 'e8b' }; },
          done: () => T.S.ui.hRem === 'e8b', act: () => { T.S.ui.hRem = 'e8b'; T.push({ title: 'Przypomnienie: zmiana godziny', text: 'Próba generalna 30 gru o 11:30. Potwierdź, że widzisz.', href: 'app/wydarzenie/e8b' }); } },
        { t: 'Historia zmian', s: 'telefon Magdaleny · administracja', hint: 'W telefonie Magdalena otwiera próbę i klika „Widzę zmianę”. W panelu jest wpis w historii.', why: 'Każda zmiana zostaje w historii z autorem i różnicą. Gdyby ktoś przyszedł na 10:00, biuro sprawdzi, czy powiadomienie do niego dotarło.',
          pre: () => { applyE8b(); T.S.ack['anna.nowak:e8b'] = true; if (!T.S.hist.some((x) => x.sc === 'zm')) T.S.hist.unshift({ sc: 'zm', at: 'dziś, ' + D.NOW, who: 'Piotr Wrona', what: 'Zmiana godziny: Próba generalna 30 gru', diff: '10:00–12:30 → 11:30–14:00', obj: 'Harmonogram' }); T.S.p.a.tab = 'hist'; frames('kierownik', 'app/wydarzenie/e8b', 'inspektor', 'panel/administracja'); },
          done: () => !!T.S.ack['magdalena.gil:e8b'], act: () => { T.S.ack['magdalena.gil:e8b'] = true; } }
      ]
    },
    braki: {
      title: 'Braki w składzie',
      lead: 'Inspektor otwiera Składy i filtruje braki. SMS tylko otwiera Wiadomości. Na liście propozycji widać przyjęcie albo odmowę w aplikacji, nie sam fakt wysłania.',
      steps: [
        { t: 'Inspektor widzi brak na liście składów', s: 'telefon inspektora · panel', hint: 'W telefonie otwórz skład, zaznacz osobę i kliknij „Dalej”.', why: 'Braki są filtrem Składów. Karta pokazuje tylko „Brakuje N”. Oczekujące zaproszenie braku nie zmniejsza.',
          pre: () => { dropBr(); brPanel(); frames('inspektor', 'app/braki', 'inspektor', 'panel/obsada'); },
          done: () => T.S.ui.coverStep === true, act: () => { T.S.fr.phone = 'app/braki/' + BR.ev; T.S.ui.coverIds = [BR.who]; T.S.ui.coverStep = true; } },
        { t: 'SMS otwiera Wiadomości', s: 'telefon inspektora', hint: 'Kliknij „Otwórz SMS”.', why: 'SMS otwiera Wiadomości z numerem i tekstem. Aplikacja nie potwierdza wysłania. Osoba z kontem dostaje też zaproszenie w Tutti. Osoba bez profilu dostaje zaproszenie do bazy, nie angaż.',
          pre: () => { dropBr(); T.S.ui.coverIds = [BR.who]; T.S.ui.coverStep = true; T.S.ui.smsOpened = false; frames('inspektor', 'app/braki/' + BR.ev, 'inspektor', 'panel/obsada'); },
          done: () => T.S.ui.smsOpened === true, act: () => { T.S.ui.smsOpened = true; } },
        { t: 'Przyjęcie w aplikacji', s: 'telefon inspektora', hint: 'Kliknij „Symuluj przyjęcie w aplikacji”.', why: 'Na liście Propozycje widać dopiero przyjęcie albo odmowę. Status wysłane się nie pojawia.',
          pre: () => { dropBr(); T.S.ui.coverIds = [BR.who]; T.S.ui.coverStep = true; frames('inspektor', 'app/braki/' + BR.ev, 'inspektor', 'panel/obsada'); },
          done: () => find.br() && find.br().st === 'acc', act: () => { ensureBr('acc'); T.S.fr.phone = 'app/propozycje'; } },
        { t: 'Odmowa jest na tej samej liście', s: 'telefon inspektora', hint: 'Na liście widać „Odrzucone w aplikacji”. Przycisku umowy tu nie ma.', why: 'Odmowa zostaje przy tym koncercie. Telefon nie tworzy umowy.',
          pre: () => { ensureBr('dec'); frames('inspektor', 'app/propozycje', 'inspektor', 'panel/obsada'); },
          done: () => find.br() && find.br().st === 'dec', act: () => { ensureBr('dec'); T.S.fr.phone = 'app/propozycje'; } }
      ]
    }
  };
  T.SC = SC;

  T.scenHook = function (name, obj) {
    const r = T.route();
    if (r.area !== 'scen') return;
    if (name === 'absSubmit' && r.screen === 'nieobecnosc') { obj.sc = 'nb'; obj.id = 'sc-eb'; T.S.fr.phone = 'app/nieobecnosc/sc-eb'; T.toast('Kadry i kierownik sekcji dostali zgłoszenie. Zobacz panel po prawej.'); }
    if (name === 'oSend' && r.screen === 'braki' && obj.who === BR.who) obj.sc = 'br';
    if (name === 'oSend' && r.screen === 'nieobecnosc') { obj.sc = 'nb'; T.push({ title: 'Propozycja angażu', text: T.offerTitle(obj) + ' · ' + T.zl(obj.rate) + '. Odpowiedz do ' + obj.due + '.', href: 'app/angaz/' + obj.id }); }
    if (name === 'oContract' && r.screen === 'nieobecnosc') { T.S.ui.signOk = false; T.push({ title: 'Umowa do podpisu', text: T.offerTitle(obj) + ': umowa czeka na Twój podpis.', href: 'app/angaz/' + obj.id }); }
    if (name === 'kSend' && r.screen === 'komunikat') { obj.sc = 'km'; obj.n = 58; T.push({ title: 'Komunikat obowiązkowy', text: obj.title, href: 'app/czat' }); }
    if (name === 'kRemind' && r.screen === 'komunikat') T.push({ title: 'Przypomnienie: komunikat obowiązkowy', text: obj.title, href: 'app/czat' });
    if (name === 'hSave' && r.screen === 'zmiana' && obj.id === 'e8b') { obj.sc = 'zm'; if (T.S.hist[0]) T.S.hist[0].sc = 'zm'; T.push({ title: 'Zmiana: ' + obj.title, text: D.day(obj.d) + ', ' + obj.start + '–' + obj.end + ' (było ' + obj.was + ').', href: 'app/wydarzenie/e8b' }); }
    if (name === 'hRemind' && r.screen === 'zmiana') T.push({ title: 'Przypomnienie: zmiana godziny', text: 'Próba generalna 30 gru o 11:30. Potwierdź, że widzisz.', href: 'app/wydarzenie/e8b' });
  };

  const stepOf = (id) => Math.min(SC[id].steps.length - 1, Math.max(0, T.S.sc[id] || 0));
  Object.assign(T.A, {
    scStep: (v) => { const [id, n] = v.split('|'); T.S.sc[id] = +n; T.S.ui.scenAt = null; },
    scNext: (v) => {
      const sc = SC[v], i = stepOf(v), st = sc.steps[i];
      if (!st.done()) st.act();
      if (i < sc.steps.length - 1) { T.S.sc[v] = i + 1; T.S.ui.scenAt = null; } else { T.S.ui.scenEnd = v; }
    },
    scPrev: (v) => { T.S.sc[v] = Math.max(0, stepOf(v) - 1); T.S.ui.scenAt = null; },
    scRestart: (v) => { T.S.sc[v] = 0; T.S.ui.scenAt = null; T.S.ui.scenEnd = null; }
  });

  T.V.scen = function (r) {
    const id = SC[r.screen] ? r.screen : 'nieobecnosc';
    const sc = SC[id], i = stepOf(id), st = sc.steps[i];
    const key = id + ':' + i;
    if (T.S.ui.scenAt !== key) { T.S.ui.scenAt = key; T.S.ui.scenEnd = null; st.pre(); }
    const done = st.done();
    const last = i === sc.steps.length - 1;
    const p = T.me(), role = D.ROLES[T.S.role];
    let h = '<div class="scen"><aside class="steps" aria-label="Kroki scenariusza">';
    h += '<div style="display:flex;gap:6px;flex-wrap:wrap">' + Object.keys(SC).map((k) => '<a class="chip' + (k === id ? ' on' : '') + '" href="#/scen/' + k + '"' + (k === id ? ' aria-current="page"' : '') + ' style="text-decoration:none">' + SC[k].title + '</a>').join('') + '</div>';
    h += '<h1 class="serif">' + sc.title + '</h1><p style="margin:0;color:#4A3D42;line-height:1.5">' + sc.lead + '</p>';
    h += '<ol style="list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px">' + sc.steps.map((s, j) => '<li><button type="button" class="step' + (j === i ? ' on' : '') + (j < i || (j === i && done) ? ' dn' : '') + '" data-a="scStep" data-v="' + id + '|' + j + '"' + (j === i ? ' aria-current="step"' : '') + '><span class="n">' + (j < i || (j === i && done) ? ic('check') : j + 1) + '</span><span style="display:flex;flex-direction:column;gap:1px"><span class="t">' + s.t + '</span><span class="s">' + s.s + '</span></span></button></li>').join('') + '</ol>';
    h += '<div class="why"><b>' + (done ? 'Zrobione. ' : 'Teraz: ') + '</b>' + (done ? (last ? 'To był ostatni krok.' : 'Przejdź dalej.') : st.hint) + '</div>';
    h += '<div class="why"><b>Dlaczego tak.</b> ' + st.why + '</div>';
    h += '<div style="display:flex;gap:8px;flex-wrap:wrap">' + (i > 0 ? '<button type="button" class="btn l" data-a="scPrev" data-v="' + id + '">' + ic('back') + ' Wstecz</button>' : '') + (last && (done || T.S.ui.scenEnd === id) ? '<button type="button" class="btn" data-a="scRestart" data-v="' + id + '">' + ic('refresh') + ' Od początku</button>' : '<button type="button" class="btn' + (done ? '' : ' l') + '" data-a="scNext" data-v="' + id + '">' + (done ? 'Dalej ' + ic('chev') : (last ? 'Pokaż efekt' : 'Pokaż efekt i dalej') + ' ' + ic('chev')) + '</button>') + '</div>';
    if (last && done) { const nx = Object.keys(SC)[(Object.keys(SC).indexOf(id) + 1) % Object.keys(SC).length]; h += '<a class="note ok" style="text-decoration:none;display:flex;gap:8px;align-items:center" href="#/scen/' + nx + '">' + ic('check') + '<span style="flex:1">Scenariusz zakończony. Następny: ' + SC[nx].title + '</span>' + T.chev() + '</a>'; }
    h += '</aside>';
    h += '<div style="display:flex;flex-direction:column;gap:8px;align-items:center"><span class="b v">Telefon: ' + p.n + '</span><div data-frame="phone">' + T.Ph.render({ frame: 'phone' }) + '</div></div>';
    h += '<div style="display:flex;flex-direction:column;gap:8px;min-width:0"><span class="b v" style="align-self:flex-start">Panel: ' + role.n + ', ' + role.r.toLowerCase() + '</span><div class="pframe" data-frame="panel">' + T.Pn.render({ frame: 'panel' }) + '</div></div>';
    h += '</div>';
    if (T.S.ui.toast) h += '<div class="toast pg" role="status">' + T.S.ui.toast + '</div>';
    return h;
  };
})();
