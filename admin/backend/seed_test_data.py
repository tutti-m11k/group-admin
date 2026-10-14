import sys
import os
import json
import random
from datetime import date, time, timedelta, datetime, timezone

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '.')))

from database import SessionLocal
from models.facility import Facility
from models.event import Event
from models.admin import Admin
from models.user import User
from models.quiz import Quiz
from models.quiz_attempt import QuizAttempt
from models.lesson import Lesson, LessonAsset, LessonFacility
from models.announcement import Announcement
from utils.security import hash_admin_password, hash_password

# ---------------------------------------------------------------------------
# DATA DEFINITIONS
# ---------------------------------------------------------------------------

CITIES = ["Wrocław", "Jelenia Góra", "Wałbrzych"]

CITY_CONFIG = {
    "Wrocław": {
        "prefix": "WROC",
        "worker_email": "adam@wroclaw.pl",
        "worker_name": "Adam Wrocławski",
        "streets": [
            "ul. Świdnicka", "ul. Kazimierza Wielkiego", "ul. Piłsudskiego",
            "ul. Jedności Narodowej", "ul. Legnicka", "ul. Oławska",
            "ul. Grabiszyńska", "al. Kasprowicza", "ul. Ruska", "ul. Śląska",
            "ul. Krakowska", "ul. Długa", "ul. Stawowa", "ul. Traugutta",
            "ul. Komuny Paryskiej", "ul. Barlickiego", "ul. Armii Krajowej",
            "ul. Hallera", "ul. Lwowska", "ul. Żeromskiego",
        ],
    },
    "Jelenia Góra": {
        "prefix": "JELG",
        "worker_email": "jan@jgora.pl",
        "worker_name": "Jan Jeleniogórski",
        "streets": [
            "ul. 1 Maja", "ul. Bankowa", "ul. Cieplicka", "ul. Działkowa",
            "ul. Esperantystów", "ul. Groszowa", "ul. Hirszfelda",
            "al. Jana Pawła II", "ul. Karkonoska", "ul. Leśna",
            "ul. Mickiewicza", "ul. Nowowiejska", "ul. Ogrodowa", "ul. Partyzantów",
            "ul. Różana", "ul. Sportowa", "ul. Szkolna", "ul. Turystyczna",
            "ul. Wolności", "ul. Zjednoczenia",
        ],
    },
    "Wałbrzych": {
        "prefix": "WBRZH",
        "worker_email": "katarzyna@walbrzych.pl",
        "worker_name": "Katarzyna Wałbrzyska",
        "streets": [
            "ul. 1 Maja", "ul. Niepodległości", "ul. Piastów Śląskich", "ul. Sikorskiego",
            "ul. Armii Krajowej", "ul. Konopnickiej", "ul. Kombatantów", "ul. Broniewskiego",
            "ul. Wysockiego", "ul. Mazowiecka", "ul. Waryńskiego", "ul. Andersa",
            "ul. Długa", "ul. Szkolna", "ul. Lipowa", "ul. Krasińskiego",
            "ul. Mickiewicza", "ul. Norwida", "ul. Słowackiego", "ul. Westerplatte",
        ],
    },
}

FACILITY_TYPES = [
    "Szkoła Podstawowa nr", "Przedszkole Muzyczne nr",
    "Centrum Edukacji Muzycznej nr", "Dom Kultury nr",
    "Szkoła Muzyczna I st. nr", "Ognisko Muzyczne nr",
]

# Users per city: first_name, last_name, role
TEACHERS_PER_CITY = [
    ("Anna", "Kowalska", "nauczyciel"),
    ("Tomasz", "Nowak", "nauczyciel"),
    ("Marta", "Wiśniewska", "nauczyciel"),
    ("Piotr", "Wojciechowski", "nauczyciel"),
    ("Karolina", "Lewandowska", "nauczyciel"),
    ("Marek", "Dąbrowski", "nauczyciel"),
    ("Justyna", "Kwiatkowska", "nauczyciel"),
    ("Rafał", "Zielinski", "nauczyciel"),
]

PARENTS_PER_CITY = [
    ("Agnieszka", "Kaminska", "rodzic"),
    ("Bartosz", "Kowalczyk", "rodzic"),
    ("Dorota", "Szymanska", "rodzic"),
    ("Grzegorz", "Wozniakiewicz", "rodzic"),
    ("Halina", "Majewska", "rodzic"),
    ("Igor", "Pawlak", "rodzic"),
    ("Joanna", "Kubiak", "rodzic"),
    ("Krzysztof", "Michalski", "rodzic"),
    ("Lidia", "Jankowska", "rodzic"),
    ("Miroslaw", "Wojtyla", "rodzic"),
    ("Natalia", "Jakubowska", "rodzic"),
    ("Olaf", "Zawadzki", "rodzic"),
]

