import { supabase } from "@/lib/supabase/client";
import { limitNoteLength } from "@/lib/validation";
import type {
  BoardType,
  BookingItem,
  BookingRoomItem,
  BookingStatus,
  GuestItem,
  RoomCleaningStatus,
  RoomItem,
} from "@/types/pms";

export interface EnrichedBooking extends BookingItem {
  guest: GuestItem;
  room: RoomItem;
}

export function getTashkentTodayISO(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tashkent",
  }).format(new Date());
}

export function addDaysISO(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function diffNights(checkIn: string, checkOut: string): number {
  const [y1, m1, d1] = checkIn.split("-").map(Number);
  const [y2, m2, d2] = checkOut.split("-").map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return 0;
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / 86_400_000);
}

export function datesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  return startA < endB && endA > startB;
}

const ACTIVE_STAY_STATUSES: BookingStatus[] = ["kutilmoqda", "joylashgan"];

/**
 * Berilgan sanalarda band xonalar: `bookings.room_id` (asosiy xona) VA
 * `booking_rooms` (ko'p xonali bronning qo'shimcha xonalari) birga hisoblanadi.
 * Avval faqat `bookings.room_id` ga qaralgani uchun 2-/3-xonalar "bo'sh" ko'rinardi.
 */
export function computeBusyRoomIds(
  bookings: Pick<BookingItem, "id" | "room_id" | "status" | "check_in_date" | "check_out_date">[],
  bookingRooms: Pick<
    BookingRoomItem,
    "booking_id" | "room_id" | "status" | "check_in_date" | "check_out_date"
  >[],
  checkIn: string,
  checkOut: string,
  excludeBookingId?: string | null
): Set<string> {
  const busy = new Set<string>();
  if (!checkIn || !checkOut || checkOut <= checkIn) return busy;
  for (const b of bookings) {
    if (excludeBookingId && b.id === excludeBookingId) continue;
    if (!ACTIVE_STAY_STATUSES.includes(b.status)) continue;
    if (datesOverlap(checkIn, checkOut, b.check_in_date, b.check_out_date)) {
      busy.add(b.room_id);
    }
  }
  for (const br of bookingRooms) {
    if (excludeBookingId && br.booking_id === excludeBookingId) continue;
    if (!ACTIVE_STAY_STATUSES.includes(br.status)) continue;
    if (datesOverlap(checkIn, checkOut, br.check_in_date, br.check_out_date)) {
      busy.add(br.room_id);
    }
  }
  return busy;
}

export const BOARD_SHORT_LABELS: Record<BoardType, string> = {
  RO: "RO (Faqat xona)",
  BB: "BB (Nonushta)",
  HB: "HB (Yarim)",
  FB: "FB (To'liq)",
};

export const BOARD_BUTTON_LABELS: Record<BoardType, string> = {
  RO: "RO (Faqat)",
  BB: "BB (Nonushta)",
  HB: "HB (Yarim)",
  FB: "FB (To'liq)",
};

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  tasdiqlash_kutilmoqda: "Tasdiqlash kutilmoqda",
  kutilmoqda: "Kutilmoqda",
  joylashgan: "Joylashgan",
  chiqgan: "Chiqib ketgan",
  bekor_qilingan: "Bekor qilingan",
};

export const CLEANING_STATUS_LABELS: Record<RoomCleaningStatus, string> = {
  toza: "Toza",
  tozalanmoqda: "Tozalanmoqda",
  tekshiruv: "Tekshiruvda",
  zarar: "Zarar qayd etilgan",
};

export function generateBookingCode(prefix = "BR"): string {
  const num = Math.floor(3000 + Math.random() * 6999);
  const suffix = Date.now().toString().slice(-2);
  return `${prefix}-${num}${suffix}`.slice(0, 12);
}

export function generatePaymentCodes(): { txCode: string; receiptCode: string } {
  const stamp = Date.now().toString().slice(-5);
  const rnd = Math.floor(10 + Math.random() * 89);
  return {
    txCode: `TX-${stamp}${rnd}`,
    receiptCode: `CH-${stamp}${rnd}`,
  };
}

/** Atomik (DB sequence) bron kodi; RPC ishlamasa vaqtga asoslangan zaxira kod */
export async function nextBookingCode(prefix = "BR"): Promise<string> {
  const { data, error } = await supabase.rpc("next_booking_code", {
    p_prefix: prefix,
  });
  if (!error && typeof data === "string" && data) return data;
  return generateBookingCode(prefix);
}

/** Atomik (DB sequence) tranzaksiya va chek kodlari */
export async function nextPaymentCodes(): Promise<{
  txCode: string;
  receiptCode: string;
}> {
  const { data, error } = await supabase.rpc("next_payment_codes");
  const row = Array.isArray(data) ? data[0] : null;
  if (!error && row?.tx_code && row?.receipt_code) {
    return { txCode: row.tx_code, receiptCode: row.receipt_code };
  }
  return generatePaymentCodes();
}

export function isOverlapConflictError(error: {
  code?: string;
  message?: string;
  details?: string;
} | null): boolean {
  if (!error) return false;
  const combined = `${error.code ?? ""} ${error.message ?? ""} ${error.details ?? ""}`;
  return (
    error.code === "23P01" ||
    combined.includes("bookings_no_room_overlap") ||
    combined.includes("exclusion constraint")
  );
}

export async function resolveStaffUuidByLogin(
  login: string
): Promise<string | null> {
  const { data } = await supabase
    .from("staff")
    .select("id")
    .eq("login", login)
    .maybeSingle();
  return data?.id ?? null;
}

export async function writeAuditLog(params: {
  actorName: string;
  actorRole: string;
  category: string;
  action: string;
  details?: string | null;
}): Promise<void> {
  await supabase.from("audit_logs").insert({
    actor_name: params.actorName,
    actor_role: params.actorRole,
    category: params.category,
    action: params.action,
    details: params.details ? limitNoteLength(params.details, 300) : null,
  });
}

export async function writeNotification(params: {
  title: string;
  message: string;
  category?: string;
  targetRole?: string;
  priority?: string;
  actionUrl?: string;
}): Promise<void> {
  await supabase.from("notifications").insert({
    title: params.title,
    message: limitNoteLength(params.message, 300),
    category: params.category || "veb_bron",
    target_role: params.targetRole ?? "resepsionist",
    priority: params.priority ?? "oddiy",
    action_url: params.actionUrl ?? "/bronlar",
    is_read: false,
  });
}

export function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "M";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
