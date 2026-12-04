"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { usePublicLang } from "./PublicLangContext";
import {
  formatPublicSom,
  translateServiceCategory,
  translateServiceName,
} from "./publicData";
import type { PublicServiceSummary } from "./serverPublicData";

interface ServicesListClientProps {
  services: PublicServiceSummary[];
}

export function ServicesListClient({ services }: ServicesListClientProps) {
  const { lang, t } = usePublicLang();
  const [selectedCategory, setSelectedCategory] = useState("all");

  const categories = Array.from(new Set(services.map((s) => s.category)));
  const filtered =
    selectedCategory === "all"
      ? services
      : services.filter((s) => s.category === selectedCategory);

  return (
    <div className="bg-[#FAF8F5] py-14 text-[#0D1B2A]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#7A5E35]">
            {t("Mehmonlar uchun imkoniyatlar", "Сервисы для гостей")}
          </p>
          <h1
            className="mt-2 text-4xl font-semibold text-[#0D1B2A] sm:text-5xl"
            style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
          >
            {t("Kurort Xizmatlari Katalogi", "Каталог Услуг Курорта")}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#5C5346]">
            {t(
              "Dam olish davomida buyurtma berishingiz mumkin bo'lgan faol qo'shimcha xizmatlar va narxlar.",
              "Актуальные дополнительные услуги и тарифы, доступные для заказа во время проживания."
            )}
          </p>
        </div>

        {categories.length > 1 && (
          <div className="mt-8 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className={`rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] transition-colors ${
                selectedCategory === "all"
                  ? "bg-[#0D1B2A] text-white"
                  : "border border-[#DFD6C7] bg-white text-[#5C5346] hover:border-[#C5A880]"
              }`}
            >
              {t("Barchasi", "Все")} ({services.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] transition-colors ${
                  selectedCategory === cat
                    ? "bg-[#0D1B2A] text-white"
                    : "border border-[#DFD6C7] bg-white text-[#5C5346] hover:border-[#C5A880]"
                }`}
              >
                {translateServiceCategory(cat, lang)}
              </button>
            ))}
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-[#E6DFD3] bg-white p-12 text-center text-sm text-[#5C5346]">
            {t(
              "Hozircha ommaviy xizmatlar ro'yxati bo'sh.",
              "Публичный каталог услуг пока пуст."
            )}
          </div>
        ) : (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((srv) => (
              <div
                key={srv.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E6DFD3] bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-[#F5EFE6] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#664D29]">
                      {translateServiceCategory(srv.category, lang)}
                    </span>
                    <Sparkles className="h-4 w-4 text-[#7A5E35]" />
                  </div>
                  <h2
                    className="mt-4 text-2xl font-semibold text-[#0D1B2A]"
                    style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
                  >
                    {translateServiceName(srv.name, lang)}
                  </h2>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-[#EFEAE0] pt-4">
                  <div>
                    <span className="block text-[11px] uppercase tracking-wider text-[#6E6254]">
                      {t("Narx", "Стоимость")}
                    </span>
                    <span className="text-lg font-semibold text-[#0D1B2A]">
                      {formatPublicSom(srv.price, lang)}
                    </span>
                  </div>
                  <Link
                    href={`/bron-sorovi?service=${encodeURIComponent(srv.name)}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#0D1B2A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#16293E]"
                  >
                    {t("So'rov", "Заказать")}
                    <ArrowRight className="h-3.5 w-3.5 text-[#C5A880]" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
