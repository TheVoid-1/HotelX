"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Globe, RefreshCw } from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import { useActiveRole } from "@/components/shell/RoleContext";
import { supabase } from "@/lib/supabase/client";
import { formatShortUzDate, formatSom } from "@/lib/format";
import {
  addDaysIso,
  diffDaysIso,
  fetchTaqvimBundle,
  formatUzMonthRange,
  getDayNumber,
  getTodayIso,
  getUzWeekday,
  type BookingWithDetails,
  type DashboardBundle,
} from "@/components/dashboard/pmsData";
import type { RoomItem } from "@/types/pms";
import { BookingDrawer } from "./BookingDrawer";
import { DatePicker } from "@/components/ui/DatePicker";
import { StatusPill, type DotTone } from "@/components/ui/StatusPill";

type RangePreset = "week" | "two_weeks" | "month" | "custom";

type RibbonKind = "inhouse" | "vip" | "wait" | "checkout" | "web_pending" | "checked_out";

interface PositionedRibbon {
  booking: BookingWithDetails;
  startCol: number;
  spanCols: number;
  lane: number;
  kind: RibbonKind;
  continuesLeft: boolean;
  continuesRight: boolean;
}

function getRibbonKind(
  b: BookingWithDetails,
  room: RoomItem,
  todayIso: string
): RibbonKind {
  if (b.status === "tasdiqlash_kutilmoqda") return "web_pending";
  if (b.status === "chiqgan") return "checked_out";
  if (b.status === "kutilmoqda") return "wait";
  if (b.status === "joylashgan" && b.check_out_date <= todayIso) {
    return "checkout";
  }
  if (b.guest?.is_vip || room.is_vip) return "vip";
  return "inhouse";
}

function getRibbonStyle(kind: RibbonKind): React.CSSProperties {
  if (kind === "web_pending") {
    return {
      background: "var(--info-tint)",
      border: "1px dashed var(--info)",
      borderLeft: "3px solid var(--info)",
      color: "var(--text-0)",
    };
  }
  if (kind === "vip") {
    return {
      background: "var(--vip-tint)",
      border: "1px solid var(--vip-line)",
      borderLeft: "3px solid var(--vip)",
      color: "var(--text-0)",
    };
  }
  if (kind === "wait") {
    return {
      background: "var(--warning-tint)",
      border: "1px solid var(--warning-line)",
      borderLeft: "3px solid var(--warning)",
      color: "var(--text-0)",
    };
  }
  if (kind === "checkout") {
    return {
      background: "var(--danger-tint)",
      border: "1px solid var(--danger-line)",
      borderLeft: "3px solid var(--danger)",
      color: "var(--text-0)",
    };
  }
  if (kind === "checked_out") {
    return {
      background: "var(--bg-control)",
      border: "1px solid var(--border-1)",
      borderLeft: "3px solid var(--text-3)",
      color: "var(--text-2)",
      opacity: 0.75,
    };
  }
  return {
    background: "var(--primary-subtle)",
    border: "1px solid var(--primary-border)",
    borderLeft: "3px solid var(--primary)",
    color: "var(--text-0)",
  };
}

function getRoomState(room: RoomItem): { label: string; tone: DotTone } {
  if (room.operational_status === "tamirda") return { label: "Ta'mirda", tone: "danger" };
  if (room.operational_status === "yopilgan") return { label: "Yopilgan", tone: "warning" };
  if (room.cleaning_status === "zarar") return { label: "Zarar", tone: "danger" };
  if (room.cleaning_status !== "toza") return { label: "Tozalash", tone: "warning" };
  if (room.is_vip) return { label: "VIP", tone: "vip" };
  return { label: "Tayyor", tone: "success" };
}

