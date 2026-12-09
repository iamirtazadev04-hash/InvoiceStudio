import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

export function GET(request: NextRequest) {
  const csrfToken = randomBytes(32).toString("hex");
  const response = NextResponse.json({ csrfToken });

  response.cookies.set("invoice_studio_csrf", csrfToken, {
    httpOnly: false,
    secure: request.nextUrl.protocol === "https:",
    sameSite: "lax",
    path: "/api/v1/auth",
    maxAge: 15 * 60,
  });

  return response;
}
