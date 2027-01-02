import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getCloudflareContext } from "@opennextjs/cloudflare";

// Supabase server client requires the Node.js runtime on Cloudflare OpenNext.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function database() {
  // Route handlers run dynamically; use the request-scoped Cloudflare context.
  const { env } = getCloudflareContext();
  const bindings = env as Record<string, string | undefined>;
  const url = bindings.SUPABASE_URL || process.env.SUPABASE_URL;
  const key =
    bindings.SUPABASE_SECRET_KEY ||
    bindings.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    console.error("ERP database configuration missing", {
      hasUrl: Boolean(url),
      hasSecretKey: Boolean(
        bindings.SUPABASE_SECRET_KEY || process.env.SUPABASE_SECRET_KEY
      ),
      hasServiceRoleKey: Boolean(
        bindings.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
      )
    });
    throw new Error("ERP_DATABASE_CONFIG_MISSING");
  }

  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
}


async function authorize(request: NextRequest, db: ReturnType<typeof createClient>) {
  const token = request.cookies.get("fr_access_token")?.value;
  if (!token) {
    return { ok: false as const, response: NextResponse.json({ ok: false, error: "Please sign in to access ERP records." }, { status: 401 }) };
  }

  const { data: authData, error: authError } = await db.auth.getUser(token);
  if (authError || !authData.user) {
    return { ok: false as const, response: NextResponse.json({ ok: false, error: "Your session is invalid. Please sign in again." }, { status: 401 }) };
  }

  const { data: profile, error: profileError } = await db
    .from("user_profiles")
    .select("is_active")
    .eq("user_id", authData.user.id)
    .maybeSingle();

  if (profileError) throw profileError;
  if (!profile || !profile.is_active) {
    return { ok: false as const, response: NextResponse.json({ ok: false, error: "This account is inactive or not authorized." }, { status: 403 }) };
  }
  return { ok: true as const };
}

function errorResponse(error: unknown, operation: "read" | "save") {
  const message = error instanceof Error ? error.message : "Unknown database error";
  console.error(`ERP snapshot ${operation} failed:`, error);

  const missingConfig = message === "ERP_DATABASE_CONFIG_MISSING";
  return NextResponse.json(
    {
      ok: false,
      code: missingConfig ? "DATABASE_CONFIG_MISSING" : "DATABASE_OPERATION_FAILED",
      error: missingConfig
        ? "Cloudflare is missing SUPABASE_URL or the Supabase server secret."
        : "Supabase rejected or could not complete the database request.",
      diagnostic: missingConfig
        ? "Check Worker variables SUPABASE_URL and secret SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY)."
        : message.slice(0, 240)
    },
    { status: 500 }
  );
}

export async function GET(request: NextRequest) {
  try {
    const db = await database();
    const auth = await authorize(request, db);
    if (!auth.ok) return auth.response;
    const { data, error } = await db
      .from("erp_record_snapshots"
      .select("payload,updated_at")
      .eq("snapshot_key", "main")
      .maybeSingle();

    if (error) throw error;

    return NextResponse.json({
      ok: true,
      payload: data?.payload ?? null,
      updatedAt: data?.updated_at ?? null
    });
  } catch (error) {
    return errorResponse(error, "read");
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body: unknown = await request.json();

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      JSON.stringify(body).length > 1_500_000
    ) {
      return NextResponse.json(
        { ok: false, error: "Invalid or oversized ERP payload." },
        { status: 400 }
      );
    }

    const db = await database();
    const auth = await authorize(request, db);
    if (!auth.ok) return auth.response;
    const { error } = await db.from("erp_record_snapshots").upsert(
      {
        snapshot_key: "main",
        payload: body,
        updated_at: new Date().toISOString()
      },
      { onConflict: "snapshot_key" }
    );

    if (error) throw error;

    return NextResponse.json({ ok: true, savedAt: new Date().toISOString() });
  } catch (error) {
    return errorResponse(error, "save");
  }
}


export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      JSON.stringify(body).length > 250_000
    ) {
      return NextResponse.json(
        { ok: false, error: "Invalid or oversized job order request." },
        { status: 400 }
      );
    }

    const payload = body as Record<string, unknown>;
    if (
      typeof payload.reference !== "string" ||
      !payload.customer ||
      !payload.vehicle ||
      !Array.isArray(payload.items) ||
      payload.items.length === 0
    ) {
      return NextResponse.json(
        { ok: false, error: "A reference, customer, vehicle and estimator items are required." },
        { status: 400 }
      );
    }

    const db = await database();
    const auth = await authorize(request, db);
    if (!auth.ok) return auth.response;
    const { data, error } = await db.rpc("create_job_order_from_estimator", {
      p_payload: payload
    });

    if (error) throw error;
    if (!data || typeof data !== "object") {
      throw new Error("The database did not return the created job order.");
    }

    return NextResponse.json({ ok: true, record: data });
  } catch (error) {
    return errorResponse(error, "save");
  }
}
