import { createCollectionSocialImage } from "@/lib/social-images";

export const runtime = "nodejs";

const COLLECTIONS = {
  blog: {
    eyebrow: "Blog Templify",
    title: "Praktyczne odpowiedzi na codzienne problemy.",
    description:
      "Finanse, produktywność, zdrowie i organizacja — konkretnie, spokojnie i do zastosowania.",
  },
  produkty: {
    eyebrow: "Ebooki i poradniki",
    title: "Wybierz jeden obszar. Zacznij działać.",
    description:
      "Praktyczne materiały cyfrowe, które pomagają przejść od wiedzy do realnej zmiany.",
  },
  planery: {
    eyebrow: "Interaktywne planery online",
    title: "Twoje życie pod kontrolą — także z telefonu.",
    description:
      "Finanse, rodzina, posiłki i praca w jednym przejrzystym systemie z automatycznym zapisem.",
  },
} as const;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ kind: string }> },
) {
  const { kind } = await params;
  const content = COLLECTIONS[kind as keyof typeof COLLECTIONS];

  if (!content) {
    return new Response("Nie znaleziono grafiki.", { status: 404 });
  }

  return createCollectionSocialImage({ kind, ...content });
}
