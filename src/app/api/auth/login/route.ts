import { NextRequest, NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const ACCOUNT_DOMAIN = "accounts.falconrevive.internal";
const accountEmail = (username: string) => `${username.toLowerCase()}@${ACCOUNT_DOMAIN}`;

function runtimeEnv() {
  const { env } = getCloudflareContext();
  return { ...(env as Record<string, string | undefined>), ...process.env };
}

async function supabaseRequest(base: string, path: string, key: string, init: RequestInit = {}) {
  return fetch(`${base.replace(/\/$/, "")}${path}`, {
    ...init, headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(init.headers || {}) }, cache: "no-store",
  });
}

export async function POST(request: NextRequest) {
  const env = runtimeEnv();
  const url = env.SUPABASE_URL;
  const anon = env.SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
  const bootstrapUser = env.ADMIN_USERNAME?.trim().toLowerCase();
  const bootstrapPassword = env.ADMIN_PASSWORD?.trim();
  if (!url || !anon || !service) return NextResponse.json({ error: "Supabase authentication is not configured yet." }, { status: 503 });

  let body: { username?: string; password?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const username = String(body.username ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  if (!/^[a-z0-9._-]{3,32}$/.test(username) || password.length < 8 || password.length > 128) {
    return NextResponse.json({ error: "Invalid username or password." }, { status: 401 });
  }

  // Resolve the public username to its linked Supabase Auth email.
  // Use a narrowly scoped SECURITY DEFINER RPC for profile lookup.
  // Direct REST table reads can return 403 when user_profiles has RLS enabled.
  const profileLookup = await supabaseRequest(
    url!, "/rest/v1/rpc/fr_lookup_login_profile", anon, {
      method: "POST",
      body: JSON.stringify({ p_username: username }),
    }
  );
  const linkedProfiles = profileLookup.ok ? await profileLookup.json() : [];
  const linkedProfile = linkedProfiles[0];
  if (linkedProfile && !linkedProfile.is_active) {
    return NextResponse.json({ error: "This account is inactive." }, { status: 403 });
  }
  const email = linkedProfile?.auth_email || accountEmail(username);
  let recoveryStatus: number | null = null;
  let recoveryMessage: string | null = null;
  const bootstrapConfigured = Boolean(bootstrapUser && bootstrapPassword);
  const bootstrapMatches = username === bootstrapUser && password === bootstrapPassword;
  let signIn = await supabaseRequest(url!, "/auth/v1/token?grant_type=password", anon, {
    method: "POST", body: JSON.stringify({ email, password }),
  });

  // Bootstrap the first Owner account from private Cloudflare variables.
  if (!signIn.ok && bootstrapMatches && linkedProfile?.user_id) {
    // One-time bootstrap recovery: align the existing Owner Auth password with the
    // privately configured Cloudflare bootstrap password, then sign in normally.
    const recovery = await supabaseRequest(url!, `/auth/v1/admin/users/${encodeURIComponent(linkedProfile.user_id)}`, service, {
      method: "PUT",
      body: JSON.stringify({ password, email_confirm: true, app_metadata: { role: "owner" } }),
    });
    recoveryStatus = recovery.status;
    if (!recovery.ok) {
      const recoveryBody = await recovery.json().catch(() => ({}));
      recoveryMessage = String(recoveryBody.message || recoveryBody.msg || recoveryBody.error_description || recoveryBody.error || "Supabase admin password update failed").slice(0, 240);
    }
    signIn = await supabaseRequest(url!, "/auth/v1/token?grant_type=password", anon, {
      method: "POST", body: JSON.stringify({ email, password }),
    });
  }

  if (!signIn.ok && bootstrapMatches && !linkedProfile?.user_id) {
    const create = await supabaseRequest(url!, "/auth/v1/admin/users", service, {
      method: "POST",
      body: JSON.stringify({ email, password, email_confirm: true, app_metadata: { role: "owner" }, user_metadata: { username } }),
    });
    if (create.ok) {
      const created = await create.json();
      await supabaseRequest(url!, "/rest/v1/user_profiles", service, {
        method: "POST", headers: { Prefer: "resolution=merge-duplicates" },
        body: JSON.stringify({ user_id: created.id, username, full_name: "Owner", role: "owner", is_active: true }),
      });
    }
    signIn = await supabaseRequest(url!, "/auth/v1/token?grant_type=password", anon, {
      method: "POST", body: JSON.stringify({ email, password }),
    });
  }

  if (!signIn.ok) return NextResponse.json({
    error: "Invalid username or password.",
    diagnostic: {
      supabaseConfigured: Boolean(url && anon && service),
      profileLookupStatus: profileLookup.status,
      profileFound: Boolean(linkedProfile),
      profileActive: linkedProfile?.is_active ?? null,
      bootstrapUsernameMatches: username === bootstrapUser,
      bootstrapPasswordConfigured: bootstrapConfigured,
      bootstrapPasswordMatches: bootstrapMatches,
      recoveryStatus,
      recoveryMessage,
      signInStatus: signIn.status,
    },
  }, { status: 401 });
  const session = await signIn.json();
  const userId = session.user?.id;
  if (!userId || !session.access_token || !session.refresh_token) return NextResponse.json({ error: "Unable to establish session." }, { status: 502 });

  const profileResponse = await supabaseRequest(
    url!, "/rest/v1/rpc/fr_lookup_login_profile", anon, {
      method: "POST",
      headers: { Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ p_username: username }),
    }
  );
  const profiles = profileResponse.ok ? await profileResponse.json() : [];
  const profile = profiles[0];
  if (!profile || profile.user_id !== userId || !profile.is_active) {
    return NextResponse.json({ error: "This account is inactive or not provisioned." }, { status: 403 });
  }

  const response = NextResponse.json({ ok: true, role: profile.role });
  const secure = env.NODE_ENV === "production";
  response.cookies.set("fr_access_token", session.access_token, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: session.expires_in ?? 3600 });
  response.cookies.set("fr_refresh_token", session.refresh_token, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
  response.cookies.set("falcon_admin_session", "", { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 0 });
  return response;
}
