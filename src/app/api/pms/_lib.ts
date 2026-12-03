import { randomInt } from "node:crypto";
import { getSupabaseServer } from "@/lib/supabase/server";
import type { VerifiedStaffProfile } from "../staff-auth/_lib";

export {
  requireStaff,
  jsonError,
  revokeAllStaffSessions,
  invalidateStaffSessionCache,
} from "../staff-auth/_lib";
export type { StaffRoleName, VerifiedStaffProfile } from "../staff-auth/_lib";

/** Brauzerga qaytariladigan xodim ustunlari (parol xeshi va sessiya ma'lumotlarisiz) */
export const STAFF_PUBLIC_COLUMNS =
  "id, login, full_name, role, base_salary, work_days, is_active, must_change_password, created_at, phone, telegram_username, hired_at";

export const ROLE_LABELS_UZ: Record<string, string> = {
  administrator: "Administrator",
  resepsionist: "Resepsionist",
  xona_xizmatchisi: "Xona Xizmatchisi",
  xizmat_xodimi: "Xizmat Xodimi",
};

/** Kriptografik tasodifiy vaqtinchalik parol: HX-XXXX-XXXX (harf+raqam) */
export function generateTempPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const pick = (n: number) =>
    Array.from({ length: n }, () => chars[randomInt(chars.length)]).join("");
  // Kamida bitta raqam kafolati
  return `HX-${pick(4)}-${pick(3)}${randomInt(10)}`;
}

export async function writeServerAudit(
  actor: Pick<VerifiedStaffProfile, "full_name" | "role">,
  category: string,
  action: string,
  details?: string | null
) {
  const supabase = getSupabaseServer();
  await supabase.from("audit_logs").insert({
    actor_name: actor.full_name,
    actor_role: ROLE_LABELS_UZ[actor.role] ?? actor.role,
    category,
    action: action.slice(0, 200),
    details: details ? details.slice(0, 300) : null,
  });
}

export async function writeServerNotification(params: {
  title: string;
  message: string;
  category: string;
  targetRole?: string;
  priority?: "oddiy" | "muhim" | "shoshilinch";
  actionUrl?: string;
}) {
  const supabase = getSupabaseServer();
  await supabase.from("notifications").insert({
    title: params.title.slice(0, 120),
    message: params.message.slice(0, 300),
    category: params.category,
    target_role: params.targetRole ?? "administrator",
    priority: params.priority ?? "oddiy",
    action_url: params.actionUrl ?? null,
    is_read: false,
  });
}

export function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

/** "YYYY-MM-DD" haqiqiy kalendar sanasimi (2026-02-31 kabi sanalarni rad etadi) */
export function isRealIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
  );
}

export function isPeriodMonth(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function tashkentTodayIso(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(
    new Date()
  );
}

export async function readJson<T>(req: Request): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}
