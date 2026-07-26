import { HeartHandshake } from "lucide-react";

import { cn } from "@/lib/utils";

export function PurchaseCarePromise({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4 text-sm leading-6 text-muted-foreground",
        className,
      )}
    >
      <HeartHandshake className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
      <p>
        <strong className="text-foreground">Nie działa albo jakość Ci nie odpowiada?</strong>{" "}
        Zgłoś nam problem — w ciągu 24 godzin rozpoczniemy jego obsługę. Jeśli nie będziemy mogli
        szybko doprowadzić produktu do działania zgodnego z opisem, zaproponujemy rozwiązanie,
        włącznie ze zwrotem pieniędzy, gdy będzie to właściwe. Nie ogranicza to Twoich ustawowych
        praw.
      </p>
    </div>
  );
}
