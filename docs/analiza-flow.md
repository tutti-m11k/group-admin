# Analiza flow użytkowników i luk między aplikacjami

## Mapa flow, 22 grudnia 2026

Mapa pokazuje telefon, panel i backend. Składy, Szukaj i Propozycje są osobnymi ekranami. Panel ma Skład i Doangaż. Późniejsze etapy są kreskowane. Rysunki poniżej mapy opisują doangaż, publikację składu i ICS.

## Zrównanie z aplikacją, 22 grudnia 2026

Telefon inspektora ma Składy, Szukaj i Propozycje. Braki są filtrem listy. SMS otwiera Wiadomości i nie zostawia potwierdzenia wysłania. Propozycje pokazują przyjęcie albo odmowę. Prośba o zastępstwo, która zostawała tylko na telefonie, zniknęła z sekcji, pulpitu i mapy. Etat nie powstaje z tego zaproszenia.

## Czwarty przegląd, 17 grudnia 2026

Stan zasobów `?v=22`. Trzy luki z tego przeglądu są domknięte.

Wraca: śluby 12, 19 i 27 grudnia oraz gala 18 grudnia blokują Tomasza w wyszukiwarce, w profilu i w kalendarzu Kwartetu Aurora, Duo Lumen oraz jego karty solowej. W te dni nie da się wysłać drugiej propozycji. Przykładowy mail jest zaproszeniem Laury Wilk (`laura.wilk@example.org`, brak konta). Nowy mail z bazy, z telefonu inspektora albo z zaproszenia do panelu pojawia się nad tą kartką, a przycisk otwiera właśnie ten list. Propozycja Zofii Lipiec (`o2`) obejmuje 30 i 31 grudnia. Umowa Tomasza (`o6`) zostaje na 29, 30 i 31 grudnia, bo 29 grudnia Skrzypce II są już pełne.

Świadome skróty: nawigacja, regulamin, PDF umowy, pomoc i wynajem na siatce harmonogramu kończą się komunikatem.

## Po poprawkach, 17 grudnia 2026

Luki z trzeciego przeglądu są domknięte w `?v=17`. Aranżacja trafia do biblioteki nut, do telefonu członka zespołu kameralnego filharmonii i do oferty klienta, gdy prosił o utwór. Skład ustawia się licznikami instrumentów. Inspektor widzi scenę gotową i rider w telefonie oraz w szufladzie wydarzenia.

W `?v=18` siedem przycisków, które kończyły się samym komunikatem, zapisuje stan. Archiwum 2025/26 i szkic 2027/28 przełączają harmonogram. Przeniesienie osoby zmienia jej sekcję. Szablon umowy i zaproszenie do panelu zostają na liście. Odesłanie kosztorysu tworzy zadanie inspektora. Zapis wizytówki widać w profilu. Połączenie z kontaktów zostaje przy osobie jako „rozmowa dziś”.

## Trzeci przegląd, 17 grudnia 2026

Stan zasobów `?v=16`. Pętle z `?v=14` nadal wracają. Nowe odcinki i luki:

Domknięte: kierownik brygady zapisuje rider, członek brygady widzi go przy montażu. Zgłoszenie problemu technicznego trafia na pulpit inspektora. Aranżacja AI w panelu zespołu kameralnego (Aurora, Nocturne, Lumen) pokazuje partie na skład zespołu albo na 2 skrzypce i kontrabas. Solista, dyrygent i konferansjer są odcięci.

Luka wysoka: komplet partii jest toastem. Nut nie ma w telefonie ani w bibliotece. Zespół kameralny filharmonii, do którego prowadzi zaproszenie w aplikacji, nie ma generatora.

Luka średnia: „Scena gotowa” zostaje flagą na telefonie brygady i linią w historii. Szuflada wydarzenia i telefon inspektora jej nie pokazują. Ridera nie ma w panelu, choć matryca uprawnień daje go inspektorowi.

Luka średnia: dopłata „Aranżacja utworu na życzenie” w ofercie nie uruchamia generatora.

Luka niska: inny skład to jeden preset, katalog ma trzy utwory.

## Ponowny przegląd, 17 grudnia 2026

Luki z tego przeglądu są poprawione w wersji zasobów `?v=14`. Zapytanie klienta wraca ofertą, komunikaty idą według odbiorców, przyjęte zastępstwo dopisuje osobę, opublikowany sezon jest w grafiku, a rezerwacje domu kultury i klubu mają listę.

Poniżej zostaje zapis pierwszej analizy.

