"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, Check, Lock } from "lucide-react";
import { StatusPill } from "@/components/ui/StatusPill";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { formatSom, formatUzDate } from "@/lib/format";
import { limitNoteLength, sanitizePositiveAmount } from "@/lib/validation";
import { ROLE_LABELS, type StaffMember } from "@/types/pms";
import type { StaffPayrollRow } from "./PayrollTablePanel";

export interface PayrollAdjustmentRecord {
  id: string;
  staff_id: string;
  adjustment_type: "bonus" | "jarima" | "avans";
  amount: number;
  reason: string;
  notify_staff?: boolean;
  approved_by?: string | null;
  period_month: string;
  status?: "kutilmoqda" | "tasdiqlangan" | "rad_etildi" | string;
  created_at: string;
}

interface AdjustmentDrawerProps {
  isAdmin: boolean;
  staffList: StaffMember[];
  selectedStaffId: string | null;
  onSelectStaff: (staffId: string) => void;
  selectedRow: StaffPayrollRow | null;
  selectedAdjustments: PayrollAdjustmentRecord[];
  onSubmitAdjustment: (payload: {
    staffId: string;
    adjustmentType: "bonus" | "jarima";
    amount: number;
    reason: string;
    notifyStaff: boolean;
  }) => Promise<boolean>;
}

