import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  attachSessionCookie,
  generateSessionToken,
  hashSessionToken,
} from "../_lib";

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
      return NextResponse.json(
        { error: "Login yoki parol noto'g'ri." },
        { status: 401 }
      );
    }

    if (!staff.is_active) {
      return NextResponse.json(
        { error: "Hisob faol emas. Administratorga murojaat qiling." },
        { status: 403 }
      );
    }

    const token = generateSessionToken();
    const tokenHash = hashSessionToken(token);

    const { error: sessErr } = await supabase.from("staff_sessions").insert({
      staff_id: staff.id,
      token_hash: tokenHash,
      is_revoked: false,
    });

    if (sessErr) {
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
        shift_label: staff.shift_label,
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
