"use client";

import React from "react";
import Link from "next/link";
import { StatusPill, type DotTone } from "@/components/ui/StatusPill";
import type { AuditLogItem } from "@/types/pms";
import { formatTimeHHMM } from "./pmsData";

interface ActivityChronicleProps {
  logs: AuditLogItem[];
  searchQuery: string;
}

function getCategoryTone(category: string, action: string): DotTone {
  const c = category.toLowerCase();
  // Zarar nazorati "Tozalash" toifasida yoziladi, shuning uchun amal matni ham tekshiriladi
  const isDamage =
    c.includes("zarar") || action.toLowerCase().includes("zarar kiritildi");
  if (c.includes("tozalash")) return isDamage ? "damagelog" : "warning";
  if (isDamage) return "danger";
  if (c.includes("chiqarish")) return "info";
  if (c.includes("joylashtirish")) return "success";
  if (c.includes("resepsion") || c.includes("bron")) return "success";
  if (c.includes("to'lov") || c.includes("kassa")) return "warning";
  if (c.includes("xavfsizlik")) return "info";
  return "band";
}

const TONE_DOT: Record<DotTone, string> = {
  band: "var(--log-band-dot)",
  bosh: "var(--log-bosh-dot)",
  success: "var(--success)",
  warning: "var(--warning)",
  danger: "var(--danger)",
  info: "var(--info)",
  vip: "var(--vip)",
  // Tunda yoqut, kunda kahrabo (nishon bilan bir xil)
  damagelog: "var(--log-damage-dot)",
};

export function ActivityChronicle({ logs, searchQuery }: ActivityChronicleProps) {
  const q = searchQuery.trim().toLowerCase();
  const filtered = q
    ? logs.filter(
        (l) =>
          l.action.toLowerCase().includes(q) ||
          l.actor_name.toLowerCase().includes(q) ||
          l.category.toLowerCase().includes(q) ||
          (l.details ?? "").toLowerCase().includes(q)
      )
    : logs;

  return (
    <div className="pms-panel p-4 flex flex-col min-h-0">
      <div
        className="flex items-center justify-between pb-3 border-b shrink-0"
        style={{ borderColor: "var(--border-1)" }}
      >
        <div className="flex items-center gap-2">
          <h2
            className="text-[14px] font-medium"
            style={{ color: "var(--text-0)" }}
          >
            Amallar Xronikasi
          </h2>
          <span
            className="inline-flex items-center gap-1.5 text-[11px] px-2 py-0.5 rounded-[6px] border"
            style={{
              background: "var(--bg-control)",
              borderColor: "var(--border-1)",
              color: "var(--text-2)",
            }}
          >
            <span
              className="w-1.5 h-1.5 rounded-full animate-pulse"
              style={{ background: "var(--success)" }}
            />
            Jonli faoliyat
          </span>
        </div>
        <Link
          href="/tarix"
          className="text-[12px] font-normal cursor-pointer transition-colors duration-150 hover:underline"
          style={{ color: "var(--text-2)" }}
        >
          Tarix &rarr;
        </Link>
      </div>

      <div className="flex flex-col mt-3 overflow-y-auto flex-1 pr-1 max-h-[340px]">
        {filtered.length === 0 ? (
          <div
            className="text-[12px] py-8 text-center"
            style={{ color: "var(--text-3)" }}
          >
            Mos keluvchi amal topilmadi
          </div>
        ) : (
          filtered.slice(0, 7).map((item, idx, arr) => {
            const tone = getCategoryTone(item.category, item.action);
            const isLast = idx === arr.length - 1;
            return (
              <div
                key={item.id}
                className="pms-hover-row flex items-stretch gap-3 rounded-[8px] px-1.5 pt-1"
              >
                {/* Timestamp */}
                <span
                  className="text-[11.5px] tabular-nums pt-0.5 w-10 shrink-0"
                  style={{
                    fontFamily: "var(--font-mono), monospace",
                    color: "var(--text-meta)",
                  }}
                >
                  {formatTimeHHMM(item.created_at)}
                </span>

                {/* Vertical Timeline Spine */}
                <div className="flex flex-col items-center shrink-0 w-3">
                  <span
                    className="w-2.5 h-2.5 rounded-full mt-1 border-2 shrink-0"
                    style={{
                      background: "var(--bg-surface)",
                      borderColor: TONE_DOT[tone],
                    }}
                  />
                  {!isLast && (
                    <span
                      className="w-px flex-1 my-1"
                      style={{ background: "var(--border-1)" }}
                    />
                  )}
                </div>

                {/* Event Content */}
                <div className={`min-w-0 flex-1 ${isLast ? "pb-1" : "pb-3.5"}`}>
                  <div className="flex items-center gap-2">
                    <StatusPill label={item.category} tone={tone} compact />
                  </div>
                  <div
                    className="text-[12px] font-medium mt-1 leading-snug"
                    style={{ color: "var(--text-1)" }}
                  >
                    {item.action}
                  </div>
                  <div
                    className="text-[11px] mt-0.5 truncate"
                    style={{ color: "var(--text-meta)" }}
                  >
                    {item.actor_name}
                    {item.details ? ` · ${item.details}` : ""}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
