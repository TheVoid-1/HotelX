"use client";

import React, { useEffect, useState } from "react";
import { ShieldAlert, CheckCircle2, AlertCircle, Lock } from "lucide-react";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { StatusPill, type DotTone } from "@/components/ui/StatusPill";
import { formatSom } from "@/lib/format";
import {
  sanitizePositiveAmount,
  sanitizeRoomNumber,
} from "@/lib/validation";
import { supabase } from "@/lib/supabase/client";
import {
  ROLE_LABELS,
  type RoomItem,
  type RoomOperationalStatus,
  type StaffMember,
  type StaffRole,
} from "@/types/pms";
import {
  writeAuditLog,
  type BookingWithDetails,
} from "@/components/dashboard/pmsData";

const ROOM_CATEGORIES = [
  "Classic King",
  "Poolside King",
  "Garden Terrace",
  "Garden Suite",
  "Deluxe Balcony",
  "Deluxe Suite",
  "Exec Suite",
  "Exec Terrace",
  "Skyline Suite",
  "Sunset Terrace",
  "Ocean Penthouse",
  "Royal Villa",
  "Presidential Suite",
];

const OPERATIONAL_STATUS_OPTIONS: {
  value: RoomOperationalStatus;
  label: string;
  tone: DotTone;
  desc: string;
}[] = [
  {
    value: "faol",
    label: "Faol",
    tone: "success",
    desc: "Bron qilish va joylashtirish uchun ochiq",
  },
  {
    value: "tamirda",
    label: "Ta'mirda",
    tone: "warning",
    desc: "Texnik ta'mirlash sababli vaqtincha band qilinmaydi",
  },
  {
    value: "yopilgan",
    label: "Vaqtincha yopilgan",
    tone: "danger",
    desc: "Boshqaruv qarori bilan yopilgan",
  },
];

interface RoomEditorPanelProps {
  mode: "edit" | "create";
  room: RoomItem | null;
  existingRoomNumbers: string[];
  activeBooking: BookingWithDetails | null;
  housekeepers: StaffMember[];
  userRole: StaffRole;
  actorName: string;
  onSaved: (savedRoomNumber?: string) => void;
  onCancelCreate: () => void;
}

