"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Check, X } from "lucide-react";
import { CabinetShell } from "@/components/kabinet/CabinetShell";
import { useCabinet } from "@/components/kabinet/CabinetContext";
import { CABINET_TEXT, formatCabinetMoney } from "@/components/kabinet/cabinetI18n";
import { StatusBadge } from "@/components/kabinet/StatusBadge";

interface ServiceRequestDetail {
  id: string;
  booking_id: string;
  booking_code: string;
  service_name_snapshot: string;
  unit_price_snapshot: number;
  quantity: number;
  requested_date: string | null;
  requested_time: string | null;
  guest_note: string | null;
  proposed_price: number | null;
  price_consent_status: string;
  status: string;
  rejection_reason: string | null;
  staff_reply: string | null;
  charge_recorded: boolean;
  created_at: string;
}

export default function KabinetServiceRequestDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { lang } = useCabinet();
  const t = CABINET_TEXT[lang];
  const isRu = lang === "ru";

  const [item, setItem] = useState<ServiceRequestDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/kabinet/service-requests/${id}`, { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json()) as {
          ok: boolean;
          error?: string;
          service_request?: ServiceRequestDetail;
        };
        if (!active) return;
        if (!res.ok || !data.ok || !data.service_request) {
          setError(data.error ?? t.common.noData);
        } else {
          setItem(data.service_request);
        }
      })
      .catch(() => {
        if (active) {
          setError(isRu ? "Ошибка при загрузке данных." : "Ma'lumotlarni yuklashda xatolik yuz berdi.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, t.common.noData]);

  async function handleConsent(decision: "rozilik_berildi" | "rad_etildi") {
    if (!item) return;
    setUpdating(true);
    setError("");
    try {
      const res = await fetch(`/api/kabinet/service-requests/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ price_consent_status: decision }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        service_request?: ServiceRequestDetail;
      };
      if (!res.ok || !data.ok || !data.service_request) {
        setError(data.error ?? (isRu ? "Ошибка" : "Xatolik"));
      } else {
        setItem(data.service_request);
      }
    } catch {
      setError(isRu ? "Ошибка соединения с сервером." : "Server bilan aloqada xatolik yuz berdi.");
    } finally {
      setUpdating(false);
    }
  }

  return (
    <CabinetShell>
      <div className="max-w-2xl mx-auto space-y-6">
        <Link
          href="/kabinet/xizmatlar/tarix"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4A5568] hover:text-[#0D1B2A]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{t.common.back}</span>
        </Link>

        {loading ? (
          <div className="bg-white rounded-2xl border border-[#E8E1D6] p-8 text-center text-sm text-[#4A5568]">
            {t.common.loading}
          </div>
        ) : error && !item ? (
          <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center text-sm text-rose-700">
            {error}
          </div>
        ) : item ? (
          <div className="bg-white rounded-2xl border border-[#E8E1D6] p-6 sm:p-8 shadow-xs space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-xs font-mono text-[#718096]">
                  {item.booking_code} · {item.created_at.slice(0, 10)}
                </div>
                <h1
                  className="text-3xl font-semibold text-[#0D1B2A] mt-1"
                  style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
                >
                  {item.service_name_snapshot}
                </h1>
              </div>
              <StatusBadge
                status={item.status}
                label={t.serviceStatus[item.status] ?? item.status}
              />
            </div>

            {error ? (
              <div className="rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">
                {error}
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl bg-[#FAF8F5] border border-[#E8E1D6] p-4 text-sm">
              <div>
                <div className="text-xs text-[#718096]">
                  {isRu ? "Количество" : "Miqdor"}
                </div>
                <div className="font-semibold text-[#0D1B2A]">{item.quantity}x</div>
              </div>
              <div>
                <div className="text-xs text-[#718096]">
                  {isRu ? "Базовая цена" : "Boshlang'ich narx"}
                </div>
                <div className="font-semibold text-[#0D1B2A]">
                  {formatCabinetMoney(item.unit_price_snapshot * item.quantity, lang)}
                </div>
              </div>
              {item.requested_date ? (
                <div>
                  <div className="text-xs text-[#718096]">
                    {isRu ? "Желаемая дата" : "So'ralgan sana"}
                  </div>
                  <div className="font-medium text-[#0D1B2A]">
                    {item.requested_date} {item.requested_time ?? ""}
                  </div>
                </div>
              ) : null}
              <div>
                <div className="text-xs text-[#718096]">
                  {isRu ? "Согласование цены" : "Narx holati"}
                </div>
                <div className="mt-0.5">
                  <StatusBadge
                    status={item.price_consent_status}
                    label={
                      t.consentStatus[item.price_consent_status] ??
                      item.price_consent_status
                    }
                  />
                </div>
              </div>
            </div>

            {item.guest_note ? (
              <div>
                <div className="text-xs font-medium text-[#718096]">
                  {isRu ? "Ваш комментарий" : "Sizning izohingiz"}
                </div>
                <p className="text-sm text-[#0D1B2A] mt-1">{item.guest_note}</p>
              </div>
            ) : null}

            {item.staff_reply ? (
              <div className="rounded-xl bg-[#FAF8F5] border border-[#C5A880]/40 p-4">
                <div className="text-xs font-semibold text-[#8B6F47]">
                  {isRu ? "Ответ сотрудника" : "Xodim javobi"}
                </div>
                <p className="text-sm text-[#0D1B2A] mt-1">{item.staff_reply}</p>
              </div>
            ) : null}

            {item.rejection_reason ? (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-4">
                <div className="text-xs font-semibold text-rose-800">
                  {isRu ? "Причина отклонения" : "Rad etish sababi"}
                </div>
                <p className="text-sm text-rose-900 mt-1">{item.rejection_reason}</p>
              </div>
            ) : null}

            {item.proposed_price !== null ? (
              <div className="rounded-xl bg-[#0D1B2A] text-white p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-wider text-[#C5A880]">
                    {isRu ? "Предложенная итоговая цена" : "Taklif qilingan kelishilgan narx"}
                  </span>
                  <span className="text-xl font-bold">
                    {formatCabinetMoney(item.proposed_price * item.quantity, lang)}
                  </span>
                </div>

                {item.price_consent_status === "kutilmoqda" ? (
                  <div className="flex flex-wrap gap-3 pt-2 border-t border-white/10">
                    <button
                      type="button"
                      disabled={updating}
                      onClick={() => void handleConsent("rozilik_berildi")}
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#C5A880] hover:bg-[#d2b892] text-[#0D1B2A] py-2.5 px-4 text-xs font-semibold transition-colors disabled:opacity-60"
                    >
                      <Check className="w-4 h-4" />
                      <span>
                        {isRu ? "Согласиться с ценой" : "Narxga rozilik berish"}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={updating}
                      onClick={() => void handleConsent("rad_etildi")}
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 py-2.5 px-4 text-xs font-semibold transition-colors disabled:opacity-60"
                    >
                      <X className="w-4 h-4" />
                      <span>{isRu ? "Отклонить" : "Rad etish"}</span>
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </CabinetShell>
  );
}
