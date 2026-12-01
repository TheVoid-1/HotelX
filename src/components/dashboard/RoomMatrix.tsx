"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { X, CalendarDays, BedDouble, Sparkles, ArrowUpRight } from "lucide-react";
import { StatusPill } from "@/components/ui/StatusPill";
import { formatShortUzDate, formatSom } from "@/lib/format";
import { BOARD_LABELS, type RoomItem, type StaffMember, type StaffRole } from "@/types/pms";
import {
  computeRoomDisplayState,
  diffDaysIso,
  type BookingWithDetails,
  type RoomDisplayState,
} from "./pmsData";

type StatusKey =
  | "band"
  | "bosh"
  | "tozalanmoqda"
  | "tekshiruv"
  | "kutilmoqda"
  | "zarar"
  | "tamir";

type MatrixFilter = "all" | StatusKey | "vip";

function statusKeyOf(state: RoomDisplayState): StatusKey {
  if (state.categoryGroup === "tamir") return "tamir";
  if (state.categoryGroup === "band") return "band";
  switch (state.badgeLabel) {
    case "Zarar":
      return "zarar";
    case "Tozalanmoqda":
      return "tozalanmoqda";
    case "Tekshiruv":
      return "tekshiruv";
    case "Kutilmoqda":
    case "Veb-bron":
      return "kutilmoqda";
    default:
      return "bosh";
  }
}

function isVipRoom(room: RoomItem, state: RoomDisplayState): boolean {
  return Boolean(room.is_vip || state.activeBooking?.guest?.is_vip);
}

const LEGEND: { key: StatusKey | "vip"; label: string; dot: string }[] = [
  { key: "band", label: "Band", dot: "var(--pill-busy-dot)" },
  { key: "bosh", label: "Bo'sh", dot: "var(--pill-calm-dot)" },
  { key: "tozalanmoqda", label: "Tozalanmoqda", dot: "var(--pill-amber-dot)" },
  { key: "tekshiruv", label: "Tekshiruv", dot: "var(--pill-amber-dot)" },
  { key: "kutilmoqda", label: "Kutilmoqda", dot: "var(--pill-amber-dot)" },
  { key: "zarar", label: "Zarar", dot: "var(--pill-ruby-dot)" },
  { key: "vip", label: "VIP", dot: "var(--pill-vip-dot)" },
];

interface RoomMatrixProps {
  rooms: RoomItem[];
  bookings: BookingWithDetails[];
  staff: StaffMember[];
  searchQuery: string;
  userRole: StaffRole;
}

const FLOOR_TITLES: Record<number, { title: string; rightLabel: string }> = {
  3: {
    title: "3-Qavat · Royal Villa va Presidential Suitlar",
    rightLabel: "VIP Rezidensiya",
  },
  2: {
    title: "2-Qavat · Deluxe va Executive Suitlar",
    rightLabel: "",
  },
  1: {
    title: "1-Qavat · Classic King va Deluxe Suitlar",
    rightLabel: "",
  },
};

