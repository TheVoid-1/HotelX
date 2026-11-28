"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Phone,
  Mail,
  MapPin,
  Clock,
  ChevronDown,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { usePublicLang } from "./PublicLangContext";
import {
  DEFAULT_ABOUT_RU,
  DEFAULT_ABOUT_UZ,
  DEFAULT_CONTACTS_RU,
  DEFAULT_CONTACTS_UZ,
  DEFAULT_FAQ_RU,
  DEFAULT_FAQ_UZ,
  DEFAULT_PRIVACY_RU,
  DEFAULT_PRIVACY_UZ,
  DEFAULT_RULES_RU,
  DEFAULT_RULES_UZ,
  type FaqEntry,
  type SiteContactsContent,
} from "./publicData";
import type { SiteContentRecord } from "./serverPublicData";

function asRecord(val: unknown): Record<string, unknown> {
  if (val && typeof val === "object" && !Array.isArray(val)) {
    return val as Record<string, unknown>;
  }
  return {};
}

export function AboutView({ record }: { record: SiteContentRecord | null }) {
  const { lang, t } = usePublicLang();
  const raw = asRecord(lang === "ru" ? record?.content_ru : record?.content_uz);
  const def = lang === "ru" ? DEFAULT_ABOUT_RU : DEFAULT_ABOUT_UZ;

  const title =
    (lang === "ru" ? record?.title_ru : record?.title_uz) ||
    t("Biz haqimizda", "О комплексе");
  const subtitle =
    typeof raw.subtitle === "string" && raw.subtitle ? raw.subtitle : def.subtitle;
  const lead =
    typeof raw.lead === "string" && raw.lead ? raw.lead : def.lead;
  const paragraphs = Array.isArray(raw.paragraphs)
    ? (raw.paragraphs.filter((p) => typeof p === "string") as string[])
    : def.paragraphs;

  return (
    <div className="bg-[#FAF8F5] py-14 text-[#0D1B2A]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9A7B4F]">
          HotelX Resort
        </p>
        <h1
          className="mt-2 text-4xl font-semibold text-[#0D1B2A] sm:text-5xl"
          style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
        >
          {title}
        </h1>
        <p className="mt-3 text-lg text-[#6E6254]">{subtitle}</p>

        <div className="mt-10 overflow-hidden rounded-2xl border border-[#E6DFD3] bg-white shadow-sm">
          <div className="grid lg:grid-cols-12">
            <div className="relative h-72 lg:col-span-5 lg:h-auto lg:min-h-[320px]">
              <Image
                src="/resort-images/grand-hall.jpg"
                alt="HotelX"
                fill
                priority
                quality={80}
                sizes="(max-width: 1024px) 100vw, 42vw"
                className="object-cover"
              />
            </div>
            <div className="space-y-4 p-6 sm:p-10 lg:col-span-7">
              <p className="text-lg font-medium leading-relaxed text-[#0D1B2A]">
                {lead}
              </p>
              {paragraphs.map((p, idx) => (
                <p key={idx} className="text-sm leading-relaxed text-[#5C5346]">
                  {p}
                </p>
              ))}
              <div className="pt-4">
                <Link
                  href="/bron-sorovi"
                  className="inline-flex items-center gap-2 rounded-full bg-[#0D1B2A] px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-white hover:bg-[#16293E]"
                >
                  {t("Bron so'rovi yuborish", "Отправить заявку")}
                  <ArrowRight className="h-4 w-4 text-[#C5A880]" />
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {def.pillars.map((pillar) => (
            <div
              key={pillar.title}
              className="rounded-2xl border border-[#E6DFD3] bg-white p-6"
            >
              <h2
                className="text-xl font-semibold text-[#0D1B2A]"
                style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
              >
                {pillar.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#5C5346]">
                {pillar.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ContactsView({ record }: { record: SiteContentRecord | null }) {
  const { lang, t } = usePublicLang();
  const raw = asRecord(lang === "ru" ? record?.content_ru : record?.content_uz);
  const def = lang === "ru" ? DEFAULT_CONTACTS_RU : DEFAULT_CONTACTS_UZ;

  const contacts: SiteContactsContent = {
    phone: typeof raw.phone === "string" && raw.phone ? raw.phone : def.phone,
    email: typeof raw.email === "string" && raw.email ? raw.email : def.email,
    address:
      typeof raw.address === "string" && raw.address ? raw.address : def.address,
    hours: typeof raw.hours === "string" && raw.hours ? raw.hours : def.hours,
    telegram:
      typeof raw.telegram === "string" && raw.telegram
        ? raw.telegram
        : def.telegram,
  };

  return (
    <div className="bg-[#FAF8F5] py-14 text-[#0D1B2A]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9A7B4F]">
          {t("Bog'lanish", "Обратная связь")}
        </p>
        <h1
          className="mt-2 text-4xl font-semibold text-[#0D1B2A] sm:text-5xl"
          style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
        >
          {(lang === "ru" ? record?.title_ru : record?.title_uz) ||
            t("Aloqa va Manzil", "Контакты и Адрес")}
        </h1>

        <div className="mt-10 grid gap-8 lg:grid-cols-12">
          <div className="grid gap-5 sm:grid-cols-2 lg:col-span-7">
            <div className="rounded-2xl border border-[#E6DFD3] bg-white p-6">
              <Phone className="h-5 w-5 text-[#C5A880]" />
              <h2 className="mt-3 text-xs font-semibold uppercase tracking-wider text-[#6E6254]">
                {t("Telefon", "Телефон")}
              </h2>
              <p className="mt-1 text-base font-semibold text-[#0D1B2A]">
                {contacts.phone}
              </p>
            </div>

            <div className="rounded-2xl border border-[#E6DFD3] bg-white p-6">
              <Mail className="h-5 w-5 text-[#C5A880]" />
              <h2 className="mt-3 text-xs font-semibold uppercase tracking-wider text-[#6E6254]">
                Email
              </h2>
              <p className="mt-1 text-base font-semibold text-[#0D1B2A]">
                {contacts.email}
              </p>
            </div>

            <div className="rounded-2xl border border-[#E6DFD3] bg-white p-6 sm:col-span-2">
              <MapPin className="h-5 w-5 text-[#C5A880]" />
              <h2 className="mt-3 text-xs font-semibold uppercase tracking-wider text-[#6E6254]">
                {t("Manzil", "Адрес")}
              </h2>
              <p className="mt-1 text-base font-medium text-[#0D1B2A]">
                {contacts.address}
              </p>
            </div>

            <div className="rounded-2xl border border-[#E6DFD3] bg-white p-6 sm:col-span-2">
              <Clock className="h-5 w-5 text-[#C5A880]" />
              <h2 className="mt-3 text-xs font-semibold uppercase tracking-wider text-[#6E6254]">
                {t("Ish vaqti", "Время работы")}
              </h2>
              <p className="mt-1 text-base font-medium text-[#0D1B2A]">
                {contacts.hours}
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl bg-[#0D1B2A] p-8 text-white lg:col-span-5">
            <div className="space-y-4">
              <h2
                className="text-3xl font-semibold"
                style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
              >
                {t("Onlayn bron so'rovi", "Онлайн-заявка")}
              </h2>
              <p className="text-sm leading-relaxed text-[#B7C2CE]">
                {t(
                  "Sanalar va xona toifasini tanlab so'rov qoldiring. Resepsionist siz bilan bog'lanib tasdiqlaydi.",
                  "Выберите даты и категорию номера. Администратор свяжется с вами для подтверждения."
                )}
              </p>
            </div>
            <Link
              href="/bron-sorovi"
              className="mt-8 inline-flex items-center justify-center gap-2 rounded-full bg-[#C5A880] px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#0D1B2A] hover:bg-[#D4BA95]"
            >
              {t("So'rov yuborish", "Отправить заявку")}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function FaqView({ record }: { record: SiteContentRecord | null }) {
  const { lang, t } = usePublicLang();
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const rawContent = lang === "ru" ? record?.content_ru : record?.content_uz;
  const rawObj = asRecord(rawContent);
  let items: FaqEntry[] = lang === "ru" ? DEFAULT_FAQ_RU : DEFAULT_FAQ_UZ;

  if (Array.isArray(rawContent) && rawContent.length > 0) {
    const parsed = rawContent.filter(
      (i): i is FaqEntry =>
        Boolean(i && typeof i === "object" && "q" in i && "a" in i)
    );
    if (parsed.length > 0) items = parsed;
  } else if (Array.isArray(rawObj.items) && rawObj.items.length > 0) {
    const parsed = rawObj.items.filter(
      (i): i is FaqEntry =>
        Boolean(i && typeof i === "object" && "q" in i && "a" in i)
    );
    if (parsed.length > 0) items = parsed;
  }

  return (
    <div className="bg-[#FAF8F5] py-14 text-[#0D1B2A]">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9A7B4F]">
          FAQ
        </p>
        <h1
          className="mt-2 text-4xl font-semibold text-[#0D1B2A] sm:text-5xl"
          style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
        >
          {(lang === "ru" ? record?.title_ru : record?.title_uz) ||
            t("Ko'p so'raladigan savollar", "Часто задаваемые вопросы")}
        </h1>

        <div className="mt-10 space-y-3">
          {items.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={idx}
                className="overflow-hidden rounded-2xl border border-[#E6DFD3] bg-white"
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
                >
                  <span className="text-base font-semibold text-[#0D1B2A]">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-[#9A7B4F] transition-transform ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-[#EFEAE0] px-6 py-4 text-sm leading-relaxed text-[#5C5346]">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function RulesView({ record }: { record: SiteContentRecord | null }) {
  const { lang, t } = usePublicLang();
  const raw = asRecord(lang === "ru" ? record?.content_ru : record?.content_uz);
  const def = lang === "ru" ? DEFAULT_RULES_RU : DEFAULT_RULES_UZ;

  const intro =
    typeof raw.intro === "string" && raw.intro ? raw.intro : def.intro;
  const sections = Array.isArray(raw.sections)
    ? (raw.sections as { title: string; items: string[] }[])
    : def.sections;

  return (
    <div className="bg-[#FAF8F5] py-14 text-[#0D1B2A]">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9A7B4F]">
          {t("Ichki tartib", "Внутренний порядок")}
        </p>
        <h1
          className="mt-2 text-4xl font-semibold text-[#0D1B2A] sm:text-5xl"
          style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
        >
          {(lang === "ru" ? record?.title_ru : record?.title_uz) ||
            t("Mehmonxona qoidalari", "Правила проживания")}
        </h1>
        <p className="mt-4 text-base text-[#5C5346]">{intro}</p>

        <div className="mt-8 space-y-6">
          {sections.map((sec, idx) => (
            <section
              key={idx}
              className="rounded-2xl border border-[#E6DFD3] bg-white p-6 sm:p-8"
            >
              <h2
                className="text-2xl font-semibold text-[#0D1B2A]"
                style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
              >
                {sec.title}
              </h2>
              <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#5C5346]">
                {sec.items?.map((line, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C5A880]" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PrivacyView({ record }: { record: SiteContentRecord | null }) {
  const { lang, t } = usePublicLang();
  const raw = asRecord(lang === "ru" ? record?.content_ru : record?.content_uz);
  const def = lang === "ru" ? DEFAULT_PRIVACY_RU : DEFAULT_PRIVACY_UZ;

  const intro =
    typeof raw.intro === "string" && raw.intro ? raw.intro : def.intro;
  const sections = Array.isArray(raw.sections)
    ? (raw.sections as { title: string; body: string }[])
    : def.sections;

  return (
    <div className="bg-[#FAF8F5] py-14 text-[#0D1B2A]">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#9A7B4F]">
          <ShieldCheck className="h-4 w-4" />
          <span>{t("Ma'lumotlar himoyasi", "Защита данных")}</span>
        </div>
        <h1
          className="mt-2 text-4xl font-semibold text-[#0D1B2A] sm:text-5xl"
          style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
        >
          {(lang === "ru" ? record?.title_ru : record?.title_uz) ||
            t("Maxfiylik siyosati", "Политика конфиденциальности")}
        </h1>
        <p className="mt-4 text-base text-[#5C5346]">{intro}</p>

        <div className="mt-8 space-y-6">
          {sections.map((sec, idx) => (
            <section
              key={idx}
              className="rounded-2xl border border-[#E6DFD3] bg-white p-6 sm:p-8"
            >
              <h2
                className="text-2xl font-semibold text-[#0D1B2A]"
                style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
              >
                {sec.title}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#5C5346]">
                {sec.body}
              </p>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
