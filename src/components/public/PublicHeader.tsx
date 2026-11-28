"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, Globe, User } from "lucide-react";
import { usePublicLang } from "./PublicLangContext";

export function PublicHeader() {
  const { lang, setLang, t } = usePublicLang();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: "/xonalar-royxati", label: t("Xonalar", "Номера") },
    { href: "/sayt-xizmatlar", label: t("Xizmatlar", "Услуги") },
    { href: "/galereya", label: t("Galereya", "Галерея") },
    { href: "/biz-haqimizda", label: t("Biz haqimizda", "О нас") },
    { href: "/aloqa", label: t("Aloqa", "Контакты") },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-[#E6DFD3] bg-[#FAF8F5]/95 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-3 text-[#0D1B2A] transition-opacity hover:opacity-80"
        >
          <span
            className="text-2xl font-semibold tracking-[0.22em] text-[#0D1B2A]"
            style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
          >
            HOTELX
          </span>
          <span className="hidden h-4 w-px bg-[#C5A880] sm:inline-block" />
          <span className="hidden text-[11px] uppercase tracking-[0.2em] text-[#6E6254] sm:inline-block">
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
                  active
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
            className="flex items-center rounded-full border border-[#DFD6C7] bg-white p-0.5 text-xs font-medium"
            role="group"
            aria-label={t("Til tanlash", "Выбор языка")}
          >
            <Globe className="ml-2 mr-1 h-3.5 w-3.5 text-[#9A7B4F]" />
            <button
              type="button"
              onClick={() => setLang("uz")}
              className={`rounded-full px-2.5 py-1 transition-colors ${
                lang === "uz"
                  ? "bg-[#0D1B2A] text-white"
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
                  ? "bg-[#0D1B2A] text-white"
                  : "text-[#5C5346] hover:text-[#0D1B2A]"
              }`}
            >
              RU
            </button>
          </div>

          <Link
            href="/kabinet/kirish"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D4C7B4] bg-white px-4 py-2 text-xs font-medium tracking-wide text-[#0D1B2A] transition-colors hover:border-[#C5A880] hover:bg-[#F5F0E8]"
          >
            <User className="h-3.5 w-3.5 text-[#9A7B4F]" />
            {t("Kirish / Kabinet", "Войти / Кабинет")}
          </Link>

          <Link
            href="/bron-sorovi"
            className="inline-flex items-center rounded-full bg-[#0D1B2A] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#FAF8F5] transition-colors hover:bg-[#16293E]"
          >
            {t("Bron so'rovi", "Запрос брони")}
          </Link>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <button
            type="button"
            onClick={() => setLang(lang === "uz" ? "ru" : "uz")}
            className="rounded-full border border-[#DFD6C7] bg-white px-3 py-1.5 text-xs font-semibold text-[#0D1B2A]"
          >
            {lang.toUpperCase()}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#DFD6C7] bg-white text-[#0D1B2A]"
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
  );
}
