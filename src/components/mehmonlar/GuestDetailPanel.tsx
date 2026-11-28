"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarPlus,
  Check,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { useActiveRole } from "@/components/shell/RoleContext";
import { StatusPill, type DotTone } from "@/components/ui/StatusPill";
import { formatShortUzDate, formatSom, maskPassport } from "@/lib/format";
import {
  formatPassportInput,
  formatUzPhoneInput,
  isValidPassport,
  isValidUzPhone,
  limitNoteLength,
  sanitizeGuestName,
} from "@/lib/validation";
import type { BookingItem, GuestItem, RoomItem } from "@/types/pms";
import {
  BOOKING_STATUS_LABELS,
  diffNights,
  getInitials,
  writeAuditLog,
} from "@/components/bronlar/bookingUtils";

export interface GuestBookingSummary extends BookingItem {
  room?: RoomItem;
}

interface GuestDetailPanelProps {
  mode: "detail" | "create";
  guest: GuestItem | null;
  guestBookings: GuestBookingSummary[];
  onSwitchToCreate: () => void;
  onSaved: (selectedId: string) => Promise<void>;
}

const BOOKING_TONES: Record<string, DotTone> = {
  tasdiqlash_kutilmoqda: "band",
  kutilmoqda: "warning",
  joylashgan: "success",
  chiqgan: "bosh",
  bekor_qilingan: "danger",
};

