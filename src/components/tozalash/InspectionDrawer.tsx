"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  ClipboardCheck,
  Image as ImageIcon,
  Lock,
  Upload,
  UserCheck,
  X,
} from "lucide-react";
import { StatusPill } from "@/components/ui/StatusPill";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { formatSom, formatUzDate } from "@/lib/format";
import { limitNoteLength } from "@/lib/validation";
import type {
  DamageCatalogItem,
  RoomCleaningStatus,
  StaffMember,
  StaffRole,
} from "@/types/pms";
import {
  CLEANING_STATUS_META,
  type RoomWithHousekeeper,
} from "./RoomMatrixPanel";

export interface ActiveBookingMatch {
  id: string;
  booking_code: string;
  room_id: string;
  status: string;
  total_amount: number;
  paid_amount: number;
  check_in_date: string;
  check_out_date: string;
  guest_name: string;
}

export interface CleaningInspectionRecord {
  id: string;
  room_id: string;
  booking_id: string | null;
  inspector_id: string | null;
  towels_ok: boolean;
  robes_ok: boolean;
  coffee_set_ok: boolean;
  minibar_note: string | null;
  damage_catalog_id: string | null;
  damage_amount: number;
  photo_url: string | null;
  status: string;
  created_at: string;
}

interface InspectionDrawerProps {
  room: RoomWithHousekeeper | null;
  housekeepers: StaffMember[];
  damageCatalog: DamageCatalogItem[];
  linkedBooking: ActiveBookingMatch | null;
  recentInspections: CleaningInspectionRecord[];
  activeRole: StaffRole;
  activeActorName: string;
  onQuickStatusChange: (
    roomId: string,
    nextStatus: RoomCleaningStatus
  ) => Promise<void>;
  onAssignHousekeeper: (
    roomId: string,
    housekeeperId: string | null
  ) => Promise<void>;
  onSubmitInspection: (payload: {
    roomId: string;
    bookingId: string | null;
    towelsOk: boolean;
    robesOk: boolean;
    coffeeSetOk: boolean;
    minibarNote: string;
    damageItem: DamageCatalogItem | null;
    photoDataUrl: string | null;
    photoFileName: string | null;
  }) => Promise<boolean>;
}

const MINIBAR_PRESETS = [
  "To'liq",
  "1 ta suv iste'mol",
  "2 ta sharbat iste'mol",
  "Mini-bar bo'shatilgan",
];

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const maxWidth = 640;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(typeof reader.result === "string" ? reader.result : "");
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.onerror = () => reject(new Error("Rasmni o'qib bo'lmadi"));
      img.src = typeof reader.result === "string" ? reader.result : "";
    };
    reader.onerror = () => reject(new Error("Faylni o'qishda xatolik"));
    reader.readAsDataURL(file);
  });
}

