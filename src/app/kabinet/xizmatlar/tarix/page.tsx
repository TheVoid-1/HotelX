"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { CabinetShell } from "@/components/kabinet/CabinetShell";
import { useCabinet } from "@/components/kabinet/CabinetContext";
import { CABINET_TEXT, formatCabinetMoney } from "@/components/kabinet/cabinetI18n";
import { StatusBadge } from "@/components/kabinet/StatusBadge";

interface ServiceHistoryItem {
  id: string;
  booking_code: string;
  service_name_snapshot: string;
  unit_price_snapshot: number;
  quantity: number;
  proposed_price: number | null;
  price_consent_status: string;
  status: string;
  created_at: string;
}

export default function KabinetServiceHistoryPage() {
  const { lang } = useCabinet();
  const t = CABINET_TEXT[lang];
  const isRu = lang === "ru";

  const [requests, setRequests] = useState<ServiceHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/kabinet/service-requests", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { requests: [] }))
      .then((data: { requests?: ServiceHistoryItem[] }) => {
        if (active) setRequests(data.requests ?? []);
      })
      .catch(() => {
        if (active) setRequests([]);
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
        <div className="flex items-center justify-between gap-4">
          <div>
            <Link
              href="/kabinet/xizmatlar"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4A5568] hover:text-[#0D1B2A] mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t.nav.services}</span>
            </Link>
            <h1
              className="text-3xl font-semibold text-[#0D1B2A]"
              style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
            >
              {isRu ? "История запросов на услуги" : "Xizmat so'rovlari tarixi"}
            </h1>
          </div>
          <Link
            href="/kabinet/xizmatlar/sorov"
            className="px-4 py-2 rounded-xl bg-[#0D1B2A] text-[#C5A880] border border-[#C5A880]/40 text-xs font-semibold"
          >
            {isRu ? "Новый запрос" : "Yangi so'rov"}
          </Link>
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl border border-[#E8E1D6] p-8 text-center text-sm text-[#4A5568]">
            {t.common.loading}
          </div>
        ) : requests.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E8E1D6] p-10 text-center text-sm text-[#4A5568]">
            {isRu ? "История запросов пуста." : "Hozircha xizmat so'rovlari tarixi bo'sh."}
          </div>
        ) : (
          <div className="space-y-3">
            {requests.map((req) => (
              <Link
                key={req.id}
                href={`/kabinet/xizmatlar/tarix/${req.id}`}
                className="block bg-white rounded-2xl border border-[#E8E1D6] p-5 hover:border-[#C5A880] transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono text-[#718096]">
                      {req.booking_code} · {req.created_at.slice(0, 10)}
                    </div>
                    <div className="text-base font-semibold text-[#0D1B2A] mt-0.5">
                      {req.service_name_snapshot} ({req.quantity}x)
                    </div>
                    <div className="text-xs text-[#4A5568] mt-1">
                      {formatCabinetMoney(
                        (req.proposed_price ?? req.unit_price_snapshot) * req.quantity,
                        lang
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {req.price_consent_status === "kutilmoqda" ? (
                      <StatusBadge
                        status="kutilmoqda"
                        label={t.consentStatus.kutilmoqda}
                      />
                    ) : null}
                    <StatusBadge
                      status={req.status}
                      label={t.serviceStatus[req.status] ?? req.status}
                    />
                    <ArrowRight className="w-4 h-4 text-[#8B6F47]" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </CabinetShell>
  );
}
