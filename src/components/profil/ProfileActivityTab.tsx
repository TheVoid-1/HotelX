"use client";

import React from "react";
import { KpiCard } from "@/components/ui/KpiCard";
import { formatSom, formatUzDate } from "@/lib/format";
import { periodMonthLabel } from "@/lib/payroll";
import type { ProfileResponse } from "./profileTypes";

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tashkent" });
}

/** 4-bo'lim: Rolga mos KPI va oxirgi 20 ta amal (audit_logs) */
export function ProfileActivityTab({ data }: { data: ProfileResponse }) {
  return (
    <div className="flex flex-col gap-3">
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {data.kpi.length === 0 ? (
          <KpiCard label="Ko'rsatkichlar" value="—" sub={periodMonthLabel(data.month)} />
        ) : (
          data.kpi.map((k) => (
            <KpiCard
              key={k.label}
              label={k.label}
              value={k.hint === "som" && typeof k.value === "number" ? formatSom(k.value) : k.value}
              sub={periodMonthLabel(data.month)}
            />
          ))
        )}
      </section>

      <div className="pms-panel p-4 flex flex-col gap-2">
        <h3 className="text-[13.5px] font-bold" style={{ color: "var(--text-0)" }}>
          Oxirgi harakatlar ({data.recentActions.length})
        </h3>
        {data.recentActions.length === 0 ? (
          <div className="py-8 text-center text-[12px]" style={{ color: "var(--text-3)" }}>
            Hozircha qayd etilgan harakatlar yo&apos;q.
          </div>
        ) : (
          <ol className="flex flex-col">
            {data.recentActions.map((a) => (
              <li
                key={a.id}
                className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-3 py-2 border-b last:border-b-0 text-[11.5px]"
                style={{ borderColor: "var(--border-1)" }}
              >
                <span className="shrink-0 w-[118px]" style={{ color: "var(--text-3)" }}>
                  {formatUzDate(a.created_at)} {formatTime(a.created_at)}
                </span>
                <span
                  className="shrink-0 px-1.5 py-0.5 rounded border text-[10px] self-start"
                  style={{ borderColor: "var(--border-1)", color: "var(--text-2)" }}
                >
                  {a.category}
                </span>
                <span className="min-w-0" style={{ color: "var(--text-1)" }}>
                  <span className="font-medium" style={{ color: "var(--text-0)" }}>
                    {a.action}
                  </span>
                  {a.details ? <span style={{ color: "var(--text-3)" }}> · {a.details}</span> : null}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
