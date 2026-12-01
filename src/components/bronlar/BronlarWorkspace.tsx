"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BookOpenCheck, Plus } from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import { useActiveRole } from "@/components/shell/RoleContext";
import { useSound } from "@/components/shell/SoundProvider";
import { EmptyState } from "@/components/ui/EmptyState";
import { SlideOverDrawer } from "@/components/ui/SlideOverDrawer";
import { StatusPill, type DotTone } from "@/components/ui/StatusPill";
import { supabase } from "@/lib/supabase/client";
import { formatShortUzDate, formatSom } from "@/lib/format";
import type {
  BookingChangeRequestItem,
  BookingRoomItem,
  GuestItem,
  RoomItem,
} from "@/types/pms";
import { BookingFormPanel } from "./BookingFormPanel";
import { BookingDetailPanel } from "./BookingDetailPanel";
import {
  BOARD_SHORT_LABELS,
  diffNights,
  EnrichedBooking,
  getTashkentTodayISO,
} from "./bookingUtils";

type FilterTab =
  | "barchasi"
  | "joylashgan"
  | "kutilmoqda"
  | "chiqish"
  | "veb_onlayn";

export function BronlarWorkspace() {
  const { user } = useActiveRole();
  const { playTap } = useSound();
  const searchParams = useSearchParams();
  const router = useRouter();
  const todayISO = useMemo(() => getTashkentTodayISO(), []);

  const [bookings, setBookings] = useState<EnrichedBooking[]>([]);
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [guests, setGuests] = useState<GuestItem[]>([]);
  const [bookingRooms, setBookingRooms] = useState<BookingRoomItem[]>([]);
  const [changeRequests, setChangeRequests] = useState<
    BookingChangeRequestItem[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<FilterTab>("barchasi");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(
    null
  );
  const [createOpen, setCreateOpen] = useState(false);
  const appliedKod = useRef<string | null>(null);

  const hasAccess =
    user.role === "administrator" || user.role === "resepsionist";

  const fetchData = useCallback(async (selectId?: string) => {
    setLoadError(null);
    const [bRes, gRes, rRes, brRes, crRes] = await Promise.all([
      supabase
        .from("bookings")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase.from("guests").select("*").order("full_name"),
      supabase.from("rooms").select("*").order("room_number"),
      supabase.from("booking_rooms").select("*").order("created_at"),
      supabase
        .from("booking_change_requests")
        .select("*")
        .order("created_at", { ascending: false }),
    ]);

    if (bRes.error || gRes.error || rRes.error) {
      setLoadError("Ma'lumotlarni bazadan yuklashda xatolik yuz berdi.");
      setLoading(false);
      return;
    }

    const guestsList = (gRes.data ?? []) as GuestItem[];
    const roomsList = (rRes.data ?? []) as RoomItem[];
    const guestMap = new Map(guestsList.map((g) => [g.id, g]));
    const roomMap = new Map(roomsList.map((r) => [r.id, r]));

    const enriched: EnrichedBooking[] = [];
    for (const raw of bRes.data ?? []) {
      const guest = guestMap.get(raw.guest_id);
      const room = roomMap.get(raw.room_id);
      if (guest && room) {
        enriched.push({
          ...(raw as unknown as EnrichedBooking),
          guest,
          room,
        });
      }
    }

    setGuests(guestsList);
    setRooms(roomsList);
    setBookings(enriched);
    setBookingRooms(
      ((brRes.data ?? []) as BookingRoomItem[]).map((br) => ({
        ...br,
        room: roomMap.get(br.room_id),
      }))
    );
    setChangeRequests((crRes.data ?? []) as BookingChangeRequestItem[]);
    if (selectId) {
      setSelectedBookingId(selectId);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // URL parametrlarini (?yangi=1, ?kod=BR-2940, ?room=..., ?date=...) boshqarish
  const paramYangi = searchParams.get("yangi");
  const paramKod = searchParams.get("kod");
  const paramGuestId = searchParams.get("guestId");
  const paramRoomId = searchParams.get("room");
  const paramDate = searchParams.get("date");

  useEffect(() => {
    if (paramYangi === "1" || paramGuestId || paramRoomId || paramDate) {
      setSelectedBookingId(null);
      setCreateOpen(true);
    }
  }, [paramYangi, paramGuestId, paramRoomId, paramDate]);

  useEffect(() => {
    if (!paramKod) {
      appliedKod.current = null;
      return;
    }
    if (appliedKod.current === paramKod) return;
    const found = bookings.find(
      (b) => b.booking_code.toLowerCase() === paramKod.toLowerCase()
    );
    if (found) {
      appliedKod.current = paramKod;
      setSelectedBookingId(found.id);
    }
  }, [paramKod, bookings]);

  const openCreate = () => {
    setSelectedBookingId(null);
    setCreateOpen(true);
  };

  const closeDrawer = () => {
    setSelectedBookingId(null);
    setCreateOpen(false);
    // Parametrlar qolsa, shu havola qayta bosilganda drawer ochilmaydi
    if (searchParams.toString()) router.replace("/bronlar", { scroll: false });
  };

  const counts = useMemo(() => {
    const joylashgan = bookings.filter((b) => b.status === "joylashgan").length;
    const kutilmoqda = bookings.filter((b) => b.status === "kutilmoqda").length;
    const chiqish = bookings.filter(
      (b) =>
        b.status === "chiqgan" ||
        (b.status === "joylashgan" && b.check_out_date <= todayISO)
    ).length;
    const veb = bookings.filter(
      (b) =>
        b.source === "veb_onlayn" || b.status === "tasdiqlash_kutilmoqda"
    ).length;

    return {
      barchasi: bookings.length,
      joylashgan,
      kutilmoqda,
      chiqish,
      veb_onlayn: veb,
    };
  }, [bookings, todayISO]);

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
      if (activeTab === "joylashgan" && b.status !== "joylashgan") return false;
      if (activeTab === "kutilmoqda" && b.status !== "kutilmoqda") return false;
      if (
        activeTab === "chiqish" &&
        b.status !== "chiqgan" &&
        !(b.status === "joylashgan" && b.check_out_date <= todayISO)
      ) {
        return false;
      }
      if (
        activeTab === "veb_onlayn" &&
        b.source !== "veb_onlayn" &&
        b.status !== "tasdiqlash_kutilmoqda"
      ) {
        return false;
      }

      if (!q) return true;
      return (
        b.booking_code.toLowerCase().includes(q) ||
        b.guest.full_name.toLowerCase().includes(q) ||
        b.guest.phone.toLowerCase().includes(q) ||
        b.room.room_number.toLowerCase().includes(q) ||
        b.room.category.toLowerCase().includes(q)
      );
    });
  }, [bookings, activeTab, searchQuery, todayISO]);

  const selectedBooking = useMemo(
    () => bookings.find((b) => b.id === selectedBookingId) ?? null,
    [bookings, selectedBookingId]
  );

  const getRowStatusInfo = (
    b: EnrichedBooking
  ): { label: string; tone: DotTone } => {
    if (b.status === "tasdiqlash_kutilmoqda") {
      return { label: "Veb-onlayn", tone: "band" };
    }
    if (b.status === "bekor_qilingan") {
      return { label: "Bekor qilingan", tone: "danger" };
    }
    if (b.status === "chiqgan") {
      return { label: "Chiqib ketgan", tone: "bosh" };
    }
    if (b.status === "joylashgan" && b.check_out_date <= todayISO) {
      return { label: "Chiqish (12:00)", tone: "danger" };
    }
    if (b.paid_amount >= b.total_amount && b.total_amount > 0) {
      return { label: "To'langan", tone: "success" };
    }
    if (b.paid_amount > 0 && b.paid_amount < b.total_amount) {
      const pct = Math.round((b.paid_amount / b.total_amount) * 100);
      return { label: `Depozit ${pct}%`, tone: "warning" };
    }
    return { label: "Kutilmoqda", tone: "warning" };
  };

  const getQuickAction = (b: EnrichedBooking) => {
    if (b.status === "tasdiqlash_kutilmoqda") {
      return {
        label: "Tasdiqlash",
        border: "var(--primary-border)",
        color: "var(--primary)",
      };
    }
    if (b.status === "kutilmoqda") {
      return {
        label: "Joylashtirish",
        border: "var(--success-line)",
        color: "var(--success-text)",
      };
    }
    if (b.status === "joylashgan" && b.check_out_date <= todayISO) {
      return {
        label: "Chiqarish",
        border: "var(--danger-line)",
        color: "var(--danger-text)",
      };
    }
    return {
      label: "Batafsil",
      border: "var(--border-1)",
      color: "var(--text-1)",
    };
  };

  const FILTER_TABS: { key: FilterTab; label: string; count: number }[] = [
    { key: "barchasi", label: "Barchasi", count: counts.barchasi },
    { key: "joylashgan", label: "Joylashgan", count: counts.joylashgan },
    { key: "kutilmoqda", label: "Kutilmoqda", count: counts.kutilmoqda },
    { key: "chiqish", label: "Chiqish", count: counts.chiqish },
    { key: "veb_onlayn", label: "Veb-onlayn", count: counts.veb_onlayn },
  ];

  return (
    <AppShell
      title="Bronlar Ro'yxati"
      searchPlaceholder="Bron ID, mehmon, telefon..."
      onSearchChange={setSearchQuery}
    >
      {!hasAccess ? (
        <div className="pms-panel p-6 max-w-xl">
          <h2
            className="text-[15px] font-bold"
            style={{ color: "var(--text-0)" }}
          >
            Kirish cheklangan
          </h2>
          <p className="text-[12.5px] mt-1.5" style={{ color: "var(--text-2)" }}>
            Bronlar bo&apos;limi faqat Administrator va Resepsionist rollari
            uchun mo&apos;ljallangan. Yuqoridagi profil menyusidan rolni
            almashtiring.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {/* Barcha Buyurtmalar Jurnali */}
          <div className="pms-panel w-full p-3.5 sm:p-4 flex flex-col gap-3 min-w-0">
            <div
              className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b shrink-0"
              style={{ borderColor: "var(--border-1)" }}
            >
              <div>
                <h2
                  className="text-[14.5px] font-bold"
                  style={{ color: "var(--text-0)" }}
                >
                  Barcha Buyurtmalar Jurnali
                </h2>
                <p
                  className="text-[11px] mt-0.5"
                  style={{ color: "var(--text-3)" }}
                >
                  Jami {counts.barchasi} ta qayd · {counts.joylashgan} mehmon
                  ayni paytda xonada
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {FILTER_TABS.map((tab) => {
                  const active = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => {
                        playTap();
                        setActiveTab(tab.key);
                      }}
                      className="text-[11.5px] px-2.5 py-1.5 rounded-[8px] border transition-all duration-150 cursor-pointer flex items-center gap-1.5"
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
                      <span>{tab.label}</span>
                      <span
                        className="text-[10.5px] tabular-nums px-1.5 py-0.5 rounded-full"
                        style={{
                          background: active
                            ? "var(--primary-border)"
                            : "var(--bg-badge-subtle)",
                          color: active ? "var(--text-0)" : "var(--text-3)",
                        }}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    openCreate();
                  }}
                  className="btn-primary-gradient active:scale-[0.985] px-3 py-1.5 rounded-[8px] text-[11.5px] font-semibold flex items-center gap-1.5 cursor-pointer ml-1"
                >
                  <Plus size={12} />
                  <span>Yangi bron</span>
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

            <div className="@container overflow-x-auto">
              {loading ? (
                <div
                  className="py-12 text-center text-[12px]"
                  style={{ color: "var(--text-3)" }}
                >
                  Bronlar yuklanmoqda...
                </div>
              ) : filteredBookings.length === 0 ? (
                <EmptyState
                  icon={BookOpenCheck}
                  title="Filtr bo'yicha bronlar topilmadi"
                  description="Boshqa holat tabini tanlang, qidiruvni tozalang yoki yangi bron yarating."
                  actionLabel={
                    searchQuery || activeTab !== "barchasi"
                      ? "Filtrni tozalash"
                      : undefined
                  }
                  onAction={() => {
                    setSearchQuery("");
                    setActiveTab("barchasi");
                  }}
                />
              ) : (
                <>
                  {/* Mobile Card View */}
                  <div className="flex flex-col gap-2 @4xl:hidden">
                    {filteredBookings.map((b) => {
                      const isSelected = b.id === selectedBookingId;
                      const nights = diffNights(
                        b.check_in_date,
                        b.check_out_date
                      );
                      const statusInfo = getRowStatusInfo(b);
                      const actionBtn = getQuickAction(b);
                      const initials = b.guest.full_name
                        .split(" ")
                        .slice(0, 2)
                        .map((w) => w[0] ?? "")
                        .join("")
                        .toUpperCase();

                      return (
                        <div
                          key={b.id}
                          onClick={() => {
                            playTap();
                            setSelectedBookingId(b.id);
                          }}
                          className="pms-tile p-3 border cursor-pointer"
                          style={{
                            background: isSelected
                              ? "var(--primary-subtle)"
                              : "var(--bg-card)",
                            borderColor: isSelected
                              ? "var(--primary-border)"
                              : "var(--border-1)",
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-semibold border shrink-0"
                                style={{
                                  background: "var(--bg-control)",
                                  borderColor: "var(--border-2)",
                                  color: "var(--text-0)",
                                }}
                              >
                                {initials}
                              </span>
                              <div className="min-w-0">
                                <div
                                  className="text-[12.5px] font-semibold truncate"
                                  style={{ color: "var(--text-0)" }}
                                >
                                  {b.guest.full_name}
                                  {b.guest.is_vip && (
                                    <span
                                      className="ml-1 text-[10.5px]"
                                      style={{ color: "var(--vip-text)" }}
                                    >
                                      (VIP)
                                    </span>
                                  )}
                                </div>
                                <div
                                  className="text-[11px] font-mono"
                                  style={{ color: "var(--text-3)" }}
                                >
                                  {b.booking_code} · {b.room.room_number}-xona
                                </div>
                              </div>
                            </div>
                            <StatusPill
                              label={statusInfo.label}
                              tone={statusInfo.tone}
                            />
                          </div>

                          <div
                            className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t text-[11.5px]"
                            style={{ borderColor: "var(--border-1)" }}
                          >
                            <span style={{ color: "var(--text-2)" }}>
                              {formatShortUzDate(b.check_in_date)} &rarr;{" "}
                              {formatShortUzDate(b.check_out_date)} ({nights}{" "}
                              kecha)
                            </span>
                            <strong
                              className="tabular-nums"
                              style={{ color: "var(--text-0)" }}
                            >
                              {formatSom(b.total_amount)}
                            </strong>
                          </div>

                          <div className="mt-2 flex justify-end">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedBookingId(b.id);
                              }}
                              className="text-[11px] font-medium px-3 py-1.5 rounded-[7px] border cursor-pointer"
                              style={{
                                background: "var(--bg-control)",
                                borderColor: actionBtn.border,
                                color: actionBtn.color,
                              }}
                            >
                              {actionBtn.label}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop Table View */}
                  <table className="pms-table hidden @4xl:table">
                    <thead>
                      <tr>
                        <th>Bron ID</th>
                        <th>Mehmon</th>
                        <th>Xona &amp; Toifa</th>
                        <th>Muddat (Kirish &rarr; Chiqish)</th>
                        <th>Tarif</th>
                        <th>To&apos;lov Holati</th>
                        <th className="!text-right">Summa</th>
                        <th className="!text-right">Harakat</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredBookings.map((b) => {
                        const isSelected = b.id === selectedBookingId;
                        const nights = diffNights(
                          b.check_in_date,
                          b.check_out_date
                        );
                        const statusInfo = getRowStatusInfo(b);
                        const actionBtn = getQuickAction(b);
                        const initials = b.guest.full_name
                          .split(" ")
                          .slice(0, 2)
                          .map((w) => w[0] ?? "")
                          .join("")
                          .toUpperCase();

                        return (
                          <tr
                            key={b.id}
                            tabIndex={0}
                            onClick={() => {
                              playTap();
                              setSelectedBookingId(b.id);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                playTap();
                                setSelectedBookingId(b.id);
                              }
                            }}
                            className={
                              isSelected
                                ? "cursor-pointer [&>td:first-child]:shadow-[inset_3px_0_0_var(--accent)]"
                                : "cursor-pointer transition-colors hover:bg-[var(--bg-hover)]"
                            }
                            style={
                              isSelected
                                ? { background: "var(--primary-subtle)" }
                                : undefined
                            }
                          >
                            <td className="whitespace-nowrap">
                              <span
                                className="font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded border whitespace-nowrap"
                                style={{
                                  background: "var(--bg-badge-subtle)",
                                  borderColor: "var(--border-1)",
                                  color: "var(--text-1)",
                                }}
                              >
                                {b.booking_code}
                              </span>
                            </td>
                            <td>
                              <div className="flex items-center gap-2.5">
                                <span
                                  className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-semibold border shrink-0"
                                  style={{
                                    background: "var(--bg-control)",
                                    borderColor: "var(--border-2)",
                                    color: "var(--text-0)",
                                  }}
                                >
                                  {initials}
                                </span>
                                <div className="flex flex-col gap-0.5">
                                  <span
                                    className="font-semibold text-[12px]"
                                    style={{ color: "var(--text-0)" }}
                                  >
                                    {b.guest.full_name}{" "}
                                    {b.guest.is_vip && (
                                      <span
                                        className="text-[11px]"
                                        style={{ color: "var(--vip-text)" }}
                                      >
                                        (VIP)
                                      </span>
                                    )}
                                  </span>
                                  <span
                                    className="text-[11px] font-mono whitespace-nowrap"
                                    style={{ color: "var(--text-3)" }}
                                  >
                                    {b.guest.phone}
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td>
                              <div
                                className="font-mono font-semibold text-[12px] whitespace-nowrap"
                                style={{ color: "var(--vip-text)" }}
                              >
                                {b.room.room_number}-xona
                              </div>
                              <div
                                className="text-[11px]"
                                style={{ color: "var(--text-3)" }}
                              >
                                {b.room.category}
                              </div>
                            </td>
                            <td
                              className="whitespace-nowrap"
                              style={{ color: "var(--text-1)" }}
                            >
                              {formatShortUzDate(b.check_in_date)} &rarr;{" "}
                              {formatShortUzDate(b.check_out_date)}
                              <span
                                className="block text-[11px]"
                                style={{ color: "var(--text-3)" }}
                              >
                                (
                                {b.status === "joylashgan" &&
                                b.check_out_date === todayISO
                                  ? "Bugun"
                                  : `${nights} kecha`}
                                )
                              </span>
                            </td>
                            <td>
                              <span
                                className="text-[11px] font-medium px-1.5 py-0.5 rounded border whitespace-nowrap"
                                style={{
                                  background: "var(--bg-badge-subtle)",
                                  borderColor: "var(--border-1)",
                                  color: "var(--text-2)",
                                }}
                              >
                                {BOARD_SHORT_LABELS[b.board_type]}
                              </span>
                            </td>
                            <td>
                              <StatusPill
                                label={statusInfo.label}
                                tone={statusInfo.tone}
                              />
                            </td>
                            <td className="tabular-nums whitespace-nowrap text-right">
                              <strong style={{ color: "var(--text-0)" }}>
                                {formatSom(b.total_amount)}
                              </strong>
                            </td>
                            <td className="text-right">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedBookingId(b.id);
                                }}
                                className="text-[11px] font-medium px-2.5 py-1 rounded-[7px] border cursor-pointer whitespace-nowrap transition-colors hover:border-[var(--border-2)]"
                                style={{
                                  background: "var(--bg-control)",
                                  borderColor: actionBtn.border,
                                  color: actionBtn.color,
                                }}
                              >
                                {actionBtn.label}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </>
              )}
            </div>
          </div>

          <SlideOverDrawer
            open={createOpen || !!selectedBooking}
            onClose={closeDrawer}
            title={
              selectedBooking
                ? `Bron ${selectedBooking.booking_code}`
                : "Yangi Bron Yaratish"
            }
            subtitle={
              selectedBooking
                ? selectedBooking.guest.full_name
                : "Tezkor kiritish"
            }
            width="lg"
          >
            {selectedBooking ? (
              <BookingDetailPanel
                booking={selectedBooking}
                rooms={rooms}
                allBookings={bookings}
                bookingRooms={bookingRooms.filter(
                  (br) => br.booking_id === selectedBooking.id
                )}
                allBookingRooms={bookingRooms}
                changeRequests={changeRequests.filter(
                  (cr) => cr.booking_id === selectedBooking.id
                )}
                onSwitchToCreate={openCreate}
                onUpdated={() => fetchData(selectedBooking.id)}
              />
            ) : (
              <BookingFormPanel
                rooms={rooms}
                guests={guests}
                bookings={bookings}
                bookingRooms={bookingRooms}
                initialGuestId={paramGuestId}
                initialRoomId={paramRoomId}
                initialCheckInDate={paramDate}
                onCreated={async (newId) => {
                  await fetchData(newId);
                }}
              />
            )}
          </SlideOverDrawer>
        </div>
      )}
    </AppShell>
  );
}
