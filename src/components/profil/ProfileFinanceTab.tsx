"use client";

import { printPayslip } from "@/lib/printPayslip";
import React, { useState } from "react";
import { Printer } from "lucide-react";
import { StatusPill } from "@/components/ui/StatusPill";
import { formatSom, formatUzDate } from "@/lib/format";
import { pmsApi } from "@/lib/pmsApi";
import { periodMonthLabel } from "@/lib/payroll";
import { sanitizePositiveAmount } from "@/lib/validation";
import { FeedbackBanner, type Feedback, type ProfileResponse } from "./profileTypes";

type Method = "naqd" | "karta";

const ADJ_LABEL: Record<string, string> = {
  bonus: "Bonus",
  jarima: "Jarima",
  avans: "Avans",
};

/** 3-bo'lim: Moliya — oylik hisob, avans so'rovi (xodim), bonus/jarima/avans/oylik to'lash (admin), payslip */
export function ProfileFinanceTab({
  data,
  onUpdated,
}: {
  data: ProfileResponse;
  onUpdated: () => void;
}) {
  const { staff, isSelf, viewerIsAdmin, payroll, month } = data;
  const calc = payroll.calc;
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [busy, setBusy] = useState(false);

  // Xodim: avans so'rovi
  const [reqAmount, setReqAmount] = useState(0);
  const [reqReason, setReqReason] = useState("");

  // Admin: bonus/jarima
  const [adjType, setAdjType] = useState<"bonus" | "jarima">("bonus");
  const [adjAmount, setAdjAmount] = useState(0);
  const [adjReason, setAdjReason] = useState("");

  // Admin: to'lovlar
  const [method, setMethod] = useState<Method>("karta");
  const [advanceAmount, setAdvanceAmount] = useState(0);

  // Admin: stavka/norma
  const [baseSalary, setBaseSalary] = useState(staff.base_salary);
  const [workDays, setWorkDays] = useState(staff.work_days || 26);

  const advanceCeiling = Math.max(0, calc.earnedBase + calc.bonusTotal - calc.fineTotal - calc.advanceTotal);
  const pendingAdvance = payroll.adjustments.find(
    (a) => a.adjustment_type === "avans" && a.status === "kutilmoqda"
  );

  const run = async (fn: () => Promise<{ ok: boolean; error?: string }>, success: string) => {
    setBusy(true);
    setFeedback(null);
    const res = await fn();
    setBusy(false);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error ?? "Xatolik yuz berdi." });
      return false;
    }
    setFeedback({ type: "success", text: success });
    onUpdated();
    return true;
  };

  const requestAdvance = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await run(
      () =>
        pmsApi("/api/pms/payroll/adjustments", {
          method: "POST",
          body: { type: "avans", amount: reqAmount, reason: reqReason.trim(), month },
        }),
      "Avans so'rovi administratorga yuborildi."
    );
    if (ok) {
      setReqAmount(0);
      setReqReason("");
    }
  };

  const addAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await run(
      () =>
        pmsApi("/api/pms/payroll/adjustments", {
          method: "POST",
          body: { staffId: staff.id, type: adjType, amount: adjAmount, reason: adjReason.trim(), month },
        }),
      adjType === "bonus" ? "Bonus qo'shildi." : "Jarima belgilandi."
    );
    if (ok) {
      setAdjAmount(0);
      setAdjReason("");
    }
  };

  const pay = (type: "oylik" | "avans") =>
    run(
      () =>
        pmsApi("/api/pms/payroll/payout", {
          method: "POST",
          body: { staffId: staff.id, month, type, method, amount: type === "avans" ? advanceAmount : undefined },
        }),
      type === "oylik" ? "Oylik maosh to'landi." : "Avans berildi."
    );

  const decideAdvance = (id: string, action: "approve" | "reject") =>
    run(
      () => pmsApi("/api/pms/payroll/adjustments", { method: "PATCH", body: { id, action, method } }),
      action === "approve" ? "Avans tasdiqlandi va to'landi." : "Avans so'rovi rad etildi."
    );

  const saveRate = () =>
    run(
      () => pmsApi(`/api/pms/staff/${staff.id}`, { method: "PATCH", body: { baseSalary, workDays } }),
      "Stavka va norma saqlandi."
    );

  const lines: { label: string; value: string; color?: string; strong?: boolean }[] = [
    { label: "Asosiy stavka", value: formatSom(staff.base_salary) },
    { label: "Reja ish kunlari", value: `${calc.plannedDays} kun` },
    { label: "Ishlagan kunlar", value: `${calc.workedDays} kun` },
    { label: "Kunlik stavka", value: formatSom(calc.dailyRate) },
    { label: "Hisoblangan asosiy summa", value: formatSom(calc.earnedBase), strong: true },
    { label: "Bonuslar", value: `+${formatSom(calc.bonusTotal)}`, color: "var(--success-text)" },
    { label: "Jarimalar", value: `-${formatSom(calc.fineTotal)}`, color: "var(--danger-text)" },
    { label: "Olingan avanslar", value: `-${formatSom(calc.advanceTotal)}`, color: "var(--warning-text)" },
  ];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1.1fr_1fr] gap-3">
      <div className="pms-panel p-4 flex flex-col gap-3 print:shadow-none">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-[13.5px] font-bold" style={{ color: "var(--text-0)" }}>
              Hisob-varaqa · {periodMonthLabel(month)}
            </h3>
            <p className="text-[11px] mt-0.5" style={{ color: "var(--text-3)" }}>
              {staff.full_name} · @{staff.login}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <StatusPill
              label={payroll.isPaid ? "Oylik to'langan" : "Kutilmoqda"}
              tone={payroll.isPaid ? "success" : "warning"}
              compact
            />
            <button
              type="button"
              onClick={() =>
                printPayslip({
                  title: `Hisob-varaqa · ${periodMonthLabel(month)}`,
                  subtitle: `${staff.full_name} · @${staff.login}`,
                  status: payroll.isPaid ? "Oylik to'langan" : "Kutilmoqda",
                  lines: lines.map((l) => ({ label: l.label, value: l.value, strong: l.strong })),
                  totalLabel: "Taxminiy sof oylik",
                  totalValue: formatSom(calc.netSalary),
                  notesTitle: "Qaydlar va to'lovlar",
                  notes: [
                    ...payroll.adjustments.map((a) => ({
                      label: `${ADJ_LABEL[a.adjustment_type]} · ${a.reason}`,
                      value: `${a.adjustment_type === "bonus" ? "+" : "-"}${formatSom(a.amount)}`,
                    })),
                    ...payroll.payouts.map((p) => ({
                      label: `To'landi: ${p.payout_type === "oylik" ? "Oylik" : "Avans"} · ${formatUzDate(p.created_at)}`,
                      value: formatSom(p.amount),
                    })),
                  ],
                })
              }
              className="w-7 h-7 rounded-[6px] border flex items-center justify-center cursor-pointer"
              style={{ background: "var(--bg-control)", borderColor: "var(--border-1)", color: "var(--text-2)" }}
              aria-label="Hisob-varaqani chop etish"
              title="Chop etish / PDF"
            >
              <Printer size={14} />
            </button>
          </div>
        </div>
        <dl className="flex flex-col text-[12px]">
          {lines.map((l) => (
            <div
              key={l.label}
              className="flex items-center justify-between py-1.5 border-b"
              style={{ borderColor: "var(--border-1)" }}
            >
              <dt style={{ color: "var(--text-2)" }}>{l.label}</dt>
              <dd
                className={l.strong ? "font-semibold" : ""}
                style={{ color: l.color ?? "var(--text-0)" }}
              >
                {l.value}
              </dd>
            </div>
          ))}
          <div className="flex items-center justify-between pt-2.5 text-[14px] font-bold" style={{ color: "var(--text-0)" }}>
            <dt>Taxminiy sof oylik</dt>
            <dd>{formatSom(calc.netSalary)}</dd>
          </div>
        </dl>

        <div className="flex flex-col gap-1.5">
          <span className="text-[10px] font-semibold uppercase tracking-[0.06em]" style={{ color: "var(--text-3)" }}>
            Qaydlar ({payroll.adjustments.length}) va to&apos;lovlar ({payroll.payouts.length})
          </span>
          {payroll.adjustments.length + payroll.payouts.length === 0 ? (
            <div className="py-4 text-center text-[11.5px]" style={{ color: "var(--text-3)" }}>
              Bu oy uchun qaydlar yo&apos;q.
            </div>
          ) : (
            <div className="flex flex-col gap-1 max-h-[240px] overflow-y-auto">
              {payroll.adjustments.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between gap-2 p-2 rounded-[6px] border text-[11px]"
                  style={{ background: "var(--bg-card-inner)", borderColor: "var(--border-1)" }}
                >
                  <span className="truncate" style={{ color: "var(--text-2)" }}>
                    {ADJ_LABEL[a.adjustment_type]} · {a.reason}
                    {a.status !== "tasdiqlangan"
                      ? ` (${a.status === "kutilmoqda" ? "kutilmoqda" : "rad etilgan"})`
                      : ""}
                  </span>
                  <span
                    className="shrink-0 font-semibold"
                    style={{
                      color:
                        a.adjustment_type === "bonus"
                          ? "var(--success-text)"
                          : a.adjustment_type === "avans"
                          ? "var(--warning-text)"
                          : "var(--danger-text)",
                    }}
                  >
                    {a.adjustment_type === "bonus" ? "+" : "-"}
                    {formatSom(a.amount)}
                  </span>
                </div>
              ))}
              {payroll.payouts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 p-2 rounded-[6px] border text-[11px]"
                  style={{ background: "var(--bg-card-inner)", borderColor: "var(--success-line)" }}
                >
                  <span style={{ color: "var(--text-2)" }}>
                    Kassadan to&apos;landi: {p.payout_type === "oylik" ? "Oylik" : "Avans"} · {formatUzDate(p.created_at)}
                  </span>
                  <span className="font-semibold" style={{ color: "var(--text-0)" }}>
                    {formatSom(p.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <FeedbackBanner feedback={feedback} />

        {isSelf && !viewerIsAdmin && (
          <form onSubmit={requestAdvance} className="pms-panel p-4 flex flex-col gap-2.5">
            <h3 className="text-[13.5px] font-bold" style={{ color: "var(--text-0)" }}>
              Avans so&apos;rash
            </h3>
            {pendingAdvance ? (
              <div className="text-[12px]" style={{ color: "var(--text-2)" }}>
                {formatSom(pendingAdvance.amount)} miqdoridagi so&apos;rovingiz ko&apos;rib chiqilmoqda.
              </div>
            ) : (
              <>
                <input
                  type="text"
                  inputMode="numeric"
                  value={reqAmount > 0 ? formatSom(reqAmount, false) : ""}
                  onChange={(e) => setReqAmount(sanitizePositiveAmount(e.target.value, 12))}
                  placeholder="Summa (so'm)"
                  className="pms-input w-full"
                  required
                />
                <textarea
                  value={reqReason}
                  maxLength={300}
                  rows={2}
                  onChange={(e) => setReqReason(e.target.value)}
                  placeholder="Sabab (kamida 3 belgi)"
                  className="pms-input w-full resize-none"
                  required
                />
                <button
                  type="submit"
                  disabled={busy || reqAmount <= 0}
                  className="btn-primary-gradient self-end py-2 px-4 rounded-[6px] text-[12px] font-semibold cursor-pointer disabled:opacity-60"
                >
                  So&apos;rov yuborish
                </button>
              </>
            )}
          </form>
        )}

        {viewerIsAdmin && (
          <>
            <div className="pms-panel p-4 flex flex-col gap-2.5">
              <h3 className="text-[13.5px] font-bold" style={{ color: "var(--text-0)" }}>
                To&apos;lovlar
              </h3>
              <div className="flex items-center gap-1.5">
                {(["karta", "naqd"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={method === m}
                    onClick={() => setMethod(m)}
                    className="px-3 py-1.5 rounded-[5px] border text-[11px] cursor-pointer"
                    style={{
                      background: method === m ? "var(--primary-subtle)" : "var(--bg-control)",
                      borderColor: method === m ? "var(--primary-border)" : "var(--border-1)",
                      color: method === m ? "var(--text-0)" : "var(--text-2)",
                    }}
                  >
                    {m === "karta" ? "Karta orqali" : "Naqd kassa"}
                  </button>
                ))}
              </div>

              {pendingAdvance && (
                <div
                  className="rounded-[7px] border p-2.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px]"
                  style={{ background: "var(--warning-tint)", borderColor: "var(--warning-line)" }}
                >
                  <span style={{ color: "var(--warning-text)" }}>
                    Avans so&apos;rovi: {formatSom(pendingAdvance.amount)} · {pendingAdvance.reason}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => decideAdvance(pendingAdvance.id, "reject")}
                      className="px-2 py-1 rounded-[5px] text-[10.5px] font-semibold cursor-pointer"
                      style={{ background: "var(--danger-tint)", color: "var(--danger-text)" }}
                    >
                      Rad etish
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => decideAdvance(pendingAdvance.id, "approve")}
                      className="px-2 py-1 rounded-[5px] text-[10.5px] font-semibold cursor-pointer"
                      style={{ background: "var(--success-tint)", color: "var(--success-text)" }}
                    >
                      Tasdiqlash va to&apos;lash
                    </button>
                  </div>
                </div>
              )}

              {!payroll.isPaid && advanceCeiling > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={advanceAmount > 0 ? formatSom(advanceAmount, false) : ""}
                    onChange={(e) =>
                      setAdvanceAmount(Math.min(advanceCeiling, sanitizePositiveAmount(e.target.value, 12)))
                    }
                    placeholder={`Avans (max ${formatSom(advanceCeiling, false)})`}
                    className="pms-input flex-1 min-w-[140px]"
                    aria-label="Avans summasi"
                  />
                  <button
                    type="button"
                    disabled={busy || advanceAmount <= 0}
                    onClick={async () => {
                      if (await pay("avans")) setAdvanceAmount(0);
                    }}
                    className="px-3 py-2 rounded-[6px] border text-[11.5px] font-semibold cursor-pointer disabled:opacity-50"
                    style={{ background: "var(--warning-tint)", borderColor: "var(--warning-line)", color: "var(--warning-text)" }}
                  >
                    Avans berish
                  </button>
                </div>
              )}

              <button
                type="button"
                disabled={busy || payroll.isPaid || calc.netSalary <= 0}
                onClick={() => pay("oylik")}
                className="btn-primary-gradient py-2 px-4 rounded-[6px] text-[12px] font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {payroll.isPaid
                  ? "Bu oy oyligi to'langan"
                  : `Oylikni to'lash (${formatSom(calc.netSalary)})`}
              </button>
            </div>

            <form onSubmit={addAdjustment} className="pms-panel p-4 flex flex-col gap-2.5">
              <h3 className="text-[13.5px] font-bold" style={{ color: "var(--text-0)" }}>
                Bonus yoki jarima
              </h3>
              <div className="grid grid-cols-2 gap-1">
                {(["bonus", "jarima"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={adjType === t}
                    onClick={() => setAdjType(t)}
                    className="px-2 py-1.5 rounded-[6px] border text-[11px] cursor-pointer"
                    style={{
                      background: adjType === t ? (t === "bonus" ? "var(--success-tint)" : "var(--danger-tint)") : "var(--bg-control)",
                      borderColor: adjType === t ? (t === "bonus" ? "var(--success-line)" : "var(--danger-line)") : "var(--border-1)",
                      color: adjType === t ? (t === "bonus" ? "var(--success-text)" : "var(--danger-text)") : "var(--text-2)",
                      fontWeight: adjType === t ? 600 : 500,
                    }}
                  >
                    {t === "bonus" ? "Bonus (+)" : "Jarima (-)"}
                  </button>
                ))}
              </div>
              <input
                type="text"
                inputMode="numeric"
                value={adjAmount > 0 ? formatSom(adjAmount, false) : ""}
                onChange={(e) => setAdjAmount(sanitizePositiveAmount(e.target.value, 12))}
                placeholder="Summa (so'm)"
                className="pms-input w-full"
                required
              />
              <input
                type="text"
                value={adjReason}
                maxLength={300}
                onChange={(e) => setAdjReason(e.target.value)}
                placeholder="Sabab"
                className="pms-input w-full"
                required
              />
              <button
                type="submit"
                disabled={busy || adjAmount <= 0}
                className="self-end py-2 px-4 rounded-[6px] border text-[12px] font-semibold cursor-pointer disabled:opacity-60"
                style={{ background: "var(--bg-control)", borderColor: "var(--border-2)", color: "var(--text-0)" }}
              >
                Saqlash
              </button>
            </form>

            <div className="pms-panel p-4 flex flex-col gap-2.5">
              <h3 className="text-[13.5px] font-bold" style={{ color: "var(--text-0)" }}>
                Bazaviy stavka va oylik norma
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  value={baseSalary > 0 ? formatSom(baseSalary, false) : ""}
                  onChange={(e) => setBaseSalary(sanitizePositiveAmount(e.target.value, 12))}
                  className="pms-input w-full"
                  aria-label="Bazaviy stavka"
                />
                <label className="flex items-center gap-1.5 text-[11px]" style={{ color: "var(--text-3)" }}>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={workDays}
                    onChange={(e) => setWorkDays(Math.min(31, Math.max(1, Number(e.target.value) || 1)))}
                    className="pms-input w-16"
                    aria-label="Oylik ish kunlari normasi"
                  />
                  kun/oy
                </label>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={saveRate}
                className="self-end py-2 px-4 rounded-[6px] border text-[12px] font-semibold cursor-pointer disabled:opacity-60"
                style={{ background: "var(--bg-control)", borderColor: "var(--border-2)", color: "var(--text-0)" }}
              >
                Yangilash
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
