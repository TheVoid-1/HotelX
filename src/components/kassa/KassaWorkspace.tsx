"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { MinusCircle, ShieldAlert } from "lucide-react";
import { DatePicker } from "@/components/ui/DatePicker";
import { SlideOverDrawer } from "@/components/ui/SlideOverDrawer";
import { AppShell } from "@/components/shell/AppShell";
import { useActiveRole } from "@/components/shell/RoleContext";
import { useSound } from "@/components/shell/SoundProvider";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { KpiCard } from "@/components/ui/KpiCard";
import { StatusPill } from "@/components/ui/StatusPill";
import { supabase } from "@/lib/supabase/client";
import { nextPaymentCodes } from "@/components/bronlar/bookingUtils";
import { formatSom } from "@/lib/format";
import {
  ROLE_LABELS,
  type DebtPermissionItem,
  type PaymentDirection,
  type PaymentItem,
  type PaymentMethod,
  type RefundRequestItem,
  type ServiceItem,
} from "@/types/pms";
import { sanitizePositiveAmount } from "@/lib/validation";
import {
  FolioPaymentPanel,
  type BookingWithRelations,
  type CleaningDamageInfo,
  type FolioPaymentSubmit,
} from "./FolioPaymentPanel";
import type { ExpensePayload } from "./ExpenseModal";

const ExpenseModal = dynamic(
  () => import("./ExpenseModal").then((m) => m.ExpenseModal),
  { ssr: false }
);
const ReceiptModal = dynamic(
  () => import("./ReceiptModal").then((m) => m.ReceiptModal),
  { ssr: false }
);

const METHOD_LABELS: Record<PaymentMethod, string> = {
  naqd: "Naqd pul",
  karta: "Karta",
  aralash: "Aralash (Naqd + Karta)",
};

const PAYMENT_STATUS_META: Record<
  PaymentItem["status"],
  { label: string; tone: "success" | "info" | "warning" }
> = {
  muvaffaqiyatli: { label: "Muvaffaqiyatli", tone: "success" },
  qaytarildi: { label: "Qaytarildi", tone: "info" },
  tasdiqlangan: { label: "Tasdiqlangan", tone: "info" },
};

/** Eski `[MAOSH:uuid:YYYY-MM]` texnik teglarini foydalanuvchiga ko'rsatmaslik */
function cleanPaymentDescription(text: string): string {
  return text
    .replace(/\s*\[MAOSH:[^\]]*\]\s*/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function tashkentDayKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(d);
}

function rpcErrorText(message: string | undefined, fallback: string): string {
  if (!message) return fallback;
  const pretty = message.split(":").slice(1).join(":").trim();
  if (message.startsWith("overpayment") || message.startsWith("no_due") ||
      message.startsWith("booking_cancelled") || message.startsWith("refund_") ||
      message.startsWith("invalid_split") || message.startsWith("already_paid")) {
    return pretty || fallback;
  }
  return fallback;
}

