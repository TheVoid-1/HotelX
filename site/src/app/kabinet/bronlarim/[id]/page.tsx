"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Calendar, Sparkles, XCircle } from "lucide-react";
import { CabinetShell } from "@/components/kabinet/CabinetShell";
import { useCabinet } from "@/components/kabinet/CabinetContext";
import { CABINET_TEXT, formatCabinetMoney } from "@/components/kabinet/cabinetI18n";
import { StatusBadge } from "@/components/kabinet/StatusBadge";

interface BookingDetailData {
  id: string;
  booking_code: string;
  check_in_date: string;
  check_out_date: string;
  board_type: string;
  status: string;
  cancellation_reason: string | null;
  notes: string | null;
  is_owner: boolean;
  room: { room_number: string; category: string; floor: number | null } | null;
  booking_rooms: {
    id: string;
    room_number: string;
    category: string;
    guest_name: string | null;
    check_in_date: string;
    check_out_date: string;
    status: string;
  }[];
  bill: {
    room_charges: number;
    service_charges: number;
    early_late_fee: number;
    total_due: number;
    paid_amount: number;
    balance: number;
  } | null;
  service_requests: {
    id: string;
    service_name_snapshot: string;
    quantity: number;
    status: string;
    price_consent_status: string;
    proposed_price: number | null;
    unit_price_snapshot: number;
  }[];
  change_requests: {
    id: string;
    request_type: string;
    desired_check_in: string | null;
    desired_check_out: string | null;
    reason: string;
    status: string;
    staff_reply: string | null;
    created_at: string;
  }[];
}