export function GuestDetailPanel({
  mode,
  guest,
  guestBookings,
  onSwitchToCreate,
  onSaved,
}: GuestDetailPanelProps) {
  const { user } = useActiveRole();

  const [editing, setEditing] = useState(false);
  const [passportRevealed, setPassportRevealed] = useState(false);
  const [auditNotice, setAuditNotice] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("+998 ");
  const [passportSerial, setPassportSerial] = useState("");
  const [isVip, setIsVip] = useState(false);
  const [notes, setNotes] = useState("");

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  useEffect(() => {
    setPassportRevealed(false);
    setAuditNotice(null);
    setFeedback(null);

    if (mode === "create") {
      setEditing(true);
      setFullName("");
      setPhone("+998 ");
      setPassportSerial("");
      setIsVip(false);
      setNotes("");
      return;
    }

    setEditing(false);
    if (guest) {
      setFullName(guest.full_name);
      setPhone(formatUzPhoneInput(guest.phone));
      setPassportSerial(guest.passport_serial ?? "");
      setIsVip(guest.is_vip);
      setNotes(guest.notes ?? "");
    }
  }, [mode, guest]);

  const handleTogglePassport = async () => {
    if (!guest || !guest.passport_serial) return;
    if (passportRevealed) {
      setPassportRevealed(false);
      setAuditNotice(null);
      return;
    }

    setPassportRevealed(true);
    await writeAuditLog({
      actorName: user.fullName,
      actorRole: user.role,
      category: "Xavfsizlik",
      action: "Pasport ma'lumoti ko'rildi",
      details: `${guest.full_name} (${maskPassport(
        guest.passport_serial
      )}) pasport raqami ochildi`,
    });
    setAuditNotice("Pasport ma'lumotini ko'rish audit jurnaliga qayd etildi.");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const cleanName = sanitizeGuestName(fullName).trim();
    if (cleanName.length < 2) {
      setFeedback({
        type: "error",
        text: "Mehmon F.I.Sh. kamida 2 ta harfdan iborat bo'lishi kerak.",
      });
      return;
    }
    if (!isValidUzPhone(phone)) {
      setFeedback({
        type: "error",
        text: "Telefon raqami +998 (XX) XXX-XX-XX formatida bo'lishi shart.",
      });
      return;
    }

    const cleanPassport = passportSerial.trim().toUpperCase();
    if (cleanPassport && !isValidPassport(cleanPassport)) {
      setFeedback({
        type: "error",
        text: "Pasport formati noto'g'ri. Namuna: AA1234567 (2 ta katta lotin harfi va 7 ta raqam).",
      });
      return;
    }

    const cleanNotes = notes.trim() ? limitNoteLength(notes.trim(), 300) : null;

    setSaving(true);
    try {
      if (mode === "create") {
        const { data: created, error } = await supabase
          .from("guests")
          .insert({
            full_name: cleanName,
            phone,
            passport_serial: cleanPassport || null,
            is_vip: isVip,
            notes: cleanNotes,
          })
          .select("id")
          .single();

        if (error || !created) {
          setFeedback({
            type: "error",
            text: "Mehmonni saqlashda xatolik yuz berdi.",
          });
          return;
        }

        await writeAuditLog({
          actorName: user.fullName,
          actorRole: user.role,
          category: "Mehmonlar",
          action: "Yangi mehmon qo'shildi",
          details: `${cleanName} · ${phone}${isVip ? " (VIP)" : ""}`,
        });

        setFeedback({
          type: "success",
          text: `${cleanName} mehmonlar bazasiga qo'shildi.`,
        });
        await onSaved(created.id);
      } else if (guest) {
        const { error } = await supabase
          .from("guests")
          .update({
            full_name: cleanName,
            phone,
            passport_serial: cleanPassport || null,
            is_vip: isVip,
            notes: cleanNotes,
          })
          .eq("id", guest.id);

        if (error) {
          setFeedback({
            type: "error",
            text: "Mehmon ma'lumotlarini yangilashda xatolik yuz berdi.",
          });
          return;
        }

        await writeAuditLog({
          actorName: user.fullName,
          actorRole: user.role,
          category: "Mehmonlar",
          action: "Mehmon kartasi yangilandi",
          details: `${cleanName} · ${phone}`,
        });

        setEditing(false);
        setFeedback({
          type: "success",
          text: "Mehmon ma'lumotlari saqlandi.",
        });
        await onSaved(guest.id);
      }
    } finally {
      setSaving(false);
    }
  };

  if (mode === "create" || !guest) {
    return (
      <div className="pms-panel p-5 flex flex-col gap-4 h-full overflow-y-auto">
        <div
          className="flex items-center justify-between pb-3 border-b"
          style={{ borderColor: "var(--border-1)" }}
        >
          <div className="flex items-center gap-2">
            <UserPlus size={16} style={{ color: "var(--primary)" }} />
            <h2
              className="text-[14px] font-bold"
              style={{ color: "var(--text-0)" }}
            >
              Yangi Mehmon Qo&apos;shish
            </h2>
          </div>
          <span className="text-[10.5px]" style={{ color: "var(--text-3)" }}>
            Bazaga kiritish
          </span>
        </div>

        <form onSubmit={handleSave} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <label
              className="text-[10px] font-semibold uppercase tracking-[0.06em]"
              style={{ color: "var(--text-2)" }}
            >
              Mehmon F.I.Sh.
            </label>
            <input
              type="text"
              maxLength={50}
              value={fullName}
              onChange={(e) => setFullName(sanitizeGuestName(e.target.value))}
              placeholder="Ism va familiya..."
              className="pms-input w-full"
              required
            />
          </div>

          <div className="flex flex-col gap-1">
            <label
              className="text-[10px] font-semibold uppercase tracking-[0.06em]"
              style={{ color: "var(--text-2)" }}
            >
              Telefon Raqami (+998)
            </label>
            <input
              type="text"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(formatUzPhoneInput(e.target.value))}
              placeholder="+998 (__) ___-__-__"
              className="pms-input w-full font-mono"
              required
            />
          </div>

          <div className="flex flex-col gap-1">
            <label
              className="text-[10px] font-semibold uppercase tracking-[0.06em]"
              style={{ color: "var(--text-2)" }}
            >
              Pasport Seriya va Raqami (AA1234567)
            </label>
            <input
              type="text"
              maxLength={9}
              value={passportSerial}
              onChange={(e) =>
                setPassportSerial(formatPassportInput(e.target.value))
              }
              placeholder="AA1234567"
              className="pms-input w-full font-mono"
            />
          </div>

          <label
            className="flex items-center gap-2 text-[12px] cursor-pointer py-1"
            style={{ color: "var(--text-1)" }}
          >
            <input
              type="checkbox"
              checked={isVip}
              onChange={(e) => setIsVip(e.target.checked)}
            />
            <span>VIP maqomiga kiritish</span>
          </label>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <label
                className="text-[10px] font-semibold uppercase tracking-[0.06em]"
                style={{ color: "var(--text-2)" }}
              >
                Izoh (ixtiyoriy)
              </label>
              <span className="text-[10px]" style={{ color: "var(--text-3)" }}>
                {notes.length} / 300
              </span>
            </div>
            <textarea
              rows={3}
              maxLength={300}
              value={notes}
              onChange={(e) => setNotes(limitNoteLength(e.target.value, 300))}
              placeholder="Mehmon afzalliklari, maxsus eslatmalar..."
              className="pms-input w-full resize-none"
            />
          </div>

          {feedback && (
            <div
              className="px-3 py-2 rounded-[6px] border text-[11.5px]"
              style={{
                background:
                  feedback.type === "error"
                    ? "rgba(184, 97, 102, 0.1)"
                    : "rgba(88, 158, 122, 0.1)",
                borderColor:
                  feedback.type === "error"
                    ? "rgba(184, 97, 102, 0.3)"
                    : "rgba(88, 158, 122, 0.3)",
                color:
                  feedback.type === "error"
                    ? "var(--danger-text)"
                    : "var(--success-text)",
              }}
            >
              {feedback.text}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="btn-primary-gradient py-2.5 px-4 rounded-[6px] text-[12px] font-semibold flex items-center justify-center gap-2 cursor-pointer mt-2"
          >
            <Check size={14} />
            <span>{saving ? "Saqlanmoqda..." : "Mehmonni Saqlash"}</span>
          </button>
        </form>
      </div>
    );
  }

  const totalPaid = guestBookings.reduce((acc, b) => acc + b.paid_amount, 0);
  const totalNights = guestBookings.reduce(
    (acc, b) => acc + Math.max(0, diffNights(b.check_in_date, b.check_out_date)),
    0
  );

  return (
    <div className="pms-panel p-4 sm:p-5 flex flex-col gap-4 xl:h-full xl:overflow-y-auto">
      {/* Header */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b"
        style={{ borderColor: "var(--border-1)" }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-11 h-11 rounded-full flex items-center justify-center text-[14px] font-bold border shrink-0"
            style={{
              background: "var(--bg-control)",
              borderColor: guest.is_vip
                ? "var(--vip)"
                : "var(--primary-border)",
              color: guest.is_vip ? "var(--vip-text)" : "var(--primary)",
            }}
          >
            {getInitials(guest.full_name)}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2
                className="text-[15px] font-bold"
                style={{ color: "var(--text-0)" }}
              >
                {guest.full_name}
              </h2>
              {guest.is_vip && <StatusPill label="VIP" tone="vip" compact />}
            </div>
            <div
              className="text-[11.5px] font-mono mt-0.5"
              style={{ color: "var(--text-2)" }}
            >
              {guest.phone}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setEditing((prev) => !prev)}
            className="px-2.5 py-1.5 rounded-[5px] border text-[11px] font-medium flex items-center gap-1 cursor-pointer"
            style={{
              background: editing ? "var(--primary-subtle)" : "var(--bg-control)",
              borderColor: editing ? "var(--primary-border)" : "var(--border-1)",
              color: "var(--text-1)",
            }}
          >
            <Edit3 size={12} />
            <span>{editing ? "Bekor" : "Tahrirlash"}</span>
          </button>
          <button
            type="button"
            onClick={onSwitchToCreate}
            className="px-2.5 py-1.5 rounded-[5px] border text-[11px] font-medium flex items-center gap-1 cursor-pointer"
            style={{
              background: "var(--bg-control)",
              borderColor: "var(--border-1)",
              color: "var(--text-1)",
            }}
          >
            <Plus size={12} />
            <span>Yangi</span>
          </button>
        </div>
      </div>

      {/* Pasport Xavfsizlik Bloki (Niqoblangan + Audit logi) */}
      <div
        className="p-3.5 rounded-[8px] border flex flex-col gap-2"
        style={{
          background: "var(--bg-card-inner)",
          borderColor: "var(--border-1)",
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck size={15} style={{ color: "var(--info)" }} />
            <span
              className="text-[10.5px] font-semibold uppercase tracking-[0.06em]"
              style={{ color: "var(--text-2)" }}
            >
              Pasport Ma&apos;lumoti
            </span>
          </div>
          {guest.passport_serial && (
            <button
              type="button"
              onClick={handleTogglePassport}
              className="px-2.5 py-1 rounded-[5px] border text-[10.5px] font-medium flex items-center gap-1.5 cursor-pointer"
              style={{
                background: "var(--bg-control)",
                borderColor: passportRevealed
                  ? "var(--primary-border)"
                  : "var(--border-1)",
                color: passportRevealed ? "var(--primary)" : "var(--text-1)",
              }}
            >
              {passportRevealed ? <EyeOff size={12} /> : <Eye size={12} />}
              <span>{passportRevealed ? "Yashirish" : "Ko'rish"}</span>
            </button>
          )}
        </div>

        <div
          className="text-[14px] font-mono font-semibold tracking-wider"
          style={{ color: "var(--text-0)" }}
        >
          {guest.passport_serial
            ? passportRevealed
              ? guest.passport_serial
              : maskPassport(guest.passport_serial)
            : "Kiritilmagan"}
        </div>

        {auditNotice && (
          <div className="text-[10.5px]" style={{ color: "var(--info-text)" }}>
            {auditNotice}
          </div>
        )}
      </div>

      {/* Statistika */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div
          className="p-2.5 rounded-[7px] border"
          style={{
            background: "var(--bg-control)",
            borderColor: "var(--border-1)",
          }}
        >
          <div className="text-[9.5px] uppercase" style={{ color: "var(--text-3)" }}>
            Bronlar Soni
          </div>
          <div
            className="text-[15px] font-bold tabular-nums mt-0.5"
            style={{ color: "var(--text-0)" }}
          >
            {guestBookings.length} ta
          </div>
        </div>
        <div
          className="p-2.5 rounded-[7px] border"
          style={{
            background: "var(--bg-control)",
            borderColor: "var(--border-1)",
          }}
        >
          <div className="text-[9.5px] uppercase" style={{ color: "var(--text-3)" }}>
            Jami Kechalar
          </div>
          <div
            className="text-[15px] font-bold tabular-nums mt-0.5"
            style={{ color: "var(--text-0)" }}
          >
            {totalNights} kecha
          </div>
        </div>
        <div
          className="p-2.5 rounded-[7px] border"
          style={{
            background: "var(--bg-control)",
            borderColor: "var(--border-1)",
          }}
        >
          <div className="text-[9.5px] uppercase" style={{ color: "var(--text-3)" }}>
            Jami To&apos;lov
          </div>
          <div
            className="text-[13px] font-bold tabular-nums mt-0.5 truncate"
            style={{ color: "var(--success-text)" }}
          >
            {formatSom(totalPaid)}
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className="px-3 py-2 rounded-[6px] border text-[11.5px]"
          style={{
            background:
              feedback.type === "error"
                ? "rgba(184, 97, 102, 0.1)"
                : "rgba(88, 158, 122, 0.1)",
            borderColor:
              feedback.type === "error"
                ? "rgba(184, 97, 102, 0.3)"
                : "rgba(88, 158, 122, 0.3)",
            color:
              feedback.type === "error"
                ? "var(--danger-text)"
                : "var(--success-text)",
          }}
        >
          {feedback.text}
        </div>
      )}

      {/* Tahrirlash Formasi */}
      {editing ? (
        <form
          onSubmit={handleSave}
          className="p-3.5 rounded-[8px] border flex flex-col gap-2.5"
          style={{
            background: "var(--bg-card-inner)",
            borderColor: "var(--border-1)",
          }}
        >
          <div className="flex flex-col gap-1">
            <label
              className="text-[10px] font-semibold uppercase"
              style={{ color: "var(--text-2)" }}
            >
              F.I.Sh.
            </label>
            <input
              type="text"
              maxLength={50}
              value={fullName}
              onChange={(e) => setFullName(sanitizeGuestName(e.target.value))}
              className="pms-input w-full"
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="flex flex-col gap-1">
              <label
                className="text-[10px] font-semibold uppercase"
                style={{ color: "var(--text-2)" }}
              >
                Telefon
              </label>
              <input
                type="text"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(formatUzPhoneInput(e.target.value))}
                className="pms-input w-full font-mono"
                required
              />
            </div>
            <div className="flex flex-col gap-1">
              <label
                className="text-[10px] font-semibold uppercase"
                style={{ color: "var(--text-2)" }}
              >
                Pasport (AA1234567)
              </label>
              <input
                type="text"
                maxLength={9}
                value={passportSerial}
                onChange={(e) =>
                  setPassportSerial(formatPassportInput(e.target.value))
                }
                placeholder="AA1234567"
                className="pms-input w-full font-mono"
              />
            </div>
          </div>
          <label
            className="flex items-center gap-2 text-[11.5px] cursor-pointer"
            style={{ color: "var(--text-1)" }}
          >
            <input
              type="checkbox"
              checked={isVip}
              onChange={(e) => setIsVip(e.target.checked)}
            />
            <span>VIP Mehmon</span>
          </label>
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <label
                className="text-[10px] font-semibold uppercase"
                style={{ color: "var(--text-2)" }}
              >
                Izoh
              </label>
              <span className="text-[10px]" style={{ color: "var(--text-3)" }}>
                {notes.length} / 300
              </span>
            </div>
            <textarea
              rows={2}
              maxLength={300}
              value={notes}
              onChange={(e) => setNotes(limitNoteLength(e.target.value, 300))}
              className="pms-input w-full resize-none"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="btn-primary-gradient py-2 px-3 rounded-[6px] text-[11.5px] font-semibold cursor-pointer"
          >
            {saving ? "Saqlanmoqda..." : "O'zgarishlarni Saqlash"}
          </button>
        </form>
      ) : (
        guest.notes && (
          <div
            className="px-3 py-2 rounded-[6px] border text-[11.5px]"
            style={{
              background: "var(--bg-control)",
              borderColor: "var(--border-1)",
              color: "var(--text-2)",
            }}
          >
            <strong style={{ color: "var(--text-1)" }}>Eslatma:</strong>{" "}
            {guest.notes}
          </div>
        )
      )}

      {/* Bronlar Tarixi */}
      <div className="flex flex-col gap-2 flex-1 min-h-0">
        <div
          className="text-[10.5px] font-semibold uppercase tracking-[0.06em]"
          style={{ color: "var(--text-2)" }}
        >
          Bronlar Tarixi ({guestBookings.length})
        </div>
        <div className="flex flex-col gap-2 overflow-y-auto pr-0.5">
          {guestBookings.length === 0 ? (
            <div
              className="text-[11.5px] py-4 text-center rounded-[6px] border"
              style={{
                borderColor: "var(--border-1)",
                color: "var(--text-3)",
              }}
            >
              Hozircha bronlar mavjud emas.
            </div>
          ) : (
            guestBookings.map((b) => (
              <Link
                key={b.id}
                href={`/bronlar?kod=${b.booking_code}`}
                className="p-2.5 rounded-[7px] border flex items-center justify-between gap-2 transition-colors hover:opacity-90"
                style={{
                  background: "var(--bg-card-inner)",
                  borderColor: "var(--border-1)",
                }}
              >
                <div className="flex flex-col gap-0.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="font-mono text-[10.5px] font-semibold"
                      style={{ color: "var(--text-0)" }}
                    >
                      {b.booking_code}
                    </span>
                    <span
                      className="text-[11px] font-medium truncate"
                      style={{ color: "var(--text-1)" }}
                    >
                      {b.room
                        ? `${b.room.room_number}-xona (${b.room.category})`
                        : "Xona"}
                    </span>
                  </div>
                  <div
                    className="text-[10px]"
                    style={{ color: "var(--text-3)" }}
                  >
                    {formatShortUzDate(b.check_in_date)} &rarr;{" "}
                    {formatShortUzDate(b.check_out_date)} ·{" "}
                    {formatSom(b.total_amount)}
                  </div>
                </div>
                <StatusPill
                  label={BOOKING_STATUS_LABELS[b.status]}
                  tone={BOOKING_TONES[b.status] ?? "bosh"}
                  compact
                />
              </Link>
            ))
          )}
        </div>
      </div>

      {/* Shu mehmonga bron ochish */}
      <Link
        href={`/bronlar?yangi=1&guestId=${guest.id}`}
        className="btn-primary-gradient py-2.5 px-4 rounded-[6px] text-[12px] font-semibold flex items-center justify-center gap-2 shrink-0"
      >
        <CalendarPlus size={14} />
        <span>Shu mehmonga yangi bron ochish</span>
      </Link>
    </div>
  );
}
