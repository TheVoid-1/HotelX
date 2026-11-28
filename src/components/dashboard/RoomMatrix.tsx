"use client";

import React, { useEffect, useMemo, useState } from "react";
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

type MatrixFilter = "all" | "band" | "bosh" | "tozalash" | "vip";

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
    let band = 0;
    let bosh = 0;
    let tozalash = 0;
    let vip = 0;
    for (const item of computedRooms) {
      if (item.state.categoryGroup === "band") band += 1;
      else if (item.state.categoryGroup === "bosh") bosh += 1;
      else if (item.state.categoryGroup === "tozalash") tozalash += 1;
      if (item.room.is_vip || item.state.categoryGroup === "vip") vip += 1;
    }
    return { band, bosh, tozalash, vip };
  }, [computedRooms]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchesRoom = (room: RoomItem, state: RoomDisplayState): boolean => {
    if (filter === "band" && state.categoryGroup !== "band") return false;
    if (filter === "bosh" && state.categoryGroup !== "bosh") return false;
    if (filter === "tozalash" && state.categoryGroup !== "tozalash") return false;
    if (
      filter === "vip" &&
      !room.is_vip &&
      state.categoryGroup !== "vip"
    ) {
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
          <span className="text-[12px]" style={{ color: "var(--text-3)" }}>
            Qavatlar kesimida jonli holat
          </span>
        </div>

        {/* Interactive Legend Filter */}
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <button
            type="button"
            onClick={() => toggleFilter("band")}
            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border transition-colors cursor-pointer"
            style={{
              background:
                filter === "band" ? "var(--primary-subtle)" : "transparent",
              borderColor:
                filter === "band" ? "var(--primary-border)" : "transparent",
              color: filter === "band" ? "var(--text-0)" : "var(--text-2)",
            }}
          >
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ background: "var(--primary)" }}
            />
            <span>Band ({counts.band})</span>
          </button>

          <button
            type="button"
            onClick={() => toggleFilter("bosh")}
            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border transition-colors cursor-pointer"
            style={{
              background:
                filter === "bosh" ? "var(--primary-subtle)" : "transparent",
              borderColor:
                filter === "bosh" ? "var(--primary-border)" : "transparent",
              color: filter === "bosh" ? "var(--text-0)" : "var(--text-2)",
            }}
          >
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ background: "var(--text-3)" }}
            />
            <span>Bo&apos;sh ({counts.bosh})</span>
          </button>

          <button
            type="button"
            onClick={() => toggleFilter("tozalash")}
            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[5px] border transition-colors cursor-pointer"
            style={{
              background:
                filter === "tozalash" ? "var(--primary-subtle)" : "transparent",
              borderColor:
                filter === "tozalash" ? "var(--primary-border)" : "transparent",
              color:
                filter === "tozalash" ? "var(--text-0)" : "var(--text-2)",
            }}
          >
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ background: "var(--warning)" }}
            />
            <span>Tozalanmoqda ({counts.tozalash})</span>
          </button>

          <button
            type="button"
            onClick={() => toggleFilter("vip")}
            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[5px] border transition-colors cursor-pointer"
            style={{
              background:
                filter === "vip" ? "var(--primary-subtle)" : "transparent",
              borderColor:
                filter === "vip" ? "var(--primary-border)" : "transparent",
              color: filter === "vip" ? "var(--text-0)" : "var(--text-2)",
            }}
          >
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ background: "var(--vip)" }}
            />
            <span>VIP Platinum ({counts.vip})</span>
          </button>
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
                style={{ color: "var(--text-3)" }}
              >
                <span>{meta.title}</span>
                <span
                  className="tabular-nums"
                  style={{
                    color:
                      floorNum === 3 ? "var(--vip-text)" : "var(--text-3)",
                  }}
                >
                  {meta.rightLabel || `${items.length} xona`}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 gap-1.5">
                {items.map(({ room, state }) => {
                  const isMatch = matchesRoom(room, state);
                  const isSelected = selectedRoomId === room.id;
                  const borderLeftColor =
                    state.accentLeft === "vip"
                      ? "var(--vip)"
                      : state.accentLeft === "warning"
                        ? "var(--warning)"
                        : state.accentLeft === "danger"
                          ? "var(--danger)"
                          : undefined;

                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => setSelectedRoomId(room.id)}
                      onMouseEnter={() => setHoveredRoom({ room, state })}
                      onMouseLeave={() => setHoveredRoom(null)}
                      className="pms-tile text-left border px-2.5 py-2 flex flex-col gap-0.5 cursor-pointer min-w-0 overflow-hidden"
                      style={{
                        background: isSelected
                          ? "var(--primary-subtle)"
                          : "var(--bg-card-inner)",
                        borderColor: isSelected
                          ? "var(--primary-border)"
                          : "var(--border-1)",
                        borderLeftWidth: borderLeftColor ? "2px" : "1px",
                        borderLeftColor:
                          borderLeftColor ??
                          (isSelected
                            ? "var(--primary-border)"
                            : "var(--border-1)"),
                        opacity: isMatch ? 1 : 0.25,
                      }}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="text-[12px] font-bold leading-tight"
                          style={{ color: "var(--text-0)" }}
                        >
                          {room.room_number}
                        </span>
                        <StatusPill
                          label={state.badgeLabel}
                          tone={state.dotTone}
                          compact
                        />
                      </div>

                      <span
                        className="text-[10.5px] leading-[1.2] truncate"
                        style={{ color: "var(--text-3)" }}
                      >
                        {room.category}
                      </span>

                      <div className="flex items-center justify-between gap-1 mt-0.5">
                        <span
                          className="text-[11px] font-normal truncate"
                          style={{
                            color:
                              state.subtitle === "Tayyor"
                                ? "var(--text-3)"
                                : "var(--text-2)",
                          }}
                        >
                          {state.subtitle}
                        </span>
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{
                            background:
                              state.dotTone === "band"
                                ? "var(--primary)"
                                : state.dotTone === "bosh"
                                  ? "var(--success)"
                                  : state.dotTone === "warning"
                                    ? "var(--warning)"
                                    : state.dotTone === "danger"
                                      ? "var(--danger)"
                                      : state.dotTone === "vip"
                                        ? "var(--vip)"
                                        : "var(--info)",
                          }}
                        />
                      </div>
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
            <span className="text-[10.5px]" style={{ color: "var(--text-3)" }}>
              Xona holati, mehmon va narxini ko&apos;rish uchun kartochka ustiga bosing
            </span>
            {filter !== "all" && (
              <button
                type="button"
                onClick={() => setFilter("all")}
                className="text-[10.5px] font-medium cursor-pointer"
                style={{ color: "var(--primary)" }}
              >
                Filtrni tozalash
              </button>
            )}
          </div>
        )}
      </div>

      {/* Click Inspection Modal */}
      {selectedItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${selectedItem.room.room_number}-xona tafsilotlari`}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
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
                className="w-7 h-7 flex items-center justify-center rounded-[6px] border cursor-pointer"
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
                className="flex-1 min-w-[130px] px-3 py-2 rounded-[6px] border text-[11.5px] font-semibold flex items-center justify-center gap-1.5"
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
                  className="flex-1 min-w-[130px] btn-primary-gradient px-3 py-2 rounded-[6px] text-[11.5px] font-semibold flex items-center justify-center gap-1.5"
                >
                  <span>Bronlar jurnali</span>
                  <ArrowUpRight size={13} />
                </Link>
              ) : (
                <Link
                  href={`/bronlar?yangi=1&room=${selectedItem.room.id}`}
                  className="flex-1 min-w-[130px] btn-primary-gradient px-3 py-2 rounded-[6px] text-[11.5px] font-semibold flex items-center justify-center gap-1.5"
                >
                  <span>Yangi bron ochish</span>
                  <ArrowUpRight size={13} />
                </Link>
              )}

              {userRole === "administrator" && (
                <Link
                  href={`/xonalar?xona=${selectedItem.room.room_number}`}
                  className="px-3 py-2 rounded-[6px] border text-[11.5px] font-medium flex items-center gap-1.5"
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
                  className="px-3 py-2 rounded-[6px] border text-[11.5px] font-medium flex items-center gap-1.5"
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
        </div>
      )}
    </div>
  );
}
