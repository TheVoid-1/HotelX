"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Archive, RotateCcw, ShieldAlert, Trash2 } from "lucide-react";
import { SlideOverDrawer } from "@/components/ui/SlideOverDrawer";
import { AppShell } from "@/components/shell/AppShell";
import { useActiveRole } from "@/components/shell/RoleContext";
import { KpiCard } from "@/components/ui/KpiCard";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { StatusPill, type DotTone } from "@/components/ui/StatusPill";
import { formatSom, formatUzDate } from "@/lib/format";
import { limitNoteLength } from "@/lib/validation";
import { supabase } from "@/lib/supabase/client";
import { ROLE_LABELS } from "@/types/pms";

interface ArchivedRecordItem {
  id: string;
  entity_type: string;
  entity_code: string;
  summary: string;
  archived_by: string;
  created_at: string;
  source_table: string | null;
  source_id: string | null;
  snapshot: Record<string, unknown> | null;
  restored_at: string | null;
  restored_by: string | null;
}

type ConfirmAction =
  | { kind: "restore"; record: ArchivedRecordItem }
  | { kind: "delete"; record: ArchivedRecordItem };

/** bookings jadvaliga qayta yoziladigan ustunlar (snapshotdan) */
const BOOKING_RESTORE_COLUMNS = [
  "id",
  "booking_code",
  "guest_id",
  "room_id",
  "check_in_date",
  "check_out_date",
  "board_type",
  "source",
  "status",
  "total_amount",
  "paid_amount",
  "notes",
  "created_by",
  "created_at",
  "agreed_price",
  "agreed_price_reason",
  "agreed_price_by",
  "is_no_show",
  "early_late_fee",
  "early_late_reason",
  "cancellation_reason",
  "owner_customer_id",
] as const;

interface CandidateBooking {
  id: string;
  booking_code: string;
  status: string;
  total_amount: number;
  check_out_date: string;
  guests: { full_name: string } | null;
  rooms: { room_number: string } | null;
}

const TYPE_META: Record<string, { label: string; tone: DotTone }> = {
  bron: { label: "Bron", tone: "band" },
  tozalash: { label: "Tozalash", tone: "info" },
  maosh: { label: "Maosh", tone: "success" },
  tolov: { label: "To'lov", tone: "vip" },
  boshqa: { label: "Boshqa", tone: "bosh" },
};

