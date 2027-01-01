import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import HomeClient from "./home-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function validAdminSession(token: string, secret: string): boolean {
  try {
    const [payload, signature, extra] = token.split(".");
    if (!payload || !signature || extra) return false;
    const expected = createHmac("sha256", secret).update(payload).digest();
    const supplied = Buffer.from(signature, "base64url");
    if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return false;
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return session.role === "admin" && typeof session.exp === "number" && session.exp > Date.now();
  } catch {
    return false;
  }
}

export default async function HomePage() {
  const secret = process.env.SESSION_SECRET;
  const cookieStore = await cookies();
  const token = cookieStore.get("falcon_admin_session")?.value;
  if (!secret || !token || !validAdminSession(token, secret)) redirect("/login");
  return <HomeClient />;
}
