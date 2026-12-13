"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Cloud, CloudOff, LoaderCircle } from "lucide-react";
import { catchUp } from "@/lib/planners/finance-owned/recurring";
import { PlannerSaveController, type PlannerSaveState } from "@/lib/planners/save-controller";
import { FeedbackWidget } from "./feedback-widget";
import styles from "./workspace.module.css";

const slug = "planer-finansow";
const labels = {
  loading: "Łączenie z kontem…", saving: "Zapisywanie…", saved: "Zapisano na koncie",
  error: "Zapis niedostępny", conflict: "Konflikt zapisu",
};

export function FinanceWorkspace({ ownerId, embedAccessToken }: { ownerId: string; embedAccessToken: string }) {
  const router = useRouter();
  const iframe = useRef<HTMLIFrameElement>(null);
  const controller = useRef<PlannerSaveController | null>(null);
  const [status, setStatus] = useState<PlannerSaveState>("loading");
  const [loaded, setLoaded] = useState(false);
  const [editable, setEditable] = useState(false);
  const [failed, setFailed] = useState(false);
  const [eligible, setEligible] = useState(false);
  const [surface, setSurface] = useState({ idle: false, dark: false });

  useEffect(() => {
    const draftKey = `templify:planner-draft:${ownerId}:${slug}`;
    const hiddenKey = `templify:finance-start-hidden:${ownerId}`;
    let active = true;
    let hydrated = false;
    let nonce = crypto.randomUUID();
    let timeout: ReturnType<typeof setTimeout>;
    const saver = new PlannerSaveController({
      url: "/api/planner-instances/" + slug,
      fetch: window.fetch.bind(window),
      state: state => {
        if (!active) return;
        setStatus(state);
        // Only a clean server snapshot can qualify. Keep the financial data out of feedback.
        if (state === "saved") {
          try {
            const rows = JSON.parse(saver.data.pw_transactions ?? "[]");
            setEligible(Array.isArray(rows) && rows.filter(t => t && !t.fromRecurring &&
              (t.type === "income" || t.type === "expense")).length >= 3);
          } catch { setEligible(false); }
        }
      },
      readDraft() {
        try { return JSON.parse(sessionStorage.getItem(draftKey) ?? "null"); }
        catch { return null; }
      },
      writeDraft(draft) {
        try {
          if (draft) sessionStorage.setItem(draftKey, JSON.stringify(draft));
          else sessionStorage.removeItem(draftKey);
        } catch { /* Leave guard still applies when storage is disabled. */ }
      },
    });
    controller.current = saver;

    function watchFrame() {
      clearTimeout(timeout);
      timeout = setTimeout(() => { if (active) setFailed(true); }, 30000);
    }

    async function load() {
      if (await saver.load() && active && !saver.conflict) {
        watchFrame();
        setLoaded(true);
      }
    }

    function onMessage(event: MessageEvent) {
      const frame = iframe.current?.contentWindow;
      const message = event.data;
      if (!frame || event.source !== frame || message?.slug !== slug || !saver.ready || saver.conflict) return;
      if (message.type === "templify:planner-ready" && message.mode === "owned") {
        hydrated = false;
        setEditable(false);
        if (message.hydrationNonce === nonce) {
          // Acknowledge only the reloaded document. Commit both keys in one versioned PATCH.
          try {
            const patch = catchUp(saver.data, new Date());
            if (patch) {
              saver.change("pw_transactions", patch.pw_transactions);
              saver.change("pw_recurring", patch.pw_recurring);
              void saver.flush();
              // Rehydrate the bridge too, so the next edit cannot drop a caught-up entry.
              nonce = crypto.randomUUID();
            }
          } catch {
            clearTimeout(timeout);
            setFailed(true);
            return;
          }
        }
        if (message.hydrationNonce !== nonce) {
          watchFrame();
          frame.postMessage({ type: "templify:planner-hydrate", slug, data: saver.data, hydrationNonce: nonce, reload: true }, "*");
          return;
        }
        clearTimeout(timeout);
        let hidden = false;
        try { hidden = localStorage.getItem(hiddenKey) === "1"; } catch { /* optional preference */ }
        hydrated = true;
        frame.postMessage({ type: "finance:start", slug, hidden }, "*");
        setFailed(false);
        setEditable(true);
        return;
      }
      if (!hydrated) return;
      if (message.type === "finance:surface") {
        setSurface({ idle: message.idle === true, dark: message.dark === true });
      }
      if (message.type === "finance:hide") {
        try { localStorage.setItem(hiddenKey, "1"); } catch { /* hidden for this session */ }
        frame.postMessage({ type: "finance:hidden", slug }, "*");
      }
      if (message.type === "templify:planner-change" && typeof message.key === "string"
        && (typeof message.value === "string" || message.value === null)) {
        saver.change(message.key, message.value);
      }
      if (message.type === "templify:planner-clear") saver.clear();
    }

    function beforeUnload(event: BeforeUnloadEvent) {
      if (!saver.dirty) return;
      void saver.flush(true);
      event.preventDefault();
      event.returnValue = "";
    }
    function onHidden() { if (document.hidden) void saver.flush(true); }
    function flush() { void saver.flush(true); }
    function online() { if (saver.ready) void saver.flush(); else void load(); }
    window.addEventListener("message", onMessage);
    window.addEventListener("beforeunload", beforeUnload);
    window.addEventListener("pagehide", flush);
    window.addEventListener("online", online);
    document.addEventListener("visibilitychange", onHidden);
    void load();
    return () => {
      active = false;
      clearTimeout(timeout);
      window.removeEventListener("message", onMessage);
      window.removeEventListener("beforeunload", beforeUnload);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("online", online);
      document.removeEventListener("visibilitychange", onHidden);
      saver.dispose();
    };
  }, [ownerId, embedAccessToken]);

  function download() {
    const saver = controller.current;
    if (!saver) return;
    const link = document.createElement("a");
    const snapshot = { planner: slug, version: saver.version, data: saver.data };
    link.href = URL.createObjectURL(new Blob([JSON.stringify(snapshot)], { type: "application/json" }));
    link.download = slug + "-kopia-zmian.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  const conflict = status === "conflict";
  const blocked = !editable || conflict || failed;
  const Icon = conflict || status === "error" ? CloudOff : status === "saved" ? Cloud : LoaderCircle;
  return (
    <div className={styles.workspace}>
      <header>
        <a href="/biblioteka" aria-label="Wróć do biblioteki" onClick={async event => {
          const saver = controller.current;
          if (!saver?.dirty) return;
          event.preventDefault();
          await saver.flush();
          if (!saver.dirty) router.push("/biblioteka");
        }}><ArrowLeft size={20} /></a>
        <div>
          <h1>Planer Finansów</h1>
          <FeedbackWidget ownerId={ownerId} eligible={eligible && !blocked && status === "saved"}
            idle={surface.idle} dark={surface.dark} />
        </div>
        <span role="status"><Icon size={16} />{labels[status]}</span>
      </header>
      {(conflict || status === "error" || failed) && (
        <div role="alert">
          <p>{conflict ? "Nie nadpisaliśmy zmian z innej karty. Pobierz kopię przed wczytaniem zapisu z konta."
            : failed ? "Nie udało się otworzyć planera. Odśwież stronę."
            : loaded ? "Sprawdź połączenie. Nie zamykaj karty, ponowimy zapis automatycznie." : "Nie udało się wczytać danych z konta."}</p>
          {(loaded || conflict) && <button onClick={download}>Pobierz kopię zmian</button>}
          {conflict ? <button onClick={() => {
            if (!window.confirm("Czy masz kopię zmian? Wczytanie zastąpi ten widok zapisem z konta.")) return;
            controller.current?.discardDraft();
            window.location.reload();
          }}>Wczytaj zapis z konta</button> : <button onClick={() => {
            if (loaded && !failed) void controller.current?.flush();
            else window.location.reload();
          }}>Ponów</button>}
        </div>
      )}
      <div className={styles.content}>
        {blocked && <div>{conflict || failed || status === "error" ? "Wybierz działanie powyżej." : "Wczytywanie Twojego planera…"}</div>}
        {loaded && <iframe ref={iframe} title="Planer Finansów" inert={blocked}
          sandbox="allow-scripts allow-forms allow-modals allow-downloads allow-popups"
          src={`/narzedzia/planer-finansow/embed?access=${encodeURIComponent(embedAccessToken)}`} />}
      </div>
    </div>
  );
}
