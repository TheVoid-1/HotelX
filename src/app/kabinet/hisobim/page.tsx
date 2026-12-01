"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CreditCard, Info } from "lucide-react";
import { CabinetShell } from "@/components/kabinet/CabinetShell";
import { useCabinet } from "@/components/kabinet/CabinetContext";
import { CABINET_TEXT, formatCabinetMoney } from "@/components/kabinet/cabinetI18n";
import { StatusBadge } from "@/components/kabinet/StatusBadge";

interface BillingBooking {
  id: string;
  booking_code: string;
  check_in_date: string;
  check_out_date: string;
  status: string;
  is_owner: boolean;
  room: { room_number: string; category: string } | null;
  total_amount: number | null;
  agreed_price: number | null;
  early_late_fee: number | null;
  service_charges_total: number | null;
  total_due: number | null;
  paid_amount: number | null;
  balance: number | null;
}

export default function KabinetBillingPage() {
  const { lang } = useCabinet();
  const t = CABINET_TEXT[lang];
  const isRu = lang === "ru";

  const [bookings, setBookings] = useState<BillingBooking[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/kabinet/bookings", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { bookings: [] }))
      .then((data: { bookings?: BillingBooking[] }) => {
        if (active) setBookings((data.bookings ?? []).filter((b) => b.is_owner));
      })
      .catch(() => {
        if (active) setBookings([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const totalDue = bookings.reduce((sum, b) => sum + (b.total_due ?? 0), 0);
  const totalPaid = bookings.reduce((sum, b) => sum + (b.paid_amount ?? 0), 0);
  const totalBalance = bookings.reduce((sum, b) => sum + (b.balance ?? 0), 0);

  return (
    <CabinetShell>
      <div className="space-y-6">
        <div>
          <h1
            className="text-3xl font-semibold text-[#0D1B2A]"
            style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
          >
            {t.nav.billing}
          </h1>
          <p className="text-sm text-[#4A5568] mt-1">
            {isRu
              ? "Детализация начислений за проживание и услуги по вашим броням"
              : "Bronlaringiz bo'yicha xona, qo'shimcha xizmatlar va to'lovlar hisob-kitobi"}
          </p>
        </div>

        <div className="rounded-xl bg-[#FAF8F5] border border-[#C5A880]/40 p-4 flex items-start gap-3">
          <Info className="w-4 h-4 text-[#8B6F47] shrink-0 mt-0.5" />
          <p className="text-xs text-[#4A5568]">
            {isRu
              ? "Онлайн-оплата через кабинет не производится. Все расчеты выполняются на стойке ресепшн (наличными или картой)."
              : "Kabinet orqali onlayn to'lov amalga oshirilmaydi. Barcha to'lovlar mehmonxona resepsionida (naqd yoki karta orqali) qabul qilinadi."}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-[#E8E1D6] p-5">
            <div className="text-xs text-[#718096]">
              {isRu ? "Всего начислено" : "Jami hisoblangan"}
            </div>
            <div className="text-xl font-bold text-[#0D1B2A] mt-1">
              {formatCabinetMoney(totalDue, lang)}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-[#E8E1D6] p-5">
            <div className="text-xs text-[#718096]">
              {isRu ? "Оплачено" : "To'langan"}
            </div>
            <div className="text-xl font-bold text-emerald-700 mt-1">
              {formatCabinetMoney(totalPaid, lang)}
            </div>
          </div>
          <div className="bg-[#0D1B2A] text-white rounded-2xl border border-[#C5A880]/30 p-5">
            <div className="text-xs text-[#C5A880]">
              {isRu ? "Остаток" : "Qolgan summa"}
            </div>
            <div className="text-xl font-bold mt-1">
              {formatCabinetMoney(totalBalance, lang)}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl border border-[#E8E1D6] p-8 text-center text-sm text-[#4A5568]">
            {t.common.loading}
          </div>
        ) : bookings.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E8E1D6] p-10 text-center">
            <CreditCard className="w-8 h-8 text-[#C5A880] mx-auto mb-3" />
            <p className="text-sm text-[#4A5568]">
              {isRu
                ? "У вас нет броней с доступом к счету."
                : "Sizda hisob-kitob ma'lumotlari mavjud bronlar topilmadi."}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {bookings.map((b) => {
              const totalDueVal = b.total_due ?? b.total_amount ?? 0;
              const servicesVal = b.service_charges_total ?? 0;
              const earlyLateVal = b.early_late_fee ?? 0;
              const roomCharges = Math.max(
                0,
                totalDueVal - servicesVal - earlyLateVal
              );
              return (
                <div
                  key={b.id}
                  className="bg-white rounded-2xl border border-[#E8E1D6] p-5 shadow-xs space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-mono text-[#718096]">
                        {b.booking_code} · {b.check_in_date} — {b.check_out_date}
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

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-3 border-t border-[#F0EAE0]">
                    <div>
                      <div className="text-[#718096]">
                        {isRu ? "Проживание" : "Xona haqi"}
                      </div>
                      <div className="font-semibold text-[#0D1B2A] mt-0.5">
                        {formatCabinetMoney(roomCharges, lang)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#718096]">
                        {isRu ? "Услуги" : "Xizmatlar"}
                      </div>
                      <div className="font-semibold text-[#0D1B2A] mt-0.5">
                        {formatCabinetMoney(b.service_charges_total ?? 0, lang)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#718096]">
                        {isRu ? "Оплачено" : "To'langan"}
                      </div>
                      <div className="font-semibold text-emerald-700 mt-0.5">
                        {formatCabinetMoney(b.paid_amount ?? 0, lang)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#718096]">
                        {isRu ? "Остаток" : "Qoldiq"}
                      </div>
                      <div className="font-semibold text-[#0D1B2A] mt-0.5">
                        {formatCabinetMoney(b.balance ?? 0, lang)}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 flex justify-end">
                    <Link
                      href={`/kabinet/bronlarim/${b.id}`}
                      className="text-xs font-semibold text-[#8B6F47] hover:underline"
                    >
                      {t.common.details}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </CabinetShell>
  );
}
