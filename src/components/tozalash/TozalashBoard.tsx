"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { ShieldAlert } from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import { SlideOverDrawer } from "@/components/ui/SlideOverDrawer";
import { useActiveRole } from "@/components/shell/RoleContext";
import { KpiCard } from "@/components/ui/KpiCard";
import { formatSom } from "@/lib/format";
import { supabase } from "@/lib/supabase/client";
import {
  ROLE_LABELS,
  type DamageCatalogItem,
  type RoomCleaningStatus,
  type RoomItem,
  type StaffMember,
} from "@/types/pms";
import type {
  ActiveBookingMatch,
  CleaningInspectionRecord,
} from "./InspectionDrawer";

const InspectionDrawer = dynamic(
  () => import("./InspectionDrawer").then((m) => m.InspectionDrawer),
  { ssr: false }
);
import {
  RoomMatrixPanel,
  type RoomWithHousekeeper,
} from "./RoomMatrixPanel";

function resolveHousekeeperForRoom(
  room: RoomItem,
  housekeepers: StaffMember[]
): StaffMember | null {
  if (room.assigned_housekeeper_id) {
    const explicit = housekeepers.find(
      (h) => h.id === room.assigned_housekeeper_id
    );
    if (explicit) return explicit;
  }
  const byFloorLogin: Record<number, string> = {
    3: "gulnora.hk",
    2: "nodira.hk",
    1: "malika.hk",
  };
  const preferredLogin = byFloorLogin[room.floor];
  if (preferredLogin) {
    const match = housekeepers.find((h) => h.login === preferredLogin);
    if (match) return match;
  }
  if (housekeepers.length === 0) return null;
  return housekeepers[room.floor % housekeepers.length] ?? null;
}

interface BookingRowRaw {
  id: string;
  booking_code: string;
  room_id: string;
  status: string;
  total_amount: number;
  paid_amount: number;
  check_in_date: string;
  check_out_date: string;
  guests: { id: string; full_name: string } | null;
}

