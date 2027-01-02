import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import HomeClient from "./home-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const base = process.env.SUPABASE_URL;
  const service = process.env.SUPABASE_SECRET_KEY;
  const token = (await cookies()).get("fr_access_token")?.value;
  if (!base || !service || !token) redirect("/login");
  const userResponse = await fetch(`${base.replace(/\/$/, "")}/auth/v1/user`, {
    headers: { apikey: service, Authorization: `Bearer ${token}` }, cache: "no-store",
  });
  if (!userResponse.ok) redirect("/login");
  const user = await userResponse.json();
  const profileResponse = await fetch(
    `${base.replace(/\/$/, "")}/rest/v1/user_profiles?user_id=eq.${encodeURIComponent(user.id)}&select=is_active`,
    { headers: { apikey: service, Authorization: `Bearer ${service}` }, cache: "no-store" }
  );
  const profiles = profileResponse.ok ? await profileResponse.json() : [];
  if (!profiles[0]?.is_active) redirect("/login");
  return <HomeClient />;
}
