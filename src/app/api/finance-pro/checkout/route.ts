export async function POST() {
  return Response.json({ error: "Sprzedaż abonamentu została zakończona." }, { status: 410 });
}