export function ArxivBoard() {
  const [archiveDrawer, setArchiveDrawer] = useState(false);
  const { user, ready } = useActiveRole();
  const [records, setRecords] = useState<ArchivedRecordItem[]>([]);
  const [candidates, setCandidates] = useState<CandidateBooking[]>([]);
  const [typeFilter, setTypeFilter] = useState<string>("barchasi");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  // Manual archive entry
  const [manualType, setManualType] = useState("bron");
  const [manualCode, setManualCode] = useState("");
  const [manualSummary, setManualSummary] = useState("");
  const [submittingManual, setSubmittingManual] = useState(false);

  // Purge modal state
  const [purgeOpen, setPurgeOpen] = useState(false);
  const [purgeConfirmText, setPurgeConfirmText] = useState("");
  const [purging, setPurging] = useState(false);

  // Qayta tiklash / o'chirish tasdiqlash modali
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [showRestored, setShowRestored] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const isAdmin = user.role === "administrator";

  const loadData = useCallback(async () => {
    setLoading(true);
    const [archRes, candRes] = await Promise.all([
      supabase
        .from("archived_records")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("bookings")
        .select(
          "id, booking_code, status, total_amount, check_out_date, guests(full_name), rooms(room_number)"
        )
        .in("status", ["chiqgan", "bekor_qilingan"])
        .order("check_out_date", { ascending: false })
        .limit(20),
    ]);

    if (archRes.data) setRecords(archRes.data as ArchivedRecordItem[]);
    if (candRes.data) {
      setCandidates(candRes.data as unknown as CandidateBooking[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!ready || user.role !== "administrator") return;
    loadData();
  }, [loadData, ready, user.role]);

  // Faqat faol (tiklanmagan) arxiv yozuvlari nomzodlarni yashiradi
  const archivedCodes = useMemo(
    () => new Set(records.filter((r) => !r.restored_at).map((r) => r.entity_code)),
    [records]
  );

  const availableCandidates = useMemo(
    () => candidates.filter((c) => !archivedCodes.has(c.booking_code)),
    [candidates, archivedCodes]
  );

  const visibleRecords = useMemo(() => {
    const scoped = showRestored ? records : records.filter((r) => !r.restored_at);
    const byType =
      typeFilter === "barchasi"
        ? scoped
        : scoped.filter((r) => r.entity_type === typeFilter);
    const q = searchQuery.trim().toLowerCase();
    if (!q) return byType;
    return byType.filter(
      (r) =>
        r.entity_code.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q) ||
        r.archived_by.toLowerCase().includes(q)
    );
  }, [records, typeFilter, searchQuery, showRestored]);

  const handleArchiveBooking = async (b: CandidateBooking) => {
    setFeedback(null);
    const summary = `${b.rooms?.room_number ?? "?"}-xona · ${
      b.guests?.full_name ?? "Mehmon"
    } · ${formatSom(b.total_amount)} (${
      b.status === "chiqgan" ? "Chiqib ketgan" : "Bekor qilingan"
    })`;

    // To'liq snapshot: bron qatori + xonalari + to'lovlari (asl jadvaldan)
    const [bookingRes, roomsRes, paymentsRes] = await Promise.all([
      supabase.from("bookings").select("*").eq("id", b.id).maybeSingle(),
      supabase.from("booking_rooms").select("*").eq("booking_id", b.id),
      supabase
        .from("payments")
        .select("id, tx_code, receipt_code, direction, payment_method, amount, status, created_at")
        .eq("booking_id", b.id),
    ]);
    if (bookingRes.error || !bookingRes.data) {
      setFeedback({ type: "error", text: "Bron ma'lumotini o'qib bo'lmadi." });
      return;
    }

    const snapshot = {
      booking: bookingRes.data,
      booking_rooms: roomsRes.data ?? [],
      payments: paymentsRes.data ?? [],
      guest_name: b.guests?.full_name ?? null,
      room_number: b.rooms?.room_number ?? null,
      archived_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("archived_records")
      .insert({
        entity_type: "bron",
        entity_code: b.booking_code,
        summary: limitNoteLength(summary, 300),
        archived_by: user.fullName,
        source_table: "bookings",
        source_id: b.id,
        snapshot: snapshot as never,
      })
      .select("*")
      .single();

    if (error || !data) {
      setFeedback({ type: "error", text: "Arxivga o'tkazishda xatolik yuz berdi." });
      return;
    }
    setRecords((prev) => [data as unknown as ArchivedRecordItem, ...prev]);
    await supabase.from("audit_logs").insert({
      actor_name: user.fullName,
      actor_role: ROLE_LABELS[user.role],
      category: "Arxiv",
      action: `${b.booking_code} arxivga olindi (snapshot bilan)`,
      details: summary,
    });
    setFeedback({
      type: "success",
      text: `${b.booking_code} arxivga muvaffaqiyatli o'tkazildi.`,
    });
  };

  /**
   * Qayta tiklash: asl yozuv bazada bo'lsa arxiv belgisi olinadi (bron yana
   * faol ro'yxatlarda ko'rinadi); asl yozuv o'chirilgan bo'lsa snapshotdan qayta yoziladi.
   */
  const handleRestoreRecord = async (record: ArchivedRecordItem) => {
    setFeedback(null);
    if (record.source_table === "bookings" && record.source_id) {
      const { data: existing } = await supabase
        .from("bookings")
        .select("id")
        .eq("id", record.source_id)
        .maybeSingle();

      if (!existing) {
        const snap = (record.snapshot ?? {}) as { booking?: Record<string, unknown> };
        if (!snap.booking) {
          setFeedback({
            type: "error",
            text: "Asl bron topilmadi va arxivda snapshot yo'q: tiklab bo'lmaydi.",
          });
          return false;
        }
        const row: Record<string, unknown> = {};
        for (const col of BOOKING_RESTORE_COLUMNS) {
          if (col in snap.booking) row[col] = snap.booking[col];
        }
        const { error: insErr } = await supabase
          .from("bookings")
          .insert(row as never);
        if (insErr) {
          setFeedback({
            type: "error",
            text: "Bronni snapshotdan tiklashda xatolik (xona bandligi yoki bog'liq yozuvlar yo'qligi).",
          });
          return false;
        }
      }
    }

    const restoredAt = new Date().toISOString();
    const { error } = await supabase
      .from("archived_records")
      .update({ restored_at: restoredAt, restored_by: user.fullName })
      .eq("id", record.id);
    if (error) {
      setFeedback({ type: "error", text: "Arxiv yozuvini yangilab bo'lmadi." });
      return false;
    }
    setRecords((prev) =>
      prev.map((r) =>
        r.id === record.id
          ? { ...r, restored_at: restoredAt, restored_by: user.fullName }
          : r
      )
    );
    await supabase.from("audit_logs").insert({
      actor_name: user.fullName,
      actor_role: ROLE_LABELS[user.role],
      category: "Arxiv",
      action: `Arxivdan qayta tiklandi: ${record.entity_code}`,
      details: record.summary,
    });
    setFeedback({
      type: "success",
      text: `${record.entity_code} arxivdan qayta tiklandi.`,
    });
    return true;
  };

  const runConfirmedAction = async () => {
    if (!confirmAction) return;
    setConfirmBusy(true);
    try {
      if (confirmAction.kind === "restore") {
        await handleRestoreRecord(confirmAction.record);
      } else {
        await handleDeleteRecord(confirmAction.record);
      }
      setConfirmAction(null);
      await loadData();
    } finally {
      setConfirmBusy(false);
    }
  };

  const handleManualArchive = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const code = manualCode.trim().toUpperCase().slice(0, 24);
    const summary = limitNoteLength(manualSummary.trim(), 300);

    if (code.length < 2 || summary.length < 5) {
      setFeedback({
        type: "error",
        text: "Yozuv kodi va qisqa mazmuni (kamida 5 belgi) kiritilishi shart.",
      });
      return;
    }

    setSubmittingManual(true);
    try {
      const { data, error } = await supabase
        .from("archived_records")
        .insert({
          entity_type: manualType,
          entity_code: code,
          summary,
          archived_by: user.fullName,
        })
        .select("*")
        .single();

      if (error || !data) {
        setFeedback({
          type: "error",
          text: "Arxivga qo'shishda xatolik yuz berdi.",
        });
        return;
      }

      setRecords((prev) => [data as ArchivedRecordItem, ...prev]);
      setManualCode("");
      setManualSummary("");
      await supabase.from("audit_logs").insert({
        actor_name: user.fullName,
        actor_role: ROLE_LABELS[user.role],
        category: "Arxiv",
        action: `Arxiv yozuvi qo'shildi: ${code}`,
        details: summary,
      });
      setFeedback({
        type: "success",
        text: `${code} arxiv ro'yxatiga qo'shildi.`,
      });
    } finally {
      setSubmittingManual(false);
    }
  };

  const handleDeleteRecord = async (record: ArchivedRecordItem) => {
    const { error } = await supabase
      .from("archived_records")
      .delete()
      .eq("id", record.id);
    if (!error) {
      setRecords((prev) => prev.filter((r) => r.id !== record.id));
      await supabase.from("audit_logs").insert({
        actor_name: user.fullName,
        actor_role: ROLE_LABELS[user.role],
        category: "Arxiv",
        action: `Arxiv yozuvi o'chirildi: ${record.entity_code}`,
        details: record.summary,
      });
    }
  };

  const handlePurgeAll = async () => {
    if (purgeConfirmText.trim().toUpperCase() !== "TOZALASH") return;
    setPurging(true);
    try {
      const count = records.length;
      const { error } = await supabase
        .from("archived_records")
        .delete()
        .neq("id", "00000000-0000-0000-0000-000000000000");

      if (!error) {
        setRecords([]);
        setPurgeOpen(false);
        setPurgeConfirmText("");
        await supabase.from("audit_logs").insert({
          actor_name: user.fullName,
          actor_role: ROLE_LABELS[user.role],
          category: "Arxiv",
          action: "Arxiv butunlay tozalandi",
          details: `Jami ${count} ta yozuv o'chirildi`,
        });
        setFeedback({
          type: "success",
          text: `Arxivdan ${count} ta yozuv butunlay tozalandi.`,
        });
      }
    } finally {
      setPurging(false);
    }
  };

  if (!ready) {
    return (
      <AppShell title="Arxiv va Tozalash Boshqaruvi">
        <div
          className="pms-panel p-6 text-[12.5px]"
          style={{ color: "var(--text-3)" }}
        >
          Sessiya tekshirilmoqda...
        </div>
      </AppShell>
    );
  }

  if (!isAdmin) {
    return (
      <AppShell title="Arxiv va Tozalash Boshqaruvi">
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
              Arxiv yozuvlarini ko&apos;rish va butunlay tozalash faqat
              Administrator (Hotel Egasi) vakolatida.
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Arxiv va Tozalash Boshqaruvi"
      searchPlaceholder="Arxiv kodi, mazmuni..."
      onSearchChange={setSearchQuery}
    >
      <div className="flex flex-col gap-4">
        {/* KPI Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 [&>*:last-child]:sm:col-span-2 lg:[&>*:last-child]:col-span-1 gap-3">
          <KpiCard
            label="Jami Arxiv Yozuvlari"
            value={records.length}
            sub="Tizimda saqlangan"
          />
          <KpiCard
            label="Arxivlangan Bronlar"
            value={records.filter((r) => r.entity_type === "bron").length}
            dot="band"
          />
          <KpiCard
            label="Tozalash & Zararlar"
            value={records.filter((r) => r.entity_type === "tozalash").length}
            dot="info"
          />
          <KpiCard
            label="Maosh & Kassa"
            value={
              records.filter(
                (r) => r.entity_type === "maosh" || r.entity_type === "tolov"
              ).length
            }
            dot="success"
          />
          <KpiCard
            label="Tozalash Vakolati"
            value="Faqat Admin"
            dot="danger"
            sub={`${availableCandidates.length} ta tayyor bron`}
          />
        </section>

        {feedback && (
          <div
            className="text-[11.5px] px-3.5 py-2 rounded-[7px] border"
            style={{
              background:
                feedback.type === "error"
                  ? "var(--danger-tint)"
                  : "var(--success-tint)",
              borderColor:
                feedback.type === "error" ? "var(--danger)" : "var(--success)",
              color:
                feedback.type === "error"
                  ? "var(--danger-text)"
                  : "var(--success-text)",
            }}
          >
            {feedback.text}
          </div>
        )}

        {loading ? (
          <div
            className="pms-panel p-8 text-center text-[12px]"
            style={{ color: "var(--text-3)" }}
          >
            Arxiv ma&apos;lumotlari yuklanmoqda...
          </div>
        ) : (
          <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => setArchiveDrawer(true)}
                className="btn-primary-gradient self-end py-2 px-4 rounded-[6px] text-[12px] font-semibold cursor-pointer transition-all active:scale-[0.98]"
              >
                Arxiv amallari
              </button>
            {/* Left: Archived Records Table */}
            <div className="pms-panel p-4 flex flex-col gap-3">
              <div
                className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b"
                style={{ borderColor: "var(--border-1)" }}
              >
                <div>
                  <h2
                    className="text-[14px] font-bold"
                    style={{ color: "var(--text-0)" }}
                  >
                    Arxivlangan Yozuvlar Reestri
                  </h2>
                  <p
                    className="text-[11px] mt-0.5"
                    style={{ color: "var(--text-3)" }}
                  >
                    Yakunlangan bronlar, nazorat va moliyaviy arxiv qaydlari
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { key: "barchasi", label: "Barchasi" },
                      { key: "bron", label: "Bron" },
                      { key: "tozalash", label: "Tozalash" },
                      { key: "maosh", label: "Maosh" },
                      { key: "tolov", label: "To'lov" },
                    ] as const
                  ).map((tab) => {
                    const active = typeFilter === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setTypeFilter(tab.key)}
                        className="px-2.5 py-1 rounded-[6px] text-[10.5px] border cursor-pointer"
                        style={{
                          background: active
                            ? "var(--primary-subtle)"
                            : "var(--bg-control)",
                          borderColor: active
                            ? "var(--primary-border)"
                            : "var(--border-1)",
                          color: active ? "var(--text-0)" : "var(--text-2)",
                          fontWeight: active ? 600 : 500,
                        }}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setShowRestored((v) => !v)}
                    aria-pressed={showRestored}
                    className="px-2.5 py-1 rounded-[6px] text-[10.5px] border cursor-pointer"
                    style={{
                      background: showRestored
                        ? "var(--primary-subtle)"
                        : "var(--bg-control)",
                      borderColor: showRestored
                        ? "var(--primary-border)"
                        : "var(--border-1)",
                      color: showRestored ? "var(--text-0)" : "var(--text-2)",
                    }}
                  >
                    Tiklanganlar ham
                  </button>
                </div>
              </div>

              {visibleRecords.length === 0 ? (
                <div
                  className="py-12 text-center text-[12px] rounded-[8px] border"
                  style={{
                    background: "var(--bg-card-inner)",
                    borderColor: "var(--border-1)",
                    color: "var(--text-3)",
                  }}
                >
                  Hozircha arxivlangan yozuvlar mavjud emas. O&apos;ng paneldan
                  yakunlangan yozuvlarni arxivga o&apos;tkazishingiz mumkin.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-[11.5px]">
                    <thead>
                      <tr
                        style={{
                          background: "var(--bg-table-head)",
                          borderBottom: "1px solid var(--border-1)",
                        }}
                      >
                        {[
                          "Kod",
                          "Turi",
                          "Mazmuni",
                          "Arxivlagan",
                          "Sana",
                          "Harakat",
                        ].map((h) => (
                          <th
                            key={h}
                            className="text-left py-2.5 px-3 text-[10px] font-semibold uppercase tracking-[0.06em]"
                            style={{ color: "var(--text-3)" }}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {visibleRecords.map((rec) => {
                        const meta = TYPE_META[rec.entity_type] ?? {
                          label: rec.entity_type,
                          tone: "bosh" as DotTone,
                        };
                        return (
                          <tr
                            key={rec.id}
                            style={{ borderBottom: "1px solid var(--border-1)" }}
                          >
                            <td
                              className="py-2.5 px-3 font-bold whitespace-nowrap"
                              style={{
                                fontFamily: "var(--font-mono), monospace",
                                color: "var(--text-0)",
                              }}
                            >
                              {rec.entity_code}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <StatusPill label={meta.label} tone={meta.tone} />
                            </td>
                            <td
                              className="py-2.5 px-3"
                              style={{ color: "var(--text-1)" }}
                            >
                              {rec.summary}
                            </td>
                            <td
                              className="py-2.5 px-3 whitespace-nowrap"
                              style={{ color: "var(--text-2)" }}
                            >
                              {rec.archived_by}
                            </td>
                            <td
                              className="py-2.5 px-3 whitespace-nowrap"
                              style={{ color: "var(--text-3)" }}
                            >
                              {formatUzDate(rec.created_at)}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              {rec.restored_at ? (
                                <StatusPill label="Tiklangan" tone="success" compact />
                              ) : (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmAction({ kind: "restore", record: rec })
                                    }
                                    className="px-2 py-1 rounded-[5px] border text-[10.5px] cursor-pointer flex items-center gap-1"
                                    style={{
                                      background: "var(--bg-control)",
                                      borderColor: "var(--border-1)",
                                      color: "var(--text-1)",
                                    }}
                                  >
                                    <RotateCcw size={11} />
                                    <span>Tiklash</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmAction({ kind: "delete", record: rec })
                                    }
                                    className="px-2 py-1 rounded-[5px] border text-[10.5px] cursor-pointer"
                                    style={{
                                      background: "var(--bg-control)",
                                      borderColor: "var(--border-1)",
                                      color: "var(--danger-text)",
                                    }}
                                  >
                                    O&apos;chirish
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Right: Archive Actions + Purge Control */}
            <SlideOverDrawer
                open={archiveDrawer && !purgeOpen}
                onClose={() => setArchiveDrawer(false)}
                title="Arxiv amallari"
                width="md"
              >
                {feedback && (
                  <div
                    role="status"
                    className="text-[11.5px] px-3 py-2 rounded-[6px] border"
                    style={{
                      background: feedback.type === "error" ? "var(--danger-tint)" : "var(--success-tint)",
                      borderColor: feedback.type === "error" ? "var(--danger-line)" : "var(--success-line)",
                      color: feedback.type === "error" ? "var(--danger-text)" : "var(--success-text)",
                    }}
                  >
                    {feedback.text}
                  </div>
                )}
                <div className="flex flex-col gap-4">
              {/* Ready to archive candidates */}
              <div className="pms-panel p-4 flex flex-col gap-3">
                <div
                  className="pb-2 border-b flex items-center justify-between"
                  style={{ borderColor: "var(--border-1)" }}
                >
                  <div className="flex items-center gap-2">
                    <Archive size={15} style={{ color: "var(--primary)" }} />
                    <h3
                      className="text-[13.5px] font-bold"
                      style={{ color: "var(--text-0)" }}
                    >
                      Arxivlashga Tayyor Bronlar
                    </h3>
                  </div>
                  <StatusPill
                    label={`${availableCandidates.length} ta`}
                    tone="info"
                  />
                </div>

                {availableCandidates.length === 0 ? (
                  <div
                    className="text-[11px] py-3 text-center"
                    style={{ color: "var(--text-3)" }}
                  >
                    Yakunlangan yoki bekor qilingan yangi bronlar topilmadi.
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5 max-h-[180px] overflow-y-auto">
                    {availableCandidates.map((b) => (
                      <div
                        key={b.id}
                        className="p-2.5 rounded-[6px] border flex items-center justify-between gap-2 transition-all hover:-translate-y-0.5 hover:shadow-md"
                        style={{
                          background: "var(--bg-card-inner)",
                          borderColor: "var(--border-1)",
                        }}
                      >
                        <div className="min-w-0">
                          <div
                            className="text-[11.5px] font-semibold truncate"
                            style={{ color: "var(--text-0)" }}
                          >
                            {b.booking_code} · {b.guests?.full_name ?? "Mehmon"}
                          </div>
                          <div
                            className="text-[10px]"
                            style={{ color: "var(--text-3)" }}
                          >
                            {b.rooms?.room_number ?? "?"}-xona ·{" "}
                            {formatSom(b.total_amount)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleArchiveBooking(b)}
                          className="px-2.5 py-1 rounded-[5px] border text-[10.5px] font-semibold shrink-0 cursor-pointer"
                          style={{
                            background: "var(--primary-subtle)",
                            borderColor: "var(--primary-border)",
                            color: "var(--text-0)",
                          }}
                        >
                          Arxivlash
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Manual Archive Entry */}
              <form
                onSubmit={handleManualArchive}
                className="pms-panel p-4 flex flex-col gap-2.5"
              >
                <h3
                  className="text-[13.5px] font-bold pb-2 border-b"
                  style={{
                    borderColor: "var(--border-1)",
                    color: "var(--text-0)",
                  }}
                >
                  Qo&apos;lda Arxiv Yozuvi Kiritish
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <CustomSelect
                    ariaLabel="Arxiv yozuvi turi"
                    value={manualType}
                    onChange={setManualType}
                    options={[
                      { value: "bron", label: "Bron" },
                      { value: "tozalash", label: "Tozalash" },
                      { value: "maosh", label: "Maosh" },
                      { value: "tolov", label: "To'lov" },
                      { value: "boshqa", label: "Boshqa" },
                    ]}
                  />
                  <input
                    type="text"
                    maxLength={24}
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value)}
                    placeholder="Kod (ARX-001)"
                    className="pms-input"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex justify-between text-[10px]">
                    <span style={{ color: "var(--text-3)" }}>
                      Qisqa mazmuni
                    </span>
                    <span style={{ color: "var(--text-3)" }}>
                      {manualSummary.length} / 300
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    maxLength={300}
                    value={manualSummary}
                    onChange={(e) =>
                      setManualSummary(limitNoteLength(e.target.value, 300))
                    }
                    placeholder="Arxivlanayotgan hujjat yoki yozuv tavsifi..."
                    className="pms-input w-full resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingManual}
                  className="btn-primary-gradient py-2 px-3 rounded-[6px] text-[11.5px] font-semibold cursor-pointer disabled:opacity-60"
                >
                  {submittingManual ? "Saqlanmoqda..." : "Arxivga Qo'shish"}
                </button>
              </form>

              {/* Purge Control (Admin Only) */}
              <div
                className="pms-panel p-4 flex flex-col gap-2.5"
                style={{ borderLeft: "3px solid var(--danger)" }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className="text-[13px] font-bold"
                    style={{ color: "var(--danger-text)" }}
                  >
                    Arxivni Butunlay Tozalash
                  </span>
                  <StatusPill label="Admin Vakolati" tone="danger" />
                </div>
                <p
                  className="text-[11px] leading-relaxed"
                  style={{ color: "var(--text-2)" }}
                >
                  Bu amal arxiv jadvalidagi barcha yozuvlarni butunlay o&apos;chirib
                  yuboradi va tizim nazorat jurnalida qayd etiladi.
                </p>
                <button
                  type="button"
                  disabled={records.length === 0}
                  onClick={() => setPurgeOpen(true)}
                  className="py-2 px-3 rounded-[6px] border text-[11.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  style={{
                    background: "var(--danger-tint)",
                    borderColor: "var(--danger)",
                    color: "var(--danger-text)",
                  }}
                >
                  <Trash2 size={13} />
                  <span>Arxivni Butunlay Tozalash ({records.length})</span>
                </button>
              </div>
            </div>
              </SlideOverDrawer>

          </div>
        )}
      </div>

      {/* Restore / Delete confirmation modal */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: "var(--bg-scrim)" }}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="pms-panel w-full max-w-[440px] max-h-[90vh] overflow-y-auto p-4 sm:p-5 flex flex-col gap-3"
            style={{
              borderColor:
                confirmAction.kind === "delete" ? "var(--danger)" : "var(--primary-border)",
            }}
          >
            <h3
              className="text-[15px] font-bold"
              style={{
                color:
                  confirmAction.kind === "delete" ? "var(--danger-text)" : "var(--text-0)",
              }}
            >
              {confirmAction.kind === "restore"
                ? "Arxivdan qayta tiklashni tasdiqlang"
                : "Arxiv yozuvini o'chirishni tasdiqlang"}
            </h3>
            <p className="text-[12px]" style={{ color: "var(--text-2)" }}>
              <strong>{confirmAction.record.entity_code}</strong> ·{" "}
              {confirmAction.record.summary}
            </p>
            <p className="text-[11.5px]" style={{ color: "var(--text-3)" }}>
              {confirmAction.kind === "restore"
                ? confirmAction.record.snapshot
                  ? "Yozuv faol ro'yxatlarga qaytadi. Asl bron o'chirilgan bo'lsa, u saqlangan snapshotdan qayta yaratiladi."
                  : "Yozuv faol ro'yxatlarga qaytadi (bu eski yozuvda snapshot yo'q)."
                : "Arxiv yozuvi va undagi snapshot qaytarib bo'lmaydigan tarzda o'chiriladi."}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-3 py-1.5 rounded-[6px] border text-[11.5px] cursor-pointer"
                style={{
                  background: "var(--bg-control)",
                  borderColor: "var(--border-1)",
                  color: "var(--text-2)",
                }}
              >
                Bekor qilish
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={runConfirmedAction}
                className="px-3.5 py-1.5 rounded-[6px] border text-[11.5px] font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                style={{
                  background:
                    confirmAction.kind === "delete" ? "var(--danger)" : "var(--primary)",
                  borderColor:
                    confirmAction.kind === "delete" ? "var(--danger)" : "var(--primary)",
                  color: "var(--btn-primary-text)",
                }}
              >
                {confirmBusy
                  ? "Bajarilmoqda..."
                  : confirmAction.kind === "restore"
                  ? "Qayta tiklash"
                  : "O'chirish"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {purgeOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: "var(--bg-scrim)" }}
        >
          <div
            className="pms-panel w-full max-w-[440px] max-h-[90vh] overflow-y-auto p-4 sm:p-5 flex flex-col gap-3"
            style={{ borderColor: "var(--danger)" }}
          >
            <h3
              className="text-[15px] font-bold"
              style={{ color: "var(--danger-text)" }}
            >
              Arxivni Butunlay Tozalashni Tasdiqlang
            </h3>
            <p className="text-[12px]" style={{ color: "var(--text-2)" }}>
              Jami <strong>{records.length}</strong> ta arxiv yozuvi qaytarib
              bo&apos;lmaydigan tarzda o&apos;chiriladi. Davom etish uchun pastga{" "}
              <strong>TOZALASH</strong> so&apos;zini kiriting.
            </p>
            <input
              type="text"
              value={purgeConfirmText}
              onChange={(e) => setPurgeConfirmText(e.target.value)}
              placeholder="TOZALASH"
              className="pms-input w-full"
            />
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setPurgeOpen(false);
                  setPurgeConfirmText("");
                }}
                className="px-3 py-1.5 rounded-[6px] border text-[11.5px] cursor-pointer"
                style={{
                  background: "var(--bg-control)",
                  borderColor: "var(--border-1)",
                  color: "var(--text-2)",
                }}
              >
                Bekor qilish
              </button>
              <button
                type="button"
                disabled={
                  purging || purgeConfirmText.trim().toUpperCase() !== "TOZALASH"
                }
                onClick={handlePurgeAll}
                className="px-3.5 py-1.5 rounded-[6px] border text-[11.5px] font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                style={{
                  background: "var(--danger)",
                  borderColor: "var(--danger)",
                  color: "var(--btn-primary-text)",
                }}
              >
                {purging ? "Tozalanmoqda..." : "Butunlay Tozalash"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
