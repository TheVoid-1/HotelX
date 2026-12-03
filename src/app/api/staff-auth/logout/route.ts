import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  clearSessionCookie,
  hashSessionToken,
  invalidateStaffSessionCache,
  STAFF_SESSION_COOKIE,
} from "../_lib";

export async function POST(req: NextRequest) {
  const token = req.cookies.get(STAFF_SESSION_COOKIE)?.value;
  if (token) {
    const supabase = getSupabaseServer();
    const tokenHash = hashSessionToken(token);
    await supabase
      .from("staff_sessions")
      .update({
        is_revoked: true,
        revoked_at: new Date().toISOString(),
      })
      .eq("token_hash", tokenHash);
    invalidateStaffSessionCache();
  }

  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
