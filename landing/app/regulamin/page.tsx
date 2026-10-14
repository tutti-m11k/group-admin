import type { Metadata } from "next";

import { LegalDraft } from "@/components/legal-draft";
import { PRODUCT_NAME, TERMS_VERSION, TRIAL_DAYS } from "@/core/site";

export const metadata: Metadata = {
  title: "Regulamin (szkic)",
  description: `Szkic regulaminu usługi ${PRODUCT_NAME}, do uzupełnienia przez prawnika.`,
  alternates: { canonical: "/regulamin" },
  // Szkic nie powinien trafić do wyszukiwarek przed weryfikacją prawną.
  robots: { index: false, follow: true },
};

export default function TermsPage() {
  return (
    <LegalDraft
      title="Regulamin świadczenia usług"
      version={TERMS_VERSION}
      sections={[
        {
          heading: "Postanowienia ogólne",
          points: [
            `Usługodawcą ${PRODUCT_NAME} jest [nazwa operatora, forma prawna, adres siedziby, KRS/CEIDG, NIP, REGON].`,
            "Kontakt z usługodawcą: [adres e-mail], [telefon], [adres korespondencyjny].",
            "Regulamin określa zasady korzystania z panelu organizacji oraz aplikacji mobilnej dla muzyków.",
          ],
        },
        {
          heading: "Definicje",
          points: [
            "Organizacja: [definicja – podmiot rejestrujący konto, np. filharmonia, orkiestra, teatr, zespół, agencja].",
            "Użytkownik organizacji, Muzyk, Konto, Okres próbny, Umowa: [definicje do uzupełnienia].",
          ],
        },
        {
          heading: "Rejestracja i okres próbny",
          points: [
            `Rejestracja organizacji następuje przez formularz na stronie; konto otrzymuje ${TRIAL_DAYS}-dniowy okres próbny bez opłat.`,
            "Osoba rejestrująca oświadcza, że jest uprawniona do działania w imieniu organizacji. [do weryfikacji]",
            "Zasady zakończenia okresu próbnego i zawarcia umowy: [do uzupełnienia].",
          ],
        },
        {
          heading: "Zakres usług",
          points: ["[Opis funkcji panelu organizacji i aplikacji dla muzyków, poziom dostępności usługi, wsparcie]."],
        },
        {
          heading: "Umowy i akceptacja dokumentów online",
          points: [
            "Akceptacja dokumentów w serwisie odbywa się w formie dokumentowej z zapisem daty, adresu IP i identyfikatora przeglądarki. [do weryfikacji prawnej]",
          ],
        },
        {
          heading: "Opłaty",
          points: ["[Cennik, okres rozliczeniowy, faktury, skutki braku płatności]."],
        },
        {
          heading: "Obowiązki i odpowiedzialność",
          points: ["[Obowiązki organizacji i muzyków, zakazane treści, ograniczenia odpowiedzialności usługodawcy]."],
        },
        {
          heading: "Dane osobowe",
          points: [
            "Zasady przetwarzania danych osobowych opisuje Polityka prywatności. [umowa powierzenia przetwarzania danych z organizacjami – do uzupełnienia]",
          ],
        },
        {
          heading: "Reklamacje",
          points: ["[Tryb i terminy rozpatrywania reklamacji]."],
        },
        {
          heading: "Rozwiązanie umowy i usunięcie konta",
          points: ["[Wypowiedzenie, eksport danych, termin usunięcia danych po zakończeniu umowy]."],
        },
        {
          heading: "Postanowienia końcowe",
          points: ["[Zmiany regulaminu, prawo właściwe, sąd właściwy, data wejścia w życie]."],
        },
      ]}
    />
  );
}
