"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import type { StaffRole } from "@/types/pms";
import {
  canAccessPmsPath,
  getHomePathForRole,
  isPmsPath,
} from "@/lib/pmsAccess";

export interface ActiveStaffUser {
  id: string;
  login: string;
  fullName: string;
  role: StaffRole;
  /**
   * @deprecated Smenasiz tizim: endi ishlatilmaydi. Topbar/Sidebar `@login`
   * ga o'tgandan keyin butunlay olib tashlanadi.
   */
  shiftLabel?: string;
  initials: string;
  avatarUrl?: string | null;
  mustChangePassword?: boolean;
}

const FALLBACK_USER: ActiveStaffUser = {
  id: "loading",
  login: "yuklanmoqda",
  fullName: "Yuklanmoqda...",
  role: "resepsionist",
  initials: "HX",
};

function computeInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "HX";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

interface RoleContextValue {
  user: ActiveStaffUser;
  /** Sessiya tekshirilib, haqiqiy foydalanuvchi va rol yuklangan */
  ready: boolean;
  loading: boolean;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const RoleContext = createContext<RoleContextValue>({
  user: FALLBACK_USER,
  ready: false,
  loading: true,
  logout: async () => {},
  refreshUser: async () => {},
});

function SessionGateScreen() {
  return (
    <div
      className="flex min-h-screen w-full items-center justify-center"
      style={{ background: "var(--bg-base)" }}
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-3">
        <span
          className="h-8 w-8 animate-spin rounded-full border-2"
          style={{
            borderColor: "var(--border-1)",
            borderTopColor: "var(--accent, #3b82f6)",
          }}
        />
        <span className="text-[12px]" style={{ color: "var(--text-2)" }}>
          Sessiya tekshirilmoqda...
        </span>
      </div>
    </div>
  );
}

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<ActiveStaffUser>(FALLBACK_USER);
  const [loading, setLoading] = useState(true);
  const lastVerifiedAtRef = useRef<number>(0);
  const userIdRef = useRef<string>("loading");

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/staff-auth/me", {
        method: "GET",
        cache: "no-store",
      });

      if (res.status === 401) {
        userIdRef.current = "loading";
        lastVerifiedAtRef.current = 0;
        setUser(FALLBACK_USER);
        if (isPmsPath(pathname)) {
          router.replace("/login");
        }
        return;
      }

      if (!res.ok) return;

      const data = await res.json();
      if (data.staff) {
        const s = data.staff;
        if (s.must_change_password && isPmsPath(pathname)) {
          router.replace("/login");
          return;
        }
        userIdRef.current = s.id;
        lastVerifiedAtRef.current = Date.now();
        setUser({
          id: s.id,
          login: s.login,
          fullName: s.full_name,
          role: s.role as StaffRole,
          initials: computeInitials(s.full_name ?? s.login ?? "HX"),
          avatarUrl: s.avatar_url ?? null,
          mustChangePassword: Boolean(s.must_change_password),
        });
      }
    } catch {
      // Tarmoq xatosi: joriy holat saqlanadi
    } finally {
      setLoading(false);
    }
  }, [pathname, router]);

  useEffect(() => {
    if (!isPmsPath(pathname)) {
      setLoading(false);
      return;
    }

    const now = Date.now();
    const recentlyVerified =
      userIdRef.current !== "loading" &&
      now - lastVerifiedAtRef.current < 60_000;

    if (recentlyVerified) {
      setLoading(false);
      return;
    }

    void refreshUser();
  }, [pathname, refreshUser]);

  const ready = user.id !== FALLBACK_USER.id;

  // Rolga ruxsat etilmagan sahifadan uy sahifasiga qaytarish (middleware ning client nusxasi)
  const forbidden =
    ready && isPmsPath(pathname) && !canAccessPmsPath(user.role, pathname ?? "");
  useEffect(() => {
    if (forbidden) router.replace(getHomePathForRole(user.role));
  }, [forbidden, router, user.role]);

  const logout = useCallback(async () => {
    userIdRef.current = "loading";
    lastVerifiedAtRef.current = 0;
    try {
      await fetch("/api/staff-auth/logout", { method: "POST" });
    } finally {
      setUser(FALLBACK_USER);
      router.replace("/login");
    }
  }, [router]);

  const value = useMemo(
    () => ({
      user,
      ready,
      loading,
      logout,
      refreshUser,
    }),
    [user, ready, loading, logout, refreshUser]
  );

  // Haqiqiy foydalanuvchi aniqlanmaguncha PMS sahifalari (va ularning ma'lumot
  // yuklashlari) umuman mount qilinmaydi: FALLBACK_USER flashi va taqiqlangan
  // ma'lumotlarning brauzerga yuklanishi shu bilan yopiladi.
  const gated = isPmsPath(pathname) && (!ready || forbidden);

  return (
    <RoleContext.Provider value={value}>
      {gated ? <SessionGateScreen /> : children}
    </RoleContext.Provider>
  );
}

export function useActiveRole() {
  return useContext(RoleContext);
}
