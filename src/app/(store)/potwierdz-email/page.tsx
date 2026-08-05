import type { Metadata } from "next";
import Link from "next/link";

import { TokenConfirmationButton } from "@/components/auth/token-confirmation-button";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Potwierdź zmianę adresu e-mail",
  robots: {
    index: false,
    follow: false,
  },
};
import { isValidRecoveryTokenHash } from "@/lib/password-recovery";

type Props = {
  searchParams: Promise<{
    token_hash?: string | string[];
    type?: string | string[];
    error?: string | string[];
  }>;
};

export default async function ConfirmEmailChangePage({ searchParams }: Props) {
  const params = await searchParams;
  const tokenHash =
    typeof params.token_hash === "string" ? params.token_hash : null;
  const hasError = params.error === "invalid_or_expired";
  const isValid =
    params.type === "email_change" && isValidRecoveryTokenHash(tokenHash);

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-xl items-center px-5 py-16">
      <section className="surface-panel w-full space-y-5 p-7 sm:p-10">
        <span className="eyebrow">Bezpieczeństwo konta</span>
        <h1 className="text-3xl text-foreground">Potwierdź zmianę adresu</h1>
        {hasError || !isValid ? (
          <>
            <p className="text-muted-foreground">
              Link jest nieprawidłowy albo wygasł. Rozpocznij zmianę ponownie w
              ustawieniach konta.
            </p>
            <Button render={<Link href="/konto#ustawienia" />}>
              Przejdź do konta
            </Button>
          </>
        ) : (
          <>
            <p className="text-muted-foreground">
              To dodatkowy krok chroniący jednorazowy link przed automatycznym
              otwarciem przez program pocztowy.
            </p>
            <TokenConfirmationButton
              tokenHash={tokenHash!}
              type="email_change"
              next="/konto#ustawienia"
              label="Potwierdzam zmianę"
            />
          </>
        )}
      </section>
    </main>
  );
}
