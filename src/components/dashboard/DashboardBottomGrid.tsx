"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { StatusPill, type DotTone } from "@/components/ui/StatusPill";
import { formatShortUzDate, formatSom } from "@/lib/format";
import type { PaymentItem, RoomItem, StaffMember } from "@/types/pms";
import type { BookingWithDetails } from "./pmsData";

function ShareProgressBar({
  percent,
  fill,
}: {
  percent: number;
  fill: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <div
      className="mt-1.5 h-1 w-full overflow-hidden rounded-full"
      style={{ background: "var(--border-inner)" }}
      aria-hidden="true"
    >
      <span
        className={`block h-full rounded-full transition-all duration-500 ease-out ${fill}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export function ExpectedGuestsCard({
  bookings,
  searchQuery,
}: {
  bookings: BookingWithDetails[];
  searchQuery: string;
}) {
  const q = searchQuery.trim().toLowerCase();
  const todayIso = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }, []);
  const expectedArrivals = bookings
    .filter(
      (b) =>
        (b.status === "kutilmoqda" || b.status === "tasdiqlash_kutilmoqda") &&
        b.check_in_date <= todayIso
    )
    .filter((b) => {
      if (!q) return true;
      return (
        (b.guest?.full_name ?? "").toLowerCase().includes(q) ||
        (b.room?.room_number ?? "").toLowerCase().includes(q) ||
        b.booking_code.toLowerCase().includes(q)
      );
    });

  return (
    <div className="pms-panel p-4 flex flex-col">
      <div
        className="flex items-center justify-between pb-3 border-b shrink-0"
        style={{ borderColor: "var(--border-1)" }}
      >
        <h3
          className="text-[14px] font-medium"
          style={{ color: "var(--text-0)" }}
        >
          Bugun Kutilayotgan Mehmonlar (Kirish)
        </h3>
        <Link
          href="/bronlar"
          className="text-[12px] font-normal whitespace-nowrap"
          style={{ color: "var(--text-2)" }}
        >
          Barchasi ({expectedArrivals.length}) &rarr;
        </Link>
      </div>

      <div
        className="flex flex-col mt-1 divide-y"
        style={{ borderColor: "var(--border-inner)" }}
      >
        {expectedArrivals.length === 0 ? (
          <div
            className="text-[12px] py-6 text-center"
            style={{ color: "var(--text-3)" }}
          >
            Kutilayotgan kirishlar yo&apos;q
          </div>
        ) : (
          expectedArrivals.slice(0, 4).map((b) => {
            const isPaidFull =
              b.total_amount > 0 && b.paid_amount >= b.total_amount;
            const pct =
              b.total_amount > 0
                ? Math.round((b.paid_amount / b.total_amount) * 100)
                : 0;

            let statusLabel = "To'lanmagan";
            let statusTone: DotTone = "bosh";
            if (b.status === "tasdiqlash_kutilmoqda") {
              statusLabel = "Veb-onlayn";
              statusTone = "warning";
            } else if (isPaidFull) {
              statusLabel = "To'langan";
              statusTone = "success";
            } else if (b.paid_amount > 0) {
              statusLabel = `Depozit ${pct}%`;
              statusTone = "warning";
            }

            return (
              <div
                key={b.id}
                className="flex items-center justify-between gap-3 py-2.5 text-[12px]"
                style={{ borderColor: "var(--border-inner)" }}
              >
                <div className="min-w-0 truncate">
                  <span
                    className="font-medium"
                    style={{ color: "var(--text-0)" }}
                  >
                    {b.guest?.full_name ?? "Mehmon"}
                  </span>{" "}
                  <span style={{ color: "var(--text-3)" }}>
                    · {b.room?.room_number ?? "?"}-xona
                  </span>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <StatusPill label={statusLabel} tone={statusTone} />
                  <span
                    className="text-[11.5px] tabular-nums"
                    style={{ color: "var(--text-3)" }}
                  >
                    {formatShortUzDate(b.check_in_date)}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export function KassaSummaryCard({ payments }: { payments: PaymentItem[] }) {
  let cashIncome = 0;
  let cardIncome = 0;
  let totalOutcome = 0;
  for (const p of payments) {
    if (p.direction === "kirim") {
      cashIncome += Number(p.cash_part) || 0;
      cardIncome += Number(p.card_part) || 0;
    } else if (p.direction === "chiqim") {
      totalOutcome += Number(p.amount) || 0;
    }
  }
  const netCashbox = cashIncome + cardIncome - totalOutcome;
  const totalInflow = cashIncome + cardIncome;
  const cashPct = totalInflow > 0 ? (cashIncome / totalInflow) * 100 : 0;
  const cardPct = totalInflow > 0 ? (cardIncome / totalInflow) * 100 : 0;
  const outPct = totalInflow > 0 ? Math.min(100, (totalOutcome / totalInflow) * 100) : 0;
  const netPct = totalInflow > 0 ? Math.max(0, Math.min(100, (netCashbox / totalInflow) * 100)) : 0;

  const rows = [
    {
      label: "Resepsion Kassa #1",
      amount: formatSom(cashIncome),
      sharePct: cashPct,
      fill: "bg-[var(--bar-cash)]",
      isDanger: false,
      highlight: false,
    },
    {
      label: "Bank Terminallari",
      amount: formatSom(cardIncome),
      sharePct: cardPct,
      fill: "bg-[var(--bar-card)]",
      isDanger: false,
      highlight: false,
    },
    {
      label: "Chiqim",
      amount: `-${formatSom(totalOutcome)}`,
      sharePct: outPct,
      fill: "bg-[var(--bar-out)]",
      isDanger: true,
      highlight: false,
    },
    {
      label: "Jami Sof Tushum",
      amount: formatSom(netCashbox),
      sharePct: netPct,
      fill: "bg-[var(--bar-net)]",
      isDanger: false,
      highlight: true,
    },
  ];

  return (
    <div className="pms-panel p-4 flex flex-col">
      <div
        className="flex items-center justify-between pb-3 border-b shrink-0"
        style={{ borderColor: "var(--border-1)" }}
      >
        <h3
          className="text-[14px] font-medium"
          style={{ color: "var(--text-0)" }}
        >
          Kassa Tahlili
        </h3>
        <Link
          href="/kassa"
          className="text-[12px] font-normal whitespace-nowrap cursor-pointer transition-colors duration-150 hover:underline"
          style={{ color: "var(--text-2)" }}
        >
          Balans &rarr;
        </Link>
      </div>

      <div
        className="flex flex-col mt-1 divide-y"
        style={{ borderColor: "var(--border-inner)" }}
      >
        {rows.map((row) => (
          <div
            key={row.label}
            className="pms-hover-row flex items-center justify-between gap-4 px-2 py-3 text-[12.5px]"
            style={{ borderColor: "var(--border-inner)" }}
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <span
                  className="truncate"
                  style={{
                    color: row.highlight ? "var(--text-0)" : "var(--text-2)",
                    fontWeight: row.highlight ? 600 : 400,
                  }}
                >
                  {row.label}
                </span>
                <span
                  className="text-[11px] tabular-nums shrink-0"
                  style={{ color: "var(--text-3)" }}
                >
                  {Math.round(row.sharePct)}%
                </span>
              </div>
              <ShareProgressBar percent={row.sharePct} fill={row.fill} />
            </div>
            <span
              className="tabular-nums whitespace-nowrap text-right min-w-[120px]"
              style={{
                color: row.isDanger ? "var(--pill-ruby-text)" : "var(--text-0)",
                fontWeight: row.highlight ? 600 : 500,
              }}
            >
              {row.amount}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

interface DashboardBottomGridProps {
  bookings: BookingWithDetails[];
  payments: PaymentItem[];
  rooms: RoomItem[];
  staff: StaffMember[];
  searchQuery: string;
}

export function DashboardBottomGrid({
  bookings,
  payments,
  searchQuery,
}: DashboardBottomGridProps) {
  return (
    <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <ExpectedGuestsCard bookings={bookings} searchQuery={searchQuery} />
      <KassaSummaryCard payments={payments} />
    </section>
  );
}
