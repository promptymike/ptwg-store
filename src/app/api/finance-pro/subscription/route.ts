import { activeAccount,proUser,refreshSubscription,sameOrigin } from "@/lib/finance-pro/server";
export async function POST(request:Request){
  if(!sameOrigin(request))return Response.json({error:"Niedozwolone źródło."},{status:403});
  const user=await proUser();if(!user)return Response.json({error:"Zaloguj się."},{status:401});
  try {const account=await refreshSubscription(user.id);return Response.json({active:activeAccount(account)},{headers:{"Cache-Control":"no-store"}});}catch{return Response.json({error:"Nie udało się potwierdzić płatności. Spróbuj ponownie."},{status:503});}
}
