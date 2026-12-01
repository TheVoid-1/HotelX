import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { isPeriodMonthValue, periodDateRange } from "@/lib/payroll";
import {
  isRealIsoDate,
  isUuid,
  jsonError,
  readJson,
  requireStaff,
  tashkentTodayIso,
  writeServerAudit,
} from "../_lib";

const STATUSES = ["keldi", "kechikdi", "kelmadi", "sababli", "tatil", "dam_olish"] as const;
type Status = (typeof STATUSES)[number];
/** Kelajak sanaga faqat rejalashtiriladigan holatlar qo'yiladi */
const FUTURE_ALLOWED: Status[] = ["tatil", "dam_olish", "sababli"];

/**
 * GET /api/pms/attendance?date=YYYY-MM-DD        — kunlik panel (faqat administrator)
 * GET /api/pms/attendance?staffId=&month=YYYY-MM — oylik kalendar (administrator yoki xodimning o'zi)
 */
export async function GET(req: NextRequest) {
  const guard = await requireStaff(req);
  if (!guard.ok) return guard.response;
  const supabase = getSupabaseServer();
  const sp = req.nextUrl.searchParams;
  const date = sp.get("date");
  const staffId = sp.get("staffId");
  const month = sp.get("month");

  if (date) {
    if (guard.staff.role !== "administrator") {
      return jsonError("Kunlik davomat panelini faqat administrator ko'radi.", 403);
    }
    if (!isRealIsoDate(date)) return jsonError("Sana noto'g'ri.");
    const [staffRes, attRes, leaveRes] = await Promise.all([
      supabase
        .from("staff")
        .select("id, full_name, login, role, is_active")
        .eq("is_active", true)
        .order("role")
        .order("full_name"),
      supabase.from("staff_attendance").select("*").eq("work_date", date),
      supabase
        .from("staff_leave_requests")
        .select("id, staff_id, leave_type, status, start_date, end_date")
        .eq("status", "tasdiqlangan")
        .lte("start_date", date)
        .gte("end_date", date),
    ]);
    if (staffRes.error || attRes.error) return jsonError("Davomatni yuklab bo'lmadi.", 500);
    return NextResponse.json({
      date,
      staff: staffRes.data ?? [],
      records: attRes.data ?? [],
      approvedLeaves: leaveRes.data ?? [],
    });
  }

  if (staffId && month) {
    if (!isUuid(staffId) || !isPeriodMonthValue(month)) return jsonError("Parametrlar noto'g'ri.");
    if (guard.staff.role !== "administrator" && guard.staff.id !== staffId) {
      return jsonError("Boshqa xodim davomatini ko'rishga ruxsat yo'q.", 403);
    }
    const { from, to } = periodDateRange(month);
    const { data, error } = await supabase
      .from("staff_attendance")
      .select("*")
      .eq("staff_id", staffId)
      .gte("work_date", from)
      .lte("work_date", to)
      .order("work_date");
    if (error) return jsonError("Davomatni yuklab bo'lmadi.", 500);
    return NextResponse.json({ month, records: data ?? [] });
  }

  return jsonError("date yoki staffId+month parametri kerak.");
}

interface AttendanceEntry {
  staffId?: string;
  date?: string;
  status?: string;
  lateMinutes?: number;
  note?: string | null;
}

/**
 * PUT /api/pms/attendance — davomatni belgilash/tahrirlash (FAQAT administrator).
 * body: { entries: [{ staffId, date, status, lateMinutes?, note? }] }  (ko'pi bilan 200 ta)
 * status: null yoki "clear" yuborilsa yozuv o'chiriladi.
 */
export async function PUT(req: NextRequest) {
  const guard = await requireStaff(req, ["administrator"]);
  if (!guard.ok) return guard.response;
  const body = await readJson<{ entries?: AttendanceEntry[] }>(req);
  const entries = body?.entries;
  if (!Array.isArray(entries) || entries.length === 0 || entries.length > 200) {
    return jsonError("Yozuvlar ro'yxati (1–200 ta) kerak.");
  }

  const today = tashkentTodayIso();
  const upserts: {
    staff_id: string;
    work_date: string;
    status: Status;
    late_minutes: number;
    note: string | null;
    marked_by: string;
    check_in_at: string | null;
  }[] = [];
  const clears: { staffId: string; date: string }[] = [];

  for (const e of entries) {
    if (!isUuid(e.staffId) || !isRealIsoDate(e.date)) return jsonError("Xodim yoki sana noto'g'ri.");
    if (e.status === "clear" || e.status === null) {
      clears.push({ staffId: e.staffId, date: e.date });
      continue;
    }
    const status = STATUSES.find((s) => s === e.status);
    if (!status) return jsonError("Davomat holati noto'g'ri.");
    if (e.date > today && !FUTURE_ALLOWED.includes(status)) {
      return jsonError("Kelajak sanaga faqat Ta'til, Sababli yoki Dam olish belgilanadi.");
    }
    const late = status === "kechikdi" ? Math.max(0, Math.min(1440, Math.floor(Number(e.lateMinutes) || 0))) : 0;
    upserts.push({
      staff_id: e.staffId,
      work_date: e.date,
      status,
      late_minutes: late,
      note: e.note ? String(e.note).trim().slice(0, 300) : null,
      marked_by: guard.staff.id,
      check_in_at: null,
    });
  }

  const supabase = getSupabaseServer();
  if (upserts.length > 0) {
    const { error } = await supabase
      .from("staff_attendance")
      .upsert(upserts, { onConflict: "staff_id,work_date" });
    if (error) return jsonError("Davomatni saqlab bo'lmadi.", 500);
  }
  for (const c of clears) {
    await supabase.from("staff_attendance").delete().eq("staff_id", c.staffId).eq("work_date", c.date);
  }

  const dates = Array.from(new Set(entries.map((e) => e.date))).sort();
  await writeServerAudit(
    guard.staff,
    "Davomat",
    `Davomat belgilandi (${entries.length} ta yozuv)`,
    dates.length === 1 ? `Sana: ${dates[0]}` : `${dates[0]} — ${dates[dates.length - 1]}`
  );

  return NextResponse.json({ ok: true, saved: upserts.length, cleared: clears.length });
}
