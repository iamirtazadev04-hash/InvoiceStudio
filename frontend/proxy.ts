import { NextResponse, type NextRequest } from "next/server";

const SESSION_MARKER_COOKIE = "invoicestudio_session_marker";
const REFRESH_COOKIE_NAME =
  process.env.NEXT_PUBLIC_REFRESH_COOKIE_NAME ?? "invoice_studio_refresh";

const PUBLIC_ROUTES = new Set([
  "/",
  "/about",
  "/cookie-policy",
  "/forgot-password",
  "/login",
  "/logout",
  "/privacy",
  "/privacy-policy",
  "/reset-password",
  "/signup",
  "/terms",
  "/templates",
  "/verify-email",
]);

function isPublicRoute(pathname: string, search: string): boolean {
  if (pathname === "/create") {
    return !new URLSearchParams(search).has("id");
  }
  return PUBLIC_ROUTES.has(pathname) || pathname.startsWith("/public/");
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isAuthenticated =
    Boolean(request.cookies.get(SESSION_MARKER_COOKIE)?.value) ||
    Boolean(request.cookies.get(REFRESH_COOKIE_NAME)?.value);

  if (pathname === "/signup" && isAuthenticated) {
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
    "/((?!api|_next/data|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff|woff2|ttf|otf|eot|css|js|map)$).*)",
  ],
};
