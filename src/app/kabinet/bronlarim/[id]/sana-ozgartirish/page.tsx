"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { limitNoteLength } from "@/lib/validation";
import { CabinetShell } from "@/components/kabinet/CabinetShell";
import { useCabinet } from "@/components/kabinet/CabinetContext";
import { CABINET_TEXT } from "@/components/kabinet/cabinetI18n";

export default function KabinetDateChangePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { lang } = useCabinet();
  const t = CABINET_TEXT[lang];
  const isRu = lang === "ru";

  const [bookingStatus, setBookingStatus] = useState<string>("");
  const [bookingCode, setBookingCode] = useState<string>("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [loadingBooking, setLoadingBooking] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/kabinet/bookings/${id}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            booking?: {
              booking_code: string;
              status: string;
              check_in_date: string;
              check_out_date: string;
            };
          } | null
        ) => {
          if (!active || !data?.booking) return;
          setBookingCode(data.booking.booking_code);
          setBookingStatus(data.booking.status);
          setCheckIn(data.booking.check_in_date);
          setCheckOut(data.booking.check_out_date);
        }
      )
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingBooking(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const isInHouse = bookingStatus === "joylashgan";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!checkIn || !checkOut || checkOut <= checkIn) {
      setError(
        isRu
          ? "Дата выезда должна быть позже даты заезда."
          : "Chiqish sanasi kirish sanasidan keyin bo'lishi kerak."
      );
      return;
    }

    if (reason.trim().length < 3) {
      setError(
        isRu
          ? "Укажите причину (минимум 3 символа)."
          : "Sababni kiriting (kamida 3 ta belgi)."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/kabinet/change-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          booking_id: id,
          request_type: "sana_ozgartirish",
          desired_check_in: checkIn,
          desired_check_out: checkOut,
          reason: reason.trim(),
        }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(
          data.error ??
            (isRu ? "Не удалось отправить запрос." : "So'rovni yuborishda xatolik yuz berdi.")
        );
        return;
      }
      router.push(`/kabinet/bronlarim/${id}`);
    } catch {
      setError(isRu ? "Ошибка сети." : "Tarmoq xatoligi.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <CabinetShell>
      <div className="max-w-xl mx-auto space-y-6">
        <Link
          href={`/kabinet/bronlarim/${id}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4A5568] hover:text-[#0D1B2A]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{t.common.back}</span>
        </Link>

        <div className="bg-white rounded-2xl border border-[#E8E1D6] p-6 sm:p-8 shadow-xs">
          <h1
            className="text-3xl font-semibold text-[#0D1B2A]"
            style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
          >
            {isRu ? "Запрос на изменение дат" : "Sanani o'zgartirish so'rovi"}
            {bookingCode ? ` · ${bookingCode}` : ""}
          </h1>
          <p className="text-sm text-[#4A5568] mt-1">
            {isInHouse
              ? isRu
                ? "Вы уже заселены — можно изменить только дату выезда (продление проживания)."
                : "Siz hozir mehmonxonadasiz — faqat chiqish sanasini o'zgartira olasiz."
              : isRu
                ? "Заявка будет рассмотрена сотрудником ресепшн с учетом наличия номеров."
                : "So'rov resepsion xodimi tomonidan xonalar bandligiga qarab ko'rib chiqiladi."}
          </p>

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
            {error ? (
              <div className="rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">
                {error}
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#132033] mb-1.5">
                  {isRu ? "Новая дата заезда" : "Yangi kirish sanasi"}
                </label>
                <input
                  type="date"
                  min={isInHouse ? undefined : new Date().toLocaleDateString("en-CA")}
                  value={checkIn}
                  disabled={loadingBooking || isInHouse}
                  onChange={(e) => setCheckIn(e.target.value)}
                  className="w-full rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#0D1B2A] focus:outline-none focus:border-[#C5A880] disabled:opacity-65"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#132033] mb-1.5">
                  {isRu ? "Новая дата выезда" : "Yangi chiqish sanasi"}
                </label>
                <input
                  type="date"
                  min={checkIn || new Date().toLocaleDateString("en-CA")}
                  value={checkOut}
                  onChange={(e) => setCheckOut(e.target.value)}
                  className="w-full rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#0D1B2A] focus:outline-none focus:border-[#C5A880]"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#132033] mb-1.5">
                {isRu ? "Причина изменения" : "O'zgartirish sababi"}
              </label>
              <textarea
                rows={4}
                value={reason}
                onChange={(e) => setReason(limitNoteLength(e.target.value, 300))}
                placeholder={
                  isRu ? "Опишите причину переноса дат" : "Sanalarni o'zgartirish sababini yozing"
                }
                className="w-full rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#0D1B2A] focus:outline-none focus:border-[#C5A880]"
                required
              />
              <div className="text-[11px] text-[#718096] text-right mt-1">
                {reason.length}/300
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#0D1B2A] hover:bg-[#132033] text-[#C5A880] border border-[#C5A880]/40 py-2.5 text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {submitting ? t.common.submitting : t.common.submit}
            </button>
          </form>
        </div>
      </div>
    </CabinetShell>
  );
}
