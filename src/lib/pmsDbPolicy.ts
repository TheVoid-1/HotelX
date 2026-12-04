import type { StaffRole } from "@/types/pms";

/**
 * Brauzerdagi PMS komponentlari `/api/pms/db/*` orqali bazaga murojaat qiladi.
 * Server har so'rovda xodim sessiyasini tekshiradi va shu jadval bo'yicha
 * rolga ruxsat berilgan amallarnigina bajaradi.
 *
 * Ro'yxat PMS sahifalarining (`src/lib/pmsAccess.ts`) qaysi jadvalga qanday
 * murojaat qilishidan olingan. Ro'yxatda yo'q jadval yoki amal rad etiladi.
 * Yangi sahifa yoki amal qo'shilsa, shu jadvalni yangilang.
 */

export type DbOp = "read" | "insert" | "update" | "delete";

const A: StaffRole = "administrator";
const R: StaffRole = "resepsionist";
const XX: StaffRole = "xona_xizmatchisi";
const XZ: StaffRole = "xizmat_xodimi";
const ALL: StaffRole[] = [A, R, XX, XZ];

type TablePolicy = Partial<Record<DbOp, StaffRole[]>>;

export const PMS_TABLE_POLICY: Record<string, TablePolicy> = {
  archived_records: { read: [A], insert: [A], update: [A], delete: [A] },
  audit_logs: { read: [A, R], insert: ALL },
  booking_change_requests: { read: [A, R], update: [A, R] },
  booking_rooms: { read: [A, R], insert: [A, R], update: [A, R] },
  bookings: { read: [A, R, XX], insert: [A, R], update: [A, R, XX], delete: [A, R] },
  cleaning_inspections: { read: [A, R, XX], insert: [A, R, XX] },
  damage_catalog: { read: [A, R, XX], insert: [A], update: [A] },
  debt_permissions: { read: [A, R], insert: [A, R], update: [A, R] },
  guests: { read: [A, R], insert: [A, R], update: [A, R] },
  notifications: { read: ALL, insert: [A, R, XX], update: ALL, delete: [A, R] },
  payment_allocations: { read: [A, R], insert: [A, R], delete: [A, R] },
  payments: { read: [A, R], insert: [A, R] },
  refund_requests: { read: [A, R], insert: [A, R], update: [A, R] },
  rooms: { read: ALL, insert: [A, R], update: ALL },
  service_requests: { read: [A, R, XZ], update: [A, R, XZ] },
  service_tasks: { read: [A, R, XZ], insert: [A, R, XZ], update: [A, R, XZ] },
  services: { read: [A, R, XZ], insert: [A, R, XZ], update: [A, R, XZ] },
  site_content: { read: [A], update: [A] },
  // Xodimlar faqat o'qiladi; yozish /api/pms/staff orqali.
  staff: { read: ALL },
};

/** RPC funksiyalari va ular o'zgartiradigan jadvallar (jonli yangilanish uchun). */
export const PMS_RPC_POLICY: Record<string, { roles: StaffRole[]; touches: string[] }> = {
  next_booking_code: { roles: [A, R], touches: [] },
  next_payment_codes: { roles: [A, R], touches: [] },
  record_booking_payment: { roles: [A, R], touches: ["payments", "bookings", "audit_logs"] },
  execute_refund_payout: {
    roles: [A, R],
    touches: ["payments", "refund_requests", "bookings", "audit_logs"],
  },
  complete_service_request: {
    roles: [A, R, XZ],
    touches: ["service_requests", "service_tasks", "bookings", "audit_logs"],
  },
};

/**
 * Rolga jadvalni to'liq o'qish berilmagan, lekin boshqa jadvalga ulangan holda
 * (`bookings` -> `guests(id, full_name)`) faqat shu ustunlarni ko'rish mumkin.
 * Masalan xona xizmatchisi mehmon ismini ko'radi, pasport va telefonni emas.
 */
export const PMS_EMBED_COLUMNS: Record<string, Partial<Record<StaffRole, string[]>>> = {
  guests: { xona_xizmatchisi: ["id", "full_name"] },
};

/** `staff` jadvalidan brauzerga berilishi mumkin bo'lgan ustunlar. */
const STAFF_COLUMNS = [
  "id",
  "login",
  "full_name",
  "role",
  "is_active",
  "must_change_password",
  "created_at",
  "work_days",
  "phone",
  "telegram_username",
  "hired_at",
];
const STAFF_ADMIN_ONLY_COLUMNS = ["base_salary"];

export function staffColumnsFor(role: StaffRole): string[] {
  return role === A ? [...STAFF_COLUMNS, ...STAFF_ADMIN_ONLY_COLUMNS] : STAFF_COLUMNS;
}

export function canAccessTable(role: StaffRole, table: string, op: DbOp): boolean {
  const policy = PMS_TABLE_POLICY[table];
  return Boolean(policy?.[op]?.includes(role));
}

export function readableTables(role: StaffRole): string[] {
  return Object.keys(PMS_TABLE_POLICY).filter((t) => canAccessTable(role, t, "read"));
}
