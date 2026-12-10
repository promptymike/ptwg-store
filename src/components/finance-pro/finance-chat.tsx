"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUp, MessageCircle, CircleHelp, RotateCcw } from "lucide-react";
import { type FinanceData, monthLabel, PLN, summarize } from "@/lib/finance-pro/model";

type Message = { role: "user" | "assistant"; content: string; source?: "local" | "openai" };
export function FinanceChat({ data, month, active, allowAI = true }: { data: FinanceData; month: string; active: boolean; allowAI?: boolean }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [configured, setConfigured] = useState(false);
  const [useAI, setUseAI] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const controller = useRef<AbortController | null>(null);
  const pending = useRef(false);
  const stats = summarize(data, month);
  useEffect(() => {
    const abort = new AbortController();
    if (allowAI) fetch("/api/finance-pro/chat", { signal: abort.signal }).then(r => r.json()).then(body => { setConfigured(Boolean(body.configured)); if(typeof body.remaining === 'number') setRemaining(body.remaining); }).catch(() => {});
    return () => { abort.abort(); controller.current?.abort(); };
  }, [allowAI]);
  useEffect(() => { if (active) end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [messages, busy, active]);
  async function ask(text: string) {
    if (!text.trim() || pending.current) return;
    pending.current = true; setBusy(true); setError("");
    const next: Message[] = [...messages, { role: "user", content: text.trim() }];
    setMessages(next); setQuestion("");
    controller.current = new AbortController();
    const timeout = setTimeout(() => controller.current?.abort(), 30000);
    try {
      const response = await fetch("/api/finance-pro/chat", { method: "POST", headers: { "Content-Type": "application/json" }, signal: controller.current.signal,
        body: JSON.stringify({ data, month, messages: next.slice(-11).map(({ role, content }) => ({ role, content: content.slice(0, 2500) })), useAI }) });
      const body = await response.json();
      if(typeof body.remaining === 'number') setRemaining(body.remaining);
      if (!response.ok) throw new Error(body.error || "Nie udało się pobrać odpowiedzi.");
      setMessages([...next, { role: "assistant", content: body.content, source: body.source }]);
    } catch (e) {
      setMessages(messages); setQuestion(text);
      setError(e instanceof Error && e.name !== "AbortError" ? e.message : "Odpowiedź trwała zbyt długo. Spróbuj ponownie.");
    } finally { clearTimeout(timeout); pending.current = false; setBusy(false); }
  }
  function submit(event: FormEvent) { event.preventDefault(); void ask(question); }
  return <div className="fp-chat-layout">
    <section className="fp-chat-panel" aria-label="Rozmowa o finansach">
      <div className="fp-chat-heading"><span className="fp-chat-avatar"><MessageCircle size={21} /></span><div><strong>Porozmawiaj o swoim budżecie</strong><p>{useAI ? "AI włączone · odpowiedzi z OpenAI" : "Podgląd odpowiedzi · bez połączenia z AI"}</p></div>{messages.length ? <button className="fp-icon-button" aria-label="Wyczyść rozmowę" disabled={busy} onClick={() => setMessages([])}><RotateCcw size={17} /></button> : null}</div>
      <div className="fp-messages" role="log" aria-live="polite" aria-label="Wiadomości">
        {messages.length === 0 ? <div className="fp-chat-welcome"><h2>O co chcesz zapytać?</h2><p>Możesz pisać zwyczajnie. Na przykład: „Czy wystarczy mi do końca miesiąca?”.</p><div className="fp-suggestions">{["Ile mogę jeszcze wydać w tym miesiącu?", "Gdzie wydaję najwięcej?", "Czy mogę wydać 400 zł?", "Jakie rachunki zostały?"].map(q => <button key={q} className="fp-suggestion" onClick={() => void ask(q)}>{q}<ArrowUp size={15} /></button>)}</div></div> : messages.map((message, i) => <div className={`fp-message fp-message-${message.role}`} key={i}>{message.role === "assistant" ? <small>{message.source === "openai" ? "Asystent AI" : "Lokalne obliczenia · podgląd"}</small> : null}<p>{message.content}</p></div>)}
        {busy ? <p className="fp-chat-wait" role="status">Sprawdzam dane…</p> : null}<div ref={end} />
      </div>
      {error ? <p role="alert" className="fp-form-error">{error}</p> : null}
      <form className="fp-chat-input" onSubmit={submit}><label className="fp-sr-only" htmlFor="fp-question">Twoje pytanie</label><textarea id="fp-question" value={question} onChange={e => setQuestion(e.target.value)} maxLength={2500} rows={2} placeholder="Np. czy mogę teraz wydać 400 zł?" onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void ask(question); } }} /><button className="fp-send" type="submit" disabled={busy || !question.trim()} aria-label="Wyślij pytanie"><ArrowUp size={21} /></button></form>
      <p className="fp-chat-note">Odpowiedzi opierają się na wpisanych danych. Asystent nie wykonuje przelewów.{remaining !== null ? ` Pozostało ${remaining} ze 150 pytań w tym miesiącu kalendarzowym.` : ''}</p>
    </section>
    <aside className="fp-chat-context"><span className="fp-eyebrow">Kontekst rozmowy</span><h3>{monthLabel(month)}</h3><p>Rozmowa dotyczy wybranego miesiąca. Po jego zmianie zaczynasz nową rozmowę.</p><dl><div><dt>Do wydania po rachunkach</dt><dd>{PLN(stats.available)}</dd></div><div><dt>Zapisane wydatki</dt><dd>{PLN(stats.expense)}</dd></div><div><dt>Nieopłacone rachunki</dt><dd>{PLN(stats.reserved)}</dd></div></dl><div className="fp-context-note"><CircleHelp size={18} /><p>{configured ? "Możesz włączyć AI poniżej. Za Twoją zgodą przekazujemy modelowi GPT podsumowanie kwot, kategorie, cele i rozmowę. Połączenie może obsługiwać OpenRouter. Bez listy transakcji." : "W demo dostępne są gotowe obliczenia budżetu. Swobodna rozmowa z GPT jest częścią aktywnego abonamentu Pro."}</p></div>{configured ? <label className="fp-check"><input type="checkbox" checked={useAI} disabled={busy} onChange={e => { setUseAI(e.target.checked); setMessages([]); }} />Włącz AI i przekaż podsumowanie do modelu GPT</label> : null}</aside>
  </div>;
}
