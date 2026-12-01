import { supabase } from "@/lib/supabase/client";
import type {
  AuditLogItem,
  BookingItem,
  BookingRoomItem,
  GuestItem,
  PaymentItem,
  RoomItem,
  StaffMember,
} from "@/types/pms";
import type { DotTone } from "@/components/ui/StatusPill";

export interface BookingWithDetails
  extends Omit<BookingItem, "guest" | "room"> {
  guest?: GuestItem | null;
  room?: RoomItem | null;
}

export interface RoomDisplayState {
  badgeLabel: string;
  dotTone: DotTone;
  subtitle: string;
  accentLeft?: "vip" | "warning" | "danger";
  categoryGroup: "band" | "bosh" | "tozalash" | "vip" | "tamir";
  activeBooking: BookingWithDetails | null;
  upcomingBooking: BookingWithDetails | null;
  housekeeper: StaffMember | null;
}

const UZ_MONTHS_FULL = [
  "Yanvar",
  "Fevral",
  "Mart",
  "Aprel",
  "May",
  "Iyun",
  "Iyul",
  "Avgust",
  "Sentyabr",
  "Oktyabr",
  "Noyabr",
  "Dekabr",
];

const UZ_WEEKDAYS = [
  "Yakshanba",
  "Dushanba",
  "Seshanba",
  "Chorshanba",
  "Payshanba",
  "Juma",
  "Shanba",
];

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseLocalDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDaysIso(iso: string, days: number): string {
  const d = parseLocalDate(iso);
  d.setDate(d.getDate() + days);
  return toIsoDate(d);
}

export function diffDaysIso(aIso: string, bIso: string): number {
  const a = parseLocalDate(aIso);
  const b = parseLocalDate(bIso);
  return Math.round((a.getTime() - b.getTime()) / (1000 * 60 * 60 * 24));
}

export function getUzWeekday(iso: string): string {
  return UZ_WEEKDAYS[parseLocalDate(iso).getDay()] ?? "";
}

export function getDayNumber(iso: string): number {
  return parseLocalDate(iso).getDate();
}

export function formatUzMonthRange(startIso: string, endIso: string): string {
  const s = parseLocalDate(startIso);
  const e = parseLocalDate(endIso);
  const sMonth = UZ_MONTHS_FULL[s.getMonth()];
  const eMonth = UZ_MONTHS_FULL[e.getMonth()];
  if (s.getFullYear() === e.getFullYear() && s.getMonth() === e.getMonth()) {
    return `${s.getDate()} - ${e.getDate()} ${eMonth} ${e.getFullYear()}`;
  }
  if (s.getFullYear() === e.getFullYear()) {
    return `${s.getDate()} ${sMonth} - ${e.getDate()} ${eMonth} ${e.getFullYear()}`;
  }
  return `${s.getDate()} ${sMonth} ${s.getFullYear()} - ${e.getDate()} ${eMonth} ${e.getFullYear()}`;
}

