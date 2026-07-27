import "server-only";

import type { User } from "@supabase/supabase-js";
import { cookies } from "next/headers";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database.types";
import type { UserRole } from "@/types/store";

export type ProfileRecord = Tables<"profiles">;

export async function getCurrentUser(): Promise<User | null> {
  // `auth.getUser()` performs a verified Auth request. Anonymous storefront
  // traffic has no Supabase session cookie, so short-circuit it locally
  // instead of sending one unnecessary request to Auth on every page view.
  const cookieStore = await cookies();
  const hasAuthCookie = cookieStore.getAll().some(({ name }) => {
    return (
      name.startsWith("sb-") &&
      name.includes("-auth-token") &&
      !name.includes("code-verifier")
    );
  });

  if (!hasAuthCookie) {
    return null;
  }

  const supabase = await createSupabaseServerClient();

  if (!supabase) {
    return null;
  }

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    return user;
  } catch {
    return null;
  }
}

export async function getCurrentProfile(): Promise<ProfileRecord | null> {
  const user = await getCurrentUser();

  if (!user) {
    return null;
  }

  const supabase = await createSupabaseServerClient();

  if (!supabase) {
    return null;
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    return null;
  }

  return data;
}

export async function getCurrentRole(): Promise<UserRole | null> {
  const profile = await getCurrentProfile();
  return (profile?.role as UserRole | undefined) ?? null;
}

export async function isCurrentUserAdmin() {
  const role = await getCurrentRole();
  return role === "admin";
}
