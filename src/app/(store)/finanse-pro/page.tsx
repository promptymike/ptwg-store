import { redirect } from "next/navigation";
import { accountFor, activeAccount, proUser } from "@/lib/finance-pro/server";
import { ProPurchase } from "@/components/finance-pro/pro-purchase";

export default async function PreviousSubscription() {
  const user = await proUser();
  const account = user && await accountFor(user.id);
  if (!account) redirect("/planery/planer-finansow");
  return <ProPurchase loggedIn active={activeAccount(account)} hasAccount enabled={false} />;
}
