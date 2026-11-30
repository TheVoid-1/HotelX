"use client";

import React, { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { X, ChevronLeft, ChevronRight, Maximize2 } from "lucide-react";
import { usePublicLang } from "@/components/public/PublicLangContext";
import {
  GALLERY_IMAGES,
  type GalleryImageItem,
} from "@/components/public/publicData";

type FilterKey = "all" | GalleryImageItem["category"];

export default function GalleryPage() {
  const { lang, t } = usePublicLang();
  const [filter, setFilter] = useState<FilterKey>("all");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const filters: { key: FilterKey; label: string }[] = [
    { key: "all", label: t("Barchasi", "Все фото") },
    { key: "architecture", label: t("Me'morchilik", "Архитектура") },
    { key: "rooms", label: t("Xonalar", "Номера") },
    { key: "dining", label: t("Restoran", "Ресторан") },
    { key: "wellness", label: t("Spa va dam olish", "Спа и отдых") },
    { key: "nature", label: t("Tabiat", "Природа") },
  ];

  const items =
    filter === "all"
      ? GALLERY_IMAGES
      : GALLERY_IMAGES.filter((item) => item.category === filter);

  const activeItem = activeIndex !== null ? items[activeIndex] ?? null : null;

  const showPrev = useCallback(() => {
    setActiveIndex((prev) =>
      prev === null ? null : (prev - 1 + items.length) % items.length
    );
  }, [items.length]);

  const showNext = useCallback(() => {
    setActiveIndex((prev) =>
      prev === null ? null : (prev + 1) % items.length
    );
  }, [items.length]);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveIndex(null);
      else if (e.key === "ArrowLeft") showPrev();
      else if (e.key === "ArrowRight") showNext();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, showPrev, showNext]);

  return (
    <div className="bg-[#FAF8F5] py-14 text-[#0D1B2A]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#7A5E35]">
            {t("Vizual sharh", "Визуальный обзор")}
          </p>
          <h1
            className="mt-2 text-4xl font-semibold text-[#0D1B2A] sm:text-5xl"
            style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
          >
            {t("Fotogalereya", "Фотогалерея")}
          </h1>
          <p className="mt-3 text-base text-[#5C5346]">
            {t(
              "Majmua hududi, xonalar va dam olish maskanlaridan lavhalar.",
              "Фотографии территории комплекса, номеров и зон отдыха."
            )}
          </p>
        </div>

        <div className="mt-8 flex flex-wrap gap-2">
          {filters.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => {
                setFilter(f.key);
                setActiveIndex(null);
              }}
              className={`rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] transition-colors ${
                filter === f.key
                  ? "bg-[#0D1B2A] text-white"
                  : "border border-[#DFD6C7] bg-white text-[#5C5346] hover:border-[#C5A880]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className="group relative overflow-hidden rounded-2xl border border-[#E6DFD3] bg-white text-left shadow-sm transition-shadow hover:shadow-lg"
            >
              <div className="relative h-64 overflow-hidden">
                <Image
                  src={item.src}
                  alt={lang === "ru" ? item.titleRu : item.titleUz}
                  fill
                  quality={75}
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-[#0D1B2A]/75 text-white opacity-0 transition-opacity group-hover:opacity-100">
                  <Maximize2 className="h-4 w-4" />
                </div>
              </div>
              <div className="p-5">
                <h2
                  className="text-xl font-semibold text-[#0D1B2A]"
                  style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
                >
                  {lang === "ru" ? item.titleRu : item.titleUz}
                </h2>
                <p className="mt-1 text-sm text-[#5C5346]">
                  {lang === "ru" ? item.captionRu : item.captionUz}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {activeItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D1B2A]/95 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={lang === "ru" ? activeItem.titleRu : activeItem.titleUz}
          onClick={() => setActiveIndex(null)}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setActiveIndex(null);
            }}
            className="absolute right-5 top-5 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            aria-label={t("Yopish", "Закрыть")}
          >
            <X className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              showPrev();
            }}
            className="hidden sm:flex absolute left-4 top-1/2 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            aria-label={t("Oldingi", "Предыдущее")}
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <div
            className="max-h-[85vh] max-w-4xl overflow-hidden rounded-2xl bg-[#132033]"
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              src={activeItem.src}
              alt={lang === "ru" ? activeItem.titleRu : activeItem.titleUz}
              width={1400}
              height={900}
              quality={85}
              sizes="90vw"
              className="max-h-[65vh] w-full object-contain"
            />
            <div className="p-5 text-white">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3
                    className="text-2xl font-semibold"
                    style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
                  >
                    {lang === "ru" ? activeItem.titleRu : activeItem.titleUz}
                  </h3>
                  <p className="mt-1 text-sm text-[#D1D8E0]">
                    {lang === "ru" ? activeItem.captionRu : activeItem.captionUz}
                  </p>
                </div>
                <div className="flex items-center gap-2 sm:hidden shrink-0">
                  <button
                    type="button"
                    onClick={showPrev}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white"
                    aria-label={t("Oldingi", "Предыдущее")}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={showNext}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white"
                    aria-label={t("Keyingi", "Следующее")}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              showNext();
            }}
            className="hidden sm:flex absolute right-4 top-1/2 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            aria-label={t("Keyingi", "Следующее")}
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      )}
    </div>
  );
}
