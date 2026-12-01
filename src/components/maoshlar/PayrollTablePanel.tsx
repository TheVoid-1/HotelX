"use client";

import React from "react";
import Link from "next/link";
import { Download } from "lucide-react";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { StatusPill } from "@/components/ui/StatusPill";
import { formatSom } from "@/lib/format";
import { periodMonthOptions, type PayrollComputation } from "@/lib/payroll";
import {
  ROLE_LABELS,
  type PayrollPayoutItem,
  type StaffMember,
  type StaffRole,
} from "@/types/pms";
import type { PayrollAdjustmentRecord } from "./AdjustmentDrawer";

export interface StaffPayrollRow {
  staff: StaffMember;
  calc: PayrollComputation;
  adjustments: PayrollAdjustmentRecord[];
  payouts: Pick<PayrollPayoutItem, "id" | "payout_type" | "amount" | "created_at" | "note">[];
  isPaid: boolean;
  /** Qulaylik uchun calc dan nusxa */
  bonusTotal: number;
  fineTotal: number;
  netSalary: number;
  adjustmentsCount: number;
}

export type RoleFilterValue = StaffRole | "barchasi";

interface PayrollTablePanelProps {
  rows: StaffPayrollRow[];
  allRowsCount: number;
  roleCounts: Record<RoleFilterValue, number>;
  roleFilter: RoleFilterValue;
  onRoleFilterChange: (role: RoleFilterValue) => void;
  periodMonth: string;
  onPeriodMonthChange: (month: string) => void;
  selectedStaffId: string | null;
  onSelectStaff: (staffId: string) => void;
  onOpenPayslip: (staffId: string) => void;
  onExportCsv: () => void;
  isAdmin: boolean;
  /** Joriy foydalanuvchi id si (o'z profiliga havola uchun) */
  currentUserId: string;
}

const ROLE_TABS: { key: RoleFilterValue; label: string }[] = [
  { key: "barchasi", label: "Barchasi" },
  { key: "administrator", label: "Administrator" },
  { key: "resepsionist", label: "Resepsionist" },
  { key: "xona_xizmatchisi", label: "Xona Xizmatchisi" },
  { key: "xizmat_xodimi", label: "Xizmat Xodimi" },
];

