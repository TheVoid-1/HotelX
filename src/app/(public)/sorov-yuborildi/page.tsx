"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Clock, Home, User } from "lucide-react";
import { usePublicLang } from "@/components/public/PublicLangContext";

function RequestSubmittedContent() {
  const searchParams = useSearchParams();
  const { t } = usePublicLang();
  const code = searchParams.get("code") || "";

  return (
    <div className="bg-[#FAF8F5] py-20 text-[#0D1B2A]">
      <div className="mx-auto max-w-2xl px-4 sm:px-6">
        <div className="rounded-2xl border border-[#E6DFD3] bg-white p-8 text-center shadow-sm sm:p-12">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#F5EFE6] text-[#9A7B4F]">
            <CheckCircle2 className="h-8 w-8" />
          </div>

          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.22em] text-[#9A7B4F]">
            {t("Murojaat ro'yxatga olindi", "Заявка зарегистрирована")}
          </p>

          <h1
            className="mt-2 text-3xl font-semibold text-[#0D1B2A] sm:text-4xl"
            style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
          >
            {t(
              "So'rov qabul qilindi, resepsionist siz bilan bog'lanib tasdiqlaydi",
              "Заявка принята, администратор свяжется с вами для подтверждения"
            )}
          </h1>

          {code && (
            <div className="mt-6 inline-block rounded-xl border border-[#E2D6C3] bg-[#FAF8F5] px-6 py-4">
              <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6E6254]">
                {t("So'rov kodi", "Код заявки")}
              </span>
              <span className="mt-1 block font-mono text-2xl font-bold tracking-wider text-[#0D1B2A]">
                {code}
              </span>
            </div>
          )}

          <div className="mt-6 flex items-center justify-center gap-2 rounded-xl bg-[#F5EFE6] px-4 py-3 text-sm text-[#4A4034]">
            <Clock className="h-4 w-4 shrink-0 text-[#9A7B4F]" />
            <span>
              {t(
                "Holat: Tasdiqlash kutilmoqda. Bu kodni resepsionistga murojaat qilganda aytishingiz mumkin.",
                "Статус: Ожидает подтверждения. Вы можете назвать этот код при обращении на ресепшн."
              )}
            </span>
          </div>

          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0D1B2A] px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#16293E]"
            >
              <Home className="h-4 w-4 text-[#C5A880]" />
              {t("Bosh sahifaga qaytish", "На главную")}
            </Link>
            <Link
              href="/kabinet/kirish"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-[#D4C7B4] bg-white px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#0D1B2A] transition-colors hover:border-[#C5A880]"
            >
              <User className="h-4 w-4 text-[#9A7B4F]" />
              {t("Kabinetga kirish", "Войти в кабинет")}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function RequestSubmittedPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-2xl px-4 py-20 text-center text-sm text-[#5C5346]">
          Yuklanmoqda...
        </div>
      }
    >
      <RequestSubmittedContent />
    </Suspense>
  );
}
