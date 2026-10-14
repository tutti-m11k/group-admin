"""Stałe szablonów domyślnych. Moduł bez importów aplikacji – używa go też migracja 20261014_bo4."""

B2B_VARIABLES = {
    "organization.name": {"label": "Nazwa organizacji", "source": "organization"},
    "organization.legal_name": {"label": "Pełna nazwa prawna organizacji", "source": "organization"},
    "organization.tax_id": {"label": "NIP organizacji", "source": "organization"},
    "organization.address_line": {"label": "Adres (ulica i numer)", "source": "organization"},
    "organization.postal_code": {"label": "Kod pocztowy", "source": "organization"},
    "organization.city": {"label": "Miejscowość", "source": "organization"},
    "organization.contact_name": {"label": "Osoba kontaktowa", "source": "organization"},
    "organization.contact_email": {"label": "E-mail kontaktowy", "source": "organization"},
    "platform.legal_name": {"label": "Nazwa prawna usługodawcy", "source": "platform"},
    "platform.tax_id": {"label": "NIP usługodawcy", "source": "platform"},
    "platform.address": {"label": "Adres usługodawcy", "source": "platform"},
    "platform.email": {"label": "E-mail usługodawcy", "source": "platform"},
    "contract.start_date": {"label": "Data rozpoczęcia świadczenia usług", "source": "contract"},
    "contract.monthly_fee": {"label": "Opłata miesięczna", "source": "contract"},
    "contract.currency": {"label": "Waluta", "source": "contract"},
    "contract.payment_term_days": {"label": "Termin płatności (dni)", "source": "contract"},
    "contract.notice_period_days": {"label": "Okres wypowiedzenia (dni)", "source": "contract"},
    "contract.trial_ends_at": {"label": "Koniec okresu próbnego", "source": "contract"},
    "today": {"label": "Data wystawienia", "source": "system"},
}

DEFAULT_B2B_TEMPLATE_NAME = "Umowa o świadczenie usług (SZKIC – do weryfikacji prawnej)"

DEFAULT_B2B_TEMPLATE_SCHEMA = {
    "organization.contact_name": {"label": "Osoba reprezentująca organizację", "required": True},
}

DEFAULT_B2B_TEMPLATE_BODY = """# Umowa o świadczenie usług

**SZKIC – DOKUMENT DO WERYFIKACJI PRAWNEJ. Nie zawierać umów na podstawie tej wersji bez akceptacji prawnika.**

zawarta w dniu {{today}} w formie dokumentowej pomiędzy:

**{{platform.legal_name}}**, NIP {{platform.tax_id}}, {{platform.address}}, e-mail {{platform.email}}, zwanym dalej „Usługodawcą”,

a

**{{organization.legal_name}}**, NIP {{organization.tax_id}}, {{organization.address_line}}, {{organization.postal_code}} {{organization.city}}, reprezentowaną przez {{organization.contact_name}}, zwaną dalej „Usługobiorcą”.

## § 1. Przedmiot umowy

1. Usługodawca udostępnia Usługobiorcy platformę Group Admin w modelu subskrypcyjnym (SaaS) do organizacji wydarzeń, obsady wykonawców, kalendarza i komunikacji z zespołem.
2. Szczegółowy zakres funkcji, parametry dostępności i zasady wsparcia technicznego określa regulamin usługi dostępny w panelu platformy.

## § 2. Okres obowiązywania

1. Usługi są świadczone od dnia {{contract.start_date}} na czas nieokreślony.
2. Okres próbny: {{contract.trial_ends_at}}.
3. Każda ze stron może wypowiedzieć umowę z zachowaniem {{contract.notice_period_days}}-dniowego okresu wypowiedzenia, ze skutkiem na koniec miesiąca kalendarzowego.

## § 3. Wynagrodzenie

1. Usługobiorca płaci opłatę abonamentową w wysokości {{contract.monthly_fee}} {{contract.currency}} netto miesięcznie, powiększoną o należny podatek VAT.
2. Opłata jest płatna z góry, w terminie {{contract.payment_term_days}} dni od daty wystawienia faktury, przelewem na rachunek wskazany na fakturze.
3. Harmonogram płatności jest dostępny w panelu organizacji.

## § 4. Dane osobowe

Zasady powierzenia przetwarzania danych osobowych wykonawców i członków zespołu Usługobiorcy określa odrębna umowa powierzenia przetwarzania danych.

## § 5. Odpowiedzialność

Odpowiedzialność Usługodawcy z tytułu niewykonania lub nienależytego wykonania umowy jest ograniczona do wysokości opłat zapłaconych przez Usługobiorcę w okresie 12 miesięcy poprzedzających zdarzenie, z wyłączeniem szkody wyrządzonej umyślnie.

## § 6. Forma zawarcia umowy

1. Umowa zostaje zawarta w formie dokumentowej z chwilą akceptacji jej treści przez osobę upoważnioną do reprezentowania Usługobiorcy.
2. Akceptacja jest rejestrowana wraz z imieniem i nazwiskiem akceptującego, czasem, adresem IP, identyfikatorem przeglądarki oraz sumą kontrolną SHA-256 treści umowy.

## § 7. Postanowienia końcowe

1. W sprawach nieuregulowanych stosuje się przepisy Kodeksu cywilnego.
2. Spory rozstrzyga sąd właściwy dla siedziby Usługodawcy.
"""
