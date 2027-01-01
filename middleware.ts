import { NextRequest, NextResponse } from "next/server";

function decodeBase64Url(value: string) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  return Uint8Array.from(atob(padded), character => character.charCodeAt(0));
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/login") || pathname.startsWith("/api/auth/")) return NextResponse.next();

  const token = request.cookies.get("falcon_admin_session")?.value;
  const secret = process.env.SESSION_SECRET;
  if (!token || !secret) return NextResponse.redirect(new URL("/login", request.url));

  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return NextResponse.redirect(new URL("/login", request.url));

  try {
    const key = await crypto.subtle.importKey(
      "raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]
    );
    const valid = await crypto.subtle.verify("HMAC", key, decodeBase64Url(signature), new TextEncoder().encode(payload));
    if (!valid) return NextResponse.redirect(new URL("/login", request.url));
    const session = JSON.parse(new TextDecoder().decode(decodeBase64Url(payload)));
    if (session.role !== "admin" || typeof session.exp !== "number" || session.exp < Date.now()) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
  } catch {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
