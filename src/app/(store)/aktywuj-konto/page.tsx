import type { Metadata } from "next";
import Link from "next/link";

import { TokenConfirmationButton } from "@/components/auth/token-confirmation-button";
import { Button } from "@/components/ui/button";
import { normalizeAuthRedirectPath } from "@/lib/auth-url";
import { isValidRecoveryTokenHash } from "@/lib/password-recovery";

export const metadata: Metadata = {
  title: "Aktywuj konto",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type PageProps = {
  searchParams: Promise<{
    token_hash?: string;
    type?: string;
    next?: string;
    error?: string;
  }>;
};

export default async function ActivateAccountPage({
  searchParams,
}: PageProps) {
  const params = await searchParams;
  const tokenHash = params.token_hash ?? "";
  const type = params.type === "magiclink" ? "magiclink" : "signup";
  const valid = isValidRecoveryTokenHash(tokenHash) && !params.error;

  return (
    <main className="site-container py-12 sm:py-20">
      <section className="surface-panel gold-frame mx-auto max-w-xl space-y-6 p-6 sm:p-10">
        <div className="space-y-3">
          <span className="eyebrow">Bezpieczeństwo konta</span>
          <h1 className="text-4xl text-foreground sm:text-5xl">
            {valid ? "Potwierdź aktywację" : "Link jest nieważny"}
          </h1>
          <p className="text-sm leading-7 text-muted-foreground">
            {valid
              ? "Kliknij poniżej, aby jednorazowo potwierdzić adres e-mail i zalogować się do Templify."
              : "Link jest niepełny, wygasł albo został już wykorzystany. Możesz poprosić o nowy na stronie logowania."}
          </p>
        </div>

        {valid ? (
          <TokenConfirmationButton
            tokenHash={tokenHash}
            type={type}
            next={normalizeAuthRedirectPath(params.next ?? "/konto")}
            label="Aktywuj konto"
          />
        ) : (
          <Button render={<Link href="/logowanie" />} size="lg">
            Przejdź do logowania
          </Button>
        )}
      </section>
    </main>
  );
}
