"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CalendarPlus, UserPlus } from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import { useActiveRole } from "@/components/shell/RoleContext";
import { KpiCard } from "@/components/ui/KpiCard";
import { SlideOverDrawer } from "@/components/ui/SlideOverDrawer";
import { StatusPill, type DotTone } from "@/components/ui/StatusPill";
import { supabase } from "@/lib/supabase/client";
import { maskPassport } from "@/lib/format";
import type { BookingItem, GuestItem, RoomItem } from "@/types/pms";
import { getInitials } from "@/components/bronlar/bookingUtils";
import {
  GuestDetailPanel,
  type GuestBookingSummary,
} from "./GuestDetailPanel";

type GuestFilter = "barchasi" | "vip" | "xonada" | "pasportsiz";

export function MehmonlarWorkspace() {
  const { user, ready } = useActiveRole();
  const [guests, setGuests] = useState<GuestItem[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [filter, setFilter] = useState<GuestFilter>("barchasi");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGuestId, setSelectedGuestId] = useState<string | null>(null);
  const [panelMode, setPanelMode] = useState<"closed" | "detail" | "create">(
    "closed"
  );

  const hasAccess =
    user.role === "administrator" || user.role === "resepsionist";

  const fetchData = useCallback(async (selectId?: string) => {
    setLoadError(null);
    const [gRes, bRes, rRes] = await Promise.all([
      supabase.from("guests").select("*").order("created_at", { ascending: false }),
      supabase
        .from("bookings")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase.from("rooms").select("*").order("room_number"),
    ]);

    if (gRes.error || bRes.error || rRes.error) {
      setLoadError("Mehmonlar bazasini yuklashda xatolik yuz berdi.");
      setLoading(false);
      return;
    }

    const gList = (gRes.data ?? []) as GuestItem[];
    setGuests(gList);
    setBookings((bRes.data ?? []) as BookingItem[]);
    setRooms((rRes.data ?? []) as RoomItem[]);

    if (selectId) {
      setSelectedGuestId(selectId);
      setPanelMode("detail");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!ready || !hasAccess) return;
    fetchData();
  }, [fetchData, ready, hasAccess]);

  // Qidiruv oynasidan kelgan havola: /mehmonlar?mehmon=<id> mehmon kartasini ochadi
  const searchParams = useSearchParams();
  const paramGuest = searchParams.get("mehmon");
  const appliedGuestParam = useRef<string | null>(null);
  useEffect(() => {
    if (!paramGuest) {
      appliedGuestParam.current = null;
      return;
    }
    if (appliedGuestParam.current === paramGuest) return;
    if (guests.some((g) => g.id === paramGuest)) {
      appliedGuestParam.current = paramGuest;
      setSelectedGuestId(paramGuest);
      setPanelMode("detail");
    }
  }, [paramGuest, guests]);

  const roomMap = useMemo(
    () => new Map(rooms.map((r) => [r.id, r])),
    [rooms]
  );

  const bookingsByGuest = useMemo(() => {
    const map = new Map<string, GuestBookingSummary[]>();
    for (const b of bookings) {
      const list = map.get(b.guest_id) ?? [];
      list.push({ ...b, room: roomMap.get(b.room_id) });
      map.set(b.guest_id, list);
    }
    return map;
  }, [bookings, roomMap]);

  const getGuestPresence = useCallback(
    (guestId: string): { label: string; tone: DotTone; inHouse: boolean } => {
      const list = bookingsByGuest.get(guestId) ?? [];
      if (list.some((b) => b.status === "joylashgan")) {
        return { label: "Hozir xonada", tone: "success", inHouse: true };
      }
      if (list.some((b) => b.status === "kutilmoqda")) {
        return { label: "Kutilmoqda", tone: "warning", inHouse: false };
      }
      if (list.some((b) => b.status === "tasdiqlash_kutilmoqda")) {
        return { label: "Veb-so'rov", tone: "band", inHouse: false };
      }
      if (list.length > 0) {
        return { label: "Yakunlangan", tone: "bosh", inHouse: false };
      }
      return { label: "Yangi", tone: "info", inHouse: false };
    },
    [bookingsByGuest]
  );

  const stats = useMemo(() => {
    const vipCount = guests.filter((g) => g.is_vip).length;
    const inHouseCount = guests.filter(
      (g) => getGuestPresence(g.id).inHouse
    ).length;
    const withPassportCount = guests.filter((g) => !!g.passport_serial).length;
    const withoutPassportCount = guests.length - withPassportCount;
    return {
      total: guests.length,
      vipCount,
      inHouseCount,
      withPassportCount,
      withoutPassportCount,
    };
  }, [guests, getGuestPresence]);

  const filteredGuests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return guests.filter((g) => {
      if (filter === "vip" && !g.is_vip) return false;
      if (filter === "xonada" && !getGuestPresence(g.id).inHouse) return false;
      if (filter === "pasportsiz" && g.passport_serial) return false;
      if (!q) return true;
      return (
        g.full_name.toLowerCase().includes(q) ||
        g.phone.toLowerCase().includes(q) ||
        maskPassport(g.passport_serial).toLowerCase().includes(q)
      );
    });
  }, [guests, filter, searchQuery, getGuestPresence]);

  const selectedGuest = useMemo(
    () => guests.find((g) => g.id === selectedGuestId) ?? null,
    [guests, selectedGuestId]
  );

  const selectedGuestBookings = useMemo(
    () => (selectedGuest ? bookingsByGuest.get(selectedGuest.id) ?? [] : []),
    [selectedGuest, bookingsByGuest]
  );

  const FILTER_TABS: { key: GuestFilter; label: string; count: number }[] = [
    { key: "barchasi", label: "Barchasi", count: stats.total },
    { key: "vip", label: "VIP", count: stats.vipCount },
    { key: "xonada", label: "Hozir xonada", count: stats.inHouseCount },
    {
      key: "pasportsiz",
      label: "Pasportsiz",
      count: stats.withoutPassportCount,
    },
  ];

  return (
    <AppShell
      title="Mehmonlar Bazasi"
      searchPlaceholder="Mehmon ismi, telefon..."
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
        <div className="pms-panel p-6 max-w-xl">
          <h2
            className="text-[15px] font-bold"
            style={{ color: "var(--text-0)" }}
          >
            Kirish cheklangan
          </h2>
          <p className="text-[12.5px] mt-1.5" style={{ color: "var(--text-2)" }}>
            Mehmonlar bazasi va shaxsiy pasport ma&apos;lumotlari faqat
            Administrator va Resepsionist rollari uchun ochiq.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4 xl:h-full">
          {/* KPI Qator */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 shrink-0">
            <KpiCard
              label="Jami Mehmonlar"
              value={stats.total}
              sub="Ro'yxatdan o'tgan profillar"
            />
            <KpiCard
              label="VIP Mehmonlar"
              value={stats.vipCount}
              dot="vip"
              sub="Maxsus xizmat darajasi"
            />
            <KpiCard
              label="Hozir Xonada"
              value={stats.inHouseCount}
              dot="success"
              sub="Ayni paytda joylashgan"
            />
            <KpiCard
              label="Pasporti Tasdiqlangan"
              value={stats.withPassportCount}
              dot="info"
              sub={`${stats.withoutPassportCount} ta pasport kiritilmagan`}
            />
          </div>

          {/* Mehmonlar jadvali */}
          <div className="flex flex-col flex-1 min-h-0 xl:min-h-[500px]">
            <div className="pms-panel p-4 sm:p-5 flex flex-col flex-1 min-h-0 gap-3 max-h-[480px] xl:max-h-none overflow-hidden">
              <div
                className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b shrink-0"
                style={{ borderColor: "var(--border-1)" }}
              >
                <div>
                  <h2
                    className="text-[14.5px] font-bold"
                    style={{ color: "var(--text-0)" }}
                  >
                    Mehmonlar Ro&apos;yxati
                  </h2>
                  <p
                    className="text-[11px] mt-0.5"
                    style={{ color: "var(--text-3)" }}
                  >
                    Pasport raqamlari xavfsizlik uchun niqoblangan · ochish
                    nazorat jurnaliga yoziladi
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {FILTER_TABS.map((tab) => {
                    const active = filter === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setFilter(tab.key)}
                        className="text-[11px] px-2.5 py-1.5 rounded-[6px] border cursor-pointer"
                        style={{
                          background: active
                            ? "var(--bg-selected)"
                            : "var(--bg-control)",
                          borderColor: active
                            ? "var(--border-2)"
                            : "var(--border-1)",
                          color: active ? "var(--text-0)" : "var(--text-2)",
                          fontWeight: active ? 600 : 500,
                        }}
                      >
                        {tab.label} ({tab.count})
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setPanelMode("create")}
                    className="btn-primary-gradient active:scale-[0.985] px-3 py-1.5 rounded-[6px] text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer ml-1"
                  >
                    <UserPlus size={12} />
                    <span>Yangi mehmon</span>
                  </button>
                </div>
              </div>

              {loadError && (
                <div
                  className="px-3 py-2 rounded-[6px] border text-[12px]"
                  style={{
                    background: "var(--danger-tint)",
                    borderColor: "var(--danger-line)",
                    color: "var(--danger-text)",
                  }}
                >
                  {loadError}
                </div>
              )}

              {/* Mobile Cards */}
              <div className="md:hidden flex-1 overflow-y-auto flex flex-col gap-2">
                {loading ? (
                  <div className="py-8 text-center text-[12px]" style={{ color: "var(--text-3)" }}>
                    Mehmonlar yuklanmoqda...
                  </div>
                ) : filteredGuests.length === 0 ? (
                  <div className="py-8 text-center text-[12px]" style={{ color: "var(--text-3)" }}>
                    Mehmonlar topilmadi.
                  </div>
                ) : (
                  filteredGuests.map((g) => {
                    const isSelected = panelMode === "detail" && g.id === selectedGuestId;
                    const guestList = bookingsByGuest.get(g.id) ?? [];
                    const presence = getGuestPresence(g.id);
                    return (
                      <button
                        key={`mob-${g.id}`}
                        type="button"
                        onClick={() => {
                          setSelectedGuestId(g.id);
                          setPanelMode("detail");
                        }}
                        className="w-full text-left p-3 rounded-[10px] border transition-colors"
                        style={{
                          background: isSelected ? "var(--primary-subtle)" : "var(--bg-card-inner)",
                          borderColor: isSelected ? "var(--accent)" : "var(--border-1)",
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-semibold text-[13px] truncate" style={{ color: "var(--text-0)" }}>
                              {g.full_name}
                            </span>
                            {g.is_vip && <StatusPill label="VIP" tone="vip" compact />}
                          </div>
                          <StatusPill label={presence.label} tone={presence.tone} compact />
                        </div>
                        <div className="flex items-center justify-between text-[11px] font-mono mt-1.5" style={{ color: "var(--text-2)" }}>
                          <span>{g.phone}</span>
                          <span>{maskPassport(g.passport_serial)}</span>
                        </div>
                        <div className="text-[10.5px] mt-1" style={{ color: "var(--text-3)" }}>
                          Tashriflar: {guestList.length} ta bron
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="hidden md:block flex-1 overflow-auto">
                <table className="w-full border-collapse text-[11.5px]">
                  <thead>
                    <tr
                      className="sticky top-0 z-10 text-left text-[10px] uppercase tracking-[0.06em]"
                      style={{
                        background: "var(--bg-table-head)",
                        color: "var(--text-3)",
                      }}
                    >
                      <th
                        className="py-2.5 px-3 font-semibold border-b"
                        style={{ borderColor: "var(--border-1)" }}
                      >
                        Mehmon
                      </th>
                      <th
                        className="py-2.5 px-3 font-semibold border-b"
                        style={{ borderColor: "var(--border-1)" }}
                      >
                        Telefon
                      </th>
                      <th
                        className="py-2.5 px-3 font-semibold border-b"
                        style={{ borderColor: "var(--border-1)" }}
                      >
                        Pasport (Niqoblangan)
                      </th>
                      <th
                        className="py-2.5 px-3 font-semibold border-b"
                        style={{ borderColor: "var(--border-1)" }}
                      >
                        Tashriflar
                      </th>
                      <th
                        className="py-2.5 px-3 font-semibold border-b"
                        style={{ borderColor: "var(--border-1)" }}
                      >
                        Holati
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-10 text-center text-[12px]"
                          style={{ color: "var(--text-3)" }}
                        >
                          Mehmonlar yuklanmoqda...
                        </td>
                      </tr>
                    ) : filteredGuests.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-10 text-center text-[12px]"
                          style={{ color: "var(--text-3)" }}
                        >
                          Mehmonlar topilmadi.
                        </td>
                      </tr>
                    ) : (
                      filteredGuests.map((g) => {
                        const isSelected =
                          panelMode === "detail" && g.id === selectedGuestId;
                        const guestList = bookingsByGuest.get(g.id) ?? [];
                        const presence = getGuestPresence(g.id);

                        return (
                          <tr
                            key={g.id}
                            tabIndex={0}
                            onClick={() => {
                              setSelectedGuestId(g.id);
                              setPanelMode("detail");
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setSelectedGuestId(g.id);
                                setPanelMode("detail");
                              }
                            }}
                            className={`cursor-pointer transition-colors ${
                              isSelected
                                ? "[&>td:first-child]:shadow-[inset_3px_0_0_var(--accent)]"
                                : "hover:bg-[var(--bg-hover)]"
                            }`}
                            style={
                              isSelected
                                ? { background: "var(--primary-subtle)" }
                                : undefined
                            }
                          >
                            <td
                              className="py-2.5 px-3 border-b"
                              style={{ borderColor: "var(--border-1)" }}
                            >
                              <div className="flex items-center gap-2.5">
                                <div
                                  className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold border shrink-0"
                                  style={{
                                    background: "var(--bg-control)",
                                    borderColor: g.is_vip
                                      ? "var(--vip)"
                                      : "var(--border-1)",
                                    color: g.is_vip
                                      ? "var(--vip-text)"
                                      : "var(--text-1)",
                                  }}
                                >
                                  {getInitials(g.full_name)}
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className="font-semibold text-[12px]"
                                    style={{ color: "var(--text-0)" }}
                                  >
                                    {g.full_name}
                                  </span>
                                  {g.is_vip && (
                                    <StatusPill label="VIP" tone="vip" compact />
                                  )}
                                </div>
                              </div>
                            </td>
                            <td
                              className="py-2.5 px-3 border-b font-mono text-[11px] whitespace-nowrap"
                              style={{
                                borderColor: "var(--border-1)",
                                color: "var(--text-1)",
                              }}
                            >
                              {g.phone}
                            </td>
                            <td
                              className="py-2.5 px-3 border-b font-mono text-[11px]"
                              style={{
                                borderColor: "var(--border-1)",
                                color: g.passport_serial
                                  ? "var(--text-1)"
                                  : "var(--text-3)",
                              }}
                            >
                              {maskPassport(g.passport_serial)}
                            </td>
                            <td
                              className="py-2.5 px-3 border-b tabular-nums"
                              style={{
                                borderColor: "var(--border-1)",
                                color: "var(--text-2)",
                              }}
                            >
                              {guestList.length} ta bron
                            </td>
                            <td
                              className="py-2.5 px-3 border-b"
                              style={{ borderColor: "var(--border-1)" }}
                            >
                              <StatusPill
                                label={presence.label}
                                tone={presence.tone}
                              />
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
                panelMode === "create" ||
                (panelMode === "detail" && !!selectedGuest)
              }
              onClose={() => setPanelMode("closed")}
              title={
                panelMode === "create"
                  ? "Yangi Mehmon Qo'shish"
                  : "Mehmon profili"
              }
              subtitle={
                panelMode === "create" ? "Bazaga kiritish" : undefined
              }
              footer={
                panelMode === "detail" && selectedGuest ? (
                  <Link
                    href={`/bronlar?yangi=1&guestId=${selectedGuest.id}`}
                    className="btn-primary-gradient active:scale-[0.985] w-full py-2.5 px-4 rounded-[6px] text-[12px] font-semibold flex items-center justify-center gap-2"
                  >
                    <CalendarPlus size={14} />
                    <span>Shu mehmonga yangi bron ochish</span>
                  </Link>
                ) : undefined
              }
            >
              <GuestDetailPanel
                mode={panelMode === "create" ? "create" : "detail"}
                guest={selectedGuest}
                guestBookings={selectedGuestBookings}
                onSaved={async (savedId) => {
                  await fetchData(savedId);
                }}
              />
            </SlideOverDrawer>
          </div>
        </div>
      )}
    </AppShell>
  );
}
