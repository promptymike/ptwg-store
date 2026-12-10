"use client";
import { SunMedium } from "lucide-react";
import { useTheme } from "@/components/theme/theme-provider";

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { theme, setTheme } = useTheme();
  return (
    <label className={compact ? "theme-choice theme-choice-compact" : "theme-choice"} title="Wybierz motyw strony">
      <SunMedium size={18} aria-hidden="true" />
      <select aria-label="Motyw strony" value={theme} onChange={event => setTheme(event.target.value as "light" | "dark" | "system")}>
        <option value="light">Jasny</option><option value="dark">Ciemny</option><option value="system">Systemowy</option>
      </select>
    </label>
  );
}