Mockup Tutti. Stan po pierwszych poprawkach poważnych luk (wersja zasobów od `?v=11`, stan `v: 5`).

Wszystkie akcje `data-a` mają obsługę. Problemem była logika: część flow kończyła się toastem albo danymi zakodowanymi pod jedną osobę (Anna Nowak, Skrzypce I) i nie wracała do aplikacji, która powinna je zobaczyć.

## Diagram luk

```mermaid
flowchart LR
  ownerAcc["Wlasciciel sali: akceptacja"] -->|"vs.cal i harmonogram"| harm["Panel: harmonogram i kolizje"]
  clientInq["Klient: zapytanie do zespolu"] -->|"clientInq, zespół z BANDS"| bandMgr["Zarzadca zespolu"]
  offerAcc["Telefon: przyjecie propozycji"] -->|"zadanie kadr, bez timera"| hrContract["Panel kadry: umowa"]
  subReq["Telefon: prosba o zastepstwo"| inspTask["Panel inspektor: przyjmij albo odrzuc"]
  inspTask -->|"status acc albo dec"| subReq
  absSubmit["Telefon: nieobecnosc"] -->|"kierownik wlasnej sekcji"| leader["Kierownik sekcji"]
  notice["Panel: komunikat obowiazkowy"] -->|"etat i freelancer w wydarzeniu"| freel["Freelancer zaangazowany"]
  hireSend["Zarzadca: zapytanie o angaz"] -->|"zadanie w Obsadzie albo Bazie"| panelObs["Panel biura"]
```

Krawędzie dopisane na mapie flow (`assets/map.js`): prośba o zastępstwo → obsada, status nieobecności → telefon, zapytanie klienta → panel zespołu, wynajem → harmonogram, przyjęcie propozycji opisane jako „propozycja, umowa, odpowiedź”. Węzeł angażu otwiera propozycję freelancera `o5`, nie umowę Anny.

## Flow ról

### Muzyk etatowy

Cel: grafik, nuty, nieobecność, komunikaty, czat sekcji.

1. Grafik pokazuje wydarzenia, w których osoba gra. Pulpit liczy się ze składu sekcji.
2. Zgłoszenie nieobecności trafia do kierownika własnej sekcji i zostaje w rejestrze kadr jako nowe.
3. Komunikat obowiązkowy i zmiana harmonogramu wydarzenia dochodzą do osób, które w nim grają.

Uproszczenie: pobranie nut jest toastem. Dostępność w obsadzie („urlop”, „inny zespół”) jest liczona hashem, nie z rejestru.

### Kierownik sekcji

Cel: skład sekcji, braki, prośba o zastępstwo.

1. Sekcja liczy braki z obsady wydarzenia.
2. Prośba zapisuje sekcję i nadawcę, status `open`.
3. Inspektor przyjmuje albo odrzuca. Status wraca na ekran sekcji. Po odrzuceniu można poprosić ponownie.

Uproszczenie: przyjęcie nie dopisuje osoby do składu. Kierownik widzi, że inspektor uzupełnia obsadę, ale luka w liczbie miejsc zostaje.

### Inspektor

Cel: braki, propozycje, harmonogram, sala. Jest też muzykiem (altówki, pulpit 4) i ma własny grafik.

1. Pulpit zbiera prośby o zastępstwo z właściwej sekcji, zgłoszenia techniczne i kolizje wynajmu.
2. Nie widzi rodzaju nieobecności. Oznaczenie „przejrzane” jest osobne od flagi kadr.
3. Nie wysyła umów i nie weryfikuje profili. Menu ukrywa Planowanie, Komunikaty, Składy i Sale, których rola nie ma w `D.PERM`.

Uproszczenie: czat sekcji nie ma prawdziwej listy uczestników poza składem. Wiadomości startowe są przykładowe.

### Kadry

Cel: nieobecności z rodzajem, urlopy, umowy, weryfikacja profili, obsada.

1. Nowe zgłoszenie zostaje nowe, dopóki kadry go nie rozpatrzą. Inna rola nie gasi tej flagi.
2. Przyjęcie, odrzucenie i prośba o uzupełnienie wracają statusem do telefonu.
3. Wpis urlopu w historii jest „Nieobecność”. Rodzaj zostaje na rekordzie i w powiadomieniu samej osoby.
4. Umowa: telefon ustawia „czeka na umowę”, kadry wysyłają umowę, telefon podpisuje, obsada pokazuje „podpisana”.

### Dyrekcja

Cel: sezon, koszty, podgląd spraw.

