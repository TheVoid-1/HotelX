import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";

export const STAFF_SESSION_COOKIE = "hotelx_staff_session";
/** Server-side sessiya muddati (cookie maxAge bilan bir xil) */
export const STAFF_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
/** Faolsizlik muddati: shuncha vaqt so'rov bo'lmasa sessiya yopiladi */
const STAFF_IDLE_TIMEOUT_MS = 1000 * 60 * 60 * 12;

export type StaffRoleName =
  | "administrator"
  | "resepsionist"
  | "xona_xizmatchisi"
  | "xizmat_xodimi";

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function generateSessionToken(): string {
  return randomBytes(32).toString("hex");
}

export function attachSessionCookie(res: NextResponse, token: string) {
  res.cookies.set(STAFF_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: STAFF_SESSION_TTL_SECONDS,
    secure: process.env.NODE_ENV === "production",
  });
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(STAFF_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure: process.env.NODE_ENV === "production",
  });
}

/** Yangi sessiya yaratadi va xom tokenni qaytaradi */
export async function createStaffSession(
  staffId: string,
  userAgent: string | null
): Promise<string | null> {
  const supabase = getSupabaseServer();
  const token = generateSessionToken();
  const { error } = await supabase.from("staff_sessions").insert({
    staff_id: staffId,
    token_hash: hashSessionToken(token),
    is_revoked: false,
    expires_at: new Date(Date.now() + STAFF_SESSION_TTL_SECONDS * 1000).toISOString(),
    user_agent: userAgent ? userAgent.slice(0, 200) : null,
  });
  return error ? null : token;
}

export interface VerifiedStaffProfile {
  id: string;
  login: string;
  full_name: string;
  role: StaffRoleName;
  must_change_password: boolean;
  is_active: boolean;
  session_id: string;
}

/**
 * Sessiya tekshiruvi keshi (token xeshi -> xodim).
 *
 * Har bir PMS baza so'rovi (`/api/pms/db/*`) avval sessiyani tekshiradi; kesh
 * bo'lmasa bu har so'rovga Supabase ga qo'shimcha bir borib-kelish (~0.4 s)
 * qo'shadi. Kesh qisqa muddatli va sessiya yopilganda (`revokeAllStaffSessions`,
 * chiqish, bitta sessiyani yopish) darhol tozalanadi.
 */
const SESSION_CACHE_TTL_MS = 15_000;
const SESSION_CACHE_KEY = "__hotelxStaffSessionCache";
type SessionCacheEntry = { staff: VerifiedStaffProfile; at: number };

function sessionCache(): Map<string, SessionCacheEntry> {
  const g = globalThis as unknown as Record<string, Map<string, SessionCacheEntry> | undefined>;
  if (!g[SESSION_CACHE_KEY]) g[SESSION_CACHE_KEY] = new Map();
  return g[SESSION_CACHE_KEY]!;
}

/** Sessiya yoki xodim holati o'zgarganda chaqiriladi: keshni to'liq tozalaydi */
export function invalidateStaffSessionCache() {
  sessionCache().clear();
}

export async function getActiveStaffFromToken(
  token: string | undefined
): Promise<VerifiedStaffProfile | null> {
  if (!token || token.length < 16) return null;

  const tokenHash = hashSessionToken(token);
  const cache = sessionCache();
  const cached = cache.get(tokenHash);
  if (cached && Date.now() - cached.at < SESSION_CACHE_TTL_MS) return cached.staff;
  if (cached) cache.delete(tokenHash);

  const staff = await loadActiveStaff(tokenHash);
  if (staff) {
    if (cache.size > 500) cache.clear();
    cache.set(tokenHash, { staff, at: Date.now() });
  }
  return staff;
}

async function loadActiveStaff(tokenHash: string): Promise<VerifiedStaffProfile | null> {
  const supabase = getSupabaseServer();

  const { data: sessionRow, error: sessErr } = await supabase
    .from("staff_sessions")
    .select(
      "id, staff_id, is_revoked, expires_at, last_seen_at, staff:staff(id, login, full_name, role, must_change_password, is_active)"
    )
    .eq("token_hash", tokenHash)
    .eq("is_revoked", false)
    .maybeSingle();

  if (sessErr || !sessionRow) return null;

  const now = Date.now();
  const expiresMs = new Date(sessionRow.expires_at).getTime();
  const lastSeenMs = new Date(sessionRow.last_seen_at).getTime();
  if (
    !Number.isFinite(expiresMs) ||
    expiresMs <= now ||
    (Number.isFinite(lastSeenMs) && now - lastSeenMs > STAFF_IDLE_TIMEOUT_MS)
  ) {
    await supabase
      .from("staff_sessions")
      .update({ is_revoked: true, revoked_at: new Date().toISOString() })
      .eq("id", sessionRow.id);
    return null;
  }

  type JoinedStaff = Omit<VerifiedStaffProfile, "session_id">;
  const rawStaff = (
    sessionRow as unknown as { staff?: JoinedStaff | JoinedStaff[] | null }
  ).staff;
  const staffRow = Array.isArray(rawStaff) ? rawStaff[0] : rawStaff;

  if (!staffRow || !staffRow.is_active) {
    return null;
  }

  // last_seen_at ni har so'rovda emas, 1 daqiqada bir marta fon rejimida yangilash
  if (!Number.isFinite(lastSeenMs) || now - lastSeenMs > 60_000) {
    void supabase
      .from("staff_sessions")
      .update({ last_seen_at: new Date().toISOString() })
      .eq("id", sessionRow.id);
  }

  return {
    id: staffRow.id,
    login: staffRow.login,
    full_name: staffRow.full_name,
    role: staffRow.role as StaffRoleName,
    must_change_password: staffRow.must_change_password,
    is_active: staffRow.is_active,
    session_id: sessionRow.id,
  };
}

export async function revokeAllStaffSessions(
  staffId: string,
  exceptSessionId?: string
): Promise<void> {
  invalidateStaffSessionCache();
  const supabase = getSupabaseServer();
  let query = supabase
    .from("staff_sessions")
    .update({ is_revoked: true, revoked_at: new Date().toISOString() })
    .eq("staff_id", staffId)
    .eq("is_revoked", false);
  if (exceptSessionId) query = query.neq("id", exceptSessionId);
  await query;
}

type GuardResult =
  | { ok: true; staff: VerifiedStaffProfile }
  | { ok: false; response: NextResponse };

/**
 * PMS API route lari uchun yagona himoya: sessiya + (ixtiyoriy) rol tekshiruvi.
 * `must_change_password` bo'lsa faqat parol almashtirishga ruxsat beriladi.
 */
export async function requireStaff(
  req: NextRequest,
  allowedRoles?: readonly StaffRoleName[]
): Promise<GuardResult> {
  const staff = await getActiveStaffFromToken(
    req.cookies.get(STAFF_SESSION_COOKIE)?.value
  );
  if (!staff) {
    const response = NextResponse.json(
      { error: "Sessiya faol emas. Qayta kiring." },
      { status: 401 }
    );
    clearSessionCookie(response);
    return { ok: false, response };
  }
  if (staff.must_change_password) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Avval vaqtinchalik parolni almashtiring." },
        { status: 403 }
      ),
    };
  }
  if (allowedRoles && !allowedRoles.includes(staff.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Bu amal uchun ruxsatingiz yo'q." },
        { status: 403 }
      ),
    };
  }
  return { ok: true, staff };
}

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}
