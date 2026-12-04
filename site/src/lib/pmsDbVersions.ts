/**
 * PMS proksi orqali o'tgan yozishlar hisoblagichi (jadval -> versiya).
 * `/api/pms/db-changes` shu raqamni jadval holati bilan birga qaytaradi,
 * brauzer esa o'zgarish bo'lganda sahifani qayta yuklaydi.
 * Next.js route modullari alohida yuklanishi mumkinligi uchun globalThis da saqlanadi.
 */

const KEY = "__hotelxPmsDbVersions";
type Store = Map<string, number>;

function store(): Store {
  const g = globalThis as unknown as Record<string, Store | undefined>;
  if (!g[KEY]) g[KEY] = new Map();
  return g[KEY] as Store;
}

export function bumpTableVersion(...tables: string[]) {
  const s = store();
  for (const t of tables) s.set(t, (s.get(t) ?? 0) + 1);
}

/** "*" versiyasi hamma jadvallarga qo'shiladi (jadvali noma'lum RPC yozuvlari uchun) */
export function getTableVersion(table: string): number {
  const s = store();
  return (s.get(table) ?? 0) + (s.get("*") ?? 0);
}
