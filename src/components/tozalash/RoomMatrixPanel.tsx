"use client";

import React from "react";
import { StatusPill, type DotTone } from "@/components/ui/StatusPill";
import type { RoomCleaningStatus, RoomItem, StaffMember } from "@/types/pms";

export interface RoomWithHousekeeper extends RoomItem {
  housekeeper: StaffMember | null;
}

const FLOOR_TITLES: Record<number, string> = {
  3: "3-Qavat · Royal Villa & Presidential Suitlar",
  2: "2-Qavat · Deluxe & Executive Suitlar",
  1: "1-Qavat · Classic King & Deluxe Suitlar",
};

export const CLEANING_STATUS_META: Record<
  RoomCleaningStatus,
  { label: string; shortLabel: string; tone: DotTone }
> = {
  toza: { label: "Toza", shortLabel: "Toza", tone: "success" },
  tozalanmoqda: {
    label: "Tozalanmoqda",
    shortLabel: "Tozalanmoqda",
    tone: "warning",
  },
  tekshiruv: { label: "Tekshiruv", shortLabel: "Tekshiruv", tone: "info" },
  zarar: { label: "Zarar bor", shortLabel: "Zarar bor", tone: "danger" },
};

function shortStaffName(fullName: string | undefined): string {
  if (!fullName) return "Biriktirilmagan";
  const parts = fullName.trim().split(/\s+/);
  if (parts.length < 2) return parts[0];
  return `${parts[0]} ${parts[1].charAt(0)}.`;
}

interface RoomMatrixPanelProps {
  rooms: RoomWithHousekeeper[];
  selectedRoomId: string | null;
  statusFilter: RoomCleaningStatus | "barchasi";
  onStatusFilterChange: (val: RoomCleaningStatus | "barchasi") => void;
  onSelectRoom: (roomId: string) => void;
  isHousekeeperView: boolean;
}

