"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { X, CheckCircle2, AlertCircle, ArrowUpRight } from "lucide-react";
import { StatusPill, type DotTone } from "@/components/ui/StatusPill";
import { formatSom, formatUzDate } from "@/lib/format";
import { supabase } from "@/lib/supabase/client";
import {
  BOARD_LABELS,
  ROLE_LABELS,
  type StaffRole,
} from "@/types/pms";
import {
  diffDaysIso,
  writeAuditLog,
  type BookingWithDetails,
} from "@/components/dashboard/pmsData";

interface BookingDrawerProps {
  booking: BookingWithDetails | null;
  onClose: () => void;
  onUpdated: () => void;
  actorName: string;
  actorRole: StaffRole;
}

export function BookingDrawer({
  booking,
  onClose,
  onUpdated,
  actorName,
  actorRole,
}: BookingDrawerProps) {
  const [submitting, setSubmitting] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!booking) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [booking, onClose]);

  if (!booking || !mounted || typeof document === "undefined") return null;

  const nights = Math.max(
    1,
    diffDaysIso(booking.check_out_date, booking.check_in_date)
  );
  const remaining = Math.max(0, booking.total_amount - booking.paid_amount);

  const getStatusMeta = (): { label: string; tone: DotTone } => {
    if (booking.status === "tasdiqlash_kutilmoqda") {
      return { label: "Veb-onlayn · Tasdiqlanmagan", tone: "info" };
    }
    if (booking.status === "joylashgan") {
      return { label: "Yashamoqda", tone: "band" };
    }
    if (booking.status === "kutilmoqda") {
      return { label: "Kutilmoqda", tone: "warning" };
    }
    if (booking.status === "chiqgan") {
      return { label: "Chiqgan", tone: "bosh" };
    }
    return { label: "Bekor qilingan", tone: "danger" };
  };

  const statusMeta = getStatusMeta();

  const handleConfirmWebBooking = async () => {
    if (submitting) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      const { error } = await supabase
        .from("bookings")
        .update({ status: "kutilmoqda" })
        .eq("id", booking.id)
        .eq("status", "tasdiqlash_kutilmoqda");

      if (error) {
        if (error.code === "23P01") {
          setFeedback({
            type: "error",
            text: "Tanlangan sanalarda ushbu xona boshqa tasdiqlangan bron bilan kesishmoqda.",
          });
        } else {
          setFeedback({ type: "error", text: error.message });
        }
        setSubmitting(false);
        return;
      }

      await writeAuditLog({
        actor_name: actorName,
        actor_role: ROLE_LABELS[actorRole],
        category: "Bron",
        action: `${booking.booking_code} veb-bron tasdiqlandi`,
        details: `${booking.room?.room_number ?? "?"}-xona · ${
          booking.guest?.full_name ?? "Mehmon"
        }`,
      });

      setFeedback({
        type: "success",
        text: "Veb-onlayn bron muvaffaqiyatli tasdiqlandi.",
      });
      onUpdated();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Tasdiqlashda xatolik",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const portalTarget = document.querySelector(".pms-app") ?? document.body;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bron tafsilotlari"
      className="pms-drawer-scrim fixed inset-0 z-[70] flex justify-end"
      style={{ background: "var(--bg-scrim)", backdropFilter: "blur(2px)" }}
      onClick={onClose}
    >
      <div
        className="pms-drawer-panel w-full max-w-[420px] h-full border-l p-4 sm:p-5 flex flex-col justify-between overflow-y-auto"
        style={{
          background: "var(--bg-surface)",
          borderColor: "var(--border-2)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          {/* Head */}
          <div
            className="flex flex-wrap items-start justify-between gap-2 pb-3.5 border-b"
            style={{ borderColor: "var(--border-1)" }}
          >
            <div>
              <div className="flex items-center gap-2">
                <span
                  className="text-[11.5px] font-semibold px-2 py-0.5 rounded border"
                  style={{
                    fontFamily: "var(--font-mono), monospace",
                    background: "var(--bg-control)",
                    borderColor: "var(--border-1)",
                    color: "var(--text-0)",
                  }}
                >
                  {booking.booking_code}
                </span>
                <StatusPill label={statusMeta.label} tone={statusMeta.tone} />
              </div>
              <h3
                className="text-[16px] font-bold mt-2"
                style={{ color: "var(--text-0)" }}
              >
                {booking.guest?.full_name ?? "Mehmon"}
              </h3>
              <p className="text-[11.5px]" style={{ color: "var(--text-2)" }}>
                {booking.guest?.phone ?? "Telefon kiritilmagan"}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-[6px] border cursor-pointer"
              style={{
                background: "var(--bg-control)",
                borderColor: "var(--border-1)",
                color: "var(--text-2)",
              }}
              aria-label="Yopish"
            >
              <X size={15} />
            </button>
          </div>

          {/* Info Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-4">
            <div
              className="p-3 rounded-[7px] border"
              style={{
                background: "var(--bg-card-inner)",
                borderColor: "var(--border-1)",
              }}
            >
              <div
                className="text-[10px] uppercase tracking-[0.05em]"
                style={{ color: "var(--text-3)" }}
              >
                Xona
              </div>
              <div
                className="text-[13px] font-bold mt-0.5"
                style={{ color: "var(--text-0)" }}
              >
                {booking.room?.room_number ?? "?"}-xona
              </div>
              <div className="text-[10.5px]" style={{ color: "var(--text-2)" }}>
                {booking.room?.category ?? ""}
              </div>
            </div>

            <div
              className="p-3 rounded-[7px] border"
              style={{
                background: "var(--bg-card-inner)",
                borderColor: "var(--border-1)",
              }}
            >
              <div
                className="text-[10px] uppercase tracking-[0.05em]"
                style={{ color: "var(--text-3)" }}
              >
                Manba va Tarif
              </div>
              <div
                className="text-[12.5px] font-semibold mt-0.5"
                style={{ color: "var(--text-0)" }}
              >
                {booking.source === "veb_onlayn" ? "Ommaviy sayt" : "Resepsion"}
              </div>
              <div className="text-[10.5px]" style={{ color: "var(--text-2)" }}>
                {BOARD_LABELS[booking.board_type]}
              </div>
            </div>

            <div
              className="p-3 rounded-[7px] border sm:col-span-2"
              style={{
                background: "var(--bg-card-inner)",
                borderColor: "var(--border-1)",
              }}
            >
              <div
                className="text-[10px] uppercase tracking-[0.05em]"
                style={{ color: "var(--text-3)" }}
              >
                Turar Muddati ({nights} kecha)
              </div>
              <div
                className="text-[12.5px] font-semibold mt-1"
                style={{ color: "var(--text-0)" }}
              >
                {formatUzDate(booking.check_in_date)} &rarr;{" "}
                {formatUzDate(booking.check_out_date)}
              </div>
            </div>

            <div
              className="p-3 rounded-[7px] border sm:col-span-2"
              style={{
                background: "var(--bg-card-inner)",
                borderColor: "var(--border-1)",
              }}
            >
              <div className="flex items-center justify-between text-[11px]">
                <span style={{ color: "var(--text-2)" }}>Jami summa:</span>
                <strong style={{ color: "var(--text-0)" }}>
                  {formatSom(booking.total_amount)}
                </strong>
              </div>
              <div className="flex items-center justify-between text-[11px] mt-1">
                <span style={{ color: "var(--text-2)" }}>To&apos;langan:</span>
                <strong style={{ color: "var(--success-text)" }}>
                  {formatSom(booking.paid_amount)}
                </strong>
              </div>
              <div
                className="flex items-center justify-between text-[11.5px] mt-1.5 pt-1.5 border-t"
                style={{ borderColor: "var(--border-1)" }}
              >
                <span style={{ color: "var(--text-2)" }}>Qoldiq:</span>
                <strong
                  style={{
                    color:
                      remaining > 0
                        ? "var(--warning-text)"
                        : "var(--success-text)",
                  }}
                >
                  {remaining === 0 ? "To'liq yopilgan" : formatSom(remaining)}
                </strong>
              </div>
            </div>
          </div>

          {booking.notes && (
            <div
              className="mt-3 p-3 rounded-[7px] border text-[11.5px]"
              style={{
                background: "var(--bg-card-inner)",
                borderColor: "var(--border-1)",
                color: "var(--text-2)",
              }}
            >
              <div
                className="text-[10px] uppercase tracking-[0.05em] mb-1"
                style={{ color: "var(--text-3)" }}
              >
                Izoh
              </div>
              {booking.notes}
            </div>
          )}

          {feedback && (
            <div
              className="mt-3 p-3 rounded-[7px] border text-[11.5px] flex items-start gap-2"
              style={{
                background:
                  feedback.type === "error"
                    ? "var(--danger-tint)"
                    : "var(--success-tint)",
                borderColor:
                  feedback.type === "error"
                    ? "var(--danger)"
                    : "var(--success)",
                color:
                  feedback.type === "error"
                    ? "var(--danger-text)"
                    : "var(--success-text)",
              }}
            >
              {feedback.type === "error" ? (
                <AlertCircle size={15} className="shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div
          className="flex flex-col gap-2 pt-4 border-t mt-4"
          style={{ borderColor: "var(--border-1)" }}
        >
          {booking.status === "tasdiqlash_kutilmoqda" && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleConfirmWebBooking()}
              className="btn-primary-gradient w-full py-2.5 px-4 rounded-[6px] text-[12px] font-semibold cursor-pointer disabled:opacity-60"
            >
              {submitting
                ? "Tasdiqlanmoqda..."
                : "Veb-bronni tasdiqlash"}
            </button>
          )}

          <div className="flex gap-2">
            <Link
              href="/bronlar"
              className="flex-1 py-2 px-3 rounded-[6px] border text-[11.5px] font-semibold flex items-center justify-center gap-1.5"
              style={{
                background: "var(--bg-control)",
                borderColor: "var(--border-1)",
                color: "var(--text-0)",
              }}
            >
              <span>Bronlar bo&apos;limi</span>
              <ArrowUpRight size={13} />
            </Link>
            <Link
              href="/kassa"
              className="flex-1 py-2 px-3 rounded-[6px] border text-[11.5px] font-semibold flex items-center justify-center gap-1.5"
              style={{
                background: "var(--bg-control)",
                borderColor: "var(--border-1)",
                color: "var(--text-0)",
              }}
            >
              <span>Kassa hisobi</span>
              <ArrowUpRight size={13} />
            </Link>
          </div>
        </div>
      </div>
    </div>,
    portalTarget
  );
}
