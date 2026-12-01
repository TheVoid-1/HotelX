import type { DotTone } from "@/components/ui/StatusPill";
import type { AttendanceStatus } from "@/types/pms";

export const ATTENDANCE_META: Record<
  AttendanceStatus,
  { label: string; short: string; tone: DotTone; paid: boolean }
> = {
  keldi: { label: "Keldi", short: "K", tone: "success", paid: true },
  kechikdi: { label: "Kechikdi", short: "Ke", tone: "warning", paid: true },
  kelmadi: { label: "Kelmadi", short: "X", tone: "danger", paid: false },
  sababli: { label: "Sababli", short: "S", tone: "info", paid: false },
  tatil: { label: "Ta'til", short: "T", tone: "vip", paid: true },
  dam_olish: { label: "Dam olish", short: "D", tone: "bosh", paid: false },
};

export const TONE_VARS: Record<DotTone, { tint: string; line: string; text: string }> = {
  success: { tint: "var(--success-tint)", line: "var(--success-line)", text: "var(--success-text)" },
  bosh: { tint: "var(--bg-control)", line: "var(--border-2)", text: "var(--text-2)" },
  warning: { tint: "var(--warning-tint)", line: "var(--warning-line)", text: "var(--warning-text)" },
  danger: { tint: "var(--danger-tint)", line: "var(--danger-line)", text: "var(--danger-text)" },
  info: { tint: "var(--primary-subtle)", line: "var(--primary-border)", text: "var(--text-0)" },
  band: { tint: "var(--primary-subtle)", line: "var(--primary-border)", text: "var(--text-0)" },
  vip: { tint: "var(--warning-tint)", line: "var(--warning-line)", text: "var(--warning-text)" },
  damagelog: { tint: "var(--danger-tint)", line: "var(--danger-line)", text: "var(--danger-text)" },
};