export function AdjustmentDrawer({
  isAdmin,
  staffList,
  selectedStaffId,
  onSelectStaff,
  selectedRow,
  selectedAdjustments,
  onSubmitAdjustment,
}: AdjustmentDrawerProps) {
  const [adjustmentType, setAdjustmentType] = useState<"bonus" | "jarima">(
    "jarima"
  );
  const [amount, setAmount] = useState<number>(200000);
  const [reason, setReason] = useState<string>("");
  const [notifyStaff, setNotifyStaff] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setErrorMsg(null);
    setSuccessMsg(null);
  }, [selectedStaffId]);

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const parsed = sanitizePositiveAmount(e.target.value, 12);
    setAmount(parsed);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!isAdmin) {
      setErrorMsg("Faqat Administrator bonus yoki jarima belgilashi mumkin.");
      return;
    }
    if (!selectedStaffId) {
      setErrorMsg("Iltimos, xodimni tanlang.");
      return;
    }
    if (amount <= 0) {
      setErrorMsg("Summa 0 dan katta bo'lishi shart.");
      return;
    }
    if (reason.trim().length < 5) {
      setErrorMsg("Aniq asos va izoh kamida 5 ta belgidan iborat bo'lsin.");
      return;
    }

    setSubmitting(true);
    try {
      const ok = await onSubmitAdjustment({
        staffId: selectedStaffId,
        adjustmentType,
        amount,
        reason: limitNoteLength(reason.trim(), 300),
        notifyStaff,
      });
      if (ok) {
        setSuccessMsg(
          adjustmentType === "bonus"
            ? `${formatSom(amount)} bonus muvaffaqiyatli qo'shildi.`
            : `${formatSom(amount)} jarima maoshdan chegirildi.`
        );
        setReason("");
      } else {
        setErrorMsg("Saqlashda xatolik yuz berdi.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="pms-panel p-4 flex flex-col justify-between gap-3">
        <div className="flex flex-col gap-3">
          <div
            className="flex items-center justify-between pb-2.5 border-b"
            style={{ borderColor: "var(--border-1)" }}
          >
            <div className="flex items-center gap-2">
              <Lock size={15} style={{ color: "var(--text-2)" }} />
              <h2
                className="text-[14px] font-bold"
                style={{ color: "var(--text-0)" }}
              >
                Shaxsiy Maosh Tafsilotlari
              </h2>
            </div>
            <StatusPill label="Faqat Ko'rish" tone="info" />
          </div>

          {selectedRow ? (
            <>
              <div
                className="p-3 rounded-[7px] border flex flex-col gap-1.5 text-[11.5px]"
                style={{
                  background: "var(--bg-card-inner)",
                  borderColor: "var(--border-1)",
                }}
              >
                <div className="flex justify-between">
                  <span style={{ color: "var(--text-2)" }}>Xodim:</span>
                  <span className="font-semibold" style={{ color: "var(--text-0)" }}>
                    {selectedRow.staff.full_name}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span style={{ color: "var(--text-2)" }}>Asosiy stavka:</span>
                  <span style={{ color: "var(--text-1)" }}>
                    {formatSom(selectedRow.staff.base_salary)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span style={{ color: "var(--text-2)" }}>
                    Hisoblangan ({selectedRow.calc.workedDays}/{selectedRow.calc.plannedDays} kun):
                  </span>
                  <span style={{ color: "var(--text-1)" }}>
                    {formatSom(selectedRow.calc.earnedBase)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span style={{ color: "var(--text-2)" }}>Bonuslar:</span>
                  <span style={{ color: "var(--success-text)" }}>
                    +{formatSom(selectedRow.bonusTotal)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span style={{ color: "var(--text-2)" }}>Jarimalar:</span>
                  <span style={{ color: "var(--danger-text)" }}>
                    -{formatSom(selectedRow.fineTotal)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span style={{ color: "var(--text-2)" }}>Avanslar:</span>
                  <span style={{ color: "var(--warning-text)" }}>
                    -{formatSom(selectedRow.calc.advanceTotal)}
                  </span>
                </div>
                <div
                  className="flex justify-between pt-2 mt-1 border-t font-bold"
                  style={{ borderColor: "var(--border-1)", color: "var(--text-0)" }}
                >
                  <span>Yakuniy maosh:</span>
                  <span>{formatSom(selectedRow.netSalary)}</span>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <span
                  className="text-[10px] font-semibold uppercase tracking-[0.06em]"
                  style={{ color: "var(--text-3)" }}
                >
                  Bonus va Jarimalar Tarixi ({selectedAdjustments.length})
                </span>
                {selectedAdjustments.length === 0 ? (
                  <div
                    className="p-4 text-center text-[11px] rounded-[6px] border"
                    style={{
                      background: "var(--bg-card-inner)",
                      borderColor: "var(--border-1)",
                      color: "var(--text-3)",
                    }}
                  >
                    Ushbu davrda qo&apos;shimcha bonus yoki jarima yo&apos;q.
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5 max-h-[240px] overflow-y-auto">
                    {selectedAdjustments.map((adj) => (
                      <div
                        key={adj.id}
                        className="p-2.5 rounded-[6px] border text-[11px]"
                        style={{
                          background: "var(--bg-card-inner)",
                          borderColor: "var(--border-1)",
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="font-semibold"
                            style={{
                              color:
                                adj.adjustment_type === "bonus"
                                  ? "var(--success-text)"
                                  : "var(--danger-text)",
                            }}
                          >
                            {adj.adjustment_type === "bonus" ? "+" : "-"}
                            {formatSom(adj.amount)}
                          </span>
                          <span
                            className="text-[10px]"
                            style={{ color: "var(--text-3)" }}
                          >
                            {formatUzDate(adj.created_at)}
                          </span>
                        </div>
                        <p
                          className="text-[10.5px] mt-1"
                          style={{ color: "var(--text-2)" }}
                        >
                          {adj.reason}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>

        <div
          className="text-[10px] text-center pt-2 border-t"
          style={{ borderColor: "var(--border-1)", color: "var(--text-3)" }}
        >
          Bonus va jarima belgilash faqat Administrator (Hotel Egasi)
          vakolatida.
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="pms-panel p-4 flex flex-col justify-between gap-3"
    >
      <div className="flex flex-col gap-3">
        {/* Header */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b"
          style={{ borderColor: "var(--border-1)" }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle size={16} className="shrink-0" style={{ color: "var(--primary)" }} />
            <h2
              className="text-[14px] font-bold whitespace-nowrap truncate"
              style={{ color: "var(--text-0)" }}
            >
              Bonus / Jarima Belgilash
            </h2>
          </div>
          <StatusPill label="Admin Vakolati" tone="info" />
        </div>

        {/* Staff select */}
        <div className="flex flex-col gap-1">
          <label
            className="text-[10px] font-semibold uppercase tracking-[0.06em]"
            style={{ color: "var(--text-2)" }}
          >
            Xodimni Tanlang
          </label>
          <CustomSelect
            value={selectedStaffId ?? ""}
            onChange={onSelectStaff}
            ariaLabel="Xodimni tanlang"
            options={staffList.map((s) => ({
              value: s.id,
              label: `${s.full_name} — ${ROLE_LABELS[s.role]}`,
            }))}
          />
        </div>

        {/* Type Switcher */}
        <div className="flex flex-col gap-1">
          <label
            className="text-[10px] font-semibold uppercase tracking-[0.06em]"
            style={{ color: "var(--text-2)" }}
          >
            Amaliyot Turi
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setAdjustmentType("bonus")}
              className="py-2 px-2.5 rounded-[6px] text-[11px] font-medium border flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              style={{
                background:
                  adjustmentType === "bonus"
                    ? "var(--primary-subtle)"
                    : "var(--bg-control)",
                borderColor:
                  adjustmentType === "bonus"
                    ? "var(--primary-border)"
                    : "var(--border-1)",
                color:
                  adjustmentType === "bonus"
                    ? "var(--text-0)"
                    : "var(--text-2)",
                fontWeight: adjustmentType === "bonus" ? 600 : 500,
              }}
            >
              <span
                className="w-[5px] h-[5px] rounded-full shrink-0"
                style={{ background: "var(--success)" }}
              />
              <span>Bonus (Rag&apos;bat)</span>
            </button>
            <button
              type="button"
              onClick={() => setAdjustmentType("jarima")}
              className="py-2 px-2.5 rounded-[6px] text-[11px] font-medium border flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              style={{
                background:
                  adjustmentType === "jarima"
                    ? "var(--primary-subtle)"
                    : "var(--bg-control)",
                borderColor:
                  adjustmentType === "jarima"
                    ? "var(--primary-border)"
                    : "var(--border-1)",
                color:
                  adjustmentType === "jarima"
                    ? "var(--text-0)"
                    : "var(--text-2)",
                fontWeight: adjustmentType === "jarima" ? 600 : 500,
              }}
            >
              <span
                className="w-[5px] h-[5px] rounded-full shrink-0"
                style={{ background: "var(--danger)" }}
              />
              <span>Jarima (Ogohlantirish)</span>
            </button>
          </div>
        </div>

        {/* Amount */}
        <div className="flex flex-col gap-1">
          <label
            className="text-[10px] font-semibold uppercase tracking-[0.06em]"
            style={{ color: "var(--text-2)" }}
          >
            Summa (Formatlanuvchi, so&apos;m)
          </label>
          <div className="relative flex items-center">
            <input
              type="text"
              inputMode="numeric"
              value={amount > 0 ? formatSom(amount, false) : ""}
              onChange={handleAmountChange}
              placeholder="200 000"
              className="pms-input w-full pr-14"
            />
            <span
              className="absolute right-3 text-[11px] font-medium pointer-events-none"
              style={{ color: "var(--text-3)" }}
            >
              so&apos;m
            </span>
          </div>
        </div>

        {/* Reason (max 300 chars + counter) */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <label
              className="text-[10px] font-semibold uppercase tracking-[0.06em]"
              style={{ color: "var(--text-2)" }}
            >
              Aniq Asos va Izoh (Maks. 300 belgi)
            </label>
            <span
              className="text-[10px]"
              style={{
                color:
                  reason.length >= 280 ? "var(--warning-text)" : "var(--text-3)",
              }}
            >
              {reason.length} / 300
            </span>
          </div>
          <textarea
            rows={3}
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(limitNoteLength(e.target.value, 300))}
            placeholder="Masalan: kunduzgi smenada faollik yoki kechikish sababi..."
            className="pms-input w-full resize-none"
          />
        </div>

        {/* Notify Staff Checkbox */}
        <label
          className="p-2.5 rounded-[6px] border flex items-start gap-2.5 cursor-pointer text-[11px]"
          style={{
            background: "var(--bg-card-inner)",
            borderColor: "var(--border-1)",
          }}
        >
          <input
            type="checkbox"
            checked={notifyStaff}
            onChange={(e) => setNotifyStaff(e.target.checked)}
            className="mt-0.5 w-3.5 h-3.5 accent-[var(--primary)] cursor-pointer"
          />
          <div>
            <div className="font-semibold" style={{ color: "var(--text-0)" }}>
              Xodim profiliga bildirishnoma yuborish
            </div>
            <div
              className="text-[10px] mt-0.5"
              style={{ color: "var(--text-3)" }}
            >
              Ushbu qaror va rasmiy xabar xodimning tizimdagi bildirishnomalar
              ro&apos;yxatiga boradi.
            </div>
          </div>
        </label>

        {/* Feedback */}
        {errorMsg && (
          <div
            className="text-[11px] px-3 py-2 rounded-[6px] border"
            style={{
              background: "var(--danger-tint)",
              borderColor: "var(--danger)",
              color: "var(--danger-text)",
            }}
          >
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div
            className="text-[11px] px-3 py-2 rounded-[6px] border"
            style={{
              background: "var(--success-tint)",
              borderColor: "var(--success)",
              color: "var(--success-text)",
            }}
          >
            {successMsg}
          </div>
        )}

        {/* Recent adjustments for selected staff */}
        {selectedAdjustments.length > 0 && (
          <div className="flex flex-col gap-1">
            <span
              className="text-[9.5px] font-semibold uppercase tracking-[0.06em]"
              style={{ color: "var(--text-3)" }}
            >
              Tanlangan Xodimning Oxirgi Yozuvlari ({selectedAdjustments.length})
            </span>
            <div className="flex flex-col gap-1 max-h-[96px] overflow-y-auto">
              {selectedAdjustments.slice(0, 3).map((adj) => (
                <div
                  key={adj.id}
                  className="px-2.5 py-1.5 rounded-[5px] border text-[10px] flex items-center justify-between gap-2"
                  style={{
                    background: "var(--bg-control)",
                    borderColor: "var(--border-1)",
                  }}
                >
                  <span
                    className="truncate"
                    style={{ color: "var(--text-2)" }}
                  >
                    {adj.reason}
                  </span>
                  <span
                    className="shrink-0 font-semibold"
                    style={{
                      color:
                        adj.adjustment_type === "bonus"
                          ? "var(--success-text)"
                          : "var(--danger-text)",
                    }}
                  >
                    {adj.adjustment_type === "bonus" ? "+" : "-"}
                    {formatSom(adj.amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer Submit */}
      <div
        className="pt-3 border-t flex flex-col gap-1.5"
        style={{ borderColor: "var(--border-1)" }}
      >
        <button
          type="submit"
          disabled={submitting}
          className="btn-primary-gradient w-full py-2.5 px-4 rounded-[6px] text-[12.5px] font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          <Check size={15} strokeWidth={2.5} />
          <span>
            {submitting
              ? "Tasdiqlanmoqda..."
              : "Qarorni Tasdiqlash va Maoshga Qo'shish"}
          </span>
        </button>
        <div
          className="text-[9.5px] text-center"
          style={{ color: "var(--text-3)" }}
        >
          Faqat Administrator (Hotel Egasi) tomonidan tasdiqlanadi
        </div>
      </div>
    </form>
  );
}