export default function KabinetBookingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { lang } = useCabinet();
  const t = CABINET_TEXT[lang];
  const isRu = lang === "ru";

  const [booking, setBooking] = useState<BookingDetailData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch(`/api/kabinet/bookings/${id}`, { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json()) as {
          ok: boolean;
          error?: string;
          booking?: BookingDetailData;
        };
        if (!active) return;
        if (!res.ok || !data.ok || !data.booking) {
          setError(data.error ?? t.common.noData);
        } else {
          setBooking(data.booking);
        }
      })
      .catch(() => {
        if (active) setError(t.common.noData);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, t.common.noData]);

  const canModify =
    booking &&
    booking.is_owner &&
    booking.status !== "chiqgan" &&
    booking.status !== "bekor_qilingan";

  const canOrderService =
    booking && (booking.status === "kutilmoqda" || booking.status === "joylashgan");

  return (
    <CabinetShell>
      <div className="space-y-6">
        <Link
          href="/kabinet/bronlarim"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4A5568] hover:text-[#0D1B2A]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{t.common.back}</span>
        </Link>

        {loading ? (
          <div className="bg-white rounded-2xl border border-[#E8E1D6] p-8 text-center text-sm text-[#4A5568]">
            {t.common.loading}
          </div>
        ) : error || !booking ? (
          <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center text-sm text-rose-700">
            {error || t.common.noData}
          </div>
        ) : (
          <div className="space-y-6">
            <div className="bg-[#0D1B2A] text-white rounded-2xl p-6 border border-[#C5A880]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-xs font-mono text-[#C5A880]">
                  {booking.booking_code}
                </div>
                <h1
                  className="text-3xl font-semibold mt-1"
                  style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
                >
                  {booking.room
                    ? `${booking.room.room_number}-${t.common.room} · ${booking.room.category}`
                    : booking.booking_code}
                </h1>
                <p className="text-sm text-slate-300 mt-1">
                  {booking.check_in_date} — {booking.check_out_date} ·{" "}
                  {t.boardTypes[booking.board_type] ?? booking.board_type}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  status={booking.status}
                  label={t.bookingStatus[booking.status] ?? booking.status}
                />
                <StatusBadge
                  tone={booking.is_owner ? "gold" : "neutral"}
                  label={booking.is_owner ? t.common.ownerBadge : t.common.guestBadge}
                />
              </div>
            </div>

            {canModify || canOrderService ? (
              <div className="flex flex-wrap gap-3">
                {canOrderService ? (
                  <Link
                    href={`/kabinet/xizmatlar/sorov?booking_id=${booking.id}`}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0D1B2A] text-[#C5A880] border border-[#C5A880]/40 text-xs font-semibold hover:bg-[#132033]"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>{isRu ? "Заказать услугу" : "Xizmat buyurtma berish"}</span>
                  </Link>
                ) : null}
                {canModify ? (
                  <>
                    <Link
                      href={`/kabinet/bronlarim/${booking.id}/sana-ozgartirish`}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-[#0D1B2A] border border-[#D8CFC2] text-xs font-semibold hover:border-[#C5A880]"
                    >
                      <Calendar className="w-4 h-4 text-[#8B6F47]" />
                      <span>{isRu ? "Изменить даты" : "Sanani o'zgartirish"}</span>
                    </Link>
                    <Link
                      href={`/kabinet/bronlarim/${booking.id}/bekor-qilish`}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-rose-700 border border-rose-200 text-xs font-semibold hover:bg-rose-50"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>{isRu ? "Запросить отмену" : "Bekor qilish so'rovi"}</span>
                    </Link>
                  </>
                ) : null}
              </div>
            ) : null}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl border border-[#E8E1D6] p-6 space-y-4">
                <h2
                  className="text-2xl font-semibold text-[#0D1B2A]"
                  style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
                >
                  {isRu ? "Номера" : "Xonalar"}
                </h2>
                {booking.booking_rooms.length === 0 ? (
                  <div className="rounded-xl bg-[#FAF8F5] border border-[#E8E1D6] p-4 text-sm">
                    {booking.room
                      ? `${booking.room.room_number}-${t.common.room} (${booking.room.category})`
                      : "-"}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {booking.booking_rooms.map((br) => (
                      <div
                        key={br.id}
                        className="rounded-xl bg-[#FAF8F5] border border-[#E8E1D6] p-4 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <div className="text-sm font-semibold text-[#0D1B2A]">
                            {br.room_number}-{t.common.room} · {br.category}
                          </div>
                          <div className="text-xs text-[#718096] mt-0.5">
                            {br.check_in_date} — {br.check_out_date}
                            {br.guest_name ? ` · ${br.guest_name}` : ""}
                          </div>
                        </div>
                        <StatusBadge
                          status={br.status}
                          label={t.bookingStatus[br.status] ?? br.status}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {booking.is_owner && booking.bill ? (
                <div className="bg-white rounded-2xl border border-[#E8E1D6] p-6 space-y-3">
                  <h2
                    className="text-2xl font-semibold text-[#0D1B2A]"
                    style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
                  >
                    {isRu ? "Финансовая сводка" : "Hisob-kitob"}
                  </h2>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-[#4A5568]">
                        {isRu ? "Проживание" : "Xona haqi"}
                      </span>
                      <span className="font-medium">
                        {formatCabinetMoney(booking.bill.room_charges, lang)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#4A5568]">
                        {isRu ? "Услуги (начислено)" : "Xizmatlar (hisoblangan)"}
                      </span>
                      <span className="font-medium">
                        {formatCabinetMoney(booking.bill.service_charges, lang)}
                      </span>
                    </div>
                    {booking.bill.early_late_fee > 0 ? (
                      <div className="flex justify-between">
                        <span className="text-[#4A5568]">
                          {isRu ? "Ранний заезд / поздний выезд" : "Erta kirish / kech chiqish"}
                        </span>
                        <span className="font-medium">
                          {formatCabinetMoney(booking.bill.early_late_fee, lang)}
                        </span>
                      </div>
                    ) : null}
                    <div className="pt-2 border-t border-[#E8E1D6] flex justify-between font-semibold">
                      <span>{isRu ? "Итого" : "Jami"}</span>
                      <span>{formatCabinetMoney(booking.bill.total_due, lang)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-700">
                      <span>{isRu ? "Оплачено" : "To'langan"}</span>
                      <span>{formatCabinetMoney(booking.bill.paid_amount, lang)}</span>
                    </div>
                    <div className="flex justify-between font-semibold text-[#0D1B2A]">
                      <span>{isRu ? "Остаток" : "Qoldiq"}</span>
                      <span>{formatCabinetMoney(booking.bill.balance, lang)}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-white rounded-2xl border border-[#E8E1D6] p-6">
                  <h2
                    className="text-2xl font-semibold text-[#0D1B2A]"
                    style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
                  >
                    {isRu ? "Приватность данных" : "Ma'lumotlar maxfiyligi"}
                  </h2>
                  <p className="text-sm text-[#4A5568] mt-2">
                    {isRu
                      ? "Вы видите только свой номер и свои запросы на услуги. Общий счет бронирования доступен только владельцу брони."
                      : "Siz faqat o'zingizga biriktirilgan xona va o'z xizmat so'rovlaringizni ko'rasiz. Umumiy hisob-kitob faqat bron egasiga ko'rinadi."}
                  </p>
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-[#E8E1D6] p-6 space-y-4">
              <h2
                className="text-2xl font-semibold text-[#0D1B2A]"
                style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
              >
                {isRu ? "Запросы на услуги" : "Xizmat so'rovlari"}
              </h2>
              {booking.service_requests.length === 0 ? (
                <p className="text-sm text-[#718096]">
                  {isRu ? "Запросов по этой брони нет." : "Bu bron bo'yicha xizmat so'rovlari yo'q."}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {booking.service_requests.map((sr) => (
                    <Link
                      key={sr.id}
                      href={`/kabinet/xizmatlar/tarix/${sr.id}`}
                      className="flex items-center justify-between gap-3 rounded-xl bg-[#FAF8F5] border border-[#E8E1D6] p-4 hover:border-[#C5A880]"
                    >
                      <div>
                        <div className="text-sm font-medium text-[#0D1B2A]">
                          {sr.service_name_snapshot} ({sr.quantity}x)
                        </div>
                        <div className="text-xs text-[#718096]">
                          {formatCabinetMoney(
                            (sr.proposed_price ?? sr.unit_price_snapshot) * sr.quantity,
                            lang
                          )}
                        </div>
                      </div>
                      <StatusBadge
                        status={sr.status}
                        label={t.serviceStatus[sr.status] ?? sr.status}
                      />
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {booking.is_owner && booking.change_requests.length > 0 ? (
              <div className="bg-white rounded-2xl border border-[#E8E1D6] p-6 space-y-3">
                <h2
                  className="text-2xl font-semibold text-[#0D1B2A]"
                  style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
                >
                  {isRu ? "Запросы на изменение / отмену" : "O'zgartirish va bekor qilish so'rovlari"}
                </h2>
                <div className="space-y-2.5">
                  {booking.change_requests.map((cr) => (
                    <div
                      key={cr.id}
                      className="rounded-xl bg-[#FAF8F5] border border-[#E8E1D6] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-sm font-medium text-[#0D1B2A]">
                          {cr.request_type === "sana_ozgartirish"
                            ? isRu
                              ? `Изменение дат: ${cr.desired_check_in} — ${cr.desired_check_out}`
                              : `Sana o'zgartirish: ${cr.desired_check_in} — ${cr.desired_check_out}`
                            : isRu
                            ? "Запрос на отмену"
                            : "Bekor qilish so'rovi"}
                        </div>
                        <div className="text-xs text-[#4A5568] mt-0.5">{cr.reason}</div>
                        {cr.staff_reply ? (
                          <div className="text-xs text-[#8B6F47] mt-1">
                            {isRu ? "Ответ:" : "Javob:"} {cr.staff_reply}
                          </div>
                        ) : null}
                      </div>
                      <StatusBadge
                        status={cr.status}
                        label={t.changeStatus[cr.status] ?? cr.status}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </CabinetShell>
  );
}
