"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { CalendarCheck, Inbox, ShieldAlert, Wallet } from "lucide-react";
import { SlideOverDrawer } from "@/components/ui/SlideOverDrawer";
import { AppShell } from "@/components/shell/AppShell";
import { useActiveRole } from "@/components/shell/RoleContext";
import { KpiCard } from "@/components/ui/KpiCard";
import { StatusPill } from "@/components/ui/StatusPill";
import { formatSom, formatUzDate } from "@/lib/format";
import { pmsApi } from "@/lib/pmsApi";
import { currentPeriodMonth, periodMonthLabel, type PayrollComputation } from "@/lib/payroll";
import {
  ROLE_LABELS,
  type PaymentMethod,
  type StaffAttendanceItem,
  type StaffLeaveRequestItem,
  type StaffMember,
} from "@/types/pms";
import type { PayrollAdjustmentRecord } from "./AdjustmentDrawer";
import {
  PayrollTablePanel,
  type RoleFilterValue,
  type StaffPayrollRow,
} from "./PayrollTablePanel";

const AdjustmentDrawer = dynamic(
  () => import("./AdjustmentDrawer").then((m) => m.AdjustmentDrawer),
  { ssr: false }
);
const PayslipModal = dynamic(
  () => import("./PayslipModal").then((m) => m.PayslipModal),
  { ssr: false }
);
const DailyAttendancePanel = dynamic(
  () => import("./DailyAttendancePanel").then((m) => m.DailyAttendancePanel),
  { ssr: false }
);
const MonthlyAttendanceCalendar = dynamic(
  () =>
    import("@/components/profil/MonthlyAttendanceCalendar").then(
      (m) => m.MonthlyAttendanceCalendar
    ),
  { ssr: false }
);

interface ApiPayrollRow {
  staff: StaffMember;
  calc: PayrollComputation;
  adjustments: PayrollAdjustmentRecord[];
  payouts: StaffPayrollRow["payouts"];
  isPaid: boolean;
}

interface PendingAdvance {
  id: string;
  staff_id: string;
  amount: number;
  reason: string;
  period_month: string;
  created_at: string;
}

interface PayrollResponse {
  month: string;
  isAdmin: boolean;
  rows: ApiPayrollRow[];
  pendingAdvanceRequests: PendingAdvance[];
  pendingLeaveRequests: StaffLeaveRequestItem[];
}

type BoardTab = "hisob" | "davomat" | "sorovlar";

const LEAVE_LABELS: Record<string, string> = {
  tatil: "Ta'til",
  kasallik: "Kasallik",
  shaxsiy: "Shaxsiy sabab",
};

function toRow(r: ApiPayrollRow): StaffPayrollRow {
  return {
    staff: r.staff,
    calc: r.calc,
    adjustments: r.adjustments,
    payouts: r.payouts,
    isPaid: r.isPaid,
    bonusTotal: r.calc.bonusTotal,
    fineTotal: r.calc.fineTotal,
    netSalary: r.calc.netSalary,
    adjustmentsCount: r.adjustments.length,
  };
}

