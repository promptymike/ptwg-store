import Link from "next/link";

import { JsonLd } from "@/components/seo/json-ld";
import { getCanonicalUrl } from "@/lib/seo";

export type BreadcrumbItem = {
  name: string;
  href?: string;
};

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.href ? getCanonicalUrl(item.href) : undefined,
    })),
  };

  return (
    <>
      <JsonLd data={structuredData} />
      <nav aria-label="Okruszki" className="text-sm text-muted-foreground">
        <ol className="flex flex-wrap items-center gap-2">
          {items.map((item, index) => {
            const isLast = index === items.length - 1;
            return (
              <li key={`${item.name}-${index}`} className="contents">
                {item.href && !isLast ? (
                  <Link
                    href={item.href}
                    className="transition hover:text-foreground"
                  >
                    {item.name}
                  </Link>
                ) : (
                  <span
                    aria-current={isLast ? "page" : undefined}
                    className={isLast ? "text-foreground" : undefined}
                  >
                    {item.name}
                  </span>
                )}
                {!isLast ? <span aria-hidden>/</span> : null}
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
