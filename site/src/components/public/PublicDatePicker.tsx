"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { usePublicLang } from "./PublicLangContext";

const MONTHS = {
  uz: ["Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr"],
  ru: ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"],
};
const MONTHS_GEN_RU = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
const WEEK = {
  uz: ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"],
  ru: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"],
};

const pad = (n: number) => (n < 10 ? `0${n}` : String(n));
const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function fromISO(v?: string | null): Date | null {
  if (!v) return null;
  const [y, m, d] = v.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

interface PublicDatePickerProps {
  id?: string;
  /** "YYYY-MM-DD" */
  value: string;
  onChange: (value: string) => void;
  /** "YYYY-MM-DD" — undan oldingi kunlar tanlanmaydi */
  minDate?: string;
  ariaLabel?: string;
  /** Kalendarni o'ng chetga tekislash (tor joylar uchun) */
  alignRight?: boolean;
}

/** Ommaviy sayt uchun kalendar: brauzerning o'z kalendari o'rniga. Sanani faqat ro'yxatdan tanlash mumkin. */
export function PublicDatePicker({ id, value, onChange, minDate, ariaLabel, alignRight }: PublicDatePickerProps) {
  const { lang, t } = usePublicLang();
  const L = lang === "ru" ? "ru" : "uz";
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const selected = useMemo(() => fromISO(value), [value]);
  const min = useMemo(() => fromISO(minDate), [minDate]);
  const today = useMemo(() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  }, []);

  const [viewYear, setViewYear] = useState((selected ?? today).getFullYear());
  const [viewMonth, setViewMonth] = useState((selected ?? today).getMonth());

  useEffect(() => {
    if (!open) return;
    const base = selected ?? min ?? today;
    setViewYear(base.getFullYear());
    setViewMonth(base.getMonth());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const isOff = useCallback((d: Date) => !!min && d.getTime() < min.getTime(), [min]);

  const shift = (delta: number) => {
    const n = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(n.getFullYear());
    setViewMonth(n.getMonth());
  };
  const canGoBack = !min || new Date(viewYear, viewMonth, 1) > new Date(min.getFullYear(), min.getMonth(), 1);

  const blanks = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7;
  const total = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: blanks }, () => null),
    ...Array.from({ length: total }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const label = selected
    ? L === "ru"
      ? `${selected.getDate()} ${MONTHS_GEN_RU[selected.getMonth()]} ${selected.getFullYear()}`
      : `${pad(selected.getDate())} ${MONTHS.uz[selected.getMonth()]} ${selected.getFullYear()}`
    : t("Sanani tanlang", "Выберите дату");

  return (
    <div ref={wrapRef} className="relative">
      <button
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((p) => !p)}
        className={`flex w-full items-center gap-2 rounded-lg border bg-[#FAF8F5] px-3 py-2.5 text-left text-sm text-[#0D1B2A] outline-none transition-colors ${
          open ? "border-[#7A5E35]" : "border-[#DED5C7] hover:border-[#C9BBA4]"
        } focus-visible:border-[#7A5E35]`}
      >
        <Calendar className="h-4 w-4 shrink-0 text-[#7A5E35]" />
        <span className="truncate">{label}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={ariaLabel}
          className={`absolute top-full z-50 mt-1.5 w-[288px] max-w-[calc(100vw-2rem)] rounded-xl border border-[#DED5C7] bg-white p-3.5 shadow-[0_18px_40px_-12px_rgba(13,27,42,0.25)] ${
            alignRight ? "right-0" : "left-0"
          }`}
        >
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => shift(-1)}
              disabled={!canGoBack}
              aria-label={t("Oldingi oy", "Предыдущий месяц")}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5C5346] hover:bg-[#F3EEE6] disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="text-sm font-semibold text-[#0D1B2A]">
              {MONTHS[L][viewMonth]} {viewYear}
            </div>
            <button
              type="button"
              onClick={() => shift(1)}
              aria-label={t("Keyingi oy", "Следующий месяц")}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5C5346] hover:bg-[#F3EEE6]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mb-1 grid grid-cols-7 gap-1">
            {WEEK[L].map((d) => (
              <div key={d} className="flex h-7 items-center justify-center text-[11px] font-semibold uppercase text-[#8A7F6E]">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {cells.map((day, i) => {
              if (day === null) return <div key={`b-${i}`} className="h-9" />;
              const d = new Date(viewYear, viewMonth, day);
              const iso = toISO(d);
              const isSel = iso === value;
              const isToday = iso === toISO(today);
              const off = isOff(d);
              return (
                <button
                  key={iso}
                  type="button"
                  disabled={off}
                  aria-pressed={isSel}
                  onClick={() => {
                    onChange(iso);
                    setOpen(false);
                  }}
                  className={`flex h-9 items-center justify-center rounded-lg text-[13px] tabular-nums transition-colors ${
                    isSel
                      ? "bg-[#0D1B2A] font-semibold text-white"
                      : off
                        ? "cursor-not-allowed text-[#C9BFB0] line-through decoration-[#DED5C7]"
                        : `text-[#0D1B2A] hover:bg-[#F3EEE6] ${isToday ? "border border-[#7A5E35] font-semibold" : ""}`
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default PublicDatePicker;
