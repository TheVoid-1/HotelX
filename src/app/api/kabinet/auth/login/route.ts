import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { formatUzPhoneInput, isValidUzPhone } from "@/lib/validation";
import {
  attachCustomerCookie,
  createCustomerSession,
} from "@/app/api/kabinet/_lib/auth";
import {
  checkLoginBlocked,
  getClientIp,
  recordLoginFailure,
  recordLoginSuccess,
  tooManyAttemptsMessage,
} from "@/lib/loginRateLimit";

interface LoginPayload {
  phone?: string;
  password?: string;
}

export async function POST(request: Request) {
  let body: LoginPayload;
  try {
    body = (await request.json()) as LoginPayload;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Noto'g'ri JSON ma'lumoti." },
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
  if (!password) {
    return NextResponse.json(
      { ok: false, error: "Parolni kiriting." },
      { status: 400 }
    );
  }

  const limitScope = {
    kind: "customer" as const,
    account: formattedPhone,
    ip: getClientIp(request),
  };
  const retryAfter = checkLoginBlocked(limitScope);
  if (retryAfter > 0) {
    return NextResponse.json(
      { ok: false, error: tooManyAttemptsMessage(retryAfter) },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }

  const supabase = getSupabaseServer();
  const { data, error } = await supabase.rpc("verify_customer_password", {
    p_phone: formattedPhone,
    p_password: password,
  });

  if (error) {
    return NextResponse.json(
      { ok: false, error: "Kirishda xatolik yuz berdi." },
      { status: 500 }
    );
  }

  const account = Array.isArray(data) ? data[0] : data;
  if (!account) {
    recordLoginFailure(limitScope);
    return NextResponse.json(
      { ok: false, error: "Telefon raqami yoki parol noto'g'ri." },
      { status: 401 }
    );
  }
  recordLoginSuccess(limitScope);

  if (account.is_blocked) {
    return NextResponse.json(
      { ok: false, error: "Hisobingiz vaqtincha bloklangan. Resepsion bilan bog'laning." },
      { status: 403 }
    );
  }

  const rawToken = await createCustomerSession(account.id);
  if (!rawToken) {
    return NextResponse.json(
      { ok: false, error: "Sessiya yaratishda xatolik yuz berdi." },
      { status: 500 }
    );
  }

  const response = NextResponse.json(
    {
      ok: true,
      customer: {
        id: account.id,
        full_name: account.full_name,
        phone: account.phone,
        email: account.email ?? null,
        email_verified: account.email_verified,
        must_change_password: account.must_change_password,
        is_blocked: account.is_blocked,
        guest_id: account.guest_id ?? null,
      },
    },
    { status: 200 }
  );
  attachCustomerCookie(response, rawToken);
  return response;
}
