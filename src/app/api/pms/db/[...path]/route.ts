import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "../../_lib";
import type { StaffRole } from "@/types/pms";
import {
  PMS_EMBED_COLUMNS,
  PMS_RPC_POLICY,
  canAccessTable,
  staffColumnsFor,
  type DbOp,
} from "@/lib/pmsDbPolicy";
import { bumpTableVersion, getTableVersion } from "@/lib/pmsDbVersions";
import { getCachedRead, setCachedRead } from "@/lib/pmsDbReadCache";

/**
 * PMS brauzer komponentlari uchun xavfsiz baza proksisi.
 *
 * Brauzerdagi Supabase klienti `/rest/v1/*` so'rovlarini shu yerga yuboradi
 * (`src/lib/supabase/client.ts`). Bu yerda:
 *   1. xodim sessiyasi tekshiriladi (cookie);
 *   2. jadval/amal rolga ruxsat etilganmi — `pmsDbPolicy.ts`;
 *   3. parol, token kabi maydonlar va ruxsatsiz ulangan jadvallar rad etiladi;
 *   4. filtrsiz UPDATE/DELETE (butun jadvalni o'zgartirish) rad etiladi;
 * va shundan keyingina so'rov server kaliti bilan Supabase ga yuboriladi.
 */

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 12 * 1024 * 1024;
const NAME_RE = /^[a-z_][a-z0-9_]*$/;

/** Filtr bo'lmagan PostgREST parametrlari */
const NON_FILTER_PARAMS = new Set([
  "select",
  "order",
  "limit",
  "offset",
  "columns",
  "on_conflict",
]);

const FORWARD_REQUEST_HEADERS = [
  "accept",
  "content-type",
  "prefer",
  "range",
  "range-unit",
  "accept-profile",
  "content-profile",
  "x-client-info",
];

const FORWARD_RESPONSE_HEADERS = [
  "content-type",
  "content-range",
  "preference-applied",
  "range-unit",
];

function deny(message: string, status = 403) {
  return NextResponse.json(
    { code: "PMS_DB_DENIED", message, details: null, hint: null },
    { status }
  );
}

/** "must_change_password" dan tashqari parol/token/secret so'zlari taqiqlangan */
function mentionsSecret(text: string): boolean {
  const cleaned = text.toLowerCase().replace(/must_change_password/g, "");
  return /password|token|secret|session/.test(cleaned);
}

/** select ichidagi ulangan jadvallar: `guest:guests(...)`, `rooms(...)`, `x!fk(...)` */
function findEmbeds(select: string): { table: string; columns: string }[] {
  const out: { table: string; columns: string }[] = [];
  const re = /([a-z_][a-z0-9_]*)((?:![a-z_][a-z0-9_]*)*)\s*\(/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(select))) {
    if (m.index > 0 && select[m.index - 1] === ".") continue; // amount.sum()
    // Mos yopuvchi qavsni topish
    let depth = 1;
    let i = re.lastIndex;
    for (; i < select.length && depth > 0; i++) {
      if (select[i] === "(") depth++;
      else if (select[i] === ")") depth--;
    }
    out.push({ table: m[1], columns: select.slice(re.lastIndex, i - 1) });
  }
  return out;
}

function topLevelColumns(select: string): string[] {
  const cols: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of select) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      cols.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  if (cur.trim()) cols.push(cur.trim());
  return cols;
}

function checkEmbeds(role: StaffRole, select: string): string | null {
  for (const { table, columns } of findEmbeds(select)) {
    if (table === "count" && columns.trim() === "") continue;
    if (table === "staff") return "Xodimlar jadvalini ulab o'qish mumkin emas.";
    if (canAccessTable(role, table, "read")) continue;
    const allowed = PMS_EMBED_COLUMNS[table]?.[role];
    if (!allowed) return `"${table}" jadvalini o'qishga ruxsatingiz yo'q.`;
    const requested = topLevelColumns(columns).map((c) => c.split(":").pop()!.trim());
    if (requested.some((c) => c === "*" || !allowed.includes(c))) {
      return `"${table}" jadvalidan faqat ${allowed.join(", ")} ustunlari ko'rinadi.`;
    }
  }
  return null;
}

/** `staff` uchun select ni ruxsat etilgan ustunlarga qisqartiradi */
function sanitizeStaffSelect(role: StaffRole, select: string | null): string | null {
  const allowed = staffColumnsFor(role);
  const raw = select && select.trim() ? select : "*";
  const cols = topLevelColumns(raw);
  if (cols.some((c) => c.includes("("))) return null;
  const kept = cols.includes("*")
    ? allowed
    : cols.filter((c) => allowed.includes(c.split(":").pop()!.trim().split("::")[0]));
  return (kept.length ? kept : ["id"]).join(",");
}

function opForMethod(method: string, prefer: string): DbOp | "upsert" | null {
  switch (method) {
    case "GET":
    case "HEAD":
      return "read";
    case "POST":
      return /resolution=(merge|ignore)-duplicates/.test(prefer) ? "upsert" : "insert";
    case "PATCH":
      return "update";
    case "DELETE":
      return "delete";
    default:
      return null;
  }
}

