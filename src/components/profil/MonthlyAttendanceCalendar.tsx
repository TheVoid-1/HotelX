"use client";

import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { pmsApi } from "@/lib/pmsApi";
import {
  ATTENDANCE_STATUS_ORDER,
  currentPeriodMonth,
  daysInPeriod,
  periodMonthLabel,
  shiftPeriodMonth,
  tashkentToday,
  weekdayIndexMondayFirst,
} from "@/lib/payroll";
import type { AttendanceStatus, StaffAttendanceItem } from "@/types/pms";
import { ATTENDANCE_META, TONE_VARS } from "@/components/maoshlar/attendanceMeta";

const WEEKDAYS = ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"];
const FUTURE_ALLOWED: AttendanceStatus[] = ["tatil", "dam_olish", "sababli"];

interface Props {
  staffId: string;
  month: string;
  records: StaffAttendanceItem[];
  /** Faqat administrator tahrirlaydi; xodim faqat ko'radi */
  canEdit: boolean;
  onMonthChange: (month: string) => void;
  onChanged: () => void;
}

/** 1–31 kunlik oylik davomat kalendari */
export function MonthlyAttendanceCalendar({
  staffId,
  month,
  records,
  canEdit,
  onMonthChange,
  onChanged,
}: Props) {
  const today = useMemo(() => tashkentToday(), []);
  const [editingDate, setEditingDate] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<AttendanceStatus | null>(null);
  const [draftLate, setDraftLate] = useState(0);
  const [draftNote, setDraftNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const byDate = useMemo(() => new Map(records.map((r) => [r.work_date, r])), [records]);
  const total = daysInPeriod(month);
  const firstDate = `${month}-01`;
  const blanks = weekdayIndexMondayFirst(firstDate);
  const days = Array.from({ length: total }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
  const canGoNext = month < currentPeriodMonth();

  const openEditor = (iso: string) => {
    if (!canEdit) return;
    const rec = byDate.get(iso);
    setEditingDate(iso);
    setDraftStatus(rec?.status ?? null);
    setDraftLate(rec?.late_minutes ?? 0);
    setDraftNote(rec?.note ?? "");
    setError(null);
  };

  const save = async (clear = false) => {
    if (!editingDate) return;
    setSaving(true);
    setError(null);
    const res = await pmsApi("/api/pms/attendance", {
      method: "PUT",
      body: {
        entries: [
          {
            staffId,
            date: editingDate,
            status: clear || !draftStatus ? "clear" : draftStatus,
            lateMinutes: draftLate,
            note: draftNote.trim() || null,
          },
        ],
      },
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setEditingDate(null);
    onChanged();
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onMonthChange(shiftPeriodMonth(month, -1))}
          className="w-8 h-8 rounded-[6px] border flex items-center justify-center cursor-pointer"
          style={{ background: "var(--bg-control)", borderColor: "var(--border-1)", color: "var(--text-1)" }}
          aria-label="Oldingi oy"
        >
          <ChevronLeft size={15} />
        </button>
        <div className="text-[13px] font-bold" style={{ color: "var(--text-0)" }}>
          {periodMonthLabel(month)}
        </div>
        <button
          type="button"
          disabled={!canGoNext}
          onClick={() => onMonthChange(shiftPeriodMonth(month, 1))}
          className="w-8 h-8 rounded-[6px] border flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          style={{ background: "var(--bg-control)", borderColor: "var(--border-1)", color: "var(--text-1)" }}
          aria-label="Keyingi oy"
        >
          <ChevronRight size={15} />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {WEEKDAYS.map((w) => (
          <div
            key={w}
            className="text-center text-[10px] font-semibold uppercase tracking-[0.06em] py-1"
            style={{ color: "var(--text-3)" }}
          >
            {w}
          </div>
        ))}
        {Array.from({ length: blanks }, (_, i) => (
          <div key={`b-${i}`} />
        ))}
        {days.map((iso) => {
          const rec = byDate.get(iso);
          const meta = rec ? ATTENDANCE_META[rec.status] : null;
          const tone = meta ? TONE_VARS[meta.tone] : null;
          const isToday = iso === today;
          const isSelected = iso === editingDate;
          const dayNum = Number(iso.slice(8));
          return (
            <button
              key={iso}
              type="button"
              onClick={() => openEditor(iso)}
              disabled={!canEdit}
              title={
                rec
                  ? `${meta!.label}${rec.late_minutes ? ` (${rec.late_minutes} daq)` : ""}${rec.note ? ` · ${rec.note}` : ""}`
                  : "Belgilanmagan"
              }
              className="aspect-square min-h-[38px] rounded-[7px] border flex flex-col items-center justify-center gap-0.5 text-[11px] transition-colors disabled:cursor-default enabled:cursor-pointer"
              style={{
                background: tone ? tone.tint : "var(--bg-card-inner)",
                borderColor: isSelected
                  ? "var(--primary)"
                  : isToday
                  ? "var(--primary-border)"
                  : tone
                  ? tone.line
                  : "var(--border-1)",
                borderWidth: isSelected || isToday ? 2 : 1,
                color: tone ? tone.text : iso > today ? "var(--text-3)" : "var(--text-2)",
              }}
            >
              <span className="font-semibold leading-none">{dayNum}</span>
              <span className="text-[9.5px] leading-none">{meta ? meta.short : "·"}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10.5px]" style={{ color: "var(--text-3)" }}>
        {ATTENDANCE_STATUS_ORDER.map((s) => (
          <span key={s} className="inline-flex items-center gap-1">
            <span
              className="inline-block w-2.5 h-2.5 rounded-[3px] border"
              style={{
                background: TONE_VARS[ATTENDANCE_META[s].tone].tint,
                borderColor: TONE_VARS[ATTENDANCE_META[s].tone].line,
              }}
            />
            {ATTENDANCE_META[s].short} = {ATTENDANCE_META[s].label}
          </span>
        ))}
      </div>

      {canEdit && editingDate && (
        <div
          className="rounded-[8px] border p-3 flex flex-col gap-2"
          style={{ background: "var(--bg-card-inner)", borderColor: "var(--primary-border)" }}
        >
          <div className="text-[12px] font-semibold" style={{ color: "var(--text-0)" }}>
            {editingDate} kuni davomati
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1">
            {ATTENDANCE_STATUS_ORDER.map((st) => {
              const active = draftStatus === st;
              const tone = TONE_VARS[ATTENDANCE_META[st].tone];
              const disabled = editingDate > today && !FUTURE_ALLOWED.includes(st);
              return (
                <button
                  key={st}
                  type="button"
                  disabled={disabled}
                  aria-pressed={active}
                  onClick={() => setDraftStatus(st)}
                  className="px-2 py-1.5 rounded-[6px] border text-[11px] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  style={{
                    background: active ? tone.tint : "var(--bg-control)",
                    borderColor: active ? tone.line : "var(--border-1)",
                    color: active ? tone.text : "var(--text-2)",
                    fontWeight: active ? 700 : 500,
                  }}
                >
                  {ATTENDANCE_META[st].label}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {draftStatus === "kechikdi" && (
              <label className="flex items-center gap-1 text-[11px]" style={{ color: "var(--text-3)" }}>
                <input
                  type="number"
                  min={0}
                  max={1440}
                  value={draftLate}
                  onChange={(e) => setDraftLate(Math.max(0, Math.min(1440, Number(e.target.value) || 0)))}
                  className="pms-input w-16 py-1 px-2 text-[11px]"
                  aria-label="Kechikish daqiqasi"
                />
                daq
              </label>
            )}
            <input
              type="text"
              maxLength={300}
              value={draftNote}
              onChange={(e) => setDraftNote(e.target.value)}
              placeholder="Izoh (ixtiyoriy)"
              className="pms-input flex-1 min-w-[140px] py-1 px-2 text-[11px]"
            />
          </div>
          {error && (
            <div className="text-[11px]" style={{ color: "var(--danger-text)" }}>
              {error}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-end gap-2">
            {byDate.has(editingDate) && (
              <button
                type="button"
                disabled={saving}
                onClick={() => save(true)}
                className="px-3 py-1.5 rounded-[6px] border text-[11px] cursor-pointer"
                style={{ background: "var(--bg-control)", borderColor: "var(--border-1)", color: "var(--danger-text)" }}
              >
                Belgini olib tashlash
              </button>
            )}
            <button
              type="button"
              onClick={() => setEditingDate(null)}
              className="px-3 py-1.5 rounded-[6px] border text-[11px] cursor-pointer"
              style={{ background: "var(--bg-control)", borderColor: "var(--border-1)", color: "var(--text-2)" }}
            >
              Bekor
            </button>
            <button
              type="button"
              disabled={saving || !draftStatus}
              onClick={() => save(false)}
              className="btn-primary-gradient px-3.5 py-1.5 rounded-[6px] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
            >
              {saving ? "Saqlanmoqda..." : "Saqlash"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
