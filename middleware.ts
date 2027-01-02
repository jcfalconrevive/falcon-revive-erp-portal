import { NextResponse } from "next/server";

// Temporary: login protection disabled at the owner's request.
export function middleware() {
  return NextResponse.next();
}
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
