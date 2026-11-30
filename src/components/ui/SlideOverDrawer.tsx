"use client";

import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

type DrawerWidth = "sm" | "md" | "lg" | "xl";

const WIDTHS: Record<DrawerWidth, string> = {
  sm: "380px",
  md: "460px",
  lg: "560px",
  xl: "720px",
};

interface SlideOverDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Sarlavha ostidagi qisqa izoh */
  subtitle?: string;
  /** Pastdagi sticky amal tugmalari */
  footer?: React.ReactNode;
  width?: DrawerWidth;
  children: React.ReactNode;
}

export function SlideOverDrawer({
  open,
  onClose,
  title,
  subtitle,
  footer,
  width = "md",
  children,
}: SlideOverDrawerProps) {
  // Esc bilan yopish
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Ichkarida ochiq ro'yxat yoki taqvim bo'lsa, Esc avval o'shani yopadi
      if (document.querySelector('.pms-drawer-panel [aria-expanded="true"]')) return;
      onClose();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [open, onClose]);

  // Orqa fonni skrollashni to'xtatish (qo'shaloq scrollbar bo'lmasligi uchun)
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  // AppShell kontenti transform animatsiyasida turadi, shuning uchun portal:
  // aks holda "fixed" ekranga emas, o'sha qutiga nisbatan joylashadi.
  return createPortal(
    <div className="fixed inset-0 z-[70] flex justify-end">
      {/* Yengil backdrop-blur */}
      <div
        className="pms-drawer-scrim absolute inset-0"
        style={{ background: "var(--bg-scrim)" }}
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="pms-drawer-panel relative h-full flex flex-col w-full"
        style={{
          maxWidth: WIDTHS[width],
          background: "var(--bg-surface)",
          borderLeft: "1px solid var(--border-chrome)",
          boxShadow: "var(--elevation-3)",
        }}
      >
        {/* Sticky sarlavha */}
        <div
          className="sticky top-0 z-10 flex items-start justify-between gap-3 px-5 py-4 border-b shrink-0"
          style={{
            background: "var(--bg-surface)",
            borderColor: "var(--border-1)",
          }}
        >
          <div className="min-w-0">
            <h2
              className="text-[15px] font-semibold truncate"
              style={{ color: "var(--text-0)" }}
            >
              {title}
            </h2>
            {subtitle && (
              <p
                className="text-[12px] mt-0.5 truncate"
                style={{ color: "var(--text-3)" }}
              >
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="pms-icon-btn w-8 h-8 flex items-center justify-center rounded-[9px] cursor-pointer shrink-0"
          >
            <X size={15} strokeWidth={1.8} />
          </button>
        </div>

        {/* Skrollanadigan kontent */}
        <div className="pms-scroll-area flex-1 px-5 py-4">{children}</div>

        {/* Sticky amal tugmalari */}
        {footer && (
          <div
            className="sticky bottom-0 z-10 flex items-center justify-end gap-2 px-5 py-3.5 border-t shrink-0"
            style={{
              background: "var(--bg-surface)",
              borderColor: "var(--border-1)",
            }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.querySelector(".pms-app") ?? document.body,
  );
}

export default SlideOverDrawer;
