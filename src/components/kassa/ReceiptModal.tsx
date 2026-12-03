"use client";

import React from "react";
import { Printer, X } from "lucide-react";
import { StatusPill } from "@/components/ui/StatusPill";
import { formatSom, formatUzDate } from "@/lib/format";
import type { PaymentItem } from "@/types/pms";
import { requisiteLines, useHotelInfo } from "@/lib/hotelInfoClient";

interface ReceiptModalProps {
  payment: PaymentItem | null;
  onClose: () => void;
}

const METHOD_LABELS: Record<PaymentItem["payment_method"], string> = {
  naqd: "Naqd pul",
  karta: "Karta terminal",
  aralash: "Aralash (Naqd + Karta)",
};

const STATUS_MAP: Record<
  PaymentItem["status"],
  { label: string; tone: "success" | "info" | "warning" }
> = {
  muvaffaqiyatli: { label: "Muvaffaqiyatli", tone: "success" },
  qaytarildi: { label: "Qaytarildi", tone: "info" },
  tasdiqlangan: { label: "Tasdiqlangan", tone: "info" },
};

export function ReceiptModal({ payment, onClose }: ReceiptModalProps) {
  const hotelInfo = useHotelInfo();
  if (!payment) return null;

  const hotelName = (hotelInfo?.hotel_name || "HotelX").toUpperCase();
  const legalName = hotelInfo?.legal_name?.trim() || "";
  const reqLines = requisiteLines(hotelInfo);

  const createdDate = new Date(payment.created_at);
  const timeStr = Number.isNaN(createdDate.getTime())
    ? "--:--"
    : createdDate.toLocaleTimeString("uz-UZ", {
        hour: "2-digit",
        minute: "2-digit",
      });

  const statusMeta = STATUS_MAP[payment.status] ?? {
    label: payment.status,
    tone: "info" as const,
  };

  const escapeHtml = (value: string) =>
    value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const handlePrintReceipt = () => {
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      return;
    }

    const mixedHtml =
      payment.payment_method === "aralash"
        ? `<tr><td>Naqd qismi:</td><td style="text-align:right;">${escapeHtml(formatSom(payment.cash_part))}</td></tr>
           <tr><td>Karta qismi:</td><td style="text-align:right;">${escapeHtml(formatSom(payment.card_part))}</td></tr>`
        : "";

    doc.open();
    doc.write(`<!DOCTYPE html>
      <html lang="uz">
      <head>
        <meta charset="utf-8" />
        <title>Chek ${escapeHtml(payment.receipt_code)}</title>
        <style>
          body { font-family: Arial, sans-serif; color: #0f172a; padding: 20px; max-width: 340px; margin: 0 auto; }
          .brand { font-size: 18px; font-weight: 700; letter-spacing: 0.12em; }
          .sub { font-size: 10px; color: #475569; text-transform: uppercase; letter-spacing: 0.15em; margin-top: 2px; }
          .divider { border-top: 1px dashed #94a3b8; margin: 12px 0; }
          table { width: 100%; border-collapse: collapse; font-size: 12px; }
          td { padding: 4px 0; vertical-align: top; }
          .total { font-size: 15px; font-weight: 700; }
          .req { font-size: 10px; color: #334155; margin-top: 6px; line-height: 1.45; }
        </style>
      </head>
      <body>
        <div class="brand">${escapeHtml(hotelName)}</div>
        <div class="sub">Kassa #1</div>
        ${
          legalName || reqLines.length
            ? `<div class="req">${legalName ? `${escapeHtml(legalName)}<br/>` : ""}${reqLines
                .map(([k, v]) => `${escapeHtml(k)}: ${escapeHtml(v)}`)
                .join("<br/>")}</div>`
            : ""
        }
        <div class="divider"></div>
        <table>
          <tr><td>Chek raqami:</td><td style="text-align:right;"><strong>${escapeHtml(payment.receipt_code)}</strong></td></tr>
          <tr><td>Tranzaksiya:</td><td style="text-align:right;">${escapeHtml(payment.tx_code)}</td></tr>
          <tr><td>Sana va vaqt:</td><td style="text-align:right;">${escapeHtml(formatUzDate(payment.created_at))} · ${escapeHtml(timeStr)}</td></tr>
          <tr><td>Amaliyot:</td><td style="text-align:right;">${payment.direction === "kirim" ? "Kirim" : "Chiqim"}</td></tr>
          <tr><td>To'lov usuli:</td><td style="text-align:right;">${escapeHtml(METHOD_LABELS[payment.payment_method])}</td></tr>
          ${mixedHtml}
          <tr><td>Holat:</td><td style="text-align:right;">${escapeHtml(statusMeta.label)}</td></tr>
        </table>
        <div class="divider"></div>
        <div style="font-size:11.5px; color:#334155;">${escapeHtml(payment.description)}</div>
        <div class="divider"></div>
        <table>
          <tr class="total">
            <td>JAMI SUMMA:</td>
            <td style="text-align:right;">${payment.direction === "chiqim" ? "-" : ""}${escapeHtml(formatSom(payment.amount))}</td>
          </tr>
        </table>
      </body>
      </html>`);
    doc.close();
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      if (document.body.contains(iframe)) {
        document.body.removeChild(iframe);
      }
    }, 1000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "var(--bg-scrim)", backdropFilter: "blur(4px)" }}
      onClick={onClose}
    >
      <div
        className="pms-panel w-full max-w-[440px] max-h-[90vh] overflow-y-auto p-4 sm:p-5 flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between pb-3 border-b"
          style={{ borderColor: "var(--border-1)" }}
        >
          <div>
            <div
              className="text-[14px] font-bold"
              style={{ color: "var(--text-0)" }}
            >
              Fiskal Kassa Cheki · {payment.receipt_code}
            </div>
            <div className="text-[11px] mt-0.5" style={{ color: "var(--text-3)" }}>
              Tranzaksiya: {payment.tx_code}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-[6px] border flex items-center justify-center cursor-pointer"
            style={{
              background: "var(--bg-control)",
              borderColor: "var(--border-1)",
              color: "var(--text-2)",
            }}
            aria-label="Yopish"
          >
            <X size={14} />
          </button>
        </div>

        <div
          id="hotelx-receipt-print"
          className="rounded-[8px] border p-4 flex flex-col gap-3"
          style={{
            background: "var(--bg-card-inner)",
            borderColor: "var(--border-1)",
          }}
        >
          <div
            className="flex items-center justify-between pb-2.5 border-b border-dashed"
            style={{ borderColor: "var(--border-2)" }}
          >
            <div>
              <div
                className="text-[15px] font-bold tracking-[0.12em]"
                style={{
                  fontFamily: "var(--font-cormorant), Georgia, serif",
                  color: "var(--text-0)",
                }}
              >
                {hotelName}
              </div>
              <div
                className="text-[9px] uppercase tracking-[0.18em]"
                style={{ color: "var(--text-3)" }}
              >
                Kassa #1
              </div>
              {(legalName || reqLines.length > 0) && (
                <div
                  className="text-[10.5px] mt-1.5 leading-[1.45]"
                  style={{ color: "var(--text-2)" }}
                >
                  {legalName && <div>{legalName}</div>}
                  {reqLines.map(([k, v]) => (
                    <div key={k}>
                      {k}: {v}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <StatusPill label={statusMeta.label} tone={statusMeta.tone} />
          </div>

          <div className="flex flex-col gap-2 text-[12px]">
            <div className="flex items-center justify-between">
              <span style={{ color: "var(--text-2)" }}>Sana va vaqt:</span>
              <span style={{ color: "var(--text-0)" }}>
                {formatUzDate(payment.created_at)} · {timeStr}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span style={{ color: "var(--text-2)" }}>Amaliyot turi:</span>
              <StatusPill
                label={payment.direction === "kirim" ? "Kirim" : "Chiqim"}
                tone={payment.direction === "kirim" ? "success" : "danger"}
              />
            </div>
            <div className="flex items-center justify-between">
              <span style={{ color: "var(--text-2)" }}>To&apos;lov usuli:</span>
              <span className="font-medium" style={{ color: "var(--text-0)" }}>
                {METHOD_LABELS[payment.payment_method]}
              </span>
            </div>
            {payment.payment_method === "aralash" && (
              <div
                className="rounded-[6px] border px-2.5 py-2 flex flex-col gap-1 text-[11px]"
                style={{
                  background: "var(--bg-control)",
                  borderColor: "var(--border-1)",
                }}
              >
                <div className="flex items-center justify-between">
                  <span style={{ color: "var(--text-2)" }}>Naqd qismi:</span>
                  <span style={{ color: "var(--text-0)" }}>
                    {formatSom(payment.cash_part)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span style={{ color: "var(--text-2)" }}>Karta qismi:</span>
                  <span style={{ color: "var(--text-0)" }}>
                    {formatSom(payment.card_part)}
                  </span>
                </div>
              </div>
            )}
            <div className="flex flex-col gap-1 pt-1">
              <span style={{ color: "var(--text-2)" }}>Tavsif:</span>
              <span
                className="text-[11.5px] leading-relaxed"
                style={{ color: "var(--text-0)" }}
              >
                {payment.description}
              </span>
            </div>
          </div>

          <div
            className="flex items-center justify-between pt-3 border-t border-dashed"
            style={{ borderColor: "var(--border-2)" }}
          >
            <span
              className="text-[12px] font-semibold"
              style={{ color: "var(--text-1)" }}
            >
              Jami summa:
            </span>
            <span
              className="text-[17px] font-bold"
              style={{
                color:
                  payment.direction === "chiqim"
                    ? "var(--danger-text)"
                    : "var(--text-0)",
              }}
            >
              {payment.direction === "chiqim" ? "-" : ""}
              {formatSom(payment.amount)}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-[6px] border text-[12px] font-medium cursor-pointer"
            style={{
              background: "var(--bg-control)",
              borderColor: "var(--border-1)",
              color: "var(--text-1)",
            }}
          >
            Yopish
          </button>
          <button
            type="button"
            onClick={handlePrintReceipt}
            className="btn-primary-gradient px-4 py-2 rounded-[6px] text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Printer size={14} />
            <span>Chekni chop etish</span>
          </button>
        </div>
      </div>
    </div>
  );
}
