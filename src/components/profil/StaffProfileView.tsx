"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  CalendarDays,
  IdCard,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import { useActiveRole } from "@/components/shell/RoleContext";
import { pmsApi } from "@/lib/pmsApi";
import { currentPeriodMonth } from "@/lib/payroll";
import { ROLE_LABELS } from "@/types/pms";
import type { ProfileResponse } from "./profileTypes";
import { ProfileOverviewTab } from "./ProfileOverviewTab";
import { ProfileAttendanceTab } from "./ProfileAttendanceTab";
import { ProfileFinanceTab } from "./ProfileFinanceTab";
import { ProfileActivityTab } from "./ProfileActivityTab";
import { ProfileSecurityTab } from "./ProfileSecurityTab";

type TabKey = "asosiy" | "davomat" | "moliya" | "faoliyat" | "xavfsizlik";

const TABS: { key: TabKey; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
  { key: "asosiy", label: "Asosiy karta", icon: IdCard },
  { key: "davomat", label: "Davomat", icon: CalendarDays },
  { key: "moliya", label: "Moliya", icon: Wallet },
  { key: "faoliyat", label: "Faoliyat", icon: Activity },
  { key: "xavfsizlik", label: "Xavfsizlik", icon: ShieldCheck },
];

/**
 * Xodim profili (5 bo'lim). `staffId="me"` — o'z profili (/profil);
 * aks holda administrator boshqa xodimni ko'radi (/profil/[id]).
 */
export function StaffProfileView({ staffId }: { staffId: string }) {
  const { user } = useActiveRole();
  const [tab, setTab] = useState<TabKey>("asosiy");
  const [month, setMonth] = useState(() => currentPeriodMonth());
  const [data, setData] = useState<ProfileResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setError(null);
    const res = await pmsApi<ProfileResponse>(`/api/pms/profile/${staffId}?month=${month}`);
    if (res.ok) {
      setData(res.data);
    } else {
      setError(res.error);
    }
    setLoading(false);
  }, [staffId, month]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  const title = data
    ? data.isSelf
      ? "Mening profilim"
      : `Xodim profili · ${data.staff.full_name}`
    : "Xodim profili";

  return (
    <AppShell title={title}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {user.role === "administrator" && staffId !== "me" && (
              <Link
                href="/maoshlar"
                className="w-8 h-8 rounded-[6px] border flex items-center justify-center shrink-0"
                style={{ background: "var(--bg-control)", borderColor: "var(--border-1)", color: "var(--text-1)" }}
                aria-label="Davomat va maoshlarga qaytish"
              >
                <ArrowLeft size={15} />
              </Link>
            )}
            {data && (
              <div className="min-w-0">
                <div className="text-[15px] font-bold truncate" style={{ color: "var(--text-0)" }}>
                  {data.staff.full_name}
                </div>
                <div className="text-[11px]" style={{ color: "var(--text-3)" }}>
                  {ROLE_LABELS[data.staff.role]} · @{data.staff.login}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Profil bo'limlari">
          {TABS.map((t) => {
            const active = tab === t.key;
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.key)}
                className="px-3.5 py-2 rounded-[7px] text-[12px] font-semibold border flex items-center gap-2 cursor-pointer"
                style={{
                  background: active ? "var(--primary-subtle)" : "var(--bg-surface)",
                  borderColor: active ? "var(--primary-border)" : "var(--border-1)",
                  color: active ? "var(--text-0)" : "var(--text-2)",
                }}
              >
                <Icon size={14} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {loading && !data ? (
          <div className="pms-panel p-8 text-center text-[12px]" style={{ color: "var(--text-3)" }}>
            Profil yuklanmoqda...
          </div>
        ) : error && !data ? (
          <div
            className="pms-panel p-6 text-[12.5px]"
            style={{ color: "var(--danger-text)", borderColor: "var(--danger-line)" }}
          >
            {error}
          </div>
        ) : data ? (
          <>
            {tab === "asosiy" && <ProfileOverviewTab data={data} onUpdated={load} onOpenSecurity={() => setTab("xavfsizlik")} />}
            {tab === "davomat" && (
              <ProfileAttendanceTab data={data} onMonthChange={setMonth} onUpdated={load} />
            )}
            {tab === "moliya" && <ProfileFinanceTab data={data} onUpdated={load} />}
            {tab === "faoliyat" && <ProfileActivityTab data={data} />}
            {tab === "xavfsizlik" && <ProfileSecurityTab data={data} onUpdated={load} />}
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
