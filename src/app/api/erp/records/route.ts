import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getCloudflareContext } from "@opennextjs/cloudflare";

export const dynamic = "force-dynamic";
export const runtime = "edge";

function database() {
  const { env } = getCloudflareContext();
  const bindings = env as Record<string, string | undefined>;
  const url = bindings.SUPABASE_URL;
  const key = bindings.SUPABASE_SECRET_KEY || bindings.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error("ERP database configuration missing:", {
      hasUrl: Boolean(url),
      hasSecretKey: Boolean(bindings.SUPABASE_SECRET_KEY),
      hasServiceRoleKey: Boolean(bindings.SUPABASE_SERVICE_ROLE_KEY)
    });
    throw new Error("Supabase server environment is not configured.");
  }
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
}

export async function GET() {
  try {
    const db = database();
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
    console.error("ERP snapshot read failed:", error);
    return NextResponse.json(
      { ok: false, error: "Unable to load ERP records from database." },
      { status: 500 }
    );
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

    const db = database();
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
    console.error("ERP snapshot save failed:", error);
    return NextResponse.json(
      { ok: false, error: "Unable to save ERP records to database." },
      { status: 500 }
    );
  }
}
