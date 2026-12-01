"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { useActiveRole } from "@/components/shell/RoleContext";
import { useSound } from "@/components/shell/SoundProvider";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { DatePicker } from "@/components/ui/DatePicker";
import { formatSom } from "@/lib/format";
import {
  formatUzPhoneInput,
  isValidUzPhone,
  limitNoteLength,
  sanitizeGuestName,
  sanitizePositiveAmount,
} from "@/lib/validation";
import type {
  BoardType,
  BookingRoomItem,
  GuestItem,
  PaymentMethod,
  RoomItem,
} from "@/types/pms";
import {
  addDaysISO,
  BOARD_BUTTON_LABELS,
  computeBusyRoomIds,
  diffNights,
  EnrichedBooking,
  getTashkentTodayISO,
  nextBookingCode,
  nextPaymentCodes,
  isOverlapConflictError,
  resolveStaffUuidByLogin,
  writeAuditLog,
} from "./bookingUtils";

interface BookingFormPanelProps {
  rooms: RoomItem[];
  guests: GuestItem[];
  bookings: EnrichedBooking[];
  /** Barcha bronlarning xonalari (ko'p xonali bandlikni hisobga olish uchun) */
  bookingRooms?: BookingRoomItem[];
  initialGuestId?: string | null;
  initialRoomId?: string | null;
  initialCheckInDate?: string | null;
  onCreated: (bookingId: string) => Promise<void>;
}

const BOARD_OPTIONS: BoardType[] = ["RO", "BB", "HB", "FB"];

interface DraftRoomRow {
  key: string;
  roomId: string;
  guestName: string;
  guestPhone: string;
  checkIn: string;
  checkOut: string;
}

