"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarCheck } from "lucide-react";
import { CabinetShell } from "@/components/kabinet/CabinetShell";
import { useCabinet } from "@/components/kabinet/CabinetContext";
import { CABINET_TEXT, formatCabinetMoney } from "@/components/kabinet/cabinetI18n";
import { StatusBadge } from "@/components/kabinet/StatusBadge";

interface BookingListItem {
  id: string;
  booking_code: string;
  check_in_date: string;
  check_out_date: string;
  board_type: string;
  status: string;
  is_owner: boolean;
  room: { room_number: string; category: string } | null;
  booking_rooms: { id: string; room_number: string; category: string }[];
  total_due: number | null;
  paid_amount: number | null;
  balance: number | null;
}

export default function KabinetBookingsPage() {
  const { lang } = useCabinet();
  const t = CABINET_TEXT[lang];
  const isRu = lang === "ru";

  const [bookings, setBookings] = useState<BookingListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/kabinet/bookings", { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error("fetch failed");
        return res.json();
      })
      .then((data: { bookings?: BookingListItem[] }) => {
        if (active) setBookings(data.bookings ?? []);
      })
      .catch(() => {
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <CabinetShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1
              className="text-3xl font-semibold text-[#0D1B2A]"
              style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
            >
              {t.nav.bookings}
            </h1>
            <p className="text-sm text-[#4A5568] mt-1">
              {isRu
                ? "Все ваши бронирования и прикрепленные номера"
                : "Barcha bronlaringiz va sizga biriktirilgan xonalar"}
            </p>
          </div>
          <Link
            href="/bron-sorovi"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D1B2A] text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#16293E] transition-colors"
          >
            <CalendarCheck className="w-4 h-4 text-[#C5A880]" />
            <span>{isRu ? "Новое бронирование" : "Yangi bron qilish"}</span>
          </Link>
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl border border-[#E8E1D6] p-8 text-center text-sm text-[#4A5568]">
            {t.common.loading}
          </div>
        ) : loadError ? (
          <div className="bg-rose-50 rounded-2xl border border-rose-200 p-6 text-center text-sm text-rose-800">
            {isRu
              ? "Не удалось загрузить бронирования. Обновите страницу."
              : "Bronlarni yuklashda xatolik yuz berdi. Sahifani yangilab ko'ring."}
          </div>
        ) : bookings.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E8E1D6] p-10 text-center">
            <CalendarCheck className="w-8 h-8 text-[#C5A880] mx-auto mb-3" />
            <p className="text-sm text-[#4A5568]">
              {isRu ? "Бронирования не найдены." : "Sizda hali bronlar mavjud emas."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {bookings.map((b) => (
              <Link
                key={b.id}
                href={`/kabinet/bronlarim/${b.id}`}
                className="bg-white rounded-2xl border border-[#E8E1D6] p-5 shadow-xs hover:border-[#C5A880] transition-colors flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-mono text-[#718096]">
                        {b.booking_code}
                      </div>
                      <h2 className="text-lg font-semibold text-[#0D1B2A] mt-0.5">
                        {b.room
                          ? `${b.room.room_number}-${t.common.room} · ${b.room.category}`
                          : b.booking_code}
                      </h2>
                    </div>
                    <StatusBadge
                      status={b.status}
                      label={t.bookingStatus[b.status] ?? b.status}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge
                      tone={b.is_owner ? "navy" : "neutral"}
                      label={b.is_owner ? t.common.ownerBadge : t.common.guestBadge}
                    />
                    {b.booking_rooms.length > 1 && b.is_owner ? (
                      <span className="text-xs text-[#718096]">
                        {b.booking_rooms.length} {t.common.room}
                      </span>
                    ) : null}
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-[#F0EAE0]">
                    <div>
                      <span className="text-[#718096]">
                        {isRu ? "Заезд:" : "Kirish:"}
                      </span>{" "}
                      <span className="font-medium text-[#0D1B2A]">
                        {b.check_in_date}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#718096]">
                        {isRu ? "Выезд:" : "Chiqish:"}
                      </span>{" "}
                      <span className="font-medium text-[#0D1B2A]">
                        {b.check_out_date}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#E8E1D6] text-xs">
                  {b.is_owner && b.total_due !== null ? (
                    <span className="text-[#4A5568]">
                      {isRu ? "Итого:" : "Jami:"}{" "}
                      <strong className="text-[#0D1B2A]">
                        {formatCabinetMoney(b.total_due, lang)}
                      </strong>
                    </span>
                  ) : (
                    <span className="text-[#718096]">
                      {t.boardTypes[b.board_type] ?? b.board_type}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 font-semibold text-[#8B6F47]">
                    <span>{t.common.details}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </CabinetShell>
  );
}
