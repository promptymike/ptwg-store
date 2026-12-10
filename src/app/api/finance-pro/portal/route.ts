import { env } from "@/lib/env";
import { getStripeServerClient } from "@/lib/stripe";
import { accountFor,proUser,sameOrigin } from "@/lib/finance-pro/server";
export async function POST(request:Request){
  if(!sameOrigin(request))return Response.json({error:"Niedozwolone źródło."},{status:403});
  const user=await proUser();if(!user)return Response.json({error:"Zaloguj się."},{status:401});
  try{
    const account=await accountFor(user.id);const stripe=getStripeServerClient();
    if(!account || !stripe)throw new Error();
    const configurations=await stripe.billingPortal.configurations.list({active:true,limit:100});
    let configuration=configurations.data.find(c=>c.metadata?.kind==="finance_pro");
    if(!configuration) configuration=await stripe.billingPortal.configurations.create({
      business_profile:{headline:"Templify Finanse Pro",privacy_policy_url:`${env.siteUrl}/polityka-prywatnosci`,terms_of_service_url:`${env.siteUrl}/regulamin`},
      features:{subscription_cancel:{enabled:true,mode:"at_period_end",proration_behavior:"none"},payment_method_update:{enabled:true},invoice_history:{enabled:true}},
      metadata:{kind:"finance_pro"},default_return_url:`${env.siteUrl}/finanse-pro`
    },{idempotencyKey:"templify-finance-pro-portal-v1"});
    const portal=await stripe.billingPortal.sessions.create({configuration:configuration.id,customer:account.customer_id,return_url:`${env.siteUrl}/finanse-pro`});
    return Response.json({url:portal.url});
  }catch{return Response.json({error:"Nie udało się otworzyć ustawień abonamentu."},{status:503});}
}
