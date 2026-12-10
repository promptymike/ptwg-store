import Link from "next/link";

export default function ProductNotFound() {
  return <section className="shell space-y-5 py-20">
    <h1 className="text-4xl">Ten produkt nie jest dostępny w ofercie</h1>
    <p className="max-w-xl text-muted-foreground">Skupiamy się teraz na planerach online. Jeśli masz już kupiony e-book, nadal znajdziesz go w swojej bibliotece po zalogowaniu na konto użyte do zakupu.</p>
    <div className="flex flex-wrap gap-4">
      <Link className="font-semibold underline underline-offset-4" href="/biblioteka">Moja biblioteka</Link>
      <Link className="font-semibold underline underline-offset-4" href="/planery">Zobacz planery</Link>
    </div>
  </section>;
}
