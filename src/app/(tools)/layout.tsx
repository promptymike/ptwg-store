import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default function ToolsLayout({ children }: { children: ReactNode }) {
  return <main className="min-h-dvh bg-[#11100d]">{children}</main>;
}
