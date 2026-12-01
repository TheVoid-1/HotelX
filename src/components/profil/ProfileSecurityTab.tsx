"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, LogOut, Moon, Sun, Volume2, VolumeX } from "lucide-react";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { StatusPill } from "@/components/ui/StatusPill";
import { useTheme } from "@/components/shell/ThemeProvider";
import { useSound } from "@/components/shell/SoundProvider";
import { formatUzDate } from "@/lib/format";
import { pmsApi } from "@/lib/pmsApi";
import { ROLE_LABELS, type StaffRole } from "@/types/pms";
import { FeedbackBanner, type Feedback, type ProfileResponse } from "./profileTypes";

function describeAgent(ua: string | null): string {
  if (!ua) return "Noma'lum qurilma";
  const os = /Windows/i.test(ua)
    ? "Windows"
    : /Android/i.test(ua)
    ? "Android"
    : /iPhone|iPad/i.test(ua)
    ? "iOS"
    : /Mac OS/i.test(ua)
    ? "macOS"
    : /Linux/i.test(ua)
    ? "Linux"
    : "Qurilma";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /Chrome\//.test(ua)
    ? "Chrome"
    : /Firefox\//.test(ua)
    ? "Firefox"
    : /Safari\//.test(ua)
    ? "Safari"
    : "Brauzer";
  return `${browser} · ${os}`;
}

