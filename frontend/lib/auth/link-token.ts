/** Pages opened from an email link that carries a single-use token. */
export const LINK_TOKEN_PAGES = ["/reset-password", "/verify-email"] as const;

export function isLinkTokenPage(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "");
  return (LINK_TOKEN_PAGES as readonly string[]).includes(path);
}

/** Matches a token on its own or nested in an encoded value such as ?next=. */
const TOKEN_PARAM = /token(=|%(25)*3D)/i;

/**
 * Whether tag managers and analytics may run for this address. They report the
 * full page address, so they must never start while it can hold a link token.
 */
export function allowsAnalytics(location: { pathname: string; search: string; hash: string }): boolean {
  return !isLinkTokenPage(location.pathname) && !TOKEN_PARAM.test(location.search + location.hash);
}

/**
 * Email links carry the token after "#", which browsers never send to a server.
 * Links sent before that change use "?token=".
 */
export function readLinkParams(location: { search: string; hash: string }): URLSearchParams {
  const params = new URLSearchParams(location.search);
  new URLSearchParams(location.hash.replace(/^#/, "")).forEach((value, key) => params.set(key, value));
  return params;
}

/** Address that moves an older "?token=" link to the "#" form, or null when nothing needs to move. */
export function fragmentLinkUrl(href: string): string | null {
  const url = new URL(href);
  if (!isLinkTokenPage(url.pathname) || !url.searchParams.has("token")) return null;
  url.hash = url.searchParams.toString();
  url.search = "";
  return url.toString();
}
