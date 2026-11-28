"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw, Phone, Home } from "lucide-react";
import { usePublicLang } from "@/components/public/PublicLangContext";

export default function PublicErrorPage() {
  const { t } = usePublicLang();

  return (
    <div className="bg-[#FAF8F5] py-20 text-[#0D1B2A]">
      <div className="mx-auto max-w-xl px-4 sm:px-6">
        <div className="rounded-2xl border border-[#E6DFD3] bg-white p-8 text-center shadow-sm sm:p-12">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#F5EFE6] text-[#9A7B4F]">
            <AlertTriangle className="h-7 w-7" />
          </div>

          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.22em] text-[#9A7B4F]">
            {t("Vaqtinchalik nosozlik", "Временная ошибка")}
          </p>

          <h1
            className="mt-2 text-3xl font-semibold text-[#0D1B2A] sm:text-4xl"
            style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
          >
            {t(
              "Ma'lumotni yuklashda xatolik yuz berdi",
              "Произошла ошибка при загрузке данных"
            )}
          </h1>

          <p className="mt-4 text-sm leading-relaxed text-[#5C5346]">
            {t(
              "Iltimos, sahifani qayta yuklab ko'ring yoki resepsion bilan bog'laning.",
              "Пожалуйста, обновите страницу или свяжитесь с ресепшн."
            )}
          </p>

          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0D1B2A] px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-white hover:bg-[#16293E]"
            >
              <RotateCcw className="h-4 w-4 text-[#C5A880]" />
              {t("Qayta urinish", "Повторить")}
            </button>
            <Link
              href="/aloqa"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-[#D4C7B4] px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#0D1B2A] hover:border-[#C5A880]"
            >
              <Phone className="h-4 w-4 text-[#9A7B4F]" />
              {t("Aloqa", "Контакты")}
            </Link>
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-[#D4C7B4] px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#0D1B2A] hover:border-[#C5A880]"
            >
              <Home className="h-4 w-4 text-[#9A7B4F]" />
              {t("Bosh sahifa", "Главная")}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
