"use client";

import { useEffect, useState } from "react";
import type { SystemSettings } from "@/lib/systemSettings";

export type HotelInfo = Pick<
  SystemSettings,
  "hotel_name" | "legal_name" | "inn" | "address" | "phone" | "email"
>;

let cached: Promise<HotelInfo | null> | null = null;

/** Rekvizitlarni bir marta yuklab, keyingi chaqiriqlarda keshdan beradi. */
export function loadHotelInfo(force = false): Promise<HotelInfo | null> {
  if (!cached || force) {
    cached = fetch("/api/pms/system-settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => (d?.settings ? (d.settings as HotelInfo) : null))
      .catch(() => null);
  }
  return cached;
}

export function useHotelInfo(): HotelInfo | null {
  const [info, setInfo] = useState<HotelInfo | null>(null);
  useEffect(() => {
    let alive = true;
    void loadHotelInfo().then((v) => alive && setInfo(v));
    return () => {
      alive = false;
    };
  }, []);
  return info;
}

/** Hujjat sarlavhasidagi nom: rasmiy nom bo'lsa u, bo'lmasa mehmonxona nomi. */
export function hotelDisplayName(info: HotelInfo | null): string {
  return info?.legal_name?.trim() || info?.hotel_name?.trim() || "HotelX";
}

/** Bo'sh bo'lmagan rekvizit qatorlari: [yorliq, qiymat]. */
export function requisiteLines(info: HotelInfo | null): [string, string][] {
  if (!info) return [];
  const lines: [string, string | null][] = [
    ["STIR", info.inn],
    ["Manzil", info.address],
    ["Telefon", info.phone],
    ["Email", info.email],
  ];
  return lines.filter((l): l is [string, string] => !!l[1]?.trim());
}
