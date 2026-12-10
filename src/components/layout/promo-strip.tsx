"use client";
import { useEffect, useState } from "react";
import { Copy, Check, X } from "lucide-react";
const CODE = "TEMPLIFY15";
const KEY = "templify:promo-strip-dismissed";
export function PromoStrip() {
  const [visible, setVisible] = useState(false);
  const [status, setStatus] = useState("");
  useEffect(() => {
    let dismissed = false;
    try { dismissed = localStorage.getItem(KEY) === "1"; } catch { /* Storage may be unavailable. */ }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read browser preference after hydration
    setVisible(!dismissed);
  }, []);
  if (!visible) return null;
  return <div className="shop-promo"><div className="shell">
    <span>15% rabatu na zakup jednorazowy</span>
    <button type="button" className="promo-code" aria-label="Skopiuj kod TEMPLIFY15" onClick={async () => {
      try { await navigator.clipboard.writeText(CODE); setStatus("Kod skopiowany"); }
      catch { setStatus("Wpisz kod TEMPLIFY15 przy płatności"); }
    }}>{CODE}{status === "Kod skopiowany" ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}</button>
    <span className="promo-help" aria-hidden>{status || "z kodem przy płatności"}</span>
    <span className="sr-only" role="status">{status}</span>
    <button type="button" className="promo-dismiss" aria-label="Zamknij pasek rabatu" onClick={() => {
      setVisible(false); try { localStorage.setItem(KEY, "1"); } catch { /* Dismiss for this visit. */ }
    }}><X size={16} aria-hidden /></button>
  </div></div>;
}
