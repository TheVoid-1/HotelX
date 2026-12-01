"use client";

import React, { useState } from "react";
import { StatusPill } from "@/components/ui/StatusPill";
import { formatUzDate } from "@/lib/format";
import { pmsApi } from "@/lib/pmsApi";
import { tashkentToday } from "@/lib/payroll";
import type { LeaveType } from "@/types/pms";
import { ATTENDANCE_META } from "@/components/maoshlar/attendanceMeta";
import { MonthlyAttendanceCalendar } from "./MonthlyAttendanceCalendar";
import { FeedbackBanner, type Feedback, type ProfileResponse } from "./profileTypes";

const LEAVE_LABELS: Record<LeaveType, string> = {
  tatil: "Ta'til",
  kasallik: "Kasallik",
  shaxsiy: "Shaxsiy sabab",
};

const STATUS_PILL: Record<string, { label: string; tone: "warning" | "success" | "danger" }> = {
  kutilmoqda: { label: "Kutilmoqda", tone: "warning" },
  tasdiqlangan: { label: "Tasdiqlangan", tone: "success" },
  rad_etildi: { label: "Rad etilgan", tone: "danger" },
};

/** 2-bo'lim: Oylik davomat kalendari (admin tahrirlaydi) + ta'til/ruxsat so'rovlari */
export function ProfileAttendanceTab({
  data,
  onMonthChange,
  onUpdated,
}: {
  data: ProfileResponse;
  onMonthChange: (month: string) => void;
  onUpdated: () => void;
}) {
  const { staff, isSelf, viewerIsAdmin, attendance, leaveRequests, payroll } = data;
  const today = tashkentToday();
  const [leaveType, setLeaveType] = useState<LeaveType>("tatil");
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const submitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    const res = await pmsApi("/api/pms/leave-requests", {
      method: "POST",
      body: { leaveType, startDate, endDate, reason: reason.trim() },
    });
    setBusy(false);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    setReason("");
    setFeedback({ type: "success", text: "So'rov administratorga yuborildi." });
    onUpdated();
  };

  const decide = async (id: string, action: "approve" | "reject" | "cancel") => {
    setBusy(true);
    setFeedback(null);
    const res = await pmsApi("/api/pms/leave-requests", { method: "PATCH", body: { id, action } });
    setBusy(false);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    onUpdated();
  };

  const counts = payroll.calc.counts;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1.2fr_1fr] gap-3">
      <div className="pms-panel p-4 flex flex-col gap-3">
        <div>
          <h3 className="text-[13.5px] font-bold" style={{ color: "var(--text-0)" }}>
            Oylik davomat kalendari
          </h3>
          <p className="text-[11px] mt-0.5" style={{ color: "var(--text-3)" }}>
            {viewerIsAdmin
              ? "Istalgan kunni bosib holatini belgilang yoki o'zgartiring."
              : "Davomatni administrator belgilaydi. Siz faqat ko'rasiz."}
          </p>
        </div>
        <MonthlyAttendanceCalendar
          staffId={staff.id}
          month={data.month}
          records={attendance}
          canEdit={viewerIsAdmin}
          onMonthChange={onMonthChange}
          onChanged={onUpdated}
        />
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(counts) as (keyof typeof counts)[]).map((k) => (
            <StatusPill key={k} label={`${ATTENDANCE_META[k].label}: ${counts[k]}`} tone={ATTENDANCE_META[k].tone} compact />
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {isSelf && (
          <form onSubmit={submitLeave} className="pms-panel p-4 flex flex-col gap-2.5">
            <h3 className="text-[13.5px] font-bold" style={{ color: "var(--text-0)" }}>
              Ta&apos;til yoki ruxsat so&apos;rash
            </h3>
            <div className="grid grid-cols-3 gap-1">
              {(Object.keys(LEAVE_LABELS) as LeaveType[]).map((t) => {
                const active = leaveType === t;
                return (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setLeaveType(t)}
                    className="px-2 py-1.5 rounded-[6px] border text-[11px] cursor-pointer"
                    style={{
                      background: active ? "var(--primary-subtle)" : "var(--bg-control)",
                      borderColor: active ? "var(--primary-border)" : "var(--border-1)",
                      color: active ? "var(--text-0)" : "var(--text-2)",
                      fontWeight: active ? 600 : 500,
                    }}
                  >
                    {LEAVE_LABELS[t]}
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-[10px] font-semibold uppercase tracking-[0.06em]" style={{ color: "var(--text-2)" }}>
                Boshlanish
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="pms-input w-full normal-case tracking-normal font-normal"
                  required
                />
              </label>
              <label className="flex flex-col gap-1 text-[10px] font-semibold uppercase tracking-[0.06em]" style={{ color: "var(--text-2)" }}>
                Tugash
                <input
                  type="date"
                  value={endDate}
                  min={startDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="pms-input w-full normal-case tracking-normal font-normal"
                  required
                />
              </label>
            </div>
            <textarea
              value={reason}
              maxLength={300}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Sabab (kamida 3 belgi)"
              rows={2}
              className="pms-input w-full resize-none"
              required
            />
            <FeedbackBanner feedback={feedback} />
            <button
              type="submit"
              disabled={busy}
              className="btn-primary-gradient self-end py-2 px-4 rounded-[6px] text-[12px] font-semibold cursor-pointer disabled:opacity-60"
            >
              {busy ? "Yuborilmoqda..." : "So'rov yuborish"}
            </button>
          </form>
        )}

        <div className="pms-panel p-4 flex flex-col gap-2">
          <h3 className="text-[13.5px] font-bold" style={{ color: "var(--text-0)" }}>
            So&apos;rovlar tarixi ({leaveRequests.length})
          </h3>
          {!isSelf && <FeedbackBanner feedback={feedback} />}
          {leaveRequests.length === 0 ? (
            <div className="py-6 text-center text-[12px]" style={{ color: "var(--text-3)" }}>
              So&apos;rovlar yo&apos;q.
            </div>
          ) : (
            leaveRequests.map((r) => {
              const pill = STATUS_PILL[r.status] ?? STATUS_PILL.kutilmoqda;
              return (
                <div
                  key={r.id}
                  className="rounded-[7px] border p-2.5 flex flex-col gap-1.5 text-[11.5px]"
                  style={{ background: "var(--bg-card-inner)", borderColor: "var(--border-1)" }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold" style={{ color: "var(--text-0)" }}>
                      {LEAVE_LABELS[r.leave_type]} · {r.start_date} — {r.end_date}
                    </span>
                    <StatusPill label={pill.label} tone={pill.tone} compact />
                  </div>
                  <div style={{ color: "var(--text-2)" }}>{r.reason}</div>
                  {r.review_note && (
                    <div style={{ color: "var(--text-3)" }}>Izoh: {r.review_note}</div>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px]" style={{ color: "var(--text-3)" }}>
                      {formatUzDate(r.created_at)}
                    </span>
                    {r.status === "kutilmoqda" && (
                      <div className="flex items-center gap-1.5">
                        {isSelf && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => decide(r.id, "cancel")}
                            className="px-2 py-1 rounded-[5px] border text-[10.5px] cursor-pointer"
                            style={{ background: "var(--bg-control)", borderColor: "var(--border-1)", color: "var(--text-2)" }}
                          >
                            Bekor qilish
                          </button>
                        )}
                        {viewerIsAdmin && !isSelf && (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => decide(r.id, "reject")}
                              className="px-2 py-1 rounded-[5px] text-[10.5px] font-semibold cursor-pointer"
                              style={{ background: "var(--danger-tint)", color: "var(--danger-text)" }}
                            >
                              Rad etish
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => decide(r.id, "approve")}
                              className="px-2 py-1 rounded-[5px] text-[10.5px] font-semibold cursor-pointer"
                              style={{ background: "var(--success-tint)", color: "var(--success-text)" }}
                            >
                              Tasdiqlash
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
