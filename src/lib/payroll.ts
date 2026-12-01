import type { AttendanceStatus } from "@/types/pms";

/**
 * Smenasiz davomat -> maosh dvigateli (server va client uchun umumiy, sof funksiyalar).
 *
 *   daily_rate  = base_salary / planned_work_days
 *   earned_base = round(daily_rate * worked_days)
 *   net_salary  = max(0, earned_base + bonus - jarima - avans)
 *
 * worked_days = keldi + kechikdi + tasdiqlangan ta'til (haq to'lanadigan) kunlari.
 * "sababli", "kelmadi" va "dam_olish" haq to'lanmaydi.
 */
export const PAID_ATTENDANCE_STATUSES: readonly AttendanceStatus[] = [
  "keldi",
  "kechikdi",
  "tatil",
];

export const ATTENDANCE_STATUS_ORDER: readonly AttendanceStatus[] = [
  "keldi",
  "kechikdi",
  "kelmadi",
  "sababli",
  "tatil",
  "dam_olish",
];

export const DEFAULT_PLANNED_WORK_DAYS = 26;

export interface PayrollAdjustmentLike {
  adjustment_type: string;
  amount: number;
  status?: string | null;
}

export interface PayrollComputation {
  plannedDays: number;
  workedDays: number;
  counts: Record<AttendanceStatus, number>;
  lateMinutesTotal: number;
  dailyRate: number;
  earnedBase: number;
  bonusTotal: number;
  fineTotal: number;
  advanceTotal: number;
  netSalary: number;
}

export function emptyAttendanceCounts(): Record<AttendanceStatus, number> {
  return { keldi: 0, kechikdi: 0, kelmadi: 0, sababli: 0, tatil: 0, dam_olish: 0 };
}

export function computePayroll(input: {
  baseSalary: number;
  plannedDays: number | null | undefined;
  attendance: { status: AttendanceStatus; late_minutes?: number | null }[];
  adjustments: PayrollAdjustmentLike[];
}): PayrollComputation {
  const plannedDays =
    input.plannedDays && input.plannedDays > 0
      ? input.plannedDays
      : DEFAULT_PLANNED_WORK_DAYS;
  const counts = emptyAttendanceCounts();
  let lateMinutesTotal = 0;
  for (const a of input.attendance) {
    if (a.status in counts) counts[a.status] += 1;
    lateMinutesTotal += a.late_minutes ?? 0;
  }
  const workedDays = PAID_ATTENDANCE_STATUSES.reduce((s, k) => s + counts[k], 0);
  const baseSalary = Math.max(0, input.baseSalary || 0);
  const dailyRate = baseSalary / plannedDays;
  const earnedBase = Math.round(dailyRate * workedDays);

  const approved = input.adjustments.filter(
    (a) => !a.status || a.status === "tasdiqlangan"
  );
  const sum = (type: string) =>
    approved
      .filter((a) => a.adjustment_type === type)
      .reduce((s, a) => s + (a.amount || 0), 0);
  const bonusTotal = sum("bonus");
  const fineTotal = sum("jarima");
  const advanceTotal = sum("avans");

  return {
    plannedDays,
    workedDays,
    counts,
    lateMinutesTotal,
    dailyRate: Math.round(dailyRate),
    earnedBase,
    bonusTotal,
    fineTotal,
    advanceTotal,
    netSalary: Math.max(0, earnedBase + bonusTotal - fineTotal - advanceTotal),
  };
}

const UZ_MONTHS = [
  "Yanvar",
  "Fevral",
  "Mart",
  "Aprel",
  "May",
  "Iyun",
  "Iyul",
  "Avgust",
  "Sentabr",
  "Oktabr",
  "Noyabr",
  "Dekabr",
];

export function tashkentToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(
    new Date()
  );
}

export function currentPeriodMonth(): string {
  return tashkentToday().slice(0, 7);
}

export function isPeriodMonthValue(value: string | null | undefined): value is string {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function shiftPeriodMonth(period: string, delta: number): string {
  const [y, m] = period.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function periodMonthLabel(period: string): string {
  const [y, m] = period.split("-").map(Number);
  return `${UZ_MONTHS[(m || 1) - 1]} ${y}`;
}

/** Joriy oydan orqaga `count` ta oy (dinamik, qotirilgan qiymatsiz) */
export function periodMonthOptions(count = 12): { value: string; label: string }[] {
  const current = currentPeriodMonth();
  return Array.from({ length: count }, (_, i) => {
    const value = shiftPeriodMonth(current, -i);
    return { value, label: periodMonthLabel(value) };
  });
}

export function daysInPeriod(period: string): number {
  const [y, m] = period.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function periodDateRange(period: string): { from: string; to: string } {
  return {
    from: `${period}-01`,
    to: `${period}-${String(daysInPeriod(period)).padStart(2, "0")}`,
  };
}

/** 0 = Dushanba ... 6 = Yakshanba (kalendar to'ri uchun) */
export function weekdayIndexMondayFirst(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  const js = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return (js + 6) % 7;
}

export function isoDateRange(from: string, to: string): string[] {
  const out: string[] = [];
  const [y, m, d] = from.split("-").map(Number);
  const cur = new Date(Date.UTC(y, m - 1, d));
  for (let i = 0; i < 400; i++) {
    const iso = cur.toISOString().slice(0, 10);
    if (iso > to) break;
    out.push(iso);
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}
