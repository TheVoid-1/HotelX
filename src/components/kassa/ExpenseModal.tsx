"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import { formatSom } from "@/lib/format";
import { limitNoteLength, sanitizePositiveAmount } from "@/lib/validation";
import type { PaymentMethod, PaymentStatus } from "@/types/pms";

export interface ExpensePayload {
  paymentMethod: PaymentMethod;
  cashPart: number;
  cardPart: number;
  amount: number;
  status: Extract<PaymentStatus, "qaytarildi" | "tasdiqlangan">;
  description: string;
}

interface ExpenseModalProps {
  open: boolean;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (payload: ExpensePayload) => Promise<void>;
}

const EXPENSE_PRESETS = [
  "Depozit qaytarish",
  "Oshxona mahsulotlari xaridi",
  "Texnik ta'mir va jihozlar",
  "Xona tozalash vositalari xaridi",
];

export function ExpenseModal({
  open,
  submitting,
  onClose,
  onSubmit,
}: ExpenseModalProps) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("naqd");
  const [singleAmount, setSingleAmount] = useState<number>(0);
  const [cashPart, setCashPart] = useState<number>(0);
  const [cardPart, setCardPart] = useState<number>(0);
  const [status, setStatus] = useState<"qaytarildi" | "tasdiqlangan">(
    "tasdiqlangan"
  );
  const [description, setDescription] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const totalAmount =
    paymentMethod === "aralash" ? cashPart + cardPart : singleAmount;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedDesc = description.trim();
    if (!trimmedDesc) {
      setError("Chiqim sababi yoki tavsifini kiriting.");
      return;
    }
    if (totalAmount <= 0) {
      setError("Chiqim summasi 0 dan katta bo'lishi kerak.");
      return;
    }
    if (paymentMethod === "aralash" && (cashPart <= 0 || cardPart <= 0)) {
      setError(
        "Aralash usulda naqd va karta qismlarining har biri 0 dan katta bo'lishi kerak."
      );
      return;
    }

    await onSubmit({
      paymentMethod,
      cashPart:
        paymentMethod === "naqd"
          ? singleAmount
          : paymentMethod === "aralash"
            ? cashPart
            : 0,
      cardPart:
        paymentMethod === "karta"
          ? singleAmount
          : paymentMethod === "aralash"
            ? cardPart
            : 0,
      amount: totalAmount,
      status,
      description: trimmedDesc,
    });

    setSingleAmount(0);
    setCashPart(0);
    setCardPart(0);
    setDescription("");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(4, 6, 12, 0.72)", backdropFilter: "blur(4px)" }}
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="pms-panel w-full max-w-[460px] max-h-[90vh] overflow-y-auto p-4 sm:p-5 flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between pb-3 border-b"
          style={{ borderColor: "var(--border-1)" }}
        >
          <div>
            <h2
              className="text-[14.5px] font-bold"
              style={{ color: "var(--text-0)" }}
            >
              Chiqim / Depozit Qaytarish
            </h2>
            <p className="text-[11px] mt-0.5" style={{ color: "var(--text-3)" }}>
              Kassadan chiqim amaliyotini rasmiylashtirish
            </p>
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

        {/* Presets */}
        <div className="flex flex-col gap-1.5">
          <span
            className="text-[10px] font-semibold uppercase tracking-[0.06em]"
            style={{ color: "var(--text-2)" }}
          >
            Tezkor sabablar
          </span>
          <div className="flex flex-wrap gap-1.5">
            {EXPENSE_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setDescription(preset);
                  if (preset.includes("Depozit")) {
                    setStatus("qaytarildi");
                  } else {
                    setStatus("tasdiqlangan");
                  }
                }}
                className="px-2.5 py-1 rounded-[5px] border text-[11px] cursor-pointer"
                style={{
                  background: "var(--bg-control)",
                  borderColor: "var(--border-1)",
                  color: "var(--text-1)",
                }}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        {/* Amaliyot turi */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setStatus("tasdiqlangan")}
            className="py-2 px-3 rounded-[6px] border text-[11.5px] font-medium cursor-pointer"
            style={{
              background:
                status === "tasdiqlangan"
                  ? "var(--primary-subtle)"
                  : "var(--bg-control)",
              borderColor:
                status === "tasdiqlangan"
                  ? "var(--primary-border)"
                  : "var(--border-1)",
              color:
                status === "tasdiqlangan" ? "var(--text-0)" : "var(--text-2)",
            }}
          >
            Xarajat / Xarid
          </button>
          <button
            type="button"
            onClick={() => setStatus("qaytarildi")}
            className="py-2 px-3 rounded-[6px] border text-[11.5px] font-medium cursor-pointer"
            style={{
              background:
                status === "qaytarildi"
                  ? "var(--primary-subtle)"
                  : "var(--bg-control)",
              borderColor:
                status === "qaytarildi"
                  ? "var(--primary-border)"
                  : "var(--border-1)",
              color:
                status === "qaytarildi" ? "var(--text-0)" : "var(--text-2)",
            }}
          >
            Depozit qaytarish
          </button>
        </div>

        {/* To'lov usuli */}
        <div className="flex flex-col gap-1.5">
          <span
            className="text-[10px] font-semibold uppercase tracking-[0.06em]"
            style={{ color: "var(--text-2)" }}
          >
            Chiqim usuli
          </span>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "naqd", label: "Naqd" },
                { id: "karta", label: "Karta" },
                { id: "aralash", label: "Aralash" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPaymentMethod(m.id)}
                className="py-2 rounded-[6px] border text-[11.5px] cursor-pointer"
                style={{
                  background:
                    paymentMethod === m.id
                      ? "var(--primary-subtle)"
                      : "var(--bg-control)",
                  borderColor:
                    paymentMethod === m.id
                      ? "var(--primary-border)"
                      : "var(--border-1)",
                  color:
                    paymentMethod === m.id ? "var(--text-0)" : "var(--text-2)",
                  fontWeight: paymentMethod === m.id ? 600 : 500,
                }}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Summa */}
        {paymentMethod === "aralash" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="flex flex-col gap-1">
              <label
                className="text-[10px] font-semibold uppercase tracking-[0.06em]"
                style={{ color: "var(--text-2)" }}
              >
                Naqd qismi (so&apos;m)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={cashPart > 0 ? formatSom(cashPart, false) : ""}
                onChange={(e) =>
                  setCashPart(sanitizePositiveAmount(e.target.value, 12))
                }
                placeholder="0"
                className="pms-input w-full"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label
                className="text-[10px] font-semibold uppercase tracking-[0.06em]"
                style={{ color: "var(--text-2)" }}
              >
                Karta qismi (so&apos;m)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={cardPart > 0 ? formatSom(cardPart, false) : ""}
                onChange={(e) =>
                  setCardPart(sanitizePositiveAmount(e.target.value, 12))
                }
                placeholder="0"
                className="pms-input w-full"
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <label
              className="text-[10px] font-semibold uppercase tracking-[0.06em]"
              style={{ color: "var(--text-2)" }}
            >
              Chiqim summasi (so&apos;m)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={singleAmount > 0 ? formatSom(singleAmount, false) : ""}
              onChange={(e) =>
                setSingleAmount(sanitizePositiveAmount(e.target.value, 12))
              }
              placeholder="Masalan: 1 000 000"
              className="pms-input w-full"
            />
          </div>
        )}

        {/* Tavsif */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <label
              className="text-[10px] font-semibold uppercase tracking-[0.06em]"
              style={{ color: "var(--text-2)" }}
            >
              Tavsif / Sabab
            </label>
            <span className="text-[10px]" style={{ color: "var(--text-3)" }}>
              {description.length} / 300
            </span>
          </div>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(limitNoteLength(e.target.value, 300))}
            placeholder="Masalan: 203-xona depozit qaytarish"
            className="pms-input w-full resize-none"
          />
        </div>

        {error && (
          <div
            className="text-[11.5px] px-3 py-2 rounded-[6px] border"
            style={{
              background: "rgba(184, 97, 102, 0.08)",
              borderColor: "rgba(184, 97, 102, 0.25)",
              color: "var(--danger-text)",
            }}
          >
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t" style={{ borderColor: "var(--border-1)" }}>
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
            Bekor qilish
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="btn-primary-gradient px-4 py-2 rounded-[6px] text-[12px] font-semibold cursor-pointer disabled:opacity-50"
          >
            {submitting ? "Saqlanmoqda..." : "Chiqimni tasdiqlash"}
          </button>
        </div>
      </form>
    </div>
  );
}
