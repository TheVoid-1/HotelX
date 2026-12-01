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

async function resolveRole(token: string): Promise<{
  role: StaffRole;
  mustChange: boolean;
} | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "";
  if (!url || !key) return null;

  const supabase = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const tokenHash = await sha256Hex(token);
  const { data: session } = await supabase
    .from("staff_sessions")
    .select("staff_id, expires_at")
    .eq("token_hash", tokenHash)
    .eq("is_revoked", false)
    .maybeSingle();
  if (!session) return null;
  if (new Date(session.expires_at).getTime() <= Date.now()) return null;

  const { data: staff } = await supabase
    .from("staff")
    .select("role, is_active, must_change_password")
    .eq("id", session.staff_id)
    .maybeSingle();
  if (!staff || !staff.is_active) return null;
  return { role: staff.role as StaffRole, mustChange: staff.must_change_password };
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (!isPmsPath(pathname)) return NextResponse.next();

  const token = req.cookies.get(STAFF_SESSION_COOKIE)?.value;
  if (!token || token.length < 16) return redirectToLogin(req);

  let resolved: Awaited<ReturnType<typeof resolveRole>> = null;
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
