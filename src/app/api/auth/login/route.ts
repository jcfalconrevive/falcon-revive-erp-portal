import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const usernameExpected = process.env.ADMIN_USERNAME;
  const passwordExpected = process.env.ADMIN_PASSWORD;
  const sessionSecret = process.env.SESSION_SECRET;
  if (!usernameExpected || !passwordExpected || !sessionSecret) {
    return NextResponse.json({ error: "Administrator login is not configured." }, { status: 503 });
  }

  let body: { username?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const username = String(body.username ?? "");
  const password = String(body.password ?? "");
  const safeEqual = (a: string, b: string) => {
    const left = Buffer.from(a);
    const right = Buffer.from(b);
    return left.length === right.length && timingSafeEqual(left, right);
  };
  if (!safeEqual(username, usernameExpected) || !safeEqual(password, passwordExpected)) {
    return NextResponse.json({ error: "Invalid credentials." }, { status: 401 });
  }

  const expires = Date.now() + 8 * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ role: "admin", exp: expires })).toString("base64url");
  const signature = createHmac("sha256", sessionSecret).update(payload).digest("base64url");
  const response = NextResponse.json({ ok: true });
  response.cookies.set("falcon_admin_session", payload + "." + signature, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(expires),
  });
  return response;
}
