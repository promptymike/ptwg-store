import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const cookieName = "templify_checkout_registration";
const lifetime = 24 * 60 * 60;

export function newCheckoutRegistration() {
  const token = randomBytes(32).toString("hex");
  return {
    token,
    metadata: {
      checkout_token_hash: createHash("sha256").update(token).digest("hex"),
      checkout_expires_at: Date.now() + lifetime * 1000,
    },
  };
}

export async function rememberCheckoutRegistration(id: string, token: string) {
  (await cookies()).set(cookieName, id + "." + token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: lifetime,
  });
}

// A newly created account may pay before proving ownership of its email.
// Only checkout and its receipt use this capability. It is never an Auth session.
export async function getCheckoutBuyer() {
  const user = await getCurrentUser();
  if (user) return { id: user.id, email: user.email, awaitingActivation: false };
  const value = (await cookies()).get(cookieName)?.value;
  const match = value?.match(/^([a-f0-9-]{36})\.([a-f0-9]{64})$/);
  const admin = match && createSupabaseAdminClient();
  if (!match || !admin) return null;
  const { data } = await admin.auth.admin.getUserById(match[1]);
  const account = data.user;
  if (!account?.email || account.email_confirmed_at) return null;
  const { checkout_token_hash: hash, checkout_expires_at: expiry } = account.app_metadata;
  if (typeof hash !== "string" || !/^[a-f0-9]{64}$/.test(hash) || typeof expiry !== "number" || Date.now() >= expiry) return null;
  if (!timingSafeEqual(Buffer.from(hash, "hex"), createHash("sha256").update(match[2]).digest())) return null;
  return { id: account.id, email: account.email, awaitingActivation: true };
}