QUIZZES = [
    {
        "title": "Podstawy Teorii Muzyki",
        "active": True,
        "questions": [
            {"question": "Ile linii ma pięciolinia?", "answers": ["3", "4", "5", "6"], "correct_index": 2},
            {"question": "Jak nazywa się znak umieszczany na początku pięciolinii?", "answers": ["Takt", "Klucz", "Nuta", "Pauza"], "correct_index": 1},
            {"question": "Ile ćwierćnut mieści się w takcie 4/4?", "answers": ["2", "3", "4", "8"], "correct_index": 2},
            {"question": "Która nuta trwa najdłużej?", "answers": ["Ćwierćnuta", "Ósemka", "Półnuta", "Cała nuta"], "correct_index": 3},
            {"question": "Co oznacza znak 'forte' (f) w nutach?", "answers": ["Cicho", "Głośno", "Wolno", "Szybko"], "correct_index": 1},
            {"question": "Ile półtonów zawiera oktawa?", "answers": ["7", "10", "12", "14"], "correct_index": 2},
            {"question": "Jak nazywa się gama złożona z 7 dźwięków?", "answers": ["Chromatyczna", "Pentatonika", "Diatoniczna", "Całotonowa"], "correct_index": 2},
        ],
    },
    {
        "title": "Historia Muzyki Klasycznej",
        "active": True,
        "questions": [
            {"question": "W którym wieku żył Wolfgang Amadeus Mozart?", "answers": ["XVI w.", "XVII w.", "XVIII w.", "XIX w."], "correct_index": 2},
            {"question": "Kto skomponował 'Sonatę Księżycową'?", "answers": ["Mozart", "Chopin", "Beethoven", "Bach"], "correct_index": 2},
            {"question": "Fryderyk Chopin urodził się w:", "answers": ["Berlinie", "Wiedniu", "Żelazowej Woli", "Paryżu"], "correct_index": 2},
            {"question": "Ile symfonii napisał Beethoven?", "answers": ["5", "7", "9", "12"], "correct_index": 2},
            {"question": "Jak nazywała się żona Jana Sebastiana Bacha?", "answers": ["Anna Magdalena", "Maria Teresa", "Klara Schumann", "Constanze"], "correct_index": 0},
            {"question": "Który z kompozytorów był głuchoniemy?", "answers": ["Mozart", "Beethoven", "Vivaldi", "Haydn"], "correct_index": 1},
            {"question": "Opera 'Czarodziejski flet' to dzieło:", "answers": ["Verdiego", "Mozarta", "Wagnera", "Rossiniego"], "correct_index": 1},
            {"question": "Epoka baroku w muzyce trwała od ok. 1600 do:", "answers": ["1700", "1750", "1800", "1850"], "correct_index": 1},
        ],
    },
    {
        "title": "Instrumenty Muzyczne",
        "active": True,
        "questions": [
            {"question": "Do jakiej grupy instrumentów należy skrzypce?", "answers": ["Dęte drewniane", "Strunowe smyczkowe", "Klawiszowe", "Perkusyjne"], "correct_index": 1},
            {"question": "Ile strun ma klasyczna gitara?", "answers": ["4", "5", "6", "7"], "correct_index": 2},
            {"question": "Który instrument wydaje dźwięk przez naciągnięte struny i klawiaturę?", "answers": ["Organy", "Akordeon", "Fortepian", "Wibrafon"], "correct_index": 2},
            {"question": "Jak nazywa się pałeczka do gry na skrzypcach?", "answers": ["Strunik", "Smyczek", "Dźwignik", "Gryf"], "correct_index": 1},
            {"question": "Trąbka należy do instrumentów:", "answers": ["Strunowych", "Dętych blaszanych", "Dętych drewnianych", "Perkusyjnych"], "correct_index": 1},
            {"question": "Ile klawiszy ma standardowy fortepian?", "answers": ["72", "76", "88", "96"], "correct_index": 2},
        ],
    },
    {
        "title": "Rytm i Metrum",
        "active": True,
        "questions": [
            {"question": "Co to jest takt?", "answers": ["Wysokość dźwięku", "Odcinek czasu między kreskami taktowymi", "Tempo utworu", "Głośność"], "correct_index": 1},
            {"question": "Co oznacza zapis '3/4'?", "answers": ["Trzy ósemki na takt", "Trzy ćwierćnuty na takt", "Cztery trójki na takt", "Trzy takty na minutę"], "correct_index": 1},
            {"question": "Jak nazywa się cisza w muzyce?", "answers": ["Ferma", "Pauza", "Ligatura", "Łuk"], "correct_index": 1},
            {"question": "Synkopa to:", "answers": ["Szybkie tempo", "Akcent na słabą część taktu", "Rodzaj gamy", "Styl barokowy"], "correct_index": 1},
            {"question": "Metronom służy do:", "answers": ["Strojenia instrumentów", "Mierzenia tempa", "Zapisu nut", "Wzmacniania dźwięku"], "correct_index": 1},
        ],
    },
    {
        "title": "Muzyka Filmowa i Popularna",
        "active": True,
        "questions": [
            {"question": "Kto skomponował muzykę do sagi 'Gwiezdne Wojny'?", "answers": ["Hans Zimmer", "John Williams", "Ennio Morricone", "Howard Shore"], "correct_index": 1},
            {"question": "Muzyka do 'Władcy Pierścieni' pochodzi spod ręki:", "answers": ["Hansa Zimmera", "Johna Williamsa", "Howarda Shore'a", "Danny'ego Elfmana"], "correct_index": 2},
            {"question": "Gatunek muzyczny wywodzący się z Nowego Orleanu to:", "answers": ["Rock", "Jazz", "Country", "Reggae"], "correct_index": 1},
            {"question": "Kto był autorem albumu 'Thriller'?", "answers": ["Prince", "Michael Jackson", "Madonna", "David Bowie"], "correct_index": 1},
            {"question": "Czteroosobowy zespół z Liverpoolu to:", "answers": ["Rolling Stones", "The Who", "The Beatles", "Pink Floyd"], "correct_index": 2},
            {"question": "Muzyka do 'Ojca chrzestnego' pochodzi od:", "answers": ["Nino Roty", "Bernarda Herrmanna", "Morricone", "Goldsmitha"], "correct_index": 0},
        ],
    },
    {
        "title": "Zasady Solfeżu",
        "active": True,
        "questions": [
            {"question": "Jakie są nazwy dźwięków w solfeżu (od najniższego)?", "answers": ["do-re-mi-fa-sol-la-si", "la-si-do-re-mi-fa-sol", "re-mi-fa-sol-la-si-do", "mi-fa-sol-la-si-do-re"], "correct_index": 0},
            {"question": "Interwał od 'do' do 'sol' to:", "answers": ["Kwarta", "Kwinta", "Seksta", "Septyma"], "correct_index": 1},
            {"question": "Krzyżyk przed nutą oznacza:", "answers": ["Obniżenie o półton", "Podwyższenie o półton", "Powtórzenie dźwięku", "Brak zmiany"], "correct_index": 1},
            {"question": "Bemol przed nutą oznacza:", "answers": ["Obniżenie o półton", "Podwyższenie o półton", "Staccato", "Akcent"], "correct_index": 0},
            {"question": "Oktawa to interwał od 'do' do:", "answers": ["Sol", "Si", "Do (wyżej)", "Re (wyżej)"], "correct_index": 2},
        ],
    },
    {
        "title": "Epoki Muzyczne",
        "active": True,
        "questions": [
            {"question": "Epoka renesansu w muzyce trwała mniej więcej:", "answers": ["900-1300", "1400-1600", "1600-1750", "1750-1820"], "correct_index": 1},
            {"question": "Do epoki romantyzmu należy:", "answers": ["Bach", "Vivaldi", "Chopin", "Palestrina"], "correct_index": 2},
            {"question": "Jak nazywa się styl muzyczny epoki baroku oparty na ozdobnikach?", "answers": ["Basso continuo", "Ornamentyka", "Kontrapunkt", "Polifonia"], "correct_index": 1},
            {"question": "Który kompozytor reprezentuje klasycyzm wiedeński?", "answers": ["Purcell", "Haydn", "Verdi", "Debussy"], "correct_index": 1},
            {"question": "Impresjonizm w muzyce kojarzony jest z:", "answers": ["Beethovenem", "Wagnerem", "Debussym", "Brahmsem"], "correct_index": 2},
            {"question": "Okres klasycyzmu trwał mniej więcej:", "answers": ["1600-1700", "1750-1820", "1820-1900", "1900-1950"], "correct_index": 1},
        ],
    },
    {
        "title": "Warsztaty Rytmiczne – Test Wstępny",
        "active": False,
        "questions": [
            {"question": "Ile ósemek mieści się w jednej ćwierćnucie?", "answers": ["1", "2", "3", "4"], "correct_index": 1},
            {"question": "Tempo Allegro oznacza granie:", "answers": ["Bardzo wolno", "Wolno", "Szybko", "Bardzo szybko"], "correct_index": 2},
            {"question": "Oznaczenie Adagio to gra:", "answers": ["Bardzo wolno", "Powoli", "Umiarkowanie", "Szybko"], "correct_index": 0},
            {"question": "Akcentem w muzyce nazywamy:", "answers": ["Silne uderzenie na wybraną nutę", "Ciszę między dźwiękami", "Zmianę tempa", "Powtórzenie frazy"], "correct_index": 0},
        ],
    },
]

