export type StaffRole =
  | "administrator"
  | "resepsionist"
  | "xona_xizmatchisi"
  | "xizmat_xodimi";

export type BoardType = "RO" | "BB" | "HB" | "FB";
export type BookingSource = "resepsion" | "veb_onlayn";
export type BookingStatus =
  | "tasdiqlash_kutilmoqda"
  | "kutilmoqda"
  | "joylashgan"
  | "chiqgan"
  | "bekor_qilingan";

export type RoomOperationalStatus = "faol" | "tamirda" | "yopilgan";
export type RoomCleaningStatus = "toza" | "tozalanmoqda" | "tekshiruv" | "zarar";

export type PaymentDirection = "kirim" | "chiqim";
export type PaymentMethod = "naqd" | "karta" | "aralash";
export type PaymentStatus = "muvaffaqiyatli" | "qaytarildi" | "tasdiqlangan";

export interface StaffMember {
  id: string;
  login: string;
  full_name: string;
  role: StaffRole;
  /** @deprecated Smenasiz tizim. Ustun faqat eski so'rovlar sinmasligi uchun qoldirilgan. */
  shift_label?: string | null;
  base_salary: number;
  /** Oylik reja ish kunlari normasi (planned_work_days), standart 26 */
  work_days: number;
  is_active: boolean;
  must_change_password: boolean;
  created_at: string;
  phone?: string | null;
  telegram_username?: string | null;
  hired_at?: string | null;
}

export interface RoomItem {
  id: string;
  room_number: string;
  floor: number;
  category: string;
  base_price: number;
  capacity: number;
  is_vip: boolean;
  operational_status: RoomOperationalStatus;
  cleaning_status: RoomCleaningStatus;
  assigned_housekeeper_id: string | null;
  is_sample: boolean;
}

export interface GuestItem {
  id: string;
  full_name: string;
  phone: string;
  passport_serial: string | null;
  is_vip: boolean;
  notes: string | null;
  created_at: string;
}

export interface BookingItem {
  id: string;
  booking_code: string;
  guest_id: string;
  room_id: string;
  check_in_date: string;
  check_out_date: string;
  board_type: BoardType;
  source: BookingSource;
  status: BookingStatus;
  total_amount: number;
  paid_amount: number;
  notes: string | null;
  created_at: string;
  guest?: GuestItem;
  room?: RoomItem;
}

export interface PaymentItem {
  id: string;
  tx_code: string;
  receipt_code: string;
  booking_id: string | null;
  direction: PaymentDirection;
  payment_method: PaymentMethod;
  cash_part: number;
  card_part: number;
  amount: number;
  description: string;
  status: PaymentStatus;
  created_at: string;
}

export interface ServiceItem {
  id: string;
  name: string;
  category: string;
  price: number;
  show_on_public_site: boolean;
  is_active: boolean;
}

export interface DamageCatalogItem {
  id: string;
  item_name: string;
  fixed_price: number;
  is_active: boolean;
}

export type NotificationPriority = "oddiy" | "muhim" | "shoshilinch";

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  category: string;
  target_role: string;
  priority: NotificationPriority;
  action_url: string | null;
  is_read: boolean;
  is_resolved: boolean;
  resolved_at: string | null;
  resolved_by: string | null;
  created_at: string;
}

export interface AuditLogItem {
  id: string;
  actor_name: string;
  actor_role: string;
  category: string;
  action: string;
  details: string | null;
  created_at: string;
}

export interface BookingRoomItem {
  id: string;
  booking_id: string;
  room_id: string;
  guest_name: string | null;
  guest_phone: string | null;
  customer_account_id: string | null;
  check_in_date: string;
  check_out_date: string;
  nightly_rate: number;
  agreed_rate: number | null;
  status: BookingStatus;
  allocated_advance: number;
  consumed_amount: number;
  settled_at: string | null;
  cancellation_reason: string | null;
  created_at: string;
  room?: RoomItem;
}

export interface PaymentAllocationItem {
  id: string;
  payment_id: string;
  booking_id: string;
  booking_room_id: string;
  amount: number;
  created_by: string | null;
  created_at: string;
}

export type ServiceRequestStatus =
  | "yangi"
  | "tasdiqlangan"
  | "bajarildi"
  | "rad_etilgan"
  | "bekor_qilingan";

export type PriceConsentStatus =
  | "kerak_emas"
  | "kutilmoqda"
  | "rozilik_berildi"
  | "rad_etildi";

export interface ServiceRequestItem {
  id: string;
  booking_id: string;
  booking_room_id: string | null;
  service_id: string;
  customer_id: string | null;
  service_name_snapshot: string;
  unit_price_snapshot: number;
  quantity: number;
  requested_date: string | null;
  requested_time: string | null;
  guest_note: string | null;
  proposed_price: number | null;
  price_consent_status: PriceConsentStatus;
  status: ServiceRequestStatus;
  rejection_reason: string | null;
  staff_reply: string | null;
  charge_recorded: boolean;
  reviewed_by: string | null;
  completed_by: string | null;
  created_at: string;
  updated_at: string;
}

