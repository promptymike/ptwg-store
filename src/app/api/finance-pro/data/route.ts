import { z } from "zod";
import { financeSchema,todayISO } from "@/lib/finance-pro/model";
import { activeAccount,accountFor,documentFor,proDB,proUser,sameOrigin } from "@/lib/finance-pro/server";
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
export async function GET(){
  const user=await proUser(); if(!user)return json({error:"Zaloguj się."},401);
  try{return json({data:await documentFor(user.id),editable:activeAccount(await accountFor(user.id))});}catch{return json({error:"Nie udało się wczytać budżetu."},503);}
}
export async function PUT(request:Request){
  if(!sameOrigin(request))return json({error:"Niedozwolone źródło."},403);
  const user=await proUser(); if(!user)return json({error:"Zaloguj się."},401);
  try{
    if(!activeAccount(await accountFor(user.id)))return json({error:"Abonament jest nieaktywny. Możesz pobrać swoje dane."},403);
    const raw=await request.text(); if(raw.length>2000000)return json({error:"Budżet jest za duży."},413);
    const parsed=z.object({revision:z.number().int().nonnegative(),data:financeSchema}).safeParse(JSON.parse(raw));
    if(!parsed.success)return json({error:"Sprawdź dane budżetu."},400);
    if(parsed.data.data.startDate>todayISO() || parsed.data.data.transactions.some(t=>t.date>todayISO()))return json({error:"Wpisy nie mogą być z przyszłości."},400);
    const {data:revision,error}=await proDB().rpc("finance_pro_save",{p_user:user.id,p_revision:parsed.data.revision,p_data:parsed.data.data});
    if(error)throw error;
    if(revision===-1)return json({error:"Budżet zmienił się w innej karcie lub na innym urządzeniu. Pobierz kopię i odśwież."},409);
    return json({revision});
  }catch{return json({error:"Nie udało się zapisać budżetu. Zachowaj kopię i ponów zapis."},503);}
}
