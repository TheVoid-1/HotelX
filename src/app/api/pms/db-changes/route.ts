import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "../_lib";
import { getSupabaseServer } from "@/lib/supabase/server";
import { canAccessTable } from "@/lib/pmsDbPolicy";
import { bumpTableVersion, getTableVersion } from "@/lib/pmsDbVersions";
import type { StaffRole } from "@/types/pms";

export const dynamic = "force-dynamic";

const MAX_TABLES = 8;

const SEEN_KEY = "__hotelxPmsDbSeenState";
function lastSeenState(): Map<string, string> {
  const g = globalThis as unknown as Record<string, Map<string, string> | undefined>;
  if (!g[SEEN_KEY]) g[SEEN_KEY] = new Map();
  return g[SEEN_KEY]!;
}

/**
 * GET /api/pms/db-changes?tables=rooms,bookings
 *
 * Jonli yangilanish o'rniga: har jadval uchun qisqa "iz" qaytaradi
 * (proksi orqali yozishlar soni + qatorlar soni + eng yangi qator vaqti).
 * Iz o'zgarsa, brauzer sahifa ma'lumotini qayta yuklaydi. Ma'lumotning o'zi
 * qaytarilmaydi.
 */
export async function GET(req: NextRequest) {
  const guard = await requireStaff(req);
  if (!guard.ok) return guard.response;
  const role = guard.staff.role as StaffRole;

  const requested = (req.nextUrl.searchParams.get("tables") ?? "")
    .split(",")
    .map((t) => t.trim())
    .filter((t) => /^[a-z_]+$/.test(t))
    .slice(0, MAX_TABLES);
  const tables = [...new Set(requested)].filter((t) => canAccessTable(role, t, "read"));

  const supabase = getSupabaseServer();
  const fingerprints: Record<string, string> = {};

  await Promise.all(
    tables.map(async (table) => {
      const [countRes, latestRes] = await Promise.all([
        supabase.from(table as never).select("*", { count: "exact", head: true }),
        supabase
          .from(table as never)
          .select("created_at")
          .order("created_at" as never, { ascending: false })
          .limit(1),
      ]);
      const latest =
        (latestRes.data as { created_at?: string }[] | null)?.[0]?.created_at ?? "";
      const state = `${countRes.count ?? "?"}:${latest}`;
      // Proksidan tashqari yozuv (ommaviy sayt, kabinet, boshqa API): o'qish keshini eskirtiramiz
      const seen = lastSeenState();
      if (seen.has(table) && seen.get(table) !== state) bumpTableVersion(table);
      seen.set(table, state);
      fingerprints[table] = `${getTableVersion(table)}:${state}`;
    })
  );

  return NextResponse.json(
    { fingerprints },
    { headers: { "cache-control": "no-store" } }
  );
}
