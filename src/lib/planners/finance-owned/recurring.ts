import type { PlannerData } from "../save-controller";

type Rule = {
  id: number;
  day: number;
  freq: string;
  type: "expense" | "income";
  amount: number;
  category: string;
  name: string;
  active: boolean;
  lastApplied: string | null;
};

const pad = (n: number) => String(n).padStart(2, "0");

function dueDays(rule: Rule, today: Date) {
  const year = today.getFullYear(), month = today.getMonth();
  const day = rule.day;
  if (!Number.isInteger(day) || day < 1 || day > 31) return [];
  // Legacy IDs are Date.now(). Keep the original weekday and January annual convention.
  const created = new Date(rule.id);
  if (rule.freq === "weekly" || rule.freq === "biweekly") {
    const days: number[] = [];
    const anchor = Date.UTC(created.getFullYear(), created.getMonth(), created.getDate());
    const first = anchor + ((day - created.getDay() + 35) % 7) * 86400000;
    const period = rule.freq === "weekly" ? 7 : 14;
    for (let d = 1; d <= today.getDate(); d++) {
      const elapsed = (Date.UTC(year, month, d) - first) / 86400000;
      if (elapsed >= 0 && elapsed % period === 0) days.push(d);
    }
    return days;
  }
  if (rule.freq === "yearly" && month !== 0) return [];
  if (rule.freq === "quarterly" && (month - created.getMonth()) % 3 !== 0) return [];
  if (!["monthly", "quarterly", "yearly"].includes(rule.freq)) return [];
  const due = Math.min(day, new Date(year, month + 1, 0).getDate());
  return due <= today.getDate() ? [due] : [];
}

// A numeric transaction ID keeps the original inline deleteTransaction(id) working.
// Negative IDs are reserved for these occurrences. lastApplied also survives deletion.
function occurrenceId(rule: Rule, key: string) {
  let hash = 0;
  for (const char of rule.id + ":" + key) {
    hash = (hash * 31 + char.charCodeAt(0)) % 281474976710597;
  }
  return -1 - hash;
}

export function catchUp(data: PlannerData, today: Date) {
  if (!data.pw_recurring) return null;
  const rules: Rule[] = JSON.parse(data.pw_recurring);
  const transactions = JSON.parse(data.pw_transactions ?? "[]");
  if (!Array.isArray(rules) || !Array.isArray(transactions)) throw new Error("Invalid planner lists");
  const month = `${today.getFullYear()}-${pad(today.getMonth() + 1)}`;
  const used = new Set<number>();
  const ids = new Set(transactions.map(t => t.id));
  let changed = false;

  for (const rule of rules) {
    if (!rule.active || !Number.isSafeInteger(rule.id) || !Number.isFinite(rule.amount) || rule.amount <= 0) continue;
    const repeat = rule.freq === "weekly" || rule.freq === "biweekly";
    for (const day of dueDays(rule, today)) {
      const date = `${month}-${pad(day)}`;
      const key = repeat ? date : month;
      const id = occurrenceId(rule, key);
      // Old manual/automatic rows have no rule ID. Consume each matching row only once.
      const legacy = transactions.find(t => t.fromRecurring && t.id > 0 && !used.has(t.id)
        && t.date?.startsWith(key) && t.type === rule.type && t.amount === rule.amount
        && t.category === rule.category && (t.description === rule.name || t.description === rule.name + " (auto)"));
      if (legacy) used.add(legacy.id);
      if (rule.lastApplied && rule.lastApplied.slice(0, key.length) >= key) continue;
      if (!ids.has(id) && !legacy) {
        transactions.push({
          id, type: rule.type, category: rule.category, amount: rule.amount,
          date, description: rule.name + " (auto)", fromRecurring: true,
        });
        ids.add(id);
      }
      rule.lastApplied = date;
      changed = true;
    }
  }
  return changed ? {
    pw_transactions: JSON.stringify(transactions),
    pw_recurring: JSON.stringify(rules),
  } : null;
}
