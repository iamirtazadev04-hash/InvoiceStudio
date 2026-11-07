import { NextRequest, NextResponse } from "next/server";
import {
  hasValidRecoveryProof,
  RECOVERY_COOKIE_NAME,
} from "../../../lib/auth/recovery";
import { passwordMeetsRequirements } from "../../../lib/auth/password-validation";
import { createSupabaseServerClient } from "../../../lib/supabase/server";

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

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) {
    return NextResponse.json({ error: "Invalid reset request." }, { status: 403 });
  }

  let password: unknown;
  try {
    const body: unknown = await request.json();
    if (typeof body === "object" && body !== null && "password" in body) {
      password = body.password;
    }
  } catch {
    return NextResponse.json({ error: "Invalid reset request." }, { status: 400 });
  }

  if (typeof password !== "string" || !passwordMeetsRequirements(password)) {
    return NextResponse.json({ error: "Choose a password that meets all requirements." }, { status: 400 });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error: userError } = await supabase.auth.getUser();
    const recoveryProof = request.cookies.get(RECOVERY_COOKIE_NAME)?.value;
    if (userError || !data.user || !hasValidRecoveryProof(recoveryProof, data.user.id)) {
      return clearRecoveryCookie(
        NextResponse.json({ error: "Your reset session is invalid or expired. Request a new link." }, { status: 401 }),
      );
    }

    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) {
      return NextResponse.json({ error: "We could not update your password. Request a new reset link." }, { status: 400 });
    }

    try {
      await supabase.auth.signOut();
    } catch {
      // The password update succeeded; the signed recovery proof is still cleared below.
    }
    return clearRecoveryCookie(NextResponse.json({ success: true }));
  } catch {
    return NextResponse.json({ error: "We could not update your password. Request a new reset link." }, { status: 500 });
  }
}
