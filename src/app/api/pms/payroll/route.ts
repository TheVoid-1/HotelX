import { NextRequest, NextResponse } from "next/server";
import { currentPeriodMonth, isPeriodMonthValue } from "@/lib/payroll";
import { getSupabaseServer } from "@/lib/supabase/server";
import { isUuid, jsonError, requireStaff } from "../_lib";
import { buildPayrollRows } from "../_payroll";

/**
 * GET /api/pms/payroll?month=YYYY-MM[&staffId=]
 * - administrator: barcha faol xodimlar (yoki staffId) + kutilayotgan avans so'rovlari
 * - qolgan rollar (resepsionist ham): FAQAT o'z qatori
 */
export async function GET(req: NextRequest) {
  const guard = await requireStaff(req);
  if (!guard.ok) return guard.response;
  const sp = req.nextUrl.searchParams;
  const monthParam = sp.get("month");
  const month = isPeriodMonthValue(monthParam) ? monthParam : currentPeriodMonth();
  const staffIdParam = sp.get("staffId");
  const isAdmin = guard.staff.role === "administrator";

  let staffIds: string[] | undefined;
  if (!isAdmin) {
    staffIds = [guard.staff.id];
  } else if (staffIdParam) {
    if (!isUuid(staffIdParam)) return jsonError("Noto'g'ri xodim.");
    staffIds = [staffIdParam];
  }

  const wantPending = isAdmin && !staffIdParam;
  const supabase = getSupabaseServer();
  // Maosh qatorlari va kutilayotgan so'rovlar parallel yuklanadi
  const [rows, advRes, leaveRes] = await Promise.all([
    buildPayrollRows(month, staffIds),
    wantPending
      ? supabase
          .from("payroll_adjustments")
          .select("id, staff_id, amount, reason, period_month, created_at, status")
          .eq("adjustment_type", "avans")
          .eq("status", "kutilmoqda")
          .order("created_at", { ascending: true })
      : null,
    wantPending
      ? supabase
          .from("staff_leave_requests")
          .select("*")
          .eq("status", "kutilmoqda")
          .order("created_at", { ascending: true })
      : null,
  ]);
  const pendingAdvanceRequests: unknown[] = advRes?.data ?? [];
  const pendingLeaveRequests: unknown[] = leaveRes?.data ?? [];

  return NextResponse.json({
    month,
    isAdmin,
    rows,
    pendingAdvanceRequests,
    pendingLeaveRequests,
  });
}
