"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus, RefreshCw } from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import { useActiveRole } from "@/components/shell/RoleContext";
import { useSound } from "@/components/shell/SoundProvider";
import { KpiCard } from "@/components/ui/KpiCard";
import { SlideOverDrawer } from "@/components/ui/SlideOverDrawer";
import { StatusPill, type DotTone } from "@/components/ui/StatusPill";
import { formatCompactSom, formatSom } from "@/lib/format";
import { supabase } from "@/lib/supabase/client";
import {
  fetchRoomsBundle,
  type DashboardBundle,
} from "@/components/dashboard/pmsData";
import type { RoomItem, RoomOperationalStatus } from "@/types/pms";
import { RoomEditorPanel } from "./RoomEditorPanel";

function getOperationalBadge(status: RoomOperationalStatus): {
  label: string;
  tone: DotTone;
} {
  if (status === "faol") return { label: "Faol", tone: "success" };
  if (status === "tamirda") return { label: "Ta'mirda", tone: "warning" };
  return { label: "Vaqtincha yopilgan", tone: "danger" };
}

function getCleaningBadge(status: RoomItem["cleaning_status"]): {
  label: string;
  tone: DotTone;
} {
  if (status === "toza") return { label: "Toza", tone: "success" };
  if (status === "tozalanmoqda") return { label: "Tozalanmoqda", tone: "warning" };
  if (status === "tekshiruv") return { label: "Tekshiruv", tone: "info" };
  return { label: "Zarar", tone: "danger" };
}

