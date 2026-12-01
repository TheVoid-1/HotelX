"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Check, CreditCard, Plus, Trash2 } from "lucide-react";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { StatusPill } from "@/components/ui/StatusPill";
import { formatSom, formatShortUzDate } from "@/lib/format";
import { limitNoteLength, sanitizePositiveAmount } from "@/lib/validation";
import type {
  BookingItem,
  PaymentMethod,
  ServiceItem,
} from "@/types/pms";

export interface BookingWithRelations extends BookingItem {
  guest?: {
    id: string;
    full_name: string;
    phone: string;
    passport_serial: string | null;
    is_vip: boolean;
    notes: string | null;
    created_at: string;
  };
  room?: {
    id: string;
    room_number: string;
    floor: number;
    category: string;
    base_price: number;
    capacity: number;
    is_vip: boolean;
    operational_status: "faol" | "tamirda" | "yopilgan";
    cleaning_status: "toza" | "tozalanmoqda" | "tekshiruv" | "zarar";
    assigned_housekeeper_id: string | null;
    is_sample: boolean;
  };
}

export interface CleaningDamageInfo {
  id: string;
  booking_id: string | null;
  room_id: string;
  damage_amount: number;
  minibar_note: string | null;
}

export interface AddedFolioService {
  uid: string;
  serviceId: string;
  name: string;
  price: number;
}

export interface FolioPaymentSubmit {
  booking: BookingWithRelations;
  paymentMethod: PaymentMethod;
  cashPart: number;
  cardPart: number;
  amount: number;
  addedServices: AddedFolioService[];
  note: string;
}

interface FolioPaymentPanelProps {
  bookings: BookingWithRelations[];
  services: ServiceItem[];
  damages: CleaningDamageInfo[];
  selectedBookingId: string;
  onSelectBooking: (bookingId: string) => void;
  submitting: boolean;
  onSubmitPayment: (payload: FolioPaymentSubmit) => Promise<void>;
  onOpenDebtTab?: (bookingId: string) => void;
  onOpenRefundTab?: (bookingId: string) => void;
}

function getNightsCount(checkIn: string, checkOut: string): number {
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 1;
  const diff = Math.round(
    (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)
  );
  return Math.max(1, diff);
}

