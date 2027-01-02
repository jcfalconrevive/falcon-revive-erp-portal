import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

function database() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase server environment is not configured.");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

export async function GET() {
  try {
    const db = database();
    const { data, error } = await db.from("erp_record_snapshots").select("payload,updated_at").eq("snapshot_key", "main").maybeSingle();
    if (error) throw error;
    return NextResponse.json({ ok: true, payload: data?.payload ?? null, updatedAt: data?.updated_at ?? null });
  } catch (error) {
    console.error("ERP snapshot read failed:", error);
    return NextResponse.json({ ok: false, error: "Unable to load ERP records from database." }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body) || JSON.stringify(body).length > 1_500_000) {
      return NextResponse.json({ ok: false, error: "Invalid or oversized ERP payload." }, { status: 400 });
    }
    const db = database();
    const { error } = await db.from("erp_record_snapshots").upsert({
      snapshot_key: "main",
      payload: body,
      updated_at: new Date().toISOString()
    }, { onConflict: "snapshot_key" });
    if (error) throw error;
    return NextResponse.json({ ok: true, savedAt: new Date().toISOString() });
  } catch (error) {
    console.error("ERP snapshot save failed:", error);
    return NextResponse.json({ ok: false, error: "Unable to save ERP records to database." }, { status: 500 });
  }
}
