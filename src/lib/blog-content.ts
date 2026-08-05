export type BlogHeading = {
  id: string;
  title: string;
  level: 2 | 3;
};

function cleanMarkdownLabel(value: string) {
  return value
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_`~]/g, "")
    .trim();
}

export function slugifyBlogHeading(value: string) {
  return cleanMarkdownLabel(value)
    .toLocaleLowerCase("pl-PL")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/g, "l")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function extractBlogHeadings(markdown: string): BlogHeading[] {
  const headings: BlogHeading[] = [];
  const usedIds = new Map<string, number>();

  for (const match of markdown.matchAll(/^(##|###)\s+(.+)$/gm)) {
    const title = cleanMarkdownLabel(match[2]);
    const baseId = slugifyBlogHeading(title);
    const count = usedIds.get(baseId) ?? 0;
    usedIds.set(baseId, count + 1);
    headings.push({
      id: count === 0 ? baseId : `${baseId}-${count + 1}`,
      title,
      level: match[1] === "##" ? 2 : 3,
    });
  }

  return headings;
}
