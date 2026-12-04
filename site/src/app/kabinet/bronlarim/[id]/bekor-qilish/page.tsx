"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { limitNoteLength } from "@/lib/validation";
import { CabinetShell } from "@/components/kabinet/CabinetShell";
import { useCabinet } from "@/components/kabinet/CabinetContext";
import { CABINET_TEXT } from "@/components/kabinet/cabinetI18n";

export default function KabinetCancelRequestPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { lang } = useCabinet();
  const t = CABINET_TEXT[lang];
  const isRu = lang === "ru";

  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (reason.trim().length < 3) {
      setError(
        isRu
          ? "Укажите причину отмены (минимум 3 символа)."
          : "Bekor qilish sababini kiriting (kamida 3 ta belgi)."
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
          request_type: "bekor_qilish",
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

        <div className="bg-white rounded-2xl border border-[#E8E1D6] p-6 sm:p-8 shadow-xs space-y-5">
          <div>
            <h1
              className="text-3xl font-semibold text-[#0D1B2A]"
              style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
            >
              {isRu ? "Запрос на отмену брони" : "Bronni bekor qilish so'rovi"}
            </h1>
          </div>

          <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900 leading-relaxed">
              {isRu
                ? "Внимание: отправка этого запроса не отменяет бронь автоматически и не выполняет автоматический возврат средств. Администратор рассмотрит заявку и свяжется с вами."
                : "Diqqat: ushbu so'rovni yuborish bronni avtomatik bekor qilmaydi va avtomatik pul qaytarish (refund) amalga oshirilmaydi. So'rov resepsion tomonidan ko'rib chiqiladi."}
            </div>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            {error ? (
              <div className="rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">
                {error}
              </div>
            ) : null}

            <div>
              <label className="block text-xs font-medium text-[#132033] mb-1.5">
                {isRu ? "Причина отмены" : "Bekor qilish sababi"}
              </label>
              <textarea
                rows={4}
                value={reason}
                onChange={(e) => setReason(limitNoteLength(e.target.value, 300))}
                placeholder={
                  isRu
                    ? "Укажите причину отмены бронирования"
                    : "Bronni bekor qilish sababini yozing"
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
              className="w-full rounded-xl bg-rose-700 hover:bg-rose-800 text-white py-2.5 text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {submitting ? t.common.submitting : t.common.submit}
            </button>
          </form>
        </div>
      </div>
    </CabinetShell>
  );
}
