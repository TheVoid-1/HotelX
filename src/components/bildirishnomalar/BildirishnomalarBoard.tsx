"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Bell,
  CheckCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  RotateCcw,
} from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import { useActiveRole } from "@/components/shell/RoleContext";
import { KpiCard } from "@/components/ui/KpiCard";
import { CustomSelect, type SelectOption } from "@/components/ui/CustomSelect";
import { StatusPill, type DotTone } from "@/components/ui/StatusPill";
import { supabase } from "@/lib/supabase/client";
import {
  ROLE_LABELS,
  type NotificationItem,
  type NotificationPriority,
} from "@/types/pms";

const CATEGORY_LABELS: Record<string, string> = {
  veb_bron: "Veb-bron va so'rovlar",
  xizmat: "Xizmat so'rovlari",
  moliya: "Moliya va qarz",
  tozalash: "Tozalash va zarar",
  maosh: "Maosh va xodimlar",
  xavfsizlik: "Xavfsizlik va parol",
  tizim: "Tizim",
};

const CATEGORY_TONES: Record<string, DotTone> = {
  veb_bron: "band",
  xizmat: "info",
  moliya: "success",
  tozalash: "warning",
  maosh: "vip",
  xavfsizlik: "danger",
  tizim: "bosh",
};

const PRIORITY_META: Record<
  NotificationPriority,
  { label: string; tone: DotTone; dotColor: string }
> = {
  shoshilinch: {
    label: "Shoshilinch",
    tone: "danger",
    dotColor: "var(--danger)",
  },
  muhim: {
    label: "Muhim",
    tone: "warning",
    dotColor: "var(--warning)",
  },
  oddiy: {
    label: "Oddiy",
    tone: "bosh",
    dotColor: "var(--text-3)",
  },
};

const STATUS_OPTIONS: SelectOption[] = [
  { value: "all", label: "Holat: Barchasi" },
  { value: "unread", label: "O'qilmagan" },
  { value: "unresolved", label: "Hal qilinmagan" },
  { value: "resolved", label: "Hal qilingan" },
];

const CATEGORY_OPTIONS: SelectOption[] = [
  { value: "all", label: "Toifa: Barchasi" },
  { value: "veb_bron", label: "Veb-bron va so'rovlar" },
  { value: "xizmat", label: "Xizmat so'rovlari" },
  { value: "moliya", label: "Moliya va qarz" },
  { value: "tozalash", label: "Tozalash va zarar" },
  { value: "maosh", label: "Maosh va xodimlar" },
  { value: "xavfsizlik", label: "Xavfsizlik va parol" },
  { value: "tizim", label: "Tizim" },
];

const PRIORITY_OPTIONS: SelectOption[] = [
  { value: "all", label: "Muhimlik: Barchasi" },
  { value: "shoshilinch", label: "Shoshilinch" },
  { value: "muhim", label: "Muhim" },
  { value: "oddiy", label: "Oddiy" },
];

const ADMIN_ROLE_OPTIONS: SelectOption[] = [
  { value: "all_roles", label: "Rol: Barcha rollar" },
  { value: "all", label: "Umumiy (barchaga)" },
  { value: "administrator", label: "Administrator" },
  { value: "resepsionist", label: "Resepsionist" },
  { value: "xona_xizmatchisi", label: "Xona Xizmatchisi" },
  { value: "xizmat_xodimi", label: "Xizmat Xodimi" },
];

