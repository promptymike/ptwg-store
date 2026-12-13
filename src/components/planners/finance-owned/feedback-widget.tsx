"use client";

import { useEffect, useState } from "react";
import { Check, Frown, Meh, Smile, X } from "lucide-react";
import { commentLimit, surveyVersion } from "@/lib/planners/finance-owned/feedback";
import styles from "./feedback.module.css";

const ratings = [["Słabo", Frown], ["Dobrze", Meh], ["Świetnie", Smile]] as const;

export function FeedbackWidget({ ownerId, eligible, idle, dark }: {
  ownerId: string; eligible: boolean; idle: boolean; dark: boolean;
}) {
  const key = `templify:finance-feedback:${ownerId}:v${surveyVersion}`;
  const [manual, setManual] = useState(false);
  const [prompt, setPrompt] = useState(false);
  const [muted, setMuted] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [state, setState] = useState<"ready" | "sending" | "sent" | "duplicate">("ready");
  const [error, setError] = useState("");
  const auto = eligible && idle && !muted;
  const visible = manual || (auto && prompt);
  const complete = state === "sent" || state === "duplicate";
  const sending = state === "sending";

  useEffect(() => {
    if (!auto) return;
    const timer = setTimeout(() => {
      try { if (localStorage.getItem(key)) return; } catch { return; }
      setPrompt(true);
    }, 1800);
    return () => clearTimeout(timer);
  }, [auto, key]);

  function mute() {
    setMuted(true);
    try { localStorage.setItem(key, "1"); } catch { /* muted until unmount */ }
  }

  function close() {
    mute();
    setManual(false);
    setPrompt(false);
    setError("");
    setComment("");
    setRating(0);
  }

  async function send() {
    if (!rating || sending) return;
    setState("sending");
    setError("");
    try {
      const response = await fetch("/api/planner-instances/planer-finansow/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment: comment.trim(), survey_version: surveyVersion }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error || "Spróbuj ponownie za chwilę.");
        setState("ready");
        return;
      }
      setState(result.alreadySent ? "duplicate" : "sent");
      setComment("");
      mute();
    } catch {
      setError("Sprawdź połączenie i spróbuj ponownie.");
      setState("ready");
    }
  }

  return (
    <div className={styles.feedback} data-dark={dark}>
      <button type="button" className={styles.trigger} aria-expanded={visible}
        onClick={() => visible ? close() : setManual(true)}>Zgłoś problem / uwagi</button>
      {visible && <section className={styles.panel} aria-label="Opinia o planerze"
        onKeyDown={e => { if (e.key === "Escape") close(); }}>
        <button type="button" aria-label="Zamknij opinię" className={styles.close} onClick={close}><X size={18} /></button>
        {complete ? <>
          <strong role="status">{state === "sent" ? "Dziękujemy za opinię!" : "Mamy już Twoją ocenę."}</strong>
          <p>Potrzebujesz pomocy? <a href="/kontakt" target="_blank" rel="noopener noreferrer">Napisz do nas</a></p>
        </> : <form className="ph-no-capture" onSubmit={e => { e.preventDefault(); void send(); }}>
          <strong>Jak oceniasz planer?</strong>
          <div className={styles.choices} role="group" aria-label="Ocena">
            {ratings.map(([label, Face], index) => (
              <button type="button" key={label} aria-pressed={rating === index + 1}
                disabled={sending} onClick={() => { setManual(true); setRating(index + 1); }}>
                <Face size={20} aria-hidden />{label}
              </button>
            ))}
          </div>
          {manual && <>
            <label>Uwagi lub opis problemu (opcjonalnie)
              <textarea rows={3} maxLength={commentLimit} value={comment} disabled={sending}
                placeholder="Pomiń kwoty i dane osobiste." onChange={e => setComment(e.target.value)} />
            </label>
            {error && <p aria-live="polite">{error}</p>}
            <button type="submit" className={styles.submit} disabled={!rating || sending}>
              <Check size={16} />{sending ? "Wysyłanie…" : "Wyślij opinię"}
            </button>
          </>}
        </form>}
      </section>}
    </div>
  );
}
