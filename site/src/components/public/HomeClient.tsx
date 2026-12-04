"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ShieldCheck,
  Clock,
  Sparkles,
  PhoneCall,
  Users,
  Maximize2,
  MapPin,
  Mail,
  Mountain,
  Utensils,
  Droplets,
  Compass,
  Quote,
} from "lucide-react";
import { usePublicLang } from "./PublicLangContext";
import { BookingBar } from "./BookingBar";
import {
  DEFAULT_CONTACTS_RU,
  DEFAULT_CONTACTS_UZ,
  GALLERY_IMAGES,
  formatPublicSom,
  getCategoryMeta,
  ruPlural,
  translateServiceCategory,
  translateServiceName,
  type SiteContactsContent,
} from "./publicData";
import type { PublicRoomSummary, PublicServiceSummary } from "./serverPublicData";

interface HomeClientProps {
  rooms: PublicRoomSummary[];
  services: PublicServiceSummary[];
  contactsUz?: Partial<SiteContactsContent> | null;
  contactsRu?: Partial<SiteContactsContent> | null;
}

interface CategoryGroup {
  category: string;
  minPrice: number;
  maxCapacity: number;
  count: number;
}

export function HomeClient({
  rooms,
  services,
  contactsUz,
  contactsRu,
}: HomeClientProps) {
  const { lang, t } = usePublicLang();

  const { categoryGroups, categoryNames, previewCategories } = useMemo(() => {
    const categoryMap = new Map<string, CategoryGroup>();
    for (const r of rooms) {
      const existing = categoryMap.get(r.category);
      if (!existing) {
        categoryMap.set(r.category, {
          category: r.category,
          minPrice: r.base_price,
          maxCapacity: r.capacity,
          count: 1,
        });
      } else {
        existing.minPrice = Math.min(existing.minPrice, r.base_price);
        existing.maxCapacity = Math.max(existing.maxCapacity, r.capacity);
        existing.count += 1;
      }
    }

    const groups = Array.from(categoryMap.values());
    return {
      categoryGroups: groups,
      categoryNames: groups.map((c) => c.category),
      previewCategories: groups.slice(0, 4),
    };
  }, [rooms]);
  const [selectedBoard, setSelectedBoard] = useState<"RO" | "BB" | "HB" | "FB">("BB");
  const [serviceCat, setServiceCat] = useState<string>("all");

  const boardOptions: { code: "RO" | "BB" | "HB" | "FB"; label: string; add: number }[] = [
    { code: "RO", label: t("RO · Faqat xona", "RO · Без питания"), add: 0 },
    { code: "BB", label: t("BB · Nonushta", "BB · Завтрак"), add: 150000 },
    { code: "HB", label: t("HB · 2 mahal", "HB · Полупансион"), add: 320000 },
    { code: "FB", label: t("FB · 3 mahal", "FB · Полный пансион"), add: 480000 },
  ];
  const activeBoardAdd = boardOptions.find((b) => b.code === selectedBoard)?.add ?? 0;

  const serviceCategories = useMemo(
    () => Array.from(new Set(services.map((s) => s.category))),
    [services]
  );
  const filteredServices = useMemo(() => {
    const list =
      serviceCat === "all"
        ? services
        : services.filter((s) => s.category === serviceCat);
    return list.slice(0, 6);
  }, [services, serviceCat]);

  const contacts =
    lang === "ru"
      ? { ...DEFAULT_CONTACTS_RU, ...(contactsRu ?? {}) }
      : { ...DEFAULT_CONTACTS_UZ, ...(contactsUz ?? {}) };

  const advantages = [
    {
      icon: ShieldCheck,
      title: t("Shaffof tasdiqlash", "Прозрачное подтверждение"),
      desc: t(
        "Har bir veb-so'rov resepsionist tomonidan tekshirilib, telefon orqali tasdiqlanadi.",
        "Каждая онлайн-заявка проверяется администратором и подтверждается по телефону."
      ),
    },
    {
      icon: Clock,
      title: t("24/7 resepsion yordami", "Круглосуточный ресепшн"),
      desc: t(
        "Kunning istalgan vaqtida mehmonlarni kutib olish va maslahat berish xizmati.",
        "Прием гостей и консультации в любое время суток без выходных."
      ),
    },
    {
      icon: Sparkles,
      title: t("Tabiat va osoyishtalik", "Природа и тишина"),
      desc: t(
        "Shahar shovqinidan uzoq, toza havo va keng yashil hududga ega dam olish maskani.",
        "Курортная зона вдали от городского шума со свежим воздухом и зеленой территорией."
      ),
    },
    {
      icon: PhoneCall,
      title: t("Qulay mehmon kabineti", "Удобный кабинет гостя"),
      desc: t(
        "Bron holati va qo'shimcha xizmatlarni shaxsiy kabinet orqali kuzatish imkoniyati.",
        "Отслеживание статуса заявки и дополнительных услуг в личном кабинете."
      ),
    },
  ];

  return (
    <div className="bg-[#FAF8F5] text-[#0D1B2A]">
      {/* Cinematic Hero */}
      <section className="relative overflow-hidden bg-[#0D1B2A]">
        <div className="absolute inset-0">
          <Image
            src="/resort-images/hero-resort.jpg"
            alt="HotelX Resort"
            fill
            priority
            quality={80}
            sizes="100vw"
            className="public-hero-kenburns object-cover opacity-60"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0D1B2A]/75 via-[#0D1B2A]/45 to-[#0D1B2A]/95" />
        </div>

        <div className="relative mx-auto flex min-h-[78vh] max-w-7xl flex-col justify-end px-4 pb-24 pt-36 sm:px-6 sm:pb-32 sm:pt-44 lg:px-8">
          <div className="max-w-3xl space-y-6">
            <div className="inline-flex flex-wrap items-center gap-3 border-b border-[#C5A880]/50 pb-2 text-xs font-semibold uppercase tracking-[0.26em] text-[#C5A880]">
              <span>HotelX Resort</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1.5">
                <Mountain className="h-3.5 w-3.5" />
                {t("1,650 m · Chimyon", "1,650 м · Чимган")}
              </span>
            </div>

            <h1
              className="text-4xl font-semibold leading-[1.06] tracking-tight text-white sm:text-6xl lg:text-[64px]"
              style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
            >
              {lang === "ru" ? (
                <>
                  Тишина природы,{" "}
                  <span className="italic font-normal text-[#E2C9A4]">
                    изысканная
                  </span>{" "}
                  архитектура и искреннее гостеприимство
                </>
              ) : (
                <>
                  Sokinlik,{" "}
                  <span className="italic font-normal text-[#E2C9A4]">
                    nafis
                  </span>{" "}
                  me&apos;morchilik va samimiy mehmondo&apos;stlik
                </>
              )}
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-[#E6DFD3]/90 sm:text-lg">
              {t(
                "Toshkentdan atigi 1.5 soatlik masofada — Chimyon tog'lari bag'ridagi besh yulduzli kurort majmuasi.",
                "Всего в 1.5 часах от Ташкента — пятизвездочный курортный комплекс в сердце Чимганских гор."
              )}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                href="/xonalar-royxati"
                className="inline-flex items-center gap-2 rounded-full bg-[#C5A880] px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#0D1B2A] transition-colors hover:bg-[#D4BA95]"
              >
                {t("Xonalarni ko'rish", "Смотреть номера")}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/galereya"
                className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white backdrop-blur-sm transition-colors hover:bg-white/20"
              >
                {t("Galereya", "Галерея")}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Floating Booking Bar */}
      <div className="px-4 sm:px-6 lg:px-8">
        <BookingBar categories={categoryNames} />
      </div>

      {/* Room Categories Preview (Asymmetric C1 Cards + Interactive Board Selector) */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#7A5E35]">
              {t("Turar joy toifalari", "Категории размещения")}
            </p>
            <h2
              className="mt-2 text-3xl font-semibold text-[#0D1B2A] sm:text-4xl"
              style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
            >
              {t("Xonalar va Lyukslar", "Номера и Люксы")}
            </h2>
          </div>
          <Link
            href="/xonalar-royxati"
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#0D1B2A] hover:text-[#7A5E35]"
          >
            {t("Barcha xonalar", "Все номера")}
            <ArrowRight className="h-4 w-4 text-[#C5A880]" />
          </Link>
        </div>

        <div className="mb-10 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-medium text-[#6E6254]">
            {t("Tarif bo'yicha taxmin:", "Расчет по тарифу:")}
          </span>
          {boardOptions.map((opt) => (
            <button
              key={opt.code}
              type="button"
              onClick={() => setSelectedBoard(opt.code)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                selectedBoard === opt.code
                  ? "bg-[#0D1B2A] text-white"
                  : "border border-[#DFD6C7] bg-white text-[#5C5346] hover:border-[#C5A880]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {previewCategories.length === 0 ? (
          <div className="rounded-2xl border border-[#E6DFD3] bg-white p-10 text-center text-sm text-[#5C5346]">
            {t(
              "Hozircha faol xonalar ro'yxati yuklanmadi. Iltimos, bron so'rovi sahifasi orqali murojaat qiling.",
              "Список активных номеров пока не загружен. Пожалуйста, оставьте заявку на странице бронирования."
            )}
          </div>
        ) : (
          <div className="grid gap-8 md:grid-cols-2">
            {previewCategories.map((cat, idx) => {
              const meta = getCategoryMeta(cat.category);
              const isFeatured = idx === 0;
              return (
                <article
                  key={cat.category}
                  className={`group overflow-hidden rounded-2xl border border-[#E6DFD3] bg-white shadow-sm transition-shadow hover:shadow-lg ${
                    isFeatured && previewCategories.length >= 3 ? "md:col-span-2 md:grid md:grid-cols-12" : ""
                  }`}
                >
                  <div
                    className={`relative overflow-hidden ${
                      isFeatured && previewCategories.length >= 3
                        ? "h-72 md:col-span-7 md:h-full md:min-h-[340px]"
                        : "h-64"
                    }`}
                  >
                    <Image
                      src={meta.image}
                      alt={cat.category}
                      fill
                      quality={75}
                      sizes={
                        isFeatured && previewCategories.length >= 3
                          ? "(max-width: 768px) 100vw, 58vw"
                          : "(max-width: 768px) 100vw, 50vw"
                      }
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute left-4 top-4 rounded-full bg-[#0D1B2A]/85 px-3.5 py-1 text-xs font-medium text-[#FAF8F5] backdrop-blur-sm">
                      {cat.count}{" "}
                      {lang === "ru"
                        ? ruPlural(
                            cat.count,
                            "активный номер",
                            "активных номера",
                            "активных номеров"
                          )
                        : "ta faol xona"}
                    </div>
                  </div>

                  <div
                    className={`flex flex-col justify-between p-6 sm:p-8 ${
                      isFeatured && previewCategories.length >= 3 ? "md:col-span-5" : ""
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-4 text-xs text-[#6E6254]">
                        <span className="inline-flex items-center gap-1">
                          <Maximize2 className="h-3.5 w-3.5 text-[#C5A880]" />
                          {meta.areaSqm} m²
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5 text-[#C5A880]" />
                          {t(`${cat.maxCapacity} kishigacha`, `до ${cat.maxCapacity} гостей`)}
                        </span>
                      </div>
                      <h3
                        className="mt-3 text-2xl font-semibold text-[#0D1B2A]"
                        style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
                      >
                        {cat.category}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#5C5346]">
                        {lang === "ru" ? meta.descRu : meta.descUz}
                      </p>
                    </div>

                    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFEAE0] pt-5">
                      <div>
                        <span className="block text-[11px] uppercase tracking-[0.14em] text-[#6E6254]">
                          {t(`Kechalik narx (${selectedBoard})`, `Цена за ночь (${selectedBoard})`)}
                        </span>
                        <span className="text-lg font-semibold text-[#0D1B2A]">
                          {formatPublicSom(cat.minPrice + activeBoardAdd, lang)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/xonalar-royxati/${encodeURIComponent(cat.category)}`}
                          className="rounded-full border border-[#D4C7B4] px-4 py-2 text-xs font-semibold text-[#0D1B2A] transition-colors hover:border-[#C5A880] hover:bg-[#FAF8F5]"
                        >
                          {t("Batafsil", "Подробнее")}
                        </Link>
                        <Link
                          href={`/bron-sorovi?category=${encodeURIComponent(cat.category)}`}
                          className="rounded-full bg-[#0D1B2A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#16293E]"
                        >
                          {t("So'rov", "Заявка")}
                        </Link>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Editorial Resort Experience Spotlights */}
      <section className="border-t border-[#E6DFD3] bg-[#F5F1EA] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-14 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#7A5E35]">
              {t("HotelX Tajribasi", "Атмосфера HotelX")}
            </p>
            <h2
              className="mt-2 text-3xl font-semibold text-[#0D1B2A] sm:text-4xl"
              style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
            >
              {t(
                "Har bir daqiqasi mazmunli dam olish falsafasi",
                "Философия отдыха в каждой детали"
              )}
            </h2>
          </div>

          <div className="space-y-14">
            <div className="grid items-center gap-8 lg:grid-cols-12">
              <div className="relative h-72 overflow-hidden rounded-2xl border border-[#E6DFD3] sm:h-96 lg:col-span-7">
                <Image
                  src="/resort-images/gourmet-dining.jpg"
                  alt={t("Kurort restorani", "Ресторан курорта")}
                  fill
                  quality={75}
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  className="object-cover"
                />
              </div>
              <div className="space-y-4 lg:col-span-5 lg:pl-6">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#7A5E35]">
                  <Utensils className="h-4 w-4" />
                  <span>{t("Gastronomiya", "Гастрономия")}</span>
                </div>
                <h3
                  className="text-3xl font-semibold text-[#0D1B2A]"
                  style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
                >
                  {t(
                    "Milliy ta'mlar va mualliflik oshxonasi",
                    "Национальная и авторская кухня"
                  )}
                </h3>
                <p className="text-sm leading-relaxed text-[#5C5346]">
                  {t(
                    "Tonggi nonushta, tog' mahsulotlaridan tayyorlangan mavsumiy taomlar va bog' manzarali shinam kechki ovqat zali.",
                    "Утренние завтраки, сезонные блюда из фермерских продуктов и уютный зал с видом на горный сад."
                  )}
                </p>
                <Link
                  href="/bron-sorovi"
                  className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#0D1B2A] hover:text-[#7A5E35]"
                >
                  {t("Stol yoki xona bron qilish", "Забронировать отдых")}
                  <ArrowRight className="h-4 w-4 text-[#C5A880]" />
                </Link>
              </div>
            </div>

            <div className="grid items-center gap-8 lg:grid-cols-12">
              <div className="order-2 space-y-4 lg:order-1 lg:col-span-5 lg:pr-6">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#7A5E35]">
                  <Droplets className="h-4 w-4" />
                  <span>{t("Spa va Termal", "Спа и Термы")}</span>
                </div>
                <h3
                  className="text-3xl font-semibold text-[#0D1B2A]"
                  style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
                >
                  {t(
                    "Termal basseyn va tiklanish marosimlari",
                    "Термальный бассейн и спа-ритуалы"
                  )}
                </h3>
                <p className="text-sm leading-relaxed text-[#5C5346]">
                  {t(
                    "Yil bo'yi isitiladigan toshli yopiq basseyn, sauna va shaxsiy massaj xonalari charchoqni butunlay chiqaradi.",
                    "Круглогодичный теплый каменный бассейн, сауна и индивидуальные процедуры для полного восстановления сил."
                  )}
                </p>
                <Link
                  href="/sayt-xizmatlar"
                  className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#0D1B2A] hover:text-[#7A5E35]"
                >
                  {t("Spa xizmatlarini ko'rish", "Смотреть спа-услуги")}
                  <ArrowRight className="h-4 w-4 text-[#C5A880]" />
                </Link>
              </div>
              <div className="relative order-1 h-72 overflow-hidden rounded-2xl border border-[#E6DFD3] sm:h-96 lg:order-2 lg:col-span-7">
                <Image
                  src="/resort-images/spa-wellness.jpg"
                  alt={t("Termal Spa", "Термальный Спа")}
                  fill
                  quality={75}
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  className="object-cover"
                />
              </div>
            </div>

            <div className="grid items-center gap-8 lg:grid-cols-12">
              <div className="relative h-72 overflow-hidden rounded-2xl border border-[#E6DFD3] sm:h-96 lg:col-span-7">
                <Image
                  src="/resort-images/scenic-river.jpg"
                  alt={t("Soy bo'yi sayr yo'lagi", "Прогулочная зона у реки")}
                  fill
                  quality={75}
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  className="object-cover"
                />
              </div>
              <div className="space-y-4 lg:col-span-5 lg:pl-6">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#7A5E35]">
                  <Compass className="h-4 w-4" />
                  <span>{t("Tabiat va Sayr", "Природа и Прогулки")}</span>
                </div>
                <h3
                  className="text-3xl font-semibold text-[#0D1B2A]"
                  style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
                >
                  {t(
                    "Soy bo'yi xiyoboni va tog' havosi",
                    "Аллея у горной реки и чистый воздух"
                  )}
                </h3>
                <p className="text-sm leading-relaxed text-[#5C5346]">
                  {t(
                    "Yashil o'rmon yo'laklari, musaffo soy shovqini va tonggi sayrlar uchun xavfsiz, obod hudud.",
                    "Зеленые лесные тропы, шум горной реки и ухоженная территория для спокойных утренних прогулок."
                  )}
                </p>
                <Link
                  href="/galereya"
                  className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#0D1B2A] hover:text-[#7A5E35]"
                >
                  {t("Galereyani ko'rish", "Открыть галерею")}
                  <ArrowRight className="h-4 w-4 text-[#C5A880]" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Services with Category Filter */}
      <section
        className="border-y border-[#E6DFD3] bg-white py-20"
        style={{ contentVisibility: "auto", containIntrinsicSize: "520px" }}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#7A5E35]">
                {t("Qo'shimcha imkoniyatlar", "Дополнительный сервис")}
              </p>
              <h2
                className="mt-2 text-3xl font-semibold text-[#0D1B2A] sm:text-4xl"
                style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
              >
                {t("Kurort Xizmatlari", "Услуги Курорта")}
              </h2>
            </div>
            <Link
              href="/sayt-xizmatlar"
              className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#0D1B2A] hover:text-[#7A5E35]"
            >
              {t("Barcha xizmatlar", "Все услуги")}
              <ArrowRight className="h-4 w-4 text-[#C5A880]" />
            </Link>
          </div>

          {serviceCategories.length > 1 && (
            <div className="mb-8 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setServiceCat("all")}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  serviceCat === "all"
                    ? "bg-[#0D1B2A] text-white"
                    : "border border-[#DFD6C7] bg-[#FAF8F5] text-[#5C5346] hover:border-[#C5A880]"
                }`}
              >
                {t("Barchasi", "Все")}
              </button>
              {serviceCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setServiceCat(cat)}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                    serviceCat === cat
                      ? "bg-[#0D1B2A] text-white"
                      : "border border-[#DFD6C7] bg-[#FAF8F5] text-[#5C5346] hover:border-[#C5A880]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {filteredServices.length === 0 ? (
            <p className="text-sm text-[#5C5346]">
              {t(
                "Hozircha ommaviy xizmatlar katalogi bo'sh.",
                "Публичный каталог услуг пока пуст."
              )}
            </p>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredServices.map((srv) => (
                <div
                  key={srv.id}
                  className="flex flex-col justify-between rounded-xl border border-[#E6DFD3] bg-[#FAF8F5] p-6 transition-colors hover:border-[#C5A880]"
                >
                  <div>
                    <span className="inline-block rounded-full bg-[#EFEAE0] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#664D29]">
                      {translateServiceCategory(srv.category, lang)}
                    </span>
                    <h3
                      className="mt-4 text-xl font-semibold text-[#0D1B2A]"
                      style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
                    >
                      {translateServiceName(srv.name, lang)}
                    </h3>
                  </div>
                  <div className="mt-6 flex items-center justify-between border-t border-[#E6DFD3] pt-4">
                    <span className="text-base font-semibold text-[#0D1B2A]">
                      {formatPublicSom(srv.price, lang)}
                    </span>
                    <Link
                      href={`/bron-sorovi?service=${encodeURIComponent(srv.name)}`}
                      className="text-xs font-semibold uppercase tracking-[0.12em] text-[#7A5E35] hover:text-[#0D1B2A]"
                    >
                      {t("So'rovga qo'shish", "В заявку")}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Mosaic Gallery Preview */}
      <section
        className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8"
        style={{ contentVisibility: "auto", containIntrinsicSize: "560px" }}
      >
        <div className="mb-12 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#7A5E35]">
              {t("Vizual sayohat", "Визуальный обзор")}
            </p>
            <h2
              className="mt-2 text-3xl font-semibold text-[#0D1B2A] sm:text-4xl"
              style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
            >
              {t("Majmua Galereyasi", "Галерея Комплекса")}
            </h2>
          </div>
          <Link
            href="/galereya"
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#0D1B2A] hover:text-[#7A5E35]"
          >
            {t("To'liq galereya", "Вся галерея")}
            <ArrowRight className="h-4 w-4 text-[#C5A880]" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-4 md:grid-cols-4 md:grid-rows-2">
          {GALLERY_IMAGES.slice(0, 5).map((img, i) => (
            <Link
              key={img.id}
              href="/galereya"
              className={`group relative overflow-hidden rounded-2xl bg-[#0D1B2A] ${
                i === 0 ? "col-span-2 row-span-2 min-h-[220px] sm:min-h-[320px] md:min-h-[420px]" : "min-h-[140px] sm:min-h-[180px]"
              }`}
            >
              <Image
                src={img.src}
                alt={lang === "ru" ? img.titleRu : img.titleUz}
                fill
                quality={75}
                sizes={
                  i === 0
                    ? "(max-width: 768px) 100vw, 50vw"
                    : "(max-width: 768px) 50vw, 25vw"
                }
                className="object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0D1B2A]/80 via-transparent to-transparent opacity-90" />
              <div className="absolute bottom-4 left-4 right-4">
                <p className="text-sm font-medium text-white">
                  {lang === "ru" ? img.titleRu : img.titleUz}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Hotel Advantages (Navy Block) */}
      <section
        className="bg-[#0D1B2A] py-20 text-[#FAF8F5]"
        style={{ contentVisibility: "auto", containIntrinsicSize: "480px" }}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-12 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C5A880]">
              {t("Afzalliklarimiz", "Наши преимущества")}
            </p>
            <h2
              className="mt-2 text-3xl font-semibold text-white sm:text-4xl"
              style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
            >
              {t(
                "Nima uchun mehmonlar HotelX ni tanlaydi",
                "Почему гости выбирают HotelX"
              )}
            </h2>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {advantages.map((adv) => {
              const Icon = adv.icon;
              return (
                <div
                  key={adv.title}
                  className="rounded-2xl border border-[#1E334B] bg-[#132033] p-6"
                >
                  <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#0D1B2A] text-[#C5A880]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3
                    className="text-xl font-semibold text-white"
                    style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
                  >
                    {adv.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#B7C2CE]">
                    {adv.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Guest Quotes & Route Context */}
      <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-2">
          <blockquote className="rounded-2xl border border-[#E6DFD3] bg-white p-8 shadow-xs">
            <Quote className="h-6 w-6 text-[#C5A880]" />
            <p
              className="mt-4 text-xl italic leading-relaxed text-[#0D1B2A]"
              style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
            >
              {t(
                "“Toshkent shovqinidan keyin Chimyondagi bu sokinlik va issiq termal basseyn oilamiz uchun haqiqiy kashfiyot bo'ldi.”",
                "«Тишина Чимгана и теплый термальный бассейн после городской суеты стали настоящим открытием для нашей семьи.»"
              )}
            </p>
            <footer className="mt-4 text-xs font-semibold uppercase tracking-[0.14em] text-[#7A5E35]">
              {t("Sardorbek A. · Toshkent", "Сардорбек А. · Ташкент")}
            </footer>
          </blockquote>

          <blockquote className="rounded-2xl border border-[#E6DFD3] bg-white p-8 shadow-xs">
            <Quote className="h-6 w-6 text-[#C5A880]" />
            <p
              className="mt-4 text-xl italic leading-relaxed text-[#0D1B2A]"
              style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
            >
              {t(
                "“Xizmat ko'rsatish tezligi va kabinet orqali hammasini kuzatish imkoniyati menga juda yoqdi — hammasi shaffof va qulay.”",
                "«Очень понравился сервис и возможность отслеживать бронь и услуги через личный кабинет — все прозрачно и удобно.»"
              )}
            </p>
            <footer className="mt-4 text-xs font-semibold uppercase tracking-[0.14em] text-[#7A5E35]">
              {t("Dilnoza R. · Samarqand", "Дилноза Р. · Самарканд")}
            </footer>
          </blockquote>
        </div>
      </section>

      {/* Contact Block */}
      <section
        className="mx-auto max-w-7xl px-4 py-14 sm:py-20 sm:px-6 lg:px-8"
        style={{ contentVisibility: "auto", containIntrinsicSize: "340px" }}
      >
        <div className="grid gap-8 rounded-2xl border border-[#E6DFD3] bg-white p-5 sm:p-10 lg:grid-cols-12 lg:items-center">
          <div className="space-y-4 lg:col-span-7">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#7A5E35]">
              {t("Aloqa markazi", "Служба приема")}
            </p>
            <h2
              className="text-3xl font-semibold text-[#0D1B2A] sm:text-4xl"
              style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
            >
              {t(
                "Savollaringiz bormi? Biz bilan bog'laning",
                "Остались вопросы? Свяжитесь с нами"
              )}
            </h2>
            <div className="grid gap-4 pt-2 sm:grid-cols-2">
              <div className="flex items-start gap-3">
                <PhoneCall className="mt-0.5 h-5 w-5 text-[#C5A880]" />
                <div>
                  <span className="block text-xs uppercase tracking-wider text-[#6E6254]">
                    {t("Telefon", "Телефон")}
                  </span>
                  <span className="text-sm font-semibold text-[#0D1B2A]">
                    {contacts.phone}
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-5 w-5 text-[#C5A880]" />
                <div>
                  <span className="block text-xs uppercase tracking-wider text-[#6E6254]">
                    Email
                  </span>
                  <span className="text-sm font-semibold text-[#0D1B2A]">
                    {contacts.email}
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-3 sm:col-span-2">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#C5A880]" />
                <div>
                  <span className="block text-xs uppercase tracking-wider text-[#6E6254]">
                    {t("Manzil", "Адрес")}
                  </span>
                  <span className="text-sm font-medium text-[#0D1B2A]">
                    {contacts.address}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 lg:col-span-5 lg:items-end">
            <Link
              href="/bron-sorovi"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0D1B2A] px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white transition-colors hover:bg-[#16293E] sm:w-auto"
            >
              {t("Onlayn bron so'rovi", "Онлайн-заявка на бронь")}
              <ArrowRight className="h-4 w-4 text-[#C5A880]" />
            </Link>
            <Link
              href="/aloqa"
              className="inline-flex w-full items-center justify-center rounded-full border border-[#D4C7B4] px-7 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#0D1B2A] transition-colors hover:border-[#C5A880] sm:w-auto"
            >
              {t("Batafsil aloqa ma'lumotlari", "Подробные контакты")}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
