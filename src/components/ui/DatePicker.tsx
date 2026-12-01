"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";

const OYLAR = [
  "Yanvar",
  "Fevral",
  "Mart",
  "Aprel",
  "May",
  "Iyun",
  "Iyul",
  "Avgust",
  "Sentabr",
  "Oktabr",
  "Noyabr",
  "Dekabr",
];

/** Hafta Dushanbadan boshlanadi */
const HAFTA = ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"];

function pad(n: number) {
  return n < 10 ? `0${n}` : String(n);
}

/** "YYYY-MM-DD" formatiga o'giradi (vaqt mintaqasidan mustaqil) */
function toISO(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function fromISO(value?: string | null): Date | null {
  if (!value) return null;
  const parts = value.split("-");
  if (parts.length !== 3) return null;
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  if (!y || !m || !d) return null;
  const dt = new Date(y, m - 1, d);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

/** Oy boshidagi bo'sh kataklar soni (Dushanba = 0) */
function leadingBlanks(year: number, month: number) {
  const day = new Date(year, month, 1).getDay(); // 0 = Yakshanba
  return (day + 6) % 7;
}

function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

interface DatePickerProps {
  /** "YYYY-MM-DD" */
  value?: string | null;
  onChange: (value: string) => void;
  /** "YYYY-MM-DD" — bu kundan oldingi sanalar tanlanmaydi */
  minDate?: string | null;
  /** "YYYY-MM-DD" — bu kundan keyingi sanalar tanlanmaydi */
  maxDate?: string | null;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  /** Pastdagi "Tozalash" tugmasini ko'rsatish */
  clearable?: boolean;
  ariaLabel?: string;
}

export function DatePicker({
  value,
  onChange,
  minDate,
  maxDate,
  placeholder = "Sanani tanlang",
  disabled = false,
  className = "",
  clearable = true,
  ariaLabel = "Sanani tanlash",
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [popPos, setPopPos] = useState<{
    top: number;
    left: number;
    width: number;
    dropUp: boolean;
  } | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const updatePos = useCallback(() => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const dropUp = window.innerHeight - rect.bottom < 360 && rect.top > 360;
    const width = Math.min(272, window.innerWidth - 16);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    setPopPos({
      top: dropUp ? rect.top - 6 : rect.bottom + 6,
      left,
      width,
      dropUp,
    });
  }, []);

  const selected = useMemo(() => fromISO(value), [value]);
  const min = useMemo(() => fromISO(minDate), [minDate]);
  const max = useMemo(() => fromISO(maxDate), [maxDate]);

  const today = useMemo(() => {
    const t = new Date();
    return new Date(t.getFullYear(), t.getMonth(), t.getDate());
  }, []);

  const [viewYear, setViewYear] = useState<number>(
    (selected ?? today).getFullYear(),
  );
  const [viewMonth, setViewMonth] = useState<number>(
    (selected ?? today).getMonth(),
  );

  useEffect(() => {
    if (!open) return;
    const base = selected ?? today;
    setViewYear(base.getFullYear());
    setViewMonth(base.getMonth());
    updatePos();
  }, [open, selected, today, updatePos]);

  // Tashqariga bosganda yopish
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        wrapRef.current &&
        !wrapRef.current.contains(target) &&
        (!popoverRef.current || !popoverRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    const onReposition = () => updatePos();
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onReposition, true);
    window.addEventListener("resize", onReposition);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onReposition, true);
      window.removeEventListener("resize", onReposition);
    };
  }, [open, updatePos]);

  const openPopover = useCallback(() => {
    if (disabled) return;
    updatePos();
    setOpen((p) => !p);
  }, [disabled, updatePos]);

  const isDisabledDay = useCallback(
    (d: Date) => {
      if (min && d.getTime() < min.getTime()) return true;
      if (max && d.getTime() > max.getTime()) return true;
      return false;
    },
    [min, max],
  );

  const pick = (d: Date) => {
    if (isDisabledDay(d)) return;
    onChange(toISO(d));
    setOpen(false);
  };

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const blanks = leadingBlanks(viewYear, viewMonth);
  const total = daysInMonth(viewYear, viewMonth);
  const cells: (number | null)[] = [
    ...Array.from({ length: blanks }, () => null),
    ...Array.from({ length: total }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const label = selected
    ? `${pad(selected.getDate())} ${OYLAR[selected.getMonth()]} ${selected.getFullYear()}`
    : placeholder;

  const todayDisabled = isDisabledDay(today);

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={openPopover}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="w-full flex items-center gap-2 rounded-[9px] border text-left cursor-pointer transition-all duration-150 ease-out disabled:cursor-not-allowed disabled:opacity-60"
        style={{
          background: "var(--bg-control)",
          borderColor: open ? "var(--border-focus)" : "var(--border-1)",
          color: selected ? "var(--text-0)" : "var(--text-3)",
          fontSize: "13px",
          padding: "8px 11px",
        }}
      >
        <Calendar
          size={14}
          strokeWidth={1.7}
          style={{ color: open ? "var(--accent)" : "var(--text-3)" }}
          className="shrink-0"
        />
        <span className="truncate flex-1">{label}</span>
        {selected && clearable && !disabled && (
          <span
            role="button"
            tabIndex={-1}
            aria-label="Sanani tozalash"
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
            }}
            className="shrink-0 flex items-center justify-center rounded-[5px]"
            style={{ width: "16px", height: "16px", color: "var(--text-3)" }}
          >
            <X size={12} strokeWidth={2} />
          </span>
        )}
      </button>

      {open &&
        mounted &&
        popPos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label={ariaLabel}
            className="pms-popover-in fixed z-[90] rounded-[14px] border p-3"
            style={{
              top: popPos.top,
              left: popPos.left,
              width: `${popPos.width}px`,
              background: "var(--bg-surface)",
              borderColor: "var(--border-1)",
              boxShadow: "var(--elevation-3)",
              transform: popPos.dropUp ? "translateY(-100%)" : undefined,
              transformOrigin: popPos.dropUp ? "bottom left" : "top left",
            }}
          >
          {/* Sarlavha: oy va yil */}
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Oldingi oy"
              className="pms-icon-btn w-7 h-7 flex items-center justify-center rounded-[8px] cursor-pointer"
            >
              <ChevronLeft size={14} strokeWidth={1.8} />
            </button>
            <div
              className="text-[12.5px] font-medium tabular-nums"
              style={{ color: "var(--text-0)" }}
            >
              {OYLAR[viewMonth]} {viewYear}
            </div>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Keyingi oy"
              className="pms-icon-btn w-7 h-7 flex items-center justify-center rounded-[8px] cursor-pointer"
            >
              <ChevronRight size={14} strokeWidth={1.8} />
            </button>
          </div>

          {/* Hafta kunlari */}
          <div className="grid grid-cols-7 gap-1 mb-1">
            {HAFTA.map((d) => (
              <div
                key={d}
                className="h-6 flex items-center justify-center text-[10.5px] font-medium uppercase"
                style={{ color: "var(--text-3)", letterSpacing: "0.04em" }}
              >
                {d}
              </div>
            ))}
          </div>

          {/* Kunlar */}
          <div className="grid grid-cols-7 gap-1">
            {cells.map((day, idx) => {
              if (day === null) return <div key={`b-${idx}`} className="h-8" />;
              const d = new Date(viewYear, viewMonth, day);
              const iso = toISO(d);
              const isSelected = !!value && value === iso;
              const isToday = iso === toISO(today);
              const off = isDisabledDay(d);

              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => pick(d)}
                  disabled={off}
                  aria-current={isToday ? "date" : undefined}
                  aria-pressed={isSelected}
                  className="h-8 rounded-[8px] text-[12px] tabular-nums flex items-center justify-center cursor-pointer disabled:cursor-not-allowed transition-colors"
                  style={{
                    background: isSelected
                      ? "var(--btn-primary-bg)"
                      : "transparent",
                    border: isToday && !isSelected
                      ? "1px solid var(--accent)"
                      : "1px solid transparent",
                    color: isSelected
                      ? "var(--btn-primary-text)"
                      : off
                        ? "var(--text-3)"
                        : "var(--text-1)",
                    opacity: off ? 0.38 : 1,
                    fontWeight: isSelected || isToday ? 600 : 400,
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected && !off)
                      e.currentTarget.style.background = "var(--bg-hover)";
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected)
                      e.currentTarget.style.background = "transparent";
                  }}
                >
                  {day}
                </button>
              );
            })}
          </div>

          {/* Pastdagi amallar */}
          <div
            className="flex items-center justify-between gap-2 mt-2.5 pt-2.5 border-t"
            style={{ borderColor: "var(--border-1)" }}
          >
            <button
              type="button"
              onClick={() => pick(today)}
              disabled={todayDisabled}
              className="text-[11.5px] font-medium px-2 py-1 rounded-[7px] cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
              style={{ color: "var(--text-0)" }}
            >
              Bugun
            </button>
            <button
              type="button"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
              className="text-[11.5px] px-2 py-1 rounded-[7px] cursor-pointer"
              style={{ color: "var(--text-3)" }}
            >
              Tozalash
            </button>
          </div>
        </div>,
          document.querySelector(".pms-app") ?? document.body
        )}
    </div>
  );
}

export default DatePicker;