LESSONS = [
    {
        "title": "Wprowadzenie do Muzyki Klasycznej",
        "description": "Lekcja przeznaczona dla wszystkich uczniów. Omówienie najważniejszych epok muzycznych i kompozytorów. Materiały wideo i artykuły uzupełniające.",
        "active": True,
        "teacher_visible": True,
        "parent_visible": True,
        "all_facilities": True,
        "city_limit": None,
        "assets": [
            {"kind": "link", "title": "Historia muzyki klasycznej – wprowadzenie", "url": "https://www.youtube.com/watch?v=demo_klasyczna_1"},
            {"kind": "link", "title": "Wielcy kompozytorzy baroku i klasycyzmu", "url": "https://www.youtube.com/watch?v=demo_klasyczna_2"},
            {"kind": "pdf", "title": "Notatki: Epoki muzyczne", "filepath": "test.pdf"},
        ],
    },
    {
        "title": "Gra na Fortepianie – Podstawy",
        "description": "Kurs podstaw gry na fortepianie dla nauczycieli prowadzących zajęcia w placówkach. Obejmuje technikę palcowania, odczytywanie nut i pierwsze ćwiczenia.",
        "active": True,
        "teacher_visible": True,
        "parent_visible": False,
        "all_facilities": True,
        "city_limit": None,
        "assets": [
            {"kind": "link", "title": "Pozycja przy fortepianie i palcowanie", "url": "https://www.youtube.com/watch?v=demo_fortepian_1"},
            {"kind": "link", "title": "Pierwsze ćwiczenia – gama C-dur", "url": "https://www.youtube.com/watch?v=demo_fortepian_2"},
            {"kind": "link", "title": "Czytanie nut w kluczu wiolinowym", "url": "https://www.youtube.com/watch?v=demo_fortepian_3"},
            {"kind": "doc", "title": "Ćwiczenia palcowania – arkusz pracy", "filepath": "test.pdf"},
        ],
    },
    {
        "title": "Rytm i Perkusja – Warsztaty",
        "description": "Interaktywne warsztaty rytmiczne. Materiał skierowany do placówek z Jeleniej Góry. Omówienie podstaw gry na instrumentach perkusyjnych.",
        "active": True,
        "teacher_visible": True,
        "parent_visible": True,
        "all_facilities": False,
        "city_limit": "Jelenia Góra",
        "assets": [
            {"kind": "link", "title": "Podstawy gry na perkusji", "url": "https://www.youtube.com/watch?v=demo_perkusja_1"},
            {"kind": "link", "title": "Ćwiczenia rytmiczne na djembe", "url": "https://www.youtube.com/watch?v=demo_perkusja_2"},
            {"kind": "pdf", "title": "Ćwiczenia rytmiczne – partytura", "filepath": "test.pdf"},
        ],
    },
    {
        "title": "Śpiew Chóralny – Techniki Wokalne",
        "description": "Materiały dla placówek z Wałbrzycha. Techniki oddechowe, emisja głosu i ćwiczenia chóralne dla grup szkolnych.",
        "active": True,
        "teacher_visible": True,
        "parent_visible": True,
        "all_facilities": False,
        "city_limit": "Wałbrzych",
        "assets": [
            {"kind": "link", "title": "Emisja głosu – rozgrzewka wokalna", "url": "https://www.youtube.com/watch?v=demo_spiew_1"},
            {"kind": "link", "title": "Ćwiczenia oddechowe dla śpiewaków", "url": "https://www.youtube.com/watch?v=demo_spiew_2"},
            {"kind": "link", "title": "Techniki chóralne dla grup szkolnych", "url": "https://www.youtube.com/watch?v=demo_spiew_3"},
        ],
    },
    {
        "title": "Historia Jazzu",
        "description": "Materiał dla placówek wrocławskich. Historyczny rys gatunku jazzowego od Nowego Orleanu po jazz nowoczesny.",
        "active": True,
        "teacher_visible": True,
        "parent_visible": True,
        "all_facilities": False,
        "city_limit": "Wrocław",
        "assets": [
            {"kind": "link", "title": "Jazz – narodziny gatunku (Nowy Orlean)", "url": "https://www.youtube.com/watch?v=demo_jazz_1"},
            {"kind": "link", "title": "Louis Armstrong – legenda jazzu", "url": "https://www.youtube.com/watch?v=demo_jazz_2"},
            {"kind": "link", "title": "Jazz nowoczesny i fusion", "url": "https://www.youtube.com/watch?v=demo_jazz_3"},
            {"kind": "pdf", "title": "Mapa historyczna jazzu", "filepath": "test.pdf"},
        ],
    },
    {
        "title": "Muzyka Filmowa dla Dzieci",
        "description": "Lekcja skierowana do rodziców i dzieci. Odkrywanie muzyki filmowej przez znane bajki i filmy animowane.",
        "active": True,
        "teacher_visible": False,
        "parent_visible": True,
        "all_facilities": True,
        "city_limit": None,
        "assets": [
            {"kind": "link", "title": "Muzyka z 'Króla Lwa' – analiza", "url": "https://www.youtube.com/watch?v=demo_filmowa_1"},
            {"kind": "link", "title": "John Williams – geniusz muzyki filmowej", "url": "https://www.youtube.com/watch?v=demo_filmowa_2"},
            {"kind": "link", "title": "Jak powstaje muzyka do bajki?", "url": "https://www.youtube.com/watch?v=demo_filmowa_3"},
        ],
    },
    {
        "title": "Teoria Muzyki – Kurs dla Rodziców",
        "description": "Przystępny kurs teorii muzyki skierowany wyłącznie do rodziców chcących lepiej rozumieć naukę swoich dzieci. Bez wcześniejszej wiedzy muzycznej.",
        "active": True,
        "teacher_visible": False,
        "parent_visible": True,
        "all_facilities": True,
        "city_limit": None,
        "assets": [
            {"kind": "link", "title": "Jak czytać nuty? – kurs dla rodziców cz. 1", "url": "https://www.youtube.com/watch?v=demo_teoria_r_1"},
            {"kind": "link", "title": "Rytm i takt – wyjaśnienie dla laika", "url": "https://www.youtube.com/watch?v=demo_teoria_r_2"},
            {"kind": "pdf", "title": "Słowniczek muzyczny dla rodziców", "filepath": "test.pdf"},
        ],
    },
    {
        "title": "Warsztaty Twórczości Muzycznej",
        "description": "Materiały warsztatowe dla placówek z Wrocławia i Wałbrzycha. Improwizacja, kompozycja i własne projekty muzyczne.",
        "active": True,
        "teacher_visible": True,
        "parent_visible": False,
        "all_facilities": False,
        "city_limit": ["Wrocław", "Wałbrzych"],
        "assets": [
            {"kind": "link", "title": "Improwizacja jazzowa – pierwszy krok", "url": "https://www.youtube.com/watch?v=demo_tworczosc_1"},
            {"kind": "link", "title": "Tworzenie własnych melodii", "url": "https://www.youtube.com/watch?v=demo_tworczosc_2"},
            {"kind": "doc", "title": "Arkusz kompozycji – własna melodia", "filepath": "test.pdf"},
        ],
    },
    {
        "title": "Muzyka w Przedszkolu",
        "description": "Materiały dla nauczycieli przedszkolnych. Zabawy muzyczne, piosenki i ćwiczenia rytmiczne dostosowane do dzieci w wieku 3-6 lat.",
        "active": True,
        "teacher_visible": True,
        "parent_visible": True,
        "all_facilities": True,
        "city_limit": None,
        "assets": [
            {"kind": "link", "title": "Piosenki i zabawy muzyczne dla maluchów", "url": "https://www.youtube.com/watch?v=demo_przedszkole_1"},
            {"kind": "link", "title": "Instrumenty perkusyjne dla dzieci", "url": "https://www.youtube.com/watch?v=demo_przedszkole_2"},
            {"kind": "link", "title": "Ćwiczenia rytmiczne przy muzyce", "url": "https://www.youtube.com/watch?v=demo_przedszkole_3"},
            {"kind": "pdf", "title": "Scenariusz zajęć muzycznych – gr. 3-latków", "filepath": "test.pdf"},
        ],
    },
    {
        "title": "Przygotowanie do Konkursu Muzycznego",
        "description": "Materiały przygotowujące uczniów do regionalnego konkursu muzycznego. Techniki ćwiczenia solowych partii i opanowywania tremy.",
        "active": True,
        "teacher_visible": True,
        "parent_visible": False,
        "all_facilities": True,
        "city_limit": None,
        "assets": [
            {"kind": "link", "title": "Jak pokonać tremę przed występem?", "url": "https://www.youtube.com/watch?v=demo_konkurs_1"},
            {"kind": "link", "title": "Techniki efektywnego ćwiczenia", "url": "https://www.youtube.com/watch?v=demo_konkurs_2"},
            {"kind": "link", "title": "Interpretacja muzyczna – wskazówki dla wykonawców", "url": "https://www.youtube.com/watch?v=demo_konkurs_3"},
            {"kind": "pdf", "title": "Regulamin Regionalnego Konkursu Muzycznego 2026", "filepath": "test.pdf"},
        ],
    },
    {
        "title": "Historia Muzyki Polskiej",
        "description": "Przekrojowy kurs historii polskiej muzyki: od Chopina i Moniuszki przez muzykę XX-wieczną po współczesne brzmienia.",
        "active": True,
        "teacher_visible": True,
        "parent_visible": True,
        "all_facilities": True,
        "city_limit": None,
        "assets": [
            {"kind": "link", "title": "Chopin – najsłynniejszy Polak w muzyce", "url": "https://www.youtube.com/watch?v=demo_polska_1"},
            {"kind": "link", "title": "Stanisław Moniuszko i opera polska", "url": "https://www.youtube.com/watch?v=demo_polska_2"},
            {"kind": "link", "title": "Krzysztof Penderecki – muzyka współczesna", "url": "https://www.youtube.com/watch?v=demo_polska_3"},
            {"kind": "pdf", "title": "Oś czasu: kompozytorzy polscy", "filepath": "test.pdf"},
        ],
    },
    {
        "title": "Warsztaty Instrumentalne – Skrzypce",
        "description": "Materiały dla uczniów zaczynających naukę gry na skrzypcach. Dostępne wyłącznie dla placówek z Jeleniej Góry i Wałbrzycha.",
        "active": True,
        "teacher_visible": True,
        "parent_visible": True,
        "all_facilities": False,
        "city_limit": ["Jelenia Góra", "Wałbrzych"],
        "assets": [
            {"kind": "link", "title": "Trzymanie smyczka – podstawowa technika", "url": "https://www.youtube.com/watch?v=demo_skrzypce_1"},
            {"kind": "link", "title": "Pierwsze ćwiczenia na skrzypcach", "url": "https://www.youtube.com/watch?v=demo_skrzypce_2"},
            {"kind": "link", "title": "Strojenie skrzypiec krok po kroku", "url": "https://www.youtube.com/watch?v=demo_skrzypce_3"},
        ],
    },
]

