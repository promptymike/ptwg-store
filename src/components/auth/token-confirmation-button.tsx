"use client";

import { Button } from "@/components/ui/button";

type Props = {
  tokenHash: string;
  type: "signup" | "magiclink" | "recovery" | "email_change";
  label: string;
  next?: string;
};

export function TokenConfirmationButton({
  tokenHash,
  type,
  label,
  next,
}: Props) {
  return (
    <Button
      type="button"
      size="lg"
      className="w-full"
      onClick={() => {
        const destination = new URL("/auth/confirm", window.location.origin);
        destination.searchParams.set("token_hash", tokenHash);
        destination.searchParams.set("type", type);
        if (next) destination.searchParams.set("next", next);
        window.location.assign(destination);
      }}
    >
      {label}
    </Button>
  );
}
