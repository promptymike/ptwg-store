"use client";

import { useEffect, useRef, useState, type ReactNode, type FormEvent } from "react";
import { X } from "lucide-react";

export function FinanceDialog({ title, children, onClose, onSubmit, submitLabel = "Zapisz", wide = false, saveError }: {
  title: string; children: ReactNode; onClose: () => void; onSubmit?: (data: FormData) => void;
  submitLabel?: string; wide?: boolean; saveError?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const dirty = useRef(false);
  const [confirmClose, setConfirmClose] = useState(false);
  function requestClose() { if (onSubmit && dirty.current) setConfirmClose(true); else onClose(); }
  useEffect(() => { const dialog = ref.current; dialog?.showModal(); return () => dialog?.close(); }, []);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    try { onSubmit?.(new FormData(event.currentTarget)); } catch (e) { setError(e instanceof Error ? e.message : "Sprawdź wpisane dane."); }
  }
  return <dialog ref={ref} className={`fp-dialog ${wide ? "fp-dialog-wide" : ""}`} aria-labelledby="fp-dialog-title" onCancel={e => { e.preventDefault(); requestClose(); }} onClick={e => { if (e.target === ref.current) { const r = ref.current.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) requestClose(); } }}>
    <div className="fp-dialog-head"><h2 id="fp-dialog-title">{title}</h2><button type="button" className="fp-icon-button" aria-label="Zamknij okno" onClick={requestClose}><X size={20} /></button></div>
    {confirmClose ? <div className="fp-dialog-body" role="alert"><p>Masz niewysłane zmiany w formularzu.</p><div className="fp-dialog-foot"><button className="fp-button" onClick={onClose}>Odrzuć zmiany</button><button autoFocus className="fp-button fp-primary" onClick={() => setConfirmClose(false)}>Wróć do edycji</button></div></div> : null}
    <form hidden={confirmClose} onChange={() => { dirty.current = true; }} onSubmit={submit}><div className="fp-dialog-body">{children}{error || saveError ? <p role="alert" className="fp-form-error">{error || saveError}</p> : null}</div>
      {onSubmit ? <div className="fp-dialog-foot"><button type="button" className="fp-button" onClick={requestClose}>Anuluj</button><button type="submit" className="fp-button fp-primary">{submitLabel}</button></div> : null}
    </form>
  </dialog>;
}

export function MoneyField({ label, name = "amount", value, allowZero = false }: { label: string; name?: string; value?: number; allowZero?: boolean }) {
  return <label className="fp-field"><span>{label}</span><div className="fp-money-input"><input name={name} aria-label={label} inputMode="decimal" required placeholder={allowZero ? "0,00" : "np. 49,90"} defaultValue={value === undefined ? "" : (value / 100).toFixed(2).replace(".", ",")} autoComplete="off" /><span>zł</span></div></label>;
}
