import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Deliberately exposes configuration health only; never returns credential values.
export async function GET() {
  const username = process.env.ADMIN_USERNAME ?? "";
  const password = process.env.ADMIN_PASSWORD ?? "";
  const secret = process.env.SESSION_SECRET ?? "";
  return NextResponse.json({
    configured: {
      username: username.length > 0,
      password: password.length > 0,
      sessionSecret: secret.length >= 32,
    },
    usernameMatchesAdmin: username.trim() === "admin",
    passwordLength: password.length,
    sessionSecretLengthValid: secret.length >= 32,
  }, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
