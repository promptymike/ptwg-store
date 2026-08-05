import { BookOpenText, Sparkles } from "lucide-react";

type BlogCoverProps = {
  title: string;
  imageUrl?: string | null;
  compact?: boolean;
};

function getTheme(title: string) {
  const normalized = title.toLocaleLowerCase("pl-PL");
  if (normalized.includes("adhd") || normalized.includes("time blindness")) {
    return "from-violet-950 via-violet-800 to-fuchsia-500";
  }
  if (
    normalized.includes("budżet") ||
    normalized.includes("finans") ||
    normalized.includes("wydatk")
  ) {
    return "from-emerald-950 via-emerald-800 to-amber-400";
  }
  if (normalized.includes("podróż")) {
    return "from-sky-950 via-cyan-700 to-amber-300";
  }
  if (normalized.includes("budow") || normalized.includes("remont")) {
    return "from-zinc-950 via-amber-800 to-yellow-400";
  }
  return "from-stone-950 via-primary to-amber-300";
}

export function BlogCover({ title, imageUrl, compact = false }: BlogCoverProps) {
  if (imageUrl) {
    return (
      <div
        aria-label={`Okładka artykułu: ${title}`}
        role="img"
        className="size-full bg-cover bg-center transition-transform duration-700 group-hover:scale-[1.025]"
        style={{ backgroundImage: `url(${imageUrl})` }}
      />
    );
  }

  return (
    <div
      aria-label={`Okładka artykułu: ${title}`}
      role="img"
      className={`relative flex size-full overflow-hidden bg-gradient-to-br ${getTheme(title)} p-5 text-white`}
    >
      <div className="absolute -right-10 -top-12 size-40 rounded-full border border-white/20 bg-white/10 blur-sm" />
      <div className="absolute -bottom-16 -left-8 size-44 rounded-full bg-amber-200/20 blur-2xl" />
      <div className="relative flex size-full flex-col justify-between">
        <div className="flex items-center justify-between gap-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/75">
          <span className="inline-flex items-center gap-1.5">
            <BookOpenText className="size-3.5" />
            Templify / blog
          </span>
          <Sparkles className="size-4 text-amber-200" />
        </div>
        <p
          className={
            compact
              ? "max-w-[92%] text-balance font-heading text-lg font-semibold leading-tight"
              : "max-w-[86%] text-balance font-heading text-3xl font-semibold leading-tight sm:text-5xl"
          }
        >
          {title}
        </p>
      </div>
    </div>
  );
}
