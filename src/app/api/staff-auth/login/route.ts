import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { attachSessionCookie, createStaffSession } from "../_lib";
import {
  checkLoginBlocked,
  getClientIp,
  recordLoginFailure,
  recordLoginSuccess,
  tooManyAttemptsMessage,
} from "@/lib/loginRateLimit";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { login?: string; password?: string };
    const login = (body.login ?? "").trim().toLowerCase();
    const password = body.password ?? "";

    if (!login || !password) {
      return NextResponse.json(
        { error: "Login va parol kiritilishi shart." },
        { status: 400 }
      );
    }

    const limitScope = { kind: "staff" as const, account: login, ip: getClientIp(req) };
    const retryAfter = checkLoginBlocked(limitScope);
    if (retryAfter > 0) {
      return NextResponse.json(
        { error: tooManyAttemptsMessage(retryAfter) },
        { status: 429, headers: { "Retry-After": String(retryAfter) } }
      );
    }

    const supabase = getSupabaseServer();
    const { data, error } = await supabase.rpc("verify_staff_password", {
      p_login: login,
      p_password: password,
    });

    if (error) {
      return NextResponse.json(
        { error: "Kirish tekshiruvida xatolik yuz berdi." },
        { status: 500 }
      );
    }

    const staff = Array.isArray(data) ? data[0] : null;
    if (!staff) {
      recordLoginFailure(limitScope);
      return NextResponse.json(
        { error: "Login yoki parol noto'g'ri." },
        { status: 401 }
      );
    }
    recordLoginSuccess(limitScope);

    if (!staff.is_active) {
      return NextResponse.json(
        { error: "Hisob faol emas. Administratorga murojaat qiling." },
        { status: 403 }
      );
    }

    const token = await createStaffSession(
      staff.id,
      req.headers.get("user-agent")
    );

    if (!token) {
      return NextResponse.json(
        { error: "Sessiya yaratishda xatolik yuz berdi." },
        { status: 500 }
      );
    }

    const res = NextResponse.json({
      staff: {
        id: staff.id,
        login: staff.login,
        full_name: staff.full_name,
        role: staff.role,
        must_change_password: staff.must_change_password,
      },
    });
    attachSessionCookie(res, token);
    return res;
  } catch {
    return NextResponse.json(
      { error: "So'rovni qayta ishlashda xatolik." },
      { status: 400 }
    );
  }
}