1. „Opublikuj sezon 2027/28” jest tylko dla dyrekcji. Powiadomienie idzie do etatu i do osób z przyjętym angażem.
2. „Dodaj cykl z szablonu” dopisuje wydarzenia do wersji roboczej, nie do grudnia.

Uproszczenie: archiwum 2025/26 i szkic komunikatu kończą się toastem.

### Freelancer

Cel: propozycje, umowa, rynek pracy, weryfikacja, komunikaty wydarzeń, w których gra.

1. Przyjęcie propozycji nie podpisuje umowy samo. Czeka na kadry.
2. Zapisanie konta w onboardingu przełącza personę na wykonawcę spoza etatu.
3. Wizytówka jest osobna. Partia nut nie spada do „partia Vl I”, gdy sekcji nie ma w słowniku.
4. Obowiązkowy komunikat o wydarzeniu dochodzi też do osoby z angażem `acc`, `sign` albo `signed`.

### Dyrygent

Widzi skład wydarzenia tutti tylko do odczytu. Linia o konferansjerze jest przy koncercie i edukacji.

### Konferansjer

Grafik i materiały wydarzeń, w których występuje. Nie zgłasza nieobecności sekcji orkiestry.

### Technik

Grafik montażu i rider. „Zgłoś problem” (kategoria i opis) tworzy zadanie na pulpicie inspektora.

### Klient

Zapytanie z web i z telefonu trafia do zarządcy wybranego zespołu z `BANDS`, nie tylko do Kwartetu Aurora.

Uproszczenie: oferta cenowa w panelu zespołu jest policzona tylko dla statycznego zapytania q1 (wesele Aurory).

### Zarządca sali

Osobne konto instytucji (`#/sala`), nie zakładka klienta. Sala może należeć do domu kultury, klubu, filharmonii albo teatru. W demo przełącza się między Filharmonią Demo, Domem Kultury Lutnia i Klubem Nuta. Każde konto widzi tylko swoje sale i swoje zapytania.

Akceptacja zapytania blokuje dzień w kalendarzu venue-scout. Dla sal Tutti w grudniu 2026 ten dzień jest zajęty w harmonogramie i w sprawdzaniu kolizji. „Zarezerwuj termin” na karcie sali otwiera formularz z tą salą.

Uproszczenie: godziny wynajmu zewnętrznego są stałe (18:00–22:00). Harmonogram pokazuje grudzień, więc rezerwacja z innego miesiąca nie ma gdzie się narysować.

### Zarządca zespołu

Przełącznik zespołu. Zapytania z aplikacji klienta są na liście wybranego zespołu. „Przyjmij” tworzy zadanie w Obsadzie panelu biura. Kolizja rezerwacji sali własnej tworzy zadanie dla inspektora.

Uproszczenie: kalendarz zespołu jest statycznym czerwcem 2027. Skład zawsze dopisuje Tomasza Jaworka jako zastępcę.

## Problemy

Priorytet: wysoki (psuje przejście między aplikacjami albo prywatność), średni (flow urywa się toastem albo danymi demo), niski (szczegół, świadomy skrót).

