import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  clearCustomerCookie,
  CUSTOMER_COOKIE_NAME,
  hashSessionToken,
} from "@/app/api/kabinet/_lib/auth";

export async function POST() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(CUSTOMER_COOKIE_NAME)?.value;

  if (rawToken) {
    const supabase = getSupabaseServer();
    await supabase
      .from("customer_sessions")
      .update({
        is_revoked: true,
        revoked_at: new Date().toISOString(),
      })
      .eq("token_hash", hashSessionToken(rawToken));
  }

  const response = NextResponse.json({ ok: true }, { status: 200 });
  clearCustomerCookie(response);
  return response;
}
