"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRightLeft,
  Calendar,
  CheckCircle2,
  LogIn,
  LogOut,
  Plus,
  XCircle,
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { useActiveRole } from "@/components/shell/RoleContext";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { DatePicker } from "@/components/ui/DatePicker";
import { StatusPill, type DotTone } from "@/components/ui/StatusPill";
import { formatShortUzDate, formatSom, maskPassport } from "@/lib/format";
import {
  formatPassportInput,
  isValidPassport,
  limitNoteLength,
  sanitizePositiveAmount,
} from "@/lib/validation";
import type {
  BookingChangeRequestItem,
  BookingRoomItem,
  PaymentMethod,
  RoomItem,
} from "@/types/pms";
import {
  addDaysISO,
  BOARD_SHORT_LABELS,
  BOOKING_STATUS_LABELS,
  CLEANING_STATUS_LABELS,
  datesOverlap,
  diffNights,
  EnrichedBooking,
  computeBusyRoomIds,
  nextPaymentCodes,
  getTashkentTodayISO,
  isOverlapConflictError,
  resolveStaffUuidByLogin,
  writeAuditLog,
  writeNotification,
} from "./bookingUtils";

export interface ExtendedBooking extends EnrichedBooking {
  hold_expires_at?: string | null;
  early_late_fee?: number;
  early_late_reason?: string | null;
  is_no_show?: boolean;
  agreed_price?: number | null;
  agreed_price_reason?: string | null;
  agreed_price_by?: string | null;
}

interface BookingDetailPanelProps {
  booking: ExtendedBooking;
  rooms: RoomItem[];
  allBookings: EnrichedBooking[];
  bookingRooms?: BookingRoomItem[];
  /** Barcha bronlarning xonalari: ko'chirish/uzaytirishda ko'p xonali bandlikni hisobga olish */
  allBookingRooms?: BookingRoomItem[];
  changeRequests?: BookingChangeRequestItem[];
  onSwitchToCreate: () => void;
  onUpdated: () => Promise<void>;
}

const STATUS_TONES: Record<string, DotTone> = {
  tasdiqlash_kutilmoqda: "band",
  kutilmoqda: "warning",
  joylashgan: "success",
  chiqgan: "bosh",
  bekor_qilingan: "danger",
};