export function formatTimeHHMM(isoTimestamp: string): string {
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) return "--:--";
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function computeRoomDisplayState(
  room: RoomItem,
  bookings: BookingWithDetails[],
  staffById: Map<string, StaffMember>
): RoomDisplayState {
  const roomBookings = bookings.filter(
    (b) => b.room_id === room.id && b.status !== "bekor_qilingan" && b.status !== "chiqgan"
  );
  const activeBooking = roomBookings.find((b) => b.status === "joylashgan") ?? null;
  const upcomingBooking =
    roomBookings.find(
      (b) => b.status === "kutilmoqda" || b.status === "tasdiqlash_kutilmoqda"
    ) ?? null;

  const housekeeper = room.assigned_housekeeper_id
    ? staffById.get(room.assigned_housekeeper_id) ?? null
    : null;

  if (room.operational_status === "tamirda") {
    return {
      badgeLabel: "Ta'mirda",
      dotTone: "danger",
      subtitle: "Texnik xizmatda",
      accentLeft: "danger",
      categoryGroup: "tamir",
      activeBooking,
      upcomingBooking,
      housekeeper,
    };
  }

  if (room.operational_status === "yopilgan") {
    return {
      badgeLabel: "Yopilgan",
      dotTone: "bosh",
      subtitle: "Vaqtincha yopiq",
      accentLeft: "danger",
      categoryGroup: "tamir",
      activeBooking,
      upcomingBooking,
      housekeeper,
    };
  }

  if (activeBooking) {
    const guestVip = Boolean(activeBooking.guest?.is_vip || room.is_vip);
    return {
      badgeLabel: guestVip ? "VIP" : "Band",
      dotTone: guestVip ? "vip" : "band",
      subtitle: activeBooking.guest?.full_name ?? "Mehmon",
      accentLeft: guestVip ? "vip" : undefined,
      categoryGroup: "band",
      activeBooking,
      upcomingBooking,
      housekeeper,
    };
  }

  if (room.cleaning_status === "zarar") {
    return {
      badgeLabel: "Zarar",
      dotTone: "danger",
      subtitle: housekeeper ? housekeeper.full_name.split(" ")[0] : "Nazorat zarur",
      accentLeft: "danger",
      categoryGroup: "tozalash",
      activeBooking,
      upcomingBooking,
      housekeeper,
    };
  }

  if (room.cleaning_status === "tozalanmoqda") {
    return {
      badgeLabel: "Tozalanmoqda",
      dotTone: "warning",
      subtitle: housekeeper ? housekeeper.full_name.split(" ")[0] : "Tozalanmoqda",
      accentLeft: "warning",
      categoryGroup: "tozalash",
      activeBooking,
      upcomingBooking,
      housekeeper,
    };
  }

  if (room.cleaning_status === "tekshiruv") {
    return {
      badgeLabel: "Tekshiruv",
      dotTone: "warning",
      subtitle: upcomingBooking?.guest?.full_name ?? "Nazoratda",
      accentLeft: "warning",
      categoryGroup: "tozalash",
      activeBooking,
      upcomingBooking,
      housekeeper,
    };
  }

  if (upcomingBooking) {
    return {
      badgeLabel:
        upcomingBooking.status === "tasdiqlash_kutilmoqda" ? "Veb-bron" : "Kutilmoqda",
      dotTone:
        "warning",
      subtitle: upcomingBooking.guest?.full_name ?? "Kutilmoqda",
      accentLeft: room.is_vip ? "vip" : undefined,
      categoryGroup: room.is_vip ? "vip" : "bosh",
      activeBooking,
      upcomingBooking,
      housekeeper,
    };
  }

  return {
    badgeLabel: room.is_vip ? "VIP Bo'sh" : "Bo'sh",
    dotTone: room.is_vip ? "vip" : "bosh",
    subtitle: "Tayyor",
    accentLeft: room.is_vip ? "vip" : undefined,
    categoryGroup: room.is_vip ? "vip" : "bosh",
    activeBooking,
    upcomingBooking,
    housekeeper,
  };
}

export interface DashboardBundle {
  rooms: RoomItem[];
  bookings: BookingWithDetails[];
  bookingRooms?: BookingRoomItem[];
  payments: PaymentItem[];
  auditLogs: AuditLogItem[];
  staff: StaffMember[];
}

const ROOM_COLS =
  "id, room_number, floor, category, base_price, capacity, is_vip, operational_status, cleaning_status, assigned_housekeeper_id, is_sample";

const BOOKING_WITH_RELATIONS_COLS =
  "id, booking_code, guest_id, room_id, check_in_date, check_out_date, board_type, source, status, total_amount, paid_amount, notes, created_at, guest:guests(id, full_name, phone, passport_serial, is_vip, notes, created_at), room:rooms(id, room_number, floor, category, base_price, capacity, is_vip, operational_status, cleaning_status, assigned_housekeeper_id, is_sample)";

