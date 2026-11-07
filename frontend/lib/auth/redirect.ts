const blockedAuthPaths = ["/login", "/signup", "/auth/callback", "/verify-email", "/reset-password"];

export function safeInternalPath(
  value: string | null,
  origin: string,
  allowVerificationResult = false,
) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return null;
  }

  try {
    const target = new URL(value, origin);
    const isVerificationResult = target.pathname === "/verify-email" && target.searchParams.get("verified") === "1";
    if (
      target.origin !== origin ||
      blockedAuthPaths.some((path) =>
        (target.pathname === path || target.pathname.startsWith(`${path}/`)) &&
        !(allowVerificationResult && path === "/verify-email" && isVerificationResult),
      )
    ) {
      return null;
    }

    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return null;
  }
}

export function getSafeNextPath() {
  const requestedPath = new URL(window.location.href).searchParams.get("next");
  return safeInternalPath(requestedPath, window.location.origin) ?? "/dashboard";
}