| Priorytet | Problem | Plik | Status |
| --- | --- | --- | --- |
| wysoki | Zgłoszenie nieobecności zawsze do Magdaleny Gil | `assets/app2.js` ~185 | poprawione: kierownik własnej sekcji |
| wysoki | `absSeen` gasiło wspólne `isNew`, kadry traciły zgłoszenie | `assets/panel.js` ~159 | poprawione: `seen[rola]` |
| wysoki | Historia urlopu zdradzała rodzaj wszystkim | `assets/panel3.js` ~41 | poprawione: „Nieobecność” |
| wysoki | Tabela uprawnień tylko do odczytu, menu bez filtra | `assets/data.js` ~226, `assets/panel.js` | poprawione: `D.PERM` i `D.can` |
| wysoki | Przyjęcie propozycji samo przechodziło w umowę po 2,6 s | `assets/app2.js` ~366 | poprawione: zadanie dla kadr, potem podpis |
| wysoki | Zapytanie klienta tylko do Aurory | `assets/client.js` ~149, `assets/future.js` | poprawione: zespół z `BANDS`, skrzynka zarządcy |
| wysoki | Zapytanie zarządcy o angaż nie miało skrzynki w panelu | `assets/app3.js` ~136 | poprawione: zadanie w Obsadzie albo Bazie |
| wysoki | Prośba o zastępstwo bez statusu i bez właściwej sekcji | `assets/app2.js` ~425, `assets/panel.js` ~160 | poprawione: przyjmij / odrzuć, status w telefonie |
| wysoki | Komunikat i zmiana grafiku tylko do etatu | `assets/panel2.js` ~426, `assets/core.js` | poprawione: `engaged`, `ev:`, `sec:`, `leads` |
| wysoki | Wynajem sali nie wchodził do harmonogramu | `assets/client.js` ~181, `assets/panel2.js` ~6 | poprawione: `vs.cal` i `f.s.extra`, kolizja, sala w formularzu |
| wysoki | Jedna wizytówka dla wszystkich | `assets/core.js` ~249, `assets/app2.js` ~289 | poprawione: `bio` per osoba |
| wysoki | Czat nieistniejącej sekcji spadał do Skrzypiec I, brak Altówek | `assets/app.js` ~19 | poprawione: czat każdej sekcji |
| wysoki | Inspektor poza składem altówek | `assets/data.js` ~108 | poprawione: pulpit 4, zamiast dodatkowego etatu |
| wysoki | Partia nut spadała do „Vl I” | `assets/data.js` ~59 | poprawione: neutralny fallback i sekcje kameralne |
| wysoki | Koniec onboardingu nie przełączał persony | `assets/app.js` ~336 | poprawione |
| wysoki | Mapa otwierała freelancerowi propozycję Anny (`o4`) | `assets/map.js` ~22 | poprawione: `o5` |
| wysoki | Kadry nie mogły odrzucić ani odesłać nieobecności | `assets/panel.js` | poprawione |
| wysoki | Brak publikacji sezonu 2027/28 | `assets/panel3.js` ~101 | poprawione: tylko dyrekcja |
| wysoki | Technik bez zgłoszenia problemu | `assets/app3.js` ~192 | poprawione |
| wysoki | Dyrygent bez składu | `assets/app.js` | poprawione: tylko odczyt |
| wysoki | Weryfikacja profilu dała się zatwierdzić z telefonu | `assets/app3.js` | poprawione: prośba do kadr, zatwierdzenie w bazie |
| średni | Przyjęte zastępstwo nie dopisuje osoby do obsady | `assets/panel.js` ~160 | do zrobienia |
| średni | Dostępność w obsadzie z hasha, nie z rejestru nieobecności | `assets/panel3.js` ~55 | do zrobienia |
| średni | Filtr „Tylko moje” w grafiku jest wspólny dla person | `assets/app.js` ~152 | do zrobienia |
| średni | Pulpit może pokazać umowę dwa razy: licznik „czeka na umowę” i zadanie kadr | `assets/panel.js` | do zrobienia |
| średni | Oferta cenowa zespołu tylko dla zapytania q1 | `assets/future.js` | do zrobienia |
| średni | Kalendarz zespołu jest statyczny | `assets/future.js` | do zrobienia |
| średni | Godziny wynajmu z wyszukiwarki sal są stałe, a harmonogram jest grudniowy | `assets/client.js` ~186 | do zrobienia |
| niski | Dodanie osoby, przeniesienie sekcji, szkic komunikatu, szablon wydarzenia, PDF umowy: toast | `assets/panel2.js` | do zrobienia |
| niski | Edycja karty sali w panelu: toast | `assets/panel2.js` ~483 | do zrobienia |
| niski | Pobranie nut i IMSLP: toast, bez pliku | `assets/app.js` ~214 | do zrobienia |
| niski | Skład zespołu zawsze dopisuje Tomasza Jaworka, a licznik „1 nowe” przy zapytaniach jest stały | `assets/future.js` | do zrobienia |
| niski | Formy żeńskie w części wpisów historii niezależnie od roli | `assets/panel3.js` | do zrobienia |

## Co sprawdzono w kodzie po poprawkach

- Uprawnienie blokuje akcję toastem „Brak uprawnień.” i ukrywa pozycję menu.
- Obejrzane przez inspektora zgłoszenie zostaje nowe dla kadr.
- Wpis urlopu w historii nie zawiera rodzaju.
- Przyjęcie propozycji zostawia stan `acc` i zadanie kadr. Wysłanie umowy ustawia `sign` i push. Podpis ustawia `signed`.
- Zapytanie klienta i zapytanie z telefonu lądują w `f.clientInq` wybranego zespołu. Przyjęcie tworzy zadanie obsady.
- Prośba o zastępstwo ma status, który czyści albo przywraca przycisk w telefonie.
- Komunikat obowiązkowy respektuje odbiorców, w tym freelancerów zaangażowanych w wydarzenie.
- Rezerwacja sali Tutti w grudniu jest zajęta w harmonogramie.
