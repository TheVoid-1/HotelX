"use client";

import React, { useEffect, useState } from "react";
import { Phone, Send, UserRound } from "lucide-react";
import { StatusPill, type DotTone } from "@/components/ui/StatusPill";
import { formatSom, formatUzDate } from "@/lib/format";
import { pmsApi } from "@/lib/pmsApi";
import { ROLE_LABELS } from "@/types/pms";
import { FeedbackBanner, type Feedback, type ProfileResponse } from "./profileTypes";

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
}: {
  data: ProfileResponse;
  onUpdated: () => void;
}) {
  const { staff, isSelf, viewerIsAdmin, todayStatus } = data;
  const canEditContact = isSelf || viewerIsAdmin;
  const [phone, setPhone] = useState(staff.phone ?? "");
  const [telegram, setTelegram] = useState(staff.telegram_username ?? "");
  const [hiredAt, setHiredAt] = useState(staff.hired_at ?? "");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  useEffect(() => {
    setPhone(staff.phone ?? "");
    setTelegram(staff.telegram_username ?? "");
    setHiredAt(staff.hired_at ?? "");
  }, [staff]);

  const today = TODAY_STATUS[todayStatus] ?? TODAY_STATUS.belgilanmagan;

  const save = async () => {
    setSaving(true);
    setFeedback(null);
    const body: Record<string, unknown> = {
      phone: phone.trim() || null,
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
    { label: "Login", value: `@${staff.login}` },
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
          <div
            className="w-12 h-12 rounded-full flex items-center justify-center shrink-0 border"
            style={{ background: "var(--primary-subtle)", borderColor: "var(--primary-border)", color: "var(--text-0)" }}
            aria-hidden="true"
          >
            <UserRound size={22} />
          </div>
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
              value={phone}
              disabled={!canEditContact}
              maxLength={25}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+998 (__) ___-__-__"
              className="pms-input w-full pl-8"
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
              onChange={(e) => setTelegram(e.target.value)}
              placeholder="@username"
              className="pms-input w-full pl-8"
            />
          </div>
        </label>
        {viewerIsAdmin && (
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-[0.06em]" style={{ color: "var(--text-2)" }}>
              Ishga kirgan sana
            </span>
            <input
              type="date"
              value={hiredAt}
              onChange={(e) => setHiredAt(e.target.value)}
              className="pms-input w-full"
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
