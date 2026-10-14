import type { Metadata } from "next";

import { LegalDraft } from "@/components/legal-draft";
import { PRODUCT_NAME, TERMS_VERSION } from "@/core/site";

export const metadata: Metadata = {
  title: "Polityka prywatności (szkic)",
  description: `Szkic polityki prywatności ${PRODUCT_NAME}, do uzupełnienia przez prawnika.`,
  alternates: { canonical: "/polityka-prywatnosci" },
  robots: { index: false, follow: true },
};

export default function PrivacyPage() {
  return (
    <LegalDraft
      title="Polityka prywatności"
      version={TERMS_VERSION}
      sections={[
        {
          heading: "Administrator danych",
          points: [
            "Administratorem danych jest [nazwa operatora, adres, dane rejestrowe].",
            "Kontakt w sprawach danych osobowych: [adres e-mail]; inspektor ochrony danych: [jeśli wyznaczony].",
          ],
        },
        {
          heading: "Jakie dane zbieramy",
          points: [
            "Formularz rejestracji organizacji: nazwa organizacji, miasto, imię i nazwisko osoby kontaktowej, adres e-mail, telefon (opcjonalnie), hasło (przechowywane wyłącznie w postaci skrótu).",
            "Przy rejestracji zapisujemy też wersję zaakceptowanego regulaminu, datę, adres IP i identyfikator przeglądarki (dziennik zdarzeń).",
            "Dane muzyków w aplikacji mobilnej: [zakres do uzupełnienia, w tym dane do rozliczeń].",
          ],
        },
        {
          heading: "Cele i podstawy prawne",
          points: ["[Cele przetwarzania i podstawy prawne z art. 6 RODO dla każdej kategorii danych]."],
        },
        {
          heading: "Odbiorcy danych",
          points: ["[Dostawcy hostingu, poczty e-mail, powiadomień push, przechowywania plików; kraje spoza EOG]."],
        },
        {
          heading: "Okres przechowywania",
          points: ["[Okresy przechowywania danych konta, dzienników zdarzeń i dokumentów]."],
        },
        {
          heading: "Prawa osób, których dane dotyczą",
          points: ["[Dostęp, sprostowanie, usunięcie, ograniczenie, przenoszenie, sprzeciw, skarga do Prezesa UODO]."],
        },
        {
          heading: "Pliki cookies",
          points: [
            "Strona informacyjna nie używa obecnie plików cookies analitycznych ani marketingowych. [do aktualizacji przy wdrożeniu analityki]",
          ],
        },
        {
          heading: "Zmiany polityki",
          points: ["[Zasady informowania o zmianach, data wejścia w życie]."],
        },
      ]}
    />
  );
}
