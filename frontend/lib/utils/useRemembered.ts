import { getCachedAuthUser } from "../auth/auth-api";

// Every page mounts its own sidebar and topbar, with empty names until the
// profile loads. Showing the last known value stops them flickering.
const remembered = new Map<string, string>();

export function useRemembered(key: string, value: string): string {
  const user = getCachedAuthUser();
  if (!user) return value;
  const id = `${user.id}:${key}`;
  if (value) remembered.set(id, value);
  return value || remembered.get(id) || "";
}
