"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FileSpreadsheet, Printer, ShieldAlert } from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import { useActiveRole } from "@/components/shell/RoleContext";
import { KpiCard } from "@/components/ui/KpiCard";
import { TrendChart } from "@/components/hisobotlar/TrendChart";
import { hotelDisplayName, requisiteLines, useHotelInfo } from "@/lib/hotelInfoClient";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { StatusPill } from "@/components/ui/StatusPill";
import { supabase } from "@/lib/supabase/client";
import { formatSom, formatUzDate } from "@/lib/format";
import {
  BOARD_LABELS,
  ROLE_LABELS,
  type BoardType,
  type BookingItem,
  type PaymentItem,
  type RoomItem,
} from "@/types/pms";

interface BookingReportRow extends Omit<BookingItem, "room"> {
  room?: Pick<RoomItem, "room_number" | "category" | "floor">;
}

interface PeriodBucket {
  key: string;
  label: string;
  txCount: number;
  cashInflow: number;
  cardInflow: number;
  totalInflow: number;
  totalOutflow: number;
  netAmount: number;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function toTashkentYmd(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tashkent",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

function toTashkentMonth(isoOrDate: string | Date): string {
  return toTashkentYmd(isoOrDate).slice(0, 7);
}

/** Grafik yorlig'i uchun qisqa summa: 6 mlrd, 450 mln, 12 500 */
const MONTH_SHORT = ["Yan", "Fev", "Mar", "Apr", "May", "Iyun", "Iyul", "Avg", "Sen", "Okt", "Noy", "Dek"];

export function HisobotlarClient() {
  const { user, ready } = useActiveRole();
  const hotelInfo = useHotelInfo();
  const [periodMode, setPeriodMode] = useState<"kunlik" | "oylik">("kunlik");
  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    toTashkentMonth(new Date())
  );
  const [searchQuery, setSearchQuery] = useState("");

  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [bookings, setBookings] = useState<BookingReportRow[]>([]);
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const [paymentsRes, bookingsRes, roomsRes] = await Promise.all([
      supabase
        .from("payments")
        .select("*")
        .order("created_at", { ascending: true }),
      supabase
        .from("bookings")
        .select("*, room:rooms(room_number, category, floor)")
        .neq("status", "bekor_qilingan"),
      supabase.from("rooms").select("*"),
    ]);

    if (paymentsRes.error) {
      setErrorMsg("Moliyaviy hisobot ma'lumotlarini yuklashda xatolik yuz berdi.");
    } else if (paymentsRes.data) {
      const list = paymentsRes.data as PaymentItem[];
      setPayments(list);
      if (list.length > 0) {
        const latestMonth = toTashkentMonth(list[list.length - 1].created_at);
        if (latestMonth) setSelectedMonth(latestMonth);
      }
    }

    if (bookingsRes.data) {
      // Bekor qilingan bronlar o'rtacha qiymat va taqsimotlarga kirmaydi
      setBookings(
        (bookingsRes.data as unknown as BookingReportRow[]).filter(
          (b) => b.status !== "bekor_qilingan"
        )
      );
    }

    if (roomsRes.data) {
      setRooms(roomsRes.data as RoomItem[]);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    if (!ready || user.role !== "administrator") return;
    void loadData();
  }, [loadData, ready, user.role]);

  const availableMonths = useMemo(() => {
    const months = new Set<string>([toTashkentMonth(new Date())]);
    for (const p of payments) {
      const m = toTashkentMonth(p.created_at);
      if (m) months.add(m);
    }
    return Array.from(months).sort().reverse();
  }, [payments]);

