import { NextResponse } from "next/server";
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

export async function GET() {
  try {
    const db = await database();
    const { data, error } = await db
      .from("erp_record_snapshots")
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

export async function PUT(request: Request) {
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


export async function POST(request: Request) {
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