/** 5-bo'lim: Xavfsizlik — parol, sessiyalar, tema/ovoz; admin uchun rol, parol tiklash, bloklash */
export function ProfileSecurityTab({
  data,
  onUpdated,
}: {
  data: ProfileResponse;
  onUpdated: () => void;
}) {
  const router = useRouter();
  const { staff, isSelf, viewerIsAdmin, sessions } = data;
  const { theme, setTheme } = useTheme();
  const { enabled: soundEnabled, setSoundEnabled } = useSound();
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [busy, setBusy] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState<StaffRole>(staff.role);
  const [issuedPassword, setIssuedPassword] = useState<string | null>(null);

  const call = async (fn: () => Promise<{ ok: boolean; error?: string }>, success: string) => {
    setBusy(true);
    setFeedback(null);
    const res = await fn();
    setBusy(false);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error ?? "Xatolik yuz berdi." });
      return false;
    }
    setFeedback({ type: "success", text: success });
    onUpdated();
    return true;
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setFeedback({ type: "error", text: "Yangi parollar mos kelmadi." });
      return;
    }
    const ok = await call(
      () =>
        pmsApi("/api/staff-auth/change-password", {
          method: "POST",
          body: { currentPassword, newPassword },
        }),
      "Parol yangilandi. Boshqa qurilmalardagi sessiyalar yopildi."
    );
    if (ok) {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    }
  };

  const revoke = (sessionId?: string) =>
    call(
      () =>
        pmsApi(
          `/api/pms/staff/${staff.id}/sessions${sessionId ? `?sessionId=${sessionId}` : isSelf ? "?scope=others" : ""}`,
          { method: "DELETE" }
        ),
      sessionId ? "Sessiya yopildi." : isSelf ? "Boshqa qurilmalardan chiqildi." : "Barcha sessiyalar yopildi."
    );

  const resetPassword = async () => {
    if (!window.confirm(`${staff.full_name} parolini tiklaysizmi? Barcha sessiyalari yopiladi.`)) return;
    setBusy(true);
    setFeedback(null);
    const res = await pmsApi<{ tempPassword: string }>(`/api/pms/staff/${staff.id}/password`, { method: "POST" });
    setBusy(false);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    setIssuedPassword(res.data.tempPassword);
    onUpdated();
  };

  const saveRole = () =>
    call(
      () => pmsApi(`/api/pms/staff/${staff.id}`, { method: "PATCH", body: { role } }),
      "Rol yangilandi. Xodim qayta kirishi kerak."
    );

  const toggleActive = async () => {
    const next = !staff.is_active;
    if (!next && !window.confirm(`${staff.full_name} akkauntini bloklaysizmi?`)) return;
    await call(
      () => pmsApi(`/api/pms/staff/${staff.id}`, { method: "PATCH", body: { isActive: next } }),
      next ? "Akkaunt faollashtirildi." : "Akkaunt bloklandi."
    );
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
      <div className="flex flex-col gap-3">
        <FeedbackBanner feedback={feedback} />

        {isSelf && (
          <form onSubmit={changePassword} className="pms-panel p-4 flex flex-col gap-2.5">
            <h3 className="text-[13.5px] font-bold flex items-center gap-2" style={{ color: "var(--text-0)" }}>
              <KeyRound size={15} /> Parolni almashtirish
            </h3>
            <input
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Joriy parol"
              className="pms-input w-full"
              required
            />
            <input
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Yangi parol (kamida 8 belgi, harf va raqam)"
              className="pms-input w-full"
              minLength={8}
              required
            />
            <input
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Yangi parolni takrorlang"
              className="pms-input w-full"
              required
            />
            <button
              type="submit"
              disabled={busy}
              className="btn-primary-gradient self-end py-2 px-4 rounded-[6px] text-[12px] font-semibold cursor-pointer disabled:opacity-60"
            >
              Parolni yangilash
            </button>
          </form>
        )}

        {isSelf && (
          <div className="pms-panel p-4 flex flex-col gap-2.5">
            <h3 className="text-[13.5px] font-bold" style={{ color: "var(--text-0)" }}>
              Shaxsiy sozlamalar
            </h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                className="px-3 py-2 rounded-[6px] border text-[12px] flex items-center gap-2 cursor-pointer"
                style={{ background: "var(--bg-control)", borderColor: "var(--border-1)", color: "var(--text-1)" }}
              >
                {theme === "dark" ? <Moon size={14} /> : <Sun size={14} />}
                <span>Tema: {theme === "dark" ? "Tungi" : "Kunduzgi"}</span>
              </button>
              <button
                type="button"
                onClick={() => setSoundEnabled(!soundEnabled)}
                className="px-3 py-2 rounded-[6px] border text-[12px] flex items-center gap-2 cursor-pointer"
                style={{ background: "var(--bg-control)", borderColor: "var(--border-1)", color: "var(--text-1)" }}
              >
                {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
                <span>Ovoz effektlari: {soundEnabled ? "Yoqilgan" : "O'chirilgan"}</span>
              </button>
            </div>
          </div>
        )}

        {viewerIsAdmin && !isSelf && (
          <div className="pms-panel p-4 flex flex-col gap-2.5">
            <h3 className="text-[13.5px] font-bold" style={{ color: "var(--text-0)" }}>
              Administrator boshqaruvi
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <CustomSelect
                ariaLabel="Xodim roli"
                value={role}
                onChange={(v) => setRole(v as StaffRole)}
                className="min-w-[180px]"
                options={(Object.keys(ROLE_LABELS) as StaffRole[]).map((r) => ({
                  value: r,
                  label: ROLE_LABELS[r],
                }))}
              />
              <button
                type="button"
                disabled={busy || role === staff.role}
                onClick={saveRole}
                className="px-3 py-2 rounded-[6px] border text-[12px] cursor-pointer disabled:opacity-50"
                style={{ background: "var(--bg-control)", borderColor: "var(--border-2)", color: "var(--text-0)" }}
              >
                Rolni saqlash
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={resetPassword}
                className="px-3 py-2 rounded-[6px] border text-[12px] cursor-pointer disabled:opacity-50"
                style={{ background: "var(--bg-control)", borderColor: "var(--border-1)", color: "var(--warning-text)" }}
              >
                Parolni tiklash
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={toggleActive}
                className="px-3 py-2 rounded-[6px] border text-[12px] cursor-pointer disabled:opacity-50"
                style={{
                  background: staff.is_active ? "var(--danger-tint)" : "var(--success-tint)",
                  borderColor: staff.is_active ? "var(--danger-line)" : "var(--success-line)",
                  color: staff.is_active ? "var(--danger-text)" : "var(--success-text)",
                }}
              >
                {staff.is_active ? "Akkauntni bloklash" : "Akkauntni faollashtirish"}
              </button>
            </div>
            {issuedPassword && (
              <div
                className="rounded-[7px] border p-2.5 text-[12px] flex flex-col gap-1"
                style={{ background: "var(--bg-card-inner)", borderColor: "var(--primary-border)" }}
              >
                <span style={{ color: "var(--text-2)" }}>
                  Vaqtinchalik parol (faqat hozir ko&apos;rsatiladi):
                </span>
                <code className="font-bold text-[13px]" style={{ color: "var(--text-0)" }}>
                  {issuedPassword}
                </code>
                <span className="text-[10.5px]" style={{ color: "var(--warning-text)" }}>
                  Xodim birinchi kirishda parolni almashtirishi shart.
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="pms-panel p-4 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[13.5px] font-bold" style={{ color: "var(--text-0)" }}>
            Faol sessiyalar ({sessions.length})
          </h3>
          {sessions.length > (isSelf ? 1 : 0) && (
            <button
              type="button"
              disabled={busy}
              onClick={() => revoke()}
              className="px-3 py-1.5 rounded-[6px] border text-[11.5px] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              style={{ background: "var(--bg-control)", borderColor: "var(--border-1)", color: "var(--danger-text)" }}
            >
              <LogOut size={13} />
              <span>{isSelf ? "Boshqa qurilmalardan chiqish" : "Barcha sessiyalarni yopish"}</span>
            </button>
          )}
        </div>
        {sessions.length === 0 ? (
          <div className="py-6 text-center text-[12px]" style={{ color: "var(--text-3)" }}>
            Faol sessiyalar yo&apos;q.
          </div>
        ) : (
          sessions.map((s) => (
            <div
              key={s.id}
              className="rounded-[7px] border p-2.5 flex items-center justify-between gap-2 text-[11.5px]"
              style={{ background: "var(--bg-card-inner)", borderColor: s.is_current ? "var(--primary-border)" : "var(--border-1)" }}
            >
              <div className="flex flex-col min-w-0">
                <span className="font-medium truncate" style={{ color: "var(--text-0)" }}>
                  {describeAgent(s.user_agent)}
                </span>
                <span className="text-[10.5px]" style={{ color: "var(--text-3)" }}>
                  Kirgan: {formatUzDate(s.created_at)} · Oxirgi faollik: {formatUzDate(s.last_seen_at)}
                </span>
              </div>
              {s.is_current ? (
                <StatusPill label="Joriy qurilma" tone="success" compact />
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => revoke(s.id)}
                  className="px-2 py-1 rounded-[5px] border text-[10.5px] cursor-pointer shrink-0"
                  style={{ background: "var(--bg-control)", borderColor: "var(--border-1)", color: "var(--text-2)" }}
                >
                  Yopish
                </button>
              )}
            </div>
          ))
        )}
        {isSelf && (
          <button
            type="button"
            onClick={async () => {
              await fetch("/api/staff-auth/logout", { method: "POST" });
              router.replace("/login");
            }}
            className="self-start mt-1 px-3 py-1.5 rounded-[6px] border text-[11.5px] cursor-pointer"
            style={{ background: "var(--bg-control)", borderColor: "var(--border-1)", color: "var(--text-2)" }}
          >
            Shu qurilmadan chiqish
          </button>
        )}
      </div>
    </div>
  );
}