export function RoomMatrix({
  rooms,
  bookings,
  staff,
  searchQuery,
  userRole,
}: RoomMatrixProps) {
  const [filter, setFilter] = useState<MatrixFilter>("all");
  const [hoveredRoom, setHoveredRoom] = useState<{
    room: RoomItem;
    state: RoomDisplayState;
  } | null>(null);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!selectedRoomId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedRoomId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedRoomId]);

  const staffById = useMemo(
    () => new Map(staff.map((s) => [s.id, s])),
    [staff]
  );

  const computedRooms = useMemo(() => {
    return rooms.map((room) => ({
      room,
      state: computeRoomDisplayState(room, bookings, staffById),
    }));
  }, [rooms, bookings, staffById]);

  const counts = useMemo(() => {
    const c: Record<StatusKey | "vip", number> = {
      band: 0,
      bosh: 0,
      tozalanmoqda: 0,
      tekshiruv: 0,
      kutilmoqda: 0,
      zarar: 0,
      tamir: 0,
      vip: 0,
    };
    for (const item of computedRooms) {
      c[statusKeyOf(item.state)] += 1;
      if (isVipRoom(item.room, item.state)) c.vip += 1;
    }
    return c;
  }, [computedRooms]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchesRoom = (room: RoomItem, state: RoomDisplayState): boolean => {
    if (filter === "vip") {
      if (!isVipRoom(room, state)) return false;
    } else if (filter !== "all" && statusKeyOf(state) !== filter) {
      return false;
    }
    if (!normalizedQuery) return true;
    const guestName =
      state.activeBooking?.guest?.full_name ??
      state.upcomingBooking?.guest?.full_name ??
      "";
    const guestPhone =
      state.activeBooking?.guest?.phone ??
      state.upcomingBooking?.guest?.phone ??
      "";
    return (
      room.room_number.toLowerCase().includes(normalizedQuery) ||
      room.category.toLowerCase().includes(normalizedQuery) ||
      guestName.toLowerCase().includes(normalizedQuery) ||
      guestPhone.toLowerCase().includes(normalizedQuery)
    );
  };

  const floors = useMemo(() => {
    const floorNums = Array.from(new Set(rooms.map((r) => r.floor))).sort(
      (a, b) => b - a
    );
    return floorNums.map((floorNum) => ({
      floorNum,
      items: computedRooms.filter((item) => item.room.floor === floorNum),
    }));
  }, [rooms, computedRooms]);

  const selectedItem = useMemo(
    () => computedRooms.find((item) => item.room.id === selectedRoomId) ?? null,
    [computedRooms, selectedRoomId]
  );

  const toggleFilter = (target: MatrixFilter) => {
    setFilter((prev) => (prev === target ? "all" : target));
  };

  return (
    <div className="pms-panel p-4 flex flex-col min-h-0 relative">
      {/* Header */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b shrink-0"
        style={{ borderColor: "var(--border-1)" }}
      >
        <div className="flex items-center gap-2">
          <h2
            className="text-[14px] font-medium"
            style={{ color: "var(--text-0)" }}
          >
            Xonalar Matritsasi ({rooms.length} Xona)
          </h2>
          <span className="text-[12px]" style={{ color: "var(--text-meta)" }}>
            Qavatlar kesimida jonli holat
          </span>
        </div>

        {/* Interactive Legend Filter (aniq sanoq bilan) */}
        <div className="flex flex-wrap items-center gap-1 text-[11.5px]">
          {LEGEND.map(({ key, label, dot }) => {
            const active = filter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => toggleFilter(key)}
                aria-pressed={active}
                className="inline-flex items-center gap-1.5 px-2 py-[3px] rounded-full border pms-chip-hover tabular-nums"
                style={{
                  background: active ? "var(--bg-active-tab)" : "transparent",
                  borderColor: active ? "var(--border-2)" : "transparent",
                  color: active ? "var(--text-0)" : "var(--text-2)",
                }}
              >
                <span
                  aria-hidden
                  className="w-[5px] h-[5px] rounded-full"
                  style={{ background: dot }}
                />
                <span>{label}</span>
                <span style={{ color: active ? "var(--text-1)" : "var(--text-3)" }}>
                  {counts[key]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Floors Grid */}
      <div className="flex flex-col gap-3 mt-3 overflow-y-auto overflow-x-hidden flex-1 pr-0.5">
        {floors.map(({ floorNum, items }) => {
          const meta = FLOOR_TITLES[floorNum] ?? {
            title: `${floorNum}-Qavat`,
            rightLabel: "",
          };
          return (
            <div key={floorNum} className="flex flex-col gap-1.5">
              <div
                className="flex flex-wrap items-center justify-between gap-1 text-[12px] font-normal"
                style={{ color: "var(--text-meta)" }}
              >
                <span>{meta.title}</span>
                <span
                  className="tabular-nums"
                  style={{
                    color:
                      floorNum === 3 ? "var(--accent)" : "var(--text-meta)",
                  }}
                >
                  {meta.rightLabel || `${items.length} xona`}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 gap-1.5">
                {items.map(({ room, state }) => {
                  const isMatch = matchesRoom(room, state);
                  const isSelected = selectedRoomId === room.id;
                  const isDamage = statusKeyOf(state) === "zarar";
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => setSelectedRoomId(room.id)}
                      onMouseEnter={() => setHoveredRoom({ room, state })}
                      onMouseLeave={() => setHoveredRoom(null)}
                      data-selected={isSelected}
                      data-damage={isDamage}
                      className="pms-tile pms-room-tile text-left border px-2.5 py-2 flex flex-col gap-1 min-w-0"
                      style={{
                        background: "var(--bg-card-inner)",
                        opacity: isMatch ? 1 : 0.28,
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-x-1.5 gap-y-0.5">
                        <span
                          className="text-[13px] font-semibold leading-tight tabular-nums shrink-0"
                          style={{ color: "var(--text-0)" }}
                        >
                          {room.room_number}
                        </span>
                        <StatusPill
                          label={
                            state.badgeLabel === "Tozalanmoqda"
                              ? "Tozalash"
                              : state.badgeLabel
                          }
                          tone={state.dotTone}
                          plain
                        />
                      </div>

                      <span
                        className="text-[10.5px] leading-[1.2] truncate"
                        style={{ color: "var(--text-meta)" }}
                      >
                        {room.category}
                      </span>

                      <span
                        className="text-[11px] font-normal truncate"
                        style={{
                          color: isDamage
                            ? "var(--status-damage-text)"
                            : state.subtitle === "Tayyor"
                              ? "var(--text-meta)"
                              : "var(--text-2)",
                        }}
                      >
                        {state.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Hover Preview Strip */}
      <div
        className="mt-2.5 pt-2 border-t flex flex-wrap items-center justify-between gap-2 text-[11px] min-h-[28px]"
        style={{ borderColor: "var(--border-1)" }}
      >
        {hoveredRoom ? (
          <>
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="font-bold"
                style={{ color: "var(--text-0)" }}
              >
                {hoveredRoom.room.room_number}-xona ({hoveredRoom.room.category})
              </span>
              <span style={{ color: "var(--text-3)" }}>·</span>
              <span style={{ color: "var(--text-2)" }}>
                {formatSom(hoveredRoom.room.base_price)} / sutka
              </span>
              {(hoveredRoom.state.activeBooking ||
                hoveredRoom.state.upcomingBooking) && (
                <>
                  <span style={{ color: "var(--text-3)" }}>·</span>
                  <span
                    className="truncate font-medium"
                    style={{ color: "var(--text-1)" }}
                  >
                    {(
                      hoveredRoom.state.activeBooking ??
                      hoveredRoom.state.upcomingBooking
                    )?.guest?.full_name ?? ""}{" "}
                    (
                    {(
                      hoveredRoom.state.activeBooking ??
                      hoveredRoom.state.upcomingBooking
                    )?.booking_code ?? ""}
                    )
                  </span>
                </>
              )}
            </div>
            <span className="text-[10px]" style={{ color: "var(--text-3)" }}>
              Tafsilotlar uchun xonani bosing
            </span>
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-1.5 w-full">
            <span className="text-[10.5px]" style={{ color: "var(--text-meta)" }}>
              Xona holati, mehmon va narxini ko&apos;rish uchun kartochka ustiga bosing
            </span>
            {filter !== "all" && (
              <button
                type="button"
                onClick={() => setFilter("all")}
                className="text-[10.5px] font-medium cursor-pointer transition-colors duration-150 hover:underline"
                style={{ color: "var(--text-0)" }}
              >
                Filtrni tozalash
              </button>
            )}
          </div>
        )}
      </div>

      {/* Click Inspection Modal */}
      {(() => {
        const portalTarget =
          mounted && typeof document !== "undefined"
            ? document.querySelector(".pms-app") ?? document.body
            : null;
        if (!selectedItem || !portalTarget) return null;
        return createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${selectedItem.room.room_number}-xona tafsilotlari`}
            className="fixed inset-0 z-[70] flex items-center justify-center p-4"
            style={{ background: "var(--bg-scrim)", backdropFilter: "blur(2px)" }}
            onClick={() => setSelectedRoomId(null)}
          >
          <div
            className="w-full max-w-[460px] max-h-[90vh] overflow-y-auto rounded-2xl border p-4 sm:p-5 shadow-2xl"
            style={{
              background: "var(--bg-surface)",
              borderColor: "var(--border-2)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="flex items-start justify-between pb-3 border-b"
              style={{ borderColor: "var(--border-1)" }}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className="text-[16px] font-bold"
                    style={{ color: "var(--text-0)" }}
                  >
                    {selectedItem.room.room_number}-xona
                  </span>
                  <StatusPill
                    label={selectedItem.state.badgeLabel}
                    tone={selectedItem.state.dotTone}
                  />
                  {selectedItem.room.is_vip && (
                    <StatusPill label="VIP Rezidensiya" tone="vip" />
                  )}
                </div>
                <div
                  className="text-[11.5px] mt-1"
                  style={{ color: "var(--text-2)" }}
                >
                  {selectedItem.room.floor}-qavat · {selectedItem.room.category} ·{" "}
                  {selectedItem.room.capacity} kishilik
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRoomId(null)}
                className="w-7 h-7 flex items-center justify-center rounded-[6px] border pms-chip-hover"
                style={{
                  background: "var(--bg-control)",
                  borderColor: "var(--border-1)",
                  color: "var(--text-2)",
                }}
                aria-label="Yopish"
              >
                <X size={14} />
              </button>
            </div>

            {/* Room Metrics Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3.5">
              <div
                className="p-2.5 rounded-[7px] border"
                style={{
                  background: "var(--bg-card-inner)",
                  borderColor: "var(--border-1)",
                }}
              >
                <div
                  className="text-[10px] uppercase tracking-[0.05em]"
                  style={{ color: "var(--text-3)" }}
                >
                  Sutkalik Tarif
                </div>
                <div
                  className="text-[13px] font-bold mt-0.5"
                  style={{ color: "var(--text-0)" }}
                >
                  {formatSom(selectedItem.room.base_price)}
                </div>
              </div>

              <div
                className="p-2.5 rounded-[7px] border"
                style={{
                  background: "var(--bg-card-inner)",
                  borderColor: "var(--border-1)",
                }}
              >
                <div
                  className="text-[10px] uppercase tracking-[0.05em]"
                  style={{ color: "var(--text-3)" }}
                >
                  Tozalash va Holat
                </div>
                <div
                  className="text-[12px] font-semibold mt-0.5 capitalize"
                  style={{ color: "var(--text-0)" }}
                >
                  {selectedItem.room.operational_status === "faol"
                    ? selectedItem.room.cleaning_status === "toza"
                      ? "Toza va tayyor"
                      : selectedItem.room.cleaning_status === "tozalanmoqda"
                        ? "Tozalanmoqda"
                        : selectedItem.room.cleaning_status === "tekshiruv"
                          ? "Nazorat tekshiruvida"
                          : "Zarar qayd etilgan"
                    : selectedItem.room.operational_status === "tamirda"
                      ? "Ta'mirda"
                      : "Vaqtincha yopilgan"}
                </div>
              </div>
            </div>

            {/* Booking Block */}
            {(() => {
              const booking =
                selectedItem.state.activeBooking ??
                selectedItem.state.upcomingBooking;
              if (!booking) {
                return (
                  <div
                    className="mt-3 p-3 rounded-[7px] border text-[11.5px]"
                    style={{
                      background: "var(--bg-card-inner)",
                      borderColor: "var(--border-1)",
                      color: "var(--text-2)",
                    }}
                  >
                    Hozirda ushbu xonada faol yoki kutilayotgan bron mavjud emas.
                  </div>
                );
              }
              const nights = Math.max(
                1,
                diffDaysIso(booking.check_out_date, booking.check_in_date)
              );
              const remaining = Math.max(
                0,
                booking.total_amount - booking.paid_amount
              );

              return (
                <div
                  className="mt-3 p-3 rounded-[7px] border flex flex-col gap-2"
                  style={{
                    background: "var(--bg-card-inner)",
                    borderColor: "var(--border-1)",
                  }}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div
                        className="text-[13px] font-bold"
                        style={{ color: "var(--text-0)" }}
                      >
                        {booking.guest?.full_name ?? "Mehmon"}
                      </div>
                      <div
                        className="text-[11px]"
                        style={{ color: "var(--text-2)" }}
                      >
                        {booking.guest?.phone ?? "Telefon kiritilmagan"}
                      </div>
                    </div>
                    <span
                      className="text-[11px] font-semibold px-2 py-0.5 rounded border"
                      style={{
                        fontFamily: "var(--font-mono), monospace",
                        background: "var(--bg-control)",
                        borderColor: "var(--border-1)",
                        color: "var(--text-0)",
                      }}
                    >
                      {booking.booking_code}
                    </span>
                  </div>

                  <div
                    className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t text-[11px]"
                    style={{ borderColor: "var(--border-1)" }}
                  >
                    <div>
                      <span style={{ color: "var(--text-3)" }}>Muddat: </span>
                      <span
                        className="font-medium"
                        style={{ color: "var(--text-1)" }}
                      >
                        {formatShortUzDate(booking.check_in_date)} -{" "}
                        {formatShortUzDate(booking.check_out_date)} ({nights} kun)
                      </span>
                    </div>
                    <div>
                      <span style={{ color: "var(--text-3)" }}>Tarif: </span>
                      <span
                        className="font-medium"
                        style={{ color: "var(--text-1)" }}
                      >
                        {BOARD_LABELS[booking.board_type]}
                      </span>
                    </div>
                    <div>
                      <span style={{ color: "var(--text-3)" }}>To&apos;langan: </span>
                      <span
                        className="font-medium"
                        style={{ color: "var(--text-0)" }}
                      >
                        {formatSom(booking.paid_amount)}
                      </span>
                    </div>
                    <div>
                      <span style={{ color: "var(--text-3)" }}>Qoldiq: </span>
                      <span
                        className="font-medium"
                        style={{
                          color:
                            remaining > 0
                              ? "var(--warning-text)"
                              : "var(--success-text)",
                        }}
                      >
                        {remaining === 0 ? "To'liq yopilgan" : formatSom(remaining)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Action Links */}
            <div className="flex flex-wrap items-center gap-2 mt-4">
              <Link
                href={`/taqvim?xona=${selectedItem.room.room_number}`}
                className="flex-1 min-w-[130px] px-3 py-2 rounded-[6px] border pms-chip-hover text-[11.5px] font-semibold flex items-center justify-center gap-1.5"
                style={{
                  background: "var(--bg-control)",
                  borderColor: "var(--border-1)",
                  color: "var(--text-0)",
                }}
              >
                <CalendarDays size={13} />
                <span>Taqvimda ko&apos;rish</span>
              </Link>

              {selectedItem.state.activeBooking ||
              selectedItem.state.upcomingBooking ? (
                <Link
                  href="/bronlar"
                  className="flex-1 min-w-[130px] btn-primary-gradient cursor-pointer px-3 py-2 rounded-[6px] text-[11.5px] font-semibold flex items-center justify-center gap-1.5"
                >
                  <span>Bronlar jurnali</span>
                  <ArrowUpRight size={13} />
                </Link>
              ) : (
                <Link
                  href={`/bronlar?yangi=1&room=${selectedItem.room.id}`}
                  className="flex-1 min-w-[130px] btn-primary-gradient cursor-pointer px-3 py-2 rounded-[6px] text-[11.5px] font-semibold flex items-center justify-center gap-1.5"
                >
                  <span>Yangi bron ochish</span>
                  <ArrowUpRight size={13} />
                </Link>
              )}

              {userRole === "administrator" && (
                <Link
                  href={`/xonalar?xona=${selectedItem.room.room_number}`}
                  className="px-3 py-2 rounded-[6px] border pms-chip-hover text-[11.5px] font-medium flex items-center gap-1.5"
                  style={{
                    background: "var(--bg-control)",
                    borderColor: "var(--border-1)",
                    color: "var(--text-2)",
                  }}
                >
                  <BedDouble size={13} />
                  <span>Tahrirlash</span>
                </Link>
              )}

              {selectedItem.room.cleaning_status !== "toza" && (
                <Link
                  href="/tozalash"
                  className="px-3 py-2 rounded-[6px] border pms-chip-hover text-[11.5px] font-medium flex items-center gap-1.5"
                  style={{
                    background: "var(--bg-control)",
                    borderColor: "var(--border-1)",
                    color: "var(--text-2)",
                  }}
                >
                  <Sparkles size={13} />
                  <span>Tozalash</span>
                </Link>
              )}
            </div>
          </div>
        </div>,
          portalTarget
        );
      })()}
    </div>
  );
}
