export function formatWorkspaceDisplay(
  workspaceName?: string | null,
  userName?: string | null,
): {
  name: string;
  initials: string;
} {
  const cleanUser = userName?.trim();
  const rawName = cleanUser || workspaceName || "";

  // Strip "'s Workspace" or " Workspace" if present
  let name = rawName
    .replace(/'s Workspace$/i, "")
    .replace(/ Workspace$/i, "")
    .trim();

  if (!name) {
    name = "Workspace";
  }

  const parts = name.split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? (parts[0][0] + parts[1][0]).toUpperCase()
      : (name.slice(0, 2) || "W").toUpperCase();

  return { name, initials };
}

export function formatOwnerName(name?: string | null): string {
  if (!name) return "—";
  const trimmed = name.trim();
  // If name fits comfortably (up to 18 chars), show full name. If too long, show first name.
  if (trimmed.length > 18 && trimmed.includes(" ")) {
    return trimmed.split(/\s+/)[0];
  }
  return trimmed;
}
