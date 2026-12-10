"use client";

import { useEffect, useRef, useState } from "react";
import { exampleData, financeSchema, STORAGE_KEY, type FinanceData } from "@/lib/finance-pro/model";

export function useFinanceData(initialData?: FinanceData, cloud = false, readOnly = false) {
  const [data, setData] = useState<FinanceData | null>(initialData ?? null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(Boolean(initialData));
  const [conflict, setConflict] = useState(false);
  const rawRef = useRef<string | null>(null);
  const dataRef = useRef<FinanceData | null>(initialData ?? null);
  const serverRevision = useRef(initialData?.revision ?? 0);
  const sending = useRef(false);
  const blocked = useRef(false);
  const unsaved = useRef(false);
  useEffect(() => {
    const task = requestAnimationFrame(() => {
      if(cloud) return;
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        rawRef.current = raw;
        const initial = raw ? financeSchema.parse(JSON.parse(raw)) : exampleData();
        dataRef.current = initial; setData(initial); setSaved(Boolean(raw));
      } catch { setError("Nie można odczytać zapisanych danych. Pobierz kopię i sprawdź plik przed rozpoczęciem nowego planera."); }
    });
    const storage = (event: StorageEvent) => {
      if(cloud) return;
      if ((event.key === STORAGE_KEY || event.key === null) && localStorage.getItem(STORAGE_KEY) !== rawRef.current) {
        blocked.current = true; setConflict(true);
        setError("Dane zmieniły się w innej karcie. Pobierz kopię tego widoku, a następnie odśwież stronę.");
      }
    };
    window.addEventListener("storage", storage);
    const beforeUnload = (event: BeforeUnloadEvent) => { if (unsaved.current) { event.preventDefault(); event.returnValue = ""; } };
    window.addEventListener("beforeunload", beforeUnload);
    return () => { cancelAnimationFrame(task); window.removeEventListener("storage", storage); window.removeEventListener("beforeunload", beforeUnload); };
  }, [cloud]);

  async function sendDraft() {
    if(sending.current || blocked.current || !dataRef.current) return;
    sending.current=true;
    try {
      while(unsaved.current && !blocked.current) {
        const draft: FinanceData=dataRef.current!;
        const response=await fetch('/api/finance-pro/data',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision:serverRevision.current,data:draft}),signal:AbortSignal.timeout(20000)});
        const body=await response.json();
        if(!response.ok) {
          if(response.status===409) { blocked.current=true;setConflict(true); }
          throw new Error(body.error || 'Nie udało się zapisać budżetu.');
        }
        serverRevision.current=body.revision;
        if(dataRef.current===draft) {
          const current: FinanceData={...draft,revision:body.revision};dataRef.current=current;setData(current);
          unsaved.current=false;setSaved(true);setError('');
        }
      }
    } catch(e) { setSaved(false);setError(e instanceof Error ? e.message : 'Nie udało się zapisać. Pobierz kopię i ponów zapis.'); }
    finally { sending.current=false; }
  }

  function commit(next: FinanceData) {
    if(readOnly) {setError('Abonament jest nieaktywny. Możesz przeglądać i pobrać dane lub odnowić Pro.');return false;}
    if (blocked.current) return false;
    const valid = financeSchema.safeParse({ ...next, revision: (dataRef.current?.revision ?? 0) + 1 });
    if (!valid.success) { setError(valid.error.issues[0]?.message ?? "Sprawdź dane."); return false; }
    if(cloud) {
      dataRef.current=valid.data;setData(valid.data);setSaved(false);unsaved.current=true;
      void sendDraft();return "pending" as const;
    }
    try {
      if (localStorage.getItem(STORAGE_KEY) !== rawRef.current) {
        blocked.current = true; setConflict(true); setError("Dane zmieniły się w innej karcie. Pobierz kopię i odśwież stronę."); return false;
      }
      const raw = JSON.stringify(valid.data);
      localStorage.setItem(STORAGE_KEY, raw); rawRef.current = raw;
      dataRef.current = valid.data; setData(valid.data); setSaved(true); setError("");
      unsaved.current = false;
      return "saved" as const;
    } catch {
      // Keep the full draft in memory, with an explicit unsaved state.
      dataRef.current = valid.data; setData(valid.data); setSaved(false);
      unsaved.current = true;
      setError("Nie udało się zapisać w przeglądarce. Zostaw tę kartę otwartą i pobierz kopię danych.");
      // The mutation was applied once. Retrying must persist this draft,
      // never resubmit the original add-transaction form.
      return "draft" as const;
    }
  }
  return { data, error, saved, conflict, commit };
}
