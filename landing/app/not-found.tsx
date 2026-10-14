import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center sm:px-6">
      <p className="font-serif text-6xl font-semibold text-brass">404</p>
      <h1 className="mt-4 font-serif text-3xl font-semibold text-ink">Nie znaleziono strony</h1>
      <p className="mt-3 text-muted-foreground">Ta strona nie istnieje albo została przeniesiona.</p>
      <Link href="/" className="mt-8 inline-block font-medium text-primary underline underline-offset-4">
        Wróć na stronę główną
      </Link>
    </div>
  );
}
