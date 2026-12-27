/* Page chrome, start page, top-level view and boot. */
(function () {
  const T = window.T, ic = T.ic;
  T.logo = (size) => '<svg width="' + (size || 26) + '" height="' + (size || 26) + '" viewBox="0 0 28 28" aria-hidden="true"><path d="M2 9h24M2 13h24M2 17h24M2 21h24" stroke="currentColor" stroke-width="1.2" opacity=".55"/><ellipse cx="11" cy="19" rx="3.6" ry="2.7" transform="rotate(-20 11 19)" fill="currentColor"/><path d="M14.2 18.2V4.5c2.6 1.4 5.4 2.2 7.5 5" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>';

  const NAV = [
    ['start', T.t('start'), ''],
    ['app', T.t('aplikacja_wykonawcy'), 'app/grafik', '1'],
    ['praca', T.t('w_asna_praca'), 'app/joby', '2', 'persona', 'freelancer'],
    ['panel', T.t('panel_biura'), 'panel/pulpit', '1'],
    ['diety', T.t('diety_i_koszty'), 'panel/zasoby', '3', 'zTab', 'diety'],
    ['scen', T.t('scenariusze'), 'scen/nieobecnosc', ''],
    ['klient', T.t('dla_klient_w'), 'klient/web', '4–5'],
    ['sala', T.t('zarz_dca_sali'), 'sala', '5'],
    ['future', T.t('przysz_e_modu_y'), 'future/manager', '4–6'],
    ['mapa', T.t('mapa_flow'), 'mapa', ''],
    ['architektura', T.t('architektura_systemu'), 'architektura', '']
  ];
  const STAGE2 = { joby: 1, job: 1, profil: 1, weryfikacja: 1, wizytowka: 1, 'rynek-pracy': 1, ogloszenie: 1, rozliczenia: 1 };
  T.chrome = function (area) {
    const r = T.route();
    const onDiety = r.area === 'panel' && r.screen === 'zasoby' && T.S.p && T.S.p.z && T.S.p.z.tab === 'diety';
    const on = (n) => n[0] === 'praca' ? r.area === 'app' && !!STAGE2[r.screen] : n[0] === 'diety' ? onDiety : n[0] === 'app' ? area === 'app' && !STAGE2[r.screen] : n[0] === 'panel' ? area === 'panel' && !onDiety : n[0] === area;
    const langOpen = !!(T.S.ui && T.S.ui.langOpen);
    const langItem = (code, name) => '<button type="button" class="lang-opt' + (T.locale === code ? ' on' : '') + '" role="option" aria-selected="' + (T.locale === code ? 'true' : 'false') + '" data-a="locale" data-v="' + code + '"><span>' + name + '</span>' + (T.locale === code ? ic('check') : '') + '</button>';
    return '<header class="chrome"><a class="brand" href="#/" aria-label="' + T.t('strona_startowa_mockupu') + '">' + '<span style="color:#5A1730;display:flex">' + T.logo(26) + '</span><b>Tutti</b><small>' + T.t('mockup_nazwa_robocza') + '</small></a>'
      + '<div class="cnav-box"><button type="button" class="cnav-go left" data-a="cnavGo" data-v="-1" aria-label="' + T.t('przewin_w_lewo') + '">' + ic('back') + '</button><nav class="cnav" aria-label="' + T.t('cz_ci_mockupu') + '">' + NAV.map((n) => '<a href="#/' + n[2] + '"' + (n[4] ? ' data-a="' + n[4] + '" data-v="' + n[5] + '"' : '') + (on(n) ? ' class="on" aria-current="page"' : '') + '>' + n[1] + (n[3] ? ' ' + T.etap(n[3]) : '') + '</a>').join('') + '</nav><button type="button" class="cnav-go right" data-a="cnavGo" data-v="1" aria-label="' + T.t('przewin_w_prawo') + '">' + ic('chev') + '</button></div>'
      + '<div class="lang"><button type="button" class="reset lang-btn" data-a="langMenu" aria-expanded="' + (langOpen ? 'true' : 'false') + '" aria-haspopup="listbox" aria-label="' + T.t('j_zyk') + '">' + T.t('j_zyk') + '</button>'
      + (langOpen ? '<div class="lang-menu" role="listbox" aria-label="' + T.t('j_zyk') + '">' + langItem('pl', 'Polski') + langItem('en', 'English') + '</div>' : '')
      + '</div>'
      + '<button type="button" class="reset reset-ico" data-a="reset" title="' + T.t('przywraca_dane_demo_do_stanu_pocz_tkowego') + '" aria-label="' + T.t('resetuj_demo') + '">' + ic('refresh') + '</button></header>';
  };

  const roleCard = (tag, name, who, text, href, act, v, stage) => '<article class="role">' + (tag ? '<span style="display:flex;gap:6px;flex-wrap:wrap"><span class="b ' + (tag === T.t('koncepcja') ? 'wn' : 'v') + '">' + tag + '</span>' + T.etap(stage) + '</span>' : '') + '<h3 class="serif">' + name + '</h3><span class="mut" style="font-size:14px;margin-top:-6px">' + who + '</span><p>' + text + '</p><div class="acts"><a class="btn l sm" href="#/' + href + '"' + (act ? ' data-a="' + act + '" data-v="' + v + '"' : '') + '>' + T.t('otw_rz') + ' ' + ic('chev') + '</a></div></article>';

  T.V.start = function () {
    let h = '<section class="hero"><div class="wrap"><div style="display:flex;flex-direction:column;gap:20px"><span style="display:flex;align-items:center;gap:10px;color:#FFFFFF">' + T.logo(40) + '<span class="serif" style="font-size:30px">Tutti</span><span class="b" style="background:rgba(255,255,255,.14);color:#FFFFFF">' + T.t('nazwa_robocza') + '</span></span>'
      + '<h1 class="serif">' + T.t('jeden_grafik_dla_ca_ej_orkiestry') + '</h1><p>' + T.t('klikalny_mockup_platformy_dla_instytucji_m') + '</p>'
      + '<div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn" style="background:#FFFFFF;color:#5A1730;border-color:#FFFFFF" href="#/scen/nieobecnosc">' + ic('play') + ' ' + T.t('zacznij_od_scenariusza') + '</a><a class="btn" style="background:transparent;border-color:rgba(255,255,255,.6)" href="#/mapa">' + ic('route') + ' ' + T.t('mapa_flow') + '</a></div></div>'
      + '<div class="howto"><b style="font-size:17px">' + T.t('jak_przegl_da_mockup') + '</b><ol><li>' + T.t('wybierz_rol_poni_ej_albo_przejd_scenariusz') + '</li><li>' + T.t('wszystko_jest_klikalne_formularze_zapisuj') + '</li><li>' + T.t('mapa_flow_pokazuje_wszystkie_ekrany_i_prze') + '</li><li>„' + T.t('resetuj_demo_w_g_rnym_pasku_przywraca_dane') + '</li></ol></div></div></section>';
    const D = T.D, grp = (c, inner) => '<div class="cat-h"><h3 class="serif">' + D.CATS[c].name + '</h3><span class="mut" style="font-size:14px">' + D.CATS[c].who + '</span></div><div class="roles">' + inner + '</div>';
    h += '<section class="sec"><div class="wrap" style="display:flex;flex-direction:column;gap:22px"><div><h2 class="serif">' + T.t('kto_korzysta') + '</h2><p class="mut" style="margin:6px 0 0;max-width:70ch">' + T.t('trzy_kategorie_os_b_w_instytucji_wykonawcy') + '</p></div>'
      + grp('wyk', roleCard(T.t('aplikacja'), T.t('wykonawca_z_etatu'), 'Anna Nowak, muzyk, Skrzypce I', T.t('grafik_z_pr_bami_i_koncertami_nuty_do_pobr'), 'app/trasa', 'persona', 'muzyk', 1)
        + roleCard(T.t('aplikacja'), T.t('kierownik_sekcji'), 'Magdalena Gil, Skrzypce I', T.t('obsada_sekcji_na_ka_de_wydarzenie_i_rozsad'), 'app/sekcja', 'persona', 'kierownik', 1)
        + roleCard(T.t('aplikacja'), T.t('wykonawca_spoza_etatu'), 'Tomasz Jaworek, skrzypek z Krakowa', T.t('na_anga_w_filharmonii_dostaje_aplikacj_do'), 'app/joby', 'persona', 'freelancer', '1–2')
        + roleCard(T.t('aplikacja'), T.t('dyrygent'), T.t('aleksander_wi_niowski'), T.t('grafik_pr_b_i_koncert_w_kt_re_prowadzi_ora'), 'app/grafik', 'persona', 'dyrygent', 1)
        + roleCard(T.t('aplikacja'), T.t('konferansjer'), 'Karolina Maj', T.t('koncerty_do_poprowadzenia_scenariusz_i_mat'), 'app/grafik', 'persona', 'konferansjer', 1))
      + grp('biuro', roleCard(T.t('panel_plus_telefon'), T.t('inspektor_orkiestry'), 'Piotr Wrona', T.t('w_telefonie_jedna_zak_adka_sk_ady_z_filtre'), 'panel/harmonogram', 'role', 'inspektor', 1)
        + roleCard(T.t('panel'), T.t('kadry'), 'Joanna Lis', T.t('rejestr_nieobecno_ci_wpisywanie_urlop_w_wy'), 'panel/nieobecnosci', 'role', 'kadry', 1)
        + roleCard(T.t('panel'), T.t('dyrekcja'), T.t('barbara_zieli_ska'), T.t('publikacja_sezonu_akceptacja_koszt_w_stan'), 'panel/pulpit', 'role', 'dyrekcja', 1))
      + grp('tech', roleCard(T.t('aplikacja'), T.t('kierownik_brygady'), T.t('marek_sowi_ski'), T.t('wype_nia_rider_techniczny_krzes_a_pulpity'), 'app/trasa', 'persona', 'technik', 1)
        + roleCard(T.t('aplikacja'), T.t('cz_onek_brygady_technicznej'), 'Adam Lech', T.t('grafik_monta_y_i_rider_zapisany_przez_kier'), 'app/grafik', 'persona', 'brygada', 1))
      + '<div class="cat-h"><h3 class="serif">' + T.t('klienci') + '</h3><span class="mut" style="font-size:14px">' + T.t('osoby_kt_re_szukaj_wykonawcy_albo_sali') + '</span></div><div class="roles">'
      + roleCard(T.t('dla_klient_w'), T.t('klient_wydarzenia'), T.t('organizator_para_m_oda_festiwal'), T.t('wyszukiwarka_wykonawc_w_web_i_mobile_typ_m'), 'klient/web', '', '', 4)
      + roleCard(T.t('dla_klient_w'), T.t('najemca_sali'), 'firma, fundacja, organizator', T.t('wyszukiwarka_sal_z_bazy_venue_scout_i_asys'), 'klient/web', 'clTab', 'sale', 5)
      + '</div>'
      + '<div class="cat-h"><h3 class="serif">' + T.t('zarz_dcy_sal') + '</h3><span class="mut" style="font-size:14px">' + T.t('osobne_konto_instytucji_nie_klienta') + '</span></div><div class="roles">'
      + roleCard(T.t('osobne_konto'), T.t('zarz_dca_sali'), 'dom kultury, klub, filharmonia, teatr', T.t('konto_nale_y_do_instytucji_kt_ra_prowadzi'), 'sala', '', '', 5)
      + roleCard(T.t('koncepcja'), T.t('manager_zespo_u'), 'Kwartet Aurora', T.t('skrzynka_zapyta_oferta_z_kalkulacj_ceny_ka'), 'future/manager', '', '', 4)
      + roleCard(T.t('koncepcja'), T.t('aran_acje_ai'), T.t('zespo_y_kameralne_klasyczne'), T.t('szybka_aran_acja_utworu_na_konkretny_sk_ad'), 'future/manager', 'mTab', 'arr', 6)
      + '</div>';
    h += '<div class="box"><div class="hd"><h3 style="margin:0">' + T.t('typy_w_kategoriach') + '</h3><span class="mut" style="font-size:13px">' + T.t('typ_ustawia_si_w_profilu_i_przy_zaproszeni') + '</span></div><div class="tw"><table class="tbl"><thead><tr><th scope="col" style="width:22%">' + T.t('kategoria') + '</th><th scope="col">' + T.t('typy') + '</th></tr></thead><tbody>' + Object.keys(D.CATS).map((c) => '<tr><th scope="row" style="text-align:left"><b>' + D.CATS[c].name + '</b><br><span class="mut" style="font-size:12px;font-weight:500">' + D.CATS[c].who + '</span></th><td><span style="display:flex;gap:6px;flex-wrap:wrap">' + D.CATS[c].types.map((t) => '<span class="b">' + t + '</span>').join('') + '</span></td></tr>').join('') + '</tbody></table></div></div>';
    h += '</div></section>';
    const VM = window.T_VENUES_META || {};
    const NEW = [
      [T.t('trasa_hotele_przejazdy'), T.t('pr_by_4_6_stycznia_w_filharmonii_potem_pi'), 'app/trasa', 1],
      [T.t('joby_jednego_wykonawcy'), T.t('tomasz_jaworek_ma_w_telefonie_trzy_luby_z'), 'app/joby', 2],
      [T.t('baza_sal_venue'), (VM.count || 0) + ' sal z cennikiem w ' + (VM.cities || 0) + T.t('miastach_powy_ej_50_tys_mieszka_c_w') + (VM.at ? ', zrzut z ' + new Date(VM.at).toLocaleDateString('pl-PL') : '') + T.t('szukaj_klient_manager_zespo_u_i_inspektor'), 'klient/web', 5],
      [T.t('wykonawca_zamiast_muzyka'), T.t('kategorie_wykonawcy_biuro_i_zaplecze_techn'), 'app/grafik', 1],
      [T.t('start_i_dost_p'), T.t('samodzielna_rejestracja_logowanie_albo_zap'), 'app/mail', 1],
      [T.t('inspektor_w_telefonie'), T.t('sk_ady_z_filtrem_brak_w_zaproszenie_mailem'), 'app/braki', 1],
      [T.t('sale_instytucji'), T.t('dodawanie_sali_z_opisem_i_danymi_techniczn'), 'panel/zasoby', 1],
      [T.t('nuty_profil_rynek'), T.t('biblioteka_nut_jest_z_filharmoni_petrucci'), 'app/rynek-pracy', 2],
      [T.t('planowanie_sezonu'), T.t('szablon_cyklu_koncert_5_pr_b_jeden_sk_ad_n'), 'panel/planowanie', 1],
      [T.t('aran_acje_ai_dla_kameralist_w'), T.t('zesp_kameralny_klasyczny_generuje_utw_r_na'), 'future/manager', 6],
      [T.t('urlopy'), T.t('kadry_wpisuj_urlopy_wypoczynkowe_panel_pok'), 'panel/nieobecnosci', 1],
      [T.t('diety_i_koszty_trasy'), T.t('stawk_wpisuje_si_przy_propozycji_diety_kwo'), 'panel/obsada', 3]
    ];
    h += '<section class="sec"><div class="wrap" style="display:flex;flex-direction:column;gap:22px"><div><h2 class="serif">' + T.t('co_nowego_w_tej_wersji') + '</h2><p class="mut" style="margin:6px 0 0;max-width:70ch">' + T.t('zmiany_z_ostatniej_listy_wymaga_ka_da_kart') + '</p></div><div class="prog">'
      + NEW.map((x) => '<a href="#/' + x[2] + '"' + (x[2] === 'app/braki' ? ' data-a="persona" data-v="inspektor"' : x[2] === 'app/joby' ? ' data-a="persona" data-v="freelancer"' : x[2] === 'app/trasa' ? ' data-a="persona" data-v="muzyk"' : x[2] === 'app/start' ? ' data-a="onbEnd"' : x[2] === 'klient/web' ? ' data-a="clTab" data-v="sale"' : x[0] === T.t('aran_acje_ai_dla_kameralist_w') ? ' data-a="mTab" data-v="arr"' : '') + '>' + T.etap(x[3]) + '<h3 class="serif" style="margin:0;font-size:24px">' + x[0] + '</h3><span style="color:#4A3D42;line-height:1.5">' + x[1] + '</span><span style="font-weight:600;color:#5A1730;display:flex;gap:6px;align-items:center">' + T.t('zobacz') + ic('chev') + '</span></a>').join('')
      + '</div></div></section>';
    h += '<section class="sec"><div class="wrap" style="display:flex;flex-direction:column;gap:22px"><div><h2 class="serif">' + T.t('cztery_scenariusze') + '</h2><p class="mut" style="margin:6px 0 0;max-width:70ch">' + T.t('telefon_i_panel_obok_siebie_ka_dy_krok_mo') + '</p></div><div class="prog">'
      + [['nieobecnosc', T.t('nieobecno_i_doanga'), T.t('ewa_baran_zg_asza_nieobecno_kadry_widz_rod'), T.t('k_6_krok_w')], ['komunikat', T.t('komunikat_obowi_zkowy'), T.t('inspektor_wysy_a_informacj_o_wyje_dzie_wyk'), T.t('kroki_4')], ['zmiana', T.t('zmiana_w_harmonogramie'), T.t('pr_ba_generalna_przesuni_ta_o_p_torej_godz'), T.t('kroki_4')], ['braki', T.t('braki_w_sk_adzie'), T.t('inspektor_filtruje_sk_ady_wybiera_osoby_i'), T.t('kroki_4')]].map((s) => '<a href="#/scen/' + s[0] + '"><span class="b v" style="align-self:flex-start">' + s[3] + '</span><h3 class="serif" style="margin:0;font-size:26px">' + s[1] + '</h3><span style="color:#4A3D42;line-height:1.5">' + s[2] + '</span><span style="font-weight:600;color:#5A1730;display:flex;gap:6px;align-items:center">' + T.t('przejd_scenariusz') + ' ' + ic('chev') + '</span></a>').join('')
      + '</div></div></section>';
    const dec = [
      [T.t('pulpit_jako_kolejka'), T.t('panel_otwiera_si_list_rzeczy_do_zrobienia')],
      [T.t('menu_panelu_w_grupach'), T.t('zamiast_kilkunastu_p_askich_pozycji_plan_l')],
      [T.t('komunikat_obowi_zkowy_w_czacie'), T.t('przypi_ty_na_g_rze_listy_czat_w_z_przycisk')],
      [T.t('zmiana_zawsze_z_r_nic'), T.t('k_11_30_14_00_by_o_10_00_12_30_kto_zmieni_i')],
      [T.t('nieobecno_pokazuje_skutki'), T.t('wykonawca_widzi_kt_rych_pr_b_i_koncert_w_d')],
      [T.t('prywatno_widoczna_na_ekranie'), T.t('rodzaj_nieobecno_ci_i_komentarz_widz_tylko')],
      [T.t('anga_w_jednym_w_tku'), T.t('propozycja_odpowied_w_telefonie_umowa_z_sz')],
      ['Powiadomienie prowadzi do kontekstu', T.t('push_o_zmianie_otwiera_t_konkretn_pr_b_kom')]
    ];
    h += '<section class="sec" style="padding-bottom:64px"><div class="wrap" style="display:flex;flex-direction:column;gap:22px"><div><h2 class="serif">' + T.t('co_proponujemy_wzgl_dem_miro') + '</h2><p class="mut" style="margin:6px 0 0;max-width:70ch">' + T.t('ekrany_z_obu_board_w_s_w_mockupie_poni_ej') + '</p></div><div class="dec">' + dec.map((d, i) => '<div><span class="k">' + (i + 1) + '</span><p><b>' + d[0] + '.</b> ' + d[1] + '</p></div>').join('') + '</div><p class="mut" style="margin:8px 0 0;font-size:14px;max-width:80ch">' + T.t('mockup_pokazuje_ux_i_przep_ywy_nie_jest_ko') + '</p></div></section>';
    return h;
  };

  T.view = function () {
    let r = T.route();
    if ((r.area === 'klient' && r.screen === 'sala') || (r.area === 'future' && r.screen === 'sale')) { history.replaceState(null, '', '#/sala'); r = T.route(); }
    if (r.area === 'future' && r.screen !== 'manager') { history.replaceState(null, '', r.screen === 'rynek' ? '#/klient/mobile' : '#/future/manager'); r = T.route(); }
    const area = T.V[r.area] ? r.area : 'start';
    let body = T.V[area](r);
    if (area !== 'panel' && area !== 'scen' && T.S.ui.toast) body += '<div class="toast pg" role="status">' + T.S.ui.toast + '</div>';
    return T.chrome(area) + '<main id="main">' + body + '</main>';
  };

  let last = null;
  window.addEventListener('hashchange', function () {
    const r = T.route();
    const k = r.area + '/' + (r.area === 'app' ? '' : r.screen);
    if (!T._keepUi) { T.S.ui.drawer = null; T.S.ui.modal = null; T.S.ui.langOpen = false; }
    T.S.ui.scenAt = null;
    T._keepUi = false;
    if (r.area !== 'app' && r.area !== 'klient') { T.S.ui.ps = null; T.S.ui.pm = null; }
    T.render();
    if (k !== last) window.scrollTo({ top: 0, behavior: 'instant' });
    last = k;
  });
  window.addEventListener('resize', T.fit);
  window.addEventListener('storage', function (ev) {
    if (!ev || ev.key !== 'tutti-demo-v4' || ev.newValue == null) return;
    if (!T.applyRemoteState(ev.newValue)) return;
    if (T.syncSeed) T.syncSeed();
    if (T.syncPeople) T.syncPeople();
    if (T.syncHalls) T.syncHalls();
    T.render();
  });
  T.load();
  T.fit();
  last = T.route().area + '/' + T.route().screen;
  T.render();
})();