export function BookingDetailPanel({
  booking,
  rooms,
  allBookings,
  bookingRooms = [],
  allBookingRooms = [],
  changeRequests = [],
  onSwitchToCreate,
  onUpdated,
}: BookingDetailPanelProps) {
  const { user } = useActiveRole();
  const todayISO = useMemo(() => getTashkentTodayISO(), []);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  // Joylashtirish paytida pasport yo'q bo'lsa kiritish
  const [passportInput, setPassportInput] = useState("");

  // Chiqarish paytida qarz yopish tanlovi
  const [checkoutPayMethod, setCheckoutPayMethod] =
    useState<PaymentMethod>("karta");

  // Xonani ko'chirish / Sana o'zgartirish bo'limi
  const [moveOpen, setMoveOpen] = useState(false);
  const [moveRoomId, setMoveRoomId] = useState(booking.room_id);
  const [moveCheckIn, setMoveCheckIn] = useState(booking.check_in_date);
  const [moveCheckOut, setMoveCheckOut] = useState(booking.check_out_date);
  const [recalculatePrice, setRecalculatePrice] = useState(true);

  // Bekor qilish
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");

  // Multi-room & deep actions state
  const [allocMap, setAllocMap] = useState<Record<string, number>>({});
  const [roomCancelId, setRoomCancelId] = useState<string | null>(null);
  const [roomCancelReason, setRoomCancelReason] = useState("");
  const [extendOpen, setExtendOpen] = useState(false);
  const [extendDate, setExtendDate] = useState(addDaysISO(booking.check_out_date, 1));
  const [feeOpen, setFeeOpen] = useState(false);
  const [feeAmount, setFeeAmount] = useState<number>(booking.early_late_fee ?? 0);
  const [feeReason, setFeeReason] = useState(booking.early_late_reason ?? "");
  const [agreedOpen, setAgreedOpen] = useState(false);
  const [agreedPriceInput, setAgreedPriceInput] = useState<number>(
    booking.agreed_price ?? booking.total_amount
  );
  const [agreedReasonInput, setAgreedReasonInput] = useState(
    booking.agreed_price_reason ?? ""
  );
  const [crReplies, setCrReplies] = useState<Record<string, string>>({});

  useEffect(() => {
    setFeedback(null);
    setPassportInput("");
    setMoveOpen(false);
    setMoveRoomId(booking.room_id);
    setMoveCheckIn(booking.check_in_date);
    setMoveCheckOut(booking.check_out_date);
    setCancelOpen(false);
    setCancelReason("");
    setRoomCancelId(null);
    setRoomCancelReason("");
    setExtendOpen(false);
    setExtendDate(addDaysISO(booking.check_out_date, 1));
    setFeeOpen(false);
    setFeeAmount(booking.early_late_fee ?? 0);
    setFeeReason(booking.early_late_reason ?? "");
    setAgreedOpen(false);
    setAgreedPriceInput(booking.agreed_price ?? booking.total_amount);
    setAgreedReasonInput(booking.agreed_price_reason ?? "");
    const nextAlloc: Record<string, number> = {};
    for (const br of bookingRooms) {
      nextAlloc[br.id] = br.allocated_advance ?? 0;
    }
    setAllocMap(nextAlloc);
  }, [booking, bookingRooms]);

  const nights = diffNights(booking.check_in_date, booking.check_out_date);
  const remainingDebt = Math.max(0, booking.total_amount - booking.paid_amount);

  const activeRooms = useMemo(
    () => rooms.filter((r) => r.operational_status === "faol"),
    [rooms]
  );

  // Joriy sanalarda xona bilan to'qnashadigan tasdiqlangan/joylashgan bron bor-yo'qligini tekshirish
  const conflictingBooking = useMemo(() => {
    const direct = allBookings.find(
      (b) =>
        b.id !== booking.id &&
        b.room_id === booking.room_id &&
        (b.status === "kutilmoqda" || b.status === "joylashgan") &&
        datesOverlap(
          booking.check_in_date,
          booking.check_out_date,
          b.check_in_date,
          b.check_out_date
        )
    );
    if (direct) return direct;
    const viaRooms = allBookingRooms.find(
      (br) =>
        br.booking_id !== booking.id &&
        br.room_id === booking.room_id &&
        (br.status === "kutilmoqda" || br.status === "joylashgan") &&
        datesOverlap(
          booking.check_in_date,
          booking.check_out_date,
          br.check_in_date,
          br.check_out_date
        )
    );
    return viaRooms
      ? allBookings.find((b) => b.id === viaRooms.booking_id)
      : undefined;
  }, [allBookings, allBookingRooms, booking]);

  // Ko'chirish uchun band xonalar ro'yxati
  const moveBusyRoomIds = useMemo(
    () =>
      computeBusyRoomIds(
        allBookings,
        allBookingRooms,
        moveCheckIn,
        moveCheckOut,
        booking.id
      ),
    [allBookings, allBookingRooms, booking.id, moveCheckIn, moveCheckOut]
  );

  // 1. Veb-bronni tasdiqlash (DB conflict tekshiruvi bilan)
  const handleConfirmBooking = async () => {
    setFeedback(null);
    if (booking.room.operational_status !== "faol") {
      setFeedback({
        type: "error",
        text: "Ushbu xona hozirda faol emas. Avval boshqa faol xonaga ko'chirib keyin tasdiqlang.",
      });
      return;
    }
    if (conflictingBooking) {
      setFeedback({
        type: "error",
        text: `${booking.room.room_number}-xona bu sanalarda ${conflictingBooking.booking_code} (${conflictingBooking.guest.full_name}) bilan band. Xonani ko'chirish bo'limidan boshqa xona tanlang.`,
      });
      setMoveOpen(true);
      return;
    }

    setBusy(true);
    try {
      const { data, error } = await supabase
        .from("bookings")
        .update({ status: "kutilmoqda" })
        .eq("id", booking.id)
        .eq("status", "tasdiqlash_kutilmoqda")
        .select("id")
        .maybeSingle();

      if (error) {
        if (isOverlapConflictError(error)) {
          setFeedback({
            type: "error",
            text: "Parallel tasdiqlash ziddiyati: bu xona hozirgina boshqa operator tomonidan band qilindi. Boshqa xona tanlang.",
          });
          setMoveOpen(true);
          await onUpdated();
          return;
        }
        setFeedback({ type: "error", text: "Tasdiqlashda xatolik yuz berdi." });
        return;
      }

      if (!data) {
        setFeedback({
          type: "error",
          text: "Bu bron holati allaqachon o'zgartirilgan. Ro'yxat yangilandi.",
        });
        await onUpdated();
        return;
      }

      await writeAuditLog({
        actorName: user.fullName,
        actorRole: user.role,
        category: "Veb-bron",
        action: "Onlayn bron tasdiqlandi",
        details: `${booking.booking_code} · ${booking.guest.full_name} · ${booking.room.room_number}-xona`,
      });

      setFeedback({
        type: "success",
        text: `${booking.booking_code} tasdiqlandi va xona band qilindi.`,
      });
      await onUpdated();
    } finally {
      setBusy(false);
    }
  };

  // 2. Joylashtirish
  const handleCheckIn = async () => {
    setFeedback(null);
    if (booking.room.operational_status !== "faol") {
      setFeedback({
        type: "error",
        text: "Xona ta'mirda yoki yopilgan. Avval boshqa xonaga ko'chiring.",
      });
      return;
    }
    if (booking.room.cleaning_status === "zarar") {
      setFeedback({
        type: "error",
        text: "Xonada zarar qayd etilgan. Tozalash bo'limida zarar bartaraf etilmaguncha joylashtirib bo'lmaydi.",
      });
      return;
    }

    if (passportInput.trim() && !isValidPassport(passportInput.trim())) {
      setFeedback({
        type: "error",
        text: "Pasport formati noto'g'ri. Namuna: AA1234567 (2 ta katta lotin harfi va 7 ta raqam).",
      });
      return;
    }

    setBusy(true);
    try {
      if (passportInput.trim() && !booking.guest.passport_serial) {
        await supabase
          .from("guests")
          .update({ passport_serial: passportInput.trim() })
          .eq("id", booking.guest_id);
      }

      const { data, error } = await supabase
        .from("bookings")
        .update({ status: "joylashgan" })
        .eq("id", booking.id)
        .eq("status", "kutilmoqda")
        .select("id")
        .maybeSingle();

      if (error || !data) {
        setFeedback({
          type: "error",
          text: isOverlapConflictError(error)
            ? "Xona bandligi bo'yicha ziddiyat aniqlandi."
            : "Joylashtirishda xatolik yoki holat allaqachon o'zgargan.",
        });
        await onUpdated();
        return;
      }

      if (bookingRooms.length > 0) {
        await supabase
          .from("booking_rooms")
          .update({ status: "joylashgan" })
          .eq("booking_id", booking.id)
          .eq("status", "kutilmoqda");
      }

      await writeAuditLog({
        actorName: user.fullName,
        actorRole: user.role,
        category: "Joylashtirish",
        action: "Mehmon xonaga joylashtirildi",
        details: `${booking.booking_code} · ${booking.guest.full_name} -> ${booking.room.room_number}-xona`,
      });

      setFeedback({
        type: "success",
        text: `${booking.guest.full_name} ${booking.room.room_number}-xonaga joylashtirildi.`,
      });
      await onUpdated();
    } finally {
      setBusy(false);
    }
  };

  // 3. Chiqarish
  const handleCheckOut = async (settleRemaining: boolean) => {
    setFeedback(null);

    // Qarz bilan chiqarish: administrator yoki tasdiqlangan qarz ruxsatnomasi shart
    if (!settleRemaining && remainingDebt > 0 && user.role !== "administrator") {
      const { data: permits } = await supabase
        .from("debt_permissions")
        .select("id, debt_amount")
        .eq("booking_id", booking.id)
        .eq("status", "tasdiqlangan");
      const approvedDebt = (permits ?? []).reduce(
        (sum, p) => sum + (p.debt_amount ?? 0),
        0
      );
      if (approvedDebt < remainingDebt) {
        setFeedback({
          type: "error",
          text: `Qarz bilan chiqarish uchun administrator tasdiqlagan qarz ruxsatnomasi kerak (qarz: ${formatSom(
            remainingDebt
          )}). Kassa bo'limida ruxsat so'rang yoki to'lab chiqaring.`,
        });
        return;
      }
    }

    setBusy(true);
    try {
      const nextPaid = settleRemaining
        ? booking.total_amount
        : booking.paid_amount;

      if (settleRemaining && remainingDebt > 0) {
        const staffUuid = await resolveStaffUuidByLogin(user.login);
        const { txCode, receiptCode } = await nextPaymentCodes();
        const method: PaymentMethod =
          checkoutPayMethod === "naqd" ? "naqd" : "karta";
        const { error: payErr } = await supabase.from("payments").insert({
          tx_code: txCode,
          receipt_code: receiptCode,
          booking_id: booking.id,
          direction: "kirim",
          payment_method: method,
          cash_part: method === "naqd" ? remainingDebt : 0,
          card_part: method === "karta" ? remainingDebt : 0,
          amount: remainingDebt,
          description: limitNoteLength(
            `${booking.booking_code} chiqarish yakuniy to'lovi (${booking.room.room_number}-xona)`,
            300
          ),
          status: "muvaffaqiyatli",
          created_by: staffUuid,
        });

        if (payErr) {
          setFeedback({
            type: "error",
            text: "Yakuniy to'lovni yozishda xatolik yuz berdi.",
          });
          return;
        }
      }

      const { data, error } = await supabase
        .from("bookings")
        .update({
          status: "chiqgan",
          paid_amount: nextPaid,
        })
        .eq("id", booking.id)
        .eq("status", "joylashgan")
        .select("id")
        .maybeSingle();

      if (error || !data) {
        setFeedback({
          type: "error",
          text: "Chiqarishda xatolik yuz berdi.",
        });
        await onUpdated();
        return;
      }

      // Xona tozalash holatini 'tozalanmoqda' ga o'tkazish
      await supabase
        .from("rooms")
        .update({ cleaning_status: "tozalanmoqda" })
        .eq("id", booking.room_id);

      await Promise.all([
        writeNotification({
          title: `${booking.room.room_number}-xona bo'shadi`,
          message: `${booking.guest.full_name} chiqib ketdi. Xona tozalash navbatiga qo'shildi.`,
          category: "tozalash",
        }),
        writeAuditLog({
          actorName: user.fullName,
          actorRole: user.role,
          category: "Chiqarish",
          action: "Mehmon chiqarildi",
          details: `${booking.booking_code} · ${booking.guest.full_name} · ${booking.room.room_number}-xona${
            settleRemaining && remainingDebt > 0
              ? ` · ${formatSom(remainingDebt)} yakuniy to'lov`
              : ""
          }`,
        }),
      ]);

      setFeedback({
        type: "success",
        text: `Chiqarish yakunlandi. ${booking.room.room_number}-xona tozalash navbatiga o'tkazildi.`,
      });
      await onUpdated();
    } finally {
      setBusy(false);
    }
  };

  // 4. Xonani ko'chirish / Sana o'zgartirish
  const handleMoveBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const nextNights = diffNights(moveCheckIn, moveCheckOut);
    if (nextNights <= 0) {
      setFeedback({
        type: "error",
        text: "Chiqish sanasi kirish sanasidan keyin bo'lishi kerak.",
      });
      return;
    }
    if (moveBusyRoomIds.has(moveRoomId)) {
      setFeedback({
        type: "error",
        text: "Tanlangan xona bu sanalarda band. Boshqa xona tanlang.",
      });
      return;
    }

    const targetRoom = activeRooms.find((r) => r.id === moveRoomId);
    if (!targetRoom) {
      setFeedback({ type: "error", text: "Faol xona tanlanmagan." });
      return;
    }

    setBusy(true);
    try {
      const nextTotal = recalculatePrice
        ? targetRoom.base_price * nextNights
        : booking.total_amount;

      const { error } = await supabase
        .from("bookings")
        .update({
          room_id: targetRoom.id,
          check_in_date: moveCheckIn,
          check_out_date: moveCheckOut,
          total_amount: nextTotal,
        })
        .eq("id", booking.id);

      if (error) {
        setFeedback({
          type: "error",
          text: isOverlapConflictError(error)
            ? "Bazadagi bandlik ziddiyati: bu xona tanlangan sanalarda band."
            : "Xonani ko'chirishda xatolik yuz berdi.",
        });
        await onUpdated();
        return;
      }

      // Agar mehmon joylashgan holda boshqa xonaga ko'chirilgan bo'lsa, eski xona tozalanishi kerak
      if (
        booking.status === "joylashgan" &&
        targetRoom.id !== booking.room_id
      ) {
        await supabase
          .from("rooms")
          .update({ cleaning_status: "tozalanmoqda" })
          .eq("id", booking.room_id);
      }

      await writeAuditLog({
        actorName: user.fullName,
        actorRole: user.role,
        category: "Bron",
        action: "Bron ko'chirildi / tahrirlandi",
        details: `${booking.booking_code}: ${booking.room.room_number}-xona -> ${targetRoom.room_number}-xona (${moveCheckIn} -> ${moveCheckOut})`,
      });

      setMoveOpen(false);
      setFeedback({
        type: "success",
        text: `Bron ${targetRoom.room_number}-xonaga muvaffaqiyatli ko'chirildi.`,
      });
      await onUpdated();
    } finally {
      setBusy(false);
    }
  };

  // 5. Bekor qilish
  const handleCancelBooking = async () => {
    setFeedback(null);
    const reason = limitNoteLength(cancelReason.trim(), 220);
    if (reason.length < 3) {
      setFeedback({
        type: "error",
        text: "Bekor qilish sababini kamida 3 ta belgi bilan yozing.",
      });
      return;
    }

    setBusy(true);
    try {
      const mergedNote = booking.notes
        ? limitNoteLength(`${booking.notes} | Bekor: ${reason}`, 300)
        : limitNoteLength(`Bekor sababi: ${reason}`, 300);

      const { error } = await supabase
        .from("bookings")
        .update({
          status: "bekor_qilingan",
          notes: mergedNote,
        })
        .eq("id", booking.id)
        .in("status", ["tasdiqlash_kutilmoqda", "kutilmoqda"]);

      if (error) {
        setFeedback({
          type: "error",
          text: "Bronni bekor qilishda xatolik yuz berdi.",
        });
        return;
      }

      await writeAuditLog({
        actorName: user.fullName,
        actorRole: user.role,
        category: "Bron",
        action: "Bron bekor qilindi",
        details: `${booking.booking_code} · ${booking.guest.full_name} · Sabab: ${reason}`,
      });

      setCancelOpen(false);
      setFeedback({
        type: "success",
        text: `${booking.booking_code} bekor qilindi.`,
      });
      await onUpdated();
    } finally {
      setBusy(false);
    }
  };

  // 6. Alohida xonani chiqarish (Per-room Checkout D105, D106)
  const handlePerRoomCheckOut = async (br: BookingRoomItem) => {
    setFeedback(null);
    setBusy(true);
    try {
      const { error: brErr } = await supabase
        .from("booking_rooms")
        .update({
          status: "chiqgan",
          settled_at: new Date().toISOString(),
        })
        .eq("id", br.id);

      if (brErr) {
        setFeedback({
          type: "error",
          text: "Xonani chiqarishda xatolik yuz berdi.",
        });
        return;
      }

      await supabase
        .from("rooms")
        .update({ cleaning_status: "tozalanmoqda" })
        .eq("id", br.room_id);

      const remainingActive = bookingRooms.filter(
        (item) =>
          item.id !== br.id &&
          (item.status === "joylashgan" || item.status === "kutilmoqda")
      );

      if (remainingActive.length === 0) {
        await supabase
          .from("bookings")
          .update({ status: "chiqgan" })
          .eq("id", booking.id);
      }

      const roomNum = br.room?.room_number ?? "Xona";
      await writeAuditLog({
        actorName: user.fullName,
        actorRole: user.role,
        category: "Chiqarish",
        action: "Xona bo'yicha chiqarish bajarildi",
        details: `${booking.booking_code} · ${roomNum}-xona · Qolgan faol xonalar: ${remainingActive.length}`,
      });

      setFeedback({
        type: "success",
        text: `${roomNum}-xona chiqarildi va tozalashga o'tkazildi.${
          remainingActive.length === 0
            ? " Barcha xonalar chiqdi."
            : " Qolgan xonalar joylashgan holda qoldi."
        }`,
      });
      await onUpdated();
    } finally {
      setBusy(false);
    }
  };

  // 7. Kelishdan oldin bitta xonani bekor qilish (D108)
  const handleCancelSingleRoom = async (br: BookingRoomItem) => {
    setFeedback(null);
    const reason = limitNoteLength(roomCancelReason.trim(), 200);
    if (reason.length < 3) {
      setFeedback({
        type: "error",
        text: "Xonani bekor qilish sababini kiriting (kamida 3 belgi).",
      });
      return;
    }

    setBusy(true);
    try {
      const { error } = await supabase
        .from("booking_rooms")
        .update({
          status: "bekor_qilingan",
          cancellation_reason: reason,
        })
        .eq("id", br.id);

      if (error) {
        setFeedback({
          type: "error",
          text: "Xonani bekor qilishda xatolik yuz berdi.",
        });
        return;
      }

      const remainingActive = bookingRooms.filter(
        (item) => item.id !== br.id && item.status !== "bekor_qilingan"
      );

      if (remainingActive.length === 0) {
        await supabase
          .from("bookings")
          .update({
            status: "bekor_qilingan",
            cancellation_reason: reason,
          })
          .eq("id", booking.id);
      } else {
        const roomNights = Math.max(1, diffNights(br.check_in_date, br.check_out_date));
        const deducted = (br.agreed_rate ?? br.nightly_rate) * roomNights;
        const nextTotal = Math.max(0, booking.total_amount - deducted);
        await supabase
          .from("bookings")
          .update({ total_amount: nextTotal })
          .eq("id", booking.id);
      }

      setRoomCancelId(null);
      setRoomCancelReason("");
      setFeedback({
        type: "success",
        text: `${br.room?.room_number ?? ""}-xona bekor qilindi.`,
      });
      await onUpdated();
    } finally {
      setBusy(false);
    }
  };

  // 8. Avansni xonalar bo'yicha taqsimlash (D107)
  const handleSaveAllocations = async () => {
    setFeedback(null);
    const totalAllocated = bookingRooms.reduce(
      (sum, br) => sum + (allocMap[br.id] ?? 0),
      0
    );
    if (totalAllocated > booking.paid_amount) {
      setFeedback({
        type: "error",
        text: `Taqsimlangan summa (${formatSom(totalAllocated)}) jami to'langan summadan (${formatSom(
          booking.paid_amount
        )}) oshmasligi kerak.`,
      });
      return;
    }

    setBusy(true);
    try {
      for (const br of bookingRooms) {
        const amt = allocMap[br.id] ?? 0;
        await supabase
          .from("booking_rooms")
          .update({ allocated_advance: amt })
          .eq("id", br.id);
      }

      const { data: latestPay } = await supabase
        .from("payments")
        .select("id")
        .eq("booking_id", booking.id)
        .eq("direction", "kirim")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (latestPay) {
        const staffUuid = await resolveStaffUuidByLogin(user.login);
        await supabase
          .from("payment_allocations")
          .delete()
          .eq("booking_id", booking.id);

        const rows = bookingRooms
          .filter((br) => (allocMap[br.id] ?? 0) > 0)
          .map((br) => ({
            payment_id: latestPay.id,
            booking_id: booking.id,
            booking_room_id: br.id,
            amount: allocMap[br.id] ?? 0,
            created_by: staffUuid,
          }));

        if (rows.length > 0) {
          await supabase.from("payment_allocations").insert(rows);
        }
      }

      setFeedback({
        type: "success",
        text: "Avans xonalar bo'yicha taqsimlandi.",
      });
      await onUpdated();
    } finally {
      setBusy(false);
    }
  };

  // 9. Bronni uzaytirish (D111)
  const handleExtendBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const extraNights = diffNights(booking.check_out_date, extendDate);
    if (extraNights <= 0) {
      setFeedback({
        type: "error",
        text: "Yangi chiqish sanasi joriy chiqish sanasidan keyin bo'lishi kerak.",
      });
      return;
    }

    const extendBusy = computeBusyRoomIds(
      allBookings,
      allBookingRooms,
      booking.check_out_date,
      extendDate,
      booking.id
    );
    if (extendBusy.has(booking.room_id)) {
      setFeedback({
        type: "error",
        text: `${booking.room.room_number}-xona uzaytirish sanalarida boshqa bron bilan band.`,
      });
      return;
    }

    setBusy(true);
    try {
      const addedCost = booking.room.base_price * extraNights;
      const nextTotal = booking.total_amount + addedCost;
      const { error } = await supabase
        .from("bookings")
        .update({
          check_out_date: extendDate,
          total_amount: nextTotal,
        })
        .eq("id", booking.id);

      if (error) {
        setFeedback({
          type: "error",
          text: isOverlapConflictError(error)
            ? "Xona bandligi ziddiyati tufayli uzaytirib bo'lmadi."
            : "Uzaytirishda xatolik yuz berdi.",
        });
        return;
      }

      if (bookingRooms.length > 0) {
        await supabase
          .from("booking_rooms")
          .update({ check_out_date: extendDate })
          .eq("booking_id", booking.id)
          .in("status", ["kutilmoqda", "joylashgan"]);
      }

      await writeAuditLog({
        actorName: user.fullName,
        actorRole: user.role,
        category: "Bron",
        action: "Bron muddati uzaytirildi",
        details: `${booking.booking_code} · +${extraNights} kecha (${extendDate}) · +${formatSom(addedCost)}`,
      });

      setExtendOpen(false);
      setFeedback({
        type: "success",
        text: `Bron ${extendDate} gacha uzaytirildi (+${formatSom(addedCost)}).`,
      });
      await onUpdated();
    } finally {
      setBusy(false);
    }
  };

  // 10. Erta kelish / Kech ketish to'lovi
  const handleSaveEarlyLateFee = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const prevFee = booking.early_late_fee ?? 0;
    const diff = feeAmount - prevFee;
    const nextTotal = Math.max(0, booking.total_amount + diff);

    setBusy(true);
    try {
      const { error } = await supabase
        .from("bookings")
        .update({
          early_late_fee: feeAmount,
          early_late_reason: limitNoteLength(feeReason.trim(), 200) || null,
          total_amount: nextTotal,
        })
        .eq("id", booking.id);

      if (error) {
        setFeedback({ type: "error", text: "To'lovni saqlashda xatolik." });
        return;
      }

      setFeeOpen(false);
      setFeedback({
        type: "success",
        text: "Erta kelish / kech ketish to'lovi saqlandi.",
      });
      await onUpdated();
    } finally {
      setBusy(false);
    }
  };

  // 11. Erta ketish
  const handleEarlyDeparture = async () => {
    setFeedback(null);
    if (todayISO >= booking.check_out_date || todayISO <= booking.check_in_date) {
      setFeedback({
        type: "error",
        text: "Erta ketish faqat yashash davri ichida qo'llaniladi.",
      });
      return;
    }

    setBusy(true);
    try {
      const actualNights = Math.max(1, diffNights(booking.check_in_date, todayISO));
      const nextTotal =
        booking.room.base_price * actualNights + (booking.early_late_fee ?? 0);

      const { error } = await supabase
        .from("bookings")
        .update({
          check_out_date: todayISO,
          total_amount: nextTotal,
        })
        .eq("id", booking.id);

      if (error) {
        setFeedback({ type: "error", text: "Erta ketishni saqlashda xatolik." });
        return;
      }

      await writeAuditLog({
        actorName: user.fullName,
        actorRole: user.role,
        category: "Bron",
        action: "Erta ketish rasmiylashtirildi",
        details: `${booking.booking_code} · Yangi chiqish: ${todayISO} (${actualNights} kecha)`,
      });

      setFeedback({
        type: "success",
        text: `Chiqish sanasi ${todayISO} ga yangilandi.`,
      });
      await onUpdated();
    } finally {
      setBusy(false);
    }
  };

  // 12. Kelmadi
  const handleMarkNoShow = async () => {
    setFeedback(null);
    setBusy(true);
    try {
      const { error } = await supabase
        .from("bookings")
        .update({
          is_no_show: true,
          status: "bekor_qilingan",
          cancellation_reason: "Mehmon kelmadi",
        })
        .eq("id", booking.id);

      if (error) {
        setFeedback({ type: "error", text: "Kelmadi holatini belgilashda xatolik." });
        return;
      }

      await writeAuditLog({
        actorName: user.fullName,
        actorRole: user.role,
        category: "Bron",
        action: "Kelmadi deb belgilandi",
        details: `${booking.booking_code} · ${booking.guest.full_name}`,
      });

      setFeedback({
        type: "success",
        text: `${booking.booking_code} kelmadi sifatida yopildi.`,
      });
      await onUpdated();
    } finally {
      setBusy(false);
    }
  };

  // 13. Admin kelishilgan narx
  const handleSaveAgreedPrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user.role !== "administrator") return;
    setFeedback(null);
    if (agreedPriceInput <= 0 || agreedReasonInput.trim().length < 3) {
      setFeedback({
        type: "error",
        text: "Kelishilgan narx va sababni kiriting.",
      });
      return;
    }

    setBusy(true);
    try {
      const staffUuid = await resolveStaffUuidByLogin(user.login);
      const [srvSumRes, dmgSumRes] = await Promise.all([
        supabase
          .from("service_requests")
          .select("quantity, unit_price_snapshot, proposed_price")
          .eq("booking_id", booking.id)
          .eq("charge_recorded", true),
        supabase
          .from("cleaning_inspections")
          .select("damage_amount")
          .eq("booking_id", booking.id)
          .gt("damage_amount", 0),
      ]);
      const recordedServicesSum = (srvSumRes.data ?? []).reduce(
        (sum, r) => sum + Number(r.proposed_price ?? r.unit_price_snapshot ?? 0) * Math.max(1, Number(r.quantity ?? 1)),
        0
      );
      const recordedDamagesSum = (dmgSumRes.data ?? []).reduce(
        (sum, d) => sum + Number(d.damage_amount ?? 0),
        0
      );

      const { error } = await supabase
        .from("bookings")
        .update({
          agreed_price: agreedPriceInput,
          agreed_price_reason: limitNoteLength(agreedReasonInput.trim(), 200),
          agreed_price_by: staffUuid,
          total_amount:
            agreedPriceInput +
            (booking.early_late_fee ?? 0) +
            recordedServicesSum +
            recordedDamagesSum,
        })
        .eq("id", booking.id);

      if (error) {
        setFeedback({ type: "error", text: "Kelishilgan narxni saqlashda xatolik." });
        return;
      }

      await writeAuditLog({
        actorName: user.fullName,
        actorRole: user.role,
        category: "Moliya",
        action: "Admin kelishilgan narx o'rnatildi",
        details: `${booking.booking_code} · ${formatSom(agreedPriceInput)} · ${agreedReasonInput}`,
      });

      setAgreedOpen(false);
      setFeedback({
        type: "success",
        text: "Kelishilgan maxsus narx saqlandi.",
      });
      await onUpdated();
    } finally {
      setBusy(false);
    }
  };

  // 14. Mijoz o'zgartirish so'rovini ko'rib chiqish
  const handleResolveChangeRequest = async (
    cr: BookingChangeRequestItem,
    decision: "tasdiqlangan" | "rad_etilgan"
  ) => {
    setFeedback(null);
    setBusy(true);
    try {
      const staffUuid = await resolveStaffUuidByLogin(user.login);
      const reply = limitNoteLength(
        (crReplies[cr.id] ?? "").trim() ||
          (decision === "tasdiqlangan" ? "So'rov tasdiqlandi" : "So'rov rad etildi"),
        220
      );

      if (decision === "tasdiqlangan") {
        if (cr.request_type === "bekor_qilish") {
          await supabase
            .from("bookings")
            .update({
              status: "bekor_qilingan",
              cancellation_reason: `Mijoz so'rovi: ${cr.reason}`,
            })
            .eq("id", booking.id);
        } else if (
          cr.request_type === "sana_ozgartirish" &&
          cr.desired_check_in &&
          cr.desired_check_out
        ) {
          const nextNights = Math.max(
            1,
            diffNights(cr.desired_check_in, cr.desired_check_out)
          );
          const { error: updErr } = await supabase
            .from("bookings")
            .update({
              check_in_date: cr.desired_check_in,
              check_out_date: cr.desired_check_out,
              total_amount: booking.room.base_price * nextNights,
            })
            .eq("id", booking.id);

          if (updErr) {
            setFeedback({
              type: "error",
              text: isOverlapConflictError(updErr)
                ? "Yangi sanalarda xona band. So'rovni tasdiqlab bo'lmadi."
                : "Sanalarni yangilashda xatolik.",
            });
            return;
          }
        }
      }

      await supabase
        .from("booking_change_requests")
        .update({
          status: decision,
          staff_reply: reply,
          reviewed_by: staffUuid,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", cr.id);

      setFeedback({
        type: "success",
        text:
          decision === "tasdiqlangan"
            ? "Mijoz so'rovi tasdiqlandi."
            : "Mijoz so'rovi rad etildi.",
      });
      await onUpdated();
    } finally {
      setBusy(false);
    }
  };

  const canModify =
    booking.status === "tasdiqlash_kutilmoqda" ||
    booking.status === "kutilmoqda" ||
    booking.status === "joylashgan";

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b"
        style={{ borderColor: "var(--border-1)" }}
      >
        <div className="flex items-center gap-2.5">
          <StatusPill
            label={BOOKING_STATUS_LABELS[booking.status]}
            tone={STATUS_TONES[booking.status] ?? "bosh"}
          />
        </div>
        <button
          type="button"
          onClick={onSwitchToCreate}
          className="px-2.5 py-1 rounded-[5px] border text-[11px] font-medium flex items-center gap-1 cursor-pointer"
          style={{
            background: "var(--bg-control)",
            borderColor: "var(--border-1)",
            color: "var(--text-1)",
          }}
        >
          <Plus size={12} />
          <span>Yangi bron</span>
        </button>
      </div>

      {/* Mehmon va Xona xulosasi */}
      <div
        className="p-3.5 rounded-[8px] border flex flex-col gap-2.5"
        style={{
          background: "var(--bg-card-inner)",
          borderColor: "var(--border-1)",
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div
              className="text-[14px] font-bold flex items-center gap-1.5"
              style={{ color: "var(--text-0)" }}
            >
              <span>{booking.guest.full_name}</span>
              {booking.guest.is_vip && (
                <span
                  className="text-[10px] font-semibold px-1.5 py-0.5 rounded"
                  style={{ color: "var(--vip-text)" }}
                >
                  VIP
                </span>
              )}
            </div>
            <div
              className="text-[11.5px] font-mono mt-0.5"
              style={{ color: "var(--text-2)" }}
            >
              {booking.guest.phone}
            </div>
          </div>
          <div className="text-right">
            <div
              className="text-[12.5px] font-semibold"
              style={{ color: "var(--text-0)" }}
            >
              {booking.room.room_number}-xona
            </div>
            <div className="text-[10.5px]" style={{ color: "var(--text-3)" }}>
              {booking.room.category} ({booking.room.floor}-qavat)
            </div>
          </div>
        </div>

        <div
          className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t text-[11px]"
          style={{ borderColor: "var(--border-1)" }}
        >
          <div>
            <span style={{ color: "var(--text-3)" }}>Muddat: </span>
            <span className="font-medium" style={{ color: "var(--text-1)" }}>
              {formatShortUzDate(booking.check_in_date)} &rarr;{" "}
              {formatShortUzDate(booking.check_out_date)} ({nights} kecha)
            </span>
          </div>
          <div className="sm:text-right">
            <span style={{ color: "var(--text-3)" }}>Tarif: </span>
            <span className="font-medium" style={{ color: "var(--text-1)" }}>
              {BOARD_SHORT_LABELS[booking.board_type]}
            </span>
          </div>
          <div>
            <span style={{ color: "var(--text-3)" }}>Pasport: </span>
            <span className="font-mono" style={{ color: "var(--text-1)" }}>
              {maskPassport(booking.guest.passport_serial)}
            </span>
          </div>
          <div className="sm:text-right">
            <span style={{ color: "var(--text-3)" }}>Manba: </span>
            <span style={{ color: "var(--text-1)" }}>
              {booking.source === "veb_onlayn" ? "Veb-onlayn" : "Resepsion"}
            </span>
          </div>
        </div>
      </div>

      {/* Moliyaviy balans */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div
          className="p-2.5 rounded-[7px] border"
          style={{
            background: "var(--bg-control)",
            borderColor: "var(--border-1)",
          }}
        >
          <div className="text-[9.5px] uppercase" style={{ color: "var(--text-3)" }}>
            Jami Hisob
          </div>
          <div
            className="text-[13px] font-bold tabular-nums mt-0.5"
            style={{ color: "var(--text-0)" }}
          >
            {formatSom(booking.total_amount)}
          </div>
        </div>
        <div
          className="p-2.5 rounded-[7px] border"
          style={{
            background: "var(--bg-control)",
            borderColor: "var(--border-1)",
          }}
        >
          <div className="text-[9.5px] uppercase" style={{ color: "var(--text-3)" }}>
            To&apos;langan
          </div>
          <div
            className="text-[13px] font-bold tabular-nums mt-0.5"
            style={{ color: "var(--success-text)" }}
          >
            {formatSom(booking.paid_amount)}
          </div>
        </div>
        <div
          className="p-2.5 rounded-[7px] border"
          style={{
            background: "var(--bg-control)",
            borderColor: "var(--border-1)",
          }}
        >
          <div className="text-[9.5px] uppercase" style={{ color: "var(--text-3)" }}>
            Qoldiq Qarz
          </div>
          <div
            className="text-[13px] font-bold tabular-nums mt-0.5"
            style={{
              color:
                remainingDebt > 0 ? "var(--warning-text)" : "var(--text-2)",
            }}
          >
            {formatSom(remainingDebt)}
          </div>
        </div>
      </div>

      {booking.notes && (
        <div
          className="px-3 py-2 rounded-[6px] border text-[11px]"
          style={{
            background: "var(--bg-control)",
            borderColor: "var(--border-1)",
            color: "var(--text-2)",
          }}
        >
          <strong style={{ color: "var(--text-1)" }}>Izoh:</strong>{" "}
          {booking.notes}
        </div>
      )}

      {/* Hold muddati ogohlantirishi (48 soat) */}
      {booking.hold_expires_at &&
        (booking.status === "tasdiqlash_kutilmoqda" ||
          booking.status === "kutilmoqda") && (() => {
          const msLeft =
            new Date(booking.hold_expires_at).getTime() - Date.now();
          const hoursLeft = Math.round(msLeft / 3_600_000);
          if (hoursLeft <= 48) {
            return (
              <div
                className="px-3 py-2 rounded-[6px] border text-[11px] flex items-center gap-2"
                style={{
                  background: "var(--warning-tint)",
                  borderColor: "var(--warning-line)",
                  color: "var(--warning-text)",
                }}
              >
                <AlertTriangle size={14} className="shrink-0" />
                <span>
                  {hoursLeft > 0
                    ? `Bandlik muddati (Hold) tugashiga ${hoursLeft} soat qoldi.`
                    : "Bandlik muddati (48 soatlik Hold) tugagan!"}
                </span>
              </div>
            );
          }
          return null;
        })()}

      {/* Multi-room Xonalar Ro'yxati va Avans Taqsimoti */}
      {bookingRooms.length > 0 && (
        <div
          className="p-3 rounded-[8px] border flex flex-col gap-2.5"
          style={{
            background: "var(--bg-card-inner)",
            borderColor: "var(--border-1)",
          }}
        >
          <div className="flex items-center justify-between">
            <span
              className="text-[11px] font-bold uppercase tracking-[0.05em]"
              style={{ color: "var(--text-1)" }}
            >
              Brondagi xonalar ({bookingRooms.length} ta)
            </span>
            {booking.paid_amount > 0 && (
              <span className="text-[10.5px]" style={{ color: "var(--text-3)" }}>
                Jami avans: {formatSom(booking.paid_amount)}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-2">
            {bookingRooms.map((br) => {
              const roomNum = br.room?.room_number ?? "-";
              const roomCat = br.room?.category ?? "";
              return (
                <div
                  key={br.id}
                  className="p-2.5 rounded-[6px] border flex flex-col gap-1.5 text-[11px]"
                  style={{
                    background: "var(--bg-control)",
                    borderColor: "var(--border-1)",
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <strong style={{ color: "var(--text-0)" }}>
                        {roomNum}-xona
                      </strong>{" "}
                      <span style={{ color: "var(--text-3)" }}>
                        ({roomCat})
                      </span>
                      {br.guest_name && (
                        <span
                          className="ml-2"
                          style={{ color: "var(--text-2)" }}
                        >
                          · {br.guest_name}
                        </span>
                      )}
                    </div>
                    <StatusPill
                      label={BOOKING_STATUS_LABELS[br.status]}
                      tone={STATUS_TONES[br.status] ?? "bosh"}
                    />
                  </div>

                  <div
                    className="flex flex-wrap items-center justify-between gap-2 text-[10.5px]"
                    style={{ color: "var(--text-2)" }}
                  >
                    <span>
                      {formatShortUzDate(br.check_in_date)} &rarr;{" "}
                      {formatShortUzDate(br.check_out_date)} ·{" "}
                      {formatSom(br.agreed_rate ?? br.nightly_rate)}/tun
                    </span>

                    <div className="flex items-center gap-1.5">
                      {booking.status === "joylashgan" &&
                        (br.status === "joylashgan" ||
                          br.status === "kutilmoqda") && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handlePerRoomCheckOut(br)}
                            className="px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer"
                            style={{
                              borderColor: "var(--danger-line)",
                              color: "var(--danger-text)",
                            }}
                          >
                            Xonani chiqarish
                          </button>
                        )}
                      {(br.status === "kutilmoqda" ||
                        br.status === "tasdiqlash_kutilmoqda") &&
                        bookingRooms.length > 1 && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              setRoomCancelId(
                                roomCancelId === br.id ? null : br.id
                              )
                            }
                            className="px-2 py-0.5 rounded border text-[10px] cursor-pointer"
                            style={{
                              borderColor: "var(--border-1)",
                              color: "var(--danger-text)",
                            }}
                          >
                            Bekor qilish
                          </button>
                        )}
                    </div>
                  </div>

                  {roomCancelId === br.id && (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5 pt-1">
                      <input
                        type="text"
                        value={roomCancelReason}
                        onChange={(e) => setRoomCancelReason(e.target.value)}
                        placeholder="Bekor qilish sababi..."
                        className="pms-input flex-1 text-[10.5px] py-1"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleCancelSingleRoom(br)}
                        className="px-2 py-1 rounded text-[10px] font-semibold cursor-pointer shrink-0"
                        style={{
                          background: "var(--danger-tint)",
                          color: "var(--danger-text)",
                        }}
                      >
                        Tasdiqlash
                      </button>
                    </div>
                  )}

                  {booking.paid_amount > 0 && br.status !== "bekor_qilingan" && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t" style={{ borderColor: "var(--border-1)" }}>
                      <span className="text-[10px]" style={{ color: "var(--text-3)" }}>
                        Taqsimlangan avans:
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={
                          allocMap[br.id] ? formatSom(allocMap[br.id], false) : ""
                        }
                        onChange={(e) =>
                          setAllocMap((prev) => ({
                            ...prev,
                            [br.id]: sanitizePositiveAmount(e.target.value, 12),
                          }))
                        }
                        placeholder="0"
                        className="pms-input w-full sm:w-28 text-right font-mono text-[10.5px] py-0.5"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {booking.paid_amount > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={handleSaveAllocations}
              className="self-end px-3 py-1 rounded-[5px] border text-[10.5px] font-semibold cursor-pointer"
              style={{
                background: "var(--primary-subtle)",
                borderColor: "var(--primary-border)",
                color: "var(--text-0)",
              }}
            >
              Avans taqsimotini saqlash
            </button>
          )}
        </div>
      )}

      {/* Mijoz o'zgartirish so'rovlari (booking_change_requests) */}
      {changeRequests.length > 0 && (
        <div
          className="p-3 rounded-[8px] border flex flex-col gap-2"
          style={{
            background: "var(--bg-card-inner)",
            borderColor: "var(--primary-border)",
          }}
        >
          <div
            className="text-[11px] font-bold uppercase tracking-[0.05em]"
            style={{ color: "var(--text-0)" }}
          >
            Mijoz so&apos;rovlari ({changeRequests.length})
          </div>
          {changeRequests.map((cr) => (
            <div
              key={cr.id}
              className="p-2.5 rounded-[6px] border flex flex-col gap-1.5 text-[11px]"
              style={{
                background: "var(--bg-control)",
                borderColor: "var(--border-1)",
              }}
            >
              <div className="flex items-center justify-between">
                <strong style={{ color: "var(--text-0)" }}>
                  {cr.request_type === "sana_ozgartirish"
                    ? "Sana o'zgartirish"
                    : "Bekor qilish so'rovi"}
                </strong>
                <StatusPill
                  label={cr.status}
                  tone={
                    cr.status === "tasdiqlangan"
                      ? "success"
                      : cr.status === "rad_etilgan"
                      ? "danger"
                      : "warning"
                  }
                />
              </div>
              {cr.desired_check_in && cr.desired_check_out && (
                <div style={{ color: "var(--text-1)" }}>
                  Yangi muddat: {formatShortUzDate(cr.desired_check_in)} &rarr;{" "}
                  {formatShortUzDate(cr.desired_check_out)}
                </div>
              )}
              <div style={{ color: "var(--text-2)" }}>Sabab: {cr.reason}</div>
              {cr.status === "kutilmoqda" ? (
                <div className="flex flex-col gap-1.5 pt-1">
                  <input
                    type="text"
                    value={crReplies[cr.id] ?? ""}
                    onChange={(e) =>
                      setCrReplies((prev) => ({
                        ...prev,
                        [cr.id]: e.target.value,
                      }))
                    }
                    placeholder="Mijozga javob izohi..."
                    className="pms-input text-[11px] py-1"
                  />
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleResolveChangeRequest(cr, "tasdiqlangan")}
                      className="px-2.5 py-1 rounded text-[10.5px] font-semibold cursor-pointer"
                      style={{
                        background: "var(--success-tint)",
                        color: "var(--success-text)",
                      }}
                    >
                      Tasdiqlash
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleResolveChangeRequest(cr, "rad_etilgan")}
                      className="px-2.5 py-1 rounded text-[10.5px] font-semibold cursor-pointer"
                      style={{
                        background: "var(--danger-tint)",
                        color: "var(--danger-text)",
                      }}
                    >
                      Rad etish
                    </button>
                  </div>
                </div>
              ) : (
                cr.staff_reply && (
                  <div className="text-[10.5px]" style={{ color: "var(--text-3)" }}>
                    Javob: {cr.staff_reply}
                  </div>
                )
              )}
            </div>
          ))}
        </div>
      )}

      {/* Xabar / Xato */}
      {feedback && (
        <div
          className="px-3 py-2 rounded-[6px] border text-[11.5px]"
          style={{
            background:
              feedback.type === "error"
                ? "var(--danger-tint)"
                : "var(--success-tint)",
            borderColor:
              feedback.type === "error"
                ? "var(--danger-line)"
                : "var(--success-line)",
            color:
              feedback.type === "error"
                ? "var(--danger-text)"
                : "var(--success-text)",
          }}
        >
          {feedback.text}
        </div>
      )}

      {/* Holat bo'yicha asosiy amallar */}
      {booking.status === "tasdiqlash_kutilmoqda" && (
        <div className="flex flex-col gap-2.5">
          {conflictingBooking && (
            <div
              className="p-3 rounded-[6px] border text-[11px] flex items-start gap-2"
              style={{
                background: "var(--danger-tint)",
                borderColor: "var(--danger-line)",
                color: "var(--danger-text)",
              }}
            >
              <AlertTriangle size={15} className="shrink-0 mt-0.5" />
              <span>
                Diqqat: {booking.room.room_number}-xona bu sanalarda{" "}
                <strong>{conflictingBooking.booking_code}</strong> bilan band.
                Tasdiqlashdan oldin boshqa xonaga ko&apos;chiring.
              </span>
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={handleConfirmBooking}
            className="btn-primary-gradient active:scale-[0.985] w-full py-2.5 px-4 rounded-[6px] text-[12px] font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <CheckCircle2 size={15} />
            <span>
              {busy ? "Tekshirilmoqda..." : "Veb-bronni Tasdiqlash"}
            </span>
          </button>
        </div>
      )}

      {booking.status === "kutilmoqda" && (
        <div className="flex flex-col gap-2.5">
          {booking.room.cleaning_status !== "toza" && (
            <div
              className="p-2.5 rounded-[6px] border text-[11px] flex items-center gap-2"
              style={{
                background: "var(--warning-tint)",
                borderColor: "var(--warning-line)",
                color: "var(--warning-text)",
              }}
            >
              <AlertTriangle size={14} className="shrink-0" />
              <span>
                Xona holati:{" "}
                <strong>
                  {CLEANING_STATUS_LABELS[booking.room.cleaning_status]}
                </strong>
              </span>
            </div>
          )}

          {!booking.guest.passport_serial && (
            <div className="flex flex-col gap-1">
              <label
                className="text-[10px] font-semibold uppercase tracking-[0.06em]"
                style={{ color: "var(--text-2)" }}
              >
                Joylashtirish uchun pasport (ixtiyoriy, AA1234567)
              </label>
              <input
                type="text"
                value={passportInput}
                maxLength={9}
                onChange={(e) =>
                  setPassportInput(formatPassportInput(e.target.value))
                }
                placeholder="AA1234567"
                className="pms-input w-full font-mono"
              />
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={handleCheckIn}
            className="w-full py-2.5 px-4 rounded-[6px] border text-[12px] font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            style={{
              background: "var(--success-tint)",
              borderColor: "var(--success-line)",
              color: "var(--success-text)",
            }}
          >
            <LogIn size={15} />
            <span>{busy ? "Bajarilmoqda..." : "Joylashtirish"}</span>
          </button>
        </div>
      )}

      {booking.status === "joylashgan" && (
        <div className="flex flex-col gap-2.5">
          {remainingDebt > 0 ? (
            <div
              className="p-3 rounded-[7px] border flex flex-col gap-2.5"
              style={{
                background: "var(--bg-card-inner)",
                borderColor: "var(--warning-line)",
              }}
            >
              <div
                className="text-[11.5px] font-medium"
                style={{ color: "var(--warning-text)" }}
              >
                Mehmon hisobida {formatSom(remainingDebt)} qoldiq qarz mavjud.
              </div>
              <div className="flex items-center gap-2">
                {(["naqd", "karta"] as PaymentMethod[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setCheckoutPayMethod(m)}
                    className="px-2.5 py-1 rounded text-[11px] border capitalize cursor-pointer"
                    style={{
                      background:
                        checkoutPayMethod === m
                          ? "var(--primary-subtle)"
                          : "var(--bg-control)",
                      borderColor:
                        checkoutPayMethod === m
                          ? "var(--primary-border)"
                          : "var(--border-1)",
                      color:
                        checkoutPayMethod === m
                          ? "var(--text-0)"
                          : "var(--text-2)",
                    }}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleCheckOut(true)}
                  className="py-2 px-3 rounded-[6px] border text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    background: "var(--success-tint)",
                    borderColor: "var(--success-line)",
                    color: "var(--success-text)",
                  }}
                >
                  <LogOut size={13} />
                  <span>To&apos;lab chiqarish</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleCheckOut(false)}
                  className="py-2 px-3 rounded-[6px] border text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    background: "var(--danger-tint)",
                    borderColor: "var(--danger-line)",
                    color: "var(--danger-text)",
                  }}
                >
                  <LogOut size={13} />
                  <span>Qarz bilan chiqarish</span>
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleCheckOut(false)}
              className="w-full py-2.5 px-4 rounded-[6px] border text-[12px] font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              style={{
                background: "var(--danger-tint)",
                borderColor: "var(--danger-line)",
                color: "var(--danger-text)",
              }}
            >
              <LogOut size={15} />
              <span>{busy ? "Bajarilmoqda..." : "Chiqarish"}</span>
            </button>
          )}
        </div>
      )}

      {/* Qo'shimcha boshqaruv: Ko'chirish va Bekor qilish */}
      {canModify && (
        <div
          className="pt-3 border-t flex flex-col gap-2"
          style={{ borderColor: "var(--border-1)" }}
        >
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setMoveOpen((p) => !p);
                setCancelOpen(false);
              }}
              className="flex-1 min-w-[160px] py-2 px-3 rounded-[6px] border text-[11.5px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
              style={{
                background: moveOpen ? "var(--primary-subtle)" : "var(--bg-control)",
                borderColor: moveOpen ? "var(--primary-border)" : "var(--border-1)",
                color: "var(--text-1)",
              }}
            >
              <ArrowRightLeft size={13} />
              <span>Xonani ko&apos;chirish / Sana</span>
            </button>

            {(booking.status === "tasdiqlash_kutilmoqda" ||
              booking.status === "kutilmoqda") && (
              <button
                type="button"
                onClick={() => {
                  setCancelOpen((p) => !p);
                  setMoveOpen(false);
                }}
                className="py-2 px-3 rounded-[6px] border text-[11.5px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                style={{
                  background: cancelOpen
                    ? "var(--danger-tint)"
                    : "var(--bg-control)",
                  borderColor: cancelOpen
                    ? "var(--danger-line)"
                    : "var(--border-1)",
                  color: "var(--danger-text)",
                }}
              >
                <XCircle size={13} />
                <span>Bekor qilish</span>
              </button>
            )}
          </div>

          {/* Qo'shimcha tezkor amallar: Uzaytirish, Erta/Kech to'lov, Erta ketish, Kelmadi, Kelishilgan narx */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setExtendOpen((p) => !p);
                setFeeOpen(false);
                setAgreedOpen(false);
              }}
              className="px-2.5 py-1.5 rounded-[5px] border text-[10.5px] font-medium cursor-pointer"
              style={{
                background: extendOpen ? "var(--primary-subtle)" : "var(--bg-control)",
                borderColor: extendOpen ? "var(--primary-border)" : "var(--border-1)",
                color: "var(--text-1)",
              }}
            >
              Uzaytirish
            </button>
            <button
              type="button"
              onClick={() => {
                setFeeOpen((p) => !p);
                setExtendOpen(false);
                setAgreedOpen(false);
              }}
              className="px-2.5 py-1.5 rounded-[5px] border text-[10.5px] font-medium cursor-pointer"
              style={{
                background: feeOpen ? "var(--primary-subtle)" : "var(--bg-control)",
                borderColor: feeOpen ? "var(--primary-border)" : "var(--border-1)",
                color: "var(--text-1)",
              }}
            >
              Erta/Kech to&apos;lov
            </button>
            {booking.status === "joylashgan" &&
              todayISO < booking.check_out_date &&
              todayISO > booking.check_in_date && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleEarlyDeparture}
                  className="px-2.5 py-1.5 rounded-[5px] border text-[10.5px] font-medium cursor-pointer"
                  style={{
                    background: "var(--bg-control)",
                    borderColor: "var(--border-1)",
                    color: "var(--warning-text)",
                  }}
                >
                  Erta ketish
                </button>
              )}
            {booking.status === "kutilmoqda" && (
              <button
                type="button"
                disabled={busy}
                onClick={handleMarkNoShow}
                className="px-2.5 py-1.5 rounded-[5px] border text-[10.5px] font-medium cursor-pointer"
                style={{
                  background: "var(--bg-control)",
                  borderColor: "var(--border-1)",
                  color: "var(--danger-text)",
                }}
              >
                Kelmadi
              </button>
            )}
            {user.role === "administrator" && (
              <button
                type="button"
                onClick={() => {
                  setAgreedOpen((p) => !p);
                  setExtendOpen(false);
                  setFeeOpen(false);
                }}
                className="px-2.5 py-1.5 rounded-[5px] border text-[10.5px] font-medium cursor-pointer"
                style={{
                  background: agreedOpen ? "var(--primary-subtle)" : "var(--bg-control)",
                  borderColor: agreedOpen ? "var(--primary-border)" : "var(--border-1)",
                  color: "var(--primary)",
                }}
              >
                Kelishilgan narx (Admin)
              </button>
            )}
          </div>

          {extendOpen && (
            <form
              onSubmit={handleExtendBooking}
              className="p-3 rounded-[7px] border flex flex-col gap-2"
              style={{
                background: "var(--bg-card-inner)",
                borderColor: "var(--border-1)",
              }}
            >
              <div className="text-[11px] font-semibold" style={{ color: "var(--text-0)" }}>
                Chiqish sanasini uzaytirish
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <DatePicker
                  value={extendDate}
                  minDate={addDaysISO(booking.check_out_date, 1)}
                  onChange={(v) => {
                    if (v) setExtendDate(v);
                  }}
                  ariaLabel="Yangi chiqish sanasi"
                  clearable={false}
                  className="flex-1"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="btn-primary-gradient active:scale-[0.985] px-3 py-1.5 rounded-[6px] text-[11px] font-semibold cursor-pointer shrink-0"
                >
                  Uzaytirish
                </button>
              </div>
            </form>
          )}

          {feeOpen && (
            <form
              onSubmit={handleSaveEarlyLateFee}
              className="p-3 rounded-[7px] border flex flex-col gap-2"
              style={{
                background: "var(--bg-card-inner)",
                borderColor: "var(--border-1)",
              }}
            >
              <div className="text-[11px] font-semibold" style={{ color: "var(--text-0)" }}>
                Erta kelish / Kech ketish qo&apos;shimcha to&apos;lovi
              </div>
              <input
                type="text"
                inputMode="numeric"
                value={feeAmount ? formatSom(feeAmount, false) : ""}
                onChange={(e) =>
                  setFeeAmount(sanitizePositiveAmount(e.target.value, 12))
                }
                placeholder="Summa (so'm)"
                className="pms-input w-full font-mono"
              />
              <input
                type="text"
                value={feeReason}
                onChange={(e) => setFeeReason(e.target.value)}
                placeholder="Sababi (masalan: 18:00 gacha kech ketish)"
                className="pms-input w-full"
              />
              <button
                type="submit"
                disabled={busy}
                className="btn-primary-gradient active:scale-[0.985] py-1.5 px-3 rounded-[6px] text-[11px] font-semibold cursor-pointer"
              >
                Saqlash
              </button>
            </form>
          )}

          {agreedOpen && user.role === "administrator" && (
            <form
              onSubmit={handleSaveAgreedPrice}
              className="p-3 rounded-[7px] border flex flex-col gap-2"
              style={{
                background: "var(--bg-card-inner)",
                borderColor: "var(--primary-border)",
              }}
            >
              <div className="text-[11px] font-semibold" style={{ color: "var(--text-0)" }}>
                Kelishilgan maxsus narx (Faqat Administrator)
              </div>
              <input
                type="text"
                inputMode="numeric"
                value={agreedPriceInput ? formatSom(agreedPriceInput, false) : ""}
                onChange={(e) =>
                  setAgreedPriceInput(sanitizePositiveAmount(e.target.value, 12))
                }
                placeholder="Kelishilgan summa (so'm)"
                className="pms-input w-full font-mono"
              />
              <input
                type="text"
                value={agreedReasonInput}
                onChange={(e) => setAgreedReasonInput(e.target.value)}
                placeholder="Sababi (masalan: Doimiy hamkor chegirmasi)"
                className="pms-input w-full"
              />
              <button
                type="submit"
                disabled={busy}
                className="btn-primary-gradient active:scale-[0.985] py-1.5 px-3 rounded-[6px] text-[11px] font-semibold cursor-pointer"
              >
                Maxsus narxni qo&apos;llash
              </button>
            </form>
          )}

          {/* Ko'chirish formasi */}
          {moveOpen && (
            <form
              onSubmit={handleMoveBooking}
              className="p-3 rounded-[7px] border flex flex-col gap-2.5 mt-1"
              style={{
                background: "var(--bg-card-inner)",
                borderColor: "var(--border-1)",
              }}
            >
              <div
                className="text-[11px] font-semibold flex items-center gap-1.5"
                style={{ color: "var(--text-0)" }}
              >
                <Calendar size={13} />
                <span>Yangi Xona va Muddat</span>
              </div>
              <CustomSelect
                value={moveRoomId}
                onChange={setMoveRoomId}
                ariaLabel="Yangi xona"
                className="w-full"
                options={activeRooms.map((r) => {
                  const isBusy = moveBusyRoomIds.has(r.id);
                  return {
                    value: r.id,
                    label: `${r.room_number}-xona · ${r.category} (${formatSom(r.base_price, false)})${isBusy ? " — Band" : ""}`,
                    disabled: isBusy,
                  };
                })}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <DatePicker
                  value={moveCheckIn}
                  onChange={(v) => {
                    if (!v) return;
                    setMoveCheckIn(v);
                    if (v >= moveCheckOut) setMoveCheckOut(addDaysISO(v, 1));
                  }}
                  ariaLabel="Kirish sanasi"
                  clearable={false}
                />
                <DatePicker
                  value={moveCheckOut}
                  minDate={addDaysISO(moveCheckIn, 1)}
                  onChange={(v) => {
                    if (v) setMoveCheckOut(v);
                  }}
                  ariaLabel="Chiqish sanasi"
                  clearable={false}
                  className="[&>[role=dialog]]:!left-auto [&>[role=dialog]]:!right-0"
                />
              </div>
              <label
                className="flex items-center gap-2 text-[11px] cursor-pointer"
                style={{ color: "var(--text-2)" }}
              >
                <input
                  type="checkbox"
                  checked={recalculatePrice}
                  onChange={(e) => setRecalculatePrice(e.target.checked)}
                />
                <span>Yangi xona va kechalar soniga qarab summani qayta hisoblash</span>
              </label>
              <button
                type="submit"
                disabled={busy}
                className="btn-primary-gradient active:scale-[0.985] py-2 px-3 rounded-[6px] text-[11.5px] font-semibold cursor-pointer"
              >
                O&apos;zgarishlarni saqlash
              </button>
            </form>
          )}

          {/* Bekor qilish formasi */}
          {cancelOpen && (
            <div
              className="p-3 rounded-[7px] border flex flex-col gap-2 mt-1"
              style={{
                background: "var(--bg-card-inner)",
                borderColor: "var(--danger-line)",
              }}
            >
              <div className="flex items-center justify-between">
                <span
                  className="text-[11px] font-semibold"
                  style={{ color: "var(--danger-text)" }}
                >
                  Bekor qilish sababi
                </span>
                <span className="text-[10px]" style={{ color: "var(--text-3)" }}>
                  {cancelReason.length} / 220
                </span>
              </div>
              <textarea
                rows={2}
                maxLength={220}
                value={cancelReason}
                onChange={(e) =>
                  setCancelReason(limitNoteLength(e.target.value, 220))
                }
                placeholder="Mehmon rejasi o'zgardi..."
                className="pms-input w-full resize-none"
              />
              <button
                type="button"
                disabled={busy}
                onClick={handleCancelBooking}
                className="py-2 px-3 rounded-[6px] border text-[11.5px] font-semibold cursor-pointer"
                style={{
                  background: "var(--danger-tint)",
                  borderColor: "var(--danger-line)",
                  color: "var(--danger-text)",
                }}
              >
                Bekor qilishni tasdiqlash
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