export async function fetchDashboardBundle(): Promise<DashboardBundle> {
  const [roomsRes, bookingsRes, paymentsRes, auditRes, staffRes] = await Promise.all([
    supabase
      .from("rooms")
      .select(ROOM_COLS)
      .order("room_number", { ascending: true }),
    supabase
      .from("bookings")
      .select(BOOKING_WITH_RELATIONS_COLS)
      .neq("status", "bekor_qilingan")
      .order("check_in_date", { ascending: true }),
    supabase
      .from("payments")
      .select("id, tx_code, receipt_code, booking_id, direction, payment_method, cash_part, card_part, amount, description, status, created_at")
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("audit_logs")
      .select("id, actor_name, actor_role, category, action, details, created_at")
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("staff")
      .select("id, login, full_name, role, is_active, must_change_password, created_at")
      .order("full_name", { ascending: true }),
  ]);

  if (roomsRes.error) throw new Error(roomsRes.error.message);
  if (bookingsRes.error) throw new Error(bookingsRes.error.message);
  if (paymentsRes.error) throw new Error(paymentsRes.error.message);
  if (auditRes.error) throw new Error(auditRes.error.message);
  if (staffRes.error) throw new Error(staffRes.error.message);

  return {
    rooms: (roomsRes.data ?? []) as RoomItem[],
    bookings: (bookingsRes.data ?? []) as unknown as BookingWithDetails[],
    payments: (paymentsRes.data ?? []) as PaymentItem[],
    auditLogs: (auditRes.data ?? []) as AuditLogItem[],
    staff: ((staffRes.data ?? []) as Omit<StaffMember, "base_salary" | "work_days">[]).map(
      (s) => ({ ...s, base_salary: 0, work_days: 0 })
    ) as StaffMember[],
  };
}

export async function fetchTaqvimBundle(): Promise<DashboardBundle> {
  const [roomsRes, bookingsRes, bookingRoomsRes] = await Promise.all([
    supabase
      .from("rooms")
      .select(ROOM_COLS)
      .order("room_number", { ascending: true }),
    supabase
      .from("bookings")
      .select(BOOKING_WITH_RELATIONS_COLS)
      .neq("status", "bekor_qilingan")
      .order("check_in_date", { ascending: true }),
    supabase
      .from("booking_rooms")
      .select("*")
      .neq("status", "bekor_qilingan"),
  ]);

  if (roomsRes.error) throw new Error(roomsRes.error.message);
  if (bookingsRes.error) throw new Error(bookingsRes.error.message);

  return {
    rooms: (roomsRes.data ?? []) as RoomItem[],
    bookings: (bookingsRes.data ?? []) as unknown as BookingWithDetails[],
    bookingRooms: (bookingRoomsRes.data ?? []) as BookingRoomItem[],
    payments: [],
    auditLogs: [],
    staff: [],
  };
}

export async function fetchRoomsBundle(): Promise<DashboardBundle> {
  const [roomsRes, bookingsRes, staffRes] = await Promise.all([
    supabase
      .from("rooms")
      .select(ROOM_COLS)
      .order("room_number", { ascending: true }),
    supabase
      .from("bookings")
      .select(BOOKING_WITH_RELATIONS_COLS)
      .eq("status", "joylashgan"),
    supabase
      .from("staff")
      .select("id, login, full_name, role, is_active, must_change_password, created_at")
      .eq("role", "xona_xizmatchisi")
      .eq("is_active", true)
      .order("full_name", { ascending: true }),
  ]);

  if (roomsRes.error) throw new Error(roomsRes.error.message);
  if (bookingsRes.error) throw new Error(bookingsRes.error.message);
  if (staffRes.error) throw new Error(staffRes.error.message);

  return {
    rooms: (roomsRes.data ?? []) as RoomItem[],
    bookings: (bookingsRes.data ?? []) as unknown as BookingWithDetails[],
    payments: [],
    auditLogs: [],
    staff: ((staffRes.data ?? []) as Omit<StaffMember, "base_salary" | "work_days">[]).map(
      (s) => ({ ...s, base_salary: 0, work_days: 0 })
    ) as StaffMember[],
  };
}

export async function writeAuditLog(entry: {
  actor_name: string;
  actor_role: string;
  category: string;
  action: string;
  details?: string | null;
}) {
  const { error } = await supabase.from("audit_logs").insert({
    actor_name: entry.actor_name,
    actor_role: entry.actor_role,
    category: entry.category,
    action: entry.action,
    details: entry.details ?? null,
  });
  return { error };
}
