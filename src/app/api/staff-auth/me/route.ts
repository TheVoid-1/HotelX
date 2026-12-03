import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  clearSessionCookie,
  getActiveStaffFromToken,
  STAFF_SESSION_COOKIE,
} from "../_lib";

export async function GET(req: NextRequest) {
  const token = req.cookies.get(STAFF_SESSION_COOKIE)?.value;
  const staff = await getActiveStaffFromToken(token);

  if (!staff) {
    const res = NextResponse.json(
      { error: "Sessiya faol emas yoki bekor qilingan." },
      { status: 401 }
    );
    clearSessionCookie(res);
    return res;
  }

  const { data: av } = await getSupabaseServer()
    .from("staff")
    .select("avatar_url")
    .eq("id", staff.id)
    .maybeSingle();

  return NextResponse.json({
    staff: {
      avatar_url: av?.avatar_url ?? null,
      id: staff.id,
      login: staff.login,
      full_name: staff.full_name,
      role: staff.role,
      must_change_password: staff.must_change_password,
    },
  });
}