export function RoomEditorPanel({
  mode,
  room,
  existingRoomNumbers,
  activeBooking,
  housekeepers,
  userRole,
  actorName,
  onSaved,
  onCancelCreate,
}: RoomEditorPanelProps) {
  const isAdmin = userRole === "administrator";

  const [roomNumber, setRoomNumber] = useState("");
  const [floor, setFloor] = useState(1);
  const [category, setCategory] = useState(ROOM_CATEGORIES[0]);
  const [basePrice, setBasePrice] = useState(1800000);
  const [capacity, setCapacity] = useState(2);
  const [isVip, setIsVip] = useState(false);
  const [operationalStatus, setOperationalStatus] =
    useState<RoomOperationalStatus>("faol");
  const [housekeeperId, setHousekeeperId] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  useEffect(() => {
    setFeedback(null);
    if (mode === "create") {
      setRoomNumber("");
      setFloor(1);
      setCategory(ROOM_CATEGORIES[0]);
      setBasePrice(1800000);
      setCapacity(2);
      setIsVip(false);
      setOperationalStatus("faol");
      setHousekeeperId("");
    } else if (room) {
      setRoomNumber(room.room_number);
      setFloor(room.floor);
      setCategory(room.category);
      setBasePrice(room.base_price);
      setCapacity(room.capacity);
      setIsVip(room.is_vip);
      setOperationalStatus(room.operational_status);
      setHousekeeperId(room.assigned_housekeeper_id ?? "");
    }
  }, [mode, room]);

  if (mode === "edit" && !room) {
    return (
      <div className="pms-panel p-5 flex flex-col justify-between">
        <div
          className="text-[12.5px] py-10 text-center"
          style={{ color: "var(--text-3)" }}
        >
          Tafsilotlarni ko&apos;rish uchun chap jadvaldan xonani tanlang
        </div>
        <div
          className="p-3 rounded-[7px] border text-[11px] flex items-start gap-2"
          style={{
            background: "var(--bg-card-inner)",
            borderColor: "var(--border-1)",
            color: "var(--text-2)",
          }}
        >
          <ShieldAlert size={14} className="shrink-0 mt-0.5" />
          <span>
            Xonalar fondi daxlsizligi: xonani bazadan o&apos;chirish
            taqiqlangan. Holatni faqat &ldquo;Faol&rdquo;,
            &ldquo;Ta&apos;mirda&rdquo; yoki &ldquo;Vaqtincha yopilgan&rdquo;
            ga o&apos;zgartirish mumkin.
          </span>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || saving) return;

    setFeedback(null);

    const cleanNum = sanitizeRoomNumber(roomNumber);
    if (!cleanNum) {
      setFeedback({
        type: "error",
        text: "Xona raqamini kiriting (maksimal 4 belgi).",
      });
      return;
    }

    if (basePrice <= 0) {
      setFeedback({
        type: "error",
        text: "Sutkalik narx 0 dan katta bo'lishi kerak.",
      });
      return;
    }

    if (capacity < 1 || capacity > 20) {
      setFeedback({
        type: "error",
        text: "Sig'im 1 dan 20 kishigacha bo'lishi kerak.",
      });
      return;
    }

    if (mode === "create") {
      if (existingRoomNumbers.includes(cleanNum)) {
        setFeedback({
          type: "error",
          text: `${cleanNum}-xona allaqachon ro'yxatda mavjud.`,
        });
        return;
      }

      setSaving(true);
      const { error } = await supabase.from("rooms").insert({
        room_number: cleanNum,
        floor,
        category,
        base_price: basePrice,
        capacity,
        is_vip: isVip,
        operational_status: operationalStatus,
        cleaning_status: "toza",
        assigned_housekeeper_id: housekeeperId || null,
        is_sample: false,
      });

      if (error) {
        setFeedback({ type: "error", text: error.message });
        setSaving(false);
        return;
      }

      await writeAuditLog({
        actor_name: actorName,
        actor_role: ROLE_LABELS[userRole],
        category: "Xonalar",
        action: `${cleanNum}-xona fondga qo'shildi`,
        details: `${category} · ${formatSom(basePrice)}`,
      });

      setSaving(false);
      onSaved(cleanNum);
      return;
    }

    if (!room) return;

    if (activeBooking && operationalStatus !== "faol") {
      setFeedback({
        type: "error",
        text: `Xonada hozir ${activeBooking.guest?.full_name ?? "mehmon"} yashamoqda. Avval chiqarish yoki ko'chirishni bajaring.`,
      });
      return;
    }

    setSaving(true);
    const { error } = await supabase
      .from("rooms")
      .update({
        floor,
        category,
        base_price: basePrice,
        capacity,
        is_vip: isVip,
        operational_status: operationalStatus,
        assigned_housekeeper_id: housekeeperId || null,
      })
      .eq("id", room.id);

    if (error) {
      setFeedback({ type: "error", text: error.message });
      setSaving(false);
      return;
    }

    await writeAuditLog({
      actor_name: actorName,
      actor_role: ROLE_LABELS[userRole],
      category: "Xonalar",
      action: `${room.room_number}-xona parametrlari yangilandi`,
      details: `${category} · ${formatSom(basePrice)} · Holat: ${
        OPERATIONAL_STATUS_OPTIONS.find((o) => o.value === operationalStatus)
          ?.label ?? operationalStatus
      }`,
    });

    setSaving(false);
    setFeedback({
      type: "success",
      text: "Xona ma'lumotlari muvaffaqiyatli saqlandi.",
    });
    onSaved(room.room_number);
  };

  return (
    <div className="pms-panel p-5 flex flex-col justify-between gap-4">
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-3.5">
        <div
          className="flex items-center justify-between pb-3 border-b"
          style={{ borderColor: "var(--border-1)" }}
        >
          <div>
            <h3
              className="text-[14.5px] font-bold"
              style={{ color: "var(--text-0)" }}
            >
              {mode === "create"
                ? "Yangi Xona Qo'shish"
                : `${room?.room_number}-xona Tahriri`}
            </h3>
            <p className="text-[11px]" style={{ color: "var(--text-3)" }}>
              {isAdmin
                ? "Toifa, sutkalik tarif va operatsion holatni boshqarish"
                : "Faqat ko'rish rejimi (O'zgartirish faqat Administrator uchun)"}
            </p>
          </div>
          {!isAdmin && (
            <span
              className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded border"
              style={{
                background: "var(--bg-control)",
                borderColor: "var(--border-1)",
                color: "var(--text-2)",
              }}
            >
              <Lock size={11} />
              <span>Cheklangan</span>
            </span>
          )}
        </div>

        {activeBooking && mode === "edit" && (
          <div
            className="p-2.5 rounded-[7px] border text-[11px] flex items-center justify-between"
            style={{
              background: "var(--primary-subtle)",
              borderColor: "var(--primary-border)",
              color: "var(--text-0)",
            }}
          >
            <span>
              Hozirgi mehmon:{" "}
              <strong>{activeBooking.guest?.full_name ?? "Mehmon"}</strong>
            </span>
            <StatusPill label={activeBooking.booking_code} tone="band" />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              className="block text-[10.5px] font-semibold uppercase tracking-[0.04em] mb-1"
              style={{ color: "var(--text-2)" }}
            >
              Xona Raqami
            </label>
            <input
              type="text"
              maxLength={4}
              value={roomNumber}
              disabled={mode === "edit" || !isAdmin}
              onChange={(e) => setRoomNumber(sanitizeRoomNumber(e.target.value))}
              placeholder="Masalan: 311"
              className="pms-input w-full disabled:opacity-60"
            />
          </div>

          <div>
            <label
              className="block text-[10.5px] font-semibold uppercase tracking-[0.04em] mb-1"
              style={{ color: "var(--text-2)" }}
            >
              Qavat
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={2}
              value={String(floor)}
              disabled={!isAdmin}
              onChange={(e) => {
                const v = sanitizePositiveAmount(e.target.value, 2);
                setFloor(v || 1);
              }}
              className="pms-input w-full disabled:opacity-60"
            />
          </div>
        </div>

        <div>
          <label
            className="block text-[10.5px] font-semibold uppercase tracking-[0.04em] mb-1"
            style={{ color: "var(--text-2)" }}
          >
            Xona Toifasi
          </label>
          <CustomSelect
            value={category}
            disabled={!isAdmin}
            onChange={setCategory}
            options={[
              ...(!ROOM_CATEGORIES.includes(category)
                ? [{ value: category, label: category }]
                : []),
              ...ROOM_CATEGORIES.map((cat) => ({
                value: cat,
                label: cat,
              })),
            ]}
            ariaLabel="Xona Toifasi"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              className="block text-[10.5px] font-semibold uppercase tracking-[0.04em] mb-1"
              style={{ color: "var(--text-2)" }}
            >
              Sutkalik Narx (so&apos;m)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={basePrice === 0 ? "" : String(basePrice)}
              disabled={!isAdmin}
              onChange={(e) =>
                setBasePrice(sanitizePositiveAmount(e.target.value, 12))
              }
              className="pms-input w-full disabled:opacity-60"
            />
            <div
              className="text-[10px] mt-1 font-medium"
              style={{ color: "var(--text-3)" }}
            >
              {formatSom(basePrice)}
            </div>
          </div>

          <div>
            <label
              className="block text-[10.5px] font-semibold uppercase tracking-[0.04em] mb-1"
              style={{ color: "var(--text-2)" }}
            >
              Sig&apos;imi (kishi)
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={3}
              value={capacity === 0 ? "" : String(capacity)}
              disabled={!isAdmin}
              onChange={(e) =>
                setCapacity(sanitizePositiveAmount(e.target.value, 3))
              }
              className="pms-input w-full disabled:opacity-60"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              className="block text-[10.5px] font-semibold uppercase tracking-[0.04em] mb-1"
              style={{ color: "var(--text-2)" }}
            >
              VIP Maqomi
            </label>
            <div className="flex gap-1.5">
              {[
                { val: false, label: "Standart" },
                { val: true, label: "VIP" },
              ].map((opt) => (
                <button
                  key={String(opt.val)}
                  type="button"
                  disabled={!isAdmin}
                  onClick={() => setIsVip(opt.val)}
                  className="flex-1 py-2 rounded-[6px] border text-[11.5px] font-semibold cursor-pointer disabled:cursor-not-allowed"
                  style={{
                    background:
                      isVip === opt.val
                        ? "var(--primary-subtle)"
                        : "var(--bg-control)",
                    borderColor:
                      isVip === opt.val
                        ? "var(--primary-border)"
                        : "var(--border-1)",
                    color:
                      isVip === opt.val ? "var(--text-0)" : "var(--text-2)",
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              className="block text-[10.5px] font-semibold uppercase tracking-[0.04em] mb-1"
              style={{ color: "var(--text-2)" }}
            >
              Biriktirilgan Xizmatchi
            </label>
            <CustomSelect
              value={housekeeperId}
              disabled={!isAdmin}
              onChange={setHousekeeperId}
              options={[
                { value: "", label: "Biriktirilmagan" },
                ...housekeepers.map((hk) => ({
                  value: hk.id,
                  label: hk.full_name,
                })),
              ]}
              ariaLabel="Biriktirilgan Xizmatchi"
            />
          </div>
        </div>

        {/* Operational Status (Faol | Ta'mirda | Vaqtincha yopilgan) */}
        <div>
          <label
            className="block text-[10.5px] font-semibold uppercase tracking-[0.04em] mb-1.5"
            style={{ color: "var(--text-2)" }}
          >
            Operatsion Holati
          </label>
          <div className="flex flex-col gap-1.5">
            {OPERATIONAL_STATUS_OPTIONS.map((opt) => {
              const selected = operationalStatus === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={!isAdmin}
                  onClick={() => setOperationalStatus(opt.value)}
                  className="text-left px-3 py-2 rounded-[6px] border flex items-center justify-between gap-2 cursor-pointer disabled:cursor-not-allowed"
                  style={{
                    background: selected
                      ? "var(--primary-subtle)"
                      : "var(--bg-card-inner)",
                    borderColor: selected
                      ? "var(--primary-border)"
                      : "var(--border-1)",
                  }}
                >
                  <div>
                    <div
                      className="text-[12px] font-semibold"
                      style={{ color: "var(--text-0)" }}
                    >
                      {opt.label}
                    </div>
                    <div
                      className="text-[10px]"
                      style={{ color: "var(--text-3)" }}
                    >
                      {opt.desc}
                    </div>
                  </div>
                  <StatusPill label={opt.label} tone={opt.tone} />
                </button>
              );
            })}
          </div>
        </div>

        {feedback && (
          <div
            className="p-2.5 rounded-[6px] border text-[11.5px] flex items-start gap-2"
            style={{
              background:
                feedback.type === "error"
                  ? "rgba(184, 97, 102, 0.1)"
                  : "rgba(88, 158, 122, 0.1)",
              borderColor:
                feedback.type === "error" ? "var(--danger)" : "var(--success)",
              color:
                feedback.type === "error"
                  ? "var(--danger-text)"
                  : "var(--success-text)",
            }}
          >
            {feedback.type === "error" ? (
              <AlertCircle size={14} className="shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 size={14} className="shrink-0 mt-0.5" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {isAdmin && (
          <div className="flex items-center gap-2 pt-1">
            {mode === "create" && (
              <button
                type="button"
                onClick={onCancelCreate}
                className="px-3.5 py-2 rounded-[6px] border text-[12px] font-medium cursor-pointer"
                style={{
                  background: "var(--bg-control)",
                  borderColor: "var(--border-1)",
                  color: "var(--text-2)",
                }}
              >
                Bekor qilish
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="btn-primary-gradient flex-1 py-2.5 px-4 rounded-[6px] text-[12px] font-semibold cursor-pointer disabled:opacity-60"
            >
              {saving
                ? "Saqlanmoqda..."
                : mode === "create"
                  ? "Xonani bazaga qo'shish"
                  : "O'zgarishlarni saqlash"}
            </button>
          </div>
        )}
      </form>

      {/* Non-deletable Integrity Rule */}
      <div
        className="p-3 rounded-[7px] border text-[10.5px] flex items-start gap-2"
        style={{
          background: "var(--bg-card-inner)",
          borderColor: "var(--border-1)",
          color: "var(--text-3)",
        }}
      >
        <ShieldAlert size={14} className="shrink-0 mt-0.5" />
        <span>
          Xona fondi daxlsizligi: xonani bazadan o&apos;chirish taqiqlangan.
          Xona kerak bo&apos;lmaganda operatsion holatini
          &ldquo;Ta&apos;mirda&rdquo; yoki &ldquo;Vaqtincha yopilgan&rdquo;
          qilib belgilang.
        </span>
      </div>
    </div>
  );
}