export function RoomMatrixPanel({
  rooms,
  selectedRoomId,
  statusFilter,
  onStatusFilterChange,
  onSelectRoom,
  isHousekeeperView,
}: RoomMatrixPanelProps) {
  const filteredRooms =
    statusFilter === "barchasi"
      ? rooms
      : rooms.filter((r) => r.cleaning_status === statusFilter);

  const floors = Array.from(new Set(filteredRooms.map((r) => r.floor))).sort(
    (a, b) => b - a
  );

  const counts: Record<RoomCleaningStatus | "barchasi", number> = {
    barchasi: rooms.length,
    toza: rooms.filter((r) => r.cleaning_status === "toza").length,
    tozalanmoqda: rooms.filter((r) => r.cleaning_status === "tozalanmoqda")
      .length,
    tekshiruv: rooms.filter((r) => r.cleaning_status === "tekshiruv").length,
    zarar: rooms.filter((r) => r.cleaning_status === "zarar").length,
  };

  return (
    <div className="pms-panel p-4 flex flex-col gap-3 min-h-0 min-w-0">
      {/* Header & Legend */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b"
        style={{ borderColor: "var(--border-1)" }}
      >
        <div>
          <h2
            className="text-[14px] font-bold tracking-[-0.01em]"
            style={{ color: "var(--text-0)" }}
          >
            {isHousekeeperView
              ? "Mening Biriktirilgan Xonalarim"
              : "Xonalar Tozalash Holati (Qavatlar Kesimida)"}
          </h2>
          <p className="text-[10.5px] mt-0.5" style={{ color: "var(--text-3)" }}>
            Inventar va zarar nazorati uchun xonani bosing
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: "barchasi", label: "Barchasi", dot: null },
              { key: "toza", label: "Toza", dot: "var(--success)" },
              {
                key: "tozalanmoqda",
                label: "Tozalanmoqda",
                dot: "var(--warning)",
              },
              { key: "tekshiruv", label: "Tekshiruv", dot: "var(--info)" },
              { key: "zarar", label: "Zarar", dot: "var(--danger)" },
            ] as const
          ).map((item) => {
            const active = statusFilter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onStatusFilterChange(item.key)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] text-[10.5px] border transition-colors cursor-pointer"
                style={{
                  background: active
                    ? "var(--bg-control)"
                    : "transparent",
                  borderColor: active
                    ? "var(--border-2)"
                    : "var(--border-1)",
                  color: active ? "var(--text-0)" : "var(--text-2)",
                  fontWeight: active ? 500 : 400,
                }}
              >
                {item.dot && (
                  <span
                    className="w-[6px] h-[6px] rounded-full shrink-0"
                    style={{ background: item.dot }}
                  />
                )}
                <span>{item.label}</span>
                <span
                  className="text-[9.5px] opacity-75"
                  style={{ color: "var(--text-3)" }}
                >
                  ({counts[item.key]})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Floors List */}
      {floors.length === 0 ? (
        <div
          className="py-12 text-center text-[12px] rounded-[8px] border"
          style={{
            background: "var(--bg-card-inner)",
            borderColor: "var(--border-1)",
            color: "var(--text-3)",
          }}
        >
          Tanlangan mezon bo&apos;yicha xonalar topilmadi.
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {floors.map((floor) => {
            const floorRooms = filteredRooms.filter((r) => r.floor === floor);
            const floorLead = floorRooms.find((r) => r.housekeeper)?.housekeeper;

            return (
              <div key={floor} className="flex flex-col gap-1.5">
                <div
                  className="flex flex-wrap items-center justify-between gap-1.5 text-[11.5px] font-normal"
                  style={{ color: "var(--text-3)" }}
                >
                  <span>
                    {FLOOR_TITLES[floor] ?? `${floor}-Qavat Xonalari`}
                  </span>
                  <span>
                    Mas&apos;ul:{" "}
                    {floorLead
                      ? `${shortStaffName(floorLead.full_name)} (${floorLead.shift_label})`
                      : "Tayinlanmagan"}
                  </span>
                </div>

                <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-2">
                  {floorRooms.map((room) => {
                    const isSelected = room.id === selectedRoomId;
                    const meta = CLEANING_STATUS_META[room.cleaning_status];
                    const staffName = shortStaffName(room.housekeeper?.full_name);

                    return (
                      <button
                        key={room.id}
                        type="button"
                        onClick={() => onSelectRoom(room.id)}
                        className="rounded-[10px] text-left px-3 py-2 border cursor-pointer flex flex-col gap-0.5 min-w-0 !transition-all !duration-200 hover:-translate-y-0.5 active:!scale-[0.985] hover:!border-[var(--hover-line)]"
                        style={{
                          background: isSelected
                            ? "var(--bg-control)"
                            : "var(--bg-card-inner)",
                          borderColor: isSelected
                            ? "var(--text-0)"
                            : "var(--border-1)",
                          boxShadow: isSelected
                            ? "inset 0 1px 0 var(--inset-highlight)"
                            : "none",
                        }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 w-full">
                          <span
                            className="text-[12.5px] font-bold leading-tight"
                            style={{ color: "var(--text-0)" }}
                          >
                            {room.room_number}
                          </span>
                          <StatusPill
                            label={meta.shortLabel}
                            tone={meta.tone}
                            compact
                          />
                        </div>
                        <span
                          className="text-[9.5px] truncate w-full"
                          style={{ color: "var(--text-3)" }}
                        >
                          {room.category}
                        </span>
                        <div className="flex items-center justify-between gap-1 mt-1 w-full">
                          <span
                            className="text-[9.5px] truncate"
                            style={{
                              color: isSelected
                                ? "var(--text-0)"
                                : "var(--text-2)",
                              fontWeight: isSelected ? 600 : 400,
                            }}
                          >
                            {staffName}
                          </span>
                          {room.operational_status !== "faol" && (
                            <span
                              className="text-[8.5px] font-medium px-1 rounded border"
                              style={{
                                borderColor: "var(--border-1)",
                                color: "var(--warning-text)",
                              }}
                            >
                              {room.operational_status === "tamirda"
                                ? "Ta'mir"
                                : "Yopiq"}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
