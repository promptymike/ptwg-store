import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SalesHome } from "@/components/sales-preview/sales-home";
export const metadata: Metadata = { title: "Templify — podgląd", robots: { index: false, follow: false } };
export default function SalesPreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <SalesHome preview />;
}
