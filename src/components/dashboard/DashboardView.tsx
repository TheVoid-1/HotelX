"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import { useActiveRole } from "@/components/shell/RoleContext";
import { KpiCard } from "@/components/ui/KpiCard";
import { supabase } from "@/lib/supabase/client";
import { formatCompactSom, formatSom } from "@/lib/format";
import {
  diffDaysIso,
  fetchDashboardBundle,
  getTodayIso,
  type DashboardBundle,
} from "./pmsData";
import { RoomMatrix } from "./RoomMatrix";
import { ActivityChronicle } from "./ActivityChronicle";
import {
  ExpectedGuestsCard,
  KassaSummaryCard,
} from "./DashboardBottomGrid";

export function DashboardView() {
  const { user } = useActiveRole();
  const [searchQuery, setSearchQuery] = useState("");
  const [bundle, setBundle] = useState<DashboardBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const data = await fetchDashboardBundle();
      setBundle(data);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Ma'lumotlarni yuklashda xatolik"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();

    const channel = supabase
      .channel("dashboard-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rooms" },
        () => void loadData()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "bookings" },
        () => void loadData()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "payments" },
        () => void loadData()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "audit_logs" },
        () => void loadData()
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [loadData]);

  const metrics = useMemo(() => {
    if (!bundle) return null;
    const todayIso = getTodayIso();
    const activeRooms = bundle.rooms.filter(
      (r) => r.operational_status === "faol"
    );

    const inHouseBookings = bundle.bookings.filter(
      (b) => b.status === "joylashgan"
    );
    const occupiedRoomIds = new Set(inHouseBookings.map((b) => b.room_id));
    const occupiedCount = activeRooms.filter((r) =>
      occupiedRoomIds.has(r.id)
    ).length;

    const occupancyPct =
      activeRooms.length > 0
        ? ((occupiedCount / activeRooms.length) * 100).toFixed(1)
        : "0.0";

    const expectedTodayCount = bundle.bookings.filter(
      (b) =>
        (b.status === "kutilmoqda" || b.status === "tasdiqlash_kutilmoqda") &&
        b.check_in_date <= todayIso
    ).length;

    let totalKirim = 0;
    let totalChiqim = 0;
    for (const p of bundle.payments) {
      if (p.direction === "kirim") totalKirim += Number(p.amount) || 0;
      else if (p.direction === "chiqim") totalChiqim += Number(p.amount) || 0;
    }
    const netRevenue = totalKirim - totalChiqim;

    const adrSourceBookings =
      inHouseBookings.length > 0
        ? inHouseBookings
        : bundle.bookings.filter((b) => b.status === "kutilmoqda");

    let adr = 0;
    if (adrSourceBookings.length > 0) {
      const sumNightly = adrSourceBookings.reduce((acc, b) => {
        const nights = Math.max(
          1,
          diffDaysIso(b.check_out_date, b.check_in_date)
        );
        return acc + b.total_amount / nights;
      }, 0);
      adr = Math.round(sumNightly / adrSourceBookings.length);
    } else if (activeRooms.length > 0) {
      adr = Math.round(
        activeRooms.reduce((s, r) => s + r.base_price, 0) / activeRooms.length
      );
    }

    const readyFreeRooms = activeRooms.filter(
      (r) => !occupiedRoomIds.has(r.id) && r.cleaning_status === "toza"
    );

    const cleaningQueue = bundle.rooms.filter(
      (r) => r.cleaning_status !== "toza"
    );
    const hasDamage = cleaningQueue.some((r) => r.cleaning_status === "zarar");

    return {
      occupancyPct,
      occupiedCount,
      activeRoomsCount: activeRooms.length,
      expectedTodayCount,
      netRevenue,
      totalKirim,
      adr,
      readyFreeRooms,
      totalRooms: bundle.rooms.length,
      cleaningQueue,
      hasDamage,
    };
  }, [bundle]);

  if (
    user.role === "xona_xizmatchisi" ||
    user.role === "xizmat_xodimi"
  ) {
    return (
      <AppShell
        title="Boshqaruv Markazi"
        searchPlaceholder="Xona, mehmon, telefon..."
      >
        <div className="pms-panel p-6 max-w-[560px]">
          <h2
            className="text-[15px] font-bold"
            style={{ color: "var(--text-0)" }}
          >
            Bo&apos;limga kirish cheklangan
          </h2>
          <p
            className="text-[12.5px] mt-1.5"
            style={{ color: "var(--text-2)" }}
          >
            Boshqaruv Markazi faqat Administrator va Resepsionist rollari uchun
            mo&apos;ljallangan. Siz o&apos;zingizga biriktirilgan ishchi
            bo&apos;limlardan foydalanishingiz mumkin.
          </p>
          <div className="flex flex-wrap gap-2 mt-4">
            {user.role === "xona_xizmatchisi" && (
              <Link
                href="/tozalash"
                className="btn-primary-gradient px-3.5 py-2 rounded-[6px] text-[12px] font-semibold"
              >
                Tozalash Xizmati
              </Link>
            )}
            {user.role === "xizmat_xodimi" && (
              <Link
                href="/xizmatlar"
                className="btn-primary-gradient px-3.5 py-2 rounded-[6px] text-[12px] font-semibold"
              >
                Xizmatlar va Vazifalar
              </Link>
            )}
            <Link
              href="/maoshlar"
              className="px-3.5 py-2 rounded-[6px] border text-[12px] font-medium"
              style={{
                background: "var(--bg-control)",
                borderColor: "var(--border-1)",
                color: "var(--text-1)",
              }}
            >
              Davomat va Maoshlar
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Boshqaruv Markazi"
      searchPlaceholder="Xona, mehmon, telefon..."
      onSearchChange={setSearchQuery}
    >
      <div className="flex flex-col gap-3.5 xl:h-full">
        {error && (
          <div
            className="pms-panel px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-[12px]"
            style={{
              borderColor: "var(--danger)",
              color: "var(--danger-text)",
            }}
          >
            <span>Ma&apos;lumot yuklashda xatolik: {error}</span>
            <button
              type="button"
              onClick={() => void loadData()}
              className="px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
              style={{
                background: "var(--bg-control)",
                borderColor: "var(--border-1)",
                color: "var(--text-0)",
              }}
            >
              <RefreshCw size={12} />
              <span>Qayta yuklash</span>
            </button>
          </div>
        )}

        {/* 5 KPI Cards (Real metrics only, no synthetic charts) */}
        <section className="pms-stagger grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 shrink-0 [&>*:last-child]:sm:col-span-2 lg:[&>*:last-child]:col-span-1">
          <KpiCard
            label="Sof Tushum"
            value={
              loading || !metrics ? "..." : formatCompactSom(metrics.netRevenue)
            }
            dot="success"
            progress={
              metrics && metrics.totalKirim > 0
                ? (Math.max(0, metrics.netRevenue) / metrics.totalKirim) * 100
                : 0
            }
            delta={
              metrics
                ? `Kirim: ${formatCompactSom(metrics.totalKirim)}`
                : undefined
            }
            sub={
              metrics
                ? `${metrics.occupiedCount} / ${metrics.activeRoomsCount} faol xona band`
                : "Yuklanmoqda..."
            }
          />

          <KpiCard
            label="Hozirgi Bandlik"
            value={loading || !metrics ? "..." : `${metrics.occupancyPct}%`}
            sub={
              metrics
                ? `${metrics.occupiedCount} / ${metrics.activeRoomsCount} band`
                : "Yuklanmoqda..."
            }
            dot="band"
            progress={metrics ? Number(metrics.occupancyPct) : 0}
          />

          <KpiCard
            label="O'rtacha narx"
            value={loading || !metrics ? "..." : formatCompactSom(metrics.adr)}
            dot="vip"
            delta={
              metrics && metrics.expectedTodayCount > 0
                ? `${metrics.expectedTodayCount} kirish`
                : undefined
            }
            sub="Bir sutka uchun"
          />

          <KpiCard
            label="Bo'sh Xonalar"
            value={
              loading || !metrics
                ? "..."
                : `${metrics.readyFreeRooms.length} xona`
            }
            dot="bosh"
            progress={
              metrics
                ? (metrics.readyFreeRooms.length / Math.max(1, metrics.activeRoomsCount)) * 100
                : 0
            }
            delta={
              metrics
                ? `${Math.round((metrics.readyFreeRooms.length / Math.max(1, metrics.activeRoomsCount)) * 100)}%`
                : undefined
            }
            sub={
              metrics
                ? `${metrics.totalRooms} xonadan tayyor`
                : "Yuklanmoqda..."
            }
          />

          <KpiCard
            label="Tozalash Navbati"
            value={
              loading || !metrics
                ? "..."
                : `${metrics.cleaningQueue.length} navbatda`
            }
            dot={metrics?.hasDamage ? "danger" : "warning"}
            progress={
              metrics
                ? (metrics.cleaningQueue.length / Math.max(1, metrics.totalRooms)) * 100
                : 0
            }
            delta={metrics?.hasDamage ? "Zarar bor" : "Nazorat"}
            sub={
              metrics
                ? metrics.cleaningQueue.length === 0
                  ? "Barcha xonalar toza"
                  : "Xizmat jarayonida"
                : "Yuklanmoqda..."
            }
          />
        </section>

        {/* Main 2-Column Workspace (Matrix + Expected Guests | Kassa + Chronicle) */}
        <section className="grid grid-cols-1 xl:grid-cols-[1.55fr_1fr] gap-4 items-start">
          <div className="flex flex-col gap-4 min-w-0">
            <RoomMatrix
              rooms={bundle?.rooms ?? []}
              bookings={bundle?.bookings ?? []}
              staff={bundle?.staff ?? []}
              searchQuery={searchQuery}
              userRole={user.role}
            />
            <ExpectedGuestsCard
              bookings={bundle?.bookings ?? []}
              searchQuery={searchQuery}
            />
          </div>

          <div className="flex flex-col gap-4 min-w-0">
            <KassaSummaryCard payments={bundle?.payments ?? []} />
            <ActivityChronicle
              logs={bundle?.auditLogs ?? []}
              searchQuery={searchQuery}
            />
          </div>
        </section>
      </div>
    </AppShell>
  );
}
