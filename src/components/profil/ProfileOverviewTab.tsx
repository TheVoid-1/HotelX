"use client";

import React, { useEffect, useRef, useState } from "react";
import { Camera, KeyRound, Phone, Send, Trash2 } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { DatePicker } from "@/components/ui/DatePicker";
import { useActiveRole } from "@/components/shell/RoleContext";
import { StatusPill, type DotTone } from "@/components/ui/StatusPill";
import { formatSom, formatUzDate } from "@/lib/format";
import { pmsApi } from "@/lib/pmsApi";
import { formatUzPhoneInput, isValidUzPhone, sanitizeGuestName } from "@/lib/validation";
import { ROLE_LABELS } from "@/types/pms";
import { FeedbackBanner, type Feedback, type ProfileResponse } from "./profileTypes";

/** Rasmni markazidan kvadrat qirqib, 256x256 JPEG (data URL) ga kichraytiradi */
async function resizeToAvatar(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    256,
    256
  );
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}

const TODAY_STATUS: Record<string, { label: string; tone: DotTone }> = {
  keldi: { label: "Bugun ishda", tone: "success" },
  kechikdi: { label: "Bugun ishda (kechikdi)", tone: "warning" },
  kelmadi: { label: "Bugun kelmadi", tone: "danger" },
  sababli: { label: "Bugun sababli", tone: "info" },
  tatil: { label: "Ta'tilda", tone: "vip" },
  dam_olish: { label: "Dam olish kuni", tone: "bosh" },
  belgilanmagan: { label: "Bugun belgilanmagan", tone: "bosh" },
  faol_emas: { label: "Faol emas", tone: "danger" },
};

