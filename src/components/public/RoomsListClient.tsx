"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Users, Maximize2, ArrowRight, Info, Layers } from "lucide-react";
import { usePublicLang } from "./PublicLangContext";
import { formatPublicSom, getCategoryMeta, ruPlural } from "./publicData";
import type { PublicRoomSummary } from "./serverPublicData";

interface RoomsListClientProps {
  rooms: PublicRoomSummary[];
}

export function RoomsListClient({ rooms }: RoomsListClientProps) {
  const { lang, t } = usePublicLang();
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const categories = Array.from(new Set(rooms.map((r) => r.category)));

  const grouped = categories
    .filter((cat) => selectedCategory === "all" || cat === selectedCategory)
    .map((cat) => {
      const catRooms = rooms.filter((r) => r.category === cat);
      const minPrice = Math.min(...catRooms.map((r) => r.base_price));
      const maxCapacity = Math.max(...catRooms.map((r) => r.capacity));
      return {
        category: cat,
        rooms: catRooms,
        minPrice,
        maxCapacity,
        meta: getCategoryMeta(cat),
      };
    });

  return (
    <div className="bg-[#FAF8F5] py-14 text-[#0D1B2A]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#7A5E35]">
            {t("Turar joy katalogi", "Каталог размещения")}
          </p>
          <h1
            className="mt-2 text-4xl font-semibold text-[#0D1B2A] sm:text-5xl"
            style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
          >
            {t("Xonalar va Toifalar", "Номера и Категории")}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#5C5346]">
            {t(
              "Majmuamizdagi faol xona toifalari, sig'imi va bazaviy kechalik narxlari bilan tanishing.",
              "Ознакомьтесь с активными категориями номеров, вместимостью и базовыми тарифами за ночь."
            )}
          </p>
        </div>

        <div className="mt-6 flex items-start gap-3 rounded-xl border border-[#E2D6C3] bg-[#F5EFE6] p-4 text-sm text-[#4A4034]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#9A7B4F]" />
          <p>
            {t(
              "Eslatma: saytda ko'rsatilgan xonalar faol ro'yxatdan olingan. Tanlangan sanalar bo'yicha aniq bo'sh joy resepsionist tomonidan so'rov qabul qilingandan so'ng tasdiqlanadi.",
              "Примечание: на сайте представлен каталог активных номеров. Точная доступность на выбранные даты подтверждается администратором после получения заявки."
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
              {t("Barchasi", "Все")} ({rooms.length})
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
                {cat}
              </button>
            ))}
          </div>
        )}

        {grouped.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-[#E6DFD3] bg-white p-12 text-center">
            <p className="text-base text-[#5C5346]">
              {t(
                "Hozircha faol xonalar topilmadi.",
                "Активные номера пока не найдены."
              )}
            </p>
            <Link
              href="/bron-sorovi"
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#0D1B2A] px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-white"
            >
              {t("Bron so'rovi yuborish", "Отправить заявку")}
            </Link>
          </div>
        ) : (
          <div className="mt-10 space-y-10">
            {grouped.map((group) => (
              <section
                key={group.category}
                className="overflow-hidden rounded-2xl border border-[#E6DFD3] bg-white shadow-sm"
              >
                <div className="grid lg:grid-cols-12">
                  <div className="relative h-72 lg:col-span-5 lg:h-auto lg:min-h-[320px]">
                    <Image
                      src={group.meta.image}
                      alt={group.category}
                      fill
                      quality={78}
                      sizes="(max-width: 1024px) 100vw, 42vw"
                      className="object-cover"
                    />
                  </div>
                  <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-7">
                    <div>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-[#6E6254]">
                        <span className="inline-flex items-center gap-1.5">
                          <Maximize2 className="h-3.5 w-3.5 text-[#C5A880]" />
                          {group.meta.areaSqm} m²
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5 text-[#C5A880]" />
                          {t(
                            `${group.maxCapacity} kishigacha`,
                            `до ${group.maxCapacity} гостей`
                          )}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Layers className="h-3.5 w-3.5 text-[#C5A880]" />
                          {group.rooms.length}{" "}
                          {lang === "ru"
                            ? ruPlural(group.rooms.length, "номер", "номера", "номеров")
                            : "ta xona"}
                        </span>
                      </div>

                      <h2
                        className="mt-3 text-3xl font-semibold text-[#0D1B2A]"
                        style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
                      >
                        {group.category}
                      </h2>
                      <p className="mt-2 text-sm leading-relaxed text-[#5C5346]">
                        {lang === "ru" ? group.meta.descRu : group.meta.descUz}
                      </p>

                      <div className="mt-5 flex flex-wrap gap-2">
                        {group.rooms.map((rm) => (
                          <span
                            key={rm.id}
                            className="rounded-lg border border-[#E6DFD3] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-[#0D1B2A]"
                          >
                            {t(`${rm.room_number}-xona`, `№ ${rm.room_number}`)} ·{" "}
                            {rm.floor}-{t("qavat", "этаж")} · {rm.capacity}{" "}
                            {t("kishi", "чел.")}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-8 flex flex-col justify-between gap-4 border-t border-[#EFEAE0] pt-5 sm:flex-row sm:items-center">
                      <div>
                        <span className="block text-[11px] uppercase tracking-[0.14em] text-[#6E6254]">
                          {t("Bazaviy kechalik narx", "Базовая цена за ночь")}
                        </span>
                        <span className="text-xl font-semibold text-[#0D1B2A]">
                          {formatPublicSom(group.minPrice, lang)}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-3">
                        <Link
                          href={`/xonalar-royxati/${encodeURIComponent(group.category)}`}
                          className="inline-flex items-center justify-center rounded-full border border-[#D4C7B4] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#0D1B2A] transition-colors hover:border-[#C5A880] hover:bg-[#FAF8F5]"
                        >
                          {t("Batafsil", "Подробнее")}
                        </Link>
                        <Link
                          href={`/bron-sorovi?category=${encodeURIComponent(group.category)}`}
                          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0D1B2A] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#16293E]"
                        >
                          {t("So'rov yuborish", "Оставить заявку")}
                          <ArrowRight className="h-3.5 w-3.5 text-[#C5A880]" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
