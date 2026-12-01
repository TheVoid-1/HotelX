"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface CustomSelectProps {
  id?: string;
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  triggerClassName?: string;
  ariaLabel?: string;
  disabled?: boolean;
  variant?: "pms" | "resort";
}

export function CustomSelect({
  id,
  options,
  value,
  onChange,
  placeholder = "Tanlang",
  className = "",
  triggerClassName = "",
  ariaLabel,
  disabled = false,
  variant = "pms",
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [mounted, setMounted] = useState(false);
  const [menuPos, setMenuPos] = useState<{
    top: number;
    left: number;
    width: number;
    dropUp: boolean;
  } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const updatePos = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const dropUp = spaceBelow < 250 && rect.top > spaceBelow;
    const width = Math.min(rect.width, window.innerWidth - 16);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    setMenuPos({
      top: dropUp ? rect.top - 6 : rect.bottom + 6,
      left,
      width,
      dropUp,
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePos();
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        rootRef.current &&
        !rootRef.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const handleReposition = () => updatePos();
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleReposition, true);
    window.addEventListener("resize", handleReposition);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleReposition, true);
      window.removeEventListener("resize", handleReposition);
    };
  }, [open, updatePos]);

  useEffect(() => {
    if (open) {
      const idx = options.findIndex((o) => o.value === value && !o.disabled);
      setHighlightedIndex(idx >= 0 ? idx : 0);
    }
  }, [open, options, value]);

  const selected = options.find((o) => o.value === value);
  const isResort = variant === "resort";

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      if (options.length === 0) return;
      const step = e.key === "ArrowDown" ? 1 : -1;
      let next = highlightedIndex;
      for (let i = 0; i < options.length; i++) {
        next = (next + step + options.length) % options.length;
        if (!options[next]?.disabled) {
          setHighlightedIndex(next);
          break;
        }
      }
    } else if (e.key === "Enter" || e.key === " ") {
      if (open && highlightedIndex >= 0 && options[highlightedIndex] && !options[highlightedIndex].disabled) {
        e.preventDefault();
        onChange(options[highlightedIndex].value);
        setOpen(false);
      }
    }
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        id={id}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        disabled={disabled}
        onKeyDown={handleKeyDown}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
        className={
          isResort
            ? `w-full flex items-center justify-between gap-2 text-left rounded-[10px] border px-3.5 py-2.5 text-[14px] transition-colors bg-white text-[#0D1B2A] ${
                disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"
              } ${triggerClassName}`
            : `pms-input w-full flex items-center justify-between gap-2 text-left ${
                disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"
              } ${triggerClassName}`
        }
        style={
          isResort
            ? {
                borderColor: open ? "#C5A880" : "#E2D9CE",
              }
            : {
                borderColor: open ? "var(--border-focus)" : "var(--border-1)",
              }
        }
      >
        <span
          className="truncate"
          style={
            isResort
              ? { color: selected ? "#0D1B2A" : "#64748B" }
              : { color: selected ? "var(--text-0)" : "var(--text-3)" }
          }
        >
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          size={15}
          strokeWidth={1.5}
          className="shrink-0 transition-transform duration-150"
          style={{
            color: isResort ? "#64748B" : "var(--text-3)",
            transform: open ? "rotate(180deg)" : "rotate(0deg)",
          }}
        />
      </button>

      {open &&
        !disabled &&
        mounted &&
        menuPos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            className="fixed rounded-[10px] border p-1 z-[90] max-h-[240px] overflow-y-auto"
            style={
              isResort
                ? {
                    top: menuPos.top,
                    left: menuPos.left,
                    width: menuPos.width,
                    transform: menuPos.dropUp ? "translateY(-100%)" : undefined,
                    background: "#FFFFFF",
                    borderColor: "#E2D9CE",
                    boxShadow: "0 12px 32px rgba(13, 27, 42, 0.14)",
                  }
                : {
                    top: menuPos.top,
                    left: menuPos.left,
                    width: menuPos.width,
                    transform: menuPos.dropUp ? "translateY(-100%)" : undefined,
                    background: "var(--bg-surface)",
                    borderColor: "var(--border-2)",
                    boxShadow: "var(--shadow-popover)",
                  }
            }
          >
          {options.length === 0 ? (
            <div
              className="px-2.5 py-2 text-[12.5px]"
              style={{ color: isResort ? "#64748B" : "var(--text-3)" }}
            >
              Ma&apos;lumot yo&apos;q
            </div>
          ) : (
            options.map((opt, idx) => {
              const isActive = opt.value === value;
              const isHighlighted = idx === highlightedIndex;
              return (
                <button
                  key={`${opt.value}-${idx}`}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  disabled={opt.disabled}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onClick={() => {
                    if (opt.disabled) return;
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full px-2.5 py-2 rounded-[6px] text-[12.5px] flex items-center justify-between gap-2 text-left transition-colors duration-150 ${
                    opt.disabled ? "opacity-45 cursor-not-allowed" : "cursor-pointer"
                  }`}
                  style={
                    isResort
                      ? {
                          background: isActive
                            ? "#F5EFE6"
                            : isHighlighted
                            ? "#FAF8F5"
                            : "transparent",
                          color: isActive ? "#0D1B2A" : "#334155",
                          fontWeight: isActive ? 600 : 400,
                        }
                      : {
                          background: isActive
                            ? "var(--bg-control)"
                            : isHighlighted
                            ? "var(--bg-hover, var(--bg-control))"
                            : "transparent",
                          color: isActive ? "var(--text-0)" : "var(--text-2)",
                          fontWeight: isActive ? 500 : 400,
                        }
                  }
                >
                  <span className="truncate">{opt.label}</span>
                  {isActive && (
                    <Check
                      size={14}
                      strokeWidth={1.75}
                      className="shrink-0"
                      style={{ color: isResort ? "#A68456" : "var(--text-0)" }}
                    />
                  )}
                </button>
              );
            })
          )}
        </div>,
          isResort
            ? document.body
            : document.querySelector(".pms-app") ?? document.body
        )}
    </div>
  );
}
