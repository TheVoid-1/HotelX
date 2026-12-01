import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  isRealIsoDate,
  jsonError,
  readJson,
  requireStaff,
  tashkentTodayIso,
  writeServerAudit,
} from "../../_lib";

/**
 * POST /api/pms/attendance/mark-all — "Hammasini Keldi belgilash" (faqat administrator).
 * Allaqachon belgilangan xodimlar va tasdiqlangan ta'tildagilar O'ZGARTIRILMAYDI.
 */
export async function POST(req: NextRequest) {
  const guard = await requireStaff(req, ["administrator"]);
  if (!guard.ok) return guard.response;
  const body = await readJson<{ date?: string }>(req);
  const date = body?.date;
  if (!isRealIsoDate(date)) return jsonError("Sana noto'g'ri.");
  if (date > tashkentTodayIso()) return jsonError("Kelajak sanaga 'Keldi' belgilab bo'lmaydi.");

  const supabase = getSupabaseServer();
  const [staffRes, attRes, leaveRes] = await Promise.all([
    supabase.from("staff").select("id").eq("is_active", true),
    supabase.from("staff_attendance").select("staff_id").eq("work_date", date),
    supabase
      .from("staff_leave_requests")
      .select("staff_id")
      .eq("status", "tasdiqlangan")
      .lte("start_date", date)
      .gte("end_date", date),
  ]);
  if (staffRes.error) return jsonError("Xodimlarni yuklab bo'lmadi.", 500);

  const skip = new Set([
    ...(attRes.data ?? []).map((a) => a.staff_id),
    ...(leaveRes.data ?? []).map((l) => l.staff_id),
  ]);
  const rows = (staffRes.data ?? [])
    .filter((s) => !skip.has(s.id))
    .map((s) => ({
      staff_id: s.id,
      work_date: date,
      status: "keldi",
      late_minutes: 0,
      marked_by: guard.staff.id,
    }));

  if (rows.length > 0) {
    const { error } = await supabase
      .from("staff_attendance")
      .upsert(rows, { onConflict: "staff_id,work_date", ignoreDuplicates: true });
    if (error) return jsonError("Davomatni saqlab bo'lmadi.", 500);
    await writeServerAudit(guard.staff, "Davomat", "Hammasi 'Keldi' deb belgilandi", `Sana: ${date} · ${rows.length} ta xodim`);
  }

  return NextResponse.json({ ok: true, marked: rows.length, skipped: skip.size });
}