/** 1-bo'lim: Asosiy karta (ism, login, rol, aloqa, ishga kirgan sana, bugungi holat) */
export function ProfileOverviewTab({
  data,
  onUpdated,
  onOpenSecurity,
}: {
  data: ProfileResponse;
  onUpdated: () => void;
  onOpenSecurity?: () => void;
}) {
  const { staff, isSelf, viewerIsAdmin, todayStatus } = data;
  const canEditContact = isSelf || viewerIsAdmin;
  const { refreshUser } = useActiveRole();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [fullName, setFullName] = useState(staff.full_name);
  const [phone, setPhone] = useState(staff.phone ? formatUzPhoneInput(staff.phone) : "");
  const [telegram, setTelegram] = useState(staff.telegram_username ?? "");
  const [hiredAt, setHiredAt] = useState(staff.hired_at ?? "");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  useEffect(() => {
    setFullName(staff.full_name);
    setPhone(staff.phone ? formatUzPhoneInput(staff.phone) : "");
    setTelegram(staff.telegram_username ?? "");
    setHiredAt(staff.hired_at ?? "");
  }, [staff]);

  const today = TODAY_STATUS[todayStatus] ?? TODAY_STATUS.belgilanmagan;

  const patchStaff = async (body: Record<string, unknown>, success: string) => {
    setSaving(true);
    setFeedback(null);
    const res = await pmsApi(`/api/pms/staff/${staff.id}`, { method: "PATCH", body });
    setSaving(false);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return false;
    }
    setFeedback({ type: "success", text: success });
    onUpdated();
    // Ism va rasm yuqori panel va yon menyuda ham darhol yangilansin
    if (isSelf) void refreshUser();
    return true;
  };

  const saveName = async () => {
    const name = fullName.replace(/\s+/g, " ").trim();
    if (name.length < 3) {
      setFeedback({ type: "error", text: "F.I.Sh. kamida 3 ta harf bo'lishi kerak." });
      return;
    }
    await patchStaff({ fullName: name }, "Ism saqlandi.");
  };

  const pickAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFeedback({ type: "error", text: "Faqat rasm fayli tanlang." });
      return;
    }
    try {
      const dataUrl = await resizeToAvatar(file);
      await patchStaff({ avatarUrl: dataUrl }, "Profil rasmi yangilandi.");
    } catch {
      setFeedback({ type: "error", text: "Rasmni o'qib bo'lmadi. Boshqa rasm tanlang." });
    }
  };

  const save = async () => {
    if (phone.replace(/\D/g, "").length > 3 && !isValidUzPhone(phone)) {
      setFeedback({ type: "error", text: "Telefon raqamini to'liq kiriting: +998 (__) ___-__-__" });
      return;
    }
    setSaving(true);
    setFeedback(null);
    const body: Record<string, unknown> = {
      phone: isValidUzPhone(phone) ? phone : null,
      telegramUsername: telegram.trim() || null,
    };
    if (viewerIsAdmin && hiredAt) body.hiredAt = hiredAt;
    const res = await pmsApi(`/api/pms/staff/${staff.id}`, { method: "PATCH", body });
    setSaving(false);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    setFeedback({ type: "success", text: "Aloqa ma'lumotlari saqlandi." });
    onUpdated();
  };

  const rows: { label: string; value: React.ReactNode }[] = [
    { label: "Kirish nomi", value: `@${staff.login}` },
    { label: "Lavozim (rol)", value: ROLE_LABELS[staff.role] },
    {
      label: "Ishga kirgan sana",
      value: staff.hired_at ? formatUzDate(staff.hired_at) : "—",
    },
    { label: "Oylik norma", value: `${staff.work_days || 26} ish kuni` },
  ];
  if (viewerIsAdmin || isSelf) {
    rows.push({ label: "Asosiy stavka", value: formatSom(staff.base_salary) });
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-3">
      <div className="pms-panel p-4 flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <Avatar src={staff.avatar_url} initials={staff.full_name.slice(0, 2).toUpperCase()} size={56} fontSize={16} />
          <div className="min-w-0">
            <div className="text-[16px] font-bold truncate" style={{ color: "var(--text-0)" }}>
              {staff.full_name}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 mt-1">
              <StatusPill label={today.label} tone={today.tone} compact />
              {staff.must_change_password && (
                <StatusPill label="Parol almashtirilishi kerak" tone="warning" compact />
              )}
            </div>
          </div>
        </div>

        {canEditContact && (
          <div className="flex flex-col gap-2 pb-1">
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={pickAvatar} />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => fileRef.current?.click()}
                className="px-2.5 py-1.5 rounded-[6px] border text-[11.5px] font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                style={{ background: "var(--bg-control)", borderColor: "var(--border-1)", color: "var(--text-1)" }}
              >
                <Camera size={13} />
                Rasm yuklash
              </button>
              {staff.avatar_url && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => patchStaff({ avatarUrl: null }, "Profil rasmi olib tashlandi.")}
                  className="px-2.5 py-1.5 rounded-[6px] border text-[11.5px] font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  style={{ background: "var(--bg-control)", borderColor: "var(--border-1)", color: "var(--text-2)" }}
                >
                  <Trash2 size={13} />
                  Olib tashlash
                </button>
              )}
              {isSelf && onOpenSecurity && (
                <button
                  type="button"
                  onClick={onOpenSecurity}
                  className="px-2.5 py-1.5 rounded-[6px] border text-[11.5px] font-semibold flex items-center gap-1.5 cursor-pointer"
                  style={{ background: "var(--bg-control)", borderColor: "var(--border-1)", color: "var(--text-1)" }}
                >
                  <KeyRound size={13} />
                  Parolni o&apos;zgartirish
                </button>
              )}
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-[0.06em]" style={{ color: "var(--text-2)" }}>
                F.I.Sh.
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={fullName}
                  maxLength={50}
                  onChange={(e) => setFullName(sanitizeGuestName(e.target.value))}
                  className="pms-input flex-1 min-w-0"
                />
                <button
                  type="button"
                  disabled={saving || fullName.trim() === staff.full_name}
                  onClick={saveName}
                  className="btn-primary-gradient py-2 px-3 rounded-[6px] text-[12px] font-semibold cursor-pointer disabled:opacity-50"
                >
                  Saqlash
                </button>
              </div>
            </label>
          </div>
        )}

        <dl className="flex flex-col text-[12px]">
          {rows.map((r) => (
            <div
              key={r.label}
              className="flex items-center justify-between gap-3 py-2 border-b last:border-b-0"
              style={{ borderColor: "var(--border-1)" }}
            >
              <dt style={{ color: "var(--text-3)" }}>{r.label}</dt>
              <dd className="font-medium text-right" style={{ color: "var(--text-0)" }}>
                {r.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="pms-panel p-4 flex flex-col gap-3">
        <h3 className="text-[13.5px] font-bold" style={{ color: "var(--text-0)" }}>
          Aloqa ma&apos;lumotlari
        </h3>
        <label className="flex flex-col gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-[0.06em]" style={{ color: "var(--text-2)" }}>
            Telefon
          </span>
          <div className="relative flex items-center">
            <Phone size={13} className="absolute left-2.5" style={{ color: "var(--text-3)" }} />
            <input
              type="tel"
              inputMode="numeric"
              value={phone}
              disabled={!canEditContact}
              maxLength={19}
              onChange={(e) => {
                const next = formatUzPhoneInput(e.target.value);
                setPhone(next === "+998 " && e.target.value.length < phone.length ? "" : next);
              }}
              placeholder="+998 (__) ___-__-__"
              className="pms-input w-full"
              style={{ paddingLeft: 32 }}
            />
          </div>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-[0.06em]" style={{ color: "var(--text-2)" }}>
            Telegram username
          </span>
          <div className="relative flex items-center">
            <Send size={13} className="absolute left-2.5" style={{ color: "var(--text-3)" }} />
            <input
              type="text"
              value={telegram}
              disabled={!canEditContact}
              maxLength={40}
              onChange={(e) => {
                const clean = e.target.value.replace(/[^A-Za-z0-9_]/g, "").slice(0, 32);
                setTelegram(clean ? `@${clean}` : "");
              }}
              placeholder="@username"
              className="pms-input w-full"
              style={{ paddingLeft: 32 }}
            />
          </div>
        </label>
        {viewerIsAdmin && (
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-[0.06em]" style={{ color: "var(--text-2)" }}>
              Ishga kirgan sana
            </span>
            <DatePicker
              value={hiredAt}
              onChange={setHiredAt}
              clearable={false}
              placeholder="Sanani tanlang"
              ariaLabel="Ishga kirgan sana"
            />
          </label>
        )}
        <FeedbackBanner feedback={feedback} />
        {canEditContact && (
          <button
            type="button"
            disabled={saving}
            onClick={save}
            className="btn-primary-gradient self-end py-2 px-4 rounded-[6px] text-[12px] font-semibold cursor-pointer disabled:opacity-60"
          >
            {saving ? "Saqlanmoqda..." : "Saqlash"}
          </button>
        )}
      </div>
    </div>
  );
}
