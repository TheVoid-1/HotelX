"use client";

import React, { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Users, BedDouble, ArrowRight } from "lucide-react";
import { usePublicLang } from "./PublicLangContext";
import { CustomSelect } from "@/components/ui/CustomSelect";

interface BookingBarProps {
  categories: string[];
}

function getTodayIso(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDaysToIso(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return getTodayIso(days);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function BookingBar({ categories }: BookingBarProps) {
  const router = useRouter();
  const { t } = usePublicLang();
  const baseId = useId();

  const [checkIn, setCheckIn] = useState(getTodayIso(1));
  const [checkOut, setCheckOut] = useState(getTodayIso(3));
  const [guests, setGuests] = useState("2");
  const [category, setCategory] = useState(categories[0] ?? "");

  const handleCheckInChange = (nextCheckIn: string) => {
    setCheckIn(nextCheckIn);
    if (nextCheckIn && (!checkOut || checkOut <= nextCheckIn)) {
      setCheckOut(addDaysToIso(nextCheckIn, 1));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (checkIn) params.set("checkIn", checkIn);
    if (checkOut) params.set("checkOut", checkOut);
    if (guests) params.set("guests", guests);
    if (category) params.set("category", category);
    router.push(`/bron-sorovi?${params.toString()}`);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto -mt-12 relative z-20 max-w-6xl rounded-2xl border border-[#E5DDD0] bg-white p-4 shadow-[0_20px_50px_rgba(13,27,42,0.12)] sm:p-6"
    >
      <div className="grid grid-cols-2 gap-3.5 sm:gap-4 lg:grid-cols-[1fr_1fr_0.85fr_1.15fr_auto] lg:items-end">
        <div>
          <label
            htmlFor={`${baseId}-checkin`}
            className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5C5346]"
          >
            <Calendar className="h-3.5 w-3.5 text-[#7A5E35]" />
            {t("Kirish sanasi", "Дата заезда")}
          </label>
          <input
            id={`${baseId}-checkin`}
            type="date"
            value={checkIn}
            min={getTodayIso(0)}
            onChange={(e) => handleCheckInChange(e.target.value)}
            required
            className="w-full rounded-lg border border-[#DED5C7] bg-[#FAF8F5] px-3 py-2.5 text-sm text-[#0D1B2A] outline-none focus:border-[#7A5E35]"
          />
        </div>

        <div>
          <label
            htmlFor={`${baseId}-checkout`}
            className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5C5346]"
          >
            <Calendar className="h-3.5 w-3.5 text-[#7A5E35]" />
            {t("Chiqish sanasi", "Дата выезда")}
          </label>
          <input
            id={`${baseId}-checkout`}
            type="date"
            value={checkOut}
            min={addDaysToIso(checkIn || getTodayIso(0), 1)}
            onChange={(e) => setCheckOut(e.target.value)}
            required
            className="w-full rounded-lg border border-[#DED5C7] bg-[#FAF8F5] px-3 py-2.5 text-sm text-[#0D1B2A] outline-none focus:border-[#7A5E35]"
          />
        </div>

        <div>
          <label
            htmlFor={`${baseId}-guests`}
            className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5C5346]"
          >
            <Users className="h-3.5 w-3.5 text-[#7A5E35]" />
            {t("Mehmonlar soni", "Гости")}
          </label>
          <CustomSelect
            id={`${baseId}-guests`}
            variant="resort"
            value={guests}
            onChange={setGuests}
            ariaLabel={t("Mehmonlar soni", "Гости")}
            triggerClassName="h-[42px] !rounded-lg !bg-[#FAF8F5] !px-3 !text-sm"
            options={[
              { value: "1", label: t("1 mehmon", "1 гость") },
              { value: "2", label: t("2 mehmon", "2 гостя") },
              { value: "3", label: t("3 mehmon", "3 гостя") },
              { value: "4", label: t("4 mehmon", "4 гостя") },
              { value: "5", label: t("5+ mehmon", "5+ гостей") },
            ]}
          />
        </div>

        <div>
          <label
            htmlFor={`${baseId}-category`}
            className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5C5346]"
          >
            <BedDouble className="h-3.5 w-3.5 text-[#7A5E35]" />
            {t("Xona toifasi", "Категория")}
          </label>
          <CustomSelect
            id={`${baseId}-category`}
            variant="resort"
            value={category}
            onChange={setCategory}
            ariaLabel={t("Xona toifasi", "Категория")}
            triggerClassName="h-[42px] !rounded-lg !bg-[#FAF8F5] !px-3 !text-sm"
            options={[
              { value: "", label: t("Barcha toifalar", "Все категории") },
              ...categories.map((cat) => ({ value: cat, label: cat })),
            ]}
          />
        </div>

        <button
          type="submit"
          className="col-span-2 lg:col-span-1 inline-flex h-[42px] items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#0D1B2A] px-5 text-xs font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#16293E] cursor-pointer"
        >
          {t("So'rov yuborish", "Оставить заявку")}
          <ArrowRight className="h-4 w-4 text-[#C5A880]" />
        </button>
      </div>
    </form>
  );
}
