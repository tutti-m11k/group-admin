/* Demo data and initial state. Every institution, person and event here is fictional.
   Day numbers are relative to December 2026 (1 = 1 Dec, a Tuesday; 32 = 1 Jan 2027). Today is day 9. */
(function () {
  const T = window.T = window.T || {};
  const D = T.D = {};

  D.TODAY = 9;
  D.NOW = '9:12';
  /* Modules switched off in this stage. Code stays, UI hides it. */
  D.FLAGS = { diety: false };

  /* Who works in the institution: three categories, each with its own types. */
  D.CATS = {
    wyk: { name: T.t('wykonawcy'), who: T.t('osoby_na_scenie'), types: [T.t('muzyk_orkiestrowy'), T.t('solista'), T.t('dyrygent'), T.t('konferansjer'), T.t('ch_rzysta'), T.t('akompaniator')] },
    biuro: { name: T.t('biuro'), who: T.t('pracownicy_biura_i_dyrekcja'), types: [T.t('dyrekcja_naczelna'), T.t('dyrekcja_artystyczna'), T.t('inspektor_orkiestry'), T.t('kadry'), T.t('ksi_gowo'), T.t('biuro_promocji'), T.t('biuro_koncertowe'), T.t('dzia_edukacji'), 'Biblioteka nutowa', T.t('sekretariat')] },
    tech: { name: T.t('zaplecze_techniczne'), who: T.t('obs_uga_sceny_sal_i_budynku'), types: [T.t('kierownik_brygady'), T.t('cz_onek_brygady_technicznej'), T.t('realizator_d_wi_ku'), T.t('o_wietleniowiec'), T.t('inspicjent'), T.t('transport_instrument_w'), T.t('stroiciel'), T.t('administracja_budynku'), T.t('obs_uga_widowni')] }
  };
  const WD = [T.t('niedziela'), T.t('poniedzia_ek'), T.t('wtorek'), T.t('roda'), T.t('czwartek'), T.t('pi_tek'), T.t('sobota')];
  const WDS = [T.t('nd'), T.t('pon'), T.t('wt'), T.t('r'), T.t('czw'), T.t('pt'), T.t('sob')];
  const WD_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const WDS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  D.wd = (d) => (T.locale === 'en' ? WD_EN : WD)[(d + 1) % 7];
  D.wds = (d) => (T.locale === 'en' ? WDS_EN : WDS)[(d + 1) % 7];
  D.day = (d) => {
    if (T.locale === 'en') return d > 31 ? (d - 31) + ' Jan' : d < 1 ? (d + 30) + ' Nov' : d + ' Dec';
    return d > 31 ? (d - 31) + ' sty' : d < 1 ? (d + 30) + ' lis' : d + ' gru';
  };
  D.dayLong = (d) => {
    if (T.locale === 'en') return d > 31 ? (d - 31) + ' January 2027' : d < 1 ? (d + 30) + ' November' : d + ' December';
    return d > 31 ? (d - 31) + ' stycznia 2027' : d < 1 ? (d + 30) + ' listopada' : d + ' grudnia';
  };
  D.range = (f, t) => (f === t ? D.day(f) : (f <= 31 && t <= 31) || (f > 31 && t > 31) ? (f > 31 ? f - 31 : f) + '–' + D.day(t) : D.day(f) + ' – ' + D.day(t));
  D.fmtDue = (s) => {
    const raw = String(s || '');
    const m = raw.match(/^(\d{1,2})\s+(gru|sty|lis|paź|paz|cze|mar)(?:\s+(\d{4}))?$/i);
    if (!m) return raw;
    const mon = m[2].toLowerCase().replace('ź', 'z');
    const year = m[3] ? ' ' + m[3] : '';
    if (T.locale === 'en') {
      const en = { gru: 'Dec', sty: 'Jan', lis: 'Nov', paz: 'Oct', cze: 'Jun', mar: 'Mar' };
      return mon === 'paz' && m[3] ? 'Oct ' + m[1] + ', ' + m[3] : m[1] + ' ' + (en[mon] || m[2]) + year;
    }
    const pl = { gru: 'gru', sty: 'sty', lis: 'lis', paz: 'paź', cze: 'cze', mar: 'mar' };
    return m[1] + ' ' + (pl[mon] || m[2]) + year;
  };

  D.KINDS = {
    proba: { label: T.t('pr_ba'), c: '#8A6F7A', cb: '#F4EEF0' },
    gen: { label: T.t('pr_ba_generalna'), c: '#A0425F', cb: '#F8EBEF' },
    koncert: { label: T.t('koncert'), c: '#5A1730', cb: '#F5ECEF' },
    wyjazd: { label: T.t('wyjazd'), c: '#8A3D08', cb: '#FCEFE4' },
    sekcyjna: { label: T.t('pr_ba_sekcyjna'), c: '#6E6166', cb: '#F2EEEF' },
    kameralny: { label: T.t('kameralny'), c: '#1E6B47', cb: '#E6F2EB' },
    edukacja: { label: T.t('edukacyjny'), c: '#2F4F7A', cb: '#E8EEF6' },
    przesluchanie: { label: T.t('przes_uchanie'), c: '#5A3D7A', cb: '#F1EAF6' }
  };

  D.HALLS = {
    koncertowa: { name: 'Sala koncertowa', cap: 820, addr: T.t('ul_orkiestrowa_1_wej_cie_s_u_bowe_od_podw'), city: 'Katowice', region: T.t('l_skie'), code: 'SK', email: 'sala.koncertowa@example.org', techName: T.t('marek_sowi_ski'), funnel: 'green', desc: T.t('g_wna_sala_z_organami_i_amfiteatraln_widow'), tech: { stage: T.t('k_16_11_m_podesty_ch_ru'), acoustic: T.t('pog_os_2_1_s_regulowane_panele'), sound: T.t('system_liniowy_24_kana_y_re_yserka'), light: T.t('k_96_punkt_w_konsoleta_dmx'), back: T.t('k_6_garder_b_magazyn_instrument_w') }, photos: 4 },
    kameralna: { name: 'Sala kameralna', cap: 180, addr: T.t('ul_orkiestrowa_1_ii_pi_tro'), city: 'Katowice', region: T.t('l_skie'), code: 'SKM', email: 'sala.kameralna@example.org', techName: 'Adam Lech', funnel: 'yellow', desc: 'Kameralna sala z fortepianem Steinway D. Recitale, kwartety, konferencje.', tech: { stage: '8 × 5 m', acoustic: T.t('pog_os_1_4_s'), sound: T.t('k_2_kolumny_8_kana_w'), light: '24 punkty', back: '2 garderoby' }, photos: 3 },
    proby: { name: T.t('sala_pr_b_a'), cap: 70, addr: 'ul. Orkiestrowa 1, poziom -1', city: 'Katowice', region: T.t('l_skie'), code: 'SPA', email: '', techName: 'Adam Lech', funnel: 'green', desc: T.t('sala_pr_b_sekcyjnych_i_warsztat_w_bez_wido'), tech: { stage: T.t('p_aska_pod_oga_12_9_m'), acoustic: T.t('wyt_umiona'), sound: T.t('system_ods_uchowy'), light: T.t('o_wietlenie_robocze'), back: 'szafki na instrumenty' }, photos: 2 },
    foyer: { name: 'Foyer', cap: 120, addr: 'ul. Orkiestrowa 1, parter', city: 'Katowice', region: T.t('l_skie'), code: 'FOY', email: 'foyer@example.org', techName: 'Irena Kot', funnel: 'red', desc: T.t('przestrze_przy_wej_ciu_g_wnym_koncerty_kam'), tech: { stage: 'podest mobilny 4 × 3 m', acoustic: T.t('ywa_kamie'), sound: T.t('mobilny_zestaw_4_kana_y'), light: T.t('o_wietlenie_dekoracyjne'), back: 'szatnia, bar' }, photos: 3 },
    wroclaw: { name: T.t('sala_go_cinna_wroc_aw'), cap: 1800, addr: T.t('dok_adny_adres_w_komunikacie_inspektora'), ext: true },
    poznan: { name: T.t('aula_uniwersytecka_pozna'), cap: 1200, addr: T.t('ul_wieniawskiego_1_pozna'), ext: true },
    krakow: { name: T.t('sala_koncertowa_krak_w'), cap: 1100, addr: T.t('ul_zwierzyniecka_1_krak_w'), ext: true },
    gdansk: { name: T.t('filharmonia_gda_sk'), cap: 1000, addr: T.t('ul_o_owianka_1_gda_sk'), ext: true },
    warszawa: { name: 'Sala koncertowa, Warszawa', cap: 1800, addr: 'ul. Jasna 5, Warszawa', ext: true }
  };
  D.HALLS_BASE = Object.assign({}, D.HALLS);

  D.PROG = {
    sw: { name: T.t('wi_teczna_podr'), cond: T.t('aleksander_wi_niowski'), ensembles: ['Orkiestra Filharmonii Demo'], hosts: ['Karolina Maj'], soloists: [], items: [['Piotr Czajkowski', T.t('dziadek_do_orzech_w_suita_op_71a')], ['Leroy Anderson', 'Sleigh Ride'], ['opr. orkiestrowe', T.t('kol_dy_polskie')]] },
    ny: { name: T.t('koncert_noworoczny'), cond: T.t('aleksander_wi_niowski'), ensembles: ['Orkiestra Filharmonii Demo'], hosts: ['Karolina Maj'], soloists: [], items: [['Johann Strauss II', T.t('nad_pi_knym_modrym_dunajem_op_314')], ['Franz Lehár', 'Arie z operetek'], ['Jacques Offenbach', 'Kankan z „Orfeusza w piekle”'], ['Johann Strauss I', 'Marsz Radetzky’ego op. 228']] },
    bt: { name: T.t('wiecz_r_beethovenowski'), cond: 'Ewa Rogalska', ensembles: ['Orkiestra Filharmonii Demo'], hosts: [], soloists: [], items: [['Ludwig van Beethoven', 'Uwertura „Egmont” op. 84'], ['Ludwig van Beethoven', 'VII Symfonia A-dur op. 92']] }
  };

  /* Works per programme. src: 'lib' = institution's library (edited copy), 'imslp' = Petrucci Music Library, public domain. */
  D.WORKS = {
    sw: [[T.t('czajkowski_dziadek_do_orzech_w'), 'lib', '2,4 MB · 7 gru', 'poprawione smyczkowanie'], ['Anderson, Sleigh Ride', 'lib', '0,8 MB'], [T.t('kol_dy_polskie_opr_orkiestrowe'), 'lib', '1,1 MB']],
    ny: [[T.t('strauss_ii_nad_pi_knym_modrym_dunajem_op_3'), 'imslp', '1,6 MB'], ['Offenbach, Kankan', 'imslp', '0,6 MB']],
    bt: [['Beethoven, VII Symfonia A-dur op. 92', 'imslp', '3,2 MB']]
  };
  const PART = { sk1: 'partia Vl I', sk2: 'partia Vl II', alt: 'partia Vla', vc: 'partia Vc', kb: 'partia Cb', hr: 'partia Cor', fl: 'partia Fl', ob: 'partia Ob', kl: 'partia Cl', fg: 'partia Fg', tp: 'partia Tr', pz: 'partia Trb', tb: 'partia Tb', perk: 'partia Timp/Perc', hf: 'partia Arpa', fp: 'partia Pf/Cel', kw: 'partia kwartetu', kw2: 'partia kwartetu', mala: T.t('partia_zespo_u') };
  /* Files a given persona should download for a programme: own part, score for the conductor, script for the host. */
  D.filesFor = function (p, prog) {
    const w = D.WORKS[prog];
    if (!w) return [];
    if (p.type === T.t('konferansjer')) return [['Scenariusz koncertu z zapowiedziami', 'lib', 'PDF · 0,3 MB · wersja 2']];
    const part = p.type === T.t('dyrygent') ? 'partytura' : PART[p.sec] || (p.sec ? 'partia ' + (D.sec(p.sec).name || p.sec) : 'partia');
    return w.map((x) => [x[0] + ': ' + part + (x[3] ? ' (' + x[3] + ')' : ''), x[1], 'PDF · ' + x[2]]);
  };
  D.SRC = { lib: 'Biblioteka Filharmonii', imslp: 'Petrucci / IMSLP · domena publiczna', ai: T.t('aran_acja_ai_na_sk_ad') };

  /* January tour: rehearsals stay in the home hall, then five concerts with a departure time and a hotel. seed bumps the saved copy. */
  D.TOUR = {
    id: 'tr1', seed: 3, name: T.t('trasa_styczniowa'), cities: T.t('krak_w_wroc_aw_pozna_gda_sk_warszawa'), from: 35, to: 43, last: 42, accessTo: 43, chat: 'tr1',
    legs: [
      { id: 'p1', d: 35, kind: 'proba', title: T.t('pr_ba_tutti_przed_tras'), depart: '10:00', arrive: '13:00', text: 'Na miejscu, sala koncertowa filharmonii.', ev: 'tp1', pause: { on: true, at: '11:30', min: '15', text: T.t('przerwa_w_pr_bie') }, marks: [] },
      { id: 'p2', d: 36, kind: 'proba', title: T.t('pr_ba_tutti_przed_tras'), depart: '10:00', arrive: '13:00', text: 'Na miejscu, sala koncertowa filharmonii.', ev: 'tp2', pause: { on: false, at: '', min: '', text: '' }, marks: [] },
      { id: 'p3', d: 37, kind: 'gen', title: T.t('pr_ba_generalna_przed_wyjazdem'), depart: '10:00', arrive: '12:30', text: T.t('ostatnia_pr_ba_na_miejscu_autokar_nast_pne'), ev: 'tp3', pause: { on: false, at: '', min: '', text: '' }, marks: [{ id: 'p3a', at: '12:20', text: T.t('kr_tka_informacja_o_zbi_rce_na_autokar_nas') }] },
      { id: 'c1', d: 38, kind: 'wyjazd', title: T.t('koncert_krak_w'), depart: '08:00', arrive: '11:00', concert: '19:00', cend: '21:00', hotel: T.t('hotel_demo_krak_w'), addr: T.t('ul_floria_ska_12_krak_w'), inn: '7 stycznia od 14:00', out: '8 stycznia do 8:00', room: 'pokoje 2-osobowe', text: T.t('autokar_spod_wej_cia_s_u_bowego'), ev: 'tc1', pause: { on: false, at: '', min: '', text: '' }, marks: [{ id: 'c1a', at: '07:40', text: T.t('za_adunek_instrument_w_przy_wej_ciu_s_u_bo') }, { id: 'c1b', at: '17:40', text: T.t('zbi_rka_w_holu_hotelu_wyj_cie_na_sal') }] },
      { id: 'c2', d: 39, kind: 'wyjazd', title: T.t('koncert_wroc_aw'), depart: '09:00', arrive: '12:00', concert: '19:00', cend: '21:00', hotel: T.t('hotel_demo_wroc_aw'), addr: T.t('ul_widnicka_8_wroc_aw'), inn: '8 stycznia od 13:00', out: '9 stycznia do 7:30', room: 'pokoje 2-osobowe', text: 'Autokar spod hotelu w Krakowie.', ev: 'tc2', pause: { on: false, at: '', min: '', text: '' }, marks: [{ id: 'c2a', at: '18:00', text: T.t('zbi_rka_w_holu_hotelu') }] },
      { id: 'c3', d: 40, kind: 'wyjazd', title: T.t('koncert_pozna'), depart: '08:30', arrive: '11:30', concert: '19:00', cend: '21:00', hotel: T.t('hotel_demo_pozna'), addr: T.t('ul_wi_ty_marcin_12_pozna'), inn: '9 stycznia od 13:00', out: '10 stycznia do 7:00', room: 'pokoje 2-osobowe', text: T.t('autokar_spod_hotelu_we_wroc_awiu'), ev: 'tc3', pause: { on: false, at: '', min: '', text: '' }, marks: [{ id: 'c3a', at: '18:00', text: T.t('zbi_rka_w_holu_hotelu') }] },
      { id: 'c4', d: 41, kind: 'wyjazd', title: T.t('koncert_gda_sk'), depart: '08:00', arrive: '13:00', concert: '19:00', cend: '21:00', hotel: T.t('hotel_demo_gda_sk'), addr: T.t('ul_d_uga_4_gda_sk'), inn: '10 stycznia od 14:00', out: '11 stycznia do 8:00', room: 'pokoje 2-osobowe', text: T.t('d_u_szy_przejazd'), ev: 'tc4', pause: { on: true, at: '11:15', min: '30', text: T.t('post_j_na_stacji_toaleta_i_kawa') }, marks: [{ id: 'c4a', at: '18:00', text: T.t('zbi_rka_w_holu_hotelu') }] },
      { id: 'c5', d: 42, kind: 'wyjazd', title: T.t('koncert_warszawa'), depart: '09:00', arrive: '13:30', concert: '19:00', cend: '21:00', hotel: 'Hotel Demo Warszawa', addr: T.t('ul_nowy_wiat_22_warszawa'), inn: '11 stycznia od 14:30', out: '12 stycznia do 8:00', room: 'pokoje 2-osobowe', text: 'Ostatni koncert trasy.', ev: 'tc5', pause: { on: true, at: '11:30', min: '20', text: T.t('kr_tki_post_j') }, marks: [{ id: 'c5a', at: '18:00', text: T.t('zbi_rka_w_holu_hotelu') }, { id: 'c5b', at: '21:30', text: T.t('po_koncercie_powr_t_do_hotelu_autokarem_sp') }] },
      { id: 'r1', d: 43, kind: 'powrot', title: T.t('warszawa_katowice'), depart: '09:00', arrive: '14:00', text: 'Autokar spod hotelu. Bez noclegu.', ev: '', pause: { on: true, at: '11:30', min: '25', text: T.t('post_j_w_po_owie_drogi') }, marks: [{ id: 'r1a', at: '14:00', text: T.t('roz_adunek_instrument_w_przy_wej_ciu_s_u_b') }] }
    ]
  };
  /* Screen → implementation stage. Longest prefix wins. */
  D.ETAP = {
    'app/start': 1, 'app/mail': 1, 'app/grafik': 1, 'app/dzis': 1, 'app/wydarzenie': 1, 'app/powiadomienia': 1, 'app/trasa': 1,
    'app/czat': 1, 'app/rozmowa': 1, 'app/komunikaty': 1, 'app/nowy-czat': 1,
    'app/nieobecnosci': 1, 'app/nieobecnosc': 1, 'app/nieobecnosc-nowa': 1, 'app/dostepnosc': 1,
    'app/wiecej': 1, 'app/kontakty': 1, 'app/norma': 1, 'app/angaze': 1, 'app/angaz': 1, 'app/ustawienia': 1, 'app/zgody': 1, 'app/sekcja': 1, 'app/sklady': 1,
    'app/braki': 1, 'app/szukaj': 1, 'app/propozycje': 1, 'app/zatrudnij': 1,
    'app/profil': 2, 'app/weryfikacja': 2, 'app/wizytowka': 2, 'app/joby': 2, 'app/job': 2, 'app/rynek-pracy': 2, 'app/ogloszenie': 2, 'app/rozliczenia': 2,
    'app/aranzacja': 6,
    'panel/pulpit': 1, 'panel/harmonogram': 1, 'panel/planowanie': 1, 'panel/sklad': 1, 'panel/obsada': 1, 'panel/sklady': 1, 'panel/baza': 1, 'panel/nieobecnosci': 1, 'panel/komunikaty': 1, 'panel/zasoby': 1, 'panel/administracja': 1,
    'klient': 4, 'sala': 5, 'future': '4–6'
  };

  D.EVENTS = [
    { id: 'e0a', d: 2, kind: 'proba', title: T.t('pr_ba_tutti'), prog: 'bt', start: '10:00', end: '13:00', hall: 'koncertowa', series: T.t('wiecz_r_beethovenowski') },
    { id: 'e0b', d: 4, kind: 'koncert', title: T.t('wiecz_r_beethovenowski'), prog: 'bt', start: '19:00', end: '21:00', hall: 'koncertowa', series: T.t('wiecz_r_beethovenowski') },
    { id: 'e0c', d: 5, kind: 'koncert', title: T.t('wiecz_r_beethovenowski_ii'), prog: 'bt', start: '19:00', end: '21:00', hall: 'koncertowa', series: T.t('wiecz_r_beethovenowski') },
    { id: 'e0d', d: 6, kind: 'koncert', title: T.t('wiecz_r_beethovenowski_iii'), prog: 'bt', start: '19:00', end: '21:00', hall: 'koncertowa', series: T.t('wiecz_r_beethovenowski') },
    { id: 'e0e', d: 7, kind: 'koncert', title: T.t('wiecz_r_beethovenowski_iv'), prog: 'bt', start: '19:00', end: '21:00', hall: 'koncertowa', series: T.t('wiecz_r_beethovenowski') },
    { id: 'e0f', d: 8, kind: 'koncert', title: T.t('wiecz_r_beethovenowski_v'), prog: 'bt', start: '19:00', end: '21:00', hall: 'koncertowa', series: T.t('wiecz_r_beethovenowski') },
    { id: 'e1', d: 9, kind: 'proba', title: T.t('pr_ba_tutti'), prog: 'sw', start: '10:00', end: '13:00', hall: 'koncertowa', dress: T.t('str_j_codzienny'), note: T.t('zaczynamy_od_kol_d_potem_suita_prosz_o_wyd') },
    { id: 'e2', d: 10, kind: 'gen', title: T.t('pr_ba_generalna'), prog: 'sw', start: '11:30', end: '14:00', was: '10:00–12:30', hall: 'koncertowa', dress: T.t('str_j_codzienny'), change: { by: 'Piotr Wrona', at: '8 gru, 16:20', why: 'nagranie radiowe w sali do 11:00' } },
    { id: 'e3', d: 11, kind: 'koncert', title: T.t('wi_teczna_podr'), prog: 'sw', start: '19:00', end: '21:00', meet: '18:15', hall: 'koncertowa', dress: T.t('str_j_koncertowy_czarny'), confirm: true, series: T.t('wi_teczna_podr') },
    { id: 'e4', d: 13, kind: 'wyjazd', title: T.t('koncert_wyjazdowy_wroc_aw'), prog: 'sw', start: '18:00', end: '20:00', meet: '12:00', hall: 'wroclaw', dress: T.t('str_j_koncertowy_czarny'), confirm: true, bus: T.t('autokar_12_15_spod_wej_cia_s_u_bowego_powr'), chat: 'wro', series: T.t('wi_teczna_podr') },
    { id: 'tp1', d: 35, kind: 'proba', title: T.t('pr_ba_tutti_przed_tras'), prog: 'sw', start: '10:00', end: '13:00', hall: 'koncertowa', dress: T.t('str_j_codzienny'), tour: 'tr1', note: T.t('pr_ba_na_miejscu_przed_wyjazdem_na_tras') },
    { id: 'tp2', d: 36, kind: 'proba', title: T.t('pr_ba_tutti_przed_tras'), prog: 'sw', start: '10:00', end: '13:00', hall: 'koncertowa', dress: T.t('str_j_codzienny'), tour: 'tr1' },
    { id: 'tp3', d: 37, kind: 'gen', title: T.t('pr_ba_generalna_przed_wyjazdem'), prog: 'sw', start: '10:00', end: '12:30', hall: 'koncertowa', dress: T.t('str_j_codzienny'), tour: 'tr1', note: T.t('ostatnia_pr_ba_w_filharmonii_wyjazd_7_styc') },
    { id: 'tc1', d: 38, kind: 'wyjazd', title: T.t('koncert_krak_w'), prog: 'sw', start: '19:00', end: '21:00', meet: '18:00', hall: 'krakow', dress: T.t('str_j_koncertowy_czarny'), confirm: true, tour: 'tr1', chat: 'tr1', bus: T.t('wyjazd_8_00_spod_wej_cia_s_u_bowego_przyja'), series: 'Trasa styczniowa' },
    { id: 'tc2', d: 39, kind: 'wyjazd', title: T.t('koncert_wroc_aw'), prog: 'sw', start: '19:00', end: '21:00', meet: '18:00', hall: 'wroclaw', dress: T.t('str_j_koncertowy_czarny'), confirm: true, tour: 'tr1', chat: 'tr1', bus: T.t('wyjazd_9_00_spod_hotelu_w_krakowie_przyjaz'), series: 'Trasa styczniowa' },
    { id: 'tc3', d: 40, kind: 'wyjazd', title: T.t('koncert_pozna'), prog: 'sw', start: '19:00', end: '21:00', meet: '18:00', hall: 'poznan', dress: T.t('str_j_koncertowy_czarny'), confirm: true, tour: 'tr1', chat: 'tr1', bus: T.t('wyjazd_8_30_spod_hotelu_we_wroc_awiu_przyj'), series: 'Trasa styczniowa' },
    { id: 'tc4', d: 41, kind: 'wyjazd', title: T.t('koncert_gda_sk'), prog: 'sw', start: '19:00', end: '21:00', meet: '18:00', hall: 'gdansk', dress: T.t('str_j_koncertowy_czarny'), confirm: true, tour: 'tr1', chat: 'tr1', bus: T.t('wyjazd_8_00_spod_hotelu_w_poznaniu_przyjaz'), series: 'Trasa styczniowa' },
    { id: 'tc5', d: 42, kind: 'wyjazd', title: T.t('koncert_warszawa'), prog: 'sw', start: '19:00', end: '21:00', meet: '18:00', hall: 'warszawa', dress: T.t('str_j_koncertowy_czarny'), confirm: true, tour: 'tr1', chat: 'tr1', bus: T.t('wyjazd_9_00_spod_hotelu_w_gda_sku_przyjazd'), series: 'Trasa styczniowa' },
    { id: 'e5', d: 15, kind: 'sekcyjna', title: T.t('pr_ba_sekcyjna_skrzypce_i'), prog: 'ny', start: '11:00', end: '13:00', hall: 'proby', sections: ['sk1'] },
    { id: 'e5b', d: 16, kind: 'sekcyjna', title: T.t('pr_ba_sekcyjna_blacha'), prog: 'ny', start: '11:00', end: '13:00', hall: 'proby', sections: ['hr', 'tp', 'pz', 'tb'] },
    { id: 'e6', d: 17, kind: 'kameralny', title: 'Kwartet w foyer', start: '18:00', end: '19:00', hall: 'foyer', sections: ['kw'] },
    { id: 'e7', d: 18, kind: 'edukacja', title: T.t('koncert_dla_szk'), start: '11:00', end: '12:00', hall: 'koncertowa', sections: ['mala'] },
    { id: 'e10', d: 22, kind: 'kameralny', title: T.t('kol_dowanie_w_foyer'), start: '17:00', end: '18:00', hall: 'foyer', sections: ['kw2'] },
    { id: 'e8', d: 29, kind: 'proba', title: T.t('pr_ba_tutti'), prog: 'ny', start: '10:00', end: '13:00', hall: 'koncertowa', dress: T.t('str_j_codzienny') },
    { id: 'e8b', d: 30, kind: 'gen', title: T.t('pr_ba_generalna'), prog: 'ny', start: '10:00', end: '12:30', hall: 'koncertowa', dress: T.t('str_j_codzienny') },
    { id: 'e9', d: 31, kind: 'koncert', title: T.t('koncert_noworoczny'), prog: 'ny', start: '19:00', end: '21:30', meet: '18:15', hall: 'koncertowa', dress: T.t('str_j_galowy'), confirm: true, chat: 'ny', series: T.t('koncert_noworoczny') },
    { id: 'eout', d: 20, kind: 'kameralny', title: 'Koncert poza sezonem', start: '18:00', end: '19:00', hall: 'kameralna', sections: ['kw'], outSeason: true }
  ];

  D.SECTIONS = [
    { id: 'sk1', name: 'Skrzypce I', instr: 'Skrzypce', target: 10, group: 'Smyczki' },
    { id: 'sk2', name: 'Skrzypce II', instr: 'Skrzypce', target: 10, group: 'Smyczki' },
    { id: 'alt', name: T.t('alt_wki'), instr: T.t('alt_wka'), target: 8, group: 'Smyczki' },
    { id: 'vc', name: 'Wiolonczele', instr: 'Wiolonczela', target: 6, group: 'Smyczki' },
    { id: 'kb', name: 'Kontrabasy', instr: 'Kontrabas', target: 4, group: 'Smyczki' },
    { id: 'fl', name: 'Flety', instr: 'Flet', target: 2, group: 'Drewno' },
    { id: 'ob', name: 'Oboje', instr: T.t('ob_j'), target: 2, group: 'Drewno' },
    { id: 'kl', name: 'Klarnety', instr: 'Klarnet', target: 2, group: 'Drewno' },
    { id: 'fg', name: 'Fagoty', instr: 'Fagot', target: 2, group: 'Drewno' },
    { id: 'hr', name: 'Waltornie', instr: 'Waltornia', target: 4, group: 'Blacha' },
    { id: 'tp', name: T.t('tr_bki'), instr: T.t('tr_bka'), target: 3, group: 'Blacha' },
    { id: 'pz', name: 'Puzony', instr: 'Puzon', target: 3, group: 'Blacha' },
    { id: 'tb', name: 'Tuba', instr: 'Tuba', target: 1, group: 'Blacha' },
    { id: 'perk', name: T.t('perkusja_i_kot_y'), instr: 'Perkusja', target: 4, group: 'Perkusja' },
    { id: 'hf', name: 'Harfa', instr: 'Harfa', target: 1, group: 'Inne' },
    { id: 'fp', name: 'Fortepian i czelesta', instr: 'Fortepian', target: 1, group: 'Inne' }
  ];
  D.sec = (id) => D.SECTIONS.find((s) => s.id === id) || { id, name: id, target: 0 };

  const R = {
    sk1: ['Magdalena Gil|Kierownik sekcji|1', T.t('agnieszka_adamczyk_zast_pca_kierownika_1'), T.t('bartosz_b_k_tutti_2'), 'Krzysztof Kasprzak|Tutti|2', 'Anna Nowak|Tutti|3', 'Katarzyna Sobczak|Tutti|3', T.t('marcin_wr_bel_tutti_4'), 'Lena Mazurek|Tutti|4', 'Damian Kowal|Tutti|5', 'Iwona Ptak|Tutti|5'],
    sk2: [T.t('joanna_domaga_a_kierownik_sekcji_1'), T.t('ewa_baran_zast_pca_kierownika_1'), T.t('rafa_zi_ba_tutti_2'), 'Monika Wrzos|Tutti|2', 'Paulina Szulc|Tutti|3', 'Grzegorz Nowicki|Tutti|3', 'Alicja Bury|Tutti|4', 'Sebastian Rak|Tutti|4', 'Weronika Kos|Tutti|5'],
    alt: ['Olga Pawlak|Kierownik sekcji|1', T.t('tadeusz_fik_zast_pca_kierownika_1'), 'Ilona Grab|Tutti|2', T.t('hubert_s_k_tutti_2'), 'Ada Wilczek|Tutti|3', T.t('roman_go_b_tutti_3'), 'Nina Czarnecka|Tutti|4', 'Piotr Wrona|Tutti|4'],
    vc: [T.t('micha_sowa_kierownik_sekcji_1'), T.t('beata_kmita_zast_pca_kierownika_1'), 'Jerzy Dudek|Tutti|2', 'Klara Witek|Tutti|2', 'Oskar Ruda|Tutti|3', 'Maja Pietras|Tutti|3'],
    kb: ['Natalia Krawiec|Kierownik sekcji|1', T.t('leszek_b_r_tutti_1'), T.t('artur_k_os_tutti_2'), T.t('emil_w_s_tutti_2')],
    fl: ['Julia Sarna|Solista grupy|', 'Konrad Lew|II flet|'],
    ob: ['Filip Adamczyk|Solista grupy|', T.t('dorota_mak_ii_ob_j')],
    kl: [T.t('adam_domaga_a_solista_grupy'), 'Wiktor Gaj|II klarnet|'],
    fg: ['Henryk Brzoza|Solista grupy|', 'Marta Lipa|II fagot|'],
    hr: [T.t('kamil_zaj_c_solista_grupy'), T.t('ludwik_b_kowski_ii_waltornia'), T.t('ewelina_szczygie_iii_waltornia'), T.t('marek_pi_ro_iv_waltornia')],
    tp: ['Igor Sobota|Solista grupy|', T.t('patryk_wilk_ii_tr_bka'), T.t('robert_grad_iii_tr_bka')],
    pz: ['Stefan Kruk|Solista grupy|', T.t('daniel_mr_z_ii_puzon'), T.t('ukasz_kalina_puzon_basowy')],
    tb: ['Zenon Wierzba|Solista grupy|'],
    perk: [T.t('szymon_bielak_kot_y'), 'Karol Kostka|Perkusja|', 'Ilona Dziedzic|Perkusja|', 'Bogdan Rzepa|Perkusja|'],
    hf: [T.t('aleksandra_uraw_harfa')],
    fp: ['Emilia Grzyb|Fortepian, czelesta|']
  };
  const slug = (n) => n.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l').replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '');
  D.PEOPLE = [];
  Object.keys(R).forEach((sec) => R[sec].forEach((row, i) => {
    const [n, pos, pul] = row.split('|');
    D.PEOPLE.push({ id: slug(n), n, sec, pos, pul: pul ? +pul : null, etat: true, tel: '+48 600 ' + (110 + D.PEOPLE.length) + ' ' + (200 + i * 7), mail: slug(n) + '@example.org', since: 2004 + ((D.PEOPLE.length * 7) % 20) });
  }));
  D.ini = (n) => n.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  D.person = function (id) {
    const added = ((window.T && window.T.S && window.T.S.freeAdded) || []).find((p) => p.id === id);
    const p = D.PEOPLE.find((x) => x.id === id) || D.FREE.find((x) => x.id === id) || D.STAGE.find((x) => x.id === id) || added;
    const o = D.OFFICE.find((x) => x.id === id);
    if (p && o) return Object.assign({}, p, { mail: o.mail, tel: o.tel, r: o.r, type: p.type || o.type, cat: p.cat || o.cat });
    return p || o || { id, n: id, sec: '' };
  };
  D.leadOf = (sec) => D.PEOPLE.find((p) => p.sec === sec && p.pos === 'Kierownik sekcji');
  D.deskOf = (id) => { const p = D.PEOPLE.find((x) => x.id === id); return p && p.pul ? p.pul : null; };
  D.deskMate = (id) => { const p = D.PEOPLE.find((x) => x.id === id); return p && p.pul ? D.PEOPLE.find((x) => x.sec === p.sec && x.pul === p.pul && x.id !== id) : null; };

  /* Performers outside the payroll. ver: profile verification, acc: has a Tutti account. No "from" rates: price is agreed per offer. */
  D.FREE = [
    { id: 'tomasz.jaworek', n: 'Tomasz Jaworek', type: T.t('muzyk_orkiestrowy'), instr: ['Skrzypce', T.t('alt_wka')], secs: ['sk1', 'sk2', 'alt'], city: T.t('krak_w'), range: 150, last: 'Koncert noworoczny 2025', status: 'Aktywny', acc: true, ver: 'none', photos: 2, yt: ['Bach, Partita d-moll: Chaconne', 'Kwartet Aurora, Libertango'], tel: '+48 601 220 340', mail: 'tomasz.jaworek@example.org', bio: T.t('skrzypek_i_altowiolista_absolwent_akademii'), free: true },
    { id: 'zofia.lipiec', n: 'Zofia Lipiec', type: T.t('muzyk_orkiestrowy'), instr: ['Skrzypce'], secs: ['sk1', 'sk2'], city: T.t('wroc_aw'), range: 300, last: T.t('wi_teczna_podr_2026'), status: 'Aktywny', acc: true, ver: 'ok', photos: 3, yt: ['Recital dyplomowy, 2021'], tel: '+48 602 118 902', mail: 'zofia.lipiec@example.org', bio: T.t('skrzypaczka_orkiestrowa_od_trzech_sezon_w'), free: true },
    { id: 'pawel.mazur', n: T.t('pawe_mazur'), type: T.t('muzyk_orkiestrowy'), instr: ['Waltornia'], secs: ['hr'], city: 'Katowice', range: 100, last: T.t('wiecz_r_beethovenowski_2025'), status: 'Aktywny', acc: true, ver: 'ok', photos: 1, yt: [], tel: '+48 603 400 129', mail: 'pawel.mazur@example.org', bio: 'Waltornista, muzyk sesyjny i orkiestrowy.', free: true },
    { id: 'helena.kruk', n: 'Helena Kruk', type: T.t('muzyk_orkiestrowy'), instr: ['Wiolonczela'], secs: ['vc'], city: 'Opole', range: 120, last: T.t('koncert_dla_szk_2025'), status: 'Aktywny', acc: true, ver: 'pending', photos: 2, yt: ['Elgar, Koncert wiolonczelowy, cz. I'], tel: '+48 604 771 008', mail: 'helena.kruk@example.org', bio: T.t('wiolonczelistka_pedagog_szko_y_muzycznej'), free: true },
    { id: 'igor.dabek', n: T.t('igor_d_bek'), type: T.t('muzyk_orkiestrowy'), instr: ['Kontrabas'], secs: ['kb'], city: T.t('krak_w'), range: 200, last: 'brak', status: 'Aktywny', acc: true, ver: 'none', photos: 0, yt: [], tel: '', mail: 'igor.dabek@example.org', bio: T.t('kontrabasista_jazzowy_i_klasyczny_telefon'), free: true },
    { id: 'laura.wilk', n: 'Laura Wilk', type: T.t('solista'), instr: ['Harfa'], secs: ['hf'], city: 'Warszawa', range: 400, last: 'brak', status: 'Zaproszona', acc: false, ver: 'none', photos: 0, yt: [], tel: '', mail: 'laura.wilk@example.org', bio: T.t('zaproszenie_do_bazy_zapisane_2_gru_osoba_z'), free: true },
    { id: 'jan.sikora', n: 'Jan Sikora', type: T.t('muzyk_orkiestrowy'), instr: ['Perkusja', T.t('kot_y')], secs: ['perk'], city: 'Katowice', range: 80, last: T.t('wi_teczna_podr_2025'), status: 'Aktywny', acc: true, ver: 'ok', photos: 1, yt: [], tel: '+48 606 902 113', mail: 'jan.sikora@example.org', bio: 'Perkusista orkiestrowy.', free: true },
    { id: 'aleksandra.sadowska', n: 'Aleksandra Sadowska', type: T.t('muzyk_orkiestrowy'), instr: ['Skrzypce'], secs: ['sk1', 'sk2'], city: 'Gliwice', range: 60, last: 'brak', status: 'Bez konta', acc: false, ver: 'none', photos: 0, yt: [], tel: '+48 607 115 440', mail: 'aleksandra.sadowska@example.org', bio: T.t('dodana_z_listy_kontakt_w_inspektora_nie_ma'), free: true }
  ];
  /* E-mails with an existing Tutti account (invite = push). Anything else = e-mail with a sign-up link. */
  D.hasAccount = (mail) => {
    const m = String(mail || '').trim().toLowerCase();
    if (!m) return false;
    if (D.PEOPLE.some((p) => p.mail === m) || D.OFFICE.some((p) => p.mail === m)) return true;
    const f = D.FREE.find((p) => p.mail === m);
    if (f) return !!f.acc;
    return /^(ola|marek|kasia|jan|anna)\./.test(m);
  };

  D.OFFICE = [
    { id: 'barbara.zielinska', n: T.t('barbara_zieli_ska'), r: 'Dyrektor naczelna', role: 'dyrekcja', cat: 'biuro', type: T.t('dyrekcja_naczelna'), tel: '+48 600 900 100', mail: 'b.zielinska@example.org' },
    { id: 'ewa.rogalska', n: 'Ewa Rogalska', r: 'Dyrektor artystyczna', role: 'dyrart', cat: 'biuro', type: T.t('dyrekcja_artystyczna'), tel: '+48 600 900 099', mail: 'e.rogalska@example.org' },
    { id: 'piotr.wrona', n: 'Piotr Wrona', r: T.t('inspektor_orkiestry'), role: 'inspektor', cat: 'biuro', type: T.t('inspektor_orkiestry'), tel: '+48 600 900 101', mail: 'p.wrona@example.org' },
    { id: 'joanna.lis', n: 'Joanna Lis', r: T.t('kadry'), role: 'kadry', cat: 'biuro', type: T.t('kadry'), tel: '+48 600 900 102', mail: 'j.lis@example.org' },
    { id: 'renata.sz', n: 'Renata Szymczak', r: T.t('ksi_gowo'), role: 'ksiegowosc', cat: 'biuro', type: T.t('ksi_gowo'), tel: '+48 600 900 106', mail: 'r.szymczak@example.org' },
    { id: 'kinga.dab', n: T.t('kinga_d_browska'), r: 'Biuro promocji', role: 'promocja', cat: 'biuro', type: T.t('biuro_promocji'), tel: '+48 600 900 107', mail: 'k.dabrowska@example.org' },
    { id: 'adam.lach', n: 'Adam Lach', r: 'Biuro koncertowe', role: 'koncertowe', cat: 'biuro', type: T.t('biuro_koncertowe'), tel: '+48 600 900 108', mail: 'a.lach@example.org' },
    { id: 'olga.mis', n: T.t('olga_mi'), r: T.t('dzia_edukacji'), role: 'edukacja', cat: 'biuro', type: T.t('dzia_edukacji'), tel: '+48 600 900 109', mail: 'o.mis@example.org' },
    { id: 'tomasz.kurek', n: 'Tomasz Kurek', r: 'Biblioteka nutowa', role: 'biblioteka', cat: 'biuro', type: 'Biblioteka nutowa', tel: '+48 600 900 105', mail: 't.kurek@example.org' },
    { id: 'marek.sowinski', n: T.t('marek_sowi_ski'), r: T.t('kierownik_brygady'), role: 'scena', cat: 'tech', type: T.t('kierownik_brygady'), tel: '+48 600 900 120', mail: 'm.sowinski@example.org' },
    { id: 'adam.lech', n: 'Adam Lech', r: T.t('cz_onek_brygady_technicznej'), role: 'scena', cat: 'tech', type: T.t('cz_onek_brygady_technicznej'), tel: '+48 600 900 124', mail: 'a.lech@example.org' },
    { id: 'lukasz.bem', n: T.t('ukasz_bem'), r: T.t('realizator_d_wi_ku'), role: 'dzwiek', cat: 'tech', type: T.t('realizator_d_wi_ku'), tel: '+48 600 900 121', mail: 'l.bem@example.org' },
    { id: 'irena.kot', n: 'Irena Kot', r: 'Inspicjentka', role: 'inspicjent', cat: 'tech', type: T.t('inspicjent'), tel: '+48 600 900 122', mail: 'i.kot@example.org' },
    { id: 'jerzy.fal', n: 'Jerzy Fal', r: T.t('administracja_budynku'), role: 'budynek', cat: 'tech', type: T.t('administracja_budynku'), tel: '+48 600 900 123', mail: 'j.fal@example.org' }
  ];

  /* Stage people who are not section members: conductor and host. */
  D.STAGE = [
    { id: 'aleksander.wisniowski', n: T.t('aleksander_wi_niowski'), type: T.t('dyrygent'), instr: ['Dyrygentura'], bio: 'Dyrygent etatowy Filharmonii Demo od 2019 roku. Prowadzi koncerty symfoniczne i noworoczne.', mail: 'a.wisniowski@example.org' },
    { id: 'karolina.maj', n: 'Karolina Maj', type: T.t('konferansjer'), instr: [T.t('prowadzenie_koncert_w')], bio: 'Dziennikarka muzyczna, prowadzi koncerty familijne, noworoczne i edukacyjne.', mail: 'karolina.maj@example.org' }
  ];

  /* Phone personas. cat = category, type = type within it. evf = which events the persona works at (overrides section logic). */
  D.PERS = {
    muzyk: { id: 'anna.nowak', n: 'Anna Nowak', role: 'Skrzypce I · tutti · pulpit 3', sec: 'sk1', etat: true, cat: 'wyk', type: T.t('muzyk_orkiestrowy'), label: 'Wykonawca z etatu (muzyk)' },
    kierownik: { id: 'magdalena.gil', n: 'Magdalena Gil', role: 'Skrzypce I · kierownik sekcji', sec: 'sk1', etat: true, lead: true, cat: 'wyk', type: T.t('muzyk_orkiestrowy'), label: 'Kierownik sekcji', bio: T.t('koncertmistrzyni_skrzypiec_i_od_2011_roku') },
    freelancer: { id: 'tomasz.jaworek', n: 'Tomasz Jaworek', role: T.t('skrzypce_alt_wka_spoza_etatu'), sec: null, etat: false, cat: 'wyk', type: T.t('muzyk_orkiestrowy'), label: 'Wykonawca spoza etatu' },
    pawel: { id: 'pawel.mazur', n: T.t('pawe_mazur'), role: T.t('waltornia_anga_na_tras'), sec: null, etat: false, cat: 'wyk', type: T.t('muzyk_orkiestrowy'), label: 'Wykonawca spoza etatu, trasa' },
    dyrygent: { id: 'aleksander.wisniowski', n: T.t('aleksander_wi_niowski'), role: 'Dyrygent etatowy', sec: null, etat: true, cat: 'wyk', type: T.t('dyrygent'), label: T.t('dyrygent'), evf: (e) => !e.sections && !!D.PROG[e.prog] && D.PROG[e.prog].cond === T.t('aleksander_wi_niowski') },
    konferansjer: { id: 'karolina.maj', n: 'Karolina Maj', role: T.t('konferansjerka_wsp_praca'), sec: null, etat: false, cat: 'wyk', type: T.t('konferansjer'), label: T.t('konferansjer'), evf: (e) => e.kind === 'koncert' || e.kind === 'edukacja' || (e.kind === 'wyjazd' && !!e.prog) },
    inspektor: { id: 'piotr.wrona', n: 'Piotr Wrona', role: T.t('inspektor_orkiestry_gra_w_alt_wkach'), sec: 'alt', etat: true, cat: 'biuro', type: T.t('inspektor_orkiestry'), label: 'Inspektor (gra w orkiestrze)', office: true, plays: true },
    'inspektor-biuro': { id: 'piotr.wrona', n: 'Piotr Wrona', role: T.t('inspektor_orkiestry'), sec: null, etat: true, cat: 'biuro', type: T.t('inspektor_orkiestry'), label: 'Inspektor bez roli muzyka', office: true, plays: false },
    technik: { id: 'marek.sowinski', n: T.t('marek_sowi_ski'), role: T.t('kierownik_brygady'), sec: null, etat: true, cat: 'tech', type: T.t('kierownik_brygady'), label: T.t('kierownik_brygady'), lead: true, evf: (e) => !D.HALLS[e.hall] || !D.HALLS[e.hall].ext || e.kind === 'wyjazd' },
    brygada: { id: 'adam.lech', n: 'Adam Lech', role: T.t('cz_onek_brygady_technicznej'), sec: null, etat: true, cat: 'tech', type: T.t('cz_onek_brygady_technicznej'), label: T.t('cz_onek_brygady'), evf: (e) => !D.HALLS[e.hall] || !D.HALLS[e.hall].ext || e.kind === 'wyjazd' }
  };

  /* Panel still uses demo quota numbers. The phone counts concerts from the schedule and leave days from the register. */
  const hash = (s) => String(s).split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7);
  D.hash = hash;
  const NORM_FIX = { 'anna.nowak': 38, 'magdalena.gil': 44, 'ewa.baran': 31, 'aleksander.wisniowski': 29, 'marek.sowinski': 0 };
  D.norm = (id) => ({ played: NORM_FIX[id] != null ? NORM_FIX[id] : 24 + (hash(id) % 22), norm: id === 'aleksander.wisniowski' ? 40 : 60 });
  D.LEAVE_DUE = 26;
  D.leaveBase = (id) => (id === 'anna.nowak' ? 10 : 4 + (hash(id) % 14));
  D.secInstr = (id) => (D.sec(id).instr || D.sec(id).name);

  /* Season templates: concert with preceding rehearsals, one ensemble assigned. off = days before the concert. */
  D.CYCLES = [
    { id: 'c5', name: T.t('koncert_5_pr_b'), items: [[-5, 'proba', T.t('pr_ba_tutti'), '10:00', '13:00'], [-4, 'proba', T.t('pr_ba_tutti'), '10:00', '13:00'], [-3, 'proba', T.t('pr_ba_tutti'), '10:00', '13:00'], [-2, 'proba', T.t('pr_ba_tutti'), '10:00', '13:00'], [-1, 'gen', T.t('pr_ba_generalna'), '10:00', '12:30'], [0, 'koncert', 'Koncert', '19:00', '21:00']] },
    { id: 'c3', name: T.t('koncert_3_pr_by'), items: [[-3, 'proba', T.t('pr_ba_tutti'), '10:00', '13:00'], [-2, 'proba', T.t('pr_ba_tutti'), '10:00', '13:00'], [-1, 'gen', T.t('pr_ba_generalna'), '10:00', '12:30'], [0, 'koncert', 'Koncert', '19:00', '21:00']] },
    { id: 'ck', name: T.t('koncert_kameralny_2_pr_by'), items: [[-2, 'proba', T.t('pr_ba_zespo_u'), '11:00', '13:00'], [-1, 'proba', T.t('pr_ba_zespo_u'), '11:00', '13:00'], [0, 'kameralny', 'Koncert kameralny', '18:00', '19:30']] }
  ];
  D.TEAMS = [['sym', 'Orkiestra symfoniczna', 62], ['kam', T.t('zesp_kameralny'), 8], ['kw', 'Kwartet foyer', 4]];
  D.ENSEMBLES = [
    { id: 'sym', name: 'Orkiestra symfoniczna', kind: 'symphony', kindLabel: 'Symfoniczny', sections: 16, members: 62, pins: 'cykl Koncerty symfoniczne · Koncert noworoczny' },
    { id: 'kam', name: T.t('zesp_kameralny'), kind: 'chamber', kindLabel: 'Kameralny', sections: 4, members: 8, pins: 'wydarzenie Recital kameralny' },
    { id: 'kw', name: 'Kwartet foyer', kind: 'chamber', kindLabel: 'Kameralny', sections: 2, members: 4, pins: 'cykl Koncerty foyer' }
  ];
  D.NUTY = {
    path: '',
    folders: [
      { path: 'sezon', name: 'Sezon 2026/2027', parent: '' },
      { path: 'sezon/swiateczna', name: T.t('wi_teczna_podr'), parent: 'sezon' },
      { path: 'sezon/noworoczny', name: 'Koncert noworoczny', parent: 'sezon' },
      { path: 'biblioteka', name: 'Biblioteka', parent: '' }
    ],
    files: [
      { path: 'sezon/swiateczna', name: 'Czajkowski_Dziadek_partytura.pdf', note: 'Partytura · wersja 2' },
      { path: 'sezon/swiateczna', name: 'Anderson_Sleigh_Ride.pdf', note: 'Partytura + partie' },
      { path: 'sezon/noworoczny', name: 'Strauss_Dunaj.pdf', note: 'Partytura' },
      { path: 'biblioteka', name: 'Beethoven_VII.pdf', note: 'Domena publiczna' }
    ]
  };
  D.HELP0 = [
    { id: 't1', subject: T.t('nie_wida_sk_adu_po_publikacji'), category: 'Koncerty i obsada', status: 'IN_PROGRESS', at: '8 gru, 11:20', messages: [
      { who: 'organization', name: 'Piotr Wrona', text: T.t('po_publikacji_sk_adu_wykonawcy_nie_widz_na'), at: '8 gru, 11:20' },
      { who: 'support', name: 'Wsparcie Tutti', text: T.t('sprawdzamy_publikacj_sezonu_odpowiemy_w_ty'), at: '8 gru, 14:05' }
    ] }
  ];

  /* Private gigs of one freelancer. Not in the philharmonic calendar. */
  D.GIGS = [
    { id: 'gw1', who: 'tomasz.jaworek', band: 'aurora', kind: T.t('lub'), title: T.t('lub_anny_i_marka'), with: 'Kwartet Aurora', role: 'I skrzypce i solo', d: 12, start: '15:00', end: '16:30', place: T.t('pa_ac_w_pszczynie'), pay: 900, solo: 'Schubert, Ave Maria', set: 'Pachelbel, Kanon · Mozart, Eine kleine Nachtmusik' },
    { id: 'gw2', who: 'tomasz.jaworek', band: 'aurora', kind: T.t('lub'), title: T.t('lub_ewy_i_piotra'), with: 'Kwartet Aurora', role: 'I skrzypce i solo', d: 19, start: '14:00', end: '15:30', place: 'Bazylika w Katowicach', pay: 900, solo: 'Bach, Arioso', set: T.t('vivaldi_zima_morricone_ob_j_gabriela') },
    { id: 'gw3', who: 'tomasz.jaworek', band: 'aurora', kind: T.t('lub'), title: T.t('lub_zofii_i_jana'), with: 'Kwartet Aurora', role: 'I skrzypce i solo', d: 27, start: '16:00', end: '17:30', place: T.t('dw_r_w_krzy_anowicach'), pay: 1100, solo: 'Gounod, Ave Maria', set: T.t('pachelbel_kanon_strauss_nad_pi_knym_modrym') },
    { id: 'gg1', who: 'tomasz.jaworek', band: 'lumen', kind: 'gala', title: T.t('gala_fundacji_wiat_o'), with: 'Duo Lumen', role: T.t('skrzypce_go_cinnie'), d: 18, start: '19:00', end: '21:30', place: 'Hotel Diament, Katowice', pay: 700, set: T.t('program_duetu_skrzypce_dokooptowane_na_ten') }
  ];
  D.GUEST_POS = {
    e3: [{ title: 'Skrzypce II', quantity: 1, accepted_count: 1 }],
    e4: [{ title: 'Skrzypce II', quantity: 1, accepted_count: 1 }],
    e9: [{ title: 'Skrzypce II', quantity: 2, accepted_count: 1 }, { title: 'Waltornia', quantity: 1, accepted_count: 0 }],
    e5: [{ title: 'Skrzypce I', quantity: 1, accepted_count: 0 }],
    e10: [{ title: 'I skrzypce', quantity: 1, accepted_count: 0 }]
  };
  D.SEED_OFFERS = [
    { id: 'o6', who: 'tomasz.jaworek', evs: ['e8', 'e8b', 'e9'], sec: 'sk2', rate: 1800, st: 'signed', sent: '2 gru', due: '6 gru', tpl: 'u2', why: T.t('doanga'), role: T.t('doanga_skrzypce_ii') },
    { id: 'o8', who: 'pawel.mazur', evs: ['tp1', 'tp2', 'tp3', 'tc1', 'tc2', 'tc3', 'tc4', 'tc5'], sec: 'hr', rate: 4200, st: 'signed', sent: '3 gru', due: '8 gru', tpl: 'u2', why: 'trasa', role: T.t('doanga_waltornia_trasa_styczniowa') }
  ];
  /* Invitation that already went out: Laura has no Tutti account. */
  D.MAIL0 = { id: 'laura', to: 'laura.wilk@example.org', greet: 'Lauro', from: 'Joanna Lis', fromRole: 'kadry', fromMail: 'j.lis@example.org', at: '2 grudnia 2026, 11:40', sentDay: 2, subject: T.t('filharmonia_demo_zaprasza_ci_do_tutti'), place: 'Harfa · solistka', placeNote: T.t('profil_uzupe_nisz_po_rejestracji'), lead: T.t('filharmonia_demo_zaprasza_ci_do_bazy_wykon'), noAccount: true };

  /* Draft season 2027/28 used in season planning. */
  D.DRAFT = [
    { id: 'p1', date: T.t('k_1_pa_2027'), title: 'Inauguracja sezonu 2027/28', prog: 'Mahler, I Symfonia D-dur', cond: T.t('aleksander_wi_niowski') },
    { id: 'p2', date: T.t('k_15_pa_2027'), title: T.t('wiecz_r_polski'), prog: T.t('moniuszko_kar_owicz_szymanowski'), cond: 'Ewa Rogalska' },
    { id: 'p3', date: '5 lis 2027', title: 'Brahms i Dvořák', prog: 'Brahms, Koncert skrzypcowy · Dvořák, IX Symfonia', cond: T.t('aleksander_wi_niowski') },
    { id: 'p4', date: '26 lis 2027', title: 'Rachmaninow', prog: T.t('ii_koncert_fortepianowy_ta_ce_symfoniczne'), cond: T.t('go_cinnie') }
  ];
  D.ROLES = {
    inspektor: { id: 'piotr.wrona', n: 'Piotr Wrona', r: T.t('inspektor_orkiestry'), greet: T.t('dzie_dobry_piotrze') },
    kadry: { id: 'joanna.lis', n: 'Joanna Lis', r: T.t('kadry'), greet: T.t('dzie_dobry_joanno') },
    dyrekcja: { id: 'barbara.zielinska', n: T.t('barbara_zieli_ska'), r: 'Dyrektor naczelna', greet: T.t('dzie_dobry_pani_dyrektor') },
    dyrart: { id: 'ewa.rogalska', n: 'Ewa Rogalska', r: 'Dyrektor artystyczna', greet: T.t('dzie_dobry_pani_dyrektor') }
  };
  /* One permission table for the admin screen and for the panel menu. Columns match the office roles. */
  D.PERM_COLS = [['dyrekcja', 'Dyrekcja'], ['inspektor', 'Inspektor'], ['kadry', T.t('kadry')], ['kierownik', 'Kierownik sekcji'], ['biblioteka', 'Biblioteka'], ['promocja', 'Promocja'], ['tech', 'Zaplecze tech.']];
  D.PERM = [
    { id: 'harm', name: 'Harmonogram: edycja', roles: ['dyrekcja', 'inspektor'] },
    { id: 'sezon', name: T.t('publikacja_sezonu_i_planowanie_sk_ad_w'), roles: ['dyrekcja', 'inspektor', 'dyrart'] },
    { id: 'skladReview', name: T.t('zatwierdzanie_i_zwrot_sk_adu'), roles: ['dyrekcja', 'inspektor', 'dyrart'] },
    { id: 'obsada', name: T.t('obsada_i_anga_e'), roles: ['dyrekcja', 'inspektor', 'kadry'] },
    { id: 'absKind', name: T.t('rodzaj_nieobecno_ci_i_komentarz'), roles: ['kadry'] },
    { id: 'urlopy', name: 'Urlopy wypoczynkowe: wpisywanie', roles: ['kadry'] },
    { id: 'umowy', name: 'Umowy i dane rozliczeniowe', roles: ['kadry'] },
    { id: 'weryf', name: 'Weryfikacja profili', roles: ['kadry'] },
    { id: 'komMand', name: T.t('komunikaty_obowi_zkowe'), roles: ['dyrekcja', 'inspektor'] },
    { id: 'komSec', name: 'Komunikaty do sekcji', roles: ['dyrekcja', 'inspektor', 'kierownik'] },
    { id: 'nuty', name: 'Nuty i Petrucci', roles: ['inspektor', 'biblioteka'] },
    { id: 'ogl', name: T.t('og_oszenia_na_rynku_pracy'), roles: ['dyrekcja', 'inspektor', 'kadry'] },
    { id: 'sale', name: T.t('sale_karta_i_dost_pno'), roles: ['dyrekcja', 'inspektor', 'promocja', 'tech'] },
    { id: 'rider', name: T.t('rider_techniczny_wype_nia_kierownik_brygad'), roles: ['inspektor', 'tech'] },
    { id: 'sklady', name: T.t('sk_ady_sekcji'), roles: ['dyrekcja', 'inspektor'] },
    { id: 'nieob', name: T.t('rejestr_nieobecno_ci'), roles: ['dyrekcja', 'inspektor', 'kadry'] },
    { id: 'admin', name: 'Administracja', roles: ['dyrekcja', 'inspektor', 'kadry'] }
  ].concat(D.FLAGS.diety ? [{ id: 'koszty', name: T.t('akceptacja_koszt_w'), roles: ['dyrekcja'] }] : []);
  D.can = (id, role) => { const p = D.PERM.find((x) => x.id === id); return !!(p && p.roles.indexOf(role || (window.T && T.S && T.S.role) || '') >= 0); };

  D.ABS_TYPES = ['Urlop wypoczynkowy', 'Zwolnienie lekarskie', 'Opieka', 'Delegacja', 'Inne'];

  D.TEMPLATES = [
    { id: 'tp1', name: T.t('pr_ba_tutti'), kind: 'proba', dur: '3 h', start: '10:00', end: '13:00', hall: 'koncertowa' },
    { id: 'tp2', name: T.t('pr_ba_generalna'), kind: 'gen', dur: '2,5 h', start: '10:00', end: '12:30', hall: 'koncertowa' },
    { id: 'tp3', name: 'Koncert symfoniczny', kind: 'koncert', dur: T.t('k_2_h_zbi_rka_45_min_przed'), start: '19:00', end: '21:00', hall: 'koncertowa' },
    { id: 'tp4', name: T.t('pr_ba_sekcyjna'), kind: 'sekcyjna', dur: '2 h', start: '11:00', end: '13:00', hall: 'proby' },
    { id: 'tp5', name: 'Koncert kameralny', kind: 'kameralny', dur: '1 h', start: '18:00', end: '19:00', hall: 'kameralna' },
    { id: 'tp6', name: T.t('przes_uchanie'), kind: 'przesluchanie', dur: '2 h', start: '10:00', end: '12:00', hall: 'koncertowa' }
  ];

  D.CONTRACTS = [
    { id: 'u1', name: T.t('umowa_o_dzie_o_koncert_z_pr_bami'), used: 14, upd: '3 lis 2026' },
    { id: 'u2', name: T.t('umowa_zlecenia_zast_pstwo_w_sezonie'), used: 6, upd: '12 wrz 2026' },
    { id: 'u3', name: 'Umowa: koncert kameralny poza etatem', used: 3, upd: T.t('k_20_pa_2026') },
    { id: 'u4', name: 'Aneks: zmiana terminu wydarzenia', used: 2, upd: '1 gru 2026' }
  ];

  D.init = function () {
    const msgs = {
      sk1: [
        { who: 'Magdalena Gil', text: T.t('na_jutrzejszej_pr_bie_zaczynamy_od_kol_d_s'), time: 'wczoraj 18:02' },
        { who: 'Agnieszka Adamczyk', text: T.t('poprawki_s_ju_w_aplikacji'), time: 'wczoraj 18:10' },
        { who: 'Magdalena Gil', text: T.t('tak_w_szczeg_ach_pr_by_plik_vl_i'), time: 'wczoraj 18:11' },
        { divider: true },
        { who: 'Krzysztof Kasprzak', text: T.t('kto_jedzie_jutro_z_okolic_dworca_m_j_samoc'), time: '8:41' },
        { who: 'Magdalena Gil', text: 'Przypominam: pulpity bez zmian, Marcin siada na czwartym.', time: '8:52' }
      ],
      alt: [{ who: 'Olga Pawlak', text: 'Na czwartym pulpicie siada Piotr Wrona. Smyczkowanie w suicie jest w nutach.', time: 'wczoraj 17:40' }],
      orch: [{ who: 'Piotr Wrona', text: T.t('pr_ba_generalna_w_czwartek_przesuni_ta_na'), time: 'wczoraj 16:21' }],
      wro: [{ who: 'Joanna Lis', text: T.t('lista_do_autokaru_jest_gotowa_kto_doje_d_a'), time: 'pon. 14:30' }, { who: T.t('adam_domaga_a'), text: T.t('doje_d_am_sam_wracam_w_poniedzia_ek_rano'), time: 'pon. 15:02' }],
      ny: [{ who: 'Piotr Wrona', text: T.t('obsada_na_koncert_noworoczny_b_dzie_komple'), time: '3 gru' }],
      dm: [{ who: 'Katarzyna Sobczak', text: T.t('bior_o_wki_i_gumk_na_pr_b_nie_musisz'), time: '7:58' }]
    };
    return {
      v: 6,
      revision: 0,
      updatedAt: Date.now(),
      who: 'muzyk',
      role: 'inspektor',
      onb: 'choose',
      onbData: { path: 'invite', has: false, mail: 'anna.nowak@example.org', lpass: '', type: T.t('muzyk_orkiestrowy'), pass: '', pass2: '', reg: false, priv: false, mkt: false, push: null, inviteKind: '', inviteId: '', officeRole: '', name: '' },
      prof: {
        'anna.nowak': { ver: 'ok', by: 'Filharmonia Demo (zatrudnienie)', photos: 3, yt: ['Kwartet Demo, Haydn op. 76 nr 3', 'Recital w foyer, 2025'] },
        'tomasz.jaworek': { ver: 'none', photos: 2, yt: ['Bach, Partita d-moll: Chaconne', 'Kwartet Aurora, Libertango'] }
      },
      ytDraft: '',
      jobs: [
        { id: 'j1', inst: 'Filharmonia Demo', own: true, kind: T.t('zast_pstwo'), title: 'Skrzypce II na Koncert noworoczny', instr: 'Skrzypce', city: 'Katowice', when: '29–31 gru 2026', body: T.t('dwie_pr_by_i_koncert_program_strauss_leh_r'), apps: ['zofia.lipiec'] },
        { id: 'j2', inst: 'Filharmonia Demo', own: true, kind: T.t('przes_uchanie'), title: T.t('przes_uchanie_na_stanowisko_tutti_skrzypce'), instr: 'Skrzypce', city: 'Katowice', when: '20 sty 2027', body: T.t('etat_od_sezonu_2027_28_program_mozart_konc'), apps: ['aleksandra.sadowska', 'tomasz.jaworek'] },
        { id: 'j3', inst: T.t('opera_l_ska_demo'), kind: 'Koncert', title: 'Waltornia na koncert plenerowy', instr: 'Waltornia', city: 'Bytom', when: '14 lut 2027', body: T.t('jeden_koncert_z_pr_b_w_dniu_wydarzenia'), apps: [] },
        { id: 'j4', inst: 'Orkiestra Kameralna Demo', kind: 'Etat', title: T.t('koncertmistrz_pe_ny_etat'), instr: 'Skrzypce', city: T.t('krak_w'), when: 'od wrz 2027', body: T.t('etat_koncertmistrza_przes_uchania_w_marcu'), apps: [] },
        { id: 'j5', inst: 'Festiwal Letni Demo', kind: 'Koncert', title: 'Konferansjer na gali festiwalu', instr: T.t('konferansjer'), city: 'Gliwice', when: '3 lip 2027', body: 'Prowadzenie gali otwarcia, scenariusz po stronie festiwalu.', apps: [] }
      ],
      jobF: 'all',
      jobForm: { kind: T.t('zast_pstwo'), title: '', instr: 'Skrzypce', when: '', body: '' },
      hallsAdded: {},
      hallForm: { name: '', cap: '', desc: '', stage: '', acoustic: '', sound: '', light: '', back: '' },
      filesAdded: [],
      scores: [],
      chamber: [],
      chamberNo: {},
      chamberArr: { piece: 'oboj', line: 'custom', counts: { vn: 2, cb: 1 } },
      secMoved: {},
      tplBody: {},
      officeInvites: [],
      officeIdentity: null,
      stageReady: {},
      availability: [
        { id: 'av-tj-dec', personId: 'tomasz.jaworek', from: '2026-12-24', to: '2026-12-26', reason: T.t('niedost_pny_w_aplikacji') },
        { id: 'av-tj-jan', personId: 'tomasz.jaworek', from: '2027-01-05', to: '2027-01-09', reason: T.t('niedost_pny_w_aplikacji') }
      ],
      rentalRequests: [],
      calls: [],
      bioSaved: {},
      imslp: { q: 'Beethoven Symfonia 7', sec: 'all' },
      mo: null,
      mq: { q: '', instr: 'all' },
      hireForm: { mail: '', instr: 'Skrzypce' },
      leaveForm: { who: 'anna.nowak', f: 28, t: 30 },
      cycleForm: { tpl: 'c5', d: 26, team: 'sym', title: T.t('koncert_kol_dowy'), hall: 'koncertowa' },
      cl: { view: 'web', tab: 'wyk', type: 'all', city: '', sel: null, hall: null, cap: 'all', inq: { date: '12 czerwca 2027', msg: 'Ceremonia o 15:00, potem koktajl. Prosimy o utwory klasyczne i filmowe.' }, sent: {}, active: {}, mstep: 'search' },
      ev: JSON.parse(JSON.stringify(D.EVENTS)),
      conf: { 'magdalena.gil:e3': true },
      ack: {},
      g: { view: 'list', filter: 'moje', day: 9 },
      chat: {
        list: [
          { id: 'sk1', name: 'Skrzypce I', kind: 'sec', meta: T.t('k_10_os_b_czat_sekcji'), count: 10, unread: 2, rule: T.t('czat_sekcji_tworzy_si_sam_ze_sk_adu_gdy_kt') },
          { id: 'alt', name: T.t('alt_wki'), kind: 'sec', meta: T.t('k_8_os_b_czat_sekcji'), count: 8, unread: 1, rule: T.t('czat_sekcji_tworzy_si_sam_ze_sk_adu_gdy_kt') },
          { id: 'orch', name: 'Orkiestra', kind: 'orch', meta: T.t('k_62_osoby_pisz_dyrekcja_i_inspektor'), count: 62, unread: 0, ro: true, rule: T.t('w_czacie_orkiestry_pisz_tylko_dyrekcja_i_i') },
          { id: 'wro', name: T.t('wyjazd_wroc_aw_13_gru'), kind: 'ev', meta: T.t('k_58_os_b_czat_wydarzenia'), count: 58, unread: 0, ev: 'e4', rule: T.t('czat_wydarzenia_obejmuje_ca_obsad_wyjazdu') },
          { id: 'tr1', name: 'Trasa styczniowa', kind: 'ev', meta: T.t('k_5_koncert_w_7_11_sty'), count: 62, unread: 0, ev: 'tc1', rule: T.t('czat_trasy_obejmuje_pr_by_na_miejscu_przej') },
          { id: 'ny', name: 'Koncert noworoczny', kind: 'ev', meta: T.t('k_60_os_b_czat_wydarzenia'), count: 60, unread: 0, ev: 'e9', rule: T.t('czat_wydarzenia_obejmuje_ca_obsad_koncertu') },
          { id: 'dm', name: 'Katarzyna Sobczak', kind: 'dm', meta: 'Skrzypce I · pulpit 3', count: 2, unread: 0, people: ['anna.nowak', 'katarzyna.sobczak'], rule: T.t('rozmow_prywatn_widzicie_tylko_wy_dwie') }
        ],
        msgs, muted: {}, read: {}, draft: '', sec: 'all', picked: {}, gname: ''
      },
      news: [
        { id: 'k1', from: 'Piotr Wrona', fromR: 'inspektor', date: T.t('dzi_8_05'), title: T.t('wyjazd_do_wroc_awia_niedziela_13_grudnia'), body: T.t('zbi_rka_o_12_00_przy_wej_ciu_s_u_bowym_aut'), mand: true, to: 'Obsada wyjazdu', aud: 'wro', n: 62, read: 41, readBy: { 'magdalena.gil': true }, reminded: false },
        { id: 'k2', from: 'Piotr Wrona', fromR: 'inspektor', date: 'wczoraj 16:20', title: T.t('pr_ba_generalna_10_grudnia_o_11_30'), body: T.t('przesuwamy_pr_b_o_p_torej_godziny_z_powodu'), mand: false, to: T.t('ca_a_orkiestra'), aud: 'all', n: 62, read: 55, readBy: {} },
        { id: 'k3', from: 'Magdalena Gil', fromR: 'kierownik sekcji', date: '7 gru', title: 'Poprawione smyczkowanie w suicie Czajkowskiego', body: T.t('nowy_pdf_jest_w_szczeg_ach_pr_by_prosz_prz'), mand: false, to: 'Skrzypce I', aud: 'sk1', n: 10, read: 9, readBy: { 'anna.nowak': true } },
        { id: 'k4', from: T.t('barbara_zieli_ska'), fromR: 'dyrektor', date: '1 gru', title: 'Plan sezonu 2027/28: konsultacje', body: T.t('propozycje_repertuarowe_zbieramy_do_ko_ca'), mand: false, to: T.t('ca_a_orkiestra'), aud: 'all', n: 62, read: 60, readBy: { 'anna.nowak': true } }
      ],
      abs: [
        { id: 'r1', who: 'kamil.zajac', sec: 'hr', type: 'Zwolnienie lekarskie', f: 28, t: 34, com: T.t('zabieg_planowy_zwolnienie_od_lekarza_w_za'), st: 'zgl', at: T.t('dzi_7_40'), isNew: true },
        { id: 'r2', who: 'joanna.domagala', sec: 'sk2', type: 'Urlop wypoczynkowy', f: 30, t: 33, com: T.t('urlop_uzgodniony_wcze_niej_z_dyrekcj'), st: 'zgl', at: 'wczoraj 19:02', isNew: true },
        { id: 'r3', who: 'anna.nowak', sec: 'sk1', type: 'Urlop wypoczynkowy', f: 22, t: 23, com: '', st: 'zgl', at: 'wczoraj 12:15', isNew: true },
        { id: 'r8', who: 'bartosz.bak', sec: 'sk1', type: 'Urlop wypoczynkowy', f: 3, t: 5, com: '', st: 'ok', at: '20 lis', byHr: true },
        { id: 'r9', who: 'olga.pawlak', sec: 'alt', type: 'Urlop wypoczynkowy', f: 26, t: 27, com: '', st: 'ok', at: '2 gru', byHr: true },
        { id: 'r4', who: 'michal.sowa', sec: 'vc', type: 'Delegacja', f: 14, t: 15, com: 'Jury konkursu wiolonczelowego.', st: 'ok', at: '28 lis' },
        { id: 'r5', who: 'olga.pawlak', sec: 'alt', type: 'Opieka', f: 2, t: 2, com: '', st: 'ok', at: '1 gru' },
        { id: 'r6', who: 'anna.nowak', sec: 'sk1', type: 'Opieka', f: 2, t: 2, com: 'Choroba dziecka.', st: 'ok', at: '1 gru' },
        { id: 'r7', who: 'anna.nowak', sec: 'sk1', type: 'Inne', f: -12, t: -12, com: '', st: 'anul', at: '10 lis' }
      ],
      absForm: { f: null, t: null, type: '', com: '', ev: null },
      offers: [
        { id: 'o1', who: 'zofia.lipiec', evs: ['e1', 'e2', 'e3', 'e4'], sec: 'sk2', rate: 2100, st: 'signed', sent: '20 lis', due: '25 lis', tpl: 'u1', why: 'wakat' },
        { id: 'o2', who: 'zofia.lipiec', evs: ['e8b', 'e9'], sec: 'sk2', rate: 2100, st: 'sent', sent: '7 gru', due: '12 gru', tpl: 'u1', why: 'wakat' },
        { id: 'o3', who: 'pawel.mazur', evs: ['e8', 'e8b', 'e9'], sec: 'hr', rate: 2400, st: 'sent', sent: '8 gru', due: '14 gru', tpl: 'u1', why: T.t('nieobecno') },
        { id: 'o4', who: 'anna.nowak', evs: ['e10'], sec: 'kw2', rate: 600, st: 'sent', sent: '8 gru', due: '15 gru', tpl: 'u3', why: 'dodatkowy koncert', role: 'I skrzypce w kwartecie' },
        { id: 'o5', who: 'tomasz.jaworek', evs: ['e5'], sec: 'sk1', rate: 450, st: 'sent', sent: '8 gru', due: '14 gru', tpl: 'u2', why: T.t('zast_pstwo_2'), role: T.t('zast_pstwo_skrzypce_i') },
        { id: 'o6', who: 'tomasz.jaworek', evs: ['e8', 'e8b', 'e9'], sec: 'sk2', rate: 1800, st: 'signed', sent: '2 gru', due: '6 gru', tpl: 'u2', why: T.t('doanga'), role: T.t('doanga_skrzypce_ii') },
        { id: 'o8', who: 'pawel.mazur', evs: ['tp1', 'tp2', 'tp3', 'tc1', 'tc2', 'tc3', 'tc4', 'tc5'], sec: 'hr', rate: 4200, st: 'signed', sent: '3 gru', due: '8 gru', tpl: 'u2', why: 'trasa', role: T.t('doanga_waltornia_trasa_styczniowa') }
      ],
      notif: [
        { id: 'n1', to: 'etat', ic: 'clock', title: T.t('zmiana_godziny_pr_by'), text: T.t('pr_ba_generalna_10_gru_11_30_14_00_by_o_10'), time: 'wczoraj 16:20', href: 'app/wydarzenie/e2' },
        { id: 'n2', to: 'etat', ic: 'megaphone', title: T.t('komunikat_obowi_zkowy'), text: T.t('wyjazd_do_wroc_awia_13_gru_potwierd_przecz'), time: T.t('dzi_8_05'), href: 'app/czat' },
        { id: 'n3', to: 'anna.nowak', ic: 'check', title: T.t('nieobecno_przyj_ta'), text: T.t('kadry_przyj_y_twoj_nieobecno_2_gru'), time: '1 gru', href: 'app/nieobecnosc/r6', read: true },
        { id: 'n4', to: 'anna.nowak', ic: 'briefcase', title: T.t('propozycja_anga_u'), text: T.t('kol_dowanie_w_foyer_22_gru_600_z_odpowiedz'), time: 'wczoraj 10:30', href: 'app/angaz/o4' },
        { id: 'n5', to: 'etat', ic: 'chat', title: 'Skrzypce I', text: T.t('krzysztof_kasprzak_kto_jedzie_jutro_z_okol'), time: '8:41', href: 'app/rozmowa/sk1' }
      ],
      nread: {},
      seats: ['magdalena.gil', 'agnieszka.adamczyk', 'bartosz.bak', 'krzysztof.kasprzak', 'anna.nowak', 'katarzyna.sobczak', 'marcin.wrobel', 'lena.mazurek', 'damian.kowal', 'iwona.ptak'],
      seatSel: null,
      subReq: {},
      invites: { kameralny: 'pending' },
      prefs: { theme: 'sys', chats: true, offers: true },
      consents: { mkt: false, share: true },
      gcal: null,
      appPay: { people: {}, institution: null, client: null },
      bio: { anna_nowak: { text: T.t('skrzypaczka_w_filharmonii_demo_od_2014_rok'), instr: T.t('skrzypce_alt_wka'), edu: 'Akademia muzyczna, klasa skrzypiec' } },
      officeTasks: [],
      techIssues: [],
      riders: {},
      costTotal: 9860,
      hist: [
        { at: '8 gru, 16:20', who: 'Piotr Wrona', what: T.t('zmieni_godzin_pr_ba_generalna_10_gru'), diff: '10:00–12:30 → 11:30–14:00', obj: T.t('harmonogram') },
        { at: '8 gru, 14:02', who: 'Piotr Wrona', what: T.t('wys_a_propozycj_anga_u_pawe_mazur'), diff: T.t('koncert_noworoczny_waltornia_2_400_z'), obj: T.t('obsada') },
        { at: '7 gru, 11:15', who: 'Tomasz Kurek', what: T.t('doda_plik_nut_czajkowski_partia_vl_i'), diff: 'wersja 2 (poprawione smyczkowanie)', obj: 'Nuty' },
        { at: '5 gru, 9:40', who: 'Joanna Lis', what: T.t('przyj_a_nieobecno_olga_pawlak'), diff: '2 gru', obj: T.t('nieobecno_ci') },
        { at: '1 gru, 12:00', who: T.t('barbara_zieli_ska'), what: T.t('opublikowa_a_plan_sezonu_2026_2027'), diff: 'wersja 4, 103 wydarzenia', obj: T.t('harmonogram') }
      ],
      p: {
        h: { view: 'month', sel: null, edit: null, add: null, notify: true, season: 'now', series: '', tab: 'details', showOut: false },
        o: { ev: 'e9', tab: 'angaze', fill: null, offer: null },
        nb: { q: '', st: 'open', tab: 'rej', lsec: 'sk1' },
        pl: { ev: 'p1', sec: 'sk1', pick: {}, acc: {}, added: [], published: false, lineups: {}, publishedSnap: null },
        b2: 'baza',
        sk: { team: 'sym', sec: 'sk2', picked: {} },
        b: { q: '', instr: 'all', sel: null, invite: null },
        k: { sel: 'k1', compose: false, form: { to: 'all', title: '', body: '', mand: true, push: true } },
        z: { tab: 'sale' },
        a: { tab: 'staff', tpl: 'u1' },
        costsOk: false,
        costRows: null
      },
      fr: { phone: 'app/grafik', panel: 'panel/nieobecnosci' },
      remind: {},
      sc: {},
      f: {
        r: { step: 'search', q: { type: 'Wesele', date: '12 czerwca 2027', city: 'Katowice', budget: '6 000', size: 'Kwartet' }, pick: 'aurora', inquiryId: null, inq: { hours: '3', place: T.t('dw_r_pod_lipami_katowice'), msg: 'Ceremonia o 15:00, potem koktajl. Prosimy o utwory klasyczne i filmowe.' }, st: 'none' },
        m: { tab: 'inbox', sel: 'q1', band: 'aurora', pkg: 'std', hours: 3, km: 40, extra: { sound: true, first: false }, sent: {}, arr: { piece: 'oboj', line: 'custom', counts: { vn: 2, cb: 1 }, ready: false }, arrAsk: null },
        clientInq: [],
        s: { add: false, form: { room: 'kameralna', d: 17, month: 12, year: 2026, start: '17:00', end: '21:00', client: 'Konferencja Demo Tech', kind: 'Wynajem komercyjny' }, extra: [] }
      },
      ui: {}
    };
  };
})();
