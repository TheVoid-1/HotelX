import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  attachSessionCookie,
  generateSessionToken,
  getActiveStaffFromToken,
  hashSessionToken,
  STAFF_SESSION_COOKIE,
} from "../_lib";

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get(STAFF_SESSION_COOKIE)?.value;
    const staff = await getActiveStaffFromToken(token);

    if (!staff) {
      return NextResponse.json(
        { error: "Avval tizimga kiring." },
        { status: 401 }
      );
    }

    const body = (await req.json()) as { newPassword?: string };
    const newPassword = (body.newPassword ?? "").trim();

    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: "Yangi parol kamida 6 ta belgidan iborat bo'lishi kerak." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServer();
    const { error: pwdErr } = await supabase.rpc("set_staff_password", {
      p_staff_id: staff.id,
      p_new_password: newPassword,
      p_must_change: false,
    });

    if (pwdErr) {
      return NextResponse.json(
        { error: "Parolni yangilashda xatolik yuz berdi." },
        { status: 500 }
      );
    }

    // Revoke old sessions for this staff member and issue a fresh session
    await supabase
      .from("staff_sessions")
      .update({
        is_revoked: true,
        revoked_at: new Date().toISOString(),
      })
      .eq("staff_id", staff.id)
      .eq("is_revoked", false);

    const newToken = generateSessionToken();
    const newTokenHash = hashSessionToken(newToken);
    await supabase.from("staff_sessions").insert({
      staff_id: staff.id,
      token_hash: newTokenHash,
      is_revoked: false,
    });

    const res = NextResponse.json({
      ok: true,
      staff: {
        id: staff.id,
        login: staff.login,
        full_name: staff.full_name,
        role: staff.role,
        shift_label: staff.shift_label,
        must_change_password: false,
      },
    });
    attachSessionCookie(res, newToken);
    return res;
  } catch {
    return NextResponse.json(
      { error: "Parolni o'zgartirishda xatolik." },
      { status: 400 }
    );
  }
}
