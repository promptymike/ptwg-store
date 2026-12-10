import { redirect } from "next/navigation";
import { FinanceWorkspace } from "@/components/finance-pro/finance-workspace";
import { accountFor,activeAccount,documentFor,proUser } from "@/lib/finance-pro/server";
export const metadata={title:"Mój budżet Pro | Templify",robots:{index:false,follow:false}};
export const dynamic="force-dynamic";
export default async function FinanceProPage(){
  const user=await proUser();
  if(!user){if(process.env.NODE_ENV==="development"&&!process.env.VERCEL)return <FinanceWorkspace/>;redirect('/finanse-pro');}
  const account=await accountFor(user.id);
  if(!account)redirect('/finanse-pro');
  return <FinanceWorkspace initialData={await documentFor(user.id)} cloud readOnly={!activeAccount(account)}/>;
}
