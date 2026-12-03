import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import type { StaffRole } from "@/types/pms";
import {
  canAccessPmsPath,
  getHomePathForRole,
  isPmsPath,
} from "@/lib/pmsAccess";

const STAFF_SESSION_COOKIE = "hotelx_staff_session";

async function sha256Hex(value: string): Promise<string> {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value)
  );
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function redirectToLogin(req: NextRequest) {
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  const res = NextResponse.redirect(url);
  res.cookies.set(STAFF_SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}

type ResolvedRole = { role: StaffRole; mustChange: boolean };

/**
 * Sahifa o'tishlarida sessiyani qayta-qayta bazadan so'ramaslik uchun qisqa kesh.
 * Bu faqat sahifa yo'naltirishi uchun: haqiqiy ma'lumot so'rovlarini API
 * (`requireStaff`) alohida tekshiradi va sessiya yopilganda darhol rad etadi.
 */
const ROLE_CACHE_TTL_MS = 15_000;
const roleCache = new Map<string, { value: ResolvedRole; at: number }>();

async function resolveRole(token: string): Promise<ResolvedRole | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "";
  if (!url || !key) return null;

  const tokenHash = await sha256Hex(token);
  const cached = roleCache.get(tokenHash);
  if (cached && Date.now() - cached.at < ROLE_CACHE_TTL_MS) return cached.value;
  roleCache.delete(tokenHash);

  const supabase = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Bitta so'rov: sessiya + xodim (avval ketma-ket ikki so'rov edi)
  const { data: session } = await supabase
    .from("staff_sessions")
    .select("expires_at, staff:staff(role, is_active, must_change_password)")
    .eq("token_hash", tokenHash)
    .eq("is_revoked", false)
    .maybeSingle();
  if (!session) return null;
  if (new Date(session.expires_at).getTime() <= Date.now()) return null;

  type StaffBits = { role: string; is_active: boolean; must_change_password: boolean };
  const raw = (session as unknown as { staff?: StaffBits | StaffBits[] | null }).staff;
  const staff = Array.isArray(raw) ? raw[0] : raw;
  if (!staff || !staff.is_active) return null;

  const value: ResolvedRole = {
    role: staff.role as StaffRole,
    mustChange: staff.must_change_password,
  };
  if (roleCache.size > 500) roleCache.clear();
  roleCache.set(tokenHash, { value, at: Date.now() });
  return value;
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (!isPmsPath(pathname)) return NextResponse.next();

  const token = req.cookies.get(STAFF_SESSION_COOKIE)?.value;
  if (!token || token.length < 16) return redirectToLogin(req);

  let resolved: ResolvedRole | null = null;
  try {
    resolved = await resolveRole(token);
  } catch {
    // Tarmoq xatosida sahifani bloklamaymiz: API va RoleContext baribir tekshiradi
    return NextResponse.next();
  }

  if (!resolved || resolved.mustChange) return redirectToLogin(req);

  if (!canAccessPmsPath(resolved.role, pathname)) {
    const url = req.nextUrl.clone();
    url.pathname = getHomePathForRole(resolved.role);
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/pms/:path*",
    "/taqvim/:path*",
    "/bronlar/:path*",
    "/xonalar/:path*",
    "/mehmonlar/:path*",
    "/tozalash/:path*",
    "/kassa/:path*",
    "/xizmatlar/:path*",
    "/maoshlar/:path*",
    "/bildirishnomalar/:path*",
    "/profil/:path*",
    "/tarix/:path*",
    "/hisobotlar/:path*",
    "/arxiv/:path*",
    "/sozlamalar/:path*",
  ],
};
