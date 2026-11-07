import { createSupabaseBrowserClient } from "../supabase/client";
import { getSafeNextPath } from "./redirect";

export { getSafeNextPath } from "./redirect";

export async function signInWithOAuth(provider: "google" | "github") {
  const callback = new URL("/auth/callback", window.location.origin);
  callback.searchParams.set("next", getSafeNextPath());
  const { error } = await createSupabaseBrowserClient().auth.signInWithOAuth({
    provider,
    options: { redirectTo: callback.toString() },
  });

  if (error) {
    throw new Error("Could not start social sign-in. Check your connection and try again.");
  }
}
