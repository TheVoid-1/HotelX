"use client";

import React from "react";
import Link from "next/link";
import { useCabinet } from "./CabinetContext";
import { CABINET_TEXT } from "./cabinetI18n";

export function CabinetAuthCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  const { lang, setLang } = useCabinet();
  const t = CABINET_TEXT[lang];

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#0D1B2A] flex flex-col justify-center px-4 py-10">
      <div className="max-w-md w-full mx-auto">
        <div className="flex items-center justify-between mb-6">
          <Link href="/" className="flex items-center gap-3 hover:opacity-85 transition-opacity">
            <div className="w-10 h-10 rounded-full bg-[#0D1B2A] border border-[#C5A880]/60 flex items-center justify-center">
              <span
                className="text-base font-semibold text-[#C5A880]"
                style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
              >
                HX
              </span>
            </div>
            <div>
              <div
                className="text-xl font-semibold text-[#0D1B2A] leading-none"
                style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
              >
                HotelX Resort
              </div>
              <div className="text-[11px] uppercase tracking-[0.16em] text-[#7A5E35] mt-0.5">
                {t.brandSub}
              </div>
            </div>
          </Link>

          <div className="flex items-center rounded-lg bg-white border border-[#E8E1D6] p-0.5 text-xs font-medium shadow-xs">
            <button
              type="button"
              onClick={() => setLang("uz")}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                lang === "uz"
                  ? "bg-[#0D1B2A] text-[#C5A880] font-semibold"
                  : "text-slate-600 hover:text-[#0D1B2A]"
              }`}
            >
              UZ
            </button>
            <button
              type="button"
              onClick={() => setLang("ru")}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                lang === "ru"
                  ? "bg-[#0D1B2A] text-[#C5A880] font-semibold"
                  : "text-slate-600 hover:text-[#0D1B2A]"
              }`}
            >
              RU
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E8E1D6] shadow-[0_12px_36px_rgba(13,27,42,0.06)] overflow-hidden">
          <div className="bg-[#0D1B2A] px-6 py-5 border-b border-[#C5A880]/30">
            <h1
              className="text-2xl font-semibold text-white"
              style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
            >
              {title}
            </h1>
            <p className="text-xs text-slate-300 mt-1">{subtitle}</p>
          </div>
          <div className="p-6">{children}</div>
        </div>
      </div>
    </div>
  );
}
