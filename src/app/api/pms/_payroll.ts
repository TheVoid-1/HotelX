import { getSupabaseServer } from "@/lib/supabase/server";
import { computePayroll, periodDateRange, type PayrollComputation } from "@/lib/payroll";
import type { AttendanceStatus } from "@/types/pms";
import { STAFF_PUBLIC_COLUMNS } from "./_lib";

export interface ServerPayrollRow {
  staff: {
    id: string;
    login: string;
    full_name: string;
    role: string;
    base_salary: number;
    work_days: number;
    is_active: boolean;
    must_change_password: boolean;
    created_at: string;
    phone: string | null;
    telegram_username: string | null;
    hired_at: string | null;
  };
  calc: PayrollComputation;
  adjustments: {
    id: string;
    adjustment_type: string;
    amount: number;
    reason: string;
    status: string;
    period_month: string;
    created_at: string;
    requested_by: string | null;
  }[];
  payouts: {
    id: string;
    payout_type: string;
    amount: number;
    created_at: string;
    note: string | null;
  }[];
  isPaid: boolean;
  paidSalaryAmount: number;
}

/**
 * Tanlangan oy uchun xodimlar maosh qatorlarini quradi.
 * `staffIds` berilsa faqat o'shalar (masalan xodimning o'zi), aks holda barcha faol xodimlar.
 */
export async function buildPayrollRows(
  period: string,
  staffIds?: string[]
): Promise<ServerPayrollRow[]> {
  const supabase = getSupabaseServer();
  const { from, to } = periodDateRange(period);

  let staffQuery = supabase
    .from("staff")
    .select(STAFF_PUBLIC_COLUMNS)
    .order("role", { ascending: true })
    .order("full_name", { ascending: true });
  staffQuery = staffIds ? staffQuery.in("id", staffIds) : staffQuery.eq("is_active", true);

  // Xodimlar va oylik ma'lumotlar bitta parallel bosqichda (baza uzoqda: har bosqich ~0.4 s).
  // staffIds berilmasa oy bo'yicha barcha yozuvlar olinadi va xodimlar ro'yxati bo'yicha filtrlanadi.
  const withIds = <Q extends { in: (col: "staff_id", v: string[]) => Q }>(q: Q): Q =>
    staffIds ? q.in("staff_id", staffIds) : q;

  const [staffRes, attRes, adjRes, payRes] = await Promise.all([
    staffQuery,
    withIds(
      supabase
        .from("staff_attendance")
        .select("staff_id, status, late_minutes")
        .gte("work_date", from)
        .lte("work_date", to)
    ),
    withIds(
      supabase
        .from("payroll_adjustments")
        .select("id, staff_id, adjustment_type, amount, reason, status, period_month, created_at, requested_by")
        .eq("period_month", period)
        .order("created_at", { ascending: false })
    ),
    withIds(
      supabase
        .from("payroll_payouts")
        .select("id, staff_id, payout_type, amount, created_at, note")
        .eq("period_month", period)
        .order("created_at", { ascending: false })
    ),
  ]);

  const staffList = (staffRes.data ?? []) as unknown as ServerPayrollRow["staff"][];
  if (staffList.length === 0) return [];

  return staffList.map((s) => {
    const attendance = (attRes.data ?? [])
      .filter((a) => a.staff_id === s.id)
      .map((a) => ({ status: a.status as AttendanceStatus, late_minutes: a.late_minutes }));
    const adjustments = (adjRes.data ?? []).filter((a) => a.staff_id === s.id);
    const payouts = (payRes.data ?? []).filter((p) => p.staff_id === s.id);
    const salaryPayout = payouts.find((p) => p.payout_type === "oylik");
    return {
      staff: s,
      calc: computePayroll({
        baseSalary: s.base_salary,
        plannedDays: s.work_days,
        attendance,
        adjustments,
      }),
      adjustments: adjustments.map(({ staff_id: _omit, ...rest }) => {
        void _omit;
        return rest;
      }),
      payouts: payouts.map(({ staff_id: _omit, ...rest }) => {
        void _omit;
        return rest;
      }),
      isPaid: Boolean(salaryPayout),
      paidSalaryAmount: salaryPayout?.amount ?? 0,
    };
  });
}

export function friendlyRpcError(message: string | undefined, fallback: string): string {
  if (!message) return fallback;
  const known = ["already_paid", "invalid_amount", "request_already_reviewed", "request_not_found"];
  if (known.some((k) => message.startsWith(k))) {
    const pretty = message.split(":").slice(1).join(":").trim();
    if (pretty) return pretty;
    if (message.startsWith("request_already_reviewed")) return "So'rov allaqachon ko'rib chiqilgan.";
    if (message.startsWith("request_not_found")) return "So'rov topilmadi.";
    if (message.startsWith("invalid_amount")) return "Summa noto'g'ri.";
  }
  return fallback;
}
