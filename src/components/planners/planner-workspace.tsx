"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CampaignLink } from "@/components/analytics/campaign-link";
import { countFunnelEvent } from "@/lib/funnel-client";
import { formatCurrency } from "@/lib/format";
import { ArrowLeft, Cloud, CloudOff, LoaderCircle, LockKeyhole } from "lucide-react";

import { useAnalytics } from "@/components/analytics/analytics-provider";
import type { InteractivePlanner } from "@/data/interactive-planners";

import { PlannerSaveController, type PlannerDraft, type PlannerSaveState } from "@/lib/planners/save-controller";

type SaveState = PlannerSaveState | "local";

export function PlannerWorkspace({
  planner,
  demo = false,
  embedAccessToken,
  ownerId,
}: {
  planner: InteractivePlanner;
  demo?: boolean;
  embedAccessToken?: string;
  ownerId?: string;
}) {
  const { track, analyticsEnabled } = useAnalytics();
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const saverRef = useRef<PlannerSaveController | null>(null);
  const nonceRef = useRef("");
  const [loaded, setLoaded] = useState(demo);
  const [editable, setEditable] = useState(demo);
  const hydratedRef = useRef(false);
  const demoTrackedRef = useRef(false);
  const demoChangedRef = useRef(false);
  const [demoSample, setDemoSample] = useState(true);
  const [demoResetPending, setDemoResetPending] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>(demo ? "local" : "loading");

  useEffect(() => {
    if (!demo || !analyticsEnabled || demoTrackedRef.current) return;
    demoTrackedRef.current = true;
    track("planner_demo_started", {
      surface: "planner_demo",
      product_id: planner.id,
      product_slug: planner.slug,
      product_name: planner.name,
    });
  }, [analyticsEnabled, demo, planner.id, planner.name, planner.slug, track]);

  const draftKey = "templify:planner-draft:" + ownerId + ":" + planner.slug;

  useEffect(() => {
    if (demo) return;
    let active = true;
    nonceRef.current = crypto.randomUUID();
    hydratedRef.current = false;
    const saver = new PlannerSaveController({
      url: "/api/planner-instances/" + planner.slug,
      fetch: window.fetch.bind(window),
      state: (state) => { if (active) setSaveState(state); },
      readDraft: () => {
        try { return JSON.parse(sessionStorage.getItem(draftKey) || "null") as PlannerDraft | null; }
        catch { return null; }
      },
      writeDraft: (draft) => {
        try { if (draft) sessionStorage.setItem(draftKey, JSON.stringify(draft)); else sessionStorage.removeItem(draftKey); }
        catch { /* The leave guard remains active if browser storage is unavailable. */ }
      },
    });
    saverRef.current = saver;
    void saver.load().then((ok) => { if (active && ok) setLoaded(true); });
    function beforeUnload(event: BeforeUnloadEvent) {
      if (!saver.dirty) return;
      void saver.flush(true);
      event.preventDefault();
      event.returnValue = "";
    }
    function onHidden() { if (document.visibilityState === "hidden") void saver.flush(true); }
    function onOnline() { if (saver.ready) void saver.flush(); else void saver.load().then((ok) => { if (active && ok) setLoaded(true); }); }
    window.addEventListener("beforeunload", beforeUnload);
    window.addEventListener("pagehide", onHidden);
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      active = false;
      window.removeEventListener("beforeunload", beforeUnload);
      window.removeEventListener("pagehide", onHidden);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onHidden);
      saver.dispose();
    };
  }, [demo, draftKey, planner.slug]);

  useEffect(() => {
    async function onMessage(event: MessageEvent) {
      const message = event.data;
      if (!message || message.slug !== planner.slug || event.source !== iframeRef.current?.contentWindow) return;
      const saver = saverRef.current;
      if (demo && message.type === "templify:planner-change" && message.userEdited && analyticsEnabled && !demoChangedRef.current) {
        demoChangedRef.current = true;
        track("planner_demo_changed", { product_slug: planner.slug, surface: "planner_demo" });
      }
      if (message.type === "templify:planner-ready" && !demo && saver?.ready) {
        if (message.hydrationNonce === nonceRef.current) {
          hydratedRef.current = true;
          setEditable(true);
        } else {
          hydratedRef.current = false;
          setEditable(false);
          iframeRef.current?.contentWindow?.postMessage({ type: "templify:planner-hydrate", slug: planner.slug, data: saver.data, hydrationNonce: nonceRef.current, reload: true }, "*");
        }
        return;
      }
      if (!demo && !hydratedRef.current) return;
      if (message.type === "templify:planner-ai-request" && !demo) {
        const response = await fetch(`/api/planner-instances/${planner.slug}/ai`, {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(message.body ?? {}),
        }).catch(() => null);
        const body = response ? await response.json().catch(() => ({ error: { message: "Nie udało się odczytać odpowiedzi AI." } })) : { error: { message: "Asystent AI jest chwilowo niedostępny." } };
        iframeRef.current?.contentWindow?.postMessage({ type: "templify:planner-ai-response", slug: planner.slug, requestId: String(message.requestId ?? ""), status: response?.status ?? 503, body }, "*");
        return;
      }
      if (!demo && message.type === "templify:planner-change") saver?.change(String(message.key), message.value === null ? null : String(message.value));
      if (!demo && message.type === "templify:planner-clear") saver?.clear();
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [demo, planner.slug, analyticsEnabled, track]);

  function downloadDraft() {
    const saver = saverRef.current;
    if (!saver) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify({ planner: planner.slug, version: saver.version, data: saver.data }, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = planner.slug + "-kopia-zmian.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const status = {
    loading: [LoaderCircle, "Łączenie z Twoim kontem…"],
    saving: [LoaderCircle, "Zapisywanie…"],
    saved: [Cloud, "Wszystko zapisane"],
    local: [LockKeyhole, "Demo — dane tylko w tej sesji"],
    error: [CloudOff, "Zapis niedostępny — zmiany czekają"],
    conflict: [CloudOff, "Zmiany w innej karcie — potrzebna decyzja"],
  }[saveState] as [typeof Cloud, string];
  const StatusIcon = status[0];
  const financeDemo = demo && planner.slug === "planer-finansow";
  useEffect(() => {
    if (financeDemo) countFunnelEvent("full_demo_open");
  }, [financeDemo]);
  const BackLink = demo ? CampaignLink : Link;
  const embedQuery = new URLSearchParams({
    mode: demo ? "demo" : "owned",
    ...(demo && planner.slug === "planer-finansow" ? { sample: demoSample ? "1" : "0" } : {}),
    ...(!demo && embedAccessToken ? { access: embedAccessToken } : {}),
  }).toString();

  return (
    <div className="flex h-dvh flex-col bg-[#11100d] text-white">
      <header className="flex min-h-16 items-center justify-between gap-4 border-b border-white/10 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <BackLink
            href={demo ? `/planery/${planner.slug}` : "/biblioteka"}
            onClick={async (event) => {
              const saver = saverRef.current;
              if (!saver?.dirty) return;
              event.preventDefault();
              await saver.flush();
              if (!saver.dirty) window.location.assign("/biblioteka");
            }}
            aria-label={demo ? "Wróć do strony planera" : "Wróć do biblioteki"}
            className="flex size-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 hover:bg-white/10"
          >
            <ArrowLeft className="size-4" />
          </BackLink>
          <div className="min-w-0">
            <h1 className="truncate font-semibold">{planner.name}</h1>
            {financeDemo
              ? <p className="text-xs text-white/75">Demo · dane tylko w tej sesji</p>
              : <p className="text-[10px] uppercase tracking-[.18em] text-white/45">Templify interactive</p>}
          </div>
        </div>
        {financeDemo ? (
          <button type="button" className="min-h-11 shrink-0 text-xs text-white/85 underline underline-offset-4" aria-expanded={demoResetPending} aria-controls="finance-demo-reset" onClick={() => setDemoResetPending(!demoResetPending)}>
            {demoSample ? "Zacznij od zera" : "Wczytaj przykład"}
          </button>
        ) : (
          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/65"><StatusIcon className={`size-3.5 ${saveState === "saving" || saveState === "loading" ? "animate-spin" : ""}`} />{status[1]}</div>
        )}
      </header>
      {demo ? (
        <div className={financeDemo
          ? "order-last flex shrink-0 items-center justify-center gap-2 border-t border-stone-200 bg-stone-50 px-3 pb-[env(safe-area-inset-bottom)] text-sm text-stone-800"
          : "flex flex-wrap items-center justify-center gap-x-4 gap-y-2 bg-amber-300 px-4 py-2.5 text-center text-xs font-semibold text-stone-950"}>
          <span>{financeDemo ? "Tryb demo ·" : "Testujesz darmowe demo. Pełna wersja zapisuje dane na Twoim koncie."}</span>
          <CampaignLink
            href={`/planery/${planner.slug}`}
            onClick={() => {
              if (financeDemo) countFunnelEvent("buy_click");
              track("cta_click", {
                surface: "planner_demo_banner",
                product_id: planner.id,
                product_slug: planner.slug,
                cta: "full_version",
              });
            }}
            className={financeDemo
              ? "inline-flex min-h-11 items-center font-semibold text-emerald-900 underline underline-offset-4"
              : "rounded-full bg-stone-950 px-4 py-2 text-white transition hover:bg-stone-800"}
          >
            {financeDemo ? `Kup pełną wersję — ${formatCurrency(planner.price)}` : `Pełna wersja — ${formatCurrency(planner.price)} jednorazowo`}
          </CampaignLink>
        </div>
      ) : null}
      {financeDemo && (
        <div id="finance-demo-reset" hidden={!demoResetPending} className="shrink-0 border-t border-stone-300 bg-amber-50 px-4 py-2 text-sm text-stone-950 sm:px-6">
          <p>Zmiana widoku usunie wpisy z tej sesji dema.</p>
          <div className="flex items-center gap-4">
            <button type="button" className="min-h-11 font-semibold underline underline-offset-4" onClick={() => { setDemoSample(!demoSample); setDemoResetPending(false); }}>
              {demoSample ? "Otwórz pusty planer" : "Przywróć dane przykładowe"}
            </button>
            <button type="button" className="min-h-11" onClick={() => setDemoResetPending(false)}>Anuluj</button>
          </div>
        </div>
      )}
      {!demo && (saveState === "error" || saveState === "conflict") ? (
        <div role="alert" className="flex flex-wrap items-center justify-center gap-3 bg-amber-100 px-4 py-3 text-sm text-stone-950">
          <p>{saveState === "conflict" ? "Nie nadpisaliśmy danych z innej karty. Pobierz kopię swoich zmian przed wczytaniem zapisu z konta." : "Sprawdź połączenie. Zachowaj tę kartę otwartą — zapis ponowimy automatycznie."}</p>
          {loaded ? <button type="button" onClick={downloadDraft} className="rounded-md border border-stone-400 px-3 py-2 font-semibold">Pobierz kopię zmian</button> : null}
          {saveState === "error" ? <button type="button" onClick={() => { if (saverRef.current?.ready) void saverRef.current.flush(); else window.location.reload(); }} className="rounded-md border border-stone-400 px-3 py-2">Ponów</button> : <button type="button" onClick={() => {
            if (!window.confirm("Czy masz już pobraną kopię zmian z tej karty? Wczytanie zastąpi ten widok zapisem z konta.")) return;
            saverRef.current?.discardDraft();
            window.location.reload();
          }} className="rounded-md border border-stone-400 px-3 py-2">Wczytaj zapis z konta</button>}
        </div>
      ) : null}
      <div className="relative flex min-h-0 flex-1">
      {(!editable || saveState === "conflict") && !demo ? <div className="absolute inset-0 z-10 grid place-items-center bg-stone-100/95 text-stone-700" aria-live="polite">{saveState === "conflict" ? "Zmiany są zachowane. Wybierz działanie powyżej." : "Wczytywanie Twojego planera…"}</div> : null}
      {loaded ? <iframe key={demo ? String(demoSample) : "owned"} ref={iframeRef} title={planner.name} src={`/api/planners/${planner.slug}/embed?${embedQuery}`} className="min-h-0 w-full flex-1 border-0 bg-white" sandbox="allow-scripts allow-forms allow-modals allow-downloads allow-popups" inert={!editable || saveState === "conflict"} /> : null}
      </div>
    </div>
  );
}