  const scopedPayments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return payments.filter((p) => {
      if (p.status === "qaytarildi") return false;
      if (
        periodMode === "kunlik" &&
        toTashkentMonth(p.created_at) !== selectedMonth
      ) {
        return false;
      }
      if (!q) return true;
      return (
        p.description.toLowerCase().includes(q) ||
        p.tx_code.toLowerCase().includes(q) ||
        p.payment_method.toLowerCase().includes(q)
      );
    });
  }, [payments, periodMode, selectedMonth, searchQuery]);

  // Financial KPIs
  const metrics = useMemo(() => {
    let totalInflow = 0;
    let totalOutflow = 0;
    let cashInflow = 0;
    let cardInflow = 0;
    let mixedCount = 0;

    for (const p of scopedPayments) {
      if (p.direction === "kirim") {
        totalInflow += p.amount;
        cashInflow += p.cash_part;
        cardInflow += p.card_part;
        if (p.payment_method === "aralash") mixedCount += 1;
      } else {
        totalOutflow += p.amount;
      }
    }

    const netRevenue = totalInflow - totalOutflow;
    const activeRoomsCount = rooms.filter(
      (r) => r.operational_status === "faol"
    ).length;
    const occupiedRoomsCount = new Set(
      bookings
        .filter((b) => b.status === "joylashgan")
        .map((b) => b.room_id)
    ).size;
    const occupancyRate =
      activeRoomsCount > 0
        ? Math.round((occupiedRoomsCount / activeRoomsCount) * 1000) / 10
        : 0;
    const avgBookingValue =
      bookings.length > 0
        ? Math.round(
            bookings.reduce((s, b) => s + b.total_amount, 0) / bookings.length
          )
        : 0;

    return {
      totalInflow,
      totalOutflow,
      netRevenue,
      cashInflow,
      cardInflow,
      mixedCount,
      occupancyRate,
      occupiedRoomsCount,
      activeRoomsCount,
      avgBookingValue,
    };
  }, [scopedPayments, rooms, bookings]);

  // Period buckets (Daily within selectedMonth OR Monthly across year)
  const buckets = useMemo(() => {
    const map = new Map<string, PeriodBucket>();

    for (const p of scopedPayments) {
      const key =
        periodMode === "kunlik"
          ? toTashkentYmd(p.created_at)
          : toTashkentMonth(p.created_at);
      const label =
        periodMode === "kunlik" ? formatUzDate(key) : `${key} oyi`;

      const existing = map.get(key) ?? {
        key,
        label,
        txCount: 0,
        cashInflow: 0,
        cardInflow: 0,
        totalInflow: 0,
        totalOutflow: 0,
        netAmount: 0,
      };

      existing.txCount += 1;
      if (p.direction === "kirim") {
        existing.cashInflow += p.cash_part;
        existing.cardInflow += p.card_part;
        existing.totalInflow += p.amount;
        existing.netAmount += p.amount;
      } else {
        existing.totalOutflow += p.amount;
        existing.netAmount -= p.amount;
      }
      map.set(key, existing);
    }

    return Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
  }, [scopedPayments, periodMode]);

  // Grafik uchun: oy kunlari (yoki yil oylari) to'liq, bo'sh kunlar nol bilan
  const chartBuckets = useMemo(() => {
    const byKey = new Map(buckets.map((b) => [b.key, b]));
    const empty = (key: string, label: string): PeriodBucket => ({
      key,
      label,
      txCount: 0,
      cashInflow: 0,
      cardInflow: 0,
      totalInflow: 0,
      totalOutflow: 0,
      netAmount: 0,
    });
    if (periodMode === "kunlik") {
      const [y, m] = selectedMonth.split("-").map(Number);
      if (!y || !m) return buckets;
      const days = new Date(y, m, 0).getDate();
      return Array.from({ length: days }, (_, i) => {
        const key = `${selectedMonth}-${String(i + 1).padStart(2, "0")}`;
        return byKey.get(key) ?? empty(key, formatUzDate(key));
      });
    }
    const year = selectedMonth.slice(0, 4);
    return Array.from({ length: 12 }, (_, i) => {
      const key = `${year}-${String(i + 1).padStart(2, "0")}`;
      return byKey.get(key) ?? empty(key, `${key} oyi`);
    });
  }, [buckets, periodMode, selectedMonth]);

  // Category & Board breakdown from bookings
  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, { count: number; revenue: number }>();
    for (const b of bookings) {
      const cat = b.room?.category ?? "Boshqa";
      const cur = map.get(cat) ?? { count: 0, revenue: 0 };
      cur.count += 1;
      cur.revenue += b.total_amount;
      map.set(cat, cur);
    }
    return Array.from(map.entries())
      .map(([category, info]) => ({ category, ...info }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [bookings]);

  const boardBreakdown = useMemo(() => {
    const map = new Map<BoardType, { count: number; revenue: number }>();
    for (const b of bookings) {
      const cur = map.get(b.board_type) ?? { count: 0, revenue: 0 };
      cur.count += 1;
      cur.revenue += b.total_amount;
      map.set(b.board_type, cur);
    }
    return Array.from(map.entries()).map(([board, info]) => ({
      board,
      label: BOARD_LABELS[board] ?? board,
      ...info,
    }));
  }, [bookings]);

  const exportExcelXlsx = async () => {
    const { exportToXlsx } = await import("@/lib/excelExport");
    const totalTx = buckets.reduce((s, b) => s + b.txCount, 0);
    const totalCash = buckets.reduce((s, b) => s + b.cashInflow, 0);
    const totalCard = buckets.reduce((s, b) => s + b.cardInflow, 0);
    exportToXlsx(`hotelx-hisobot-${periodMode}-${selectedMonth}.xlsx`, [
      {
        name: "Rekvizitlar",
        headers: ["Ko'rsatkich", "Qiymat"],
        rows: [
          ["Tashkilot", hotelDisplayName(hotelInfo)],
          ...requisiteLines(hotelInfo),
          ["Hisobot", `${periodMode === "kunlik" ? "Kundalik" : "Oylik"} moliyaviy hisobot (${selectedMonth})`],
          ["Tayyorladi", user.fullName],
          ["Sana", formatUzDate(new Date().toISOString())],
        ],
        columnWidths: [18, 48],
      },
      {
        name: "Moliyaviy Hisobot",
        headers: [
          "Davr",
          "Tranzaksiyalar soni",
          "Naqd tushum (so'm)",
          "Karta tushum (so'm)",
          "Jami kirim (so'm)",
          "Jami chiqim (so'm)",
          "Sof natija (so'm)",
        ],
        rows: [
          ...buckets.map((b) => [
            b.label,
            b.txCount,
            b.cashInflow,
            b.cardInflow,
            b.totalInflow,
            b.totalOutflow,
            b.netAmount,
          ]),
          [
            "JAMI",
            totalTx,
            totalCash,
            totalCard,
            metrics.totalInflow,
            metrics.totalOutflow,
            metrics.netRevenue,
          ],
        ],
      },
      {
        name: "KPI Xulosa",
        headers: ["Ko'rsatkich", "Qiymat"],
        rows: [
          ["Jami Kirim (so'm)", metrics.totalInflow],
          ["Jami Chiqim (so'm)", metrics.totalOutflow],
          ["Sof Foyda (so'm)", metrics.netRevenue],
          ["Xonalar bandligi (%)", metrics.occupancyRate],
          ["O'rtacha bron qiymati (so'm)", metrics.avgBookingValue],
        ],
      },
    ]);
  };

  const handlePrintPdf = () => {
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const rowsHtml = buckets
      .map(
        (b) => `
      <tr>
        <td>${escapeHtml(b.label)}</td>
        <td>${b.txCount}</td>
        <td>${escapeHtml(formatSom(b.cashInflow))}</td>
        <td>${escapeHtml(formatSom(b.cardInflow))}</td>
        <td>${escapeHtml(formatSom(b.totalInflow))}</td>
        <td>${escapeHtml(formatSom(b.totalOutflow))}</td>
        <td><strong>${escapeHtml(formatSom(b.netAmount))}</strong></td>
      </tr>`
      )
      .join("");

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      return;
    }

    doc.open();
    doc.write(`<!DOCTYPE html>
      <html lang="uz">
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(hotelDisplayName(hotelInfo))} — Moliyaviy Hisobot</title>
        <style>
          body { font-family: Arial, sans-serif; color: #0f172a; padding: 28px; }
          .head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #cbd5e1; padding-bottom: 12px; margin-bottom: 18px; }
          .brand { font-size: 20px; font-weight: 700; letter-spacing: 0.1em; }
          .sub { font-size: 11px; color: #475569; margin-top: 2px; }
          .req { font-size: 10.5px; color: #475569; margin-top: 4px; line-height: 1.5; }
          .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; }
          .kpi { border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px; }
          .kpi-l { font-size: 10px; text-transform: uppercase; color: #64748b; }
          .kpi-v { font-size: 16px; font-weight: 700; margin-top: 4px; }
          table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
          th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; }
          th { background: #f1f5f9; font-size: 10px; text-transform: uppercase; }
        </style>
      </head>
      <body>
        <div class="head">
          <div>
            <div class="brand">${escapeHtml(hotelDisplayName(hotelInfo))}</div>
            ${
              requisiteLines(hotelInfo).length
                ? `<div class="req">${requisiteLines(hotelInfo)
                    .map(([k, v]) => `${escapeHtml(k)}: ${escapeHtml(v)}`)
                    .join(" · ")}</div>`
                : ""
            }
            <div class="sub">${
              periodMode === "kunlik" ? "Kundalik" : "Oylik"
            } Moliyaviy Hisobot (${escapeHtml(selectedMonth)})</div>
          </div>
          <div class="sub">Tayyorladi: ${escapeHtml(user.fullName)} · ${escapeHtml(
      formatUzDate(new Date().toISOString())
    )}</div>
        </div>
        <div class="kpis">
          <div class="kpi"><div class="kpi-l">Jami Kirim</div><div class="kpi-v">${escapeHtml(
            formatSom(metrics.totalInflow)
          )}</div></div>
          <div class="kpi"><div class="kpi-l">Sof Foyda</div><div class="kpi-v">${escapeHtml(
            formatSom(metrics.netRevenue)
          )}</div></div>
          <div class="kpi"><div class="kpi-l">Jami Chiqim</div><div class="kpi-v">${escapeHtml(
            formatSom(metrics.totalOutflow)
          )}</div></div>
          <div class="kpi"><div class="kpi-l">Xonalar Bandligi</div><div class="kpi-v">${
            metrics.occupancyRate
          }%</div></div>
        </div>
        <table>
          <thead>
            <tr>
              <th>Davr</th>
              <th>Soni</th>
              <th>Naqd</th>
              <th>Karta</th>
              <th>Kirim</th>
              <th>Chiqim</th>
              <th>Sof Natija</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </body>
      </html>`);
    doc.close();

    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      if (document.body.contains(iframe)) {
        document.body.removeChild(iframe);
      }
    }, 1000);
  };

  const hasAccess = user.role === "administrator";

  const cashSharePct =
    metrics.totalInflow > 0
      ? Math.round((metrics.cashInflow / metrics.totalInflow) * 100)
      : 0;
  const cardSharePct =
    metrics.totalInflow > 0 ? Math.max(0, 100 - cashSharePct) : 0;

  return (
    <AppShell
      title="Moliyaviy va Operatsion Hisobotlar"
      searchPlaceholder="Tavsif, tranzaksiya ID..."
      onSearchChange={setSearchQuery}
    >
      {!ready ? (
        <div
          className="pms-panel p-6 text-[12.5px]"
          style={{ color: "var(--text-3)" }}
        >
          Sessiya tekshirilmoqda...
        </div>
      ) : !hasAccess ? (
        <div className="pms-panel p-8 flex flex-col items-center justify-center text-center gap-2 max-w-[520px] mx-auto mt-10">
          <ShieldAlert size={28} style={{ color: "var(--warning)" }} />
          <div
            className="text-[15px] font-bold"
            style={{ color: "var(--text-0)" }}
          >
            Hisobotlar bo&apos;limi faqat Administrator uchun
          </div>
          <p className="text-[12px]" style={{ color: "var(--text-2)" }}>
            To&apos;liq moliyaviy tushum va foyda hisobotlarini ko&apos;rish
            hamda eksport qilish huquqi faqat Administratorga berilgan. Hozirgi
            rol: {ROLE_LABELS[user.role]}.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {/* Controls & Export Bar */}
          <div className="pms-panel px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: "kunlik", label: "Kundalik Hisobot" },
                    { id: "oylik", label: "Oylik Hisobot" },
                  ] as const
                ).map((mode) => {
                  const active = periodMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setPeriodMode(mode.id)}
                      className="px-3 py-1.5 rounded-[6px] border text-[11.5px] cursor-pointer"
                      style={{
                        background: active
                          ? "var(--primary-subtle)"
                          : "var(--bg-control)",
                        borderColor: active
                          ? "var(--primary-border)"
                          : "var(--border-1)",
                        color: active ? "var(--text-0)" : "var(--text-2)",
                        fontWeight: active ? 600 : 500,
                      }}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>

              {periodMode === "kunlik" && (
                <CustomSelect
                  ariaLabel="Oy tanlash"
                  value={selectedMonth}
                  onChange={setSelectedMonth}
                  className="min-w-[135px]"
                  triggerClassName="py-1.5 px-3 text-[11.5px]"
                  options={availableMonths.map((m) => ({
                    value: m,
                    label: `Oy: ${m}`,
                  }))}
                />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={exportExcelXlsx}
                disabled={buckets.length === 0}
                className="px-3 py-1.5 rounded-[6px] border text-[11.5px] font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                style={{
                  background: "var(--bg-control)",
                  borderColor: "var(--border-1)",
                  color: "var(--text-0)",
                }}
              >
                <FileSpreadsheet size={14} style={{ color: "var(--success)" }} />
                <span>Excel (.xlsx)</span>
              </button>

              <button
                type="button"
                onClick={handlePrintPdf}
                disabled={buckets.length === 0}
                className="btn-primary-gradient px-3.5 py-1.5 rounded-[6px] text-[11.5px] font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <Printer size={14} />
                <span>PDF / Chop etish</span>
              </button>
            </div>
          </div>

          {/* 5 KPI Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 [&>*:last-child]:sm:col-span-2 lg:[&>*:last-child]:col-span-1">
            <KpiCard
              label="Jami Tushum (Kirim)"
              value={formatSom(metrics.totalInflow)}
              sub={`${scopedPayments.filter((p) => p.direction === "kirim").length} ta kirim amaliyoti`}
            />
            <KpiCard
              label="Sof Moliyaviy Natija"
              value={formatSom(metrics.netRevenue)}
              dot="success"
              sub="Kirim va chiqim farqi"
            />
            <KpiCard
              label="Xonalar Bandligi"
              value={`${metrics.occupancyRate}%`}
              dot="band"
              sub={`${metrics.occupiedRoomsCount} / ${metrics.activeRoomsCount} faol xona band`}
            />
            <KpiCard
              label="O'rtacha Bron Qiymati"
              value={formatSom(metrics.avgBookingValue)}
              sub={`${bookings.length} ta tasdiqlangan bron bo'yicha`}
            />
            <KpiCard
              label="Chiqim va Qaytarishlar"
              value={formatSom(metrics.totalOutflow)}
              dot="danger"
              sub={`${scopedPayments.filter((p) => p.direction === "chiqim").length} ta chiqim operatsiyasi`}
            />
          </section>

          {errorMsg && (
            <div
              className="px-4 py-2.5 rounded-[8px] border text-[12px]"
              style={{
                background: "var(--danger-tint)",
                borderColor: "var(--danger-line)",
                color: "var(--danger-text)",
              }}
            >
              {errorMsg}
            </div>
          )}

          {/* Charts + Breakdown Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-4">
            {/* Revenue Dynamics Visual Bar Chart */}
            <div className="pms-panel p-5 flex flex-col gap-4">
              <div
                className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b"
                style={{ borderColor: "var(--border-1)" }}
              >
                <div>
                  <h2
                    className="text-[14.5px] font-bold"
                    style={{ color: "var(--text-0)" }}
                  >
                    {periodMode === "kunlik"
                      ? "Kundalik Tushum va Chiqim Dinamikasi"
                      : "Oylik Tushum va Chiqim Dinamikasi"}
                  </h2>
                  <p
                    className="text-[11px] mt-0.5"
                    style={{ color: "var(--text-3)" }}
                  >
                    Kirim va chiqim ko&apos;rsatkichlari taqqoslamasi
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px]">
                  <span className="flex items-center gap-1.5" style={{ color: "var(--text-2)" }}>
                    <span
                      className="w-2.5 h-2.5 rounded-sm"
                      style={{ background: "var(--primary)" }}
                    />
                    Kirim
                  </span>
                  <span className="flex items-center gap-1.5" style={{ color: "var(--text-2)" }}>
                    <span
                      className="w-2.5 h-2.5 rounded-sm"
                      style={{ background: "var(--danger)" }}
                    />
                    Chiqim
                  </span>
                  {chartBuckets.some((b) => b.totalOutflow > 0) && (
                    <span className="flex items-center gap-1.5" style={{ color: "var(--text-2)" }}>
                      <span className="w-3 h-[2px] rounded-full" style={{ background: "var(--success)" }} />
                      Sof natija
                    </span>
                  )}
                </div>
              </div>

              {loading ? (
                <div
                  className="py-16 text-center text-[12px]"
                  style={{ color: "var(--text-3)" }}
                >
                  Grafik ma&apos;lumotlari yuklanmoqda...
                </div>
              ) : buckets.length === 0 ? (
                <div
                  className="py-16 text-center text-[12px]"
                  style={{ color: "var(--text-3)" }}
                >
                  Bu davrda kirim yoki chiqim operatsiyasi yo'q
                </div>
              ) : (
                <TrendChart
                  points={chartBuckets.map((b) => ({
                    key: b.key,
                    shortLabel:
                      periodMode === "kunlik"
                        ? String(Number(b.key.slice(8, 10)))
                        : MONTH_SHORT[Number(b.key.slice(5, 7)) - 1] ?? b.key.slice(5, 7),
                    label: b.label,
                    inflow: b.totalInflow,
                    outflow: b.totalOutflow,
                  }))}
                />
              )}
            </div>

            {/* To'lov usullari + Ovqatlanish turlari taqsimoti */}
            <div className="pms-panel p-5 flex flex-col gap-4">
              <div
                className="pb-3 border-b"
                style={{ borderColor: "var(--border-1)" }}
              >
                <h2
                  className="text-[14.5px] font-bold"
                  style={{ color: "var(--text-0)" }}
                >
                  To&apos;lov Usullari va Tariflar Ulushi
                </h2>
                <p
                  className="text-[11px] mt-0.5"
                  style={{ color: "var(--text-3)" }}
                >
                  Naqd, karta hamda ovqatlanish turlari bo&apos;yicha tahlil
                </p>
              </div>

              {/* Cash vs Card Progress */}
              <div
                className="rounded-[8px] border p-3.5 flex flex-col gap-2.5"
                style={{
                  background: "var(--bg-card-inner)",
                  borderColor: "var(--border-1)",
                }}
              >
                <div className="flex items-center justify-between text-[11.5px]">
                  <span style={{ color: "var(--text-2)" }}>
                    Naqd pul ulushi ({cashSharePct}%)
                  </span>
                  <strong style={{ color: "var(--text-0)" }}>
                    {formatSom(metrics.cashInflow)}
                  </strong>
                </div>
                <div
                  className="w-full h-2 rounded-full overflow-hidden"
                  style={{ background: "var(--bg-control)" }}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${cashSharePct}%`,
                      background: "var(--success)",
                    }}
                  />
                </div>

                <div className="flex items-center justify-between text-[11.5px] pt-1">
                  <span style={{ color: "var(--text-2)" }}>
                    Karta terminallari ulushi ({cardSharePct}%)
                  </span>
                  <strong style={{ color: "var(--text-0)" }}>
                    {formatSom(metrics.cardInflow)}
                  </strong>
                </div>
                <div
                  className="w-full h-2 rounded-full overflow-hidden"
                  style={{ background: "var(--bg-control)" }}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${cardSharePct}%`,
                      background: "var(--primary)",
                    }}
                  />
                </div>

                <div
                  className="text-[10.5px] pt-1"
                  style={{ color: "var(--text-3)" }}
                >
                  Aralash to&apos;lovlar soni: {metrics.mixedCount} ta
                </div>
              </div>

              {/* Board Breakdown */}
              <div className="flex flex-col gap-2">
                <div
                  className="text-[10px] font-semibold uppercase tracking-[0.06em]"
                  style={{ color: "var(--text-3)" }}
                >
                  Tarif Turlari Bo&apos;yicha Bronlar
                </div>
                {boardBreakdown.map((item) => (
                  <div
                    key={item.board}
                    className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] py-1.5 border-b border-dashed"
                    style={{ borderColor: "var(--border-1)" }}
                  >
                    <span style={{ color: "var(--text-1)" }}>
                      {item.label} ({item.count} ta)
                    </span>
                    <strong style={{ color: "var(--text-0)" }}>
                      {formatSom(item.revenue)}
                    </strong>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Detailed Financial Table + Room Category Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-4 items-start">
            <div className="pms-panel p-5 flex flex-col gap-3">
              <div
                className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b"
                style={{ borderColor: "var(--border-1)" }}
              >
                <div>
                  <h3
                    className="text-[14px] font-bold"
                    style={{ color: "var(--text-0)" }}
                  >
                    {periodMode === "kunlik"
                      ? "Kunlik Moliyaviy Xulosa Jadvali"
                      : "Oylik Moliyaviy Xulosa Jadvali"}
                  </h3>
                </div>
                <StatusPill label={`${buckets.length} davr`} tone="info" />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[11.5px]">
                  <thead>
                    <tr>
                      {[
                        "Davr",
                        "Soni",
                        "Naqd Kirim",
                        "Karta Kirim",
                        "Chiqim",
                        "Sof Natija",
                      ].map((h) => (
                        <th
                          key={h}
                          className="text-left px-3 py-2.5 text-[10px] font-semibold uppercase tracking-[0.06em] border-b whitespace-nowrap"
                          style={{
                            color: "var(--text-3)",
                            borderColor: "var(--border-1)",
                            background: "var(--bg-table-head)",
                          }}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {buckets.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-8 text-center text-[12px]"
                          style={{ color: "var(--text-3)" }}
                        >
                          Ma&apos;lumotlar mavjud emas
                        </td>
                      </tr>
                    ) : (
                      buckets.map((b) => (
                        <tr
                          key={b.key}
                          className="border-b"
                          style={{ borderColor: "var(--border-1)" }}
                        >
                          <td
                            className="px-3 py-2.5 font-semibold whitespace-nowrap"
                            style={{ color: "var(--text-0)" }}
                          >
                            {b.label}
                          </td>
                          <td
                            className="px-3 py-2.5"
                            style={{ color: "var(--text-2)" }}
                          >
                            {b.txCount} ta
                          </td>
                          <td
                            className="px-3 py-2.5 whitespace-nowrap"
                            style={{ color: "var(--text-1)" }}
                          >
                            {formatSom(b.cashInflow)}
                          </td>
                          <td
                            className="px-3 py-2.5 whitespace-nowrap"
                            style={{ color: "var(--text-1)" }}
                          >
                            {formatSom(b.cardInflow)}
                          </td>
                          <td
                            className="px-3 py-2.5 whitespace-nowrap"
                            style={{ color: "var(--danger-text)" }}
                          >
                            {b.totalOutflow > 0
                              ? `-${formatSom(b.totalOutflow)}`
                              : "0 so'm"}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <strong style={{ color: "var(--success-text)" }}>
                              {formatSom(b.netAmount)}
                            </strong>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Room Category Breakdown */}
            <div className="pms-panel p-5 flex flex-col gap-3">
              <div
                className="pb-3 border-b"
                style={{ borderColor: "var(--border-1)" }}
              >
                <h3
                  className="text-[14px] font-bold"
                  style={{ color: "var(--text-0)" }}
                >
                  Xona Toifalari Bo&apos;yicha Daromad
                </h3>
              </div>

              <div className="flex flex-col gap-2">
                {categoryBreakdown.map((item) => (
                  <div
                    key={item.category}
                    className="rounded-[6px] border px-3 py-2.5 flex items-center justify-between text-[12px] transition-all hover:-translate-y-0.5 hover:shadow-md"
                    style={{
                      background: "var(--bg-card-inner)",
                      borderColor: "var(--border-1)",
                    }}
                  >
                    <div>
                      <div
                        className="font-semibold"
                        style={{ color: "var(--text-0)" }}
                      >
                        {item.category}
                      </div>
                      <div
                        className="text-[10.5px]"
                        style={{ color: "var(--text-3)" }}
                      >
                        {item.count} ta faol bron
                      </div>
                    </div>
                    <strong style={{ color: "var(--text-0)" }}>
                      {formatSom(item.revenue)}
                    </strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
