"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckCheck, Save } from "lucide-react";
import { DatePicker } from "@/components/ui/DatePicker";
import { StatusPill } from "@/components/ui/StatusPill";
import { pmsApi } from "@/lib/pmsApi";
import { ATTENDANCE_STATUS_ORDER, tashkentToday } from "@/lib/payroll";
import {
  ROLE_LABELS,
  type AttendanceStatus,
  type StaffAttendanceItem,
  type StaffRole,
} from "@/types/pms";
import { ATTENDANCE_META, TONE_VARS } from "./attendanceMeta";

interface DailyStaff {
  id: string;
  full_name: string;
  login: string;
  role: StaffRole;
}

interface DailyResponse {
  date: string;
  staff: DailyStaff[];
  records: StaffAttendanceItem[];
  approvedLeaves: { staff_id: string; leave_type: string }[];
}

interface DraftEntry {
  status: AttendanceStatus | null;
  lateMinutes: number;
  note: string;
}

/**
 * Kunlik Davomat Paneli (faqat administrator): tanlangan sana bo'yicha barcha faol
 * xodimlarni bitta ro'yxatda belgilash + "Hammasini Keldi belgilash".
 */
export function DailyAttendancePanel({ onSaved }: { onSaved?: () => void }) {
  const today = useMemo(() => tashkentToday(), []);
  const [date, setDate] = useState(today);
  const [data, setData] = useState<DailyResponse | null>(null);
  const [drafts, setDrafts] = useState<Record<string, DraftEntry>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; text: string } | null>(null);

  const load = useCallback(async (d: string) => {
    setLoading(true);
    setFeedback(null);
    const res = await pmsApi<DailyResponse>(`/api/pms/attendance?date=${d}`);
    if (res.ok) {
      setData(res.data);
      const next: Record<string, DraftEntry> = {};
      for (const s of res.data.staff) {
        const rec = res.data.records.find((r) => r.staff_id === s.id);
        next[s.id] = {
          status: rec?.status ?? null,
          lateMinutes: rec?.late_minutes ?? 0,
          note: rec?.note ?? "",
        };
      }
      setDrafts(next);
    } else {
      setFeedback({ type: "error", text: res.error });
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load(date);
  }, [date, load]);

  const original = useMemo(() => {
    const map: Record<string, DraftEntry> = {};
    for (const s of data?.staff ?? []) {
      const rec = data?.records.find((r) => r.staff_id === s.id);
      map[s.id] = {
        status: rec?.status ?? null,
        lateMinutes: rec?.late_minutes ?? 0,
        note: rec?.note ?? "",
      };
    }
    return map;
  }, [data]);

  const changedIds = useMemo(
    () =>
      Object.keys(drafts).filter((id) => {
        const a = drafts[id];
        const b = original[id];
        if (!b) return false;
        return (
          a.status !== b.status ||
          (a.status === "kechikdi" && a.lateMinutes !== b.lateMinutes) ||
          a.note.trim() !== b.note.trim()
        );
      }),
    [drafts, original]
  );

  const counts = useMemo(() => {
    const c: Record<string, number> = { belgilanmagan: 0 };
    for (const k of ATTENDANCE_STATUS_ORDER) c[k] = 0;
    for (const d of Object.values(drafts)) {
      c[d.status ?? "belgilanmagan"] += 1;
    }
    return c;
  }, [drafts]);

  const leaveByStaff = useMemo(
    () => new Map((data?.approvedLeaves ?? []).map((l) => [l.staff_id, l.leave_type])),
    [data]
  );

  const isFuture = date > today;

  const updateDraft = (id: string, patch: Partial<DraftEntry>) =>
    setDrafts((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));

  const handleSave = async () => {
    if (changedIds.length === 0) return;
    setSaving(true);
    setFeedback(null);
    const res = await pmsApi<{ saved: number; cleared: number }>("/api/pms/attendance", {
      method: "PUT",
      body: {
        entries: changedIds.map((id) => ({
          staffId: id,
          date,
          status: drafts[id].status ?? "clear",
          lateMinutes: drafts[id].lateMinutes,
          note: drafts[id].note.trim() || null,
        })),
      },
    });
    setSaving(false);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    setFeedback({ type: "success", text: `${changedIds.length} ta xodim davomati saqlandi.` });
    await load(date);
    onSaved?.();
  };

  const handleMarkAll = async () => {
    setSaving(true);
    setFeedback(null);
    const res = await pmsApi<{ marked: number; skipped: number }>("/api/pms/attendance/mark-all", {
      method: "POST",
      body: { date },
    });
    setSaving(false);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    setFeedback({
      type: "success",
      text:
        res.data.marked > 0
          ? `${res.data.marked} ta xodim "Keldi" deb belgilandi. Avval belgilanganlar o'zgarmadi.`
          : "Barcha xodimlar allaqachon belgilangan.",
    });
    await load(date);
    onSaved?.();
  };

  return (
    <div className="pms-panel p-4 flex flex-col gap-3 min-w-0">
      <div
        className="flex flex-wrap items-end justify-between gap-3 pb-3 border-b"
        style={{ borderColor: "var(--border-1)" }}
      >
        <div>
          <h2 className="text-[14.5px] font-bold" style={{ color: "var(--text-0)" }}>
            Kunlik Davomat Paneli
          </h2>
          <p className="text-[11px] mt-0.5" style={{ color: "var(--text-3)" }}>
            Davomatni faqat administrator belgilaydi. Smenasiz tizim: har bir xodim kuniga bitta holat.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-[170px]">
            <DatePicker
              value={date}
              onChange={(v) => v && setDate(v)}
              clearable={false}
              ariaLabel="Davomat sanasi"
            />
          </div>
          <button
            type="button"
            disabled={saving || loading || isFuture}
            onClick={handleMarkAll}
            className="px-3 py-2 rounded-[6px] border text-[11.5px] font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            style={{
              background: "var(--success-tint)",
              borderColor: "var(--success-line)",
              color: "var(--success-text)",
            }}
            title={isFuture ? "Kelajak sanaga 'Keldi' belgilanmaydi" : undefined}
          >
            <CheckCheck size={14} />
            <span>Hammasini Keldi belgilash</span>
          </button>
          <button
            type="button"
            disabled={saving || changedIds.length === 0}
            onClick={handleSave}
            className="btn-primary-gradient px-3.5 py-2 rounded-[6px] text-[11.5px] font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Save size={14} />
            <span>
              {saving ? "Saqlanmoqda..." : `Saqlash${changedIds.length ? ` (${changedIds.length})` : ""}`}
            </span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        {ATTENDANCE_STATUS_ORDER.map((s) => (
          <StatusPill
            key={s}
            label={`${ATTENDANCE_META[s].label}: ${counts[s] ?? 0}`}
            tone={ATTENDANCE_META[s].tone}
            compact
          />
        ))}
        <StatusPill label={`Belgilanmagan: ${counts.belgilanmagan ?? 0}`} tone="danger" compact />
      </div>

      {feedback && (
        <div
          className="text-[11.5px] px-3 py-2 rounded-[6px] border"
          role="status"
          style={{
            background: feedback.type === "error" ? "var(--danger-tint)" : "var(--success-tint)",
            borderColor: feedback.type === "error" ? "var(--danger)" : "var(--success)",
            color: feedback.type === "error" ? "var(--danger-text)" : "var(--success-text)",
          }}
        >
          {feedback.text}
        </div>
      )}

      {loading ? (
        <div className="py-10 text-center text-[12px]" style={{ color: "var(--text-3)" }}>
          Davomat yuklanmoqda...
        </div>
      ) : (data?.staff.length ?? 0) === 0 ? (
        <div className="py-10 text-center text-[12px]" style={{ color: "var(--text-3)" }}>
          Faol xodimlar topilmadi.
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {data!.staff.map((s) => {
            const draft = drafts[s.id];
            if (!draft) return null;
            const changed = changedIds.includes(s.id);
            const leave = leaveByStaff.get(s.id);
            return (
              <div
                key={s.id}
                className="rounded-[8px] border p-2.5 flex flex-col lg:flex-row lg:items-center gap-2"
                style={{
                  background: changed ? "var(--primary-subtle)" : "var(--bg-card-inner)",
                  borderColor: changed ? "var(--primary-border)" : "var(--border-1)",
                }}
              >
                <div className="flex flex-col min-w-0 lg:w-[210px] shrink-0">
                  <Link
                    href={`/profil/${s.id}`}
                    className="font-semibold text-[12.5px] truncate hover:underline"
                    style={{ color: "var(--text-0)" }}
                  >
                    {s.full_name}
                  </Link>
                  <span className="text-[10.5px] truncate" style={{ color: "var(--text-3)" }}>
                    {ROLE_LABELS[s.role]} · @{s.login}
                    {leave ? ` · Tasdiqlangan ${leave === "tatil" ? "ta'til" : "ruxsat"}` : ""}
                  </span>
                </div>

                <div
                  className="grid grid-cols-3 sm:grid-cols-6 gap-1 flex-1"
                  role="radiogroup"
                  aria-label={`${s.full_name} davomati`}
                >
                  {ATTENDANCE_STATUS_ORDER.map((st) => {
                    const active = draft.status === st;
                    const meta = ATTENDANCE_META[st];
                    const tone = TONE_VARS[meta.tone];
                    const disabled = isFuture && (st === "keldi" || st === "kechikdi" || st === "kelmadi");
                    return (
                      <button
                        key={st}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        disabled={disabled}
                        onClick={() => updateDraft(s.id, { status: active ? null : st })}
                        className="px-2 py-1.5 rounded-[6px] border text-[11px] font-medium cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                        style={{
                          background: active ? tone.tint : "var(--bg-control)",
                          borderColor: active ? tone.line : "var(--border-1)",
                          color: active ? tone.text : "var(--text-2)",
                          fontWeight: active ? 700 : 500,
                        }}
                      >
                        {meta.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5 lg:w-[250px] shrink-0">
                  {draft.status === "kechikdi" && (
                    <label className="flex items-center gap-1 text-[10.5px]" style={{ color: "var(--text-3)" }}>
                      <input
                        type="number"
                        min={0}
                        max={1440}
                        value={draft.lateMinutes}
                        onChange={(e) =>
                          updateDraft(s.id, {
                            lateMinutes: Math.max(0, Math.min(1440, Number(e.target.value) || 0)),
                          })
                        }
                        className="pms-input w-16 py-1 px-2 text-[11px]"
                        aria-label="Kechikish daqiqasi"
                      />
                      <span>daq</span>
                    </label>
                  )}
                  <input
                    type="text"
                    maxLength={300}
                    value={draft.note}
                    onChange={(e) => updateDraft(s.id, { note: e.target.value })}
                    placeholder="Izoh (ixtiyoriy)"
                    className="pms-input flex-1 min-w-0 py-1 px-2 text-[11px]"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