function formatTimeHm(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "--:--";
  return d.toLocaleTimeString("uz-UZ", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function KassaWorkspace() {
  const [debtDrawer, setDebtDrawer] = useState(false);
  const [refundDrawer, setRefundDrawer] = useState(false);
  const [payDrawer, setPayDrawer] = useState(false);
  const { user } = useActiveRole();
  const { playTap, playModal, playConfirm } = useSound();
  const [searchQuery, setSearchQuery] = useState("");
  const [directionFilter, setDirectionFilter] = useState<
    "all" | PaymentDirection
  >("all");
  const [methodFilter, setMethodFilter] = useState<"all" | PaymentMethod>(
    "all"
  );

  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [bookings, setBookings] = useState<BookingWithRelations[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [damages, setDamages] = useState<CleaningDamageInfo[]>([]);
  const [debtPermissions, setDebtPermissions] = useState<DebtPermissionItem[]>([]);
  const [refundRequests, setRefundRequests] = useState<RefundRequestItem[]>([]);
  const [selectedBookingId, setSelectedBookingId] = useState<string>("");
  const [kassaTab, setKassaTab] = useState<
    "tranzaksiyalar" | "qarzlar" | "qaytarishlar"
  >("tranzaksiyalar");

  // Debt permission form state
  const [debtBookingId, setDebtBookingId] = useState<string>("");
  const [debtAmount, setDebtAmount] = useState<number>(0);
  const [debtReason, setDebtReason] = useState<string>("");
  const [debtRepayDate, setDebtRepayDate] = useState<string>("");
  const [debtDecisionNotes, setDebtDecisionNotes] = useState<Record<string, string>>({});

  // Refund request form state
  const [refundBookingId, setRefundBookingId] = useState<string>("");
  const [refundAmount, setRefundAmount] = useState<number>(0);
  const [refundReason, setRefundReason] = useState<string>("");
  const [refundReviewNotes, setRefundReviewNotes] = useState<Record<string, string>>({});
  const [refundApprovedAmounts, setRefundApprovedAmounts] = useState<Record<string, number>>({});
  const [refundPayoutMethods, setRefundPayoutMethods] = useState<Record<string, PaymentMethod>>({});

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<PaymentItem | null>(null);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const [paymentsRes, bookingsRes, servicesRes, damagesRes, debtsRes, refundsRes] =
      await Promise.all([
        supabase
          .from("payments")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("bookings")
          .select("*, guest:guests(*), room:rooms(*)")
          // Bekor qilingan, lekin avans to'langan bronlar qaytarim uchun ko'rinadi
          .or("status.neq.bekor_qilingan,paid_amount.gt.0")
          .order("check_in_date", { ascending: false }),
        supabase
          .from("services")
          .select("*")
          .eq("is_active", true)
          .order("category", { ascending: true }),
        supabase
          .from("cleaning_inspections")
          .select("id, booking_id, room_id, damage_amount, minibar_note")
          .gt("damage_amount", 0),
        supabase
          .from("debt_permissions")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("refund_requests")
          .select("*")
          .order("created_at", { ascending: false }),
      ]);

    if (paymentsRes.error) {
      setErrorMsg("To'lovlarni yuklashda xatolik yuz berdi.");
    } else if (paymentsRes.data) {
      setPayments(paymentsRes.data as PaymentItem[]);
    }

    if (bookingsRes.data) {
      const typed = bookingsRes.data as unknown as BookingWithRelations[];
      setBookings(typed);
      setSelectedBookingId((prev) => {
        if (prev && typed.some((b) => b.id === prev)) return prev;
        const unpaid = typed.find((b) => b.total_amount > b.paid_amount);
        return unpaid?.id ?? typed[0]?.id ?? "";
      });
    }

    if (servicesRes.data) {
      setServices(servicesRes.data as ServiceItem[]);
    }

    if (damagesRes.data) {
      setDamages(damagesRes.data as CleaningDamageInfo[]);
    }

    if (debtsRes.data) {
      setDebtPermissions(debtsRes.data as DebtPermissionItem[]);
    }

    if (refundsRes.data) {
      setRefundRequests(refundsRes.data as RefundRequestItem[]);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // 5 KPI calculations from live Supabase records
  const kpis = useMemo(() => {
    let cashNet = 0;
    let cardNet = 0;
    let totalOutflow = 0;
    const todayKey = tashkentDayKey(new Date().toISOString());

    for (const p of payments) {
      if (p.direction === "kirim") {
        cashNet += p.cash_part;
        cardNet += p.card_part;
      } else {
        cashNet -= p.cash_part;
        cardNet -= p.card_part;
        // "Bugungi chiqimlar" faqat Toshkent vaqti bo'yicha bugungi kun
        if (tashkentDayKey(p.created_at) === todayKey) {
          totalOutflow += p.amount;
        }
      }
    }

    const totalBalance = cashNet + cardNet;
    const expectedReceivables = bookings.reduce(
      (sum, b) => sum + Math.max(0, b.total_amount - b.paid_amount),
      0
    );

    return {
      totalBalance,
      cashNet,
      cardNet,
      expectedReceivables,
      totalOutflow,
    };
  }, [payments, bookings]);

  const counts = useMemo(() => {
    const kirim = payments.filter((p) => p.direction === "kirim").length;
    const chiqim = payments.filter((p) => p.direction === "chiqim").length;
    return { all: payments.length, kirim, chiqim };
  }, [payments]);

  const filteredPayments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return payments.filter((p) => {
      if (directionFilter !== "all" && p.direction !== directionFilter) {
        return false;
      }
      if (methodFilter !== "all" && p.payment_method !== methodFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.tx_code.toLowerCase().includes(q) ||
        p.receipt_code.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        METHOD_LABELS[p.payment_method].toLowerCase().includes(q)
      );
    });
  }, [payments, directionFilter, methodFilter, searchQuery]);

  const handleFolioSubmit = async (payload: FolioPaymentSubmit) => {
    setSubmitting(true);
    setErrorMsg(null);
    const extraTotal = payload.addedServices.reduce(
      (sum, item) => sum + item.price,
      0
    );

    const guestName = payload.booking.guest?.full_name ?? "Mehmon";
    const roomNumber = payload.booking.room?.room_number ?? "---";
    const extraDesc =
      payload.addedServices.length > 0
        ? ` (+ ${payload.addedServices.map((s) => s.name).join(", ")})`
        : "";
    const noteSuffix = payload.note ? ` · ${payload.note}` : "";
    const description = `${guestName} · ${roomNumber}-xona to'lovi${extraDesc}${noteSuffix}`.slice(
      0,
      300
    );

    // Atomik: qatorni bloklab, ortiqcha to'lovni rad etib, to'lov + balansni bitta tranzaksiyada yozadi
    const { data: insertedPayment, error: rpcErr } = await supabase.rpc(
      "record_booking_payment",
      {
        p_booking_id: payload.booking.id,
        p_amount: payload.amount,
        p_method: payload.paymentMethod,
        p_cash: payload.cashPart,
        p_card: payload.cardPart,
        p_description: description,
        p_extra_total: extraTotal,
        p_created_by: user.id !== "loading" ? user.id : undefined,
      }
    );

    if (rpcErr || !insertedPayment) {
      setErrorMsg(
        rpcErrorText(rpcErr?.message, "To'lovni bazaga yozishda xatolik yuz berdi.")
      );
      await loadData();
      setSubmitting(false);
      return;
    }
    const receiptCode = (insertedPayment as PaymentItem).receipt_code;

    await supabase.from("audit_logs").insert({
      actor_name: user.fullName,
      actor_role: ROLE_LABELS[user.role],
      category: "To'lov",
      action: `${payload.booking.booking_code} · ${formatSom(payload.amount)} qabul qilindi`,
      details: `${METHOD_LABELS[payload.paymentMethod]} · Chek ${receiptCode}`.slice(
        0,
        300
      ),
    });

    await loadData();
    playConfirm();
    setActiveReceipt(insertedPayment as PaymentItem);
    setSubmitting(false);
  };

  const handleExpenseSubmit = async (payload: ExpensePayload) => {
    setSubmitting(true);
    setErrorMsg(null);
    const { txCode, receiptCode } = await nextPaymentCodes();

    const { data: insertedPayment, error: insertErr } = await supabase
      .from("payments")
      .insert({
        tx_code: txCode,
        receipt_code: receiptCode,
        booking_id: null,
        direction: "chiqim",
        payment_method: payload.paymentMethod,
        cash_part: payload.cashPart,
        card_part: payload.cardPart,
        amount: payload.amount,
        description: payload.description.slice(0, 300),
        status: payload.status,
        created_by: user.id !== "loading" ? user.id : null,
      })
      .select()
      .single();

    if (insertErr || !insertedPayment) {
      setErrorMsg("Chiqimni saqlashda xatolik yuz berdi.");
      setSubmitting(false);
      return;
    }

    await supabase.from("audit_logs").insert({
      actor_name: user.fullName,
      actor_role: ROLE_LABELS[user.role],
      category: "To'lov",
      action: `Chiqim: ${formatSom(payload.amount)} (${payload.description})`.slice(
        0,
        200
      ),
      details: `${METHOD_LABELS[payload.paymentMethod]} · Chek ${receiptCode}`.slice(
        0,
        300
      ),
    });

    setExpenseModalOpen(false);
    await loadData();
    playConfirm();
    setActiveReceipt(insertedPayment as PaymentItem);
    setSubmitting(false);
  };

  // Qarz bilan chiqish ruxsati so'rovi (Resepsionist / Admin)
  const handleSubmitDebtRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const targetBookingId = debtBookingId || selectedBookingId;
    if (!targetBookingId || debtAmount <= 0 || debtReason.trim().length < 3) {
      setErrorMsg("Bron, qarz summasi va sababni to'liq kiriting.");
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.from("debt_permissions").insert({
        booking_id: targetBookingId,
        debt_amount: debtAmount,
        reason: debtReason.trim().slice(0, 300),
        agreed_repayment_date: debtRepayDate || null,
        status: "kutilmoqda",
        requested_by: user.id !== "loading" ? user.id : null,
      });

      if (error) {
        setErrorMsg("Qarz ruxsati so'rovini yuborishda xatolik.");
        return;
      }

      if (user.role === "resepsionist") {
        const bookingObj = bookings.find((b) => b.id === targetBookingId);
        await supabase.from("notifications").insert({
          title: "Yangi qarz ruxsati so'rovi",
          message: `${bookingObj?.booking_code ?? targetBookingId} broni uchun ${formatSom(debtAmount)} qarz bilan chiqish ruxsati so'raldi.`,
          category: "moliya",
          target_role: "administrator",
          priority: "shoshilinch",
          action_url: "/kassa",
        });
      }

      setDebtAmount(0);
      setDebtReason("");
      setDebtRepayDate("");
      await loadData();
    } finally {
      setSubmitting(false);
    }
  };

  // Administrator qarz ruxsatini tasdiqlash / rad etish / yopish
  const handleDecisionDebt = async (
    item: DebtPermissionItem,
    nextStatus: "tasdiqlangan" | "rad_etilgan" | "yopildi"
  ) => {
    if (user.role !== "administrator") return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const note = (debtDecisionNotes[item.id] ?? "").trim() || null;
      const { error } = await supabase
        .from("debt_permissions")
        .update({
          status: nextStatus,
          approved_by: user.id !== "loading" ? user.id : null,
          decision_note: note,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", item.id);

      if (error) {
        setErrorMsg("Qarz ruxsati holatini yangilashda xatolik.");
        return;
      }

      const bookingObj = bookings.find((b) => b.id === item.booking_id);
      const statusLabel =
        nextStatus === "tasdiqlangan"
          ? "tasdiqlandi"
          : nextStatus === "rad_etilgan"
            ? "rad etildi"
            : "yopildi";
      await supabase.from("notifications").insert({
        title: `Qarz ruxsati ${statusLabel}`,
        message: `${bookingObj?.booking_code ?? item.booking_id} broni bo'yicha ${formatSom(item.debt_amount)} qarz ruxsati ${statusLabel}.${note ? ` Izoh: ${note}` : ""}`.slice(0, 300),
        category: "moliya",
        target_role: "resepsionist",
        priority: "muhim",
        action_url: "/kassa",
      });

      await loadData();
    } finally {
      setSubmitting(false);
    }
  };

  // Pul qaytarish so'rovi yuborish
  const handleSubmitRefundRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const targetBookingId = refundBookingId || selectedBookingId;
    if (!targetBookingId || refundAmount <= 0 || refundReason.trim().length < 3) {
      setErrorMsg("Bron, qaytarish summasi va sababni to'liq kiriting.");
      return;
    }
    const refundBooking = bookings.find((b) => b.id === targetBookingId);
    const reservedRefunds = refundRequests
      .filter(
        (r) =>
          r.booking_id === targetBookingId &&
          (r.status === "kutilmoqda" || r.status === "tasdiqlangan")
      )
      .reduce((sum, r) => sum + (r.approved_amount ?? r.requested_amount), 0);
    const refundable = Math.max(0, (refundBooking?.paid_amount ?? 0) - reservedRefunds);
    if (refundAmount > refundable) {
      setErrorMsg(
        `Qaytarish summasi qaytarilishi mumkin bo'lgan summadan (${formatSom(refundable)}) oshmasligi kerak.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.from("refund_requests").insert({
        booking_id: targetBookingId,
        requested_amount: refundAmount,
        reason: refundReason.trim().slice(0, 300),
        status: "kutilmoqda",
        requested_by: user.id !== "loading" ? user.id : null,
      });

      if (error) {
        setErrorMsg("Pul qaytarish so'rovini yuborishda xatolik.");
        return;
      }

      if (user.role === "resepsionist") {
        const bookingObj = bookings.find((b) => b.id === targetBookingId);
        await supabase.from("notifications").insert({
          title: "Yangi pul qaytarish so'rovi",
          message: `${bookingObj?.booking_code ?? targetBookingId} broni uchun ${formatSom(refundAmount)} pul qaytarish so'rovi yuborildi.`,
          category: "moliya",
          target_role: "administrator",
          priority: "shoshilinch",
          action_url: "/kassa",
        });
      }

      setRefundAmount(0);
      setRefundReason("");
      await loadData();
    } finally {
      setSubmitting(false);
    }
  };

  // Administrator pul qaytarishni tasdiqlash / rad etish (D114: tasdiqlash != to'landi)
  const handleReviewRefund = async (
    item: RefundRequestItem,
    decision: "tasdiqlangan" | "rad_etilgan"
  ) => {
    if (user.role !== "administrator") return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const approvedAmt =
        refundApprovedAmounts[item.id] ?? item.requested_amount;
      const note = (refundReviewNotes[item.id] ?? "").trim() || null;

      const { error } = await supabase
        .from("refund_requests")
        .update({
          status: decision,
          approved_amount: decision === "tasdiqlangan" ? approvedAmt : null,
          reviewed_by: user.id !== "loading" ? user.id : null,
          review_note: note,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", item.id);

      if (error) {
        setErrorMsg("Qaytarish so'rovini ko'rib chiqishda xatolik.");
        return;
      }

      const bookingObj = bookings.find((b) => b.id === item.booking_id);
      const decisionLabel =
        decision === "tasdiqlangan" ? "tasdiqlandi" : "rad etildi";
      await supabase.from("notifications").insert({
        title: `Pul qaytarish so'rovi ${decisionLabel}`,
        message: `${bookingObj?.booking_code ?? item.booking_id} broni bo'yicha ${formatSom(decision === "tasdiqlangan" ? approvedAmt : item.requested_amount)} qaytarish so'rovi ${decisionLabel}.${note ? ` Izoh: ${note}` : ""}`.slice(0, 300),
        category: "moliya",
        target_role: "resepsionist",
        priority: "muhim",
        action_url: "/kassa",
      });

      await loadData();
    } finally {
      setSubmitting(false);
    }
  };

  // Administrator haqiqiy to'lovni amalga oshirish (D114 -> chiqim payment yozadi)
  const handleExecuteRefundPayout = async (item: RefundRequestItem) => {
    if (user.role !== "administrator") return;
    setErrorMsg(null);
    const payoutAmount = item.approved_amount ?? item.requested_amount;
    const method: PaymentMethod = refundPayoutMethods[item.id] ?? "naqd";
    if (payoutAmount <= 0) return;

    setSubmitting(true);
    try {
      const staffId = user.id !== "loading" ? user.id : null;
      const bookingObj = bookings.find((b) => b.id === item.booking_id);

      // Atomik: ikki marta to'lashni bloklaydi va bron paid_amount ini kamaytiradi
      const { data: insertedPay, error: payErr } = await supabase.rpc(
        "execute_refund_payout",
        {
          p_refund_id: item.id,
          p_method: method,
          p_by: staffId ?? undefined,
        }
      );

      if (payErr || !insertedPay) {
        setErrorMsg(
          rpcErrorText(payErr?.message, "Qaytarish chiqim tranzaksiyasini yozishda xatolik.")
        );
        await loadData();
        return;
      }

      await supabase.from("notifications").insert({
        title: "Pul qaytarish to'lovi bajarildi",
        message: `${bookingObj?.booking_code ?? item.booking_id} broni uchun ${formatSom(payoutAmount)} (${method === "karta" ? "Karta" : "Naqd"}) qaytarib berildi.`,
        category: "moliya",
        target_role: "resepsionist",
        priority: "muhim",
        action_url: "/kassa",
      });

      await loadData();
      setActiveReceipt(insertedPay as PaymentItem);
    } finally {
      setSubmitting(false);
    }
  };

  const hasAccess =
    user.role === "administrator" || user.role === "resepsionist";

  return (
    <AppShell
      title="Kassa va Moliyaviy Hisob-kitob"
      searchPlaceholder="Tranzaksiya ID, xona, chek..."
      onSearchChange={setSearchQuery}
    >
      {!hasAccess ? (
        <div className="pms-panel p-8 flex flex-col items-center justify-center text-center gap-2 max-w-[520px] mx-auto mt-10">
          <ShieldAlert size={28} style={{ color: "var(--warning)" }} />
          <div
            className="text-[15px] font-bold"
            style={{ color: "var(--text-0)" }}
          >
            Kassa bo&apos;limiga kirish cheklangan
          </div>
          <p className="text-[12px]" style={{ color: "var(--text-2)" }}>
            Ushbu sahifa faqat Administrator va Resepsionist rollari uchun
            mo&apos;ljallangan. Hozirgi rol: {ROLE_LABELS[user.role]}.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {/* 5 Neutral Financial KPI Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 [&>*:last-child]:sm:col-span-2 lg:[&>*:last-child]:col-span-1">
            <KpiCard
              label="Jami Kassa Qoldig'i"
              value={formatSom(kpis.totalBalance)}
              sub="Naqd va karta sof qoldig'i"
            />
            <KpiCard
              label="Naqd Pul Kassasi"
              value={formatSom(kpis.cashNet)}
              sub="Kirim va chiqim hisobidan"
            />
            <KpiCard
              label="Karta Terminallari"
              value={formatSom(kpis.cardNet)}
              sub="Visa · Humo · Uzcard"
            />
            <KpiCard
              label="Kutilayotgan Tushum"
              value={formatSom(kpis.expectedReceivables)}
              dot="warning"
              sub="Faol bronlar qoldig'i"
            />
            <KpiCard
              label="Bugungi Chiqimlar"
              value={formatSom(kpis.totalOutflow)}
              dot="danger"
              sub="Depozit qaytarish va xaridlar"
            />
          </section>

          {errorMsg && (
            <div
              className="px-4 py-2.5 rounded-[8px] border text-[12px]"
              style={{
                background: "var(--danger-tint)",
                borderColor: "var(--danger-line)",
                color: "var(--danger-text)",
              }}
            >
              {errorMsg}
            </div>
          )}

          {/* Kassa bo'limi tablari */}
          <div className="flex flex-wrap items-center gap-2">
            {[
              {
                key: "tranzaksiyalar" as const,
                label: `Tranzaksiyalar (${payments.length})`,
              },
              {
                key: "qarzlar" as const,
                label: `Qarz bilan chiqish ruxsatlari (${
                  debtPermissions.filter((d) => d.status === "kutilmoqda").length
                })`,
              },
              {
                key: "qaytarishlar" as const,
                label: `Pul qaytarish so'rovlari (${
                  refundRequests.filter(
                    (r) => r.status === "kutilmoqda" || r.status === "tasdiqlangan"
                  ).length
                })`,
              },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setKassaTab(t.key)}
                className="px-3.5 py-2 rounded-[7px] text-[12px] font-semibold border cursor-pointer"
                style={{
                  background:
                    kassaTab === t.key
                      ? "var(--primary-subtle)"
                      : "var(--bg-surface)",
                  borderColor:
                    kassaTab === t.key
                      ? "var(--primary-border)"
                      : "var(--border-1)",
                  color: kassaTab === t.key ? "var(--text-0)" : "var(--text-2)",
                }}
              >
                {t.label}
              </button>
            ))}
          </div>

          {kassaTab === "qarzlar" && (
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => setDebtDrawer(true)}
                className="btn-primary-gradient self-end py-2 px-4 rounded-[6px] text-[12px] font-semibold cursor-pointer transition-all active:scale-[0.98]"
              >
                Yangi qarz so'rovi
              </button>
              <div className="pms-panel p-4 flex flex-col gap-3">
                <h2 className="text-[14px] font-bold" style={{ color: "var(--text-0)" }}>
                  Qarz bilan chiqish ruxsatlari
                </h2>
                {debtPermissions.length === 0 ? (
                  <div className="text-[12px] py-6 text-center" style={{ color: "var(--text-3)" }}>
                    So&apos;rovlar mavjud emas.
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    {debtPermissions.map((dp) => {
                      const b = bookings.find((x) => x.id === dp.booking_id);
                      return (
                        <div
                          key={dp.id}
                          className="p-3 rounded-[8px] border flex flex-col gap-2 text-[12px] transition-all hover:-translate-y-0.5 hover:shadow-md"
                          style={{
                            background: "var(--bg-card-inner)",
                            borderColor: "var(--border-1)",
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <strong style={{ color: "var(--text-0)" }}>
                                {b?.booking_code ?? dp.booking_id}
                              </strong>{" "}
                              {b?.guest?.full_name ? `· ${b.guest.full_name}` : ""}
                            </div>
                            <StatusPill
                              label={dp.status}
                              tone={
                                dp.status === "tasdiqlangan" || dp.status === "yopildi"
                                  ? "success"
                                  : dp.status === "rad_etilgan"
                                  ? "danger"
                                  : "warning"
                              }
                            />
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]" style={{ color: "var(--text-2)" }}>
                            <span>Qarz summasi: <strong style={{ color: "var(--warning-text)" }}>{formatSom(dp.debt_amount)}</strong></span>
                            {dp.agreed_repayment_date && (
                              <span>Qaytarish sanasi: {dp.agreed_repayment_date}</span>
                            )}
                          </div>
                          <div className="text-[11px]" style={{ color: "var(--text-2)" }}>
                            Sabab: {dp.reason}
                          </div>
                          {dp.decision_note && (
                            <div className="text-[11px]" style={{ color: "var(--text-3)" }}>
                              Admin izohi: {dp.decision_note}
                            </div>
                          )}
                          {user.role === "administrator" && dp.status === "kutilmoqda" && (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <input
                                type="text"
                                value={debtDecisionNotes[dp.id] ?? ""}
                                onChange={(e) =>
                                  setDebtDecisionNotes((prev) => ({
                                    ...prev,
                                    [dp.id]: e.target.value,
                                  }))
                                }
                                placeholder="Izoh (ixtiyoriy)"
                                className="pms-input flex-1 text-[11px] py-1"
                              />
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => handleDecisionDebt(dp, "tasdiqlangan")}
                                className="px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer"
                                style={{
                                  background: "var(--success-tint)",
                                  color: "var(--success-text)",
                                }}
                              >
                                Tasdiqlash
                              </button>
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => handleDecisionDebt(dp, "rad_etilgan")}
                                className="px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer"
                                style={{
                                  background: "var(--danger-tint)",
                                  color: "var(--danger-text)",
                                }}
                              >
                                Rad etish
                              </button>
                            </div>
                          )}
                          {user.role === "administrator" && dp.status === "tasdiqlangan" && (
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => handleDecisionDebt(dp, "yopildi")}
                              className="self-end px-2.5 py-1 rounded text-[11px] font-semibold border cursor-pointer"
                              style={{
                                borderColor: "var(--border-1)",
                                color: "var(--success-text)",
                              }}
                            >
                              Qarz yopildi deb belgilash
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <SlideOverDrawer
                open={debtDrawer}
                onClose={() => setDebtDrawer(false)}
                title="Yangi qarz ruxsati so'rovi"
                width="md"
              >
                {errorMsg && (
                  <div
                    role="status"
                    className="text-[11.5px] px-3 py-2 rounded-[6px] border"
                    style={{
                      background: true ? "var(--danger-tint)" : "var(--success-tint)",
                      borderColor: true ? "var(--danger-line)" : "var(--success-line)",
                      color: true ? "var(--danger-text)" : "var(--success-text)",
                    }}
                  >
                    {errorMsg}
                  </div>
                )}
                <form onSubmit={handleSubmitDebtRequest} className="flex flex-col gap-3">
                <CustomSelect
                  value={debtBookingId || selectedBookingId}
                  onChange={setDebtBookingId}
                  ariaLabel="Qarz ruxsati uchun bron"
                  className="w-full"
                  options={bookings.map((b) => ({
                    value: b.id,
                    label: `${b.booking_code} · ${b.guest?.full_name ?? "Mehmon"}`,
                  }))}
                />
                <input
                  type="text"
                  inputMode="numeric"
                  value={debtAmount ? formatSom(debtAmount, false) : ""}
                  onChange={(e) => setDebtAmount(sanitizePositiveAmount(e.target.value, 12))}
                  placeholder="Qarz summasi (so'm)"
                  className="pms-input w-full font-mono"
                />
                <DatePicker
                  value={debtRepayDate}
                  onChange={setDebtRepayDate}
                  ariaLabel="Qarzni to'lash sanasi"
                  placeholder="To'lash sanasi"
                  className="w-full"
                />
                <textarea
                  rows={2}
                  value={debtReason}
                  onChange={(e) => setDebtReason(e.target.value)}
                  placeholder="Qarz bilan chiqish sababi..."
                  className="pms-input w-full resize-none"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary-gradient py-2 rounded-[6px] text-[12px] font-semibold cursor-pointer"
                >
                  So&apos;rov yuborish
                </button>
              </form>
              </SlideOverDrawer>

            </div>
          )}

          {kassaTab === "qaytarishlar" && (
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => setRefundDrawer(true)}
                className="btn-primary-gradient self-end py-2 px-4 rounded-[6px] text-[12px] font-semibold cursor-pointer transition-all active:scale-[0.98]"
              >
                Yangi qaytarish so'rovi
              </button>
              <div className="pms-panel p-4 flex flex-col gap-3">
                <h2 className="text-[14px] font-bold" style={{ color: "var(--text-0)" }}>
                  Pul qaytarish so&apos;rovlari
                </h2>
                {refundRequests.length === 0 ? (
                  <div className="text-[12px] py-6 text-center" style={{ color: "var(--text-3)" }}>
                    Pul qaytarish so&apos;rovlari mavjud emas.
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    {refundRequests.map((rr) => {
                      const b = bookings.find((x) => x.id === rr.booking_id);
                      return (
                        <div
                          key={rr.id}
                          className="p-3 rounded-[8px] border flex flex-col gap-2 text-[12px] transition-all hover:-translate-y-0.5 hover:shadow-md"
                          style={{
                            background: "var(--bg-card-inner)",
                            borderColor: "var(--border-1)",
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <strong style={{ color: "var(--text-0)" }}>
                                {b?.booking_code ?? rr.booking_id}
                              </strong>{" "}
                              {b?.guest?.full_name ? `· ${b.guest.full_name}` : ""}
                            </div>
                            <StatusPill
                              label={rr.status}
                              tone={
                                rr.status === "tolandi"
                                  ? "success"
                                  : rr.status === "tasdiqlangan"
                                  ? "info"
                                  : rr.status === "rad_etilgan"
                                  ? "danger"
                                  : "warning"
                              }
                            />
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]" style={{ color: "var(--text-2)" }}>
                            <span>So&apos;ralgan: <strong>{formatSom(rr.requested_amount)}</strong></span>
                            {rr.approved_amount !== null && (
                              <span>Tasdiqlangan: <strong style={{ color: "var(--success-text)" }}>{formatSom(rr.approved_amount)}</strong></span>
                            )}
                          </div>
                          <div className="text-[11px]" style={{ color: "var(--text-2)" }}>
                            Sabab: {rr.reason}
                          </div>
                          {rr.review_note && (
                            <div className="text-[11px]" style={{ color: "var(--text-3)" }}>
                              Ko&apos;rib chiqish izohi: {rr.review_note}
                            </div>
                          )}

                          {user.role === "administrator" && rr.status === "kutilmoqda" && (
                            <div className="flex flex-col gap-2 pt-1 border-t" style={{ borderColor: "var(--border-1)" }}>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  value={
                                    refundApprovedAmounts[rr.id] !== undefined
                                      ? formatSom(refundApprovedAmounts[rr.id], false)
                                      : formatSom(rr.requested_amount, false)
                                  }
                                  onChange={(e) =>
                                    setRefundApprovedAmounts((prev) => ({
                                      ...prev,
                                      [rr.id]: sanitizePositiveAmount(e.target.value, 12),
                                    }))
                                  }
                                  placeholder="Tasdiqlanadigan summa"
                                  className="pms-input text-[11px] font-mono py-1"
                                />
                                <input
                                  type="text"
                                  value={refundReviewNotes[rr.id] ?? ""}
                                  onChange={(e) =>
                                    setRefundReviewNotes((prev) => ({
                                      ...prev,
                                      [rr.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Izoh (ixtiyoriy)"
                                  className="pms-input text-[11px] py-1"
                                />
                              </div>
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  disabled={submitting}
                                  onClick={() => handleReviewRefund(rr, "tasdiqlangan")}
                                  className="px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer"
                                  style={{
                                    background: "var(--success-tint)",
                                    color: "var(--success-text)",
                                  }}
                                >
                                  Tasdiqlash (to&apos;lov kutilmoqda)
                                </button>
                                <button
                                  type="button"
                                  disabled={submitting}
                                  onClick={() => handleReviewRefund(rr, "rad_etilgan")}
                                  className="px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer"
                                  style={{
                                    background: "var(--danger-tint)",
                                    color: "var(--danger-text)",
                                  }}
                                >
                                  Rad etish
                                </button>
                              </div>
                            </div>
                          )}

                          {user.role === "administrator" && rr.status === "tasdiqlangan" && (
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t" style={{ borderColor: "var(--border-1)" }}>
                              <CustomSelect
                                value={refundPayoutMethods[rr.id] ?? "naqd"}
                                onChange={(val) =>
                                  setRefundPayoutMethods((prev) => ({
                                    ...prev,
                                    [rr.id]: val as PaymentMethod,
                                  }))
                                }
                                ariaLabel="Qaytarish to'lov usuli"
                                className="min-w-[120px]"
                                triggerClassName="text-[11px] py-1"
                                options={[
                                  { value: "naqd", label: "Naqd pul" },
                                  { value: "karta", label: "Karta" },
                                ]}
                              />
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => handleExecuteRefundPayout(rr)}
                                className="btn-primary-gradient px-3 py-1 rounded text-[11px] font-semibold cursor-pointer"
                              >
                                To&apos;lovni amalga oshirish (Chiqim)
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <SlideOverDrawer
                open={refundDrawer}
                onClose={() => setRefundDrawer(false)}
                title="Yangi pul qaytarish so'rovi"
                width="md"
              >
                {errorMsg && (
                  <div
                    role="status"
                    className="text-[11.5px] px-3 py-2 rounded-[6px] border"
                    style={{
                      background: true ? "var(--danger-tint)" : "var(--success-tint)",
                      borderColor: true ? "var(--danger-line)" : "var(--success-line)",
                      color: true ? "var(--danger-text)" : "var(--success-text)",
                    }}
                  >
                    {errorMsg}
                  </div>
                )}
                <form onSubmit={handleSubmitRefundRequest} className="flex flex-col gap-3">
                <CustomSelect
                  value={refundBookingId || selectedBookingId}
                  onChange={setRefundBookingId}
                  ariaLabel="Pul qaytarish uchun bron"
                  className="w-full"
                  options={bookings.map((b) => ({
                    value: b.id,
                    label: `${b.booking_code} · ${b.guest?.full_name ?? "Mehmon"}`,
                  }))}
                />
                <input
                  type="text"
                  inputMode="numeric"
                  value={refundAmount ? formatSom(refundAmount, false) : ""}
                  onChange={(e) => setRefundAmount(sanitizePositiveAmount(e.target.value, 12))}
                  placeholder="Qaytarish summasi (so'm)"
                  className="pms-input w-full font-mono"
                />
                <textarea
                  rows={2}
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  placeholder="Pul qaytarish sababi..."
                  className="pms-input w-full resize-none"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary-gradient py-2 rounded-[6px] text-[12px] font-semibold cursor-pointer"
                >
                  So&apos;rov yuborish
                </button>
              </form>
              </SlideOverDrawer>

            </div>
          )}

          {/* Main Workspace Grid: Left Table + Right Folio Drawer */}
          {kassaTab === "tranzaksiyalar" && (
          <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => setPayDrawer(true)}
                className="btn-primary-gradient self-end py-2 px-4 rounded-[6px] text-[12px] font-semibold cursor-pointer transition-all active:scale-[0.98]"
              >
                To'lov qabul qilish
              </button>
            {/* Transactions Panel */}
            <div className="pms-panel p-4 flex flex-col gap-3 min-w-0 overflow-hidden">
              <div
                className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b"
                style={{ borderColor: "var(--border-1)" }}
              >
                <div>
                  <h2
                    className="text-[14.5px] font-bold"
                    style={{ color: "var(--text-0)" }}
                  >
                    Moliyaviy Tranzaksiyalar
                  </h2>
                  <p
                    className="text-[11px] mt-0.5"
                    style={{ color: "var(--text-3)" }}
                  >
                    Jami {filteredPayments.length} ta kassa amaliyoti
                    ko&apos;rsatilmoqda
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { key: "all", label: `Barchasi (${counts.all})` },
                        { key: "kirim", label: `Kirim (${counts.kirim})` },
                        { key: "chiqim", label: `Chiqim (${counts.chiqim})` },
                      ] as const
                    ).map((tab) => {
                      const active = directionFilter === tab.key;
                      return (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => {
                            playTap();
                            setDirectionFilter(tab.key);
                          }}
                          className="px-2.5 py-1.5 rounded-md border text-[11px] cursor-pointer transition-colors"
                          style={{
                            background: active
                              ? "var(--bg-active-tab)"
                              : "var(--bg-control)",
                            borderColor: active
                              ? "var(--border-2)"
                              : "var(--border-1)",
                            color: active ? "var(--text-0)" : "var(--text-2)",
                            fontWeight: active ? 600 : 500,
                          }}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  <CustomSelect
                    value={methodFilter}
                    onChange={(val) =>
                      setMethodFilter(val as "all" | PaymentMethod)
                    }
                    ariaLabel="To'lov usuli bo'yicha filtr"
                    className="min-w-[140px]"
                    triggerClassName="py-1.5 px-2.5 text-[11px]"
                    options={[
                      { value: "all", label: "Barcha usullar" },
                      { value: "naqd", label: "Naqd pul" },
                      { value: "karta", label: "Karta" },
                      { value: "aralash", label: "Aralash" },
                    ]}
                  />

                  <button
                    type="button"
                    onClick={() => {
                      playModal(true);
                      setExpenseModalOpen(true);
                    }}
                    className="px-3 py-1.5 rounded-[6px] border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer"
                    style={{
                      background: "var(--bg-control)",
                      borderColor: "var(--border-1)",
                      color: "var(--text-0)",
                    }}
                  >
                    <MinusCircle size={13} style={{ color: "var(--danger-text)" }} />
                    <span>Chiqim kiritish</span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[11.5px]">
                  <thead>
                    <tr>
                      {[
                        "Tranzaksiya ID",
                        "Vaqt",
                        "Turi",
                        "To'lov Usuli",
                        "Mehmon / Tavsif",
                        "Summa",
                        "Holat",
                        "Chek",
                      ].map((col) => (
                        <th
                          key={col}
                          className="text-left px-3 py-2.5 text-[10px] font-semibold uppercase tracking-[0.06em] border-b whitespace-nowrap"
                          style={{
                            color: "var(--text-3)",
                            borderColor: "var(--border-1)",
                            background: "var(--bg-table-head)",
                          }}
                        >
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr>
                        <td
                          colSpan={8}
                          className="py-10 text-center text-[12px]"
                          style={{ color: "var(--text-3)" }}
                        >
                          Tranzaksiyalar yuklanmoqda...
                        </td>
                      </tr>
                    ) : filteredPayments.length === 0 ? (
                      <tr>
                        <td
                          colSpan={8}
                          className="py-10 text-center text-[12px]"
                          style={{ color: "var(--text-3)" }}
                        >
                          Tanlangan filtr bo&apos;yicha tranzaksiyalar topilmadi
                        </td>
                      </tr>
                    ) : (
                      filteredPayments.map((p) => {
                        const statusMeta = PAYMENT_STATUS_META[p.status] ?? {
                          label: p.status,
                          tone: "info" as const,
                        };
                        return (
                          <tr
                            key={p.id}
                            className="border-b transition-colors hover:bg-[var(--bg-hover)]"
                            style={{ borderColor: "var(--border-1)" }}
                          >
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <span
                                className="text-[11px]"
                                style={{
                                  fontFamily: "var(--font-mono), monospace",
                                  color: "var(--text-2)",
                                }}
                              >
                                {p.tx_code}
                              </span>
                            </td>
                            <td
                              className="px-3 py-2.5 whitespace-nowrap text-[11px]"
                              style={{ color: "var(--text-3)" }}
                            >
                              {formatTimeHm(p.created_at)}
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <StatusPill
                                label={
                                  p.direction === "kirim" ? "Kirim" : "Chiqim"
                                }
                                tone={
                                  p.direction === "kirim" ? "success" : "danger"
                                }
                              />
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <div style={{ color: "var(--text-1)" }}>
                                {METHOD_LABELS[p.payment_method]}
                              </div>
                              {p.payment_method === "aralash" && (
                                <div
                                  className="text-[9.5px]"
                                  style={{ color: "var(--text-3)" }}
                                >
                                  Naqd: {formatSom(p.cash_part, false)} + Karta:{" "}
                                  {formatSom(p.card_part, false)}
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-2.5 max-w-[260px]">
                              <span
                                className="font-semibold block truncate"
                                style={{ color: "var(--text-0)" }}
                                title={cleanPaymentDescription(p.description)}
                              >
                                {cleanPaymentDescription(p.description)}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <strong
                                style={{
                                  color:
                                    p.direction === "chiqim"
                                      ? "var(--danger-text)"
                                      : "var(--text-0)",
                                }}
                              >
                                {p.direction === "chiqim" ? "-" : ""}
                                {formatSom(p.amount)}
                              </strong>
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <StatusPill
                                label={statusMeta.label}
                                tone={statusMeta.tone}
                              />
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setActiveReceipt(p)}
                                className="px-2 py-1 rounded-[4px] border text-[10px] cursor-pointer hover:opacity-85"
                                style={{
                                  background: "var(--bg-control)",
                                  borderColor: "var(--border-1)",
                                  color: "var(--text-1)",
                                  fontFamily: "var(--font-mono), monospace",
                                }}
                              >
                                {p.receipt_code}
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Right Folio Payment Panel */}
            <SlideOverDrawer
                open={payDrawer && !activeReceipt}
                onClose={() => setPayDrawer(false)}
                title="To'lov qabul qilish"
                width="lg"
              >
                {errorMsg && (
                  <div
                    role="status"
                    className="text-[11.5px] px-3 py-2 rounded-[6px] border"
                    style={{
                      background: true ? "var(--danger-tint)" : "var(--success-tint)",
                      borderColor: true ? "var(--danger-line)" : "var(--success-line)",
                      color: true ? "var(--danger-text)" : "var(--success-text)",
                    }}
                  >
                    {errorMsg}
                  </div>
                )}
                <FolioPaymentPanel
              bookings={bookings}
              services={services}
              damages={damages}
              selectedBookingId={selectedBookingId}
              onSelectBooking={setSelectedBookingId}
              submitting={submitting}
              onSubmitPayment={handleFolioSubmit}
              onOpenDebtTab={(bId) => {
                setDebtBookingId(bId);
                setPayDrawer(false);
                setDebtDrawer(true);
                setKassaTab("qarzlar");
              }}
              onOpenRefundTab={(bId) => {
                setRefundBookingId(bId);
                setPayDrawer(false);
                setRefundDrawer(true);
                setKassaTab("qaytarishlar");
              }}
            />
              </SlideOverDrawer>

          </div>
          )}
        </div>
      )}

      <ReceiptModal
        payment={activeReceipt}
        onClose={() => setActiveReceipt(null)}
      />

      <ExpenseModal
        open={expenseModalOpen}
        submitting={submitting}
        onClose={() => setExpenseModalOpen(false)}
        onSubmit={handleExpenseSubmit}
      />
    </AppShell>
  );
}
