"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  CalendarCheck,
  CreditCard,
  Home,
  LogOut,
  Sparkles,
  User,
} from "lucide-react";
import { useCabinet } from "./CabinetContext";
import { CABINET_TEXT } from "./cabinetI18n";

export function CabinetShell({ children }: { children: React.ReactNode }) {
  const { lang, setLang, customer, loading, logout } = useCabinet();
  const pathname = usePathname();
  const t = CABINET_TEXT[lang];

  const navItems = [
    { href: "/kabinet", label: t.nav.home, icon: Home, exact: true },
    { href: "/kabinet/bronlarim", label: t.nav.bookings, icon: CalendarCheck, exact: false },
    { href: "/kabinet/xizmatlar", label: t.nav.services, icon: Sparkles, exact: false },
    { href: "/kabinet/hisobim", label: t.nav.billing, icon: CreditCard, exact: false },
    { href: "/kabinet/profilim", label: t.nav.profile, icon: User, exact: false },
  ];

  if (loading || !customer) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] text-[#0D1B2A] flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-[#C5A880] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-[#4A5568]">{t.common.loading}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#0D1B2A] flex flex-col">
      <header className="sticky top-0 z-30 bg-[#0D1B2A] text-white border-b border-[#C5A880]/25 shadow-sm">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <Link href="/kabinet" className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-[#C5A880]/60 bg-[#132033] flex items-center justify-center shrink-0">
              <span
                className="text-sm sm:text-base font-semibold text-[#C5A880]"
                style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
              >
                HX
              </span>
            </div>
            <div className="min-w-0">
              <div
                className="text-base sm:text-lg font-semibold tracking-wide leading-none text-white truncate"
                style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
              >
                HotelX Resort
              </div>
              <div className="hidden sm:block text-[11px] uppercase tracking-[0.16em] text-[#C5A880] mt-0.5 truncate">
                {t.brandSub}
              </div>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-1">
            {navItems.map((item) => {
              const active = item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                    active
                      ? "bg-[#132033] text-[#C5A880] border border-[#C5A880]/30"
                      : "text-slate-200 hover:text-white hover:bg-white/5"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/"
              className="hidden sm:inline-flex items-center px-2.5 py-1.5 rounded-full border border-white/15 text-xs font-medium text-[#E6DFD3] hover:text-white hover:border-[#C5A880]/40 transition-colors shrink-0"
            >
              {lang === "ru" ? "На сайт" : "Saytga"}
            </Link>
            <div className="flex items-center rounded-lg bg-[#132033] border border-[#C5A880]/25 p-0.5 text-xs font-medium">
              <button
                type="button"
                onClick={() => setLang("uz")}
                className={`px-2 py-1 rounded-md transition-colors ${
                  lang === "uz"
                    ? "bg-[#C5A880] text-[#0D1B2A] font-semibold"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                UZ
              </button>
              <button
                type="button"
                onClick={() => setLang("ru")}
                className={`px-2 py-1 rounded-md transition-colors ${
                  lang === "ru"
                    ? "bg-[#C5A880] text-[#0D1B2A] font-semibold"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                RU
              </button>
            </div>

            <Link
              href="/kabinet/bildirishnomalar"
              aria-label={t.nav.notifications}
              className={`p-2 rounded-lg border transition-colors ${
                pathname.startsWith("/kabinet/bildirishnomalar")
                  ? "bg-[#132033] border-[#C5A880]/40 text-[#C5A880]"
                  : "border-white/10 text-slate-200 hover:text-white hover:bg-white/5"
              }`}
            >
              <Bell className="w-4 h-4" />
            </Link>

            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-white/15 text-xs font-medium text-slate-200 hover:text-white hover:border-[#C5A880]/40 transition-colors shrink-0"
              aria-label={t.nav.logout}
              title={t.nav.logout}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.nav.logout}</span>
            </button>
          </div>
        </div>

      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-6 pb-24 lg:py-8">
        {children}
      </main>

      <nav
        aria-label={lang === "ru" ? "Мобильная навигация" : "Mobil navigatsiya"}
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[#C5A880]/25 bg-[#0D1B2A]/95 backdrop-blur-md px-1 py-1.5 flex items-center justify-around"
      >
        {navItems.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 ${
                active ? "text-[#C5A880]" : "text-[#D1D8E0]"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
