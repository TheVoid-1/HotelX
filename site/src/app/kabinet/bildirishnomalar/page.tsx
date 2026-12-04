"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bell } from "lucide-react";
import { CabinetShell } from "@/components/kabinet/CabinetShell";
import { useCabinet } from "@/components/kabinet/CabinetContext";
import { CABINET_TEXT } from "@/components/kabinet/cabinetI18n";

interface NotificationRow {
  id: string;
  title_uz: string;
  title_ru: string;
  message_uz: string;
  message_ru: string;
  category: string;
  created_at: string;
  link: string;
}

export default function KabinetNotificationsPage() {
  const { lang } = useCabinet();
  const t = CABINET_TEXT[lang];
  const isRu = lang === "ru";

  const [items, setItems] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/kabinet/notifications", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { notifications: [] }))
      .then((data: { notifications?: NotificationRow[] }) => {
        if (active) setItems(data.notifications ?? []);
      })
      .catch(() => {
        if (active) setItems([]);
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
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1
            className="text-3xl font-semibold text-[#0D1B2A]"
            style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
          >
            {t.nav.notifications}
          </h1>
          <p className="text-sm text-[#4A5568] mt-1">
            {isRu
              ? "Персональные уведомления по вашим броням и запросам"
              : "Bronlaringiz va so'rovlaringiz bo'yicha shaxsiy bildirishnomalar"}
          </p>
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl border border-[#E8E1D6] p-8 text-center text-sm text-[#4A5568]">
            {t.common.loading}
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E8E1D6] p-10 text-center">
            <Bell className="w-8 h-8 text-[#C5A880] mx-auto mb-3" />
            <p className="text-sm text-[#4A5568]">
              {isRu ? "Уведомлений пока нет." : "Hozircha bildirishnomalar yo'q."}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((n) => (
              <Link
                key={n.id}
                href={n.link}
                className="flex items-center justify-between gap-4 bg-white rounded-2xl border border-[#E8E1D6] p-5 hover:border-[#C5A880] transition-colors"
              >
                <div>
                  <div className="text-xs text-[#718096]">
                    {n.created_at.slice(0, 10)}
                  </div>
                  <div className="text-base font-semibold text-[#0D1B2A] mt-0.5">
                    {isRu ? n.title_ru : n.title_uz}
                  </div>
                  <p className="text-xs text-[#4A5568] mt-1">
                    {isRu ? n.message_ru : n.message_uz}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#8B6F47] shrink-0" />
              </Link>
            ))}
          </div>
        )}
      </div>
    </CabinetShell>
  );
}
