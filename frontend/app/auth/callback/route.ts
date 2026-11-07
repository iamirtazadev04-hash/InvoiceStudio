import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../lib/supabase/server";
import { safeInternalPath } from "../../../lib/auth/redirect";
import {
  createRecoveryProof,
  RECOVERY_COOKIE_MAX_AGE,
  RECOVERY_COOKIE_NAME,
} from "../../../lib/auth/recovery";

function callbackErrorUrl(request: NextRequest, destination: string) {
  const isVerification = new URL(destination, request.url).pathname === "/verify-email";
  const target = new URL(
    isVerification ? "/verify-email" : "/login",
    request.url,
  );
  target.searchParams.set(
    "authError",
    isVerification ? "verification_failed" : "callback_failed",
  );
  if (target.pathname === "/login") {
    target.searchParams.set("next", destination);
  }
  return target;
}

function clearRecoveryCookie(response: NextResponse) {
  response.cookies.set(RECOVERY_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/reset-password",
    maxAge: 0,
  });
  return response;
}

function recoveryErrorResponse(request: NextRequest) {
  const target = new URL("/forgot-password?authError=recovery_failed", request.url);
  return clearRecoveryCookie(NextResponse.redirect(target));
}

export async function GET(request: NextRequest) {
  const recoveryFlow = request.nextUrl.searchParams.get("flow") === "recovery";
  const requestedNext = request.nextUrl.searchParams.get("next");
  const destination = safeInternalPath(requestedNext, request.nextUrl.origin, true) ?? "/dashboard";
  const code = request.nextUrl.searchParams.get("code");
  const providerError = request.nextUrl.searchParams.has("error") ||
    request.nextUrl.searchParams.has("error_code");

  if (recoveryFlow) {
    if (!code || providerError) return recoveryErrorResponse(request);

    try {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) return recoveryErrorResponse(request);

      const { data, error: userError } = await supabase.auth.getUser();
      if (userError || !data.user) return recoveryErrorResponse(request);

      const response = NextResponse.redirect(new URL("/reset-password", request.url));
      response.cookies.set(RECOVERY_COOKIE_NAME, createRecoveryProof(data.user.id), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/reset-password",
        maxAge: RECOVERY_COOKIE_MAX_AGE,
      });
      return response;
    } catch {
      return recoveryErrorResponse(request);
    }
  }

  if (!code || providerError) {
    return clearRecoveryCookie(NextResponse.redirect(callbackErrorUrl(request, destination)));
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return clearRecoveryCookie(NextResponse.redirect(callbackErrorUrl(request, destination)));
    }
    return clearRecoveryCookie(NextResponse.redirect(new URL(destination, request.url)));
  } catch {
    return clearRecoveryCookie(NextResponse.redirect(callbackErrorUrl(request, destination)));
  }
}