export function BookingFormPanel({
  rooms,
  guests,
  bookings,
  bookingRooms = [],
  initialGuestId,
  initialRoomId,
  initialCheckInDate,
  onCreated,
}: BookingFormPanelProps) {
  const { user } = useActiveRole();
  const { playConfirm } = useSound();
  const todayISO = useMemo(() => getTashkentTodayISO(), []);

  const [selectedGuestId, setSelectedGuestId] = useState<string>("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("+998 ");
  const [checkIn, setCheckIn] = useState(initialCheckInDate || todayISO);
  const [checkOut, setCheckOut] = useState(
    addDaysISO(initialCheckInDate || todayISO, 3)
  );
  const [roomId, setRoomId] = useState(initialRoomId || "");
  const [extraRooms, setExtraRooms] = useState<DraftRoomRow[]>([]);
  const [boardType, setBoardType] = useState<BoardType>("BB");
  const [totalAmount, setTotalAmount] = useState<number>(0);
  const [manualPriceEdited, setManualPriceEdited] = useState(false);
  const [initialPaid, setInitialPaid] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("naqd");
  const [cashPart, setCashPart] = useState<number>(0);
  const [cardPart, setCardPart] = useState<number>(0);
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Agar /taqvim yoki RoomMatrix dan ?room=...&date=... bilan kelgan bo'lsa
  useEffect(() => {
    if (initialCheckInDate) {
      setCheckIn(initialCheckInDate);
      setCheckOut(addDaysISO(initialCheckInDate, 3));
    }
    if (initialRoomId) {
      setRoomId(initialRoomId);
    }
  }, [initialRoomId, initialCheckInDate]);

  // Agar /mehmonlar dan ?guestId=... bilan kelgan bo'lsa
  useEffect(() => {
    if (!initialGuestId) return;
    const found = guests.find((g) => g.id === initialGuestId);
    if (found) {
      setSelectedGuestId(found.id);
      setFullName(found.full_name);
      setPhone(formatUzPhoneInput(found.phone));
    }
  }, [initialGuestId, guests]);

  const activeRooms = useMemo(
    () => rooms.filter((r) => r.operational_status === "faol"),
    [rooms]
  );

  const nights = useMemo(() => diffNights(checkIn, checkOut), [checkIn, checkOut]);

  // Tanlangan sanalarda band bo'lgan xonalar
  const busyRoomIds = useMemo(() => {
    if (nights <= 0) return new Set<string>();
    return computeBusyRoomIds(bookings, bookingRooms, checkIn, checkOut);
  }, [bookings, bookingRooms, checkIn, checkOut, nights]);

  // Bo'sh faol xonalar orasidan default xonani tanlash
  useEffect(() => {
    if (activeRooms.length === 0) return;
    const currentValid =
      roomId &&
      activeRooms.some((r) => r.id === roomId) &&
      !busyRoomIds.has(roomId);
    if (!currentValid) {
      const firstFree = activeRooms.find((r) => !busyRoomIds.has(r.id));
      if (firstFree) {
        setRoomId(firstFree.id);
      } else if (!roomId) {
        setRoomId(activeRooms[0].id);
      }
    }
  }, [activeRooms, busyRoomIds, roomId]);

  const selectedRoom = useMemo(
    () => activeRooms.find((r) => r.id === roomId) ?? null,
    [activeRooms, roomId]
  );

  // Avtomatik narx hisoblash (barcha tanlangan xonalar bo'yicha)
  useEffect(() => {
    if (manualPriceEdited || !selectedRoom || nights <= 0) return;
    let sum = selectedRoom.base_price * nights;
    for (const er of extraRooms) {
      const rObj = activeRooms.find((r) => r.id === er.roomId);
      const n = diffNights(er.checkIn, er.checkOut);
      if (rObj && n > 0) {
        sum += rObj.base_price * n;
      }
    }
    setTotalAmount(sum);
  }, [selectedRoom, nights, extraRooms, activeRooms, manualPriceEdited]);

  const handleAddExtraRoom = () => {
    const usedIds = new Set([roomId, ...extraRooms.map((r) => r.roomId)]);
    const candidate =
      activeRooms.find((r) => !usedIds.has(r.id) && !busyRoomIds.has(r.id)) ??
      activeRooms.find((r) => !usedIds.has(r.id)) ??
      activeRooms[0];
    if (!candidate) return;
    setExtraRooms((prev) => [
      ...prev,
      {
        key: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        roomId: candidate.id,
        guestName: "",
        guestPhone: "",
        checkIn,
        checkOut,
      },
    ]);
    setManualPriceEdited(false);
  };

  const handleRemoveExtraRoom = (key: string) => {
    setExtraRooms((prev) => prev.filter((r) => r.key !== key));
    setManualPriceEdited(false);
  };

  const handleSelectExistingGuest = (id: string) => {
    setSelectedGuestId(id);
    if (!id) {
      setFullName("");
      setPhone("+998 ");
      return;
    }
    const g = guests.find((item) => item.id === id);
    if (g) {
      setFullName(g.full_name);
      setPhone(formatUzPhoneInput(g.phone));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanName = sanitizeGuestName(fullName).trim();
    if (cleanName.length < 2) {
      setErrorMsg("Mehmon F.I.Sh. kamida 2 ta harfdan iborat bo'lishi kerak.");
      return;
    }
    if (!isValidUzPhone(phone)) {
      setErrorMsg("Telefon raqamini to'liq kiriting: +998 (XX) XXX-XX-XX.");
      return;
    }
    if (!selectedRoom) {
      setErrorMsg("Iltimos, faol xona tanlang.");
      return;
    }
    if (nights <= 0) {
      setErrorMsg("Chiqish sanasi kirish sanasidan kamida 1 kun keyin bo'lishi kerak.");
      return;
    }
    if (busyRoomIds.has(selectedRoom.id)) {
      setErrorMsg(
        `${selectedRoom.room_number}-xona tanlangan sanalarda band. Boshqa bo'sh xona tanlang.`
      );
      return;
    }
    if (totalAmount <= 0) {
      setErrorMsg("Jami summa 0 dan katta bo'lishi kerak.");
      return;
    }
    if (initialPaid > totalAmount) {
      setErrorMsg("Boshlang'ich to'lov jami summadan oshmasligi kerak.");
      return;
    }
    if (initialPaid > 0 && paymentMethod === "aralash") {
      if (cashPart + cardPart !== initialPaid) {
        setErrorMsg(
          `Aralash to'lovda Naqd + Karta yig'indisi (${formatSom(
            cashPart + cardPart
          )}) to'lov summasiga (${formatSom(initialPaid)}) teng bo'lishi kerak.`
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      // 1. Mehmonni aniqlash yoki yaratish
      let guestId = selectedGuestId;
      if (!guestId) {
        const { data: existing } = await supabase
          .from("guests")
          .select("id")
          .eq("phone", phone)
          .maybeSingle();

        if (existing) {
          guestId = existing.id;
        } else {
          const { data: insertedGuest, error: guestErr } = await supabase
            .from("guests")
            .insert({
              full_name: cleanName,
              phone,
              passport_serial: null,
              is_vip: false,
              notes: null,
            })
            .select("id")
            .single();

          if (guestErr || !insertedGuest) {
            setErrorMsg("Mehmon profilini saqlashda xatolik yuz berdi.");
            return;
          }
          guestId = insertedGuest.id;
        }
      }

      const staffUuid = user.id !== "loading" ? user.id : await resolveStaffUuidByLogin(user.login);
      const bookingCode = await nextBookingCode("BR");
      const cleanNotes = notes.trim() ? limitNoteLength(notes.trim(), 300) : null;

      // Barcha xonalarni yig'ish
      const allDraftRooms = [
        {
          room: selectedRoom,
          guestName: cleanName,
          guestPhone: phone,
          checkIn,
          checkOut,
        },
        ...extraRooms.map((er) => ({
          room: activeRooms.find((r) => r.id === er.roomId) ?? null,
          guestName: sanitizeGuestName(er.guestName).trim() || cleanName,
          guestPhone: isValidUzPhone(er.guestPhone) ? er.guestPhone : phone,
          checkIn: er.checkIn || checkIn,
          checkOut: er.checkOut || checkOut,
        })),
      ];

      if (allDraftRooms.some((item) => item.room === null)) {
        setErrorMsg(
          "Qo'shimcha xonalardan biri faol emas yoki topilmadi. Qatorni qayta tanlang."
        );
        return;
      }
      const draftRooms = allDraftRooms as Array<
        Omit<(typeof allDraftRooms)[number], "room"> & { room: RoomItem }
      >;

      // Takroriy xona tekshiruvi
      const seenRoomIds = new Set<string>();
      for (const item of draftRooms) {
        if (seenRoomIds.has(item.room.id)) {
          setErrorMsg(
            `${item.room.room_number}-xona bir necha marta tanlangan. Har bir qator uchun alohida xona tanlang.`
          );
          return;
        }
        seenRoomIds.add(item.room.id);
        if (diffNights(item.checkIn, item.checkOut) <= 0) {
          setErrorMsg(
            `${item.room.room_number}-xona uchun chiqish sanasi kirish sanasidan keyin bo'lishi kerak.`
          );
          return;
        }
        const rowBusy = computeBusyRoomIds(
          bookings,
          bookingRooms,
          item.checkIn,
          item.checkOut
        );
        if (rowBusy.has(item.room.id)) {
          setErrorMsg(
            `${item.room.room_number}-xona ${item.checkIn} — ${item.checkOut} oralig'ida band.`
          );
          return;
        }
      }

      const overallCheckIn = draftRooms.reduce(
        (min, r) => (r.checkIn < min ? r.checkIn : min),
        checkIn
      );
      const overallCheckOut = draftRooms.reduce(
        (max, r) => (r.checkOut > max ? r.checkOut : max),
        checkOut
      );

      // 2. Bronni kiritish (Postgres bookings_no_room_overlap exclusion cheklovi bilan)
      const { data: createdBooking, error: bookingErr } = await supabase
        .from("bookings")
        .insert({
          booking_code: bookingCode,
          guest_id: guestId,
          room_id: selectedRoom.id,
          check_in_date: overallCheckIn,
          check_out_date: overallCheckOut,
          board_type: boardType,
          source: "resepsion",
          status: "kutilmoqda",
          total_amount: totalAmount,
          paid_amount: initialPaid,
          notes: cleanNotes,
          created_by: staffUuid,
        })
        .select("id, booking_code")
        .single();

      if (bookingErr || !createdBooking) {
        if (isOverlapConflictError(bookingErr)) {
          setErrorMsg(
            "Ma'lumotlar bazasida ziddiyat: bu xona tanlangan sanalarda boshqa bron bilan band."
          );
        } else {
          setErrorMsg("Bronni saqlashda xatolik yuz berdi.");
        }
        return;
      }

      // 2b. booking_rooms yozuvlarini kiritish
      const roomRowsPayload = draftRooms.map((item, idx) => ({
        booking_id: createdBooking.id,
        room_id: item.room.id,
        guest_name: item.guestName,
        guest_phone: item.guestPhone,
        check_in_date: item.checkIn,
        check_out_date: item.checkOut,
        nightly_rate: item.room.base_price,
        status: "kutilmoqda",
        allocated_advance: idx === 0 ? initialPaid : 0,
        consumed_amount: 0,
      }));

      const { data: insertedBookingRooms, error: roomsInsertErr } = await supabase
        .from("booking_rooms")
        .insert(roomRowsPayload)
        .select("id");

      if (roomsInsertErr || !insertedBookingRooms) {
        // Atomiklik: xonalar yozilmasa yarim bron qolmasligi uchun bron o'chiriladi
        await supabase.from("bookings").delete().eq("id", createdBooking.id);
        setErrorMsg(
          isOverlapConflictError(roomsInsertErr)
            ? "Qo'shimcha xonalardan biri shu sanalarda boshqa bron bilan band. Bron saqlanmadi."
            : "Bron xonalarini saqlashda xatolik. Bron saqlanmadi, qayta urinib ko'ring."
        );
        return;
      }

      // 3. Boshlang'ich to'lov kiritilgan bo'lsa payments va payment_allocations jadvaliga yozish
      if (initialPaid > 0) {
        const { txCode, receiptCode } = await nextPaymentCodes();
        const finalCash =
          paymentMethod === "naqd"
            ? initialPaid
            : paymentMethod === "aralash"
            ? cashPart
            : 0;
        const finalCard =
          paymentMethod === "karta"
            ? initialPaid
            : paymentMethod === "aralash"
            ? cardPart
            : 0;

        const { data: createdPay } = await supabase
          .from("payments")
          .insert({
            tx_code: txCode,
            receipt_code: receiptCode,
            booking_id: createdBooking.id,
            direction: "kirim",
            payment_method: paymentMethod,
            cash_part: finalCash,
            card_part: finalCard,
            amount: initialPaid,
            description: limitNoteLength(
              `${createdBooking.booking_code} bron uchun oldindan to'lov (${selectedRoom.room_number}-xona)`,
              300
            ),
            status: "muvaffaqiyatli",
            created_by: staffUuid,
          })
          .select("id")
          .single();

        if (createdPay && insertedBookingRooms && insertedBookingRooms[0]) {
          await supabase.from("payment_allocations").insert({
            payment_id: createdPay.id,
            booking_id: createdBooking.id,
            booking_room_id: insertedBookingRooms[0].id,
            amount: initialPaid,
            created_by: staffUuid,
          });
        }
      }

      await writeAuditLog({
        actorName: user.fullName,
        actorRole: user.role,
        category: "Bron",
        action: "Yangi bron yaratildi",
        details: `${createdBooking.booking_code} · ${cleanName} · ${draftRooms
          .map((r) => `${r.room.room_number}-xona`)
          .join(", ")} (${overallCheckIn} -> ${overallCheckOut})`,
      });

      playConfirm();
      setSuccessMsg(
        `Bron ${createdBooking.booking_code} muvaffaqiyatli yaratildi.`
      );
      setSelectedGuestId("");
      setFullName("");
      setPhone("+998 ");
      setExtraRooms([]);
      setManualPriceEdited(false);
      setInitialPaid(0);
      setCashPart(0);
      setCardPart(0);
      setNotes("");

      await onCreated(createdBooking.id);
    } finally {
      setSubmitting(false);
    }
  };

  const freeCount = activeRooms.filter((r) => !busyRoomIds.has(r.id)).length;

  return (
    <div>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        {/* Mavjud mehmon tanlash */}
        <div className="flex flex-col gap-1">
          <label
            className="text-[10px] font-semibold uppercase tracking-[0.06em]"
            style={{ color: "var(--text-2)" }}
          >
            Bazadan mehmon tanlash (ixtiyoriy)
          </label>
          <CustomSelect
            value={selectedGuestId}
            onChange={handleSelectExistingGuest}
            ariaLabel="Bazadan mehmon tanlash"
            className="w-full"
            options={[
              { value: "", label: "Yangi mehmon sifatida kiritish" },
              ...guests.map((g) => ({
                value: g.id,
                label: `${g.full_name} · ${g.phone}${g.is_vip ? " (VIP)" : ""}`,
              })),
            ]}
          />
        </div>

        {/* Mehmon F.I.Sh. */}
        <div className="flex flex-col gap-1">
          <label
            className="text-[10px] font-semibold uppercase tracking-[0.06em]"
            style={{ color: "var(--text-2)" }}
          >
            Mehmon F.I.Sh.
          </label>
          <input
            type="text"
            value={fullName}
            maxLength={50}
            onChange={(e) => {
              setSelectedGuestId("");
              setFullName(sanitizeGuestName(e.target.value));
            }}
            placeholder="Ism va familiya..."
            className="pms-input w-full"
            required
          />
        </div>

        {/* Telefon Raqami (+998) */}
        <div className="flex flex-col gap-1">
          <label
            className="text-[10px] font-semibold uppercase tracking-[0.06em]"
            style={{ color: "var(--text-2)" }}
          >
            Telefon Raqami (+998)
          </label>
          <input
            type="text"
            inputMode="tel"
            value={phone}
            onChange={(e) => {
              setSelectedGuestId("");
              setPhone(formatUzPhoneInput(e.target.value));
            }}
            placeholder="+998 (__) ___-__-__"
            className="pms-input w-full font-mono"
            required
          />
        </div>

        {/* Kirish va Chiqish Sanalari */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="flex flex-col gap-1">
            <label
              className="text-[10px] font-semibold uppercase tracking-[0.06em]"
              style={{ color: "var(--text-2)" }}
            >
              Kirish Sanasi
            </label>
            <DatePicker
              value={checkIn}
              onChange={(nextIn) => {
                if (!nextIn) return;
                setCheckIn(nextIn);
                if (nextIn >= checkOut) {
                  setCheckOut(addDaysISO(nextIn, 1));
                }
              }}
              ariaLabel="Kirish sanasi"
              clearable={false}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label
              className="text-[10px] font-semibold uppercase tracking-[0.06em]"
              style={{ color: "var(--text-2)" }}
            >
              Chiqish Sanasi {nights > 0 ? `(${nights} kecha)` : ""}
            </label>
            <DatePicker
              value={checkOut}
              minDate={addDaysISO(checkIn, 1)}
              onChange={(v) => {
                if (v) setCheckOut(v);
              }}
              ariaLabel="Chiqish sanasi"
              clearable={false}
              className="[&>[role=dialog]]:!left-auto [&>[role=dialog]]:!right-0"
            />
          </div>
        </div>

        {/* Xona va Toifa */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <label
              className="text-[10px] font-semibold uppercase tracking-[0.06em]"
              style={{ color: "var(--text-2)" }}
            >
              Xona va Toifa
            </label>
            <span className="text-[10px]" style={{ color: "var(--text-3)" }}>
              Bo&apos;sh xonalar: {freeCount} ta
            </span>
          </div>
          <CustomSelect
            value={roomId}
            onChange={(val) => {
              setRoomId(val);
              setManualPriceEdited(false);
            }}
            ariaLabel="Xona va toifa"
            className="w-full"
            options={activeRooms.map((r) => {
              const isBusy = busyRoomIds.has(r.id);
              return {
                value: r.id,
                label: `${r.room_number}-xona · ${r.category} (${r.floor}-qavat) · ${formatSom(r.base_price, false)} so'm${isBusy ? " (Band)" : ""}`,
                disabled: isBusy,
              };
            })}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[10px]" style={{ color: "var(--text-3)" }}>
              Bir nechta xonali bron uchun qo&apos;shimcha xona qo&apos;shing
            </span>
            <button
              type="button"
              onClick={handleAddExtraRoom}
              className="px-2 py-1 rounded-[5px] border text-[10.5px] font-semibold flex items-center gap-1 cursor-pointer"
              style={{
                background: "var(--bg-control)",
                borderColor: "var(--border-1)",
                color: "var(--primary)",
              }}
            >
              <Plus size={11} />
              <span>Xona qo&apos;shish</span>
            </button>
          </div>
        </div>

        {/* Qo'shimcha xonalar ro'yxati */}
        {extraRooms.length > 0 && (
          <div className="flex flex-col gap-2">
            {extraRooms.map((er, index) => (
              <div
                key={er.key}
                className="p-2.5 rounded-[7px] border flex flex-col gap-2"
                style={{
                  background: "var(--bg-card-inner)",
                  borderColor: "var(--border-1)",
                }}
              >
                <div className="flex items-center justify-between">
                  <span
                    className="text-[10.5px] font-semibold"
                    style={{ color: "var(--text-1)" }}
                  >
                    Qo&apos;shimcha xona #{index + 2}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveExtraRoom(er.key)}
                    className="text-[10.5px] flex items-center gap-1 cursor-pointer"
                    style={{ color: "var(--danger-text)" }}
                  >
                    <Trash2 size={11} />
                    <span>Olib tashlash</span>
                  </button>
                </div>
                <CustomSelect
                  value={er.roomId}
                  onChange={(val) => {
                    setExtraRooms((prev) =>
                      prev.map((item) =>
                        item.key === er.key ? { ...item, roomId: val } : item
                      )
                    );
                    setManualPriceEdited(false);
                  }}
                  ariaLabel={`Qo'shimcha xona #${index + 2}`}
                  className="w-full"
                  triggerClassName="text-[11.5px]"
                  options={activeRooms.map((r) => ({
                    value: r.id,
                    label: `${r.room_number}-xona · ${r.category} · ${formatSom(r.base_price, false)} so'm`,
                  }))}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={er.guestName}
                    onChange={(e) =>
                      setExtraRooms((prev) =>
                        prev.map((item) =>
                          item.key === er.key
                            ? { ...item, guestName: sanitizeGuestName(e.target.value) }
                            : item
                        )
                      )
                    }
                    placeholder="Mehmon F.I.Sh. (ixtiyoriy)"
                    className="pms-input text-[11px]"
                  />
                  <input
                    type="text"
                    value={er.guestPhone}
                    onChange={(e) =>
                      setExtraRooms((prev) =>
                        prev.map((item) =>
                          item.key === er.key
                            ? { ...item, guestPhone: e.target.value }
                            : item
                        )
                      )
                    }
                    placeholder="Telefon (ixtiyoriy)"
                    className="pms-input text-[11px]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <DatePicker
                    value={er.checkIn}
                    onChange={(v) => {
                      if (!v) return;
                      setExtraRooms((prev) =>
                        prev.map((item) =>
                          item.key === er.key
                            ? {
                                ...item,
                                checkIn: v,
                                checkOut:
                                  v >= item.checkOut
                                    ? addDaysISO(v, 1)
                                    : item.checkOut,
                              }
                            : item
                        )
                      );
                      setManualPriceEdited(false);
                    }}
                    ariaLabel="Qo'shimcha xona kirish sanasi"
                    clearable={false}
                  />
                  <DatePicker
                    value={er.checkOut}
                    minDate={addDaysISO(er.checkIn, 1)}
                    onChange={(v) => {
                      if (!v) return;
                      setExtraRooms((prev) =>
                        prev.map((item) =>
                          item.key === er.key ? { ...item, checkOut: v } : item
                        )
                      );
                      setManualPriceEdited(false);
                    }}
                    ariaLabel="Qo'shimcha xona chiqish sanasi"
                    clearable={false}
                    className="[&>[role=dialog]]:!left-auto [&>[role=dialog]]:!right-0"
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Tarif Turi */}
        <div className="flex flex-col gap-1">
          <label
            className="text-[10px] font-semibold uppercase tracking-[0.06em]"
            style={{ color: "var(--text-2)" }}
          >
            Tarif Turi (Ovqatlanish)
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {BOARD_OPTIONS.map((b) => {
              const active = boardType === b;
              return (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBoardType(b)}
                  className="px-1.5 py-1.5 rounded-[5px] text-[10.5px] border transition-colors cursor-pointer text-center"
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
                  {BOARD_BUTTON_LABELS[b]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Jami Summa va Boshlang'ich To'lov */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="flex flex-col gap-1">
            <label
              className="text-[10px] font-semibold uppercase tracking-[0.06em]"
              style={{ color: "var(--text-2)" }}
            >
              Jami Summa (so&apos;m)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={totalAmount ? formatSom(totalAmount, false) : ""}
              onChange={(e) => {
                setManualPriceEdited(true);
                setTotalAmount(sanitizePositiveAmount(e.target.value, 12));
              }}
              placeholder="0"
              className="pms-input w-full font-mono tabular-nums"
              required
            />
          </div>
          <div className="flex flex-col gap-1">
            <label
              className="text-[10px] font-semibold uppercase tracking-[0.06em]"
              style={{ color: "var(--text-2)" }}
            >
              Oldindan To&apos;lov
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={initialPaid ? formatSom(initialPaid, false) : ""}
              onChange={(e) =>
                setInitialPaid(sanitizePositiveAmount(e.target.value, 12))
              }
              placeholder="0 (ixtiyoriy)"
              className="pms-input w-full font-mono tabular-nums"
            />
          </div>
        </div>

        {/* Agar oldindan to'lov > 0 bo'lsa to'lov usuli */}
        {initialPaid > 0 && (
          <div
            className="p-2.5 rounded-[6px] border flex flex-col gap-2"
            style={{
              background: "var(--bg-card-inner)",
              borderColor: "var(--border-1)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className="text-[10px] font-semibold uppercase"
                style={{ color: "var(--text-2)" }}
              >
                To&apos;lov usuli
              </span>
              <div className="flex flex-wrap gap-1">
                {(["naqd", "karta", "aralash"] as PaymentMethod[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setPaymentMethod(m);
                      if (m === "aralash" && cashPart + cardPart !== initialPaid) {
                        const half = Math.floor(initialPaid / 2);
                        setCashPart(half);
                        setCardPart(initialPaid - half);
                      }
                    }}
                    className="px-2 py-1 rounded text-[10px] border capitalize cursor-pointer"
                    style={{
                      background:
                        paymentMethod === m
                          ? "var(--primary-subtle)"
                          : "var(--bg-control)",
                      borderColor:
                        paymentMethod === m
                          ? "var(--primary-border)"
                          : "var(--border-1)",
                      color:
                        paymentMethod === m ? "var(--text-0)" : "var(--text-2)",
                    }}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {paymentMethod === "aralash" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  value={cashPart ? formatSom(cashPart, false) : ""}
                  onChange={(e) =>
                    setCashPart(sanitizePositiveAmount(e.target.value, 12))
                  }
                  placeholder="Naqd qism"
                  className="pms-input text-[11px] font-mono"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  value={cardPart ? formatSom(cardPart, false) : ""}
                  onChange={(e) =>
                    setCardPart(sanitizePositiveAmount(e.target.value, 12))
                  }
                  placeholder="Karta qism"
                  className="pms-input text-[11px] font-mono"
                />
              </div>
            )}
          </div>
        )}

        {/* Izoh */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <label
              className="text-[10px] font-semibold uppercase tracking-[0.06em]"
              style={{ color: "var(--text-2)" }}
            >
              Izoh (ixtiyoriy)
            </label>
            <span className="text-[10px]" style={{ color: "var(--text-3)" }}>
              {notes.length} / 300
            </span>
          </div>
          <textarea
            rows={2}
            value={notes}
            maxLength={300}
            onChange={(e) => setNotes(limitNoteLength(e.target.value, 300))}
            placeholder="Maxsus talablar, kelish vaqti..."
            className="pms-input w-full resize-none"
          />
        </div>

        {errorMsg && (
          <div
            className="px-3 py-2 rounded-[6px] border text-[11.5px]"
            style={{
              background: "var(--danger-tint)",
              borderColor: "var(--danger-line)",
              color: "var(--danger-text)",
            }}
          >
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div
            className="px-3 py-2 rounded-[6px] border text-[11.5px]"
            style={{
              background: "var(--success-tint)",
              borderColor: "var(--success-line)",
              color: "var(--success-text)",
            }}
          >
            {successMsg}
          </div>
        )}

        {/* Submit */}
        <div
          className="pt-3 mt-1 border-t"
          style={{ borderColor: "var(--border-1)" }}
        >
          <button
            type="submit"
            disabled={submitting}
            className="btn-primary-gradient active:scale-[0.985] w-full py-2.5 px-4 rounded-[6px] text-[12.5px] font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Check size={15} strokeWidth={2.5} />
            <span>
              {submitting ? "Saqlanmoqda..." : "Bronni Tasdiqlash va Saqlash"}
            </span>
          </button>
          <div
            className="text-[10px] text-center mt-2"
            style={{ color: "var(--text-3)" }}
          >
            Ma&apos;lumotlar avtomatik shaxmatka va ommaviy sayt bilan sinxronlanadi
          </div>
        </div>
      </form>
    </div>
  );
}
