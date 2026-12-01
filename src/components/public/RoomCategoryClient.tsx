"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Maximize2,
  Users,
  BedDouble,
} from "lucide-react";
import { usePublicLang } from "./PublicLangContext";
import { formatPublicSom, getCategoryMeta } from "./publicData";
import type { PublicRoomSummary } from "./serverPublicData";

interface RoomCategoryClientProps {
  category: string;
  rooms: PublicRoomSummary[];
}

export function RoomCategoryClient({ category, rooms }: RoomCategoryClientProps) {
  const { lang, t } = usePublicLang();
  const meta = getCategoryMeta(category);

  const minPrice = rooms.length
    ? Math.min(...rooms.map((r) => r.base_price))
    : 0;
  const maxCapacity = rooms.length
    ? Math.max(...rooms.map((r) => r.capacity))
    : 2;
  const inclusions = lang === "ru" ? meta.inclusionsRu : meta.inclusionsUz;

  return (
    <div className="bg-[#FAF8F5] py-12 text-[#0D1B2A]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Link
          href="/xonalar-royxati"
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#6E6254] hover:text-[#0D1B2A]"
        >
          <ArrowLeft className="h-4 w-4 text-[#C5A880]" />
          {t("Xonalar ro'yxatiga qaytish", "Назад к списку номеров")}
        </Link>

        <div className="mt-6 overflow-hidden rounded-2xl border border-[#E6DFD3] bg-white shadow-sm">
          <div className="relative h-80 sm:h-[420px]">
            <Image
              src={meta.image}
              alt={category}
              fill
              priority
              quality={82}
              sizes="(max-width: 1024px) 100vw, 1152px"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D1B2A]/80 via-[#0D1B2A]/20 to-transparent" />
            <div className="absolute bottom-6 left-6 right-6 text-white sm:bottom-8 sm:left-8">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C5A880]">
                {t("Xona toifasi", "Категория номера")}
              </p>
              <h1
                className="mt-1 text-3xl font-semibold sm:text-5xl"
                style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
              >
                {category}
              </h1>
            </div>
          </div>

          <div className="grid gap-10 p-6 sm:p-10 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <div className="flex flex-wrap gap-5 border-b border-[#EFEAE0] pb-5 text-sm text-[#4A4034]">
                <span className="inline-flex items-center gap-2">
                  <Maximize2 className="h-4 w-4 text-[#C5A880]" />
                  {meta.areaSqm} m²
                </span>
                <span className="inline-flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#C5A880]" />
                  {t(`${maxCapacity} kishigacha`, `до ${maxCapacity} гостей`)}
                </span>
                <span className="inline-flex items-center gap-2">
                  <BedDouble className="h-4 w-4 text-[#C5A880]" />
                  {lang === "ru" ? meta.bedRu : meta.bedUz}
                </span>
              </div>

              <div>
                <h2
                  className="text-2xl font-semibold text-[#0D1B2A]"
                  style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
                >
                  {t("Tavsif", "Описание")}
                </h2>
                <p className="mt-2 text-base leading-relaxed text-[#5C5346]">
                  {lang === "ru" ? meta.descRu : meta.descUz}
                </p>
              </div>

              <div>
                <h3
                  className="text-xl font-semibold text-[#0D1B2A]"
                  style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
                >
                  {t("Xona qulayliklari", "Включено в проживание")}
                </h3>
                <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {inclusions.map((item) => (
                    <li
                      key={item}
                      className="flex items-center gap-2.5 text-sm text-[#3F372E]"
                    >
                      <Check className="h-4 w-4 shrink-0 text-[#9A7B4F]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {rooms.length > 0 && (
                <div>
                  <h3
                    className="text-xl font-semibold text-[#0D1B2A]"
                    style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
                  >
                    {t("Ushbu toifadagi faol xonalar", "Активные номера этой категории")}
                  </h3>
                  <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                    {rooms.map((rm) => (
                      <div
                        key={rm.id}
                        className="flex items-center justify-between rounded-xl border border-[#E6DFD3] bg-[#FAF8F5] px-4 py-3 text-sm"
                      >
                        <span className="font-semibold text-[#0D1B2A]">
                          {t(`${rm.room_number}-xona`, `Номер ${rm.room_number}`)} ·{" "}
                          {rm.floor}-{t("qavat", "этаж")}
                        </span>
                        <span className="text-xs text-[#6E6254]">
                          {formatPublicSom(rm.base_price, lang)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-5">
              <div className="lg:sticky lg:top-28 rounded-2xl border border-[#E2D6C3] bg-[#FAF8F5] p-6 sm:p-8">
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#7A5E35]">
                  {t("Bazaviy tarif", "Базовый тариф")}
                </span>
                <div className="mt-2 text-3xl font-semibold text-[#0D1B2A]">
                  {minPrice > 0
                    ? formatPublicSom(minPrice, lang)
                    : t("So'rov asosida", "По запросу")}
                </div>
                <p className="mt-1 text-xs text-[#6E6254]">
                  {t("1 kecha uchun (ovqatlanishsiz RO)", "за 1 ночь (без питания RO)")}
                </p>

                <p className="mt-5 text-sm leading-relaxed text-[#5C5346]">
                  {t(
                    "So'rov yuborganingizdan so'ng resepsionist tanlangan sanalarda bo'sh xona mavjudligini tekshiradi va siz bilan bog'lanadi.",
                    "После отправки заявки администратор проверит наличие свободных номеров на выбранные даты и свяжется с вами."
                  )}
                </p>

                <Link
                  href={`/bron-sorovi?category=${encodeURIComponent(category)}`}
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0D1B2A] px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white transition-colors hover:bg-[#16293E]"
                >
                  {t("So'rov yuborish", "Отправить заявку")}
                  <ArrowRight className="h-4 w-4 text-[#C5A880]" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile sticky booking bar */}
      <div className="fixed inset-x-0 bottom-[56px] z-30 border-t border-[#E6DFD3] bg-white/95 px-4 py-2.5 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-md items-center justify-between gap-3">
          <div>
            <span className="block text-[10px] uppercase tracking-[0.12em] text-[#6E6254]">
              {t("Bazaviy tarif", "Базовый тариф")}
            </span>
            <span className="text-sm font-semibold text-[#0D1B2A]">
              {minPrice > 0 ? formatPublicSom(minPrice, lang) : t("So'rov asosida", "По запросу")}
            </span>
          </div>
          <Link
            href={`/bron-sorovi?category=${encodeURIComponent(category)}`}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0D1B2A] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white"
          >
            {t("So'rov yuborish", "Заявка")}
            <ArrowRight className="h-3.5 w-3.5 text-[#C5A880]" />
          </Link>
        </div>
      </div>
    </div>
  );
}
