"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export type PublicLang = "uz" | "ru";

const STORAGE_KEY = "hotelx_lang";
const LEGACY_STORAGE_KEY = "hotelx_public_lang";

interface PublicLangContextValue {
  lang: PublicLang;
  setLang: (lang: PublicLang) => void;
  toggleLang: () => void;
  t: (uz: string, ru: string) => string;
}

const PublicLangContext = createContext<PublicLangContextValue | null>(null);

export function PublicLangProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [lang, setLangState] = useState<PublicLang>("uz");

  useEffect(() => {
    try {
      const saved =
        window.localStorage.getItem(STORAGE_KEY) ??
        window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (saved === "uz" || saved === "ru") {
        setLangState(saved);
        document.documentElement.lang = saved;
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const setLang = useCallback((next: PublicLang) => {
    setLangState(next);
    document.documentElement.lang = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => {
      const next = prev === "uz" ? "ru" : "uz";
      document.documentElement.lang = next;
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Ignore storage access errors
      }
      return next;
    });
  }, []);

  const t = useCallback(
    (uz: string, ru: string) => (lang === "ru" ? ru : uz),
    [lang]
  );

  const value = useMemo(
    () => ({ lang, setLang, toggleLang, t }),
    [lang, setLang, toggleLang, t]
  );

  return (
    <PublicLangContext.Provider value={value}>
      {children}
    </PublicLangContext.Provider>
  );
}

export function usePublicLang() {
  const ctx = useContext(PublicLangContext);
  if (!ctx) {
    throw new Error("usePublicLang must be used within PublicLangProvider");
  }
  return ctx;
}
