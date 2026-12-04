"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, Globe, User, PhoneCall, CalendarCheck } from "lucide-react";
import { usePublicLang } from "./PublicLangContext";
import {
  DEFAULT_CONTACTS_RU,
  DEFAULT_CONTACTS_UZ,
  type SiteContactsContent,
} from "./publicData";

interface PublicHeaderProps {
  contactsUz?: Partial<SiteContactsContent> | null;
  contactsRu?: Partial<SiteContactsContent> | null;
}

export function PublicHeader({ contactsUz, contactsRu }: PublicHeaderProps) {
  const { lang, setLang, t } = usePublicLang();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const contacts =
    lang === "ru"
      ? { ...DEFAULT_CONTACTS_RU, ...(contactsRu ?? {}) }
      : { ...DEFAULT_CONTACTS_UZ, ...(contactsUz ?? {}) };
  const phoneHref = `tel:${contacts.phone.replace(/[^+\d]/g, "")}`;

  const isHome = pathname === "/";
  const isTransparent = isHome && !scrolled && !mobileOpen;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  const navLinks = [
    { href: "/xonalar-royxati", label: t("Xonalar", "Номера") },
    { href: "/sayt-xizmatlar", label: t("Xizmatlar", "Услуги") },
    { href: "/galereya", label: t("Galereya", "Галерея") },
    { href: "/biz-haqimizda", label: t("Biz haqimizda", "О нас") },
    { href: "/aloqa", label: t("Aloqa", "Контакты") },
  ];

  return (
    <>
      <header
        className={`z-50 transition-all duration-300 ${
          isHome ? "fixed inset-x-0 top-0" : "sticky top-0"
        } ${
          isTransparent
            ? "border-b border-white/15 bg-[#0D1B2A]/25 backdrop-blur-sm"
            : "border-b border-[#E6DFD3] bg-[#FAF8F5]/95 backdrop-blur-md shadow-xs"
        }`}
      >
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className={`flex items-center gap-3 transition-opacity hover:opacity-80 ${
              isTransparent ? "text-white" : "text-[#0D1B2A]"
            }`}
          >
            <span
              className={`text-2xl font-semibold tracking-[0.22em] ${
                isTransparent ? "text-white" : "text-[#0D1B2A]"
              }`}
              style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
            >
              HOTELX
            </span>
            <span className="hidden h-4 w-px bg-[#C5A880] sm:inline-block" />
            <span
              className={`hidden text-[11px] uppercase tracking-[0.2em] sm:inline-block ${
                isTransparent ? "text-[#E6DFD3]" : "text-[#6E6254]"
              }`}
            >
              {t("Kurort va Mehmonxona", "Курорт и Отель")}
            </span>
          </Link>

          <nav className="hidden items-center gap-7 lg:flex">
            {navLinks.map((item) => {
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`text-sm font-medium tracking-wide transition-colors ${
                    isTransparent
                      ? active
                        ? "text-[#C5A880] underline decoration-[#C5A880] decoration-2 underline-offset-8"
                        : "text-white/90 hover:text-white"
                      : active
                      ? "text-[#7A5E35] underline decoration-[#C5A880] decoration-2 underline-offset-8"
                      : "text-[#0D1B2A]/80 hover:text-[#0D1B2A]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden items-center gap-3 lg:flex">
            <div
              className={`flex items-center rounded-full border p-0.5 text-xs font-medium ${
                isTransparent
                  ? "border-white/25 bg-white/10 backdrop-blur-sm"
                  : "border-[#DFD6C7] bg-white"
              }`}
              role="group"
              aria-label={t("Til tanlash", "Выбор языка")}
            >
              <Globe className="ml-2 mr-1 h-3.5 w-3.5 text-[#C5A880]" />
              <button
                type="button"
                onClick={() => setLang("uz")}
                className={`rounded-full px-2.5 py-1 transition-colors ${
                  lang === "uz"
                    ? isTransparent
                      ? "bg-[#C5A880] text-[#0D1B2A] font-semibold"
                      : "bg-[#0D1B2A] text-white"
                    : isTransparent
                    ? "text-white/80 hover:text-white"
                    : "text-[#5C5346] hover:text-[#0D1B2A]"
                }`}
              >
                UZ
              </button>
              <button
                type="button"
                onClick={() => setLang("ru")}
                className={`rounded-full px-2.5 py-1 transition-colors ${
                  lang === "ru"
                    ? isTransparent
                      ? "bg-[#C5A880] text-[#0D1B2A] font-semibold"
                      : "bg-[#0D1B2A] text-white"
                    : isTransparent
                    ? "text-white/80 hover:text-white"
                    : "text-[#5C5346] hover:text-[#0D1B2A]"
                }`}
              >
                RU
              </button>
            </div>

            <Link
              href="/kabinet/kirish"
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-full border px-4 py-2 text-xs font-medium tracking-wide transition-colors ${
                isTransparent
                  ? "border-white/30 bg-white/10 text-white hover:bg-white/20"
                  : "border-[#D4C7B4] bg-white text-[#0D1B2A] hover:border-[#C5A880] hover:bg-[#F5F0E8]"
              }`}
            >
              <User className="h-3.5 w-3.5 text-[#C5A880]" />
              {t("Kirish / Kabinet", "Войти / Кабинет")}
            </Link>

            <Link
              href="/bron-sorovi"
              className={`inline-flex items-center whitespace-nowrap shrink-0 rounded-full px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] transition-colors ${
                isTransparent
                  ? "bg-[#C5A880] text-[#0D1B2A] hover:bg-[#D4BA95]"
                  : "bg-[#0D1B2A] text-[#FAF8F5] hover:bg-[#16293E]"
              }`}
            >
              {t("Bron so'rovi", "Запрос брони")}
            </Link>
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={() => setLang(lang === "uz" ? "ru" : "uz")}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                isTransparent
                  ? "border-white/30 bg-white/10 text-white"
                  : "border-[#DFD6C7] bg-white text-[#0D1B2A]"
              }`}
            >
              {lang.toUpperCase()}
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-full border ${
                isTransparent
                  ? "border-white/30 bg-white/10 text-white"
                  : "border-[#DFD6C7] bg-white text-[#0D1B2A]"
              }`}
              aria-label={t("Menyuni ochish", "Открыть меню")}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#E6DFD3] bg-[#FAF8F5] px-4 py-5 lg:hidden">
          <div className="flex flex-col gap-3">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-[#0D1B2A] hover:bg-[#EFEAE0]"
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-2 flex flex-col gap-2 border-t border-[#E6DFD3] pt-4">
              <Link
                href="/kabinet/kirish"
                onClick={() => setMobileOpen(false)}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-[#D4C7B4] bg-white px-4 py-2.5 text-sm font-medium text-[#0D1B2A]"
              >
                <User className="h-4 w-4 text-[#9A7B4F]" />
                {t("Kirish / Kabinet", "Войти / Кабинет")}
              </Link>
              <Link
                href="/bron-sorovi"
                onClick={() => setMobileOpen(false)}
                className="inline-flex items-center justify-center rounded-full bg-[#0D1B2A] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white"
              >
                {t("Bron so'rovi", "Запрос брони")}
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>

    {/* Mobile sticky quick-action bar */}
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E6DFD3] bg-[#FAF8F5]/95 px-3 py-2.5 backdrop-blur-md lg:hidden">
      <div className="mx-auto flex max-w-md items-center gap-2.5">
        <a
          href={phoneHref}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#D4C7B4] bg-white px-3 py-2.5 text-xs font-semibold text-[#0D1B2A]"
        >
          <PhoneCall className="h-3.5 w-3.5 text-[#9A7B4F]" />
          <span>{t("Qo'ng'iroq", "Позвонить")}</span>
        </a>
        <Link
          href="/bron-sorovi"
          className="inline-flex flex-[1.4] items-center justify-center gap-1.5 rounded-full bg-[#0D1B2A] px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#FAF8F5]"
        >
          <CalendarCheck className="h-3.5 w-3.5 text-[#C5A880]" />
          <span>{t("Bron so'rovi", "Запрос брони")}</span>
        </Link>
      </div>
    </div>
  </>
  );
}
