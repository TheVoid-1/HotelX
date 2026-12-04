import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  formatUzPhoneInput,
  isValidUzPhone,
  sanitizeGuestName,
} from "@/lib/validation";
import {
  attachCustomerCookie,
  createCustomerSession,
} from "@/app/api/kabinet/_lib/auth";

interface RegisterPayload {
  full_name?: string;
  phone?: string;
  password?: string;
  email?: string;
}

export async function POST(request: Request) {
  let body: RegisterPayload;
  try {
    body = (await request.json()) as RegisterPayload;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Noto'g'ri JSON ma'lumoti." },
      { status: 400 }
    );
  }

  const fullName = sanitizeGuestName(String(body.full_name ?? "")).trim();
  if (fullName.length < 2) {
    return NextResponse.json(
      { ok: false, error: "Ism kamida 2 ta harfdan iborat bo'lishi kerak." },
      { status: 400 }
    );
  }

  const formattedPhone = formatUzPhoneInput(String(body.phone ?? ""));
  if (!isValidUzPhone(formattedPhone)) {
    return NextResponse.json(
      {
        ok: false,
        error: "Telefon raqami +998 (XX) XXX-XX-XX formatida bo'lishi shart.",
      },
      { status: 400 }
    );
  }

  const password = String(body.password ?? "");
  if (password.length < 6) {
    return NextResponse.json(
      { ok: false, error: "Parol kamida 6 ta belgidan iborat bo'lishi kerak." },
      { status: 400 }
    );
  }

  const email = String(body.email ?? "").trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json(
      { ok: false, error: "Elektron pochta manzili noto'g'ri." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseServer();
  const { data, error } = await supabase.rpc("register_customer_account", {
    p_phone: formattedPhone,
    p_full_name: fullName,
    p_password: password,
    p_email: email || undefined,
  });

  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes("duplicate") || msg.includes("already") || msg.includes("unique") || msg.includes("mavjud")) {
      return NextResponse.json(
        { ok: false, error: "Bu telefon raqami allaqachon ro'yxatdan o'tgan." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { ok: false, error: "Ro'yxatdan o'tishda xatolik yuz berdi." },
      { status: 400 }
    );
  }

  const created = Array.isArray(data) ? data[0] : data;
  if (!created?.id) {
    return NextResponse.json(
      { ok: false, error: "Hisob yaratilmadi." },
      { status: 500 }
    );
  }

  const rawToken = await createCustomerSession(created.id);
  if (!rawToken) {
    return NextResponse.json(
      { ok: false, error: "Sessiya yaratishda xatolik yuz berdi." },
      { status: 500 }
    );
  }

  const { data: account } = await supabase
    .from("customer_accounts")
    .select(
      "id, full_name, phone, email, email_verified, must_change_password, is_blocked, guest_id, created_at"
    )
    .eq("id", created.id)
    .single();

  const response = NextResponse.json(
    {
      ok: true,
      customer: account ?? {
        id: created.id,
        full_name: created.full_name,
        phone: created.phone,
        email: created.email ?? null,
        email_verified: false,
        must_change_password: false,
        is_blocked: false,
        guest_id: null,
        created_at: new Date().toISOString(),
      },
    },
    { status: 201 }
  );
  attachCustomerCookie(response, rawToken);
  return response;
}
