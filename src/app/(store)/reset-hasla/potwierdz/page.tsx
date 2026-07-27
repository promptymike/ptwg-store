import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { isValidRecoveryTokenHash } from "@/lib/password-recovery";

export const metadata: Metadata = {
  title: "Potwierdź reset hasła",
  robots: {
    index: false,
    follow: false,
  },
  referrer: "no-referrer",
};

type ConfirmResetPageProps = {
  searchParams: Promise<{
    token_hash?: string;
    error?: string;
  }>;
};

export default async function ConfirmResetPage({
  searchParams,
}: ConfirmResetPageProps) {
  const params = await searchParams;
  const tokenHash = params.token_hash ?? "";
  const validToken = isValidRecoveryTokenHash(tokenHash);
  const hasError = Boolean(params.error) || !validToken;

  return (
    <div className="shell section-space">
      <section className="surface-panel gold-frame mx-auto w-full max-w-xl space-y-6 p-6 sm:p-8">
        <div className="space-y-3">
          <span className="eyebrow">Potwierdzenie bezpieczeństwa</span>
          <div>
            <h1 className="text-4xl text-foreground sm:text-5xl">
              {hasError ? "Link jest nieważny" : "Potwierdź reset hasła"}
            </h1>
            <p className="mt-3 text-sm text-muted-foreground sm:text-base">
              {hasError
                ? "Ten link wygasł albo został już użyty. Poproś o nową wiadomość."
                : "Kliknij poniżej, aby jednorazowo potwierdzić link i przejść do ustawienia nowego hasła."}
            </p>
          </div>
        </div>

        {!hasError ? (
          <form action="/auth/confirm" method="get">
            <input type="hidden" name="token_hash" value={tokenHash} />
            <input type="hidden" name="type" value="recovery" />
            <Button type="submit" size="lg" className="w-full">
              Potwierdź i ustaw nowe hasło
            </Button>
          </form>
        ) : (
          <Button
            size="lg"
            className="w-full"
            render={<Link href="/reset-hasla/zapomniane" />}
          >
            Wyślij nowy link
          </Button>
        )}
      </section>
    </div>
  );
}
