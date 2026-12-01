"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { CabinetLang } from "./cabinetI18n";

export interface CabinetCustomer {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  email_verified: boolean;
  must_change_password: boolean;
  is_blocked: boolean;
  guest_id: string | null;
  created_at?: string;
}

interface CabinetContextValue {
  lang: CabinetLang;
  setLang: (lang: CabinetLang) => void;
  customer: CabinetCustomer | null;
  loading: boolean;
  refreshCustomer: () => Promise<void>;
  setCustomerDirect: (c: CabinetCustomer | null) => void;
  logout: () => Promise<void>;
}

const CabinetContext = createContext<CabinetContextValue | null>(null);

const PUBLIC_CABINET_ROUTES = new Set([
  "/kabinet/kirish",
  "/kabinet/royxatdan-otish",
  "/kabinet/parolni-tiklash",
]);

export function CabinetProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<CabinetLang>("uz");
  const [customer, setCustomer] = useState<CabinetCustomer | null>(null);
  const [loading, setLoading] = useState(true);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    try {
      const saved =
        window.localStorage.getItem("hotelx_lang") ??
        window.localStorage.getItem("hotelx_cabinet_lang") ??
        window.localStorage.getItem("hotelx_public_lang");
      if (saved === "uz" || saved === "ru") {
        setLangState(saved);
        document.documentElement.lang = saved;
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const setLang = useCallback((next: CabinetLang) => {
    setLangState(next);
    document.documentElement.lang = next;
    try {
      window.localStorage.setItem("hotelx_lang", next);
      window.localStorage.setItem("hotelx_cabinet_lang", next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const refreshCustomer = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/kabinet/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { ok: boolean; customer?: CabinetCustomer };
        setCustomer(data.customer ?? null);
      } else {
        setCustomer(null);
      }
    } catch {
      setCustomer(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCustomer();
  }, [refreshCustomer]);

  useEffect(() => {
    if (loading) return;
    const isPublic = PUBLIC_CABINET_ROUTES.has(pathname);
    if (!customer && !isPublic) {
      router.replace("/kabinet/kirish");
    } else if (customer && isPublic) {
      router.replace(
        customer.must_change_password ? "/kabinet/profilim" : "/kabinet"
      );
    } else if (
      customer?.must_change_password &&
      pathname !== "/kabinet/profilim"
    ) {
      router.replace("/kabinet/profilim");
    }
  }, [loading, customer, pathname, router]);

  const logout = useCallback(async () => {
    try {
      await fetch("/api/kabinet/auth/logout", { method: "POST" });
    } catch {
      // Ignore network failure during logout
    } finally {
      setCustomer(null);
      router.replace("/kabinet/kirish");
    }
  }, [router]);

  return (
    <CabinetContext.Provider
      value={{
        lang,
        setLang,
        customer,
        loading,
        refreshCustomer,
        setCustomerDirect: setCustomer,
        logout,
      }}
    >
      {children}
    </CabinetContext.Provider>
  );
}

export function useCabinet() {
  const ctx = useContext(CabinetContext);
  if (!ctx) {
    throw new Error("useCabinet must be used within CabinetProvider");
  }
  return ctx;
}