export function MaoshlarBoard() {
  const { user } = useActiveRole();
  const isAdmin = user.role === "administrator";

  const [tab, setTab] = useState<BoardTab>("hisob");
  const [adjustDrawer, setAdjustDrawer] = useState(false);
  const [periodMonth, setPeriodMonth] = useState(() => currentPeriodMonth());
  const [roleFilter, setRoleFilter] = useState<RoleFilterValue>("barchasi");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);
  const [payslipStaffId, setPayslipStaffId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<StaffPayrollRow[]>([]);
  const [pendingAdvances, setPendingAdvances] = useState<PendingAdvance[]>([]);
  const [pendingLeaves, setPendingLeaves] = useState<StaffLeaveRequestItem[]>([]);
  const [advanceMethods, setAdvanceMethods] = useState<Record<string, "naqd" | "karta">>({});
  const [myAttendance, setMyAttendance] = useState<StaffAttendanceItem[]>([]);
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const res = await pmsApi<PayrollResponse>(`/api/pms/payroll?month=${periodMonth}`);
    if (res.ok) {
      setRows(res.data.rows.map(toRow));
      setPendingAdvances(res.data.pendingAdvanceRequests ?? []);
      setPendingLeaves(res.data.pendingLeaveRequests ?? []);
    } else {
      setFeedback({ type: "error", text: res.error });
    }
    if (!isAdmin && user.id !== "loading") {
      const att = await pmsApi<{ records: StaffAttendanceItem[] }>(
        `/api/pms/attendance?staffId=${user.id}&month=${periodMonth}`
      );
      if (att.ok) setMyAttendance(att.data.records);
    }
    setLoading(false);
  }, [periodMonth, isAdmin, user.id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const staffNameById = useMemo(
    () => new Map(rows.map((r) => [r.staff.id, r.staff.full_name])),
    [rows]
  );

  const roleCounts = useMemo<Record<RoleFilterValue, number>>(
    () => ({
      barchasi: rows.length,
      administrator: rows.filter((r) => r.staff.role === "administrator").length,
      resepsionist: rows.filter((r) => r.staff.role === "resepsionist").length,
      xona_xizmatchisi: rows.filter((r) => r.staff.role === "xona_xizmatchisi").length,
      xizmat_xodimi: rows.filter((r) => r.staff.role === "xizmat_xodimi").length,
    }),
    [rows]
  );

  const visibleRows = useMemo(() => {
    const byRole =
      !isAdmin || roleFilter === "barchasi"
        ? rows
        : rows.filter((r) => r.staff.role === roleFilter);
    const q = searchQuery.trim().toLowerCase();
    if (!q) return byRole;
    return byRole.filter(
      (r) =>
        r.staff.full_name.toLowerCase().includes(q) ||
        r.staff.login.toLowerCase().includes(q) ||
        ROLE_LABELS[r.staff.role].toLowerCase().includes(q)
    );
  }, [rows, isAdmin, roleFilter, searchQuery]);

  useEffect(() => {
    if (visibleRows.length === 0) {
      setSelectedStaffId(null);
      return;
    }
    if (selectedStaffId && visibleRows.some((r) => r.staff.id === selectedStaffId)) return;
    setSelectedStaffId(visibleRows[0].staff.id);
  }, [visibleRows, selectedStaffId]);

  const kpis = useMemo(() => {
    const totalFund = rows.reduce((acc, r) => acc + r.calc.netSalary, 0);
    const paidSum = rows
      .flatMap((r) => r.payouts.filter((p) => p.payout_type === "oylik"))
      .reduce((acc, p) => acc + p.amount, 0);
    const pendingSum = rows
      .filter((r) => !r.isPaid)
      .reduce((acc, r) => acc + r.calc.netSalary, 0);
    const totalAdvance = rows.reduce((acc, r) => acc + r.calc.advanceTotal, 0);
    const worked = rows.reduce((acc, r) => acc + r.calc.workedDays, 0);
    const planned = rows.reduce((acc, r) => acc + r.calc.plannedDays, 0);
    return { totalFund, paidSum, pendingSum, totalAdvance, worked, planned };
  }, [rows]);

  const selectedRow = useMemo(
    () => rows.find((r) => r.staff.id === selectedStaffId) ?? null,
    [rows, selectedStaffId]
  );
  const payslipRow = useMemo(
    () => rows.find((r) => r.staff.id === payslipStaffId) ?? null,
    [rows, payslipStaffId]
  );

  const handleSubmitAdjustment = async (payload: {
    staffId: string;
    adjustmentType: "bonus" | "jarima";
    amount: number;
    reason: string;
    notifyStaff: boolean;
  }): Promise<boolean> => {
    const res = await pmsApi("/api/pms/payroll/adjustments", {
      method: "POST",
      body: {
        staffId: payload.staffId,
        type: payload.adjustmentType,
        amount: payload.amount,
        reason: payload.reason,
        notifyStaff: payload.notifyStaff,
        month: periodMonth,
      },
    });
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return false;
    }
    await loadData();
    return true;
  };

  const handleMarkPaid = async (
    row: StaffPayrollRow,
    method: Exclude<PaymentMethod, "aralash">
  ) => {
    setFeedback(null);
    const res = await pmsApi<{ amount: number }>("/api/pms/payroll/payout", {
      method: "POST",
      body: { staffId: row.staff.id, month: periodMonth, type: "oylik", method },
    });
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    setFeedback({
      type: "success",
      text: `${row.staff.full_name}: ${formatSom(res.data.amount)} oylik to'landi.`,
    });
    await loadData();
  };

  const handlePayAdvance = async (
    row: StaffPayrollRow,
    amount: number,
    method: Exclude<PaymentMethod, "aralash">
  ) => {
    setFeedback(null);
    const res = await pmsApi("/api/pms/payroll/payout", {
      method: "POST",
      body: { staffId: row.staff.id, month: periodMonth, type: "avans", method, amount },
    });
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    setFeedback({ type: "success", text: `${row.staff.full_name}: ${formatSom(amount)} avans berildi.` });
    await loadData();
  };

  const handleAdvanceDecision = async (req: PendingAdvance, action: "approve" | "reject") => {
    setBusy(true);
    setFeedback(null);
    const res = await pmsApi("/api/pms/payroll/adjustments", {
      method: "PATCH",
      body: { id: req.id, action, method: advanceMethods[req.id] ?? "naqd" },
    });
    setBusy(false);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    setFeedback({
      type: "success",
      text: action === "approve" ? "Avans tasdiqlandi va kassadan to'landi." : "Avans so'rovi rad etildi.",
    });
    await loadData();
  };

  const handleLeaveDecision = async (req: StaffLeaveRequestItem, action: "approve" | "reject") => {
    setBusy(true);
    setFeedback(null);
    const res = await pmsApi<{ attendanceDays: number }>("/api/pms/leave-requests", {
      method: "PATCH",
      body: { id: req.id, action },
    });
    setBusy(false);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    setFeedback({
      type: "success",
      text:
        action === "approve"
          ? `So'rov tasdiqlandi: ${res.data.attendanceDays} kun davomatga yozildi.`
          : "So'rov rad etildi.",
    });
    await loadData();
  };

  const handleExport = async () => {
    const { exportToXlsx } = await import("@/lib/excelExport");
    const headers = [
      "Xodim",
      "Rol",
      "Stavka (so'm)",
      "Reja kunlar",
      "Ishlagan kunlar",
      "Hisoblangan (so'm)",
      "Bonuslar (so'm)",
      "Jarimalar (so'm)",
      "Avanslar (so'm)",
      "Sof maosh (so'm)",
      "Holat",
    ];
    const data = visibleRows.map((r) => [
      r.staff.full_name,
      ROLE_LABELS[r.staff.role],
      r.staff.base_salary,
      r.calc.plannedDays,
      r.calc.workedDays,
      r.calc.earnedBase,
      r.calc.bonusTotal,
      r.calc.fineTotal,
      r.calc.advanceTotal,
      r.calc.netSalary,
      r.isPaid ? "To'langan" : "Kutilmoqda",
    ]);
    exportToXlsx(`hotelx-maoshlar-${periodMonth}.xlsx`, [
      { name: "Maoshlar", headers, rows: data },
    ]);
  };

  const pendingCount = pendingAdvances.length + pendingLeaves.length;
  const myRow = !isAdmin ? rows[0] ?? null : null;

  return (
    <AppShell
      title="Davomat va Maoshlar"
      searchPlaceholder="Xodim ismi, login, rol..."
      onSearchChange={setSearchQuery}
    >
      <div className="flex flex-col gap-4">
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 [&>*:last-child]:sm:col-span-2 lg:[&>*:last-child]:col-span-1 gap-3">
          <KpiCard
            label={isAdmin ? "Jami Oylik Fondi" : "Mening Sof Maoshim"}
            value={formatSom(kpis.totalFund)}
            sub={periodMonthLabel(periodMonth)}
          />
          <KpiCard label="To'langan Oylik" value={formatSom(kpis.paidSum)} dot="success" />
          <KpiCard label="To'lanishi Kutilmoqda" value={formatSom(kpis.pendingSum)} dot="warning" />
          <KpiCard label="Berilgan Avanslar" value={formatSom(kpis.totalAdvance)} dot="info" />
          <KpiCard
            label="Ishlangan Kunlar"
            value={`${kpis.worked} / ${kpis.planned}`}
            dot="success"
            sub="Davomat bo'yicha"
          />
        </section>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2" role="tablist">
            {(
              [
                { key: "hisob", label: isAdmin ? "Oylik hisob" : "Mening hisobim", icon: Wallet, show: true },
                { key: "davomat", label: "Kunlik davomat", icon: CalendarCheck, show: isAdmin },
                {
                  key: "sorovlar",
                  label: `So'rovlar (${pendingCount})`,
                  icon: Inbox,
                  show: isAdmin,
                },
              ] as const
            )
              .filter((t) => t.show)
              .map((t) => {
                const active = tab === t.key;
                const Icon = t.icon;
                return (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(t.key)}
                    className="px-3.5 py-2 rounded-[7px] text-[12px] font-semibold border flex items-center gap-2 cursor-pointer"
                    style={{
                      background: active ? "var(--primary-subtle)" : "var(--bg-surface)",
                      borderColor: active ? "var(--primary-border)" : "var(--border-1)",
                      color: active ? "var(--text-0)" : "var(--text-2)",
                    }}
                  >
                    <Icon size={14} />
                    <span>{t.label}</span>
                  </button>
                );
              })}
          </div>
          {isAdmin && tab === "hisob" && (
            <button
              type="button"
              onClick={() => setAdjustDrawer(true)}
              className="btn-primary-gradient py-2 px-4 rounded-[6px] text-[12px] font-semibold cursor-pointer transition-all active:scale-[0.98]"
            >
              Bonus yoki jarima
            </button>
          )}
        </div>

        {feedback && (
          <div
            className="text-[11.5px] px-3.5 py-2 rounded-[7px] border"
            role="status"
            style={{
              background: feedback.type === "error" ? "var(--danger-tint)" : "var(--success-tint)",
              borderColor: feedback.type === "error" ? "var(--danger)" : "var(--success)",
              color: feedback.type === "error" ? "var(--danger-text)" : "var(--success-text)",
            }}
          >
            {feedback.text}
          </div>
        )}

        {tab === "davomat" && isAdmin ? (
          <DailyAttendancePanel onSaved={loadData} />
        ) : tab === "sorovlar" && isAdmin ? (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
            <div className="pms-panel p-4 flex flex-col gap-2.5">
              <h2 className="text-[14px] font-bold" style={{ color: "var(--text-0)" }}>
                Avans so&apos;rovlari ({pendingAdvances.length})
              </h2>
              {pendingAdvances.length === 0 ? (
                <div className="py-8 text-center text-[12px]" style={{ color: "var(--text-3)" }}>
                  Kutilayotgan avans so&apos;rovlari yo&apos;q.
                </div>
              ) : (
                pendingAdvances.map((req) => (
                  <div
                    key={req.id}
                    className="rounded-[8px] border p-3 flex flex-col gap-2 text-[12px]"
                    style={{ background: "var(--bg-card-inner)", borderColor: "var(--border-1)" }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link
                        href={`/profil/${req.staff_id}`}
                        className="font-semibold hover:underline"
                        style={{ color: "var(--text-0)" }}
                      >
                        {staffNameById.get(req.staff_id) ?? "Xodim"}
                      </Link>
                      <strong style={{ color: "var(--warning-text)" }}>{formatSom(req.amount)}</strong>
                    </div>
                    <div style={{ color: "var(--text-2)" }}>{req.reason}</div>
                    <div className="text-[10.5px]" style={{ color: "var(--text-3)" }}>
                      {periodMonthLabel(req.period_month)} · {formatUzDate(req.created_at)}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(["naqd", "karta"] as const).map((m) => {
                        const active = (advanceMethods[req.id] ?? "naqd") === m;
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setAdvanceMethods((prev) => ({ ...prev, [req.id]: m }))}
                            className="px-2.5 py-1 rounded-[5px] border text-[11px] cursor-pointer"
                            style={{
                              background: active ? "var(--primary-subtle)" : "var(--bg-control)",
                              borderColor: active ? "var(--primary-border)" : "var(--border-1)",
                              color: active ? "var(--text-0)" : "var(--text-2)",
                            }}
                          >
                            {m === "naqd" ? "Naqd" : "Karta"}
                          </button>
                        );
                      })}
                      <span className="flex-1" />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleAdvanceDecision(req, "reject")}
                        className="px-2.5 py-1 rounded-[5px] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        style={{ background: "var(--danger-tint)", color: "var(--danger-text)" }}
                      >
                        Rad etish
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleAdvanceDecision(req, "approve")}
                        className="px-2.5 py-1 rounded-[5px] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        style={{ background: "var(--success-tint)", color: "var(--success-text)" }}
                      >
                        Tasdiqlash va to&apos;lash
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="pms-panel p-4 flex flex-col gap-2.5">
              <h2 className="text-[14px] font-bold" style={{ color: "var(--text-0)" }}>
                Ta&apos;til va ruxsat so&apos;rovlari ({pendingLeaves.length})
              </h2>
              {pendingLeaves.length === 0 ? (
                <div className="py-8 text-center text-[12px]" style={{ color: "var(--text-3)" }}>
                  Kutilayotgan so&apos;rovlar yo&apos;q.
                </div>
              ) : (
                pendingLeaves.map((req) => (
                  <div
                    key={req.id}
                    className="rounded-[8px] border p-3 flex flex-col gap-2 text-[12px]"
                    style={{ background: "var(--bg-card-inner)", borderColor: "var(--border-1)" }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link
                        href={`/profil/${req.staff_id}`}
                        className="font-semibold hover:underline"
                        style={{ color: "var(--text-0)" }}
                      >
                        {staffNameById.get(req.staff_id) ?? "Xodim"}
                      </Link>
                      <StatusPill label={LEAVE_LABELS[req.leave_type] ?? req.leave_type} tone="info" compact />
                    </div>
                    <div style={{ color: "var(--text-1)" }}>
                      {req.start_date} — {req.end_date}
                    </div>
                    <div style={{ color: "var(--text-2)" }}>{req.reason}</div>
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleLeaveDecision(req, "reject")}
                        className="px-2.5 py-1 rounded-[5px] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        style={{ background: "var(--danger-tint)", color: "var(--danger-text)" }}
                      >
                        Rad etish
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleLeaveDecision(req, "approve")}
                        className="px-2.5 py-1 rounded-[5px] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        style={{ background: "var(--success-tint)", color: "var(--success-text)" }}
                      >
                        Tasdiqlash
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : loading ? (
          <div className="pms-panel p-8 text-center text-[12px]" style={{ color: "var(--text-3)" }}>
            Maosh va davomat ma&apos;lumotlari yuklanmoqda...
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <PayrollTablePanel
              rows={visibleRows}
              allRowsCount={rows.length}
              roleCounts={roleCounts}
              roleFilter={roleFilter}
              onRoleFilterChange={setRoleFilter}
              periodMonth={periodMonth}
              onPeriodMonthChange={setPeriodMonth}
              selectedStaffId={selectedStaffId}
              onSelectStaff={(id) => {
                setSelectedStaffId(id);
                if (isAdmin) setAdjustDrawer(true);
              }}
              onOpenPayslip={setPayslipStaffId}
              onExportCsv={handleExport}
              isAdmin={isAdmin}
              currentUserId={user.id}
            />

            {!isAdmin && myRow && (
              <div className="pms-panel p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-[14px] font-bold" style={{ color: "var(--text-0)" }}>
                      Mening davomatim
                    </h2>
                    <p className="text-[11px] mt-0.5" style={{ color: "var(--text-3)" }}>
                      Davomatni administrator belgilaydi. Ta&apos;til yoki avans so&apos;rovini profilingizdan yuboring.
                    </p>
                  </div>
                  <Link
                    href="/profil"
                    className="px-3 py-1.5 rounded-[6px] border text-[11.5px] font-semibold"
                    style={{ background: "var(--bg-control)", borderColor: "var(--border-1)", color: "var(--text-1)" }}
                  >
                    Mening profilim
                  </Link>
                </div>
                <div className="max-w-[460px]">
                  <MonthlyAttendanceCalendar
                    staffId={myRow.staff.id}
                    month={periodMonth}
                    records={myAttendance}
                    canEdit={false}
                    onMonthChange={setPeriodMonth}
                    onChanged={loadData}
                  />
                </div>
              </div>
            )}

            {isAdmin && (
              <SlideOverDrawer
                open={adjustDrawer}
                onClose={() => setAdjustDrawer(false)}
                title="Bonus va jarima"
                width="md"
              >
                <AdjustmentDrawer
                  isAdmin={isAdmin}
                  staffList={rows.map((r) => r.staff)}
                  selectedStaffId={selectedStaffId}
                  onSelectStaff={setSelectedStaffId}
                  selectedRow={selectedRow}
                  selectedAdjustments={selectedRow?.adjustments ?? []}
                  onSubmitAdjustment={handleSubmitAdjustment}
                />
              </SlideOverDrawer>
            )}
          </div>
        )}
      </div>

      {payslipRow && (
        <PayslipModal
          row={payslipRow}
          adjustments={payslipRow.adjustments}
          periodMonth={periodMonth}
          isAdmin={isAdmin}
          onClose={() => setPayslipStaffId(null)}
          onMarkPaid={handleMarkPaid}
          onPayAdvance={handlePayAdvance}
        />
      )}

      {!isAdmin && rows.length === 0 && !loading && (
        <div className="pms-panel p-6 mt-4 flex items-center gap-3">
          <ShieldAlert size={20} style={{ color: "var(--warning)" }} />
          <div className="text-[12px]" style={{ color: "var(--text-2)" }}>
            Sizning maosh ma&apos;lumotlaringiz topilmadi. Administratorga murojaat qiling.
          </div>
        </div>
      )}
    </AppShell>
  );
}
