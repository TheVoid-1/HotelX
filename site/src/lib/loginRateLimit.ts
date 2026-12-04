/**
 * Login urinishlarini cheklash (parolni ketma-ket taxmin qilishdan himoya).
 *
 * Hisob server xotirasida yuritiladi: bitta Next.js jarayoni uchun yetarli.
 * Server qayta ishga tushsa hisob nolga tushadi; bir nechta server nusxasi
 * ishlatilsa, har biri o'z hisobini yuritadi.
 *
 * Faqat muvaffaqiyatsiz urinishlar sanaladi. Muvaffaqiyatli kirish shu
 * login hisobini tozalaydi (IP hisobi o'z muddatida tugaydi).
 */

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS_PER_ACCOUNT = 5;
const MAX_FAILS_PER_IP = 20;
const MAX_TRACKED_KEYS = 10_000;

interface Bucket {
  fails: number[];
  lockedUntil: number;
}

const buckets = new Map<string, Bucket>();
let lastSweep = 0;

function sweep(now: number) {
  if (now - lastSweep < 60_000 && buckets.size < MAX_TRACKED_KEYS) return;
  lastSweep = now;
  for (const [key, b] of buckets) {
    b.fails = b.fails.filter((t) => now - t < WINDOW_MS);
    if (b.fails.length === 0 && b.lockedUntil <= now) buckets.delete(key);
  }
}

function lockRemainingMs(key: string, now: number): number {
  const b = buckets.get(key);
  if (!b) return 0;
  return Math.max(0, b.lockedUntil - now);
}

function registerFail(key: string, limit: number, now: number) {
  const b = buckets.get(key) ?? { fails: [], lockedUntil: 0 };
  b.fails = b.fails.filter((t) => now - t < WINDOW_MS);
  b.fails.push(now);
  if (b.fails.length >= limit) {
    b.lockedUntil = now + WINDOW_MS;
    b.fails = [];
  }
  buckets.set(key, b);
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

export interface LoginLimitScope {
  /** "staff" yoki "customer" — hisoblar bir-biriga aralashmasligi uchun */
  kind: "staff" | "customer";
  /** Login yoki telefon raqami (normallashtirilgan) */
  account: string;
  ip: string;
}

function keysFor(scope: LoginLimitScope) {
  return {
    account: `${scope.kind}:acct:${scope.account}`,
    ip: `${scope.kind}:ip:${scope.ip}`,
  };
}

/** Bloklangan bo'lsa qolgan soniyalarni qaytaradi, aks holda 0. */
export function checkLoginBlocked(scope: LoginLimitScope): number {
  const now = Date.now();
  sweep(now);
  const k = keysFor(scope);
  const ms = Math.max(lockRemainingMs(k.account, now), lockRemainingMs(k.ip, now));
  return Math.ceil(ms / 1000);
}

export function recordLoginFailure(scope: LoginLimitScope) {
  const now = Date.now();
  const k = keysFor(scope);
  registerFail(k.account, MAX_FAILS_PER_ACCOUNT, now);
  registerFail(k.ip, MAX_FAILS_PER_IP, now);
}

export function recordLoginSuccess(scope: LoginLimitScope) {
  buckets.delete(keysFor(scope).account);
}

export function tooManyAttemptsMessage(retryAfterSec: number): string {
  const minutes = Math.max(1, Math.ceil(retryAfterSec / 60));
  return `Juda ko'p noto'g'ri urinish. ${minutes} daqiqadan keyin qayta urinib ko'ring.`;
}
