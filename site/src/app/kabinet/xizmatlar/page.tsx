"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, History, Sparkles } from "lucide-react";
import { CabinetShell } from "@/components/kabinet/CabinetShell";
import { useCabinet } from "@/components/kabinet/CabinetContext";
import { CABINET_TEXT, formatCabinetMoney } from "@/components/kabinet/cabinetI18n";

interface ServiceCatalogItem {
  id: string;
  name: string;
  category: string;
  price: number;
}

interface EligibleStay {
  booking_id: string;
  booking_code: string;
  room_number: string;
  status: string;
}

export default function KabinetServicesPage() {
  const { lang } = useCabinet();
  const t = CABINET_TEXT[lang];
  const isRu = lang === "ru";

  const [services, setServices] = useState<ServiceCatalogItem[]>([]);
  const [eligibleStays, setEligibleStays] = useState<EligibleStay[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/kabinet/service-requests", { cache: "no-store" })
      .then((res) =>
        res.ok ? res.json() : { services: [], eligible_stays: [] }
      )
      .then(
        (data: {
          services?: ServiceCatalogItem[];
          eligible_stays?: EligibleStay[];
        }) => {
          if (!active) return;
          setServices(data.services ?? []);
          setEligibleStays(data.eligible_stays ?? []);
        }
      )
      .catch(() => {
        if (!active) return;
        setServices([]);
        setEligibleStays([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const hasEligibleStay = eligibleStays.length > 0;

  return (
    <CabinetShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1
              className="text-3xl font-semibold text-[#0D1B2A]"
              style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
            >
              {t.nav.services}
            </h1>
            <p className="text-sm text-[#4A5568] mt-1">
              {isRu
                ? "Дополнительные услуги курорта для подтвержденных и активных проживаний"
                : "Tasdiqlangan va faol bronlar uchun qo'shimcha dam olish xizmatlari"}
            </p>
          </div>
          <Link
            href="/kabinet/xizmatlar/tarix"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#D8CFC2] text-xs font-semibold text-[#0D1B2A] hover:border-[#C5A880]"
          >
            <History className="w-4 h-4 text-[#8B6F47]" />
            <span>{isRu ? "История запросов" : "So'rovlar tarixi"}</span>
          </Link>
        </div>

        {!loading && !hasEligibleStay ? (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900">
            {isRu
              ? "У вас нет подтвержденных или активных проживаний. Заказ новых услуг доступен только во время активного или подтвержденного бронирования (завершенные брони доступны только в истории)."
              : "Sizda tasdiqlangan yoki faol bron mavjud emas. Yangi xizmat buyurtma berish faqat tasdiqlangan (kutilmoqda) yoki faol (joylashgan) bronlar uchun mavjud."}
          </div>
        ) : null}

        {loading ? (
          <div className="bg-white rounded-2xl border border-[#E8E1D6] p-8 text-center text-sm text-[#4A5568]">
            {t.common.loading}
          </div>
        ) : services.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E8E1D6] p-8 text-center text-sm text-[#4A5568]">
            {t.common.noData}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {services.map((srv) => (
              <div
                key={srv.id}
                className="bg-white rounded-2xl border border-[#E8E1D6] p-5 shadow-xs flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] uppercase tracking-wider font-semibold text-[#8B6F47]">
                      {srv.category}
                    </span>
                    <Sparkles className="w-4 h-4 text-[#C5A880]" />
                  </div>
                  <h2 className="text-lg font-semibold text-[#0D1B2A] mt-1.5">
                    {srv.name}
                  </h2>
                  <div className="text-base font-bold text-[#132033] mt-2">
                    {formatCabinetMoney(srv.price, lang)}
                  </div>
                </div>

                {hasEligibleStay ? (
                  <Link
                    href={`/kabinet/xizmatlar/sorov?service_id=${srv.id}`}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0D1B2A] hover:bg-[#132033] text-[#C5A880] border border-[#C5A880]/35 py-2 px-4 text-xs font-semibold transition-colors"
                  >
                    <span>{isRu ? "Заказать" : "Buyurtma berish"}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                ) : (
                  <span className="inline-flex items-center justify-center rounded-xl bg-slate-100 text-slate-400 py-2 px-4 text-xs font-medium cursor-not-allowed">
                    {isRu ? "Недоступно" : "Mavjud emas"}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </CabinetShell>
  );
}
