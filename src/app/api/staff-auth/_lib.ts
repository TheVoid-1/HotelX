import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";

export const STAFF_SESSION_COOKIE = "hotelx_staff_session";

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
    maxAge: 60 * 60 * 24 * 7,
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

export interface VerifiedStaffProfile {
  id: string;
  login: string;
  full_name: string;
  role: string;
  shift_label: string;
  must_change_password: boolean;
  is_active: boolean;
  session_id: string;
}

export async function getActiveStaffFromToken(
  token: string | undefined
): Promise<VerifiedStaffProfile | null> {
  if (!token || token.length < 16) return null;

  const supabase = getSupabaseServer();
  const tokenHash = hashSessionToken(token);

  const { data: sessionRow, error: sessErr } = await supabase
    .from("staff_sessions")
    .select("id, staff_id, is_revoked")
    .eq("token_hash", tokenHash)
    .eq("is_revoked", false)
    .maybeSingle();

  if (sessErr || !sessionRow) return null;

  const { data: staffRow, error: staffErr } = await supabase
    .from("staff")
    .select("id, login, full_name, role, shift_label, must_change_password, is_active")
    .eq("id", sessionRow.staff_id)
    .single();

  if (staffErr || !staffRow || !staffRow.is_active) {
    return null;
  }

  await supabase
    .from("staff_sessions")
    .update({ last_seen_at: new Date().toISOString() })
    .eq("id", sessionRow.id);

  return {
    id: staffRow.id,
    login: staffRow.login,
    full_name: staffRow.full_name,
    role: staffRow.role,
    shift_label: staffRow.shift_label,
    must_change_password: staffRow.must_change_password,
    is_active: staffRow.is_active,
    session_id: sessionRow.id,
  };
}
