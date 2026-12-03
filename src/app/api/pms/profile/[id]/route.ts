import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { currentPeriodMonth, isPeriodMonthValue, periodDateRange, tashkentToday } from "@/lib/payroll";
import { isUuid, jsonError, requireStaff } from "../../_lib";
import { buildPayrollRows } from "../../_payroll";

type Params = { params: Promise<{ id: string }> };

/**
 * GET /api/pms/profile/[id|me]?month=YYYY-MM
 * Xodim profili uchun yagona yig'ma javob: asosiy karta, oylik davomat, maosh hisobi,
 * rolga mos KPI, oxirgi 20 ta amal va (o'zi/administrator uchun) faol sessiyalar.
 * Boshqa xodim profilini faqat administrator ko'radi.
 */
export async function GET(req: NextRequest, { params }: Params) {
  const { id: rawId } = await params;
  const guard = await requireStaff(req);
  if (!guard.ok) return guard.response;

  const targetId = rawId === "me" ? guard.staff.id : rawId;
  if (!isUuid(targetId)) return jsonError("Xodim topilmadi.", 404);
  const isSelf = targetId === guard.staff.id;
  const viewerIsAdmin = guard.staff.role === "administrator";
  if (!isSelf && !viewerIsAdmin) {
    return jsonError("Boshqa xodim profilini ko'rishga ruxsat yo'q.", 403);
  }

  const monthParam = req.nextUrl.searchParams.get("month");
  const month = isPeriodMonthValue(monthParam) ? monthParam : currentPeriodMonth();
  const { from, to } = periodDateRange(month);
  const fromTs = `${from}T00:00:00+05:00`;
  const toTs = `${to}T23:59:59+05:00`;

  const [row] = await buildPayrollRows(month, [targetId]);
  if (!row) return jsonError("Xodim topilmadi.", 404);
  const staff = row.staff;
  const supabase = getSupabaseServer();
  const today = tashkentToday();
  const { data: avatarRow } = await supabase
    .from("staff")
    .select("avatar_url")
    .eq("id", targetId)
    .maybeSingle();

  const [attRes, todayRes, leaveRes, auditRes, sessRes] = await Promise.all([
    supabase
      .from("staff_attendance")
      .select("*")
      .eq("staff_id", targetId)
      .gte("work_date", from)
      .lte("work_date", to)
      .order("work_date"),
    supabase
      .from("staff_attendance")
      .select("status")
      .eq("staff_id", targetId)
      .eq("work_date", today)
      .maybeSingle(),
    supabase
      .from("staff_leave_requests")
      .select("*")
      .eq("staff_id", targetId)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("audit_logs")
      .select("id, category, action, details, created_at")
      .eq("actor_name", staff.full_name)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("staff_sessions")
      .select("id, created_at, last_seen_at, expires_at, user_agent")
      .eq("staff_id", targetId)
      .eq("is_revoked", false)
      .gt("expires_at", new Date().toISOString())
      .order("last_seen_at", { ascending: false }),
  ]);

  // Rolga mos KPI (tanlangan oy bo'yicha)
  const kpi: { label: string; value: number | string; hint?: string }[] = [];
  if (staff.role === "resepsionist" || staff.role === "administrator") {
    const [bookingsRes, paymentsRes, checkinRes, checkoutRes] = await Promise.all([
      supabase
        .from("bookings")
        .select("id", { count: "exact", head: true })
        .eq("created_by", targetId)
        .gte("created_at", fromTs)
        .lte("created_at", toTs),
      supabase
        .from("payments")
        .select("amount")
        .eq("created_by", targetId)
        .eq("direction", "kirim")
        .gte("created_at", fromTs)
        .lte("created_at", toTs),
      supabase
        .from("audit_logs")
        .select("id", { count: "exact", head: true })
        .eq("actor_name", staff.full_name)
        .eq("category", "Joylashtirish")
        .gte("created_at", fromTs)
        .lte("created_at", toTs),
      supabase
        .from("audit_logs")
        .select("id", { count: "exact", head: true })
        .eq("actor_name", staff.full_name)
        .eq("category", "Chiqarish")
        .gte("created_at", fromTs)
        .lte("created_at", toTs),
    ]);
    const received = (paymentsRes.data ?? []).reduce((s, p) => s + (p.amount ?? 0), 0);
    kpi.push(
      { label: "Ochilgan bronlar", value: bookingsRes.count ?? 0 },
      { label: "Joylashtirishlar", value: checkinRes.count ?? 0 },
      { label: "Chiqarishlar", value: checkoutRes.count ?? 0 },
      { label: "Qabul qilingan to'lovlar", value: received, hint: "som" }
    );
  }
  if (staff.role === "xona_xizmatchisi") {
    const { data: insp } = await supabase
      .from("cleaning_inspections")
      .select("towels_ok, robes_ok, coffee_set_ok, damage_amount")
      .eq("inspector_id", targetId)
      .gte("created_at", fromTs)
      .lte("created_at", toTs);
    const total = insp?.length ?? 0;
    const firstPass = (insp ?? []).filter((i) => i.towels_ok && i.robes_ok && i.coffee_set_ok).length;
    const damages = (insp ?? []).filter((i) => (i.damage_amount ?? 0) > 0).length;
    kpi.push(
      { label: "Tekshirilgan xonalar", value: total },
      { label: "1-urinishda toza", value: total > 0 ? `${Math.round((firstPass / total) * 100)}%` : "—" },
      { label: "Aniqlangan zararlar", value: damages }
    );
  }
  if (staff.role === "xizmat_xodimi") {
    const [tasksRes, srRes] = await Promise.all([
      supabase
        .from("service_tasks")
        .select("id", { count: "exact", head: true })
        .eq("assigned_to", targetId)
        .eq("status", "bajarildi")
        .gte("completed_at", fromTs)
        .lte("completed_at", toTs),
      supabase
        .from("service_requests")
        .select("id", { count: "exact", head: true })
        .eq("completed_by", targetId)
        .gte("updated_at", fromTs)
        .lte("updated_at", toTs),
    ]);
    kpi.push(
      { label: "Bajarilgan vazifalar", value: tasksRes.count ?? 0 },
      { label: "Bajarilgan xizmatlar", value: srRes.count ?? 0 }
    );
  }
  if (staff.role === "administrator") {
    const { count } = await supabase
      .from("audit_logs")
      .select("id", { count: "exact", head: true })
      .eq("actor_name", staff.full_name)
      .gte("created_at", fromTs)
      .lte("created_at", toTs);
    kpi.push({ label: "Nazorat amallari", value: count ?? 0 });
  }

  const leaveToday = (leaveRes.data ?? []).find(
    (l) => l.status === "tasdiqlangan" && l.start_date <= today && l.end_date >= today
  );
  const todayStatus = !staff.is_active
    ? "faol_emas"
    : leaveToday
    ? "tatil"
    : todayRes.data?.status ?? "belgilanmagan";

  return NextResponse.json({
    month,
    isSelf,
    viewerIsAdmin,
    staff: { ...staff, avatar_url: avatarRow?.avatar_url ?? null },
    todayStatus,
    payroll: {
      calc: row.calc,
      adjustments: row.adjustments,
      payouts: row.payouts,
      isPaid: row.isPaid,
    },
    attendance: attRes.data ?? [],
    leaveRequests: leaveRes.data ?? [],
    kpi,
    recentActions: auditRes.data ?? [],
    sessions: (sessRes.data ?? []).map((s) => ({
      ...s,
      is_current: isSelf && s.id === guard.staff.session_id,
    })),
  });
}
