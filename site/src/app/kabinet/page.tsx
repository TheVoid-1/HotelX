"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bell, CalendarCheck, CreditCard, Sparkles } from "lucide-react";
import { CabinetShell } from "@/components/kabinet/CabinetShell";
import { useCabinet } from "@/components/kabinet/CabinetContext";
import { CABINET_TEXT, formatCabinetMoney } from "@/components/kabinet/cabinetI18n";
import { StatusBadge } from "@/components/kabinet/StatusBadge";

interface SummaryBooking {
  id: string;
  booking_code: string;
  check_in_date: string;
  check_out_date: string;
  board_type: string;
  status: string;
  is_owner: boolean;
  room: { room_number: string; category: string } | null;
  total_due: number | null;
  paid_amount: number | null;
  balance: number | null;
}

interface SummaryServiceRequest {
  id: string;
  service_name_snapshot: string;
  status: string;
  price_consent_status: string;
  proposed_price: number | null;
  created_at: string;
}

interface SummaryNotification {
  id: string;
  title_uz: string;
  title_ru: string;
  message_uz: string;
  message_ru: string;
  created_at: string;
  link: string;
}

export default function KabinetHomePage() {
  const { lang, customer } = useCabinet();
  const t = CABINET_TEXT[lang];
  const isRu = lang === "ru";

  const [bookings, setBookings] = useState<SummaryBooking[]>([]);
  const [requests, setRequests] = useState<SummaryServiceRequest[]>([]);
  const [notifications, setNotifications] = useState<SummaryNotification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [bRes, srRes, nRes] = await Promise.all([
          fetch("/api/kabinet/bookings", { cache: "no-store" }),
          fetch("/api/kabinet/service-requests", { cache: "no-store" }),
          fetch("/api/kabinet/notifications", { cache: "no-store" }),
        ]);
        if (!active) return;
        if (bRes.ok) {
          const bData = (await bRes.json()) as { bookings?: SummaryBooking[] };
          setBookings(bData.bookings ?? []);
        }
        if (srRes.ok) {
          const srData = (await srRes.json()) as { requests?: SummaryServiceRequest[] };
          setRequests(srData.requests ?? []);
        }
        if (nRes.ok) {
          const nData = (await nRes.json()) as { notifications?: SummaryNotification[] };
          setNotifications(nData.notifications ?? []);
        }
      } catch {
        // Silently degrade to empty state on network failure
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const featuredBooking =
    bookings.find((b) => b.status === "joylashgan") ??
    bookings.find((b) => b.status === "kutilmoqda") ??
    bookings.find((b) => b.status === "tasdiqlash_kutilmoqda") ??
    bookings[0] ??
    null;

  const ownerBookings = bookings.filter((b) => b.is_owner && b.status !== "bekor_qilingan");
  const totalBalance = ownerBookings.reduce((sum, b) => sum + (b.balance ?? 0), 0);
  const pendingRequests = requests.filter(
    (r) =>
      r.status === "yangi" ||
      r.status === "tasdiqlangan" ||
      r.price_consent_status === "kutilmoqda"
  );

  return (
    <CabinetShell>
      <div className="space-y-6">
        <div className="bg-[#0D1B2A] text-white rounded-2xl p-6 sm:p-8 border border-[#C5A880]/30 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[#C5A880]">
              {isRu ? "Добро пожаловать" : "Xush kelibsiz"}
            </p>
            <h1
              className="text-3xl sm:text-4xl font-semibold mt-1"
              style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
            >
              {customer?.full_name}
            </h1>
            <p className="text-sm text-slate-300 mt-1">{customer?.phone}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/bron-sorovi"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C5A880] text-[#0D1B2A] text-sm font-semibold hover:bg-[#d2b892] transition-colors"
            >
              <CalendarCheck className="w-4 h-4" />
              <span>{isRu ? "Новое бронирование" : "Yangi bron qilish"}</span>
            </Link>
            <Link
              href="/kabinet/xizmatlar"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#132033] text-white border border-[#C5A880]/35 text-sm font-medium hover:bg-white/10 transition-colors"
            >
              <Sparkles className="w-4 h-4 text-[#C5A880]" />
              <span>{isRu ? "Заказать услугу" : "Xizmat buyurtma berish"}</span>
            </Link>
            <Link
              href="/kabinet/bronlarim"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#132033] text-white border border-[#C5A880]/35 text-sm font-medium hover:bg-white/10 transition-colors"
            >
              <span>{t.nav.bookings}</span>
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl border border-[#E8E1D6] p-8 text-center text-sm text-[#4A5568]">
            {t.common.loading}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <div className="bg-white rounded-2xl border border-[#E8E1D6] p-6 shadow-xs">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <h2
                    className="text-2xl font-semibold text-[#0D1B2A] min-w-0"
                    style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
                  >
                    {isRu ? "Текущее или ближайшее бронирование" : "Faol yoki yaqinlashayotgan bron"}
                  </h2>
                  <Link
                    href="/kabinet/bronlarim"
                    className="text-xs font-medium text-[#7A5E35] hover:underline inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
                  >
                    <span>{t.common.viewAll}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                {featuredBooking ? (
                  <div className="rounded-xl bg-[#FAF8F5] border border-[#E8E1D6] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-mono text-[#5C5346]">
                          {featuredBooking.booking_code}
                        </span>
                        <h3 className="text-lg font-semibold text-[#0D1B2A] mt-0.5">
                          {featuredBooking.room
                            ? `${featuredBooking.room.room_number}-${t.common.room} · ${featuredBooking.room.category}`
                            : featuredBooking.booking_code}
                        </h3>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge
                          status={featuredBooking.status}
                          label={
                            t.bookingStatus[featuredBooking.status] ??
                            featuredBooking.status
                          }
                        />
                        <StatusBadge
                          tone={featuredBooking.is_owner ? "navy" : "neutral"}
                          label={
                            featuredBooking.is_owner
                              ? t.common.ownerBadge
                              : t.common.guestBadge
                          }
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                      <div>
                        <div className="text-xs text-[#5C5346]">
                          {isRu ? "Заезд" : "Kirish"}
                        </div>
                        <div className="font-medium text-[#0D1B2A]">
                          {featuredBooking.check_in_date}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-[#5C5346]">
                          {isRu ? "Выезд" : "Chiqish"}
                        </div>
                        <div className="font-medium text-[#0D1B2A]">
                          {featuredBooking.check_out_date}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-[#5C5346]">
                          {isRu ? "Питание" : "Ovqatlanish"}
                        </div>
                        <div className="font-medium text-[#0D1B2A]">
                          {t.boardTypes[featuredBooking.board_type] ??
                            featuredBooking.board_type}
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#E8E1D6] flex flex-wrap items-center justify-between gap-3">
                      {featuredBooking.is_owner && featuredBooking.balance !== null ? (
                        <div className="text-xs text-[#4A5568]">
                          {isRu ? "Остаток к оплате:" : "Qolgan to'lov:"}{" "}
                          <span className="font-semibold text-[#0D1B2A]">
                            {formatCabinetMoney(featuredBooking.balance, lang)}
                          </span>
                        </div>
                      ) : (
                        <div className="text-xs text-[#718096]">
                          {isRu
                            ? "Вы прикреплены как гость номера"
                            : "Siz xonaga biriktirilgan mehmonsiz"}
                        </div>
                      )}
                      <Link
                        href={`/kabinet/bronlarim/${featuredBooking.id}`}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D1B2A] hover:text-[#8B6F47]"
                      >
                        <span>{t.common.details}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-[#4A5568]">
                    {isRu
                      ? "У вас пока нет активных бронирований."
                      : "Hozircha faol bronlaringiz mavjud emas."}
                  </p>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-[#E8E1D6] p-6 shadow-xs">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <h2
                    className="text-2xl font-semibold text-[#0D1B2A] min-w-0"
                    style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
                  >
                    {isRu ? "Активные запросы на услуги" : "Kutilayotgan xizmat so'rovlari"}
                  </h2>
                  <Link
                    href="/kabinet/xizmatlar/tarix"
                    className="text-xs font-medium text-[#8B6F47] hover:underline shrink-0 whitespace-nowrap"
                  >
                    {t.common.viewAll}
                  </Link>
                </div>

                {pendingRequests.length === 0 ? (
                  <p className="text-sm text-[#4A5568]">
                    {isRu
                      ? "Активных запросов нет."
                      : "Hozircha kutilayotgan xizmat so'rovlari yo'q."}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {pendingRequests.slice(0, 4).map((req) => (
                      <Link
                        key={req.id}
                        href={`/kabinet/xizmatlar/tarix/${req.id}`}
                        className="flex items-center justify-between gap-3 rounded-xl bg-[#FAF8F5] border border-[#E8E1D6] px-4 py-3 hover:border-[#C5A880] transition-colors"
                      >
                        <div>
                          <div className="text-sm font-medium text-[#0D1B2A]">
                            {req.service_name_snapshot}
                          </div>
                          {req.price_consent_status === "kutilmoqda" &&
                          req.proposed_price !== null ? (
                            <div className="text-xs text-[#8B6F47] mt-0.5">
                              {isRu
                                ? `Предложена цена: ${formatCabinetMoney(req.proposed_price, lang)}`
                                : `Taklif qilingan narx: ${formatCabinetMoney(req.proposed_price, lang)}`}
                            </div>
                          ) : null}
                        </div>
                        <StatusBadge
                          status={
                            req.price_consent_status === "kutilmoqda"
                              ? "kutilmoqda"
                              : req.status
                          }
                          label={
                            req.price_consent_status === "kutilmoqda"
                              ? t.consentStatus.kutilmoqda
                              : t.serviceStatus[req.status] ?? req.status
                          }
                        />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-6">
              {ownerBookings.length > 0 ? (
                <div className="bg-white rounded-2xl border border-[#E8E1D6] p-6 shadow-xs">
                  <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-[#7A5E35] font-semibold">
                    <CreditCard className="w-4 h-4" />
                    <span>{t.nav.billing}</span>
                  </div>
                  <div className="text-2xl font-bold text-[#0D1B2A] mt-2">
                    {formatCabinetMoney(totalBalance, lang)}
                  </div>
                  <p className="text-xs text-[#5C5346] mt-1">
                    {isRu
                      ? "Общий остаток по вашим броням (оплата на месте на ресепшн)"
                      : "Bronlaringiz bo'yicha qolgan summa (to'lov resepsionda amalga oshiriladi)"}
                  </p>
                  <Link
                    href="/kabinet/hisobim"
                    className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D1B2A] hover:text-[#7A5E35]"
                  >
                    <span>{t.common.details}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ) : null}

              <div className="bg-white rounded-2xl border border-[#E8E1D6] p-6 shadow-xs">
                <div className="flex items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-[#8B6F47] font-semibold min-w-0">
                    <Bell className="w-4 h-4 shrink-0" />
                    <span>{t.nav.notifications}</span>
                  </div>
                  <Link
                    href="/kabinet/bildirishnomalar"
                    className="text-xs text-[#4A5568] hover:text-[#0D1B2A] shrink-0 whitespace-nowrap"
                  >
                    {t.common.viewAll}
                  </Link>
                </div>
                {notifications.length === 0 ? (
                  <p className="text-xs text-[#718096]">
                    {isRu ? "Новых уведомлений нет." : "Yangi bildirishnomalar yo'q."}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {notifications.slice(0, 3).map((n) => (
                      <Link
                        key={n.id}
                        href={n.link}
                        className="block rounded-lg bg-[#FAF8F5] border border-[#E8E1D6] p-3 hover:border-[#C5A880] transition-colors"
                      >
                        <div className="text-xs font-semibold text-[#0D1B2A]">
                          {isRu ? n.title_ru : n.title_uz}
                        </div>
                        <div className="text-[11px] text-[#4A5568] mt-0.5 line-clamp-2">
                          {isRu ? n.message_ru : n.message_uz}
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </CabinetShell>
  );
}
