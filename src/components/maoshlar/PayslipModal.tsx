"use client";

import React, { useState } from "react";
import { Check, X } from "lucide-react";
import { StatusPill } from "@/components/ui/StatusPill";
import { formatSom, formatUzDate } from "@/lib/format";
import { sanitizePositiveAmount } from "@/lib/validation";
import { ROLE_LABELS, type PaymentMethod } from "@/types/pms";
import type { PayrollAdjustmentRecord } from "./AdjustmentDrawer";
import type { StaffPayrollRow } from "./PayrollTablePanel";

interface PayslipModalProps {
  row: StaffPayrollRow;
  adjustments: PayrollAdjustmentRecord[];
  periodMonth: string;
  isAdmin: boolean;
  onClose: () => void;
  onUpdateWorkDays: (staffId: string, workDays: number) => Promise<void>;
  onMarkPaid: (
    row: StaffPayrollRow,
    method: Exclude<PaymentMethod, "aralash">
  ) => Promise<void>;
}

export function PayslipModal({
  row,
  adjustments,
  periodMonth,
  isAdmin,
  onClose,
  onUpdateWorkDays,
  onMarkPaid,
}: PayslipModalProps) {
  const [workDays, setWorkDays] = useState<number>(row.staff.work_days);
  const [payMethod, setPayMethod] =
    useState<Exclude<PaymentMethod, "aralash">>("karta");
  const [savingDays, setSavingDays] = useState(false);
  const [paying, setPaying] = useState(false);

  const handleSaveDays = async () => {
    const clamped = Math.max(0, Math.min(31, workDays));
    setSavingDays(true);
    try {
      await onUpdateWorkDays(row.staff.id, clamped);
    } finally {
      setSavingDays(false);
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
      style={{ background: "rgba(0, 0, 0, 0.65)" }}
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
              {ROLE_LABELS[row.staff.role]} · Davr: {periodMonth}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <StatusPill
              label={row.isPaid ? "To'langan" : "Kutilmoqda"}
              tone={row.isPaid ? "success" : "warning"}
            />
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

          <div className="flex items-center justify-between gap-2">
            <span style={{ color: "var(--text-2)" }}>Ishlagan kunlar:</span>
            {isAdmin ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  inputMode="numeric"
                  value={workDays}
                  onChange={(e) => {
                    const n = sanitizePositiveAmount(e.target.value, 2);
                    setWorkDays(Math.min(31, n));
                  }}
                  className="pms-input w-16 py-1 px-2 text-center text-[11px]"
                />
                <button
                  type="button"
                  disabled={savingDays}
                  onClick={handleSaveDays}
                  className="px-2 py-1 rounded-[5px] border text-[10.5px] cursor-pointer"
                  style={{
                    background: "var(--bg-control)",
                    borderColor: "var(--border-2)",
                    color: "var(--text-1)",
                  }}
                >
                  {savingDays ? "..." : "Saqlash"}
                </button>
              </div>
            ) : (
              <span style={{ color: "var(--text-1)" }}>
                {row.staff.work_days} kun
              </span>
            )}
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
            Bonus va Jarima Qaydlari ({adjustments.length})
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
                            : "var(--danger-text)",
                      }}
                    >
                      {adj.adjustment_type === "bonus"
                        ? "Bonus (+)"
                        : "Jarima (-)"}{" "}
                      {formatSom(adj.amount)}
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
