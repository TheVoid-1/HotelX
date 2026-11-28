"use client";

import React, { useMemo } from "react";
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
} from "lucide-react";
import { formatSom } from "@/lib/format";
import { usePublicLang } from "./PublicLangContext";
import { BookingBar } from "./BookingBar";
import {
  DEFAULT_CONTACTS_RU,
  DEFAULT_CONTACTS_UZ,
  GALLERY_IMAGES,
  getCategoryMeta,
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
  const previewServices = services.slice(0, 6);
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
      {/* Hero */}
      <section className="relative overflow-hidden bg-[#0D1B2A]">
        <div className="absolute inset-0">
          <Image
            src="/resort-images/hero-resort.jpg"
            alt="HotelX Resort"
            fill
            priority
            quality={80}
            sizes="100vw"
            className="object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0D1B2A]/75 via-[#0D1B2A]/50 to-[#0D1B2A]/90" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 pb-28 pt-24 sm:px-6 sm:pb-32 sm:pt-32 lg:px-8">
          <div className="max-w-3xl space-y-6">
            <div className="inline-flex items-center gap-3 border-b border-[#C5A880]/50 pb-2 text-xs font-semibold uppercase tracking-[0.26em] text-[#C5A880]">
              <span>HotelX Resort</span>
              <span>·</span>
              <span>{t("O'zbekiston", "Узбекистан")}</span>
            </div>

            <h1
              className="text-4xl font-semibold leading-[1.1] tracking-tight text-white sm:text-6xl"
              style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
            >
              {t(
                "Sokinlik, nafis me'morchilik va samimiy mehmondo'stlik",
                "Тишина природы, изысканная архитектура и искреннее гостеприимство"
              )}
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-[#E6DFD3]/90 sm:text-lg">
              {t(
                "Oilaviy hordiq va ish safarlari uchun mo'ljallangan zamonaviy kurort majmuasi. Qulay xona toifasini tanlang va onlayn bron so'rovini yuboring.",
                "Современный курортный комплекс для семейного отдыха и деловых поездок. Выберите категорию номера и отправьте онлайн-заявку."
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

      {/* Room Categories Preview (Asymmetric C1 Cards) */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mb-12 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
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
                      {cat.count} {t("ta faol xona", "активных комнат")}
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
                          {t("Kechalik narx", "Цена за ночь")}
                        </span>
                        <span className="text-lg font-semibold text-[#0D1B2A]">
                          {formatSom(cat.minPrice)}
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

      {/* Featured Services */}
      <section className="border-y border-[#E6DFD3] bg-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-12 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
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

          {previewServices.length === 0 ? (
            <p className="text-sm text-[#5C5346]">
              {t(
                "Hozircha ommaviy xizmatlar katalogi bo'sh.",
                "Публичный каталог услуг пока пуст."
              )}
            </p>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {previewServices.map((srv) => (
                <div
                  key={srv.id}
                  className="flex flex-col justify-between rounded-xl border border-[#E6DFD3] bg-[#FAF8F5] p-6 transition-colors hover:border-[#C5A880]"
                >
                  <div>
                    <span className="inline-block rounded-full bg-[#EFEAE0] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#664D29]">
                      {srv.category}
                    </span>
                    <h3
                      className="mt-4 text-xl font-semibold text-[#0D1B2A]"
                      style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
                    >
                      {srv.name}
                    </h3>
                  </div>
                  <div className="mt-6 flex items-center justify-between border-t border-[#E6DFD3] pt-4">
                    <span className="text-base font-semibold text-[#0D1B2A]">
                      {formatSom(srv.price)}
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
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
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
      <section className="bg-[#0D1B2A] py-20 text-[#FAF8F5]">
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

      {/* Contact Block */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:py-20 sm:px-6 lg:px-8">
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
