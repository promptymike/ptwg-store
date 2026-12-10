import "server-only";
import type Stripe from "stripe";
import { getStripeServerClient } from "@/lib/stripe";
import { refreshSubscription,syncSubscription } from "./server";
export async function handleProWebhook(event:Stripe.Event){
  const stripe=getStripeServerClient();if(!stripe)throw new Error("Stripe niedostępne.");
  if(event.type==="checkout.session.completed" || event.type==="checkout.session.async_payment_succeeded"){
    const session=event.data.object;
    if(session.metadata?.kind!=="finance_pro")return false;
    if(session.metadata.user_id)await refreshSubscription(session.metadata.user_id);
    return true;
  }
  if(event.type==="customer.subscription.created" || event.type==="customer.subscription.updated" || event.type==="customer.subscription.deleted"){
    if(event.data.object.metadata.kind!=="finance_pro")return false;
    // Fetch current state so delayed webhook delivery cannot restore stale access.
    await refreshSubscription(event.data.object.metadata.user_id);return true;
  }
  if(event.type==="invoice.paid" || event.type==="invoice.payment_failed"){
    const parent=event.data.object.parent?.subscription_details?.subscription;
    if(!parent)return false;
    const sub=await stripe.subscriptions.retrieve(typeof parent==="string"?parent:parent.id);
    if(sub.metadata.kind!=="finance_pro")return false;
    await syncSubscription(sub);return true;
  }
  return false;
}
