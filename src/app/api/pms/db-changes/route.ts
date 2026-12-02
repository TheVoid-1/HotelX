import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "../_lib";
import { getSupabaseServer } from "@/lib/supabase/server";
import { canAccessTable } from "@/lib/pmsDbPolicy";
import { getTableVersion } from "@/lib/pmsDbVersions";
import type { StaffRole } from "@/types/pms";

export const dynamic = "force-dynamic";

const MAX_TABLES = 8;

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
      fingerprints[table] = `${getTableVersion(table)}:${countRes.count ?? "?"}:${latest}`;
    })
  );

  return NextResponse.json(
    { fingerprints },
    { headers: { "cache-control": "no-store" } }
  );
}
