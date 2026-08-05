"use client";

import { useEffect } from "react";

export function PwaBootstrap() {
  // Keep offline/PWA support best-effort without interrupting visitors with
  // a custom installation prompt. Installation remains available from the
  // browser menu for people who actively want it.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;
    // Development chunks are not content-hashed, so registering the service
    // worker locally could keep stale JavaScript after edits.
    if (process.env.NODE_ENV !== "production") return;

    const register = () => {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .catch((error) => {
          console.warn("[pwa] sw register failed", error);
        });
    };

    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }, []);

  return null;
}
