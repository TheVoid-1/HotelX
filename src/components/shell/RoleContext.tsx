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

export interface ActiveStaffUser {
  id: string;
  login: string;
  fullName: string;
  role: StaffRole;
  shiftLabel: string;
  initials: string;
  mustChangePassword?: boolean;
}

const FALLBACK_USER: ActiveStaffUser = {
  id: "loading",
  login: "yuklanmoqda",
  fullName: "Yuklanmoqda...",
  role: "resepsionist",
  shiftLabel: "Sessiya tekshirilmoqda",
  initials: "HX",
};

function computeInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "HX";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

const PMS_PATH_PREFIXES = [
  "/pms",
  "/bildirishnomalar",
  "/taqvim",
  "/bronlar",
  "/xonalar",
  "/mehmonlar",
  "/tozalash",
  "/kassa",
  "/xizmatlar",
  "/maoshlar",
  "/tarix",
  "/hisobotlar",
  "/arxiv",
  "/sozlamalar",
];

function isPmsPath(pathname: string | null): boolean {
  if (!pathname) return false;
  return PMS_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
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
        setLoading(false);
        if (isPmsPath(pathname)) {
          router.replace("/login");
        }
        return;
      }

      if (!res.ok) {
        setLoading(false);
        return;
      }

      const data = await res.json();
      if (data.staff) {
        const s = data.staff;
        if (s.must_change_password && isPmsPath(pathname)) {
          router.replace("/login");
          setLoading(false);
          return;
        }
        userIdRef.current = s.id;
        lastVerifiedAtRef.current = Date.now();
        setUser({
          id: s.id,
          login: s.login,
          fullName: s.full_name,
          role: s.role as StaffRole,
          shiftLabel: s.shift_label ?? "",
          initials: computeInitials(s.full_name ?? s.login ?? "HX"),
          mustChangePassword: Boolean(s.must_change_password),
        });
      }
    } catch {
      // Network error: keep current state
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
      ready: user.id !== FALLBACK_USER.id,
      loading,
      logout,
      refreshUser,
    }),
    [user, loading, logout, refreshUser]
  );

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
}

export function useActiveRole() {
  return useContext(RoleContext);
}