export function TozalashBoard() {
  const { user } = useActiveRole();
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [damageCatalog, setDamageCatalog] = useState<DamageCatalogItem[]>([]);
  const [bookings, setBookings] = useState<ActiveBookingMatch[]>([]);
  const [inspections, setInspections] = useState<CleaningInspectionRecord[]>(
    []
  );
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<
    RoomCleaningStatus | "barchasi"
  >("barchasi");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [roomsRes, staffRes, catalogRes, bookingsRes, inspRes] =
      await Promise.all([
        supabase
          .from("rooms")
          .select("*")
          .order("floor", { ascending: false })
          .order("room_number", { ascending: true }),
        supabase
          .from("staff")
          // Parol xeshi va boshqa maxfiy ustunlarsiz
          .select("id, login, full_name, role, is_active, base_salary, work_days, must_change_password, created_at")
          .eq("is_active", true)
          .order("full_name", { ascending: true }),
        supabase
          .from("damage_catalog")
          .select("*")
          .eq("is_active", true)
          .order("item_name", { ascending: true }),
        supabase
          .from("bookings")
          .select(
            "id, booking_code, room_id, status, total_amount, paid_amount, check_in_date, check_out_date, guests(id, full_name)"
          )
          .in("status", ["joylashgan", "kutilmoqda", "chiqgan"])
          .order("check_in_date", { ascending: false }),
        supabase
          .from("cleaning_inspections")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(60),
      ]);

    if (roomsRes.data) setRooms(roomsRes.data as RoomItem[]);
    if (staffRes.data) setStaff(staffRes.data as StaffMember[]);
    if (catalogRes.data) setDamageCatalog(catalogRes.data as DamageCatalogItem[]);
    if (bookingsRes.data) {
      const mapped: ActiveBookingMatch[] = (
        bookingsRes.data as unknown as BookingRowRaw[]
      ).map((b) => ({
        id: b.id,
        booking_code: b.booking_code,
        room_id: b.room_id,
        status: b.status,
        total_amount: b.total_amount,
        paid_amount: b.paid_amount,
        check_in_date: b.check_in_date,
        check_out_date: b.check_out_date,
        guest_name: b.guests?.full_name ?? "Noma'lum mehmon",
      }));
      setBookings(mapped);
    }
    if (inspRes.data) {
      setInspections(inspRes.data as CleaningInspectionRecord[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const housekeepers = useMemo(
    () => staff.filter((s) => s.role === "xona_xizmatchisi"),
    [staff]
  );

  const activeStaffRecord = useMemo(
    () =>
      staff.find((s) => s.login === user.login) ??
      staff.find((s) => s.role === user.role) ??
      null,
    [staff, user.login, user.role]
  );

  const roomsWithHousekeeper = useMemo<RoomWithHousekeeper[]>(() => {
    return rooms.map((r) => ({
      ...r,
      housekeeper: resolveHousekeeperForRoom(r, housekeepers),
    }));
  }, [rooms, housekeepers]);

  const isHousekeeperView = user.role === "xona_xizmatchisi";

  const roleScopedRooms = useMemo(() => {
    const base = isHousekeeperView
      ? roomsWithHousekeeper.filter(
          (r) =>
            r.housekeeper?.login === user.login ||
            (activeStaffRecord &&
              r.assigned_housekeeper_id === activeStaffRecord.id)
        )
      : roomsWithHousekeeper;

    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (r) =>
        r.room_number.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        (r.housekeeper?.full_name.toLowerCase().includes(q) ?? false)
    );
  }, [
    roomsWithHousekeeper,
    isHousekeeperView,
    user.login,
    activeStaffRecord,
    searchQuery,
  ]);

  const selectedRoom = useMemo(
    () => roleScopedRooms.find((r) => r.id === selectedRoomId) ?? null,
    [roleScopedRooms, selectedRoomId]
  );

  // Zarar faqat xonada YASHAGAN mehmonga yoziladi: hozir joylashgan yoki
  // oxirgi 2 kun ichida chiqib ketgan. Kelajakdagi (kutilmoqda) bronga hech qachon.
  const linkedBooking = useMemo(() => {
    if (!selectedRoom) return null;
    const roomBookings = bookings.filter((b) => b.room_id === selectedRoom.id);
    const occupying = roomBookings.find((b) => b.status === "joylashgan");
    if (occupying) return occupying;
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Tashkent",
    }).format(new Date());
    const [y, m, d] = today.split("-").map(Number);
    const twoDaysAgo = new Date(Date.UTC(y, m - 1, d - 2))
      .toISOString()
      .slice(0, 10);
    return (
      roomBookings
        .filter(
          (b) =>
            b.status === "chiqgan" &&
            b.check_out_date >= twoDaysAgo &&
            b.check_out_date <= today
        )
        .sort((a, b) => b.check_out_date.localeCompare(a.check_out_date))[0] ??
      null
    );
  }, [selectedRoom, bookings]);

  const selectedRoomInspections = useMemo(
    () =>
      selectedRoom
        ? inspections.filter((i) => i.room_id === selectedRoom.id)
        : [],
    [selectedRoom, inspections]
  );

  const kpiStats = useMemo(() => {
    const total = roleScopedRooms.length;
    const clean = roleScopedRooms.filter((r) => r.cleaning_status === "toza");
    const cleaning = roleScopedRooms.filter(
      (r) => r.cleaning_status === "tozalanmoqda"
    );
    const inspection = roleScopedRooms.filter(
      (r) => r.cleaning_status === "tekshiruv"
    );
    const damage = roleScopedRooms.filter(
      (r) => r.cleaning_status === "zarar" || r.operational_status === "tamirda"
    );
    const floors = new Set(roleScopedRooms.map((r) => r.floor)).size;
    const pct = total > 0 ? ((clean.length / total) * 100).toFixed(1) : "0";
    return {
      total,
      floors,
      cleanCount: clean.length,
      pct,
      cleaningCount: cleaning.length,
      cleaningRooms: cleaning.map((r) => r.room_number).join(", "),
      inspectionCount: inspection.length,
      damageCount: damage.length,
    };
  }, [roleScopedRooms]);

  const handleQuickStatusChange = async (
    roomId: string,
    nextStatus: RoomCleaningStatus
  ) => {
    const targetRoom = rooms.find((r) => r.id === roomId);
    // Zarar holatini faqat administrator/resepsionist yopa oladi
    if (
      targetRoom?.cleaning_status === "zarar" &&
      nextStatus !== "zarar" &&
      user.role === "xona_xizmatchisi"
    ) {
      return;
    }
    const { error } = await supabase
      .from("rooms")
      .update({ cleaning_status: nextStatus })
      .eq("id", roomId);
    if (!error) {
      setRooms((prev) =>
        prev.map((r) =>
          r.id === roomId ? { ...r, cleaning_status: nextStatus } : r
        )
      );
      await supabase.from("audit_logs").insert({
        actor_name: user.fullName,
        actor_role: ROLE_LABELS[user.role],
        category: "Tozalash",
        action: `${targetRoom?.room_number ?? ""}-xona holati o'zgartirildi`,
        details: `Yangi holat: ${nextStatus}`,
      });
    }
  };

  const handleAssignHousekeeper = async (
    roomId: string,
    housekeeperId: string | null
  ) => {
    const targetRoom = rooms.find((r) => r.id === roomId);
    const assignedStaff = housekeepers.find((h) => h.id === housekeeperId);
    const { error } = await supabase
      .from("rooms")
      .update({ assigned_housekeeper_id: housekeeperId })
      .eq("id", roomId);
    if (!error) {
      setRooms((prev) =>
        prev.map((r) =>
          r.id === roomId
            ? { ...r, assigned_housekeeper_id: housekeeperId }
            : r
        )
      );
      await supabase.from("audit_logs").insert({
        actor_name: user.fullName,
        actor_role: ROLE_LABELS[user.role],
        category: "Tozalash",
        action: `${targetRoom?.room_number ?? ""}-xona xizmatchisi yangilandi`,
        details: assignedStaff
          ? `Mas'ul: ${assignedStaff.full_name}`
          : "Qavat bo'yicha standart",
      });
    }
  };

  const handleSubmitInspection = async (payload: {
    roomId: string;
    bookingId: string | null;
    towelsOk: boolean;
    robesOk: boolean;
    coffeeSetOk: boolean;
    minibarNote: string;
    damageItem: DamageCatalogItem | null;
    photoDataUrl: string | null;
    photoFileName: string | null;
  }): Promise<boolean> => {
    const targetRoom = rooms.find((r) => r.id === payload.roomId);
    if (!targetRoom) return false;

    const damageAmount = payload.damageItem
      ? payload.damageItem.fixed_price
      : 0;
    const canClearDamage =
      user.role === "administrator" || user.role === "resepsionist";
    const nextCleaningStatus: RoomCleaningStatus = payload.damageItem
      ? "zarar"
      : targetRoom.cleaning_status === "zarar" && !canClearDamage
      ? "zarar" // xona xizmatchisi zararni nazorat formasi orqali ham yopa olmaydi
      : payload.towelsOk && payload.robesOk && payload.coffeeSetOk
      ? "toza"
      : "tekshiruv";

    // Bron faqat shu xonaga tegishli va joylashgan/yaqinda chiqgan bo'lsa bog'lanadi
    const chargeableBooking =
      payload.bookingId && linkedBooking && linkedBooking.id === payload.bookingId
        ? linkedBooking
        : null;

    const { data: inspData, error: inspErr } = await supabase
      .from("cleaning_inspections")
      .insert({
        room_id: payload.roomId,
        booking_id: chargeableBooking?.id ?? null,
        inspector_id: activeStaffRecord?.id ?? null,
        towels_ok: payload.towelsOk,
        robes_ok: payload.robesOk,
        coffee_set_ok: payload.coffeeSetOk,
        minibar_note: payload.minibarNote,
        damage_catalog_id: payload.damageItem?.id ?? null,
        damage_amount: damageAmount,
        photo_url: payload.photoDataUrl,
        status: "tasdiqlangan",
      })
      .select("*")
      .single();

    if (inspErr) return false;

    await supabase
      .from("rooms")
      .update({ cleaning_status: nextCleaningStatus })
      .eq("id", payload.roomId);

    if (payload.damageItem && damageAmount > 0) {
      if (chargeableBooking) {
        // Eskirgan state emas, bazadagi joriy summaga qo'shiladi (yagona joy: Kassa uni qayta qo'shmaydi)
        const { data: fresh } = await supabase
          .from("bookings")
          .select("total_amount, status")
          .eq("id", chargeableBooking.id)
          .maybeSingle();
        if (fresh && (fresh.status === "joylashgan" || fresh.status === "chiqgan")) {
          const updatedTotal = fresh.total_amount + damageAmount;
          await supabase
            .from("bookings")
            .update({ total_amount: updatedTotal })
            .eq("id", chargeableBooking.id)
            .eq("total_amount", fresh.total_amount);
          setBookings((prev) =>
            prev.map((b) =>
              b.id === chargeableBooking.id
                ? { ...b, total_amount: updatedTotal }
                : b
            )
          );
        }
      }

      await supabase.from("notifications").insert({
        title: "Zarar qayd etildi",
        message: `${targetRoom.room_number}-xonada ${payload.damageItem.item_name} aniqlandi (${formatSom(damageAmount)}).`,
        category: "tozalash",
        target_role: "administrator",
        priority: "muhim",
        action_url: "/tozalash",
      });
    }

    await supabase.from("audit_logs").insert({
      actor_name: user.fullName,
      actor_role: ROLE_LABELS[user.role],
      category: "Tozalash",
      action: payload.damageItem
        ? `${targetRoom.room_number}-xona nazorati va zarar kiritildi`
        : `${targetRoom.room_number}-xona tozalash nazorati tasdiqlandi`,
      details: payload.damageItem
        ? `${payload.damageItem.item_name} · ${formatSom(damageAmount)}`
        : payload.minibarNote,
    });

    setRooms((prev) =>
      prev.map((r) =>
        r.id === payload.roomId
          ? { ...r, cleaning_status: nextCleaningStatus }
          : r
      )
    );
    if (inspData) {
      setInspections((prev) => [
        inspData as CleaningInspectionRecord,
        ...prev,
      ]);
    }
    return true;
  };

  if (user.role === "xizmat_xodimi") {
    return (
      <AppShell title="Tozalash Xizmati va Xonalar Nazorati">
        <div className="pms-panel p-6 flex items-center gap-3">
          <ShieldAlert size={20} style={{ color: "var(--warning)" }} />
          <div>
            <div
              className="text-[14px] font-bold"
              style={{ color: "var(--text-0)" }}
            >
              Kirish cheklangan
            </div>
            <div
              className="text-[12px] mt-0.5"
              style={{ color: "var(--text-2)" }}
            >
              Tozalash Xizmati moduli Administrator, Resepsionist va Xona
              Xizmatchisi rollari uchun mo&apos;ljallangan.
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Tozalash Xizmati va Xonalar Nazorati"
      searchPlaceholder="Xona raqami, xizmatchi..."
      onSearchChange={setSearchQuery}
    >
      <div className="flex flex-col gap-4">
        {/* 5 Neutral KPI Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 [&>*:last-child]:sm:col-span-2 lg:[&>*:last-child]:col-span-1 gap-3">
          <KpiCard
            label="Jami Xonalar"
            value={kpiStats.total}
            sub={`${kpiStats.floors} ta qavatda`}
          />
          <KpiCard
            label="Toza va Tayyor"
            value={kpiStats.cleanCount}
            dot="success"
            sub={`${kpiStats.pct}% tayyor`}
          />
          <KpiCard
            label="Tozalanmoqda"
            value={kpiStats.cleaningCount}
            dot="warning"
            sub={
              kpiStats.cleaningRooms
                ? kpiStats.cleaningRooms.includes(",")
                  ? `${kpiStats.cleaningRooms}-xonalar`
                  : `${kpiStats.cleaningRooms}-xona`
                : "Navbat yo'q"
            }
          />
          <KpiCard
            label="Tekshiruvda"
            value={kpiStats.inspectionCount}
            dot="info"
            sub="Nazorat kutilmoqda"
          />
          <KpiCard
            label="Zarar / Ta'mir"
            value={kpiStats.damageCount}
            dot="danger"
            sub="Texnik nazoratda"
          />
        </section>

        {loading ? (
          <div
            className="pms-panel p-8 text-center text-[12px]"
            style={{ color: "var(--text-3)" }}
          >
            Xonalar va inventar ma&apos;lumotlari yuklanmoqda...
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <RoomMatrixPanel
              rooms={roleScopedRooms}
              selectedRoomId={selectedRoomId}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              onSelectRoom={setSelectedRoomId}
              isHousekeeperView={isHousekeeperView}
            />

            <SlideOverDrawer
              open={!!selectedRoom}
              onClose={() => setSelectedRoomId(null)}
              title={`${selectedRoom?.room_number}-Xona Nazorat Tekshiruvi`}
              subtitle={
                selectedRoom
                  ? `${selectedRoom.category} · ${
                      selectedRoom.housekeeper?.full_name ??
                      "Umumiy tozalash"
                    }`
                  : undefined
              }
            >
              <InspectionDrawer
                room={selectedRoom}
                housekeepers={housekeepers}
                damageCatalog={damageCatalog}
                linkedBooking={linkedBooking}
                recentInspections={selectedRoomInspections}
                activeRole={user.role}
                activeActorName={user.fullName}
                onQuickStatusChange={handleQuickStatusChange}
                onAssignHousekeeper={handleAssignHousekeeper}
                onSubmitInspection={handleSubmitInspection}
              />
            </SlideOverDrawer>
          </div>
        )}
      </div>
    </AppShell>
  );
}
