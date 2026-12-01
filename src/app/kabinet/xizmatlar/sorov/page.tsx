"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { limitNoteLength } from "@/lib/validation";
import { CabinetShell } from "@/components/kabinet/CabinetShell";
import { useCabinet } from "@/components/kabinet/CabinetContext";
import { CABINET_TEXT, formatCabinetMoney } from "@/components/kabinet/cabinetI18n";
import { CustomSelect } from "@/components/ui/CustomSelect";

interface ServiceItem {
  id: string;
  name: string;
  category: string;
  price: number;
}

interface EligibleStay {
  booking_id: string;
  booking_code: string;
  booking_room_id: string | null;
  room_number: string;
  room_category: string;
  check_in_date: string;
  check_out_date: string;
}

function ServiceRequestFormInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { lang } = useCabinet();
  const t = CABINET_TEXT[lang];
  const isRu = lang === "ru";

  const [services, setServices] = useState<ServiceItem[]>([]);
  const [stays, setStays] = useState<EligibleStay[]>([]);
  const [bookingId, setBookingId] = useState(searchParams.get("booking_id") ?? "");
  const [serviceId, setServiceId] = useState(searchParams.get("service_id") ?? "");
  const [quantity, setQuantity] = useState(1);
  const [requestedDate, setRequestedDate] = useState("");
  const [requestedTime, setRequestedTime] = useState("");
  const [guestNote, setGuestNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/kabinet/service-requests", { cache: "no-store" })
      .then((res) =>
        res.ok ? res.json() : { services: [], eligible_stays: [] }
      )
      .then(
        (data: {
          services?: ServiceItem[];
          eligible_stays?: EligibleStay[];
        }) => {
          if (!active) return;
          const srvList = data.services ?? [];
          const stayList = data.eligible_stays ?? [];
          setServices(srvList);
          setStays(stayList);
          setBookingId((prev) =>
            prev && stayList.some((s) => s.booking_id === prev)
              ? prev
              : stayList[0]?.booking_id || ""
          );
          setServiceId((prev) =>
            prev && srvList.some((s) => s.id === prev)
              ? prev
              : srvList[0]?.id || ""
          );
        }
      )
      .catch(() => {
        if (!active) return;
        setError(
          isRu
            ? "Не удалось загрузить список услуг."
            : "Xizmatlar ro'yxatini yuklashda xatolik yuz berdi."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedService = services.find((s) => s.id === serviceId);
  const selectedStay = stays.find((s) => s.booking_id === bookingId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!bookingId || !serviceId) {
      setError(
        isRu ? "Выберите бронь и услугу." : "Bron va xizmatni tanlang."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/kabinet/service-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          booking_id: bookingId,
          booking_room_id: selectedStay?.booking_room_id ?? null,
          service_id: serviceId,
          quantity,
          requested_date: requestedDate || null,
          requested_time: requestedTime || null,
          guest_note: guestNote.trim() || null,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        service_request?: { id: string };
      };
      if (!res.ok || !data.ok) {
        setError(
          data.error ??
            (isRu ? "Ошибка при отправке запроса." : "So'rovni yuborishda xatolik.")
        );
        return;
      }
      if (data.service_request?.id) {
        router.push(`/kabinet/xizmatlar/tarix/${data.service_request.id}`);
      } else {
        router.push("/kabinet/xizmatlar/tarix");
      }
    } catch {
      setError(isRu ? "Ошибка сети." : "Tarmoq xatoligi.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <Link
        href="/kabinet/xizmatlar"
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
          {isRu ? "Заказ услуги" : "Xizmat so'rovi yuborish"}
        </h1>
        <p className="text-sm text-[#4A5568] mt-1">
          {isRu
            ? "Укажите удобное время и пожелания"
            : "Qulay sana, vaqt va qo'shimcha izohingizni kiriting"}
        </p>

        {loading ? (
          <p className="text-sm text-[#4A5568] mt-6">{t.common.loading}</p>
        ) : stays.length === 0 ? (
          <div className="mt-6 rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900">
            {isRu
              ? "Нет активных или подтвержденных броней для заказа услуги."
              : "Xizmat buyurtma berish uchun tasdiqlangan yoki faol bron topilmadi."}
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
            {error ? (
              <div className="rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">
                {error}
              </div>
            ) : null}

            <div>
              <label className="block text-xs font-medium text-[#132033] mb-1.5">
                {isRu ? "Бронь / Номер" : "Bron / Xona"}
              </label>
              <CustomSelect
                variant="resort"
                value={bookingId}
                onChange={setBookingId}
                ariaLabel={isRu ? "Бронь / Номер" : "Bron / Xona"}
                options={stays.map((st) => ({
                  value: st.booking_id,
                  label: `${st.booking_code} · ${st.room_number}-${t.common.room} (${st.check_in_date} — ${st.check_out_date})`,
                }))}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#132033] mb-1.5">
                {isRu ? "Услуга" : "Xizmat"}
              </label>
              <CustomSelect
                variant="resort"
                value={serviceId}
                onChange={setServiceId}
                ariaLabel={isRu ? "Услуга" : "Xizmat"}
                options={services.map((srv) => ({
                  value: srv.id,
                  label: `${srv.name} — ${formatCabinetMoney(srv.price, lang)}`,
                }))}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#132033] mb-1.5">
                  {isRu ? "Количество" : "Miqdor"}
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={quantity}
                  onChange={(e) =>
                    setQuantity(Math.min(20, Math.max(1, Number(e.target.value) || 1)))
                  }
                  className="w-full rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#0D1B2A] focus:outline-none focus:border-[#C5A880]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#132033] mb-1.5">
                  {isRu ? "Дата" : "Sana"}
                </label>
                <input
                  type="date"
                  value={requestedDate}
                  onChange={(e) => setRequestedDate(e.target.value)}
                  className="w-full rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#0D1B2A] focus:outline-none focus:border-[#C5A880]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#132033] mb-1.5">
                  {isRu ? "Время" : "Vaqt"}
                </label>
                <input
                  type="time"
                  value={requestedTime}
                  onChange={(e) => setRequestedTime(e.target.value)}
                  className="w-full rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#0D1B2A] focus:outline-none focus:border-[#C5A880]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#132033] mb-1.5">
                {isRu ? "Пожелания (до 300 символов)" : "Izoh (300 belgigacha)"}
              </label>
              <textarea
                rows={3}
                value={guestNote}
                onChange={(e) => setGuestNote(limitNoteLength(e.target.value, 300))}
                className="w-full rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#0D1B2A] focus:outline-none focus:border-[#C5A880]"
              />
              <div className="text-[11px] text-[#718096] text-right mt-1">
                {guestNote.length}/300
              </div>
            </div>

            {selectedService ? (
              <div className="rounded-xl bg-[#FAF8F5] border border-[#E8E1D6] px-4 py-3 flex items-center justify-between text-sm">
                <span className="text-[#4A5568]">
                  {isRu ? "Ориентировочная сумма:" : "Taxminiy summa:"}
                </span>
                <strong className="text-[#0D1B2A]">
                  {formatCabinetMoney(selectedService.price * quantity, lang)}
                </strong>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#0D1B2A] hover:bg-[#132033] text-[#C5A880] border border-[#C5A880]/40 py-2.5 text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {submitting ? t.common.submitting : t.common.submit}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function KabinetServiceRequestPage() {
  return (
    <CabinetShell>
      <Suspense fallback={<div className="p-8 text-center text-sm">...</div>}>
        <ServiceRequestFormInner />
      </Suspense>
    </CabinetShell>
  );
}
