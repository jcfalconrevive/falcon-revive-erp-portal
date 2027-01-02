import { NextResponse } from "next/server";
export async function POST() {
  const response = NextResponse.json({ ok: true });
  for (const name of ["fr_access_token", "fr_refresh_token", "falcon_admin_session"]) {
    response.cookies.set(name, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
  }
  return response;
}