ANNOUNCEMENTS = [
    {
        "title": "Inauguracja Roku Szkolnego 2026/2027",
        "message": "Szanowni Państwo,\n\nZ radością ogłaszamy rozpoczęcie nowego roku szkolnego w GroupAdmin. W tym roku akademickim przygotowaliśmy bogatszy program zajęć oraz nowe materiały edukacyjne dostępne w aplikacji.\n\nZapraszamy do aktywnego udziału!\n\nZespół GroupAdmin",
        "facility_codes": None,
    },
    {
        "title": "Nowe quizy dostępne w aplikacji",
        "message": "Informujemy, że do aplikacji dodano 7 nowych quizów muzycznych. Quizy obejmują teorię muzyki, historię kompozytorów oraz rozpoznawanie instrumentów.\n\nUczniowie mogą je wypełniać bezpośrednio w aplikacji mobilnej.",
        "facility_codes": None,
    },
    {
        "title": "Regionalny Konkurs Muzyczny – Wrocław 2026",
        "message": "Serdecznie zapraszamy uczniów placówek wrocławskich do udziału w Regionalnym Konkursie Muzycznym. Zgłoszenia przyjmujemy do 15 września 2026.\n\nSzczegóły i regulamin dostępny w lekcjach aplikacji.",
        "facility_codes": None,  # will be set to Wrocław facility codes
        "city_filter": "Wrocław",
    },
    {
        "title": "Warsztaty Chóralne – Wałbrzych",
        "message": "Dla placówek wałbrzyskich organizujemy specjalne warsztaty chóralne w dniach 10-12 października 2026. Prowadzone przez gościnnego dyrygenta z Filharmonii Wałbrzyskiej.\n\nZgłoszenia przez koordynatora placówki.",
        "facility_codes": None,
        "city_filter": "Wałbrzych",
    },
    {
        "title": "Aktualizacja aplikacji mobilnej",
        "message": "Przypominamy, że dostępna jest nowa wersja aplikacji mobilnej GroupAdmin (v2.1.0). Zalecamy aktualizację w celu korzystania z najnowszych funkcji, w tym rozszerzonych materiałów wideo.",
        "facility_codes": None,
    },
    {
        "title": "Plan zajęć edukacyjnych – październik 2026",
        "message": "Harmonogram zajęć na październik 2026 jest już dostępny w kalendarzu aplikacji. Prosimy rodziców o zapoznanie się z terminami.\n\nW razie pytań prosimy kontaktować się z koordynatorem Państwa placówki.",
        "facility_codes": None,
        "city_filter": "Jelenia Góra",
    },
]