function formatDateTimeDot(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "--.--.---- --:--";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${dd}.${mm}.${yyyy} ${hh}:${min}`;
}

export function BildirishnomalarBoard() {
  const { user, ready } = useActiveRole();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [adminRoleFilter, setAdminRoleFilter] = useState("all_roles");

  const loadNotifications = useCallback(async () => {
    setErrorMsg(null);
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);

    if (error) {
      setErrorMsg("Bildirishnomalarni yuklashda xatolik yuz berdi.");
    } else if (data) {
      setNotifications(data as NotificationItem[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!ready) return;
    void loadNotifications();

    const channel = supabase
      .channel("notifications-board-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications" },
        () => {
          void loadNotifications();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [loadNotifications, ready]);

  const roleAccessibleNotifications = useMemo(() => {
    return notifications.filter((n) => {
      if (user.role === "administrator") {
        if (adminRoleFilter === "all_roles") return true;
        return n.target_role === adminRoleFilter;
      }
      return n.target_role === "all" || n.target_role === user.role;
    });
  }, [notifications, user.role, adminRoleFilter]);

  const kpis = useMemo(() => {
    const todayStr = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Tashkent",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    let unread = 0;
    let unresolvedImportant = 0;
    let todayCount = 0;
    let resolvedCount = 0;

    for (const n of roleAccessibleNotifications) {
      if (!n.is_read) unread += 1;
      if (
        !n.is_resolved &&
        (n.priority === "shoshilinch" || n.priority === "muhim")
      ) {
        unresolvedImportant += 1;
      }
      if (n.created_at.slice(0, 10) === todayStr) todayCount += 1;
      if (n.is_resolved) resolvedCount += 1;
    }

    return { unread, unresolvedImportant, todayCount, resolvedCount };
  }, [roleAccessibleNotifications]);

  const filteredNotifications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return roleAccessibleNotifications.filter((n) => {
      if (statusFilter === "unread" && n.is_read) return false;
      if (statusFilter === "unresolved" && n.is_resolved) return false;
      if (statusFilter === "resolved" && !n.is_resolved) return false;

      if (categoryFilter !== "all" && n.category !== categoryFilter) {
        return false;
      }
      if (priorityFilter !== "all" && n.priority !== priorityFilter) {
        return false;
      }

      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.message.toLowerCase().includes(q)
      );
    });
  }, [
    roleAccessibleNotifications,
    statusFilter,
    categoryFilter,
    priorityFilter,
    searchQuery,
  ]);

  const toggleRead = async (item: NotificationItem) => {
    const nextRead = !item.is_read;
    setBusyId(item.id);
    setNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, is_read: nextRead } : n))
    );
    const { error } = await supabase
      .from("notifications")
      .update({ is_read: nextRead })
      .eq("id", item.id);
    if (error) {
      setNotifications((prev) =>
        prev.map((n) =>
          n.id === item.id ? { ...n, is_read: item.is_read } : n
        )
      );
      setErrorMsg("O'qilganlik holatini yangilashda xatolik yuz berdi.");
    }
    setBusyId(null);
  };

  const toggleResolved = async (item: NotificationItem) => {
    const nextResolved = !item.is_resolved;
    const resolvedAt = nextResolved ? new Date().toISOString() : null;
    const resolvedBy = nextResolved ? user.fullName : null;

    setBusyId(item.id);
    setNotifications((prev) =>
      prev.map((n) =>
        n.id === item.id
          ? {
              ...n,
              is_resolved: nextResolved,
              resolved_at: resolvedAt,
              resolved_by: resolvedBy,
            }
          : n
      )
    );

    const { error } = await supabase
      .from("notifications")
      .update({
        is_resolved: nextResolved,
        resolved_at: resolvedAt,
        resolved_by: resolvedBy,
      })
      .eq("id", item.id);

    if (error) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? item : n))
      );
      setErrorMsg("Hal qilinganlik holatini yangilashda xatolik yuz berdi.");
    }
    setBusyId(null);
  };

  const markAllRead = async () => {
    const unreadIds = roleAccessibleNotifications
      .filter((n) => !n.is_read)
      .map((n) => n.id);
    if (unreadIds.length === 0) return;

    setBulkBusy(true);
    setNotifications((prev) =>
      prev.map((n) =>
        unreadIds.includes(n.id) ? { ...n, is_read: true } : n
      )
    );

    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .in("id", unreadIds);

    if (error) {
      setErrorMsg("Barchasini o'qilgan deb belgilashda xatolik yuz berdi.");
      await loadNotifications();
    }
    setBulkBusy(false);
  };

  const unreadVisibleCount = roleAccessibleNotifications.filter(
    (n) => !n.is_read
  ).length;

  return (
    <AppShell
      title="Bildirishnomalar Markazi"
      searchPlaceholder="Sarlavha yoki matn bo'yicha qidirish..."
      onSearchChange={setSearchQuery}
    >
      <div className="flex flex-col gap-4">
        {/* Top KPI Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiCard
            label="O'qilmaganlar"
            value={kpis.unread}
            dot="info"
            sub="Ko'rib chiqilmagan xabarlar"
          />
          <KpiCard
            label="Hal qilinmagan muhimlar"
            value={kpis.unresolvedImportant}
            dot="danger"
            sub="Shoshilinch va muhim vazifalar"
          />
          <KpiCard
            label="Bugungi xabarlar"
            value={kpis.todayCount}
            dot="band"
            sub="Bugun kelib tushgan"
          />
          <KpiCard
            label="Hal qilinganlar"
            value={kpis.resolvedCount}
            dot="success"
            sub="Yakunlangan bildirishnomalar"
          />
        </section>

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

        {/* Filter & Bulk Action Panel */}
        <div className="pms-panel p-4 sm:p-5 flex flex-col gap-3">
          <div
            className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b"
            style={{ borderColor: "var(--border-1)" }}
          >
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
              <CustomSelect
                variant="pms"
                options={STATUS_OPTIONS}
                value={statusFilter}
                onChange={setStatusFilter}
                className="w-full sm:w-[175px]"
                ariaLabel="Holat bo'yicha filtrlash"
              />
              <CustomSelect
                variant="pms"
                options={CATEGORY_OPTIONS}
                value={categoryFilter}
                onChange={setCategoryFilter}
                className="w-full sm:w-[205px]"
                ariaLabel="Toifa bo'yicha filtrlash"
              />
              <CustomSelect
                variant="pms"
                options={PRIORITY_OPTIONS}
                value={priorityFilter}
                onChange={setPriorityFilter}
                className="w-full sm:w-[180px]"
                ariaLabel="Muhimlik bo'yicha filtrlash"
              />
              {user.role === "administrator" && (
                <CustomSelect
                  variant="pms"
                  options={ADMIN_ROLE_OPTIONS}
                  value={adminRoleFilter}
                  onChange={setAdminRoleFilter}
                  className="w-full sm:w-[185px]"
                  ariaLabel="Rol bo'yicha filtrlash"
                />
              )}
            </div>

            <button
              type="button"
              onClick={markAllRead}
              disabled={bulkBusy || unreadVisibleCount === 0}
              className="h-9 px-3.5 rounded-[8px] border text-[12px] font-medium flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
              style={{
                background: "var(--bg-control)",
                borderColor: "var(--border-1)",
                color: "var(--text-0)",
              }}
            >
              <CheckCheck size={14} style={{ color: "var(--primary)" }} />
              <span>Barchasini o&apos;qilgan deb belgilash</span>
            </button>
          </div>

          {/* Notifications List */}
          {loading ? (
            <div
              className="py-12 text-center text-[12.5px]"
              style={{ color: "var(--text-3)" }}
            >
              Bildirishnomalar yuklanmoqda...
            </div>
          ) : filteredNotifications.length === 0 ? (
            <div className="py-12 flex flex-col items-center justify-center text-center gap-2">
              <Bell size={24} style={{ color: "var(--text-3)" }} />
              <div
                className="text-[13px] font-medium"
                style={{ color: "var(--text-1)" }}
              >
                Bildirishnomalar topilmadi
              </div>
              <p className="text-[11.5px]" style={{ color: "var(--text-3)" }}>
                Tanlangan filtrlar bo&apos;yicha hech qanday xabar mavjud emas.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {filteredNotifications.map((n) => {
                const priorityMeta =
                  PRIORITY_META[n.priority] ?? PRIORITY_META.oddiy;
                const categoryLabel =
                  CATEGORY_LABELS[n.category] ?? n.category;
                const categoryTone = CATEGORY_TONES[n.category] ?? "bosh";
                const isBusy = busyId === n.id;

                return (
                  <div
                    key={n.id}
                    className="rounded-[10px] border p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-colors duration-150"
                    style={{
                      background: n.is_read
                        ? "var(--bg-card)"
                        : "var(--bg-card-inner)",
                      borderColor: n.is_read
                        ? "var(--border-1)"
                        : "var(--border-2)",
                      opacity: n.is_resolved ? 0.85 : 1,
                    }}
                  >
                    <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ background: priorityMeta.dotColor }}
                          title={priorityMeta.label}
                        />
                        <StatusPill
                          label={priorityMeta.label}
                          tone={priorityMeta.tone}
                          compact
                        />
                        <StatusPill
                          label={categoryLabel}
                          tone={categoryTone}
                          compact
                        />
                        {!n.is_read ? (
                          <StatusPill label="O'qilmagan" tone="info" compact />
                        ) : (
                          <StatusPill label="O'qilgan" tone="bosh" compact />
                        )}
                        {n.is_resolved ? (
                          <StatusPill
                            label="Hal qilindi"
                            tone="success"
                            compact
                          />
                        ) : (
                          <StatusPill
                            label="Hal qilinmagan"
                            tone="warning"
                            compact
                          />
                        )}
                        <span
                          className="text-[11px] tabular-nums ml-auto sm:ml-1"
                          style={{ color: "var(--text-3)" }}
                        >
                          {formatDateTimeDot(n.created_at)}
                        </span>
                      </div>

                      <div
                        className="text-[13.5px] font-semibold leading-snug"
                        style={{ color: "var(--text-0)" }}
                      >
                        {n.title}
                      </div>

                      <p
                        className="text-[12px] leading-relaxed"
                        style={{ color: "var(--text-2)" }}
                      >
                        {n.message}
                      </p>

                      <div
                        className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] mt-0.5"
                        style={{ color: "var(--text-3)" }}
                      >
                        <span>
                          Manzil:{" "}
                          {n.target_role === "all"
                            ? "Barcha xodimlar"
                            : ROLE_LABELS[
                                n.target_role as keyof typeof ROLE_LABELS
                              ] ?? n.target_role}
                        </span>
                        {n.is_resolved && n.resolved_by && (
                          <span>
                            Hal qildi: {n.resolved_by}
                            {n.resolved_at
                              ? ` (${formatDateTimeDot(n.resolved_at)})`
                              : ""}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void toggleRead(n)}
                        className="h-8 px-2.5 rounded-[7px] border text-[11.5px] font-medium flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                        style={{
                          background: "var(--bg-control)",
                          borderColor: "var(--border-1)",
                          color: "var(--text-1)",
                        }}
                      >
                        {n.is_read ? <EyeOff size={13} /> : <Eye size={13} />}
                        <span>{n.is_read ? "O'qilmagan" : "O'qildi"}</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void toggleResolved(n)}
                        className="h-8 px-2.5 rounded-[7px] border text-[11.5px] font-medium flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                        style={{
                          background: n.is_resolved
                            ? "var(--bg-control)"
                            : "var(--primary-subtle)",
                          borderColor: n.is_resolved
                            ? "var(--border-1)"
                            : "var(--primary-border)",
                          color: n.is_resolved
                            ? "var(--text-1)"
                            : "var(--text-0)",
                        }}
                      >
                        {n.is_resolved ? (
                          <>
                            <RotateCcw size={13} />
                            <span>Qayta ochish</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2
                              size={13}
                              style={{ color: "var(--success)" }}
                            />
                            <span>Hal qilindi</span>
                          </>
                        )}
                      </button>

                      {n.action_url && (
                        <Link
                          href={n.action_url}
                          className="h-8 px-2.5 rounded-[7px] border text-[11.5px] font-medium flex items-center gap-1 transition-colors"
                          style={{
                            background: "var(--bg-surface)",
                            borderColor: "var(--border-2)",
                            color: "var(--primary)",
                          }}
                        >
                          <span>O&apos;tish</span>
                          <ArrowUpRight size={13} />
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
