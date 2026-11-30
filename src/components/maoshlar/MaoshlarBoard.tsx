"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { SlideOverDrawer } from "@/components/ui/SlideOverDrawer";
import { AppShell } from "@/components/shell/AppShell";
import { useActiveRole } from "@/components/shell/RoleContext";
import { KpiCard } from "@/components/ui/KpiCard";
import { formatSom } from "@/lib/format";
import { exportToXlsx } from "@/lib/excelExport";
import { supabase } from "@/lib/supabase/client";
import {
  ROLE_LABELS,
  type PaymentMethod,
  type StaffMember,
} from "@/types/pms";
import {
  AdjustmentDrawer,
  type PayrollAdjustmentRecord,
} from "./AdjustmentDrawer";
import {
  PayrollTablePanel,
  type RoleFilterValue,
  type StaffPayrollRow,
} from "./PayrollTablePanel";
import { PayslipModal } from "./PayslipModal";

interface PayoutTagRecord {
  id: string;
  description: string;
  amount: number;
}

export function MaoshlarBoard() {
  const [adjustDrawer, setAdjustDrawer] = useState(false);
  const { user } = useActiveRole();
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [adjustments, setAdjustments] = useState<PayrollAdjustmentRecord[]>([]);
  const [payouts, setPayouts] = useState<PayoutTagRecord[]>([]);
  const [periodMonth, setPeriodMonth] = useState("2026-11");
  const [roleFilter, setRoleFilter] = useState<RoleFilterValue>("barchasi");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);
  const [payslipStaffId, setPayslipStaffId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const isAdmin = user.role === "administrator";
  const isAllowed =
    user.role === "administrator" ||
    user.role === "xona_xizmatchisi" ||
    user.role === "xizmat_xodimi";

  const loadData = useCallback(async () => {
    setLoading(true);
    const [staffRes, adjRes, payRes] = await Promise.all([
      supabase
        .from("staff")
        .select("*")
        .eq("is_active", true)
        .order("role", { ascending: true })
        .order("full_name", { ascending: true }),
      supabase
        .from("payroll_adjustments")
        .select("*")
        .eq("period_month", periodMonth)
        .order("created_at", { ascending: false }),
      supabase
        .from("payments")
        .select("id, description, amount")
        .eq("direction", "chiqim")
        .ilike("description", `%[MAOSH:%:${periodMonth}]%`),
    ]);

    if (staffRes.data) setStaffList(staffRes.data as StaffMember[]);
    if (adjRes.data) setAdjustments(adjRes.data as PayrollAdjustmentRecord[]);
    if (payRes.data) setPayouts(payRes.data as PayoutTagRecord[]);
    setLoading(false);
  }, [periodMonth]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeStaffRecord = useMemo(
    () =>
      staffList.find((s) => s.login === user.login) ??
      staffList.find((s) => s.role === user.role) ??
      null,
    [staffList, user.login, user.role]
  );

  const scopedStaff = useMemo(() => {
    if (isAdmin) return staffList;
    if (!activeStaffRecord) return [];
    return staffList.filter((s) => s.id === activeStaffRecord.id);
  }, [isAdmin, staffList, activeStaffRecord]);

  const allRows = useMemo<StaffPayrollRow[]>(() => {
    return scopedStaff.map((s) => {
      const staffAdj = adjustments.filter((a) => a.staff_id === s.id);
      const bonusTotal = staffAdj
        .filter((a) => a.adjustment_type === "bonus")
        .reduce((acc, a) => acc + a.amount, 0);
      const fineTotal = staffAdj
        .filter((a) => a.adjustment_type === "jarima")
        .reduce((acc, a) => acc + a.amount, 0);
      const netSalary = Math.max(0, s.base_salary + bonusTotal - fineTotal);
      const tag = `[MAOSH:${s.id}:${periodMonth}]`;
      const isPaid = payouts.some((p) => p.description.includes(tag));

      return {
        staff: s,
        bonusTotal,
        fineTotal,
        netSalary,
        isPaid,
        adjustmentsCount: staffAdj.length,
      };
    });
  }, [scopedStaff, adjustments, payouts, periodMonth]);

  const roleCounts = useMemo<Record<RoleFilterValue, number>>(() => {
    return {
      barchasi: allRows.length,
      administrator: allRows.filter((r) => r.staff.role === "administrator")
        .length,
      resepsionist: allRows.filter((r) => r.staff.role === "resepsionist")
        .length,
      xona_xizmatchisi: allRows.filter(
        (r) => r.staff.role === "xona_xizmatchisi"
      ).length,
      xizmat_xodimi: allRows.filter((r) => r.staff.role === "xizmat_xodimi")
        .length,
    };
  }, [allRows]);

  const visibleRows = useMemo(() => {
    const byRole =
      !isAdmin || roleFilter === "barchasi"
        ? allRows
        : allRows.filter((r) => r.staff.role === roleFilter);
    const q = searchQuery.trim().toLowerCase();
    if (!q) return byRole;
    return byRole.filter(
      (r) =>
        r.staff.full_name.toLowerCase().includes(q) ||
        ROLE_LABELS[r.staff.role].toLowerCase().includes(q) ||
        r.staff.shift_label.toLowerCase().includes(q)
    );
  }, [allRows, isAdmin, roleFilter, searchQuery]);

  useEffect(() => {
    if (visibleRows.length === 0) {
      setSelectedStaffId(null);
      return;
    }
    if (
      selectedStaffId &&
      visibleRows.some((r) => r.staff.id === selectedStaffId)
    ) {
      return;
    }
    const preferred =
      visibleRows.find((r) => r.staff.login === "sardor.tech") ??
      visibleRows[0];
    setSelectedStaffId(preferred.staff.id);
  }, [visibleRows, selectedStaffId]);

  const kpis = useMemo(() => {
    const totalFund = allRows.reduce((acc, r) => acc + r.netSalary, 0);
    const paidSum = allRows
      .filter((r) => r.isPaid)
      .reduce((acc, r) => acc + r.netSalary, 0);
    const pendingSum = Math.max(0, totalFund - paidSum);
    const totalBonus = allRows.reduce((acc, r) => acc + r.bonusTotal, 0);
    const totalFines = allRows.reduce((acc, r) => acc + r.fineTotal, 0);
    return { totalFund, paidSum, pendingSum, totalBonus, totalFines };
  }, [allRows]);

  const selectedRow = useMemo(
    () => allRows.find((r) => r.staff.id === selectedStaffId) ?? null,
    [allRows, selectedStaffId]
  );

  const selectedAdjustments = useMemo(
    () =>
      selectedStaffId
        ? adjustments.filter((a) => a.staff_id === selectedStaffId)
        : [],
    [adjustments, selectedStaffId]
  );

  const payslipRow = useMemo(
    () => allRows.find((r) => r.staff.id === payslipStaffId) ?? null,
    [allRows, payslipStaffId]
  );

  const payslipAdjustments = useMemo(
    () =>
      payslipStaffId
        ? adjustments.filter((a) => a.staff_id === payslipStaffId)
        : [],
    [adjustments, payslipStaffId]
  );

  const handleSubmitAdjustment = async (payload: {
    staffId: string;
    adjustmentType: "bonus" | "jarima";
    amount: number;
    reason: string;
    notifyStaff: boolean;
  }): Promise<boolean> => {
    const target = staffList.find((s) => s.id === payload.staffId);
    if (!target) return false;

    const { data, error } = await supabase
      .from("payroll_adjustments")
      .insert({
        staff_id: payload.staffId,
        adjustment_type: payload.adjustmentType,
        amount: payload.amount,
        reason: payload.reason,
        notify_staff: payload.notifyStaff,
        approved_by: activeStaffRecord?.id ?? null,
        period_month: periodMonth,
      })
      .select("*")
      .single();

    if (error) return false;

    if (payload.notifyStaff) {
      await supabase.from("notifications").insert({
        title:
          payload.adjustmentType === "bonus"
            ? `Bonus belgilandi: ${target.full_name}`
            : `Jarima belgilandi: ${target.full_name}`,
        message: `${formatSom(payload.amount)} — ${payload.reason}`,
        category: "maosh",
        target_role: "all",
        priority: "oddiy",
        action_url: "/maoshlar",
      });
    }

    await supabase.from("audit_logs").insert({
      actor_name: user.fullName,
      actor_role: ROLE_LABELS[user.role],
      category: "Maosh",
      action:
        payload.adjustmentType === "bonus"
          ? `${target.full_name} ga bonus qo'shildi`
          : `${target.full_name} ga jarima belgilandi`,
      details: `${formatSom(payload.amount)} · ${payload.reason}`,
    });

    if (data) {
      setAdjustments((prev) => [data as PayrollAdjustmentRecord, ...prev]);
    }
    return true;
  };

  const handleUpdateWorkDays = async (staffId: string, workDays: number) => {
    const target = staffList.find((s) => s.id === staffId);
    const { error } = await supabase
      .from("staff")
      .update({ work_days: workDays })
      .eq("id", staffId);
    if (!error) {
      setStaffList((prev) =>
        prev.map((s) => (s.id === staffId ? { ...s, work_days: workDays } : s))
      );
      await supabase.from("audit_logs").insert({
        actor_name: user.fullName,
        actor_role: ROLE_LABELS[user.role],
        category: "Maosh",
        action: `${target?.full_name ?? ""} ish kunlari yangilandi`,
        details: `${workDays} kun`,
      });
    }
  };

  const handleMarkPaid = async (
    row: StaffPayrollRow,
    method: Exclude<PaymentMethod, "aralash">
  ) => {
    const suffix = `${Date.now().toString().slice(-5)}${Math.floor(
      10 + Math.random() * 89
    )}`;
    const tag = `[MAOSH:${row.staff.id}:${periodMonth}]`;
    const desc = `Maosh (${periodMonth}): ${row.staff.full_name} ${tag}`.slice(
      0,
      300
    );

    const { data, error } = await supabase
      .from("payments")
      .insert({
        tx_code: `PAY-M${suffix}`,
        receipt_code: `CHK-M${suffix}`,
        booking_id: null,
        direction: "chiqim",
        payment_method: method,
        cash_part: method === "naqd" ? row.netSalary : 0,
        card_part: method === "karta" ? row.netSalary : 0,
        amount: row.netSalary,
        description: desc,
        status: "tasdiqlangan",
        created_by: activeStaffRecord?.id ?? null,
      })
      .select("id, description, amount")
      .single();

    if (!error && data) {
      setPayouts((prev) => [...prev, data as PayoutTagRecord]);
      await supabase.from("notifications").insert({
        title: `Oylik maosh to'landi: ${row.staff.full_name}`,
        message: `${periodMonth} davri uchun ${formatSom(row.netSalary)} (${method === "karta" ? "Karta" : "Naqd"}) to'landi.`,
        category: "maosh",
        target_role: "all",
        priority: "oddiy",
        action_url: "/maoshlar",
      });
      await supabase.from("audit_logs").insert({
        actor_name: user.fullName,
        actor_role: ROLE_LABELS[user.role],
        category: "Maosh",
        action: `${row.staff.full_name} oylik maoshi to'landi`,
        details: `${formatSom(row.netSalary)} · ${method}`,
      });
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "Xodim",
      "Rol",
      "Smena",
      "Asosiy Stavka (so'm)",
      "Ish Kuni",
      "Bonuslar (so'm)",
      "Jarimalar (so'm)",
      "Yakuniy Maosh (so'm)",
      "Holat",
    ];
    const rows = visibleRows.map((r) => [
      r.staff.full_name,
      ROLE_LABELS[r.staff.role],
      r.staff.shift_label,
      r.staff.base_salary,
      r.staff.work_days,
      r.bonusTotal,
      r.fineTotal,
      r.netSalary,
      r.isPaid ? "To'langan" : "Kutilmoqda",
    ]);
    exportToXlsx(`hotelx-maoshlar-${periodMonth}.xlsx`, [
      {
        name: "Maoshlar",
        headers,
        rows,
      },
    ]);
  };

  if (!isAllowed) {
    return (
      <AppShell title="Davomat va Maoshlar">
        <div className="pms-panel p-6 flex items-center gap-3">
          <ShieldAlert size={20} style={{ color: "var(--warning)" }} />
          <div>
            <div
              className="text-[14px] font-bold"
              style={{ color: "var(--text-0)" }}
            >
              Kirish cheklangan
            </div>
            <div
              className="text-[12px] mt-0.5"
              style={{ color: "var(--text-2)" }}
            >
              Davomat va Maoshlar bo&apos;limi faqat Administrator hamda xodimlar
              (Xona Xizmatchisi, Xizmat Xodimi) shaxsiy profili uchun ochiq.
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Davomat va Maoshlar"
      searchPlaceholder="Xodim ismi, rol..."
      onSearchChange={setSearchQuery}
    >
      <div className="flex flex-col gap-4">
        {/* 5 KPI Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 [&>*:last-child]:sm:col-span-2 lg:[&>*:last-child]:col-span-1 gap-3">
          <KpiCard
            label={isAdmin ? "Jami Oylik Fondi" : "Yakuniy Maoshim"}
            value={formatSom(kpis.totalFund)}
          />
          <KpiCard
            label="To'langan Summa"
            value={formatSom(kpis.paidSum)}
            dot="success"
          />
          <KpiCard
            label="Kutilayotgan Summa"
            value={formatSom(kpis.pendingSum)}
            dot="warning"
          />
          <KpiCard
            label="Jami Bonuslar"
            value={`+${formatSom(kpis.totalBonus)}`}
            dot="success"
          />
          <KpiCard
            label="Jami Jarimalar"
            value={`-${formatSom(kpis.totalFines)}`}
            dot="danger"
          />
        </section>

        {loading ? (
          <div
            className="pms-panel p-8 text-center text-[12px]"
            style={{ color: "var(--text-3)" }}
          >
            Maosh va davomat ma&apos;lumotlari yuklanmoqda...
          </div>
        ) : (
          <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => setAdjustDrawer(true)}
                className="btn-primary-gradient self-end py-2 px-4 rounded-[6px] text-[12px] font-semibold cursor-pointer transition-all active:scale-[0.98]"
              >
                Bonus yoki jarima
              </button>
            <PayrollTablePanel
              rows={visibleRows}
              allRowsCount={allRows.length}
              roleCounts={roleCounts}
              roleFilter={roleFilter}
              onRoleFilterChange={setRoleFilter}
              periodMonth={periodMonth}
              onPeriodMonthChange={setPeriodMonth}
              selectedStaffId={selectedStaffId}
              onSelectStaff={(id) => {
                setSelectedStaffId(id);
                setAdjustDrawer(true);
              }}
              onOpenPayslip={setPayslipStaffId}
              onExportCsv={handleExportCsv}
              isAdmin={isAdmin}
            />

            <SlideOverDrawer
                open={adjustDrawer}
                onClose={() => setAdjustDrawer(false)}
                title="Xodim maoshi"
                width="md"
              >
                
                <AdjustmentDrawer
              isAdmin={isAdmin}
              staffList={scopedStaff}
              selectedStaffId={selectedStaffId}
              onSelectStaff={setSelectedStaffId}
              selectedRow={selectedRow}
              selectedAdjustments={selectedAdjustments}
              onSubmitAdjustment={handleSubmitAdjustment}
            />
              </SlideOverDrawer>

          </div>
        )}
      </div>

      {payslipRow && (
        <PayslipModal
          row={payslipRow}
          adjustments={payslipAdjustments}
          periodMonth={periodMonth}
          isAdmin={isAdmin}
          onClose={() => setPayslipStaffId(null)}
          onUpdateWorkDays={handleUpdateWorkDays}
          onMarkPaid={handleMarkPaid}
        />
      )}
    </AppShell>
  );
}
