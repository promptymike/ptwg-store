import type { AuthChangeEvent } from "@supabase/supabase-js";

/** SIGNED_IN also fires when an existing session is re-confirmed. Track only
 * a transition to a different signed-in user; restored/refreshed sessions seed
 * the current identity without creating another login conversion. */
export function createLoginTransitionTracker() {
  let currentUserId: string | null = null;

  return (event: AuthChangeEvent, userId: string | null): boolean => {
    if (event === "SIGNED_OUT") {
      currentUserId = null;
      return false;
    }
    if (event === "INITIAL_SESSION") {
      currentUserId = userId;
      return false;
    }
    if (!userId) return false;

    const isNewLogin = event === "SIGNED_IN" && userId !== currentUserId;
    currentUserId = userId;
    return isNewLogin;
  };
}
