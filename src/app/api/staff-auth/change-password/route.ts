import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  attachSessionCookie,
  createStaffSession,
  getActiveStaffFromToken,
  revokeAllStaffSessions,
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

    const body = (await req.json()) as {
      newPassword?: string;
      currentPassword?: string;
    };
    const newPassword = (body.newPassword ?? "").trim();
    const currentPassword = body.currentPassword ?? "";

    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      return NextResponse.json(
        { error: "Yangi parol kamida 8 belgi bo'lib, harf va raqamni o'z ichiga olishi kerak." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServer();

    // Majburiy almashtirishdan tashqari holatda joriy parolni tasdiqlash shart
    if (!staff.must_change_password) {
      const { data: verified } = await supabase.rpc("verify_staff_password", {
        p_login: staff.login,
        p_password: currentPassword,
      });
      const ok = Array.isArray(verified) && verified.length > 0;
      if (!ok) {
        return NextResponse.json(
          { error: "Joriy parol noto'g'ri." },
          { status: 400 }
        );
      }
    }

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
    await revokeAllStaffSessions(staff.id);

    const newToken = await createStaffSession(
      staff.id,
      req.headers.get("user-agent")
    );
    if (!newToken) {
      return NextResponse.json(
        { error: "Parol yangilandi, lekin sessiya yaratilmadi. Qayta kiring." },
        { status: 500 }
      );
    }

    const res = NextResponse.json({
      ok: true,
      staff: {
        id: staff.id,
        login: staff.login,
        full_name: staff.full_name,
        role: staff.role,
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
