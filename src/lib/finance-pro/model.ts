import { z } from "zod";

export const STORAGE_KEY = "templify-finance-pro-v1";
export const CATEGORIES = ["Dom", "Jedzenie", "Transport", "Zdrowie", "Przyjemności", "Inne"] as const;
export type Category = (typeof CATEGORIES)[number];
const money = z.number().int().min(0).max(100_000_000_00);
const name = z.string().trim().min(1).max(100);
export function todayISO(date = new Date()) {
  return new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Warsaw",year:"numeric",month:"2-digit",day:"2-digit"}).format(date);
}
export function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00`);
  return !Number.isNaN(date.getTime()) && todayISO(date) === value;
}
const date = z.string().refine(value => validDate(value) && value >= "1900-01-01" && value <= "2199-12-31", "Podaj poprawną datę z lat 1900–2199.");
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
export const transactionSchema = z.object({
  id: z.string().min(1).max(100), name, amount: money.positive(), date,
  type: z.enum(["expense", "income", "saving", "withdrawal"]), category: z.enum(CATEGORIES),
  goalId: z.string().optional(), billId: z.string().optional(), billMonth: month.optional(),
});
export const billSchema = z.object({ id: z.string(), name, amount: money.positive(), day: z.number().int().min(1).max(31), category: z.enum(CATEGORIES), startMonth: month, endMonth: month.optional() });
export const goalSchema = z.object({ id: z.string(), name, target: money.positive(), initialSaved: money, deadline: date });
export const financeSchema = z.object({
  version: z.literal(1), revision: z.number().int().nonnegative(), example: z.boolean(),
  startDate: date, openingBalance: money, transactions: z.array(transactionSchema).max(10000),
  bills: z.array(billSchema).max(200), goals: z.array(goalSchema).max(100),
  budgets: z.record(month, z.partialRecord(z.enum(CATEGORIES), money)),
}).superRefine((data, ctx) => {
  const fail = (message: string) => ctx.addIssue({ code: "custom", message });
  for (const list of [data.transactions, data.bills, data.goals]) {
    if (new Set(list.map(item => item.id)).size !== list.length) fail("Powtarzające się identyfikatory.");
  }
  const bills = new Set(data.bills.map(b => b.id));
  const goals = new Set(data.goals.map(g => g.id));
  for(const goal of data.goals){
    let balance=goal.initialSaved;
    const operations=data.transactions.filter(t=>t.goalId===goal.id).sort((a,b)=>a.date.localeCompare(b.date)||(a.type==="saving"?-1:1));
    for(const operation of operations){balance+=operation.type==="withdrawal"?-operation.amount:operation.amount;if(balance<0){fail("Wypłata nie może przekraczać oszczędności dostępnych na celu w tym dniu.");break;}}
  }
  const occurrences = new Set<string>();
  for (const t of data.transactions) {
    if (t.date < data.startDate) fail("Wpis nie może być wcześniejszy niż początek planera.");
    if ((t.type === "saving" || t.type === "withdrawal") && (!t.goalId || !goals.has(t.goalId))) fail("Wpłata wymaga istniejącego celu.");
    if (t.type !== "saving" && t.type !== "withdrawal" && t.goalId) fail("Tylko oszczędność może wskazywać cel.");
    if (t.billId) {
      const key = `${t.billId}:${t.billMonth}`;
      if (!bills.has(t.billId) || !t.billMonth || t.type !== "expense" || occurrences.has(key)) fail("Nieprawidłowa lub powtórzona płatność rachunku.");
      occurrences.add(key);
    } else if (t.billMonth) fail("Brak rachunku dla płatności.");
  }
});
export type FinanceData = z.infer<typeof financeSchema>;
export type Transaction = z.infer<typeof transactionSchema>;
export type Bill = z.infer<typeof billSchema>;
export type Goal = z.infer<typeof goalSchema>;
export function uid() { return crypto.randomUUID(); }
export const PLN = (cents: number) => new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" }).format(cents / 100);
export function parseMoney(value: string) {
  const cleaned = value.trim().replace(/[\s\u00a0]/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) throw new Error("Podaj kwotę, np. 49,90 (maksymalnie dwa miejsca po przecinku).");
  const cents = Math.round(Number(cleaned) * 100);
  if (!Number.isSafeInteger(cents) || cents > 100_000_000_00) throw new Error("Kwota jest zbyt duża.");
  return cents;
}
export function shiftMonth(value: string, delta: number) {
  const [year, m] = value.split("-").map(Number);
  return todayISO(new Date(year, m - 1 + delta, 1)).slice(0, 7);
}
export function monthEnd(value: string) {
  const [year, m] = value.split("-").map(Number);
  return todayISO(new Date(year, m, 0));
}
export function monthLabel(value: string) { return new Date(`${value}-01T12:00:00`).toLocaleDateString("pl-PL", { month: "long", year: "numeric" }); }
export function billDate(bill: Bill, value: string) { return `${value}-${String(Math.min(bill.day, Number(monthEnd(value).slice(-2)))).padStart(2, "0")}`; }
export function activeBills(data: FinanceData, value: string, cutoff = todayISO()) {
  return data.bills.filter(b => b.startMonth <= value && (!b.endMonth || b.endMonth >= value)).map(b => {
    const payment = data.transactions.find(t => t.billId === b.id && t.billMonth === value);
    return { ...b, occurrenceMonth: value, date: billDate(b, value), paid: Boolean(payment && payment.date <= cutoff), paidLater: Boolean(payment && payment.date > cutoff) };
  }).sort((a, b) => a.date.localeCompare(b.date));
}
export function goalSaved(data: FinanceData, goal: Goal, cutoff = "9999-12-31") { return goal.initialSaved + data.transactions.filter(t => t.goalId === goal.id && (t.type === "saving" || t.type === "withdrawal") && t.date <= cutoff).reduce((sum, t) => sum + (t.type === "withdrawal" ? -t.amount : t.amount), 0); }
export function goalPlan(data: FinanceData, goal: Goal, today = todayISO()) {
  const remaining = Math.max(0, goal.target - goalSaved(data, goal, today));
  const [year, month] = today.split("-").map(Number);
  const [endYear, endMonth] = goal.deadline.split("-").map(Number);
  const months = Math.max(1, (endYear - year) * 12 + endMonth - month + 1);
  return { remaining, months, monthly: Math.ceil(remaining / months), overdue: remaining > 0 && goal.deadline < today };
}
export function summarize(data: FinanceData, value: string, today = todayISO()) {
  const start = `${value}-01`;
  const end = monthEnd(value);
  const cutoff = end < today ? end : today;
  const signed = (t: Transaction) => (t.type === "income" || t.type === "withdrawal") ? t.amount : -t.amount;
  const transactions = data.transactions.filter(t => t.date >= start && t.date <= end && t.date <= today);
  const opening = data.openingBalance + data.transactions.filter(t => t.date < start && t.date <= today).reduce((s, t) => s + signed(t), 0);
  const income = transactions.filter(t => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const expense = transactions.filter(t => t.type === "expense").reduce((s, t) => s + t.amount, 0);
  const saved = transactions.filter(t => t.type === "saving" || t.type === "withdrawal").reduce((s, t) => s + (t.type === "withdrawal" ? -t.amount : t.amount), 0);
  const balance = opening + income - expense - saved;
  // Unpaid older occurrences remain reserved until explicitly paid or ended.
  const pending: ReturnType<typeof activeBills> = [];
  const payments = new Map(data.transactions.filter(t=>t.billId).map(t=>[`${t.billId}:${t.billMonth}`,t]));
  for (const bill of data.bills) {
    const first = bill.startMonth > data.startDate.slice(0,7) ? bill.startMonth : data.startDate.slice(0,7);
    const last = bill.endMonth && bill.endMonth < value ? bill.endMonth : value;
    for(let cursor=first;cursor<=last;cursor=shiftMonth(cursor,1)) {
      const payment=payments.get(`${bill.id}:${cursor}`);
      if(!payment || payment.date>cutoff) pending.push({...bill,occurrenceMonth:cursor,date:billDate(bill,cursor),paid:false,paidLater:Boolean(payment && payment.date>cutoff)});
    }
  }
  pending.sort((a,b)=>a.date.localeCompare(b.date));
  const reserved = pending.reduce((s, b) => s + b.amount, 0);
  const available = balance - reserved;
  const isCurrent = value === today.slice(0, 7);
  const daysLeft = isCurrent ? Number(end.slice(-2)) - Number(today.slice(-2)) + 1 : value > today.slice(0, 7) ? Number(end.slice(-2)) : 0;
  const categories = CATEGORIES.map(category => ({ category, spent: transactions.filter(t => t.type === "expense" && t.category === category).reduce((s, t) => s + t.amount, 0), limit: data.budgets[value]?.[category] ?? 0 }));
  return { opening, income, expense, saved, balance, reserved, available, daysLeft, daily: daysLeft ? Math.floor(Math.max(0, available) / daysLeft) : 0, transactions, pending, categories, cutoff };
}
export function emptyData(startDate = todayISO(), openingBalance = 0): FinanceData {
  return { version: 1, revision: 0, example: false, startDate, openingBalance, transactions: [], bills: [], goals: [], budgets: {} };
}
export function exampleData(today = todayISO()): FinanceData {
  const value = today.slice(0, 7);
  const day = Number(today.slice(-2));
  const d = (n: number) => `${value}-${String(Math.min(n, day)).padStart(2, "0")}`;
  return {
    ...emptyData(`${value}-01`, 120000), example: true,
    transactions: [
      { id: "ex-income", name: "Wynagrodzenie", amount: 760000, date: d(1), type: "income", category: "Inne" },
      { id: "ex-rent", name: "Mieszkanie", amount: 240000, date: d(2), type: "expense", category: "Dom", billId: "rent", billMonth: value },
      { id: "ex-grocery", name: "Zakupy spożywcze", amount: 28640, date: d(3), type: "expense", category: "Jedzenie" },
      { id: "ex-fuel", name: "Paliwo", amount: 22000, date: d(4), type: "expense", category: "Transport" },
      { id: "ex-grocery2", name: "Warzywniak", amount: 6840, date: d(5), type: "expense", category: "Jedzenie" },
      { id: "ex-lunch", name: "Obiad na mieście", amount: 8900, date: d(6), type: "expense", category: "Przyjemności" },
      { id: "ex-savings", name: "Na spokojną głowę", amount: 50000, date: d(6), type: "saving", category: "Inne", goalId: "buffer" },
      { id: "ex-pharmacy", name: "Apteka", amount: 4790, date: d(7), type: "expense", category: "Zdrowie" },
      { id: "ex-store", name: "Zakupy na tydzień", amount: 15780, date: d(8), type: "expense", category: "Jedzenie" },
    ],
    bills: [
      { id: "rent", name: "Mieszkanie", amount: 240000, day: 2, category: "Dom", startMonth: value },
      { id: "power", name: "Prąd", amount: 18500, day: 15, category: "Dom", startMonth: value },
      { id: "internet", name: "Internet i telefon", amount: 8900, day: 18, category: "Dom", startMonth: value },
      { id: "insurance", name: "Ubezpieczenie", amount: 14500, day: 24, category: "Inne", startMonth: value },
    ],
    goals: [
      { id: "buffer", name: "Spokojna głowa", target: 1500000, initialSaved: 450000, deadline: `${Number(value.slice(0, 4)) + 1}-06-30` },
      { id: "holiday", name: "Wakacje nad morzem", target: 600000, initialSaved: 180000, deadline: `${Number(value.slice(0, 4)) + 1}-07-01` },
    ],
    budgets: { [value]: { Dom: 290000, Jedzenie: 140000, Transport: 60000, Zdrowie: 20000, Przyjemności: 40000, Inne: 30000 } },
  };
}

// A documented exchange format, not a claim to understand every bank statement.
export function exportCSV(transactions: Transaction[]) {
  const cell = (value: string) => `"${(/^[=+\-@\t\r]/.test(value) ? "'" : "") + value.replaceAll('"', '""')}"`;
  return "\uFEFFdata;typ;opis;kategoria;kwota\r\n" + transactions.filter(t => t.type === "expense" || t.type === "income").map(t => [t.date, t.type === "income" ? "przychód" : "wydatek", t.name, t.category, (t.amount / 100).toFixed(2).replace(".", ",")].map(cell).join(";")).join("\r\n");
}
export function parseCSV(text: string): Transaction[] {
  if (text.length > 1_000_000) throw new Error("Plik CSV jest za duży (limit 1 MB).");
  const rows: string[][] = []; let row: string[] = []; let cell = ""; let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') { if (quoted && text[i + 1] === '"') { cell += '"'; i++; } else quoted = !quoted; }
    else if (char === ";" && !quoted) { row.push(cell); cell = ""; }
    else if ((char === "\n" || char === "\r") && !quoted) { if (char === "\r" && text[i + 1] === "\n") i++; row.push(cell); if (row.some(Boolean)) rows.push(row); row = []; cell = ""; }
    else cell += char;
  }
  if (quoted) throw new Error("Niezamknięty cudzysłów w CSV.");
  row.push(cell); if (row.some(Boolean)) rows.push(row);
  if (rows.shift()?.map(s => s.replace(/^\uFEFF/, "").trim()).join(";") !== "data;typ;opis;kategoria;kwota") throw new Error("Nagłówek powinien brzmieć: data;typ;opis;kategoria;kwota.");
  if (!rows.length || rows.length > 2000) throw new Error("CSV powinien zawierać od 1 do 2000 wpisów.");
  return rows.map((r, i) => {
    try {
      if (r.length !== 5 || !["wydatek", "przychód"].includes(r[1])) throw new Error();
      return transactionSchema.parse({ id: uid(), date: r[0], type: r[1] === "przychód" ? "income" : "expense", name: r[2], category: r[3], amount: parseMoney(r[4]) });
    } catch { throw new Error(`Sprawdź wiersz ${i + 2}: datę RRRR-MM-DD, typ, opis, kategorię i kwotę.`); }
  });
}
export function importTransactions(data: FinanceData, incoming: Transaction[], today = todayISO()) {
  const key = (t: Transaction) => JSON.stringify([t.date, t.type, t.name, t.category, t.amount]);
  const existing = new Map<string, number>();
  data.transactions.forEach(t => existing.set(key(t), (existing.get(key(t)) ?? 0) + 1));
  let skipped = 0;
  const additions = incoming.filter(t => {
    if (t.date < data.startDate || t.date > today) throw new Error("Daty w CSV muszą mieścić się między początkiem planera a dzisiaj.");
    const k = key(t); const count = existing.get(k) ?? 0;
    if (count > 0) { existing.set(k, count - 1); skipped++; return false; }
    return true;
  });
  return { data: financeSchema.parse({ ...data, transactions: [...data.transactions, ...additions] }), added: additions.length, skipped };
}