export function PayrollTablePanel({
  rows,
  allRowsCount,
  roleCounts,
  roleFilter,
  onRoleFilterChange,
  periodMonth,
  onPeriodMonthChange,
  selectedStaffId,
  onSelectStaff,
  onOpenPayslip,
  onExportCsv,
  isAdmin,
  currentUserId,
}: PayrollTablePanelProps) {
  const periodOptions = React.useMemo(() => periodMonthOptions(12), []);

  return (
    <div className="pms-panel p-4 flex flex-col gap-3 min-h-0 min-w-0">
      <div
        className="flex flex-col gap-3 pb-3 border-b"
        style={{ borderColor: "var(--border-1)" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[14.5px] font-bold" style={{ color: "var(--text-0)" }}>
              {isAdmin ? "Oylik Maosh Hisob-kitobi" : "Mening Oylik Hisobim"}
            </h2>
            <p className="text-[11px] mt-0.5" style={{ color: "var(--text-3)" }}>
              Hisoblangan = (stavka / reja kunlar) × ishlagan kunlar · Sof = hisoblangan + bonus − jarima − avans
            </p>
          </div>

          <CustomSelect
            value={periodMonth}
            onChange={onPeriodMonthChange}
            options={periodOptions}
            ariaLabel="Hisob davri"
            triggerClassName="py-1.5 px-2.5 text-[11px]"
          />
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-1.5">
            {ROLE_TABS.map((tab) => {
              const active = roleFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => onRoleFilterChange(tab.key)}
                  className="px-2.5 py-1 rounded-[6px] text-[10.5px] border transition-colors cursor-pointer"
                  style={{
                    background: active ? "var(--primary-subtle)" : "var(--bg-control)",
                    borderColor: active ? "var(--primary-border)" : "var(--border-1)",
                    color: active ? "var(--text-0)" : "var(--text-2)",
                    fontWeight: active ? 600 : 500,
                  }}
                >
                  {tab.label} ({roleCounts[tab.key]})
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[11.5px]">
          <thead>
            <tr
              style={{
                background: "var(--bg-table-head)",
                borderBottom: "1px solid var(--border-1)",
              }}
            >
              {[
                "Xodim (F.I.Sh.)",
                "Stavka",
                "Ish kuni",
                "Hisoblangan",
                "Bonus",
                "Jarima",
                "Avans",
                "Sof maosh",
                "Holati",
                "Harakat",
              ].map((col) => (
                <th
                  key={col}
                  className="text-left py-2.5 px-3 text-[10px] font-semibold uppercase tracking-[0.06em] whitespace-nowrap"
                  style={{ color: "var(--text-3)" }}
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-10 text-center text-[12px]" style={{ color: "var(--text-3)" }}>
                  Tanlangan filtr bo&apos;yicha xodimlar topilmadi.
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const isSelected = row.staff.id === selectedStaffId;
                const profileHref =
                  row.staff.id === currentUserId ? "/profil" : `/profil/${row.staff.id}`;
                return (
                  <tr
                    key={row.staff.id}
                    onClick={() => onSelectStaff(row.staff.id)}
                    className="cursor-pointer transition-colors"
                    style={{
                      background: isSelected ? "var(--primary-subtle)" : "transparent",
                      borderBottom: "1px solid var(--border-1)",
                    }}
                  >
                    <td className="py-2.5 px-3 min-w-[175px]">
                      <div className="flex flex-col gap-0.5">
                        {isAdmin || row.staff.id === currentUserId ? (
                          <Link
                            href={profileHref}
                            onClick={(e) => e.stopPropagation()}
                            className="font-semibold text-[12px] whitespace-nowrap hover:underline"
                            style={{ color: "var(--text-0)" }}
                            title="Xodim profilini ochish"
                          >
                            {row.staff.full_name}
                          </Link>
                        ) : (
                          <span className="font-semibold text-[12px] whitespace-nowrap" style={{ color: "var(--text-0)" }}>
                            {row.staff.full_name}
                          </span>
                        )}
                        <span className="text-[10px] whitespace-nowrap" style={{ color: "var(--text-3)" }}>
                          {ROLE_LABELS[row.staff.role]} · @{row.staff.login}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap" style={{ color: "var(--text-1)" }}>
                      {formatSom(row.staff.base_salary)}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap" style={{ color: "var(--text-1)" }}>
                      <span className="font-semibold">{row.calc.workedDays}</span>
                      <span style={{ color: "var(--text-3)" }}> / {row.calc.plannedDays}</span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap" style={{ color: "var(--text-1)" }}>
                      {formatSom(row.calc.earnedBase)}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {row.calc.bonusTotal > 0 ? (
                        <span className="font-medium" style={{ color: "var(--success-text)" }}>
                          +{formatSom(row.calc.bonusTotal)}
                        </span>
                      ) : (
                        <span style={{ color: "var(--text-3)" }}>—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {row.calc.fineTotal > 0 ? (
                        <span className="font-medium" style={{ color: "var(--danger-text)" }}>
                          -{formatSom(row.calc.fineTotal)}
                        </span>
                      ) : (
                        <span style={{ color: "var(--text-3)" }}>—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {row.calc.advanceTotal > 0 ? (
                        <span className="font-medium" style={{ color: "var(--warning-text)" }}>
                          -{formatSom(row.calc.advanceTotal)}
                        </span>
                      ) : (
                        <span style={{ color: "var(--text-3)" }}>—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap font-bold text-[12px]" style={{ color: "var(--text-0)" }}>
                      {formatSom(row.calc.netSalary)}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <StatusPill
                        label={row.isPaid ? "To'langan" : "Kutilmoqda"}
                        tone={row.isPaid ? "success" : "warning"}
                      />
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectStaff(row.staff.id);
                          onOpenPayslip(row.staff.id);
                        }}
                        className="px-2.5 py-1 rounded-[5px] text-[10.5px] font-medium border cursor-pointer"
                        style={{
                          background: isSelected ? "var(--primary-subtle)" : "var(--bg-control)",
                          borderColor: isSelected ? "var(--primary-border)" : "var(--border-1)",
                          color: isSelected ? "var(--text-0)" : "var(--text-1)",
                        }}
                      >
                        Hisob-varaqa
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div
        className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t text-[11px]"
        style={{ borderColor: "var(--border-1)", color: "var(--text-3)" }}
      >
        <span>
          Ko&apos;rsatilmoqda: {rows.length} ta xodim (Jami {allRowsCount} ta)
        </span>
        {isAdmin && (
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] border text-[11px] font-semibold cursor-pointer"
            style={{
              background: "var(--bg-control)",
              borderColor: "var(--border-2)",
              color: "var(--text-1)",
            }}
          >
            <Download size={12} />
            <span>Oylik hisobotni yuklab olish (.xlsx)</span>
          </button>
        )}
      </div>
    </div>
  );
}