async function handle(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const guard = await requireStaff(req);
  if (!guard.ok) return guard.response;
  const role = guard.staff.role as StaffRole;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  if (!supabaseUrl || !serviceKey) {
    return deny("Server sozlanmagan: SUPABASE_SERVICE_ROLE_KEY topilmadi.", 500);
  }

  const { path } = await context.params;
  const method = req.method.toUpperCase();
  const prefer = req.headers.get("prefer") ?? "";
  const params = new URLSearchParams(req.nextUrl.search);

  const fullQuery = decodeURIComponent(req.nextUrl.search);
  if (mentionsSecret(fullQuery)) return deny("Bu maydonlarga murojaat taqiqlangan.");

  const select = params.get("select");
  if (select) {
    const embedError = checkEmbeds(role, select);
    if (embedError) return deny(embedError);
  }

  let touches: string[] = [];
  let isWrite = false;

  if (path.length === 2 && path[0] === "rpc") {
    const fn = path[1];
    const rpc = NAME_RE.test(fn) ? PMS_RPC_POLICY[fn] : undefined;
    if (!rpc || !rpc.roles.includes(role)) {
      return deny("Bu amal uchun ruxsatingiz yo'q.");
    }
    touches = rpc.touches;
    isWrite = touches.length > 0;
  } else if (path.length === 1 && NAME_RE.test(path[0])) {
    const table = path[0];
    const op = opForMethod(method, prefer);
    if (!op) return deny("Noma'lum so'rov turi.", 405);
    const allowed =
      op === "upsert"
        ? canAccessTable(role, table, "insert") && canAccessTable(role, table, "update")
        : canAccessTable(role, table, op);
    if (!allowed) return deny("Bu amal uchun ruxsatingiz yo'q.");

    if (op === "update" || op === "delete") {
      const hasFilter = [...params.keys()].some((k) => !NON_FILTER_PARAMS.has(k));
      if (!hasFilter) {
        return deny("Filtrsiz o'zgartirish yoki o'chirish taqiqlangan.", 400);
      }
    }

    if (table === "staff") {
      const allowedCols = staffColumnsFor(role);
      for (const key of params.keys()) {
        if (key === "or" || key === "and") {
          if (role !== "administrator" && params.getAll(key).some((v) => v.includes("base_salary"))) {
            return deny("Bu ustun bo'yicha qidirish taqiqlangan.");
          }
          continue;
        }
        if (NON_FILTER_PARAMS.has(key)) continue;
        if (!allowedCols.includes(key)) return deny("Bu ustun bo'yicha qidirish taqiqlangan.");
      }
      const safeSelect = sanitizeStaffSelect(role, select);
      if (!safeSelect) return deny("Xodimlar jadvalida ulangan so'rov taqiqlangan.");
      params.set("select", safeSelect);
    }

    if (op !== "read") {
      isWrite = true;
      touches = [table];
    }
  } else {
    return deny("Noto'g'ri manzil.", 404);
  }

  const contentLength = Number(req.headers.get("content-length") ?? "0");
  if (contentLength > MAX_BODY_BYTES) return deny("So'rov hajmi juda katta.", 413);

  const headers = new Headers();
  for (const h of FORWARD_REQUEST_HEADERS) {
    const v = req.headers.get(h);
    if (v) headers.set(h, v);
  }
  headers.set("apikey", serviceKey);
  headers.set("authorization", `Bearer ${serviceKey}`);

  const body = method === "GET" || method === "HEAD" ? undefined : await req.text();
  if (body && body.length > MAX_BODY_BYTES) return deny("So'rov hajmi juda katta.", 413);

  const query = params.toString();

  // O'qish keshi: faqat jadval o'qishlari (RPC emas)
  const cacheable = (method === "GET" || method === "HEAD") && path[0] !== "rpc";
  let cacheKey = "";
  let readTables: string[] = [];
  let versionsAtStart: number[] = [];
  if (cacheable) {
    readTables = [
      ...new Set([path[0], ...(select ? findEmbeds(select).map((e) => e.table) : [])]),
    ].filter((t) => t !== "count");
    versionsAtStart = readTables.map(getTableVersion);
    cacheKey = [
      role,
      method,
      path.join("/"),
      query,
      ...FORWARD_REQUEST_HEADERS.map((h) => req.headers.get(h) ?? ""),
    ].join("|");
    const hit = getCachedRead(cacheKey);
    if (hit) {
      const h = new Headers(hit.headers);
      h.set("x-pms-cache", "hit");
      return new NextResponse(method === "HEAD" ? null : hit.body.slice(0), {
        status: hit.status,
        headers: h,
      });
    }
  }

  const target = `${supabaseUrl}/rest/v1/${path.map(encodeURIComponent).join("/")}${
    query ? `?${query}` : ""
  }`;

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method,
      headers,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    return deny("Baza bilan bog'lanib bo'lmadi.", 502);
  }

  if (isWrite && upstream.ok) bumpTableVersion(...touches);

  const resHeaders = new Headers();
  for (const h of FORWARD_RESPONSE_HEADERS) {
    const v = upstream.headers.get(h);
    if (v) resHeaders.set(h, v);
  }
  resHeaders.set("cache-control", "no-store");

  const resBody =
    method === "HEAD" || upstream.status === 204 ? null : await upstream.arrayBuffer();

  if (cacheable && method === "GET" && (upstream.status === 200 || upstream.status === 206) && resBody) {
    setCachedRead(
      cacheKey,
      { status: upstream.status, headers: [...resHeaders.entries()], body: resBody.slice(0), tables: readTables },
      versionsAtStart
    );
  }
  return new NextResponse(resBody, { status: upstream.status, headers: resHeaders });
}

export const GET = handle;
export const HEAD = handle;
export const POST = handle;
export const PATCH = handle;
export const DELETE = handle;