export type RefundRequestStatus =
  | "kutilmoqda"
  | "tasdiqlangan"
  | "rad_etilgan"
  | "tolandi";

export interface RefundRequestItem {
  id: string;
  booking_id: string;
  booking_room_id: string | null;
  requested_amount: number;
  approved_amount: number | null;
  reason: string;
  status: RefundRequestStatus;
  requested_by: string | null;
  reviewed_by: string | null;
  review_note: string | null;
  reviewed_at: string | null;
  payout_method: PaymentMethod | null;
  payout_by: string | null;
  payout_at: string | null;
  payment_id: string | null;
  created_at: string;
}

export type DebtPermissionStatus =
  | "kutilmoqda"
  | "tasdiqlangan"
  | "rad_etilgan"
  | "yopildi";

export interface DebtPermissionItem {
  id: string;
  booking_id: string;
  booking_room_id: string | null;
  debt_amount: number;
  reason: string;
  agreed_repayment_date: string | null;
  status: DebtPermissionStatus;
  requested_by: string | null;
  approved_by: string | null;
  decision_note: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface BookingChangeRequestItem {
  id: string;
  booking_id: string;
  booking_room_id: string | null;
  customer_id: string | null;
  request_type: "sana_ozgartirish" | "bekor_qilish";
  desired_check_in: string | null;
  desired_check_out: string | null;
  reason: string;
  status: "kutilmoqda" | "tasdiqlangan" | "rad_etilgan";
  staff_reply: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface SiteContentItem {
  id: string;
  section_key: string;
  title_uz: string;
  title_ru: string;
  content_uz: Record<string, unknown>;
  content_ru: Record<string, unknown>;
  is_published: boolean;
  updated_by: string | null;
  updated_at: string;
}

export interface CustomerAccountItem {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  email_verified: boolean;
  must_change_password: boolean;
  is_blocked: boolean;
  guest_id: string | null;
  created_at: string;
}

export type AttendanceStatus =
  | "keldi"
  | "kechikdi"
  | "kelmadi"
  | "sababli"
  | "tatil"
  | "dam_olish";

export interface StaffAttendanceItem {
  id: string;
  staff_id: string;
  work_date: string;
  status: AttendanceStatus;
  check_in_at: string | null;
  check_out_at: string | null;
  late_minutes: number;
  note: string | null;
  marked_by: string | null;
  created_at: string;
  updated_at: string;
}

export type LeaveType = "tatil" | "kasallik" | "shaxsiy";
export type ReviewStatus = "kutilmoqda" | "tasdiqlangan" | "rad_etildi";

export interface StaffLeaveRequestItem {
  id: string;
  staff_id: string;
  start_date: string;
  end_date: string;
  leave_type: LeaveType;
  reason: string;
  status: ReviewStatus;
  reviewed_by: string | null;
  review_note: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export type PayrollAdjustmentType = "bonus" | "jarima" | "avans";

export interface PayrollAdjustmentItem {
  id: string;
  staff_id: string;
  adjustment_type: PayrollAdjustmentType;
  amount: number;
  reason: string;
  notify_staff: boolean;
  approved_by: string | null;
  requested_by: string | null;
  period_month: string;
  status: ReviewStatus;
  created_at: string;
}

export interface PayrollPayoutItem {
  id: string;
  staff_id: string;
  period_month: string;
  payout_type: "avans" | "oylik";
  amount: number;
  payment_id: string | null;
  paid_by: string | null;
  note: string | null;
  created_at: string;
}

export type ServiceTaskStatus = "yangi" | "jarayonda" | "bajarildi" | "bekor_qilingan";

export interface ServiceTaskRecord {
  id: string;
  title: string;
  description: string | null;
  room_id: string | null;
  booking_id: string | null;
  service_request_id: string | null;
  assigned_to: string | null;
  created_by: string | null;
  priority: NotificationPriority;
  status: ServiceTaskStatus;
  due_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  keldi: "Keldi",
  kechikdi: "Kechikdi",
  kelmadi: "Kelmadi",
  sababli: "Sababli",
  tatil: "Ta'til",
  dam_olish: "Dam olish",
};

export const ROLE_LABELS: Record<StaffRole, string> = {
  administrator: "Administrator",
  resepsionist: "Resepsionist",
  xona_xizmatchisi: "Xona Xizmatchisi",
  xizmat_xodimi: "Xizmat Xodimi",
};

export const BOARD_LABELS: Record<BoardType, string> = {
  RO: "Faqat xona (RO)",
  BB: "Nonushta (BB)",
  HB: "Yarim pansion (HB)",
  FB: "To'liq pansion (FB)",
};
