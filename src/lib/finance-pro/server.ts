import "server-only";
import { createClient } from "@supabase/supabase-js";
import type Stripe from "stripe";
import { env } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getStripeServerClient } from "@/lib/stripe";
import { emptyData, financeSchema, type FinanceData } from "./model";
import type { Json } from "@/types/database.types";

export const PRO_PRICE = 2999;
export const PRO_LOOKUP = "templify_finance_pro_monthly_pln_v1";
type Account = { user_id: string; customer_id: string; subscription_id: string | null; status: string; period_end: string | null; cancel_at_period_end: boolean; synced_at: string };
type Table<R> = { Row: R; Insert: Partial<R>; Update: Partial<R>; Relationships: [] };
type ProDatabase = { public: { Tables: {
  finance_pro_accounts: Table<Account>;
  finance_pro_documents: Table<{user_id:string; revision:number; data:Json; updated_at:string}>;
  finance_pro_history: Table<{user_id:string; revision:number; data:Json; created_at:string}>;
  finance_pro_ai_usage: Table<{user_id:string; month:string; used:number; minute:string; minute_used:number}>;
}; Views: Record<string, never>; Functions: {
  finance_pro_save: {Args:{p_user:string;p_revision:number;p_data:Json};Returns:number};
  finance_pro_use_ai: {Args:{p_user:string};Returns:number};
}; Enums: Record<string, never>; CompositeTypes: Record<string,never> } };
export function proDB() {
  if (!env.supabaseUrl || !env.supabaseSecretKey) throw new Error("Brak konfiguracji zapisu Pro.");
  return createClient<ProDatabase>(env.supabaseUrl,env.supabaseSecretKey,{auth:{persistSession:false,autoRefreshToken:false}});
}
export async function proUser() { return (await (await createSupabaseServerClient())?.auth.getUser())?.data.user ?? null; }
export const proAIConfigured = () => Boolean(process.env.OPENAI_API_KEY || process.env.OPENROUTER_API_KEY);
export const proSalesEnabled = () => process.env.FINANCE_PRO_SALES_ENABLED === "true" && proAIConfigured();
export function activeAccount(a: Account | null) { return Boolean(a && a.status === "active" && a.period_end && Date.parse(a.period_end)>Date.now()); }
export async function accountFor(userId: string) {
  const {data,error} = await proDB().from("finance_pro_accounts").select("*").eq("user_id",userId).maybeSingle();
  if(error) throw new Error("Nie można odczytać abonamentu.");
  return data;
}
export async function documentFor(userId:string):Promise<FinanceData> {
  const {data,error} = await proDB().from("finance_pro_documents").select("data").eq("user_id",userId).maybeSingle();
  if(error) throw new Error("Nie można odczytać budżetu.");
  return data ? financeSchema.parse(data.data) : emptyData();
}
export function sameOrigin(request:Request) { return request.headers.get("origin")===new URL(request.url).origin; }
export async function syncSubscription(subscription:Stripe.Subscription) {
  if(subscription.metadata.kind!=="finance_pro") return;
  const customerId=typeof subscription.customer==="string"?subscription.customer:subscription.customer.id;
  const {data:account,error}=await proDB().from("finance_pro_accounts").select("*").eq("customer_id",customerId).maybeSingle();
  if(error || !account || account.user_id!==subscription.metadata.user_id) throw new Error("Nie znaleziono konta abonamentu.");
  const item=subscription.items.data.find(i=>i.price.lookup_key===PRO_LOOKUP);
  if(!item) throw new Error("Nieprawidłowy produkt abonamentu.");
  const {error:writeError}=await proDB().from("finance_pro_accounts").update({subscription_id:subscription.id,status:subscription.status,period_end:new Date(item.current_period_end*1000).toISOString(),cancel_at_period_end:subscription.cancel_at_period_end,synced_at:new Date().toISOString()}).eq("user_id",account.user_id);
  if(writeError) throw new Error("Nie udało się zapisać statusu abonamentu.");
}
export async function refreshSubscription(userId:string) {
  const account=await accountFor(userId); const stripe=getStripeServerClient();
  if(!account || !stripe) return account;
  const subscriptions=await stripe.subscriptions.list({customer:account.customer_id,status:"all",limit:100});
  const own=subscriptions.data.filter(s=>s.metadata.kind==="finance_pro" && s.metadata.user_id===userId).sort((a,b)=>b.created-a.created);
  const selected=own.find(s=>s.status==="active") ?? own[0];
  if(selected) await syncSubscription(selected);
  return accountFor(userId);
}
