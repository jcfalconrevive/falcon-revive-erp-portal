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
    const missing = [
      !url ? "SUPABASE_URL" : null,
      !key ? "SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY)" : null
    ].filter(Boolean);
    console.error("ERP database configuration missing", {
      hasUrl: Boolean(url),
      hasSecretKey: Boolean(
        bindings.SUPABASE_SECRET_KEY || process.env.SUPABASE_SECRET_KEY
      ),
      hasServiceRoleKey: Boolean(
        bindings.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
      ),
      source: "Cloudflare Worker bindings / process.env"
    });
    throw new Error(
      "ERP_DATABASE_CONFIG_MISSING:" +
      missing.join(", ") +
      "; binding secret=" + Boolean(bindings.SUPABASE_SECRET_KEY) +
      "; binding service-role=" + Boolean(bindings.SUPABASE_SERVICE_ROLE_KEY) +
      "; process secret=" + Boolean(process.env.SUPABASE_SECRET_KEY) +
      "; process service-role=" + Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY)
    );
  }

  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
}


async function authorize(request: NextRequest, db: ReturnType<typeof database>) {
  const token = request.cookies.get("fr_access_token")?.value;
  if (!token) {
    return { ok: false as const, response: NextResponse.json({ ok: false, error: "Please sign in to access ERP records." }, { status: 401 }) };
  }

  const { data: authData, error: authError } = await db.auth.getUser(token);
  if (authError || !authData.user) {
    return { ok: false as const, response: NextResponse.json({ ok: false, error: "Your session is invalid. Please sign in again." }, { status: 401 }) };
  }

  const { data: profileData, error: profileError } = await db
    .from("user_profiles")
    .select("is_active")
    .eq("user_id", authData.user.id)
    .maybeSingle();

  if (profileError) throw profileError;
  // The untyped Supabase client infers the row as never; validate the
  // selected field explicitly at this boundary.
  const profile = profileData as unknown as { is_active: boolean } | null;
  if (!profile || profile.is_active !== true) {
    return { ok: false as const, response: NextResponse.json({ ok: false, error: "This account is inactive or not authorized." }, { status: 403 }) };
  }
  return { ok: true as const };
}

function errorResponse(error: unknown, operation: "read" | "save") {
  const message = error instanceof Error ? error.message : "Unknown database error";
  console.error(`ERP snapshot ${operation} failed:`, error);

  const missingConfig = message.startsWith("ERP_DATABASE_CONFIG_MISSING");
  const missingDetails = missingConfig
    ? message.slice("ERP_DATABASE_CONFIG_MISSING:".length)
    : "";
  return NextResponse.json(
    {
      ok: false,
      code: missingConfig ? "DATABASE_CONFIG_MISSING" : "DATABASE_OPERATION_FAILED",
      error: missingConfig
        ? "Cloudflare cannot read: " + (missingDetails || "Supabase server configuration")
        : "Supabase rejected or could not complete the database request.",
      diagnostic: missingConfig
        ? "Check the Production Worker binding and encrypted secret. No secret value is logged or returned."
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

    const record = data as Record<string, unknown>;
    const reference = String(payload.reference);
    const customer = payload.customer as Record<string, unknown>;
    const vehicle = payload.vehicle as Record<string, unknown>;
    const items = payload.items as Array<Record<string, unknown>>;
    const customerId = String(record.customerId);
    const vehicleId = String(record.vehicleId);
    const jobOrderId = String(record.jobOrderId);
    const invoiceNumber = String(record.invoiceNumber || ("DRAFT-" + reference));
    const customerName = String(customer.name || "");
    const phone = String(customer.phone || "");
    const make = String(vehicle.make || "");
    const model = String(vehicle.model || "");
    const year = String(vehicle.year || "");
    const plate = String(vehicle.plate || "");
    const totalAmount = Number(payload.totalAmount || 0);
    const { data: snapshotData, error: snapshotReadError } = await db
      .from("erp_record_snapshots")
      .select("payload")
      .eq("snapshot_key", "main")
      .maybeSingle();
    if (snapshotReadError) throw snapshotReadError;

    const snapshotPayload: Record<string, unknown> =
      snapshotData?.payload && typeof snapshotData.payload === "object"
        ? { ...(snapshotData.payload as Record<string, unknown>) }
        : {};
    const mergeRow = (key: string, row: Record<string, unknown>) => {
      const rows = Array.isArray(snapshotPayload[key])
        ? (snapshotPayload[key] as Array<Record<string, unknown>>)
        : [];
      const index = rows.findIndex((item) => item.id === row.id);
      if (index < 0) {
        snapshotPayload[key] = [...rows, row];
      } else {
        const current = rows[index];
        const quotationReferences = Array.from(new Set([
          ...(Array.isArray(current.quotationReferences) ? current.quotationReferences as string[] : []),
          ...(Array.isArray(row.quotationReferences) ? row.quotationReferences as string[] : [])
        ]));
        snapshotPayload[key] = rows.map((item, itemIndex) =>
          itemIndex === index ? { ...current, ...row, quotationReferences } : item
        );
      }
    };

    mergeRow("customers", {
      id: customerId, name: customerName, detail: phone, phone,
      status: "Active", quotationReferences: [reference]
    });
    mergeRow("vehicles", {
      id: vehicleId, name: [make, model].filter(Boolean).join(" "),
      detail: plate + " · " + year, owner: customerName, customerId,
      make, model, year, plate, category: String(vehicle.bodyType || ""),
      status: "Active", quotationReferences: [reference]
    });
    mergeRow("quotations", {
      id: reference, name: customerName,
      detail: customerName + " · " + make + " " + model + " " + year + " · " + plate,
      status: "Accepted", amount: totalAmount.toFixed(2), phone,
      make, model, year, plate, category: String(vehicle.bodyType || ""),
      sales: String(payload.salesAssigned || "")
    });
    mergeRow("jobs", {
      id: reference,
      name: customerName + " · " + make + " " + model + " " + year + " · " + plate,
      detail: items.map((item) => String(item.service || "") + " · " + String(item.description || "")).join(", "),
      sales: String(payload.salesAssigned || ""), technician: "",
      status: "Open", amount: totalAmount.toFixed(2), elapsedSeconds: 0
    });
    mergeRow("invoices", {
      id: invoiceNumber, name: customerName, detail: new Date().toISOString().slice(0, 10),
      status: "Draft", amount: totalAmount.toFixed(2), jobOrderId
    });

    const { error: snapshotWriteError } = await db.from("erp_record_snapshots").upsert(
      { snapshot_key: "main", payload: snapshotPayload, updated_at: new Date().toISOString() },
      { onConflict: "snapshot_key" }
    );
    if (snapshotWriteError) throw snapshotWriteError;

    return NextResponse.json({ ok: true, record });
  } catch (error) {
    return errorResponse(error, "save");
  }
}