export function TaqvimView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const highlightedRoom = searchParams.get("xona") ?? "";
  const { user } = useActiveRole();

  const todayIso = useMemo(() => getTodayIso(), []);
  const [preset, setPreset] = useState<RangePreset>("week");
  const [rangeStart, setRangeStart] = useState<string>(() =>
    addDaysIso(getTodayIso(), -3)
  );
  const [customStart, setCustomStart] = useState<string>(() =>
    addDaysIso(getTodayIso(), -3)
  );
  const [customEnd, setCustomEnd] = useState<string>(() =>
    addDaysIso(getTodayIso(), 6)
  );
  const [floorFilter, setFloorFilter] = useState<number | "all">("all");
  const [searchQuery, setSearchQuery] = useState(highlightedRoom);

  const [bundle, setBundle] = useState<DashboardBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedBooking, setSelectedBooking] =
    useState<BookingWithDetails | null>(null);

  const loadData = useCallback(async () => {
    try {
      const data = await fetchTaqvimBundle();
      setBundle(data);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Taqvim ma'lumotlarini yuklashda xatolik"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();

    const channel = supabase
      .channel("taqvim-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "bookings" },
        () => void loadData()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rooms" },
        () => void loadData()
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [loadData]);

  const totalDays = useMemo(() => {
    if (preset === "week") return 8;
    if (preset === "two_weeks") return 14;
    if (preset === "month") return 30;
    const raw = diffDaysIso(customEnd, customStart) + 1;
    return Math.min(45, Math.max(1, raw));
  }, [preset, customStart, customEnd]);

  const effectiveStart = preset === "custom" ? customStart : rangeStart;
  const days = useMemo(
    () => Array.from({ length: totalDays }, (_, i) => addDaysIso(effectiveStart, i)),
    [effectiveStart, totalDays]
  );
  const rangeEnd = days[days.length - 1] ?? effectiveStart;

  const handlePresetChange = (next: RangePreset) => {
    setPreset(next);
    if (next === "week") {
      setRangeStart(addDaysIso(todayIso, -3));
    } else if (next === "two_weeks") {
      setRangeStart(addDaysIso(todayIso, -3));
    } else if (next === "month") {
      setRangeStart(addDaysIso(todayIso, -5));
    } else {
      setCustomStart(rangeStart);
      setCustomEnd(addDaysIso(rangeStart, 9));
    }
  };

  const stepRange = (direction: -1 | 1) => {
    const step = preset === "month" ? 14 : preset === "two_weeks" ? 7 : 4;
    if (preset === "custom") {
      setCustomStart((prev) => addDaysIso(prev, direction * step));
      setCustomEnd((prev) => addDaysIso(prev, direction * step));
    } else {
      setRangeStart((prev) => addDaysIso(prev, direction * step));
    }
  };

  const jumpToToday = () => {
    if (preset === "custom") {
      const span = Math.max(1, diffDaysIso(customEnd, customStart));
      setCustomStart(addDaysIso(todayIso, -2));
      setCustomEnd(addDaysIso(todayIso, Math.max(1, span - 2)));
    } else if (preset === "month") {
      setRangeStart(addDaysIso(todayIso, -5));
    } else {
      setRangeStart(addDaysIso(todayIso, -3));
    }
  };

  const bookingsById = useMemo(
    () => new Map((bundle?.bookings ?? []).map((b) => [b.id, b])),
    [bundle]
  );

  // Barcha bron + ko'p xonali booking_rooms qatorlarini xona kesimida yig'ish
  const expandedEntries = useMemo(() => {
    if (!bundle) return [];
    const list: BookingWithDetails[] = [];
    const seenKeys = new Set<string>();

    for (const br of bundle.bookingRooms ?? []) {
      const parent = bookingsById.get(br.booking_id);
      if (!parent || parent.status === "bekor_qilingan" || br.status === "bekor_qilingan") {
        continue;
      }
      const key = `${br.booking_id}:${br.room_id}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      list.push({
        ...parent,
        room_id: br.room_id,
        check_in_date: br.check_in_date || parent.check_in_date,
        check_out_date: br.check_out_date || parent.check_out_date,
        status: br.status || parent.status,
      });
    }

    for (const b of bundle.bookings) {
      if (b.status === "bekor_qilingan") continue;
      const key = `${b.id}:${b.room_id}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      list.push(b);
    }
    return list;
  }, [bundle, bookingsById]);

  const rooms = useMemo(() => {
    if (!bundle) return [];
    const q = searchQuery.trim().toLowerCase();
    const sorted = [...bundle.rooms].sort((a, b) => {
      if (b.floor !== a.floor) return b.floor - a.floor;
      return a.room_number.localeCompare(b.room_number);
    });

    return sorted.filter((room) => {
      if (floorFilter !== "all" && room.floor !== floorFilter) return false;
      if (!q) return true;
      const roomBookings = expandedEntries.filter((b) => b.room_id === room.id);
      const guestMatch = roomBookings.some(
        (b) =>
          (b.guest?.full_name ?? "").toLowerCase().includes(q) ||
          b.booking_code.toLowerCase().includes(q)
      );
      return (
        room.room_number.toLowerCase().includes(q) ||
        room.category.toLowerCase().includes(q) ||
        guestMatch
      );
    });
  }, [bundle, expandedEntries, floorFilter, searchQuery]);

  const legendCounts = useMemo(() => {
    if (!bundle) {
      return { inhouse: 0, vip: 0, wait: 0, checkout: 0, webPending: 0 };
    }
    const roomById = new Map(bundle.rooms.map((r) => [r.id, r]));
    let inhouse = 0;
    let vip = 0;
    let wait = 0;
    let checkout = 0;
    let webPending = 0;

    for (const b of bundle.bookings) {
      if (b.status === "bekor_qilingan" || b.status === "chiqgan") continue;
      const room = roomById.get(b.room_id);
      if (!room) continue;
      const kind = getRibbonKind(b, room, todayIso);
      if (kind === "web_pending") webPending += 1;
      else if (kind === "checkout") checkout += 1;
      else if (kind === "vip") vip += 1;
      else if (kind === "wait") wait += 1;
      else if (kind === "inhouse") inhouse += 1;
    }
    return { inhouse, vip, wait, checkout, webPending };
  }, [bundle, todayIso]);

  const ribbonsByRoomId = useMemo(() => {
    const map = new Map<string, { lanes: number; items: PositionedRibbon[] }>();
    if (!bundle) return map;

    for (const room of rooms) {
      const roomBookings = expandedEntries
        .filter(
          (b) => b.room_id === room.id && b.status !== "bekor_qilingan"
        )
        .sort((a, b) => a.check_in_date.localeCompare(b.check_in_date));

      const positioned: PositionedRibbon[] = [];
      const laneEndCols: number[] = [];

      for (const b of roomBookings) {
        const startDiff = diffDaysIso(b.check_in_date, effectiveStart);
        const rawEndDiff = diffDaysIso(b.check_out_date, effectiveStart);
        const endDiff = Math.max(startDiff + 1, rawEndDiff);

        if (endDiff <= 0 || startDiff >= totalDays) continue;

        const clampedStart = Math.max(0, startDiff);
        const clampedEnd = Math.min(totalDays, endDiff);
        const spanCols = Math.max(1, clampedEnd - clampedStart);

        let lane = laneEndCols.findIndex((endCol) => endCol <= clampedStart);
        if (lane === -1) {
          lane = laneEndCols.length;
          laneEndCols.push(clampedEnd);
        } else {
          laneEndCols[lane] = clampedEnd;
        }

        positioned.push({
          booking: b,
          startCol: clampedStart,
          spanCols,
          lane,
          kind: getRibbonKind(b, room, todayIso),
          continuesLeft: startDiff < 0,
          continuesRight: endDiff > totalDays,
        });
      }

      map.set(room.id, {
        lanes: Math.max(1, laneEndCols.length),
        items: positioned,
      });
    }

    return map;
  }, [bundle, expandedEntries, rooms, effectiveStart, totalDays, todayIso]);

  const minColWidth = totalDays > 16 ? 52 : totalDays > 10 ? 74 : 96;
  const gridMinWidth = 200 + totalDays * minColWidth;
  const todayColIdx = days.indexOf(todayIso);

  if (
    user.role === "xona_xizmatchisi" ||
    user.role === "xizmat_xodimi"
  ) {
    return (
      <AppShell
        title="Xonalar Taqvimi"
        searchPlaceholder="Xona raqami, mehmon..."
      >
        <div className="pms-panel p-6 max-w-[540px]">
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
            Xonalar Taqvimi faqat Administrator va Resepsionist uchun ochiq.
          </p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Xonalar Taqvimi"
      searchPlaceholder="Xona raqami, mehmon..."
      onSearchChange={setSearchQuery}
    >
      <div className="flex flex-col gap-3 lg:h-full">
        {/* Controls Bar */}
        <div className="pms-panel px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => stepRange(-1)}
              className="px-2.5 py-1.5 rounded-[5px] border text-[11.5px] font-medium cursor-pointer"
              style={{
                background: "var(--bg-control)",
                borderColor: "var(--border-1)",
                color: "var(--text-2)",
              }}
            >
              &larr; Oldingi
            </button>
            <button
              type="button"
              onClick={jumpToToday}
              className="px-3 py-1.5 rounded-[5px] border text-[11.5px] font-semibold cursor-pointer"
              style={{
                background: "var(--primary-subtle)",
                borderColor: "var(--primary-border)",
                color: "var(--text-0)",
              }}
            >
              Bugun
            </button>
            <button
              type="button"
              onClick={() => stepRange(1)}
              className="px-2.5 py-1.5 rounded-[5px] border text-[11.5px] font-medium cursor-pointer"
              style={{
                background: "var(--bg-control)",
                borderColor: "var(--border-1)",
                color: "var(--text-2)",
              }}
            >
              Keyingi &rarr;
            </button>

            <span
              className="text-[13px] font-bold ml-1.5"
              style={{ color: "var(--text-0)" }}
            >
              {formatUzMonthRange(effectiveStart, rangeEnd)}
            </span>

            {/* Range Preset Tabs */}
            <div
              className="flex flex-wrap items-center p-0.5 rounded-[6px] border gap-0.5 sm:ml-1 max-w-full"
              style={{
                background: "var(--bg-control)",
                borderColor: "var(--border-1)",
              }}
            >
              {(
                [
                  { id: "week", label: "Haftalik" },
                  { id: "two_weeks", label: "2 Haftalik" },
                  { id: "month", label: "Oylik" },
                  { id: "custom", label: "Erkin oraliq" },
                ] as const
              ).map((tab) => {
                const active = preset === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handlePresetChange(tab.id)}
                    className="px-2.5 py-1 rounded-[4px] text-[10.5px] transition-colors cursor-pointer"
                    style={{
                      background: active
                        ? "var(--bg-surface)"
                        : "transparent",
                      color: active ? "var(--text-0)" : "var(--text-2)",
                      fontWeight: active ? 600 : 500,
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Custom Date Pickers */}
            {preset === "custom" && (
              <div className="flex flex-wrap items-center gap-1.5 sm:ml-1">
                <DatePicker
                  value={customStart}
                  clearable={false}
                  ariaLabel="Boshlanish sanasi"
                  className="w-[150px]"
                  onChange={(val) => {
                    if (!val) return;
                    setCustomStart(val);
                    if (val > customEnd) setCustomEnd(val);
                  }}
                />
                <span className="text-[11px]" style={{ color: "var(--text-3)" }}>
                  &ndash;
                </span>
                <DatePicker
                  value={customEnd}
                  minDate={customStart}
                  clearable={false}
                  ariaLabel="Tugash sanasi"
                  className="w-[150px]"
                  onChange={(val) => {
                    if (!val) return;
                    setCustomEnd(val < customStart ? customStart : val);
                  }}
                />
              </div>
            )}

            {/* Floor Filter */}
            <div
              className="flex flex-wrap items-center p-0.5 rounded-[6px] border gap-0.5 max-w-full"
              style={{
                background: "var(--bg-control)",
                borderColor: "var(--border-1)",
              }}
            >
              {(["all", 3, 2, 1] as const).map((fl) => {
                const active = floorFilter === fl;
                return (
                  <button
                    key={String(fl)}
                    type="button"
                    onClick={() => setFloorFilter(fl)}
                    className="px-2 py-1 rounded-[4px] text-[10px] cursor-pointer"
                    style={{
                      background: active
                        ? "var(--bg-surface)"
                        : "transparent",
                      color: active ? "var(--text-0)" : "var(--text-2)",
                      fontWeight: active ? 600 : 500,
                    }}
                  >
                    {fl === "all" ? "Barcha qavat" : `${fl}-qavat`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-3.5 text-[10.5px]">
            <span
              className="flex items-center gap-1.5"
              style={{ color: "var(--text-2)" }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: "var(--primary)" }}
              />
              Yashamoqda ({legendCounts.inhouse})
            </span>
            <span
              className="flex items-center gap-1.5"
              style={{ color: "var(--text-2)" }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: "var(--vip)" }}
              />
              VIP Platinum ({legendCounts.vip})
            </span>
            <span
              className="flex items-center gap-1.5"
              style={{ color: "var(--text-2)" }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: "var(--warning)" }}
              />
              Kutilmoqda ({legendCounts.wait})
            </span>
            <span
              className="flex items-center gap-1.5"
              style={{ color: "var(--text-2)" }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: "var(--danger)" }}
              />
              Chiqish ({legendCounts.checkout})
            </span>
            <span
              className="flex items-center gap-1.5"
              style={{ color: "var(--text-2)" }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: "var(--info)" }}
              />
              Veb-onlayn ({legendCounts.webPending})
            </span>
          </div>
        </div>

        {error && (
          <div
            className="pms-panel px-4 py-2.5 flex items-center justify-between text-[12px]"
            style={{
              borderColor: "var(--danger)",
              color: "var(--danger-text)",
            }}
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadData()}
              className="px-2.5 py-1 rounded border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              style={{
                background: "var(--bg-control)",
                borderColor: "var(--border-1)",
                color: "var(--text-0)",
              }}
            >
              <RefreshCw size={12} />
              <span>Yangilash</span>
            </button>
          </div>
        )}

        {/* Gantt Board */}
        <div className="pms-panel flex-1 min-h-[460px] lg:min-h-0 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-auto">
            <div style={{ minWidth: `${gridMinWidth}px` }}>
              {/* Sticky Day Headers */}
              <div
                className="grid sticky top-0 z-30 border-b h-[48px]"
                style={{
                  gridTemplateColumns: `var(--taqvim-room-col, 132px) repeat(${totalDays}, minmax(${minColWidth}px, 1fr))`,
                  background: "var(--bg-table-head)",
                  borderColor: "var(--border-1)",
                }}
              >
                <div
                  className="sticky left-0 z-40 flex items-center justify-between px-2.5 sm:px-4 border-r text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.06em]"
                  style={{
                    background: "var(--bg-table-head)",
                    borderColor: "var(--border-1)",
                    color: "var(--text-3)",
                  }}
                >
                  <span>Xonalar ({rooms.length})</span>
                  {highlightedRoom && (
                    <Link
                      href="/taqvim"
                      onClick={() => setSearchQuery("")}
                      className="text-[9.5px] font-medium normal-case"
                      style={{ color: "var(--primary)" }}
                    >
                      Barchasi
                    </Link>
                  )}
                </div>

                {days.map((dayIso) => {
                  const isToday = dayIso === todayIso;
                  const weekday = getUzWeekday(dayIso);
                  const dayNum = getDayNumber(dayIso);
                  return (
                    <div
                      key={dayIso}
                      className="flex flex-col items-center justify-center border-r px-1"
                      style={{
                        borderColor: "var(--border-2)",
                        background: isToday
                          ? "var(--primary-subtle)"
                          : "transparent",
                        boxShadow: isToday
                          ? "inset 1px 0 0 var(--primary), inset -1px 0 0 var(--primary)"
                          : undefined,
                        borderBottom: isToday
                          ? "2px solid var(--primary)"
                          : undefined,
                      }}
                    >
                      <span
                        className="text-[10.5px] font-semibold uppercase truncate max-w-full"
                        style={{ color: "var(--text-3)" }}
                      >
                        {totalDays > 16 ? weekday.slice(0, 3) : weekday}
                      </span>
                      <span
                        className="text-[12.5px] font-bold"
                        style={{ color: "var(--text-0)" }}
                      >
                        {isToday && totalDays <= 14
                          ? `${dayNum} · Bugun`
                          : dayNum}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Rows */}
              {loading ? (
                <div
                  className="py-12 text-center text-[12px]"
                  style={{ color: "var(--text-3)" }}
                >
                  Xonalar taqvimi yuklanmoqda...
                </div>
              ) : rooms.length === 0 ? (
                <div
                  className="py-12 text-center text-[12px]"
                  style={{ color: "var(--text-3)" }}
                >
                  Tanlangan filtr bo&apos;yicha xona topilmadi
                </div>
              ) : (
                rooms.map((room, roomIdx) => {
                  const rowInfo = ribbonsByRoomId.get(room.id) ?? {
                    lanes: 1,
                    items: [],
                  };
                  const rowHeight = Math.max(48, rowInfo.lanes * 40 + 8);
                  const isInactive = room.operational_status !== "faol";
                  const isHighlighted =
                    highlightedRoom !== "" &&
                    room.room_number === highlightedRoom;

                  return (
                    <div
                      key={room.id}
                      className="grid border-b relative"
                      style={{
                        gridTemplateColumns: `var(--taqvim-room-col, 132px) 1fr`,
                        minHeight: `${rowHeight}px`,
                        borderColor: "var(--border-2)",
                        background: isHighlighted
                          ? "var(--primary-subtle)"
                          : "transparent",
                      }}
                    >
                      {/* Sticky Left Room Cell */}
                      <div
                        className="sticky left-0 z-20 px-2.5 sm:px-3.5 py-2 flex items-center justify-between gap-1 border-r"
                        style={{
                          background: "var(--bg-surface)",
                          borderColor: "var(--border-2)",
                        }}
                      >
                        <div className="min-w-0">
                          <div
                            className="text-[12.5px] font-bold truncate"
                            style={{ color: "var(--text-0)" }}
                          >
                            {room.room_number}-xona
                          </div>
                          <div
                            className="text-[11px] truncate"
                            style={{ color: "var(--text-3)" }}
                          >
                            {room.category}
                          </div>
                        </div>

                        <div className="shrink-0 max-w-[76px] flex">
                          <StatusPill {...getRoomState(room)} compact hideDot />
                        </div>
                      </div>

                      {/* Day Slots & Ribbons Track */}
                      <div
                        className="grid relative"
                        style={{
                          gridTemplateColumns: `repeat(${totalDays}, minmax(${minColWidth}px, 1fr))`,
                        }}
                      >
                        {days.map((dayIso) => {
                          const isToday = dayIso === todayIso;
                          return (
                            <button
                              key={dayIso}
                              type="button"
                              disabled={isInactive}
                              onClick={() => {
                                if (!isInactive) {
                                  router.push(
                                    `/bronlar?yangi=1&room=${room.id}&date=${dayIso}`
                                  );
                                }
                              }}
                              title={
                                isInactive
                                  ? `${room.room_number}-xona hozir faol emas`
                                  : `${room.room_number}-xona · ${formatShortUzDate(dayIso)} uchun yangi bron`
                              }
                              className="border-r h-full text-left transition-colors hover:bg-[var(--bg-hover)] disabled:cursor-not-allowed cursor-pointer"
                              style={{
                                borderColor: "var(--border-2)",
                                background: isToday
                                  ? "color-mix(in srgb, var(--primary) 8%, transparent)"
                                  : undefined,
                                boxShadow: isToday
                                  ? "inset 1px 0 0 var(--primary-border), inset -1px 0 0 var(--primary-border)"
                                  : undefined,
                              }}
                            />
                          );
                        })}

                        {/* Non-clean / Maintenance Marker on Today Column */}
                        {todayColIdx !== -1 &&
                          rowInfo.items.length === 0 &&
                          (isInactive || room.cleaning_status !== "toza") && (
                            <div
                              className="absolute inset-y-0 flex items-center justify-center pointer-events-none px-0.5 min-w-0"
                              style={{
                                left: `${(todayColIdx / totalDays) * 100}%`,
                                width: `${(1 / totalDays) * 100}%`,
                              }}
                            >
                              <StatusPill {...getRoomState(room)} compact hideDot />
                            </div>
                          )}

                        {/* Booking Ribbons */}
                        {rowInfo.items.map((item) => {
                          const b = item.booking;
                          const nights = Math.max(
                            1,
                            diffDaysIso(b.check_out_date, b.check_in_date)
                          );
                          const leftPct = (item.startCol / totalDays) * 100;
                          const widthPct = (item.spanCols / totalDays) * 100;
                          const topPx = 6 + item.lane * 38;
                          const tipAbove = roomIdx > 0 && roomIdx >= rooms.length - 2;
                          const tipRight = item.startCol >= totalDays / 2;

                          return (
                            <div
                              key={b.id}
                              className="group absolute h-[32px] z-10 hover:z-[19] focus-within:z-[19]"
                              style={{
                                left: `calc(${leftPct}% + 3px)`,
                                width: `calc(${widthPct}% - 6px)`,
                                top: `${topPx}px`,
                                // Lenta ranglari shaffof: ostidagi "bugun" ustuni ko'rinmasligi uchun qattiq fon
                                background: "var(--bg-surface)",
                                borderRadius: 5,
                              }}
                            >
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedBooking(b);
                              }}
                              aria-label={`${b.guest?.full_name ?? "Mehmon"} · ${b.booking_code} · ${formatShortUzDate(b.check_in_date)} - ${formatShortUzDate(b.check_out_date)} (${nights} kun) · ${formatSom(b.total_amount)}`}
                              className="w-full h-full rounded-[5px] px-2.5 flex items-center justify-between gap-2 text-[11px] font-medium cursor-pointer transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-lg group-hover:brightness-110 active:scale-[0.98] overflow-hidden"
                              style={getRibbonStyle(item.kind)}
                            >
                              <span className="flex items-center gap-1.5 min-w-0 truncate">
                                {item.continuesLeft && (
                                  <span style={{ color: "var(--text-3)" }}>
                                    &larr;
                                  </span>
                                )}
                                {item.kind === "web_pending" && (
                                  <span
                                    className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0"
                                    style={{
                                      background: "var(--info-line)",
                                      color: "var(--info-text)",
                                    }}
                                  >
                                    <Globe size={9} />
                                    {item.spanCols >= 2 && totalDays <= 14 ? "Tasdiqlanmagan" : null}
                                  </span>
                                )}
                                <span className="truncate font-semibold">
                                  {b.guest?.full_name ?? "Mehmon"}
                                </span>
                                {totalDays <= 14 && item.spanCols >= 2 && (
                                  <span
                                    className="text-[10px] shrink-0"
                                    style={{ color: "var(--text-2)" }}
                                  >
                                    · {b.board_type} · {b.booking_code}
                                    {item.kind === "wait"
                                      ? " (Kutilmoqda)"
                                      : item.kind === "checkout"
                                        ? " (Chiqish)"
                                        : ""}
                                  </span>
                                )}
                              </span>

                              {item.spanCols >= 3 && totalDays <= 14 && (
                                <span
                                  className="text-[9.5px] shrink-0 hidden sm:inline"
                                  style={{ color: "var(--text-2)" }}
                                >
                                  {formatShortUzDate(b.check_in_date)} -{" "}
                                  {formatShortUzDate(b.check_out_date)} ({nights}k)
                                  {item.continuesRight ? " ->" : ""}
                                </span>
                              )}
                            </button>
                              <div
                                role="tooltip"
                                className={`pointer-events-none absolute hidden group-hover:block group-focus-within:block w-max max-w-[260px] rounded-[8px] border px-3 py-2 text-[11px] leading-relaxed shadow-xl ${tipAbove ? "bottom-full mb-1.5" : "top-full mt-1"} ${tipRight ? "right-0" : "left-0"}`}
                                style={{
                                  background: "var(--bg-surface)",
                                  borderColor: "var(--border-2)",
                                  color: "var(--text-2)",
                                }}
                              >
                                <div className="text-[12px] font-bold" style={{ color: "var(--text-0)" }}>
                                  {b.guest?.full_name ?? "Mehmon"}
                                </div>
                                <div>{b.booking_code} · {b.board_type}</div>
                                <div>
                                  {formatShortUzDate(b.check_in_date)} - {formatShortUzDate(b.check_out_date)} ({nights} kun)
                                </div>
                                <div className="font-semibold" style={{ color: "var(--text-0)" }}>
                                  {formatSom(b.total_amount)}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      <BookingDrawer
        booking={selectedBooking}
        onClose={() => setSelectedBooking(null)}
        onUpdated={() => {
          void loadData();
          setSelectedBooking(null);
        }}
        actorName={user.fullName}
        actorRole={user.role}
      />
    </AppShell>
  );
}