export function XonalarView() {
  const searchParams = useSearchParams();
  const initialRoomParam = searchParams.get("xona") ?? "";
  const { user } = useActiveRole();
  const { playTap, playSwitch } = useSound();

  const [bundle, setBundle] = useState<DashboardBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [floorFilter, setFloorFilter] = useState<number | "all">("all");
  const [opFilter, setOpFilter] = useState<RoomOperationalStatus | "all">("all");
  const [vipOnly, setVipOnly] = useState(false);

  const [editorMode, setEditorMode] = useState<"closed" | "edit" | "create">(
    "closed"
  );
  const appliedRoomParam = useRef("");
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);

  const loadData = useCallback(
    async (selectRoomNumber?: string) => {
      try {
        const data = await fetchRoomsBundle();
        setBundle(data);
        setError(null);

        // ?xona= bir marta qo'llanadi: jonli yangilanish drawerni qayta ochmasin
        const targetNumber =
          selectRoomNumber ??
          (appliedRoomParam.current === initialRoomParam
            ? ""
            : initialRoomParam);
        appliedRoomParam.current = initialRoomParam;
        if (targetNumber) {
          const match = data.rooms.find((r) => r.room_number === targetNumber);
          if (match) {
            setSelectedRoomId(match.id);
            setEditorMode("edit");
          }
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Xonalar fondini yuklashda xatolik"
        );
      } finally {
        setLoading(false);
      }
    },
    [initialRoomParam]
  );

  useEffect(() => {
    void loadData();

    const channel = supabase
      .channel("xonalar-live")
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

  const rooms = useMemo(() => bundle?.rooms ?? [], [bundle]);
  const bookings = useMemo(() => bundle?.bookings ?? [], [bundle]);
  const housekeepers = useMemo(
    () =>
      (bundle?.staff ?? []).filter(
        (s) => s.role === "xona_xizmatchisi" && s.is_active
      ),
    [bundle]
  );

  const metrics = useMemo(() => {
    const total = rooms.length;
    const active = rooms.filter((r) => r.operational_status === "faol").length;
    const repair = rooms.filter((r) => r.operational_status === "tamirda").length;
    const closed = rooms.filter((r) => r.operational_status === "yopilgan").length;
    const avgPrice =
      total > 0
        ? Math.round(rooms.reduce((s, r) => s + r.base_price, 0) / total)
        : 0;
    return { total, active, repair, closed, avgPrice };
  }, [rooms]);

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...rooms]
      .sort((a, b) => {
        if (b.floor !== a.floor) return b.floor - a.floor;
        return a.room_number.localeCompare(b.room_number);
      })
      .filter((r) => {
        if (floorFilter !== "all" && r.floor !== floorFilter) return false;
        if (opFilter !== "all" && r.operational_status !== opFilter) return false;
        if (vipOnly && !r.is_vip) return false;
        if (!q) return true;
        return (
          r.room_number.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q)
        );
      });
  }, [rooms, floorFilter, opFilter, vipOnly, searchQuery]);

  const selectedRoom = useMemo(
    () => rooms.find((r) => r.id === selectedRoomId) ?? null,
    [rooms, selectedRoomId]
  );

  const activeBookingForSelected = useMemo(() => {
    if (!selectedRoom) return null;
    return (
      bookings.find(
        (b) => b.room_id === selectedRoom.id && b.status === "joylashgan"
      ) ?? null
    );
  }, [bookings, selectedRoom]);

  const occupiedByRoomId = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of bookings) {
      if (b.status === "joylashgan") {
        map.set(b.room_id, b.guest?.full_name ?? "Band");
      }
    }
    return map;
  }, [bookings]);

  if (
    user.role === "xona_xizmatchisi" ||
    user.role === "xizmat_xodimi"
  ) {
    return (
      <AppShell title="Xonalar Fondi" searchPlaceholder="Xona raqami, toifa...">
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
            Xonalar Fondi faqat Administrator va Resepsionist uchun ochiq.
          </p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Xonalar Fondi"
      searchPlaceholder="Xona raqami, toifa..."
      onSearchChange={setSearchQuery}
    >
      <div className="flex flex-col gap-3.5 xl:h-full">
        {/* 5 Neutral KPI Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 shrink-0 [&>*:last-child]:sm:col-span-2 lg:[&>*:last-child]:col-span-1">
          <KpiCard
            label="Jami Xonalar"
            value={loading ? "..." : metrics.total}
            sub="O'chirish taqiqlangan"
          />
          <KpiCard
            label="Faol Xonalar"
            value={loading ? "..." : metrics.active}
            dot="success"
            sub="Bronlash uchun ochiq"
          />
          <KpiCard
            label="Ta'mirda"
            value={loading ? "..." : metrics.repair}
            dot="warning"
            sub="Texnik xizmat ko'rsatilmoqda"
          />
          <KpiCard
            label="Vaqtincha Yopilgan"
            value={loading ? "..." : metrics.closed}
            dot="danger"
            sub="Sotuvdan vaqtincha chiqarilgan"
          />
          <KpiCard
            label="O'rtacha Tarif Narxi"
            value={loading ? "..." : formatCompactSom(metrics.avgPrice)}
            sub={`Barcha ${metrics.total} xona bo'yicha`}
          />
        </section>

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
              <span>Qayta yuklash</span>
            </button>
          </div>
        )}

        {/* Filter Bar */}
        <div className="pms-panel px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            {/* Floor Filter */}
            <div
              className="flex flex-wrap items-center p-0.5 rounded-[6px] border gap-0.5 max-w-full"
              style={{
                background: "var(--bg-control)",
                borderColor: "var(--border-1)",
              }}
            >
              {(["all", 3, 2, 1] as const).map((fl) => (
                <button
                  key={String(fl)}
                  type="button"
                  onClick={() => {
                    playTap();
                    setFloorFilter(fl);
                  }}
                  className="px-2.5 py-1 rounded-[4px] text-[10.5px] cursor-pointer"
                  style={{
                    background:
                      floorFilter === fl ? "var(--bg-surface)" : "transparent",
                    color:
                      floorFilter === fl ? "var(--text-0)" : "var(--text-2)",
                    fontWeight: floorFilter === fl ? 600 : 500,
                  }}
                >
                  {fl === "all" ? "Barcha qavatlar" : `${fl}-Qavat`}
                </button>
              ))}
            </div>

            {/* Operational Status Filter */}
            <div
              className="flex flex-wrap items-center p-0.5 rounded-[6px] border gap-0.5 max-w-full"
              style={{
                background: "var(--bg-control)",
                borderColor: "var(--border-1)",
              }}
            >
              {(
                [
                  { id: "all", label: "Barchasi" },
                  { id: "faol", label: "Faol" },
                  { id: "tamirda", label: "Ta'mirda" },
                  { id: "yopilgan", label: "Vaqtincha yopilgan" },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    playTap();
                    setOpFilter(st.id);
                  }}
                  className="px-2.5 py-1 rounded-[4px] text-[10.5px] cursor-pointer"
                  style={{
                    background:
                      opFilter === st.id ? "var(--bg-surface)" : "transparent",
                    color:
                      opFilter === st.id ? "var(--text-0)" : "var(--text-2)",
                    fontWeight: opFilter === st.id ? 600 : 500,
                  }}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                playSwitch(!vipOnly);
                setVipOnly((prev) => !prev);
              }}
              className="px-2.5 py-1.5 rounded-[6px] border text-[10.5px] font-semibold cursor-pointer"
              style={{
                background: vipOnly
                  ? "var(--primary-subtle)"
                  : "var(--bg-control)",
                borderColor: vipOnly
                  ? "var(--primary-border)"
                  : "var(--border-1)",
                color: vipOnly ? "var(--text-0)" : "var(--text-2)",
              }}
            >
              Faqat VIP
            </button>
          </div>

          {user.role === "administrator" ? (
            <button
              type="button"
              onClick={() => setEditorMode("create")}
              className="btn-primary-gradient px-3.5 py-1.5 rounded-[6px] text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={13} strokeWidth={2.5} />
              <span>Yangi xona qo&apos;shish</span>
            </button>
          ) : (
            <span
              className="text-[11px] px-2.5 py-1 rounded border"
              style={{
                background: "var(--bg-control)",
                borderColor: "var(--border-1)",
                color: "var(--text-2)",
              }}
            >
              Tahrirlash huquqi faqat Administratorga berilgan
            </span>
          )}
        </div>

        {/* Rooms Table */}
        <section className="flex flex-col flex-1 min-h-0">
          {/* Table */}
          <div className="pms-panel flex flex-col max-h-[520px] xl:max-h-none min-h-0 overflow-hidden">
            {/* Mobile Cards */}
            <div className="md:hidden p-3 flex flex-col gap-2 overflow-y-auto">
              {loading ? (
                <div className="py-8 text-center text-[12px]" style={{ color: "var(--text-3)" }}>
                  Xonalar ro&apos;yxati yuklanmoqda...
                </div>
              ) : filteredRooms.length === 0 ? (
                <div className="py-8 text-center text-[12px]" style={{ color: "var(--text-3)" }}>
                  Filtr bo&apos;yicha xona topilmadi
                </div>
              ) : (
                filteredRooms.map((r) => {
                  const isSelected = editorMode === "edit" && selectedRoomId === r.id;
                  const opBadge = getOperationalBadge(r.operational_status);
                  const cleanBadge = getCleaningBadge(r.cleaning_status);
                  const guestName = occupiedByRoomId.get(r.id);
                  return (
                    <button
                      key={`mob-${r.id}`}
                      type="button"
                      onClick={() => {
                        playTap();
                        setEditorMode("edit");
                        setSelectedRoomId(r.id);
                      }}
                      className="w-full text-left p-3 rounded-[10px] border transition-colors"
                      style={{
                        background: isSelected ? "var(--primary-subtle)" : "var(--bg-card-inner)",
                        borderColor: isSelected ? "var(--accent)" : "var(--border-1)",
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-bold text-[13.5px]" style={{ color: "var(--text-0)" }}>
                            {r.room_number}-xona
                          </span>
                          {r.is_vip && <StatusPill label="VIP" tone="vip" compact />}
                        </div>
                        <span className="text-[12.5px] font-semibold tabular-nums" style={{ color: "var(--text-0)" }}>
                          {formatSom(r.base_price)}
                        </span>
                      </div>
                      <div className="text-[11px] mt-1 truncate" style={{ color: "var(--text-2)" }}>
                        {r.floor}-qavat · {r.category} · {r.capacity} kishi{guestName ? ` · ${guestName}` : ""}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        <StatusPill label={cleanBadge.label} tone={cleanBadge.tone} compact />
                        <StatusPill label={opBadge.label} tone={opBadge.tone} compact />
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="hidden md:block overflow-auto flex-1">
              <table className="w-full text-left border-collapse">
                <thead
                  className="sticky top-0 z-10 border-b text-[10px] font-bold uppercase tracking-[0.06em]"
                  style={{
                    background: "var(--bg-table-head)",
                    borderColor: "var(--border-1)",
                    color: "var(--text-3)",
                  }}
                >
                  <tr>
                    <th className="py-2.5 px-4">Xona</th>
                    <th className="py-2.5 px-3">Toifa</th>
                    <th className="py-2.5 px-3">Sig&apos;im</th>
                    <th className="py-2.5 px-3">Sutkalik Narx</th>
                    <th className="py-2.5 px-3">Tozalash</th>
                    <th className="py-2.5 px-3">Operatsion Holat</th>
                    <th className="py-2.5 px-4 text-right">Boshqaruv</th>
                  </tr>
                </thead>
                <tbody className="text-[12px]">
                  {loading ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-10 text-center"
                        style={{ color: "var(--text-3)" }}
                      >
                        Xonalar ro&apos;yxati yuklanmoqda...
                      </td>
                    </tr>
                  ) : filteredRooms.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-10 text-center"
                        style={{ color: "var(--text-3)" }}
                      >
                        Filtr bo&apos;yicha xona topilmadi
                      </td>
                    </tr>
                  ) : (
                    filteredRooms.map((r) => {
                      const isSelected =
                        editorMode === "edit" && selectedRoomId === r.id;
                      const opBadge = getOperationalBadge(r.operational_status);
                      const cleanBadge = getCleaningBadge(r.cleaning_status);
                      const guestName = occupiedByRoomId.get(r.id);

                      return (
                        <tr
                          key={r.id}
                          tabIndex={0}
                          onClick={() => {
                            playTap();
                            setEditorMode("edit");
                            setSelectedRoomId(r.id);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              playTap();
                              setEditorMode("edit");
                              setSelectedRoomId(r.id);
                            }
                          }}
                          className={`border-b transition-colors cursor-pointer ${
                            isSelected
                              ? "[&>td:first-child]:shadow-[inset_3px_0_0_var(--accent)]"
                              : "hover:bg-[var(--bg-hover)]"
                          }`}
                          style={{
                            borderColor: "var(--border-1)",
                            background: isSelected
                              ? "var(--primary-subtle)"
                              : undefined,
                          }}
                        >
                          <td className="py-2.5 px-4">
                            <div className="flex items-center gap-2">
                              <span
                                className="font-bold text-[13px]"
                                style={{ color: "var(--text-0)" }}
                              >
                                {r.room_number}
                              </span>
                              {r.is_vip && (
                                <StatusPill label="VIP" tone="vip" compact />
                              )}
                            </div>
                            <div
                              className="text-[10px]"
                              style={{ color: "var(--text-3)" }}
                            >
                              {r.floor}-qavat
                              {guestName ? ` · ${guestName}` : ""}
                            </div>
                          </td>
                          <td
                            className="py-2.5 px-3 font-medium"
                            style={{ color: "var(--text-1)" }}
                          >
                            {r.category}
                          </td>
                          <td
                            className="py-2.5 px-3 whitespace-nowrap"
                            style={{ color: "var(--text-2)" }}
                          >
                            {r.capacity} kishi
                          </td>
                          <td
                            className="py-2.5 px-3 font-semibold whitespace-nowrap"
                            style={{ color: "var(--text-0)" }}
                          >
                            {formatSom(r.base_price)}
                          </td>
                          <td className="py-2.5 px-3">
                            <StatusPill
                              label={cleanBadge.label}
                              tone={cleanBadge.tone}
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <StatusPill
                              label={opBadge.label}
                              tone={opBadge.tone}
                            />
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditorMode("edit");
                                setSelectedRoomId(r.id);
                              }}
                              className="px-2.5 py-1 rounded-[5px] border text-[11px] font-medium cursor-pointer"
                              style={{
                                background: "var(--bg-control)",
                                borderColor: "var(--border-1)",
                                color: "var(--text-1)",
                              }}
                            >
                              {user.role === "administrator"
                                ? "Tahrirlash"
                                : "Ko'rish"}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <SlideOverDrawer
            open={
              editorMode === "create" ||
              (editorMode === "edit" && !!selectedRoom)
            }
            onClose={() => setEditorMode("closed")}
            title={
              editorMode === "create"
                ? "Yangi Xona Qo'shish"
                : `${selectedRoom?.room_number}-xona Tahriri`
            }
            subtitle={
              user.role === "administrator"
                ? "Toifa, sutkalik tarif va operatsion holat"
                : "Faqat ko'rish rejimi"
            }
          >
            <RoomEditorPanel
              mode={editorMode === "create" ? "create" : "edit"}
              room={selectedRoom}
              existingRoomNumbers={rooms.map((r) => r.room_number)}
              activeBooking={
                editorMode === "create" ? null : activeBookingForSelected
              }
              housekeepers={housekeepers}
              userRole={user.role}
              actorName={user.fullName}
              onSaved={(savedNum) => {
                setEditorMode("edit");
                void loadData(savedNum);
              }}
              onCancelCreate={() => setEditorMode("closed")}
            />
          </SlideOverDrawer>
        </section>
      </div>
    </AppShell>
  );
}
