"use client";

import { printPayslip } from "@/lib/printPayslip";
import React, { useState } from "react";
import Link from "next/link";
import { Check, Printer, X } from "lucide-react";
import { StatusPill } from "@/components/ui/StatusPill";
import { formatSom, formatUzDate } from "@/lib/format";
import { sanitizePositiveAmount } from "@/lib/validation";
import { periodMonthLabel } from "@/lib/payroll";
import { ROLE_LABELS, type PaymentMethod } from "@/types/pms";
import { ATTENDANCE_META } from "./attendanceMeta";
import type { PayrollAdjustmentRecord } from "./AdjustmentDrawer";
import type { StaffPayrollRow } from "./PayrollTablePanel";

interface PayslipModalProps {
  row: StaffPayrollRow;
  adjustments: PayrollAdjustmentRecord[];
  periodMonth: string;
  isAdmin: boolean;
  onClose: () => void;
  onMarkPaid: (
    row: StaffPayrollRow,
    method: Exclude<PaymentMethod, "aralash">
  ) => Promise<void>;
  onPayAdvance?: (
    row: StaffPayrollRow,
    amount: number,
    method: Exclude<PaymentMethod, "aralash">
  ) => Promise<void>;
}

export function PayslipModal({
  row,
  adjustments,
  periodMonth,
  isAdmin,
  onClose,
  onMarkPaid,
  onPayAdvance,
}: PayslipModalProps) {
  const [payMethod, setPayMethod] =
    useState<Exclude<PaymentMethod, "aralash">>("karta");
  const [paying, setPaying] = useState(false);
  const [advanceAmount, setAdvanceAmount] = useState<number>(0);
  const calc = row.calc;
  const advanceCeiling = Math.max(
    0,
    calc.earnedBase + calc.bonusTotal - calc.fineTotal - calc.advanceTotal
  );

  const handlePayAdvance = async () => {
    if (!onPayAdvance || advanceAmount <= 0) return;
    setPaying(true);
    try {
      await onPayAdvance(row, advanceAmount, payMethod);
      setAdvanceAmount(0);
    } finally {
      setPaying(false);
    }
  };

  const handlePay = async () => {
    setPaying(true);
    try {
      await onMarkPaid(row, payMethod);
    } finally {
      setPaying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "var(--bg-scrim)" }}
    >
      <div
        className="pms-panel w-full max-w-[560px] p-5 flex flex-col gap-4 max-h-[90vh] overflow-y-auto"
        style={{ borderColor: "var(--border-2)" }}
      >
        <div
          className="flex items-center justify-between pb-3 border-b"
          style={{ borderColor: "var(--border-1)" }}
        >
          <div>
            <h3
              className="text-[15px] font-bold"
              style={{ color: "var(--text-0)" }}
            >
              Hisob-varaqa · {row.staff.full_name}
            </h3>
            <p className="text-[11px] mt-0.5" style={{ color: "var(--text-3)" }}>
              {ROLE_LABELS[row.staff.role]} · Davr: {periodMonthLabel(periodMonth)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <StatusPill
              label={row.isPaid ? "To'langan" : "Kutilmoqda"}
              tone={row.isPaid ? "success" : "warning"}
            />
            <button
              type="button"
              onClick={() =>
                printPayslip({
                  title: `Hisob-varaqa · ${row.staff.full_name}`,
                  subtitle: `${ROLE_LABELS[row.staff.role]} · Davr: ${periodMonthLabel(periodMonth)}`,
                  status: row.isPaid ? "To'langan" : "Kutilmoqda",
                  lines: [
                    { label: "Asosiy stavka", value: formatSom(row.staff.base_salary) },
                    { label: "Reja / ishlagan kunlar", value: `${calc.workedDays} / ${calc.plannedDays} kun` },
                    { label: "Kunlik stavka", value: formatSom(calc.dailyRate) },
                    { label: "Hisoblangan asosiy summa", value: formatSom(calc.earnedBase), strong: true },
                    { label: "Jami bonuslar", value: `+${formatSom(row.bonusTotal)}` },
                    { label: "Jami jarimalar", value: `-${formatSom(row.fineTotal)}` },
                    { label: "Olingan avanslar", value: `-${formatSom(calc.advanceTotal)}` },
                  ],
                  totalLabel: "Yakuniy to'lanadigan maosh",
                  totalValue: formatSom(row.netSalary),
                })
              }
              className="w-7 h-7 rounded-[6px] border flex items-center justify-center cursor-pointer"
              style={{
                background: "var(--bg-control)",
                borderColor: "var(--border-1)",
                color: "var(--text-2)",
              }}
              aria-label="Chop etish"
              title="Hisob-varaqani chop etish"
            >
              <Printer size={14} />
            </button>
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
        </div>

        {/* Summary breakdown */}
        <div
          className="p-3.5 rounded-[8px] border flex flex-col gap-2 text-[12px]"
          style={{
            background: "var(--bg-card-inner)",
            borderColor: "var(--border-1)",
          }}
        >
          <div className="flex justify-between">
            <span style={{ color: "var(--text-2)" }}>Asosiy stavka:</span>
            <span className="font-semibold" style={{ color: "var(--text-0)" }}>
              {formatSom(row.staff.base_salary)}
            </span>
          </div>

          <div className="flex justify-between">
            <span style={{ color: "var(--text-2)" }}>Reja / ishlagan kunlar:</span>
            <span style={{ color: "var(--text-1)" }}>
              {calc.workedDays} / {calc.plannedDays} kun
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[10.5px]">
            {(Object.keys(calc.counts) as (keyof typeof calc.counts)[])
              .filter((k) => calc.counts[k] > 0)
              .map((k) => (
                <span
                  key={k}
                  className="px-1.5 py-0.5 rounded border"
                  style={{ borderColor: "var(--border-1)", color: "var(--text-2)" }}
                >
                  {ATTENDANCE_META[k].label}: {calc.counts[k]}
                </span>
              ))}
            {calc.lateMinutesTotal > 0 && (
              <span
                className="px-1.5 py-0.5 rounded border"
                style={{ borderColor: "var(--warning-line)", color: "var(--warning-text)" }}
              >
                Kechikish: {calc.lateMinutesTotal} daq
              </span>
            )}
          </div>
          <div className="flex justify-between">
            <span style={{ color: "var(--text-2)" }}>Kunlik stavka:</span>
            <span style={{ color: "var(--text-1)" }}>{formatSom(calc.dailyRate)}</span>
          </div>
          <div className="flex justify-between">
            <span style={{ color: "var(--text-2)" }}>Hisoblangan asosiy summa:</span>
            <span className="font-semibold" style={{ color: "var(--text-0)" }}>
              {formatSom(calc.earnedBase)}
            </span>
          </div>

          <div className="flex justify-between">
            <span style={{ color: "var(--text-2)" }}>Jami bonuslar:</span>
            <span style={{ color: "var(--success-text)" }}>
              +{formatSom(row.bonusTotal)}
            </span>
          </div>
          <div className="flex justify-between">
            <span style={{ color: "var(--text-2)" }}>Jami jarimalar:</span>
            <span style={{ color: "var(--danger-text)" }}>
              -{formatSom(row.fineTotal)}
            </span>
          </div>
          <div className="flex justify-between">
            <span style={{ color: "var(--text-2)" }}>Olingan avanslar:</span>
            <span style={{ color: "var(--warning-text)" }}>
              -{formatSom(calc.advanceTotal)}
            </span>
          </div>

          <div
            className="flex justify-between pt-2.5 mt-1 border-t text-[14px] font-bold"
            style={{ borderColor: "var(--border-1)", color: "var(--text-0)" }}
          >
            <span>Yakuniy to&apos;lanadigan maosh:</span>
            <span>{formatSom(row.netSalary)}</span>
          </div>
        </div>

        {/* Adjustments History */}
        <div className="flex flex-col gap-1.5">
          <span
            className="text-[10px] font-semibold uppercase tracking-[0.06em]"
            style={{ color: "var(--text-3)" }}
          >
            Bonus, Jarima va Avans Qaydlari ({adjustments.length})
          </span>
          {adjustments.length === 0 ? (
            <div
              className="p-4 text-center text-[11.5px] rounded-[6px] border"
              style={{
                background: "var(--bg-card-inner)",
                borderColor: "var(--border-1)",
                color: "var(--text-3)",
              }}
            >
              Ushbu davr uchun o&apos;zgartirishlar kiritilmagan.
            </div>
          ) : (
            <div className="flex flex-col gap-1.5 max-h-[180px] overflow-y-auto">
              {adjustments.map((adj) => (
                <div
                  key={adj.id}
                  className="p-2.5 rounded-[6px] border text-[11px]"
                  style={{
                    background: "var(--bg-card-inner)",
                    borderColor: "var(--border-1)",
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="font-semibold"
                      style={{
                        color:
                          adj.adjustment_type === "bonus"
                            ? "var(--success-text)"
                            : adj.adjustment_type === "avans"
                            ? "var(--warning-text)"
                            : "var(--danger-text)",
                      }}
                    >
                      {adj.adjustment_type === "bonus"
                        ? "Bonus (+)"
                        : adj.adjustment_type === "avans"
                        ? "Avans (-)"
                        : "Jarima (-)"}{" "}
                      {formatSom(adj.amount)}
                      {adj.status && adj.status !== "tasdiqlangan"
                        ? ` · ${adj.status === "kutilmoqda" ? "kutilmoqda" : "rad etilgan"}`
                        : ""}
                    </span>
                    <span
                      className="text-[10px]"
                      style={{ color: "var(--text-3)" }}
                    >
                      {formatUzDate(adj.created_at)}
                    </span>
                  </div>
                  <p className="mt-1" style={{ color: "var(--text-2)" }}>
                    {adj.reason}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Admin: Avans berish */}
        {isAdmin && !row.isPaid && onPayAdvance && advanceCeiling > 0 && (
          <div
            className="pt-3 border-t flex flex-wrap items-center justify-between gap-2"
            style={{ borderColor: "var(--border-1)" }}
          >
            <span className="text-[11px]" style={{ color: "var(--text-2)" }}>
              Avans (ko&apos;pi bilan {formatSom(advanceCeiling)}):
            </span>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                inputMode="numeric"
                value={advanceAmount > 0 ? formatSom(advanceAmount, false) : ""}
                onChange={(e) =>
                  setAdvanceAmount(
                    Math.min(advanceCeiling, sanitizePositiveAmount(e.target.value, 12))
                  )
                }
                placeholder="Summa"
                className="pms-input w-32 py-1.5 px-2 text-[11px]"
                aria-label="Avans summasi"
              />
              <button
                type="button"
                disabled={paying || advanceAmount <= 0}
                onClick={handlePayAdvance}
                className="px-3 py-1.5 rounded-[6px] border text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                style={{
                  background: "var(--warning-tint)",
                  borderColor: "var(--warning-line)",
                  color: "var(--warning-text)",
                }}
              >
                Avans berish
              </button>
            </div>
          </div>
        )}

        <div className="text-[11px]" style={{ color: "var(--text-3)" }}>
          <Link href={isAdmin ? `/profil/${row.staff.id}` : "/profil"} className="hover:underline" style={{ color: "var(--primary)" }}>
            Xodim profili va oylik davomat kalendarini ochish
          </Link>
        </div>

        {/* Admin Pay Action */}
        {isAdmin && !row.isPaid && row.netSalary > 0 && (
          <div
            className="pt-3 border-t flex flex-wrap items-center justify-between gap-2"
            style={{ borderColor: "var(--border-1)" }}
          >
            <div className="flex items-center gap-1.5">
              {(["karta", "naqd"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPayMethod(m)}
                  className="px-3 py-1.5 rounded-[5px] border text-[11px] font-medium cursor-pointer"
                  style={{
                    background:
                      payMethod === m
                        ? "var(--primary-subtle)"
                        : "var(--bg-control)",
                    borderColor:
                      payMethod === m
                        ? "var(--primary-border)"
                        : "var(--border-1)",
                    color: payMethod === m ? "var(--text-0)" : "var(--text-2)",
                  }}
                >
                  {m === "karta" ? "Karta orqali" : "Naqd kassa"}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={paying}
              onClick={handlePay}
              className="btn-primary-gradient px-4 py-2 rounded-[6px] text-[11.5px] font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Check size={14} />
              <span>
                {paying
                  ? "To'lanmoqda..."
                  : `Maoshni To'lash (${formatSom(row.netSalary)})`}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
