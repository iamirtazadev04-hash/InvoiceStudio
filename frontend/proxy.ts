import { NextResponse, type NextRequest } from "next/server";
import { fragmentLinkUrl } from "./lib/auth/link-token";

const SESSION_MARKER_COOKIE = "invoicestudio_session_marker";
const REFRESH_COOKIE_NAME =
  process.env.NEXT_PUBLIC_REFRESH_COOKIE_NAME ?? "invoice_studio_refresh";

const PUBLIC_ROUTES = new Set([
  "/",
  "/about",
  "/cookie-policy",
  "/forgot-password",
  "/login",
  "/privacy",
  "/privacy-policy",
  "/reset-password",
  "/signup",
  "/terms",
  "/templates",
  "/verify-email",
]);

const AUTH_ONLY_ROUTES = new Set(["/logout"]);

function isPublicRoute(pathname: string, search: string): boolean {
  if (pathname === "/create") {
    return !new URLSearchParams(search).has("id");
  }
  return PUBLIC_ROUTES.has(pathname) || pathname.startsWith("/public/") || pathname.startsWith("/templates/");
}

function isAuthOnlyRoute(pathname: string): boolean {
  return AUTH_ONLY_ROUTES.has(pathname);
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Emails sent before tokens moved to the "#" part still use "?token=".
  // Redirecting first means no page, script or Referer ever sees the token.
  const linkUrl = fragmentLinkUrl(request.nextUrl.href);
  if (linkUrl) {
    return new NextResponse(null, {
      status: 307,
      headers: { Location: linkUrl, "Cache-Control": "no-store", "Referrer-Policy": "strict-origin" },
    });
  }

  const sessionMarker = request.cookies.get(SESSION_MARKER_COOKIE)?.value;
  const refreshCookie = request.cookies.get(REFRESH_COOKIE_NAME)?.value;
  const isAuthenticated = Boolean(sessionMarker) || Boolean(refreshCookie);

  if (isAuthOnlyRoute(pathname) && isAuthenticated) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (!isPublicRoute(pathname, search) && !isAuthenticated) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|__/|_next/data|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff|woff2|ttf|otf|eot|css|js|map)$).*)",
  ],
};