export function FolioPaymentPanel({
  bookings,
  services,
  damages,
  selectedBookingId,
  onSelectBooking,
  submitting,
  onSubmitPayment,
  onOpenDebtTab,
  onOpenRefundTab,
}: FolioPaymentPanelProps) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("karta");
  const [singleAmount, setSingleAmount] = useState<number>(0);
  const [cashPart, setCashPart] = useState<number>(0);
  const [cardPart, setCardPart] = useState<number>(0);
  const [addedServices, setAddedServices] = useState<AddedFolioService[]>([]);
  const [selectedServiceToAdd, setSelectedServiceToAdd] = useState<string>("");
  const [note, setNote] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const activeBooking = useMemo(
    () => bookings.find((b) => b.id === selectedBookingId) ?? bookings[0] ?? null,
    [bookings, selectedBookingId]
  );

  const extraServicesSum = useMemo(
    () => addedServices.reduce((sum, item) => sum + item.price, 0),
    [addedServices]
  );

  // Zararlar faqat shu bronga bog'langan bo'lsa ko'rsatiladi. Ular Tozalash
  // bo'limida allaqachon `total_amount` ga qo'shilgan: bu yerda faqat ma'lumot.
  const roomDamages = useMemo(() => {
    if (!activeBooking) return [];
    return damages.filter(
      (d) => d.damage_amount > 0 && d.booking_id === activeBooking.id
    );
  }, [activeBooking, damages]);

  const damageTotal = useMemo(
    () => roomDamages.reduce((sum, d) => sum + d.damage_amount, 0),
    [roomDamages]
  );

  // total_amount zararlarni o'z ichiga oladi (ikki marta qo'shilmaydi)
  const totalBill = activeBooking
    ? activeBooking.total_amount + extraServicesSum
    : 0;
  const paidAmount = activeBooking ? activeBooking.paid_amount : 0;
  const remainingDue = Math.max(0, totalBill - paidAmount);

  useEffect(() => {
    setAddedServices([]);
    setNote("");
    setError(null);
  }, [selectedBookingId]);

  useEffect(() => {
    setSingleAmount(remainingDue);
    if (remainingDue > 0) {
      const halfCash = Math.round(remainingDue / 2);
      setCashPart(halfCash);
      setCardPart(remainingDue - halfCash);
    } else {
      setCashPart(0);
      setCardPart(0);
    }
  }, [remainingDue]);

  const handleAddService = () => {
    if (!selectedServiceToAdd) return;
    const svc = services.find((s) => s.id === selectedServiceToAdd);
    if (!svc) return;
    setAddedServices((prev) => [
      ...prev,
      {
        uid: `${svc.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        serviceId: svc.id,
        name: svc.name,
        price: svc.price,
      },
    ]);
    setSelectedServiceToAdd("");
  };

  const handleRemoveService = (uid: string) => {
    setAddedServices((prev) => prev.filter((item) => item.uid !== uid));
  };

  const enteredAmount =
    paymentMethod === "aralash" ? cashPart + cardPart : singleAmount;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!activeBooking) return;
    if (enteredAmount <= 0) {
      setError("Qabul qilinayotgan summa 0 dan katta bo'lishi kerak.");
      return;
    }
    if (paymentMethod === "aralash" && (cashPart <= 0 || cardPart <= 0)) {
      setError(
        "Aralash to'lovda naqd va karta qismlarining har biri 0 dan katta bo'lishi shart."
      );
      return;
    }
    if (activeBooking.status === "bekor_qilingan") {
      setError("Bekor qilingan bronga to'lov qabul qilinmaydi. Qaytarim bo'limidan foydalaning.");
      return;
    }
    if (remainingDue <= 0) {
      setError("Bu bron bo'yicha to'lanadigan qoldiq yo'q. Ortiqcha to'lov qabul qilinmaydi.");
      return;
    }
    if (enteredAmount > remainingDue) {
      setError(
        `Kiritilgan summa to'lanishi kerak bo'lgan qoldiqdan (${formatSom(remainingDue)}) oshmasligi kerak.`
      );
      return;
    }

    await onSubmitPayment({
      booking: activeBooking,
      paymentMethod,
      cashPart:
        paymentMethod === "naqd"
          ? singleAmount
          : paymentMethod === "aralash"
            ? cashPart
            : 0,
      cardPart:
        paymentMethod === "karta"
          ? singleAmount
          : paymentMethod === "aralash"
            ? cardPart
            : 0,
      amount: enteredAmount,
      addedServices,
      note: note.trim(),
    });

    setAddedServices([]);
    setNote("");
  };

  if (!activeBooking) {
    return (
      <div className="pms-panel p-5 flex flex-col items-center justify-center text-center min-h-[380px]">
        <div className="text-[13px] font-semibold" style={{ color: "var(--text-1)" }}>
          Faol hisob-kitob varaqalari topilmadi
        </div>
        <div className="text-[11.5px] mt-1" style={{ color: "var(--text-3)" }}>
          Yangi bron yaratilgach hisob-kitob varaqasi shu yerda ko&apos;rinadi.
        </div>
      </div>
    );
  }

  const nights = getNightsCount(
    activeBooking.check_in_date,
    activeBooking.check_out_date
  );
  const depositPercent =
    totalBill > 0 ? Math.min(100, Math.round((paidAmount / totalBill) * 100)) : 0;

  return (
    <form
      onSubmit={handleSubmit}
      className="pms-panel p-5 flex flex-col justify-between gap-4"
    >
      <div className="flex flex-col gap-3.5">
        {/* Header */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b"
          style={{ borderColor: "var(--border-1)" }}
        >
          <div className="flex items-center gap-2">
            <CreditCard size={16} style={{ color: "var(--text-1)" }} />
            <span
              className="text-[14px] font-bold"
              style={{ color: "var(--text-0)" }}
            >
              Hisob-kitob Varaqasi · To&apos;lov
            </span>
          </div>
          <StatusPill
            label={`${activeBooking.room?.room_number ?? "---"}-xona`}
            tone={remainingDue === 0 ? "success" : "warning"}
          />
        </div>

        {/* Booking Selector */}
        <div className="flex flex-col gap-1">
          <label
            className="text-[10px] font-semibold uppercase tracking-[0.06em]"
            style={{ color: "var(--text-3)" }}
          >
            Mehmon va Xona Tanlovi
          </label>
          <CustomSelect
            value={activeBooking.id}
            onChange={onSelectBooking}
            ariaLabel="Mehmon va xona tanlovi"
            className="w-full"
            options={bookings.map((b) => {
              const due = Math.max(0, b.total_amount - b.paid_amount);
              return {
                value: b.id,
                label: `${b.room?.room_number ?? "---"}-xona · ${b.guest?.full_name ?? "Mehmon"} (${b.booking_code})${due > 0 ? ` — Qoldiq: ${formatSom(due)}` : " — To'langan"}`,
              };
            })}
          />
        </div>

        {/* Guest Summary Card */}
        <div
          className="rounded-[6px] border px-3 py-2.5 flex flex-wrap items-center justify-between gap-2"
          style={{
            background: "var(--bg-card-inner)",
            borderColor: "var(--border-1)",
          }}
        >
          <div className="min-w-0">
            <div
              className="text-[12.5px] font-bold truncate"
              style={{ color: "var(--text-0)" }}
            >
              {activeBooking.guest?.full_name ?? "Noma'lum mehmon"}
            </div>
            <div
              className="text-[10px] mt-0.5 truncate"
              style={{
                color: "var(--text-3)",
                fontFamily: "var(--font-mono), monospace",
              }}
            >
              {activeBooking.booking_code} ·{" "}
              {activeBooking.room?.category ?? "Xona"} ·{" "}
              {formatShortUzDate(activeBooking.check_in_date)} -{" "}
              {formatShortUzDate(activeBooking.check_out_date)}
            </div>
          </div>
          <StatusPill
            label={
              remainingDue === 0
                ? "To'liq to'langan"
                : depositPercent > 0
                  ? `Depozit ${depositPercent}%`
                  : "To'lov kutilmoqda"
            }
            tone={
              remainingDue === 0
                ? "success"
                : depositPercent > 0
                  ? "warning"
                  : "info"
            }
          />
        </div>

        {/* Bill Box */}
        <div
          className="rounded-[6px] border px-3 py-2.5 flex flex-col gap-1"
          style={{
            background: "var(--bg-card-inner)",
            borderColor: "var(--border-1)",
          }}
        >
          <div
            className="text-[10px] font-semibold uppercase tracking-[0.06em] mb-1"
            style={{ color: "var(--text-3)" }}
          >
            Hisoblangan Xizmatlar:
          </div>

          <div
            className="flex items-center justify-between py-1.5 border-b border-dashed text-[11.5px]"
            style={{ borderColor: "var(--border-1)" }}
          >
            <span style={{ color: "var(--text-2)" }}>
              {nights} kecha turar joy ({activeBooking.board_type})
            </span>
            <strong style={{ color: "var(--text-0)" }}>
              {formatSom(activeBooking.total_amount)}
            </strong>
          </div>

          {addedServices.map((svc) => (
            <div
              key={svc.uid}
              className="flex items-center justify-between py-1.5 border-b border-dashed text-[11.5px] gap-2"
              style={{ borderColor: "var(--border-1)" }}
            >
              <span
                className="truncate flex items-center gap-1.5"
                style={{ color: "var(--text-2)" }}
              >
                <button
                  type="button"
                  onClick={() => handleRemoveService(svc.uid)}
                  className="hover:opacity-80 cursor-pointer"
                  style={{ color: "var(--danger-text)" }}
                  title="Olib tashlash"
                >
                  <Trash2 size={11} />
                </button>
                <span className="truncate">{svc.name}</span>
              </span>
              <strong className="shrink-0" style={{ color: "var(--text-0)" }}>
                {formatSom(svc.price)}
              </strong>
            </div>
          ))}

          {roomDamages.map((dmg) => (
            <div
              key={dmg.id}
              className="flex items-center justify-between py-1.5 border-b border-dashed text-[11.5px]"
              style={{ borderColor: "var(--border-1)" }}
            >
              <span style={{ color: "var(--danger-text)" }}>
                Zarar / mini-bar (jami summaga kiritilgan)
                {dmg.minibar_note ? ` (${dmg.minibar_note})` : ""}
              </span>
              <strong style={{ color: "var(--danger-text)" }}>
                {formatSom(dmg.damage_amount)}
              </strong>
            </div>
          ))}

          {/* Add Service Inline Picker */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5 py-1.5">
            <CustomSelect
              value={selectedServiceToAdd}
              onChange={setSelectedServiceToAdd}
              ariaLabel="Qo'shimcha xizmat tanlash"
              className="flex-1 min-w-0"
              triggerClassName="text-[11px] py-1.5"
              options={[
                { value: "", label: "+ Qo'shimcha xizmat / mini-bar qo'shish..." },
                ...services
                  .filter((s) => s.is_active)
                  .map((s) => ({
                    value: s.id,
                    label: `${s.name} — ${formatSom(s.price)}`,
                  })),
              ]}
            />
            <button
              type="button"
              onClick={handleAddService}
              disabled={!selectedServiceToAdd}
              className="px-2.5 py-1.5 rounded-[6px] border text-[11px] font-medium flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40 shrink-0"
              style={{
                background: "var(--bg-control)",
                borderColor: "var(--border-1)",
                color: "var(--text-0)",
              }}
            >
              <Plus size={12} />
              <span>Qo&apos;shish</span>
            </button>
          </div>

          <div
            className="flex items-center justify-between py-1.5 border-b border-dashed text-[11.5px]"
            style={{ borderColor: "var(--border-1)" }}
          >
            <span style={{ color: "var(--text-2)" }}>
              Kiritilgan depozit / to&apos;langan
            </span>
            <span
              className="font-semibold"
              style={{ color: "var(--success-text)" }}
            >
              -{formatSom(paidAmount)}
            </span>
          </div>

          <div
            className="flex items-center justify-between mt-1 pt-2 border-t"
            style={{ borderColor: "var(--border-1)" }}
          >
            <strong
              className="text-[12px]"
              style={{ color: "var(--text-0)" }}
            >
              To&apos;lanishi Kerak:
            </strong>
            <strong
              className="text-[16px]"
              style={{ color: "var(--text-0)" }}
            >
              {formatSom(remainingDue)}
            </strong>
          </div>
        </div>

        {/* 3 Payment Methods */}
        <div className="flex flex-col gap-1.5">
          <span
            className="text-[10px] font-semibold uppercase tracking-[0.06em]"
            style={{ color: "var(--text-3)" }}
          >
            To&apos;lov Usulini Tanlang:
          </span>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "naqd", label: "Naqd" },
                { id: "karta", label: "Karta" },
                { id: "aralash", label: "Aralash" },
              ] as const
            ).map((method) => {
              const active = paymentMethod === method.id;
              return (
                <button
                  key={method.id}
                  type="button"
                  onClick={() => {
                    setPaymentMethod(method.id);
                    setError(null);
                  }}
                  className="py-2 rounded-[6px] border text-[11.5px] transition-colors cursor-pointer"
                  style={{
                    background: active
                      ? "var(--primary-subtle)"
                      : "var(--bg-control)",
                    borderColor: active
                      ? "var(--primary-border)"
                      : "var(--border-1)",
                    color: active ? "var(--text-0)" : "var(--text-2)",
                    fontWeight: active ? 600 : 500,
                  }}
                >
                  {method.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Amount Input(s) */}
        {paymentMethod === "aralash" ? (
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1">
                <label
                  className="text-[10px] font-semibold uppercase tracking-[0.06em]"
                  style={{ color: "var(--text-2)" }}
                >
                  Naqd Qismi (so&apos;m)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={cashPart > 0 ? formatSom(cashPart, false) : ""}
                  onChange={(e) =>
                    setCashPart(sanitizePositiveAmount(e.target.value, 12))
                  }
                  placeholder="0"
                  className="pms-input w-full"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label
                  className="text-[10px] font-semibold uppercase tracking-[0.06em]"
                  style={{ color: "var(--text-2)" }}
                >
                  Karta Qismi (so&apos;m)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={cardPart > 0 ? formatSom(cardPart, false) : ""}
                  onChange={(e) =>
                    setCardPart(sanitizePositiveAmount(e.target.value, 12))
                  }
                  placeholder="0"
                  className="pms-input w-full"
                />
              </div>
            </div>
            <div
              className="flex items-center justify-between px-2.5 py-1.5 rounded-[6px] border text-[11px]"
              style={{
                background: "var(--bg-card-inner)",
                borderColor: "var(--border-1)",
              }}
            >
              <span style={{ color: "var(--text-2)" }}>
                Aralash jami summa:
              </span>
              <strong style={{ color: "var(--text-0)" }}>
                {formatSom(cashPart + cardPart)}
              </strong>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <label
                className="text-[10px] font-semibold uppercase tracking-[0.06em]"
                style={{ color: "var(--text-2)" }}
              >
                Qabul Qilinayotgan Summa (so&apos;m)
              </label>
              {remainingDue > 0 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setSingleAmount(Math.round(remainingDue / 2))
                    }
                    className="text-[10px] px-1.5 py-0.5 rounded border cursor-pointer"
                    style={{
                      background: "var(--bg-control)",
                      borderColor: "var(--border-1)",
                      color: "var(--text-2)",
                    }}
                  >
                    50%
                  </button>
                  <button
                    type="button"
                    onClick={() => setSingleAmount(remainingDue)}
                    className="text-[10px] px-1.5 py-0.5 rounded border cursor-pointer"
                    style={{
                      background: "var(--bg-control)",
                      borderColor: "var(--border-1)",
                      color: "var(--text-2)",
                    }}
                  >
                    To&apos;liq qoldiq
                  </button>
                </div>
              )}
            </div>
            <input
              type="text"
              inputMode="numeric"
              value={singleAmount > 0 ? formatSom(singleAmount, false) : ""}
              onChange={(e) =>
                setSingleAmount(sanitizePositiveAmount(e.target.value, 12))
              }
              placeholder="0"
              className="pms-input w-full"
            />
          </div>
        )}

        {/* Note */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <label
              className="text-[10px] font-semibold uppercase tracking-[0.06em]"
              style={{ color: "var(--text-3)" }}
            >
              To&apos;lov izohi (ixtiyoriy)
            </label>
            <span className="text-[10px]" style={{ color: "var(--text-3)" }}>
              {note.length} / 300
            </span>
          </div>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(limitNoteLength(e.target.value, 300))}
            placeholder="Masalan: Yakuniy hisob-kitob"
            className="pms-input w-full"
          />
        </div>

        {error && (
          <div
            className="text-[11.5px] px-3 py-2 rounded-[6px] border"
            style={{
              background: "var(--danger-tint)",
              borderColor: "var(--danger-line)",
              color: "var(--danger-text)",
            }}
          >
            {error}
          </div>
        )}
      </div>

      {/* Submit */}
      <div
        className="pt-3 border-t"
        style={{ borderColor: "var(--border-1)" }}
      >
        <button
          type="submit"
          disabled={submitting || enteredAmount <= 0}
          className="btn-primary-gradient w-full py-2.5 px-4 rounded-[6px] text-[12.5px] font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <Check size={15} strokeWidth={2.5} />
          <span>
            {submitting
              ? "Saqlanmoqda..."
              : "To'lovni Qabul Qilish & Chek Chiqarish"}
          </span>
        </button>
        <div
          className="text-[9.5px] text-center mt-1.5"
          style={{ color: "var(--text-3)" }}
        >
          Fiskal apparat orqali avtomatik chek chop etiladi
        </div>
        {activeBooking && (onOpenDebtTab || onOpenRefundTab) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2.5 pt-2.5 border-t" style={{ borderColor: "var(--border-1)" }}>
            {onOpenDebtTab && (
              <button
                type="button"
                onClick={() => onOpenDebtTab(activeBooking.id)}
                className="py-1.5 px-2 rounded-[5px] border text-[10.5px] font-medium cursor-pointer"
                style={{
                  background: "var(--bg-control)",
                  borderColor: "var(--border-1)",
                  color: "var(--warning-text)",
                }}
              >
                Qarz bilan chiqish
              </button>
            )}
            {onOpenRefundTab && (
              <button
                type="button"
                onClick={() => onOpenRefundTab(activeBooking.id)}
                className="py-1.5 px-2 rounded-[5px] border text-[10.5px] font-medium cursor-pointer"
                style={{
                  background: "var(--bg-control)",
                  borderColor: "var(--border-1)",
                  color: "var(--info-text)",
                }}
              >
                Pul qaytarish so&apos;rovi
              </button>
            )}
          </div>
        )}
      </div>
    </form>
  );
}
