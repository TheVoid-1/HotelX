"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Lock, ShieldAlert } from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import { useActiveRole } from "@/components/shell/RoleContext";
import { KpiCard } from "@/components/ui/KpiCard";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { StatusPill, type DotTone } from "@/components/ui/StatusPill";
import { supabase } from "@/lib/supabase/client";
import { formatUzDate } from "@/lib/format";
import { ROLE_LABELS, type AuditLogItem } from "@/types/pms";

const CATEGORY_TONE: Record<string, DotTone> = {
  "To'lov": "success",
  Resepsion: "band",
  Bron: "info",
  Tozalash: "warning",
  Xizmatlar: "info",
  Vazifa: "info",
  Maosh: "vip",
};

function toLocalYmd(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return "";
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tashkent",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return fmt.format(d);
}

function formatTimeHm(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "--:--";
  return d.toLocaleTimeString("uz-UZ", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function TarixClient() {
  const { user, ready } = useActiveRole();
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("Barchasi");
  const [roleFilter, setRoleFilter] = useState<string>("Barchasi");
  const [dateWindow, setDateWindow] = useState<"all" | "today" | "7d" | "30d">(
    "all"
  );

  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from("audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(300);

    if (error) {
      setErrorMsg("Nazorat jurnalini yuklashda xatolik yuz berdi.");
    } else if (data) {
      setLogs(data as AuditLogItem[]);
    }
    setLoading(false);
  }, []);

  const hasAccess =
    user.role === "administrator" || user.role === "resepsionist";

  useEffect(() => {
    if (!ready || !hasAccess) return;
    void loadLogs();
  }, [loadLogs, ready, hasAccess]);

  const visibleLogs = useMemo(() => {
    if (user.role === "administrator") return logs;
    // Resepsionist boshqa xodimlarning maosh/sozlamalar maxfiy loglarini ko'rmaydi
    return logs.filter(
      (l) => l.category !== "Maosh" && l.category.toLowerCase() !== "sozlamalar"
    );
  }, [logs, user.role]);

  const categories = useMemo(() => {
    const set = new Set<string>(visibleLogs.map((l) => l.category));
    return ["Barchasi", ...Array.from(set)];
  }, [visibleLogs]);

  const actorRoles = useMemo(() => {
    const set = new Set<string>(visibleLogs.map((l) => l.actor_role));
    return ["Barchasi", ...Array.from(set)];
  }, [visibleLogs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const now = Date.now();
    const todayStr = toLocalYmd(new Date());

    return visibleLogs.filter((log) => {
      if (categoryFilter !== "Barchasi" && log.category !== categoryFilter) {
        return false;
      }
      if (roleFilter !== "Barchasi" && log.actor_role !== roleFilter) {
        return false;
      }
      if (dateWindow !== "all") {
        const logTime = new Date(log.created_at).getTime();
        if (dateWindow === "today") {
          if (toLocalYmd(log.created_at) !== todayStr) return false;
        } else if (dateWindow === "7d") {
          if (now - logTime > 7 * 24 * 60 * 60 * 1000) return false;
        } else if (dateWindow === "30d") {
          if (now - logTime > 30 * 24 * 60 * 60 * 1000) return false;
        }
      }
      if (!q) return true;
      return (
        log.actor_name.toLowerCase().includes(q) ||
        log.actor_role.toLowerCase().includes(q) ||
        log.category.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q) ||
        (log.details ?? "").toLowerCase().includes(q)
      );
    });
  }, [visibleLogs, categoryFilter, roleFilter, dateWindow, searchQuery]);

  const kpis = useMemo(() => {
    const total = visibleLogs.length;
    const payments = visibleLogs.filter((l) => l.category === "To'lov").length;
    const bookings = visibleLogs.filter(
      (l) => l.category === "Bron" || l.category === "Resepsion"
    ).length;
    const ops = visibleLogs.filter(
      (l) =>
        l.category === "Tozalash" ||
        l.category === "Xizmatlar" ||
        l.category === "Vazifa"
    ).length;
    return { total, payments, bookings, ops };
  }, [visibleLogs]);

  const exportExcel = async () => {
    const { exportToXlsx } = await import("@/lib/excelExport");
    const headers = [
      "Sana",
      "Vaqt",
      "Xodim",
      "Lavozim",
      "Bo'lim",
      "Amaliyot",
      "Tafsilotlar",
    ];
    const rows = filteredLogs.map((l) => [
      formatUzDate(l.created_at),
      formatTimeHm(l.created_at),
      l.actor_name,
      l.actor_role,
      l.category,
      l.action,
      l.details ?? "",
    ]);

    exportToXlsx(
      `hotelx-nazorat-jurnali-${new Date().toISOString().slice(0, 10)}.xlsx`,
      [
        {
          name: "Nazorat Jurnali",
          headers,
          rows,
        },
      ]
    );
  };

  return (
    <AppShell
      title="Tizim Tarixi va Nazorat Jurnali"
      searchPlaceholder="Xodim, harakat, xona, bron..."
      onSearchChange={setSearchQuery}
    >
      {!ready ? (
        <div
          className="pms-panel p-6 text-[12.5px]"
          style={{ color: "var(--text-3)" }}
        >
          Sessiya tekshirilmoqda...
        </div>
      ) : !hasAccess ? (
        <div className="pms-panel p-8 flex flex-col items-center justify-center text-center gap-2 max-w-[520px] mx-auto mt-10">
          <ShieldAlert size={28} style={{ color: "var(--warning)" }} />
          <div
            className="text-[15px] font-bold"
            style={{ color: "var(--text-0)" }}
          >
            Tarix bo&apos;limiga kirish cheklangan
          </div>
          <p className="text-[12px]" style={{ color: "var(--text-2)" }}>
            Ushbu jurnal faqat Administrator va Resepsionist rollari uchun ochiq.
            Hozirgi rol: {ROLE_LABELS[user.role]}.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {/* KPIs */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <KpiCard
              label="Jami Nazorat Yozuvlari"
              value={kpis.total}
              sub="O'zgarmas xavfsizlik jurnali"
            />
            <KpiCard
              label="Moliyaviy Amaliyotlar"
              value={kpis.payments}
              dot="success"
              sub="Kassa kirim va chiqimlari"
            />
            <KpiCard
              label="Bron va Qabulxona"
              value={kpis.bookings}
              dot="band"
              sub="Joylashtirish va veb-bronlar"
            />
            <KpiCard
              label="Tozalash va Xizmatlar"
              value={kpis.ops}
              dot="warning"
              sub="Tekshiruv va texnik vazifalar"
            />
          </section>

          {/* Immutability Notice */}
          <div
            className="rounded-[8px] border px-4 py-2.5 flex flex-wrap items-center justify-between gap-2"
            style={{
              background: "var(--bg-card)",
              borderColor: "var(--border-1)",
            }}
          >
            <div className="flex items-center gap-2.5 text-[11.5px]">
              <Lock size={14} style={{ color: "var(--primary)" }} />
              <span style={{ color: "var(--text-1)" }}>
                <strong>O&apos;zgarmas Nazorat Jurnali:</strong> Tizimdagi barcha
                harakatlar avtomatik qayd etiladi; tahrirlash yoki o&apos;chirish
                funksiyasi xavfsizlik sababli bloklangan.
              </span>
            </div>
            <button
              type="button"
              onClick={exportExcel}
              disabled={filteredLogs.length === 0}
              className="px-3 py-1.5 rounded-[6px] border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              style={{
                background: "var(--bg-control)",
                borderColor: "var(--border-1)",
                color: "var(--text-0)",
              }}
            >
              <Download size={13} />
              <span>Excelga yuklash (.xlsx)</span>
            </button>
          </div>

          {errorMsg && (
            <div
              className="px-4 py-2.5 rounded-[8px] border text-[12px]"
              style={{
                background: "var(--danger-tint)",
                borderColor: "var(--danger-line)",
                color: "var(--danger-text)",
              }}
            >
              {errorMsg}
            </div>
          )}

          {/* Table Panel */}
          <div className="pms-panel p-5 flex flex-col gap-3">
            <div
              className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b"
              style={{ borderColor: "var(--border-1)" }}
            >
              <div>
                <h2
                  className="text-[14.5px] font-bold"
                  style={{ color: "var(--text-0)" }}
                >
                  Harakatlar Xronologiyasi
                </h2>
                <p
                  className="text-[11px] mt-0.5"
                  style={{ color: "var(--text-3)" }}
                >
                  Ko&apos;rsatilmoqda: {filteredLogs.length} ta yozuv
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <CustomSelect
                  ariaLabel="Bo'lim bo'yicha filtrlash"
                  value={categoryFilter}
                  onChange={setCategoryFilter}
                  className="min-w-[150px]"
                  triggerClassName="py-1.5 px-2.5 text-[11px]"
                  options={categories.map((c) => ({
                    value: c,
                    label: `Bo'lim: ${c}`,
                  }))}
                />

                <CustomSelect
                  ariaLabel="Rol bo'yicha filtrlash"
                  value={roleFilter}
                  onChange={setRoleFilter}
                  className="min-w-[140px]"
                  triggerClassName="py-1.5 px-2.5 text-[11px]"
                  options={actorRoles.map((r) => ({
                    value: r,
                    label: `Rol: ${r}`,
                  }))}
                />

                <CustomSelect
                  ariaLabel="Sana oralig'i"
                  value={dateWindow}
                  onChange={(val) =>
                    setDateWindow(
                      val as "all" | "today" | "7d" | "30d"
                    )
                  }
                  className="min-w-[140px]"
                  triggerClassName="py-1.5 px-2.5 text-[11px]"
                  options={[
                    { value: "all", label: "Barcha sanalar" },
                    { value: "today", label: "Bugun" },
                    { value: "7d", label: "So'nggi 7 kun" },
                    { value: "30d", label: "So'nggi 30 kun" },
                  ]}
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[11.5px]">
                <thead>
                  <tr>
                    {[
                      "Sana va Vaqt",
                      "Bo'lim",
                      "Mas'ul Xodim",
                      "Lavozim",
                      "Bajarilgan Harakat",
                      "Tafsilotlar",
                    ].map((col) => (
                      <th
                        key={col}
                        className="text-left px-3 py-2.5 text-[10px] font-semibold uppercase tracking-[0.06em] border-b whitespace-nowrap"
                        style={{
                          color: "var(--text-3)",
                          borderColor: "var(--border-1)",
                          background: "var(--bg-table-head)",
                        }}
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-10 text-center text-[12px]"
                        style={{ color: "var(--text-3)" }}
                      >
                        Nazorat yozuvlari yuklanmoqda...
                      </td>
                    </tr>
                  ) : filteredLogs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-10 text-center text-[12px]"
                        style={{ color: "var(--text-3)" }}
                      >
                        Tanlangan mezonlar bo&apos;yicha yozuv topilmadi
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((log) => (
                      <tr
                        key={log.id}
                        className="border-b transition-colors hover:bg-[var(--bg-row-hover)]"
                        style={{ borderColor: "var(--border-1)" }}
                      >
                        <td
                          className="px-3 py-2.5 whitespace-nowrap text-[11px]"
                          style={{
                            color: "var(--text-2)",
                            fontFamily: "var(--font-mono), monospace",
                          }}
                        >
                          {formatUzDate(log.created_at)} ·{" "}
                          {formatTimeHm(log.created_at)}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <StatusPill
                            label={log.category}
                            tone={CATEGORY_TONE[log.category] ?? "bosh"}
                          />
                        </td>
                        <td
                          className="px-3 py-2.5 whitespace-nowrap font-semibold"
                          style={{ color: "var(--text-0)" }}
                        >
                          {log.actor_name}
                        </td>
                        <td
                          className="px-3 py-2.5 whitespace-nowrap"
                          style={{ color: "var(--text-2)" }}
                        >
                          {log.actor_role}
                        </td>
                        <td
                          className="px-3 py-2.5 font-medium"
                          style={{ color: "var(--text-0)" }}
                        >
                          {log.action}
                        </td>
                        <td
                          className="px-3 py-2.5 max-w-[300px] truncate"
                          style={{ color: "var(--text-2)" }}
                          title={log.details ?? ""}
                        >
                          {log.details || "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
