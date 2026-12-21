import { useEffect, useState } from "react";
import { getCachedAuthUser } from "../auth/auth-api";

// Every page mounts its own sidebar and topbar, with empty names until the
// profile loads. Showing the last known value stops them flickering.
// The remembered value is only applied after mount so the first client
// render matches the server-rendered HTML (hydration-safe).
const remembered = new Map<string, string>();

export function useRemembered(key: string, value: string): string {
  const [state, setState] = useState(value);

  useEffect(() => {
    const user = getCachedAuthUser();
    if (!user) return;
    const id = `${user.id}:${key}`;
    if (value) remembered.set(id, value);
    setState(value || remembered.get(id) || "");
  }, [key, value]);

  return state;
}
