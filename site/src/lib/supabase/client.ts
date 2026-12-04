import { createClient, type RealtimeChannel } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

/**
 * PMS brauzer klienti.
 *
 * Bazaga to'g'ridan-to'g'ri ochiq kalit bilan murojaat qilinmaydi: har bir
 * `/rest/v1/*` so'rovi `/api/pms/db/*` serveriga yuboriladi. Server xodim
 * sessiyasini va rol ruxsatini tekshiradi (`src/lib/pmsDbPolicy.ts`).
 * Komponentlar odatdagidek `supabase.from(...)` va `supabase.rpc(...)` dan
 * foydalanaveradi.
 *
 * Jonli yangilanish (`supabase.channel(...).on("postgres_changes", ...)`)
 * ham shu yerda almashtirilgan: o'zingiz yozgan o'zgarishdan keyin darhol,
 * boshqalarning o'zgarishi esa `/api/pms/db-changes` orqali har 15 soniyada
 * tekshiriladi.
 */

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  "";

const REST_PREFIX = `${supabaseUrl.replace(/\/+$/, "")}/rest/v1/`;
const PROXY_PREFIX = "/api/pms/db/";
const POLL_INTERVAL_MS = 15_000;

/* ---------------- Jonli yangilanish o'rnini bosuvchi ---------------- */

type ChangeListener = { table: string; callback: (payload: unknown) => void };

class PollingChannel {
  readonly topic: string;
  listeners: ChangeListener[] = [];

  constructor(name: string) {
    this.topic = name;
  }

  on(
    type: string,
    filter: { table?: string } | undefined,
    callback: (payload: unknown) => void
  ) {
    if (type === "postgres_changes" && filter?.table) {
      this.listeners.push({ table: filter.table, callback });
    }
    return this;
  }

  subscribe(statusCallback?: (status: string) => void) {
    activeChannels.add(this);
    ensurePolling();
    statusCallback?.("SUBSCRIBED");
    return this;
  }

  unsubscribe() {
    activeChannels.delete(this);
    return Promise.resolve("ok" as const);
  }
}

const activeChannels = new Set<PollingChannel>();
let lastFingerprints: Record<string, string> = {};
let pollTimer: ReturnType<typeof setInterval> | null = null;
let pollInFlight = false;
let pendingLocal = new Set<string>();
let localTimer: ReturnType<typeof setTimeout> | null = null;

function watchedTables(): string[] {
  const s = new Set<string>();
  for (const ch of activeChannels) for (const l of ch.listeners) s.add(l.table);
  return [...s];
}

function fire(tables: Iterable<string>) {
  const set = new Set(tables);
  for (const ch of [...activeChannels]) {
    for (const l of ch.listeners) {
      if (!set.has(l.table)) continue;
      try {
        l.callback({ schema: "public", table: l.table, eventType: "*", new: {}, old: {} });
      } catch {
        // tinglovchidagi xato boshqalarini to'xtatmasin
      }
    }
  }
}

async function poll(silent = false) {
  if (pollInFlight || typeof window === "undefined") return;
  const tables = watchedTables();
  if (tables.length === 0) return;
  if (!silent && document.visibilityState !== "visible") return;
  pollInFlight = true;
  try {
    const res = await fetch(`/api/pms/db-changes?tables=${tables.join(",")}`, {
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!res.ok) return;
    const { fingerprints } = (await res.json()) as { fingerprints: Record<string, string> };
    const changed: string[] = [];
    for (const [t, fp] of Object.entries(fingerprints ?? {})) {
      if (t in lastFingerprints && lastFingerprints[t] !== fp) changed.push(t);
      lastFingerprints[t] = fp;
    }
    if (!silent && changed.length) fire(changed);
  } catch {
    // tarmoq xatosi: keyingi urinishda qayta tekshiriladi
  } finally {
    pollInFlight = false;
  }
}

function ensurePolling() {
  if (typeof window === "undefined" || pollTimer) return;
  void poll(true);
  pollTimer = setInterval(() => void poll(), POLL_INTERVAL_MS);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void poll();
  });
}

/** O'zimiz yozgan o'zgarish: tinglovchilarni darhol yangilash */
function notifyLocalChange(table: string) {
  pendingLocal.add(table);
  if (localTimer) clearTimeout(localTimer);
  localTimer = setTimeout(() => {
    const tables = pendingLocal;
    pendingLocal = new Set();
    localTimer = null;
    fire(tables);
    // Izni jimgina yangilaymiz, keyingi tekshiruv shu o'zgarishni qayta sanamasin
    setTimeout(() => void poll(true), 800);
  }, 250);
}

/* ---------------- So'rovlarni serverga yo'naltirish ---------------- */

const RPC_TOUCHES: Record<string, string[]> = {
  record_booking_payment: ["payments", "bookings", "audit_logs"],
  execute_refund_payout: ["payments", "refund_requests", "bookings", "audit_logs"],
  complete_service_request: ["service_requests", "service_tasks", "bookings", "audit_logs"],
};

function inputUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

const inflightReads = new Map<string, Promise<Response>>();

async function pmsFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = inputUrl(input);
  if (!url.startsWith(REST_PREFIX)) return fetch(input, init);

  const rest = url.slice(REST_PREFIX.length);
  const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
  const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
  headers.delete("apikey");
  headers.delete("authorization");

  const doFetch = () =>
    fetch(`${PROXY_PREFIX}${rest}`, {
      ...init,
      method,
      headers,
      credentials: "same-origin",
      cache: "no-store",
    });

  // Bir vaqtda kelgan bir xil o'qish so'rovlari bitta tarmoq so'roviga birlashtiriladi
  if (method === "GET" && !init?.signal) {
    const key = `${rest}|${[...headers.entries()].map(([k, v]) => `${k}:${v}`).join(",")}`;
    let shared = inflightReads.get(key);
    if (!shared) {
      shared = doFetch().finally(() => inflightReads.delete(key));
      inflightReads.set(key, shared);
    }
    return (await shared).clone();
  }

  const res = await doFetch();

  if (res.ok && method !== "GET" && method !== "HEAD" && typeof window !== "undefined") {
    const pathPart = rest.split("?")[0];
    const [first, second] = pathPart.split("/");
    const touched = first === "rpc" ? RPC_TOUCHES[second] ?? [] : [first];
    touched.forEach(notifyLocalChange);
  }
  return res;
}

const client = createClient<Database>(supabaseUrl, supabaseKey, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { fetch: pmsFetch },
});

client.channel = ((name: string) =>
  new PollingChannel(name) as unknown as RealtimeChannel) as typeof client.channel;

client.removeChannel = ((channel: RealtimeChannel) => {
  activeChannels.delete(channel as unknown as PollingChannel);
  return Promise.resolve("ok" as const);
}) as typeof client.removeChannel;

export const supabase = client;