# ---------------------------------------------------------------------------
# SEED FUNCTION
# ---------------------------------------------------------------------------

def seed():
    db = SessionLocal()
    try:
        print("🌱 Seeding comprehensive test data...\n")

        # ── CLEANUP ──────────────────────────────────────────────────────────
        db.query(QuizAttempt).delete()
        db.query(Quiz).delete()
        db.query(LessonAsset).delete()
        db.query(LessonFacility).delete()
        db.query(Lesson).delete()
        db.query(Announcement).delete()
        db.query(User).delete()
        db.query(Event).delete()
        db.query(Facility).delete()
        db.commit()
        print("🧹 Cleaned up all existing data.")

        # ── ADMINS ───────────────────────────────────────────────────────────
        superadmin_email = "admin@groupadmin.pl"
        if not db.query(Admin).filter_by(email=superadmin_email).first():
            db.add(Admin(
                email=superadmin_email,
                hashed_password=hash_admin_password("admin123"),
                name="Główny Administrator",
                role="superadmin",
            ))
            print(f"✅ Superadmin: {superadmin_email} / admin123")

        for city in CITIES:
            cfg = CITY_CONFIG[city]
            if not db.query(Admin).filter_by(email=cfg["worker_email"]).first():
                db.add(Admin(
                    email=cfg["worker_email"],
                    hashed_password=hash_admin_password("worker123"),
                    name=cfg["worker_name"],
                    city=city,
                    role="worker",
                ))
                print(f"✅ Worker: {cfg['worker_email']} / worker123  ({city})")
        db.commit()

        # ── FACILITIES ───────────────────────────────────────────────────────
        all_facilities_by_city: dict[str, list[Facility]] = {}

        for city in CITIES:
            cfg = CITY_CONFIG[city]
            streets = cfg["streets"]
            prefix = cfg["prefix"]
            city_facilities = []

            for i in range(1, 21):
                f_type = FACILITY_TYPES[(i - 1) % len(FACILITY_TYPES)]
                code = f"{prefix}-{i:04d}"
                street = streets[i - 1]
                building_no = random.randint(1, 50)
                f = Facility(
                    code=code,
                    name=f"{f_type} {i} – {city}",
                    city=city,
                    address=f"{street} {building_no}, {city}",
                    email=f"kontakt@{code.lower()}.pl",
                )
                db.add(f)
                city_facilities.append(f)

            all_facilities_by_city[city] = city_facilities

        db.commit()
        total_fac = sum(len(v) for v in all_facilities_by_city.values())
        print(f"✅ Created {total_fac} facilities across {len(CITIES)} cities.")

        # Re-fetch to get DB-assigned IDs
        all_db_facilities = db.query(Facility).all()
        fac_by_code = {f.code: f for f in all_db_facilities}
        fac_by_city: dict[str, list[Facility]] = {}
        for f in all_db_facilities:
            fac_by_city.setdefault(f.city, []).append(f)

        # ── USERS ────────────────────────────────────────────────────────────
        all_users: list[User] = []
        city_slug = {"Wrocław": "wro", "Jelenia Góra": "jg", "Wałbrzych": "wb"}

        for city in CITIES:
            slug = city_slug[city]
            city_facs = fac_by_city[city]
            people = TEACHERS_PER_CITY + PARENTS_PER_CITY

            for idx, (first, last, role) in enumerate(people):
                facility = city_facs[idx % len(city_facs)]
                email = f"{first.lower()}.{last.lower()}@{slug}.groupadmin.pl"
                u = User(
                    email=email,
                    hashed_password=hash_password("user123"),
                    facility_code=facility.code,
                    role=role,
                )
                db.add(u)
                all_users.append(u)

        db.commit()
        print(f"✅ Created {len(all_users)} users (teachers + parents) across all cities.")

        # Re-fetch users with IDs
        all_users = db.query(User).all()

        # ── QUIZZES ──────────────────────────────────────────────────────────
        quiz_objects: list[Quiz] = []
        for qdata in QUIZZES:
            q = Quiz(
                title=qdata["title"],
                content=json.dumps(qdata["questions"], ensure_ascii=False),
                active=qdata["active"],
            )
            db.add(q)
            quiz_objects.append(q)
        db.commit()
        print(f"✅ Created {len(quiz_objects)} quizzes.")

        # Re-fetch quizzes with IDs
        quiz_objects = db.query(Quiz).all()

        # ── QUIZ ATTEMPTS ────────────────────────────────────────────────────
        attempts_count = 0
        active_quizzes = [q for q in quiz_objects if q.active]
        sample_users = random.sample(all_users, min(40, len(all_users)))

        for user in sample_users:
            quizzes_to_attempt = random.sample(active_quizzes, random.randint(1, min(4, len(active_quizzes))))
            for quiz in quizzes_to_attempt:
                questions = json.loads(quiz.content)
                answered = random.randint(0, len(questions))
                attempt = QuizAttempt(
                    user_id=user.id,
                    quiz_id=quiz.id,
                    answered_count=answered,
                    updated_at=datetime.now(timezone.utc),
                )
                db.add(attempt)
                attempts_count += 1
        db.commit()
        print(f"✅ Created {attempts_count} quiz attempts.")

        # ── LESSONS ──────────────────────────────────────────────────────────
        lesson_objects: list[Lesson] = []

        for ldata in LESSONS:
            lesson = Lesson(
                title=ldata["title"],
                description=ldata["description"],
                active=ldata["active"],
                teacher_visible=ldata["teacher_visible"],
                parent_visible=ldata["parent_visible"],
                all_facilities=ldata["all_facilities"],
            )
            db.add(lesson)
            db.flush()  # get lesson.id before assets

            # Assets
            for order, adata in enumerate(ldata["assets"]):
                asset = LessonAsset(
                    lesson_id=lesson.id,
                    kind=adata["kind"],
                    title=adata["title"],
                    url=adata.get("url"),
                    filepath=adata.get("filepath"),
                    order_index=order,
                )
                db.add(asset)

            # Facility associations for non-global lessons
            if not ldata["all_facilities"]:
                city_limit = ldata["city_limit"]
                if isinstance(city_limit, str):
                    target_cities = [city_limit]
                else:
                    target_cities = city_limit

                for tc in target_cities:
                    for fac in fac_by_city.get(tc, []):
                        db.add(LessonFacility(lesson_id=lesson.id, facility_id=fac.id))

            lesson_objects.append(lesson)

        db.commit()
        asset_count = db.query(LessonAsset).count()
        print(f"✅ Created {len(lesson_objects)} lessons with {asset_count} assets.")

        # ── ANNOUNCEMENTS ────────────────────────────────────────────────────
        wroc_codes = ",".join(f.code for f in fac_by_city.get("Wrocław", []))
        wb_codes = ",".join(f.code for f in fac_by_city.get("Wałbrzych", []))
        jg_codes = ",".join(f.code for f in fac_by_city.get("Jelenia Góra", []))

        city_code_map = {"Wrocław": wroc_codes, "Wałbrzych": wb_codes, "Jelenia Góra": jg_codes}

        for adata in ANNOUNCEMENTS:
            city_filter = adata.get("city_filter")
            fac_codes = city_code_map.get(city_filter) if city_filter else None
            ann = Announcement(
                title=adata["title"],
                message=adata["message"],
                facility_codes=fac_codes,
            )
            db.add(ann)
        db.commit()
        print(f"✅ Created {len(ANNOUNCEMENTS)} announcements.")

        # ── EVENTS ───────────────────────────────────────────────────────────
        event_titles = [
            "Lekcja o Baroku", "Instrumenty Świata", "Muzyka Filmowa",
            "Warsztaty Rytmiczne", "Zasady Muzyki", "Historia Jazzu",
            "Młodzi Wirtuozi", "Dźwięki Natury", "Ekspresja Muzyczna",
            "Muzyka a Emocje", "Śpiew Chóralny", "Perkusja i Rytm",
        ]

        start_date = date(2026, 6, 1)
        end_date = date(2026, 6, 30)
        current = start_date
        events_count = 0

        while current <= end_date:
            if current.weekday() < 5:
                num_events = random.randint(4, 9)
                for _ in range(num_events):
                    city = random.choice(CITIES)
                    fac = random.choice(fac_by_city[city])
                    e = Event(
                        title=random.choice(event_titles),
                        description=f"Zajęcia edukacyjne w placówce {fac.name}.",
                        event_date=current,
                        start_time=time(random.randint(8, 15), random.choice([0, 15, 30, 45])),
                        facility_code=fac.code,
                        role="education",
                    )
                    db.add(e)
                    events_count += 1
            current += timedelta(days=1)

        concert_locations = [
            "Filharmonia Wrocławska", "Teatr Muzyczny we Wrocławiu",
            "Filharmonia Dolnośląska – Jelenia Góra", "Dom Kultury Wałbrzych",
            "Rynek Wrocław", "Amfiteatr Jelenia Góra",
        ]
        for i in range(6):
            e = Event(
                title=f"Koncert Letni – {random.choice(CITIES)} {i + 1}",
                description="Wieczorne wydarzenie artystyczne w ramach cyklu letnich koncertów.",
                event_date=date(2026, 6, random.randint(1, 28)),
                start_time=time(random.randint(18, 20), 0),
                location=random.choice(concert_locations),
                role="concert",
            )
            db.add(e)
            events_count += 1

        db.commit()
        print(f"✅ Created {events_count} events (June 2026 + 6 concerts).")

        # ── SUMMARY ──────────────────────────────────────────────────────────
        print("\n" + "═" * 55)
        print("🚀 Seed complete! Summary:")
        print(f"   Facilities : {db.query(Facility).count()} (20 per city × 3 cities)")
        print(f"   Users      : {db.query(User).count()} (teachers + parents)")
        print(f"   Quizzes    : {db.query(Quiz).count()}")
        print(f"   Attempts   : {db.query(QuizAttempt).count()}")
        print(f"   Lessons    : {db.query(Lesson).count()} with {db.query(LessonAsset).count()} assets")
        print(f"   Events     : {db.query(Event).count()}")
        print(f"   Announcements: {db.query(Announcement).count()}")
        print("═" * 55)
        print("\n🔑 Dane logowania:")
        print("   Admin (superadmin) : admin@groupadmin.pl  / admin123")
        print("   Worker Wrocław     : adam@wroclaw.pl      / worker123")
        print("   Worker Jelenia Góra: jan@jgora.pl         / worker123")
        print("   Worker Wałbrzych   : katarzyna@walbrzych.pl / worker123")
        print("   Użytkownicy        : np. anna.kowalska@wro.groupadmin.pl / user123")

    except Exception as e:
        import traceback
        print(f"❌ Error: {e}")
        traceback.print_exc()
        db.rollback()
    finally:
        db.close()


if __name__ == "__main__":
    seed()
