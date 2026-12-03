import { getTableVersion } from "@/lib/pmsDbVersions";

/**
 * PMS proksisi (`/api/pms/db/*`) uchun o'qish natijalari keshi.
 *
 * Baza Tokio'da: har bir so'rov ~0.4 s. Bir xil o'qish so'rovi (rol + manzil +
 * sarlavhalar) 60 soniya ichida qayta kelsa, javob server xotirasidan beriladi.
 *
 * To'g'rilik: yozuv har bir jadval versiyasiga bog'langan. Proksi orqali yozilsa
 * versiya darhol oshadi va bu jadvalga (yoki uni ulab o'qiydigan so'rovga)
 * tegishli yozuvlar eskirgan hisoblanadi. Proksidan tashqaridagi yozuvlarni
 * `/api/pms/db-changes` payqaydi va versiyani oshiradi.
 */

const TTL_MS = 60_000;
const MAX_ENTRIES = 400;
const MAX_BODY_BYTES = 2 * 1024 * 1024;
const KEY = "__hotelxPmsDbReadCache";

export interface CachedRead {
  status: number;
  headers: [string, string][];
  body: ArrayBuffer;
  tables: string[];
  versions: number[];
  at: number;
}

function store(): Map<string, CachedRead> {
  const g = globalThis as unknown as Record<string, Map<string, CachedRead> | undefined>;
  if (!g[KEY]) g[KEY] = new Map();
  return g[KEY]!;
}

export function getCachedRead(key: string): CachedRead | null {
  const s = store();
  const entry = s.get(key);
  if (!entry) return null;
  const fresh =
    Date.now() - entry.at < TTL_MS &&
    entry.tables.every((t, i) => getTableVersion(t) === entry.versions[i]);
  if (!fresh) {
    s.delete(key);
    return null;
  }
  return entry;
}

export function setCachedRead(
  key: string,
  value: Omit<CachedRead, "versions" | "at">,
  versionsAtStart: number[]
) {
  if (value.body.byteLength > MAX_BODY_BYTES) return;
  // So'rov davomida jadval o'zgargan bo'lsa, eskirgan javobni saqlamaymiz
  const changed = value.tables.some((t, i) => getTableVersion(t) !== versionsAtStart[i]);
  if (changed) return;
  const s = store();
  if (s.size >= MAX_ENTRIES) {
    const oldest = s.keys().next().value;
    if (oldest !== undefined) s.delete(oldest);
  }
  s.set(key, { ...value, versions: versionsAtStart, at: Date.now() });
}
