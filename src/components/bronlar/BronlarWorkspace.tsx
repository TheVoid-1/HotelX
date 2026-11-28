"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AppShell } from "@/components/shell/AppShell";
import { useActiveRole } from "@/components/shell/RoleContext";
import { useSound } from "@/components/shell/SoundProvider";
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
      return;
    }
    if (paramKod && bookings.length > 0) {
      const found = bookings.find(
        (b) => b.booking_code.toLowerCase() === paramKod.toLowerCase()
      );
      if (found) setSelectedBookingId(found.id);
    }
  }, [paramYangi, paramKod, paramGuestId, paramRoomId, paramDate, bookings]);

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
        label: "Check-in",
        border: "rgba(88, 158, 122, 0.35)",
        color: "var(--success-text)",
      };
    }
    if (b.status === "joylashgan" && b.check_out_date <= todayISO) {
      return {
        label: "Check-out",
        border: "rgba(184, 97, 102, 0.35)",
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
        <div className="grid grid-cols-1 xl:grid-cols-[1.65fr_1fr] gap-4 items-start">
          {/* Chap Panel: Barcha Buyurtmalar Jurnali */}
          <div className="pms-panel p-3.5 sm:p-4 flex flex-col gap-3 min-w-0 max-h-[540px] xl:max-h-none overflow-hidden">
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
                      className="text-[11px] px-2.5 py-1.5 rounded-md border transition-colors cursor-pointer"
                      style={{
                        background: active
                          ? "var(--bg-active-tab)"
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
              </div>
            </div>

            {loadError && (
              <div
                className="px-3 py-2 rounded-[6px] border text-[12px]"
                style={{
                  background: "rgba(184, 97, 102, 0.1)",
                  borderColor: "rgba(184, 97, 102, 0.3)",
                  color: "var(--danger-text)",
                }}
              >
                {loadError}
              </div>
            )}

            <div className="flex-1 overflow-auto">
              <table className="w-full border-collapse text-[11.5px]">
                <thead>
                  <tr
                    className="sticky top-0 z-10 text-left text-[10px] uppercase tracking-[0.06em]"
                    style={{
                      background: "var(--bg-table-head)",
                      color: "var(--text-3)",
                    }}
                  >
                    <th className="py-2.5 px-3 font-semibold border-b" style={{ borderColor: "var(--border-1)" }}>
                      Bron ID
                    </th>
                    <th className="py-2.5 px-3 font-semibold border-b" style={{ borderColor: "var(--border-1)" }}>
                      Mehmon
                    </th>
                    <th className="py-2.5 px-3 font-semibold border-b" style={{ borderColor: "var(--border-1)" }}>
                      Xona &amp; Toifa
                    </th>
                    <th className="py-2.5 px-3 font-semibold border-b" style={{ borderColor: "var(--border-1)" }}>
                      Muddat (Kirish &rarr; Chiqish)
                    </th>
                    <th className="py-2.5 px-3 font-semibold border-b" style={{ borderColor: "var(--border-1)" }}>
                      Tarif
                    </th>
                    <th className="py-2.5 px-3 font-semibold border-b" style={{ borderColor: "var(--border-1)" }}>
                      To&apos;lov Holati
                    </th>
                    <th className="py-2.5 px-3 font-semibold border-b" style={{ borderColor: "var(--border-1)" }}>
                      Summa
                    </th>
                    <th className="py-2.5 px-3 font-semibold border-b" style={{ borderColor: "var(--border-1)" }}>
                      Harakat
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-10 text-center text-[12px]"
                        style={{ color: "var(--text-3)" }}
                      >
                        Bronlar yuklanmoqda...
                      </td>
                    </tr>
                  ) : filteredBookings.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-10 text-center text-[12px]"
                        style={{ color: "var(--text-3)" }}
                      >
                        Filtr bo&apos;yicha bronlar topilmadi.
                      </td>
                    </tr>
                  ) : (
                    filteredBookings.map((b) => {
                      const isSelected = b.id === selectedBookingId;
                      const nights = diffNights(
                        b.check_in_date,
                        b.check_out_date
                      );
                      const statusInfo = getRowStatusInfo(b);
                      const actionBtn = getQuickAction(b);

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
                          className="cursor-pointer transition-colors hover:bg-[var(--bg-hover)]"
                          style={{
                            background: isSelected
                              ? "var(--primary-subtle)"
                              : "transparent",
                          }}
                        >
                          <td
                            className="py-2 px-2.5 border-b whitespace-nowrap"
                            style={{ borderColor: "var(--border-1)" }}
                          >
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
                          <td
                            className="py-2 px-2.5 border-b whitespace-nowrap"
                            style={{ borderColor: "var(--border-1)" }}
                          >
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
                          </td>
                          <td
                            className="py-2 px-2.5 border-b whitespace-nowrap"
                            style={{ borderColor: "var(--border-1)" }}
                          >
                            <div
                              className="font-semibold text-[12px]"
                              style={{ color: "var(--text-0)" }}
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
                            className="py-2.5 px-3 border-b whitespace-nowrap"
                            style={{
                              borderColor: "var(--border-1)",
                              color: "var(--text-1)",
                            }}
                          >
                            {formatShortUzDate(b.check_in_date)} &rarr;{" "}
                            {formatShortUzDate(b.check_out_date)}{" "}
                            <span style={{ color: "var(--text-3)" }}>
                              (
                              {b.status === "joylashgan" &&
                              b.check_out_date === todayISO
                                ? "Bugun"
                                : `${nights} kecha`}
                              )
                            </span>
                          </td>
                          <td
                            className="py-2.5 px-3 border-b"
                            style={{ borderColor: "var(--border-1)" }}
                          >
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
                          <td
                            className="py-2.5 px-3 border-b"
                            style={{ borderColor: "var(--border-1)" }}
                          >
                            <StatusPill
                              label={statusInfo.label}
                              tone={statusInfo.tone}
                            />
                          </td>
                          <td
                            className="py-2.5 px-3 border-b tabular-nums whitespace-nowrap"
                            style={{ borderColor: "var(--border-1)" }}
                          >
                            <strong style={{ color: "var(--text-0)" }}>
                              {formatSom(b.total_amount)}
                            </strong>
                          </td>
                          <td
                            className="py-2.5 px-3 border-b"
                            style={{ borderColor: "var(--border-1)" }}
                          >
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedBookingId(b.id);
                              }}
                              className="text-[10.5px] font-medium px-2.5 py-1 rounded-[5px] border cursor-pointer whitespace-nowrap"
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
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* O'ng Panel: Yangi Bron Yaratish yoki Tanlangan Bron Tafsilotlari */}
          {selectedBooking ? (
            <BookingDetailPanel
              booking={selectedBooking}
              rooms={rooms}
              allBookings={bookings}
              bookingRooms={bookingRooms.filter(
                (br) => br.booking_id === selectedBooking.id
              )}
              changeRequests={changeRequests.filter(
                (cr) => cr.booking_id === selectedBooking.id
              )}
              onSwitchToCreate={() => setSelectedBookingId(null)}
              onUpdated={() => fetchData(selectedBooking.id)}
            />
          ) : (
            <BookingFormPanel
              rooms={rooms}
              guests={guests}
              bookings={bookings}
              initialGuestId={paramGuestId}
              initialRoomId={paramRoomId}
              initialCheckInDate={paramDate}
              onCreated={async (newId) => {
                await fetchData(newId);
              }}
            />
          )}
        </div>
      )}
    </AppShell>
  );
}
