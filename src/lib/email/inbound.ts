const SUPPORT_ADDRESS = "kontakt@templify.pl";

export function mailboxAddress(value: string) {
  const bracketed = value.match(/<([^<>]+)>/);
  return (bracketed?.[1] ?? value).trim().toLowerCase();
}

export function mailboxDisplayName(value: string) {
  const address = mailboxAddress(value);
  const bracketIndex = value.lastIndexOf("<");
  const candidate =
    bracketIndex > 0
      ? value
          .slice(0, bracketIndex)
          .trim()
          .replace(/^["']|["']$/g, "")
      : "";

  return candidate || address.split("@")[0] || "Klient";
}

export function inboundTicketNumber(subject: string) {
  return subject.match(/\bTPL-\d{3,}\b/i)?.[0]?.toUpperCase() ?? null;
}

function decodeBasicEntities(value: string) {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

export function inboundPlainText(text: string | null, html: string | null) {
  const source =
    text?.trim() ||
    decodeBasicEntities(
      (html ?? "")
        .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
        .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/p>/gi, "\n")
        .replace(/<[^>]+>/g, " "),
    ).trim();

  return source
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .slice(0, 20_000);
}

export function isAutomatedInbound(
  from: string,
  headers: Record<string, string> | null,
) {
  const sender = mailboxAddress(from);
  if (sender === SUPPORT_ADDRESS || sender.endsWith("@templify.pl")) return true;
  if (/^(mailer-daemon|postmaster|no-?reply)@/i.test(sender)) return true;

  const normalized = Object.fromEntries(
    Object.entries(headers ?? {}).map(([key, value]) => [
      key.toLowerCase(),
      value.toLowerCase(),
    ]),
  );

  const autoSubmitted = normalized["auto-submitted"];
  if (autoSubmitted && autoSubmitted !== "no") return true;

  const precedence = normalized.precedence;
  return Boolean(precedence && /bulk|junk|list/.test(precedence));
}

export function isSupportRecipient(addresses: string[]) {
  return addresses.some((address) => mailboxAddress(address) === SUPPORT_ADDRESS);
}