export function InspectionDrawer({
  room,
  housekeepers,
  damageCatalog,
  linkedBooking,
  recentInspections,
  activeRole,
  activeActorName,
  onQuickStatusChange,
  onAssignHousekeeper,
  onSubmitInspection,
}: InspectionDrawerProps) {
  const [towelsOk, setTowelsOk] = useState(true);
  const [robesOk, setRobesOk] = useState(true);
  const [coffeeSetOk, setCoffeeSetOk] = useState(true);
  const [minibarNote, setMinibarNote] = useState("To'liq");
  const [selectedDamageId, setSelectedDamageId] = useState<string>("");
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [photoFileName, setPhotoFileName] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const canManageAssignment =
    activeRole === "administrator" || activeRole === "resepsionist";

  useEffect(() => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setPhotoDataUrl(null);
    setPhotoFileName(null);

    if (!room) return;
    const last = recentInspections[0];
    if (last) {
      setTowelsOk(last.towels_ok);
      setRobesOk(last.robes_ok);
      setCoffeeSetOk(last.coffee_set_ok);
      setMinibarNote(last.minibar_note ?? "To'liq");
      setSelectedDamageId(
        room.cleaning_status === "zarar" && last.damage_catalog_id
          ? last.damage_catalog_id
          : ""
      );
      if (last.photo_url && room.cleaning_status === "zarar") {
        setPhotoDataUrl(last.photo_url);
        setPhotoFileName("biriktirilgan-dalil.jpg");
      }
    } else {
      setTowelsOk(true);
      setRobesOk(true);
      setCoffeeSetOk(true);
      setMinibarNote(
        room.cleaning_status === "zarar" ? "2 ta sharbat iste'mol" : "To'liq"
      );
      setSelectedDamageId(
        room.cleaning_status === "zarar" && damageCatalog[0]
          ? damageCatalog[0].id
          : ""
      );
    }
  }, [room?.id, room?.cleaning_status, recentInspections, damageCatalog]);

  if (!room) {
    return (
      <div className="pms-panel p-5 flex items-center justify-center text-[12px]" style={{ color: "var(--text-3)" }}>
        Nazorat qilish uchun chap tarafdan xonani tanlang.
      </div>
    );
  }

  const selectedDamage =
    damageCatalog.find((d) => d.id === selectedDamageId) ?? null;
  const meta = CLEANING_STATUS_META[room.cleaning_status];

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);

    if (!file.type.startsWith("image/")) {
      setErrorMsg("Faqat rasm fayllari (JPG, PNG, WEBP) qabul qilinadi.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg("Rasm hajmi 5 MB dan oshmasligi kerak.");
      return;
    }
    try {
      const compressed = await compressImageToDataUrl(file);
      setPhotoDataUrl(compressed);
      setPhotoFileName(file.name);
    } catch {
      setErrorMsg("Rasmni qayta ishlashda xatolik yuz berdi.");
    }
  };

  const handleStatusClick = async (next: RoomCleaningStatus) => {
    setStatusUpdating(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await onQuickStatusChange(room.id, next);
      setSuccessMsg(
        `${room.room_number}-xona holati "${CLEANING_STATUS_META[next].label}" ga yangilandi.`
      );
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (selectedDamage && !photoDataUrl) {
      setErrorMsg(
        "Zarar qayd etilganda dalil rasmini ilova qilish majburiy."
      );
      return;
    }

    setSubmitting(true);
    try {
      const ok = await onSubmitInspection({
        roomId: room.id,
        bookingId: linkedBooking?.id ?? null,
        towelsOk,
        robesOk,
        coffeeSetOk,
        minibarNote: limitNoteLength(minibarNote.trim() || "To'liq", 300),
        damageItem: selectedDamage,
        photoDataUrl,
        photoFileName,
      });
      if (ok) {
        setSuccessMsg(
          selectedDamage
            ? `Tekshiruv saqlandi va ${formatSom(selectedDamage.fixed_price)} zarar qayd etildi.`
            : `${room.room_number}-xona inventar tekshiruvi tasdiqlandi.`
        );
      } else {
        setErrorMsg("Ma'lumotlarni saqlashda xatolik yuz berdi.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="pms-panel p-4 flex flex-col justify-between gap-2.5"
    >
      <div className="flex flex-col gap-2.5">
        {/* Header */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b"
          style={{ borderColor: "var(--border-1)" }}
        >
          <div className="flex items-center gap-2">
            <ClipboardCheck size={16} style={{ color: "var(--text-2)" }} />
            <div>
              <h2
                className="text-[14px] font-medium leading-tight"
                style={{ color: "var(--text-0)" }}
              >
                {room.room_number}-Xona Nazorat Tekshiruvi
              </h2>
              <p className="text-[11px]" style={{ color: "var(--text-3)" }}>
                {room.category} ·{" "}
                {room.housekeeper?.shift_label ?? "Umumiy tozalash"}
              </p>
            </div>
          </div>
          <StatusPill label={meta.label} tone={meta.tone} />
        </div>

        {/* Quick Status + Housekeeper Assignment */}
        <div
          className="p-2.5 rounded-[10px] border flex flex-col gap-2"
          style={{
            background: "var(--bg-card-inner)",
            borderColor: "var(--border-1)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className="text-[11.5px] font-normal"
              style={{ color: "var(--text-2)" }}
            >
              Tezkor holat
            </span>
            <div className="flex flex-wrap items-center gap-1">
              {(["tozalanmoqda", "tekshiruv", "toza"] as RoomCleaningStatus[]).map(
                (st) => {
                  const active = room.cleaning_status === st;
                  const disabled =
                    statusUpdating ||
                    (room.cleaning_status === "zarar" &&
                      !canManageAssignment &&
                      st === "toza");
                  return (
                    <button
                      key={st}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleStatusClick(st)}
                      className="px-2.5 py-1 rounded-[6px] text-[11px] font-normal border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                      style={{
                        background: active
                          ? "var(--bg-control)"
                          : "transparent",
                        borderColor: active
                          ? "var(--border-2)"
                          : "var(--border-1)",
                        color: active ? "var(--text-0)" : "var(--text-2)",
                      }}
                    >
                      {CLEANING_STATUS_META[st].shortLabel}
                    </button>
                  );
                }
              )}
            </div>
          </div>

          {canManageAssignment && (
            <div
              className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t"
              style={{ borderColor: "var(--border-1)" }}
            >
              <span
                className="text-[11.5px] flex items-center gap-1.5"
                style={{ color: "var(--text-2)" }}
              >
                <UserCheck size={13} />
                <span>Mas&apos;ul xizmatchi</span>
              </span>
              <CustomSelect
                value={room.assigned_housekeeper_id ?? ""}
                onChange={(val) => onAssignHousekeeper(room.id, val || null)}
                options={[
                  { value: "", label: "Qavat bo'yicha standart" },
                  ...housekeepers.map((hk) => ({
                    value: hk.id,
                    label: hk.full_name,
                  })),
                ]}
                ariaLabel="Mas'ul xizmatchi"
                className="w-full sm:w-auto sm:max-w-[200px]"
                triggerClassName="py-1 px-2 text-[11.5px]"
              />
            </div>
          )}
        </div>

        {/* Inventory Checklist */}
        <div className="flex flex-col gap-1.5">
          <div
            className="text-[11.5px] font-normal"
            style={{ color: "var(--text-3)" }}
          >
            Inventar tekshiruvi
          </div>

          {[
            {
              label: "Hammom sochiqlari to'plami (4 dona)",
              ok: towelsOk,
              okText: "To'liq (4/4)",
              badText: "Kamomad",
              toggle: () => setTowelsOk((v) => !v),
            },
            {
              label: "Oliy toifali xalatlar (2 dona)",
              ok: robesOk,
              okText: "To'liq (2/2)",
              badText: "Kamomad",
              toggle: () => setRobesOk((v) => !v),
            },
            {
              label: "Choy va kofe stansiyasi to'plami",
              ok: coffeeSetOk,
              okText: "To'liq",
              badText: "Yetishmovchilik",
              toggle: () => setCoffeeSetOk((v) => !v),
            },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.toggle}
              className="flex items-center justify-between px-3 py-1.5 rounded-[8px] border text-[12px] text-left transition-colors cursor-pointer hover:border-[var(--border-2)]"
              style={{
                background: "var(--bg-card-inner)",
                borderColor: "var(--border-1)",
                color: "var(--text-1)",
              }}
            >
              <span>{item.label}</span>
              <StatusPill
                label={item.ok ? item.okText : item.badText}
                tone={item.ok ? "success" : "warning"}
                compact
              />
            </button>
          ))}

          {/* Minibar note */}
          <div
            className="p-2.5 rounded-[10px] border flex flex-col gap-1.5"
            style={{
              background: "var(--bg-card-inner)",
              borderColor: "var(--border-1)",
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px]" style={{ color: "var(--text-1)" }}>
                Mini-bar to&apos;liqligi va muzlatgich
              </span>
              <span className="text-[10.5px] tabular-nums" style={{ color: "var(--text-3)" }}>
                {minibarNote.length} / 300
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              {MINIBAR_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setMinibarNote(preset)}
                  className="px-2 py-0.5 rounded-[6px] text-[10.5px] border cursor-pointer transition-colors"
                  style={{
                    background:
                      minibarNote === preset
                        ? "var(--bg-control)"
                        : "transparent",
                    borderColor:
                      minibarNote === preset
                        ? "var(--border-2)"
                        : "var(--border-1)",
                    color:
                      minibarNote === preset
                        ? "var(--text-0)"
                        : "var(--text-2)",
                  }}
                >
                  {preset}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={minibarNote}
              maxLength={300}
              onChange={(e) =>
                setMinibarNote(limitNoteLength(e.target.value, 300))
              }
              placeholder="Mini-bar holati izohi..."
              className="pms-input w-full py-1.5 text-[12px]"
            />
          </div>
        </div>

        {/* Damage Catalog Section (Fixed price, non-editable) */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span
              className="text-[10px] font-semibold uppercase tracking-[0.06em]"
              style={{ color: "var(--text-3)" }}
            >
              Zararlar Katalogi (Qat&apos;iy Narx)
            </span>
            <span
              className="inline-flex items-center gap-1 text-[9.5px]"
              style={{ color: "var(--text-3)" }}
            >
              <Lock size={10} />
              <span>Narx o&apos;zgarmaydi</span>
            </span>
          </div>

          <CustomSelect
            value={selectedDamageId}
            onChange={setSelectedDamageId}
            ariaLabel="Zararlar katalogidan tanlash"
            options={[
              { value: "", label: "Zarar aniqlanmadi (Toza tekshiruv)" },
              ...damageCatalog.map((d) => ({
                value: d.id,
                label: `${d.item_name} — ${formatSom(d.fixed_price)}`,
              })),
            ]}
          />

          {selectedDamage && (
            <div
              className="rounded-[6px] border p-3 flex flex-col gap-2"
              style={{
                background: "var(--bg-card-inner)",
                borderColor: "var(--border-1)",
                borderLeft: "3px solid var(--danger)",
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="text-[11px] font-semibold flex items-center gap-1.5"
                  style={{ color: "var(--danger-text)" }}
                >
                  <AlertTriangle size={13} />
                  <span>Noodatiy Zarar Qayd Etildi</span>
                </span>
                <span
                  className="text-[11px] font-bold"
                  style={{
                    fontFamily: "var(--font-mono), monospace",
                    color: "var(--text-0)",
                  }}
                >
                  {formatSom(selectedDamage.fixed_price)} (Avtomatik)
                </span>
              </div>

              <div
                className="text-[10.5px] leading-relaxed"
                style={{ color: "var(--text-2)" }}
              >
                <strong style={{ color: "var(--text-0)" }}>
                  Katalogdan buyum:
                </strong>{" "}
                {selectedDamage.item_name}. Xizmatchi narxni o&apos;zgartira
                olmaydi. Ushbu summa mehmonning hisob varaqasiga avtomatik
                biriktiriladi.
              </div>

              {/* Linked Guest Folio Info */}
              <div
                className="px-2.5 py-1.5 rounded-[5px] border text-[10.5px] flex items-center justify-between"
                style={{
                  background: "var(--bg-control)",
                  borderColor: "var(--border-1)",
                }}
              >
                {linkedBooking ? (
                  <>
                    <span style={{ color: "var(--text-2)" }}>
                      Bog&apos;lanadigan hisob:{" "}
                      <strong style={{ color: "var(--text-0)" }}>
                        {linkedBooking.guest_name}
                      </strong>{" "}
                      ({linkedBooking.booking_code})
                    </span>
                    <span style={{ color: "var(--info-text)" }}>
                      Joriy: {formatSom(linkedBooking.total_amount)}
                    </span>
                  </>
                ) : (
                  <span style={{ color: "var(--text-3)" }}>
                    Ushbu xonada hozirda faol bron topilmadi (faqat xona
                    tekshiruvi saqlanadi).
                  </span>
                )}
              </div>

              {/* Photo Attachment */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <label
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[5px] border text-[10.5px] font-medium cursor-pointer"
                  style={{
                    background: "var(--bg-control)",
                    borderColor: "var(--border-2)",
                    color: "var(--text-1)",
                  }}
                >
                  <Upload size={12} />
                  <span>
                    {photoDataUrl
                      ? "Dalil rasmini almashtirish"
                      : "Dalil rasmi biriktirish (Majburiy)"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>

                {photoDataUrl && (
                  <div
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[4px] border text-[10px]"
                    style={{
                      background: "var(--bg-control)",
                      borderColor: "var(--border-1)",
                      color: "var(--text-1)",
                    }}
                  >
                    <ImageIcon size={11} />
                    <span className="max-w-[160px] truncate">
                      {photoFileName ?? "dalil-rasmi.jpg"} (Biriktirildi)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoDataUrl(null);
                        setPhotoFileName(null);
                      }}
                      className="cursor-pointer opacity-70 hover:opacity-100"
                      aria-label="Rasmni olib tashlash"
                    >
                      <X size={11} />
                    </button>
                  </div>
                )}
              </div>

              {photoDataUrl && (
                <div className="mt-1">
                  <img
                    src={photoDataUrl}
                    alt="Zarar dalil rasmi"
                    className="h-20 w-auto rounded-[5px] border object-cover"
                    style={{ borderColor: "var(--border-1)" }}
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Feedback */}
        {errorMsg && (
          <div
            className="text-[11px] px-3 py-2 rounded-[6px] border"
            style={{
              background: "rgba(184, 97, 102, 0.1)",
              borderColor: "var(--danger)",
              color: "var(--danger-text)",
            }}
          >
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div
            className="text-[11px] px-3 py-2 rounded-[6px] border"
            style={{
              background: "rgba(88, 158, 122, 0.1)",
              borderColor: "var(--success)",
              color: "var(--success-text)",
            }}
          >
            {successMsg}
          </div>
        )}

        {/* Recent Room Inspections */}
        {recentInspections.length > 0 && (
          <div className="flex flex-col gap-1">
            <span
              className="text-[9.5px] font-semibold uppercase tracking-[0.06em]"
              style={{ color: "var(--text-3)" }}
            >
              Oxirgi Tekshiruvlar ({recentInspections.length})
            </span>
            <div className="flex flex-col gap-1 max-h-[88px] overflow-y-auto">
              {recentInspections.slice(0, 3).map((insp) => (
                <div
                  key={insp.id}
                  className="px-2.5 py-1.5 rounded-[5px] border text-[10px] flex items-center justify-between gap-2"
                  style={{
                    background: "var(--bg-control)",
                    borderColor: "var(--border-1)",
                    color: "var(--text-2)",
                  }}
                >
                  <span className="truncate">
                    {formatUzDate(insp.created_at)} ·{" "}
                    {insp.minibar_note ?? "Tekshirildi"}
                  </span>
                  <span
                    className="shrink-0 font-semibold"
                    style={{
                      color:
                        insp.damage_amount > 0
                          ? "var(--danger-text)"
                          : "var(--success-text)",
                    }}
                  >
                    {insp.damage_amount > 0
                      ? `-${formatSom(insp.damage_amount)}`
                      : "Zararsiz"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer Submit */}
      <div
        className="pt-3 border-t flex flex-col gap-1.5"
        style={{ borderColor: "var(--border-1)" }}
      >
        <button
          type="submit"
          disabled={submitting}
          className="btn-primary-gradient w-full py-2.5 px-4 rounded-[6px] text-[12.5px] font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          <Check size={15} strokeWidth={2.5} />
          <span>
            {submitting
              ? "Saqlanmoqda..."
              : selectedDamage
              ? "Tekshiruvni Tasdiqlash & Zararni Yuborish"
              : "Tekshiruvni Tasdiqlash"}
          </span>
        </button>
        <div
          className="flex items-center justify-between text-[9.5px]"
          style={{ color: "var(--text-3)" }}
        >
          <span>Mas&apos;ul: {activeActorName}</span>
          <span>
            {room.housekeeper
              ? `Biriktirilgan: ${room.housekeeper.full_name}`
              : "Umumiy nazorat"}
          </span>
        </div>
      </div>
    </form>
  );
}
