import React from "react";
import Link from "next/link";
import { ArrowLeft, Home } from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="resort-theme flex min-h-screen flex-col items-center justify-center bg-[#FAF8F5] px-4 py-20 text-[#0D1B2A]">
      <div className="w-full max-w-lg rounded-2xl border border-[#E6DFD3] bg-white p-8 text-center shadow-sm sm:p-12">
        <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#7A5E35]">
          HOTELX · 404
        </p>
        <h1
          className="mt-3 text-4xl font-semibold text-[#0D1B2A] sm:text-5xl"
          style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
        >
          Sahifa topilmadi
        </h1>
        <p className="mt-1.5 text-sm text-[#5C5346]">Страница не найдена</p>

        <p className="mt-5 text-sm leading-relaxed text-[#5C5346]">
          Siz izlayotgan sahifa ko&apos;chirilgan yoki mavjud emas. Asosiy
          sahifaga qaytishingiz mumkin.
        </p>
        <p className="mt-1 text-xs leading-relaxed text-[#6E6254]">
          Запрашиваемая страница перемещена или не существует. Вы можете вернуться на главную.
        </p>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0D1B2A] px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#16293E]"
          >
            <Home className="h-4 w-4 text-[#C5A880]" />
            Bosh sahifa / Главная
          </Link>
          <Link
            href="/xonalar-royxati"
            className="inline-flex items-center justify-center gap-2 rounded-full border border-[#D4C7B4] px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#0D1B2A] hover:border-[#C5A880]"
          >
            <ArrowLeft className="h-4 w-4 text-[#7A5E35]" />
            Xonalar / Номера
          </Link>
        </div>
      </div>
    </div>
  );
}
