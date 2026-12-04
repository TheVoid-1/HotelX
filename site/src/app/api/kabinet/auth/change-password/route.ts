import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  attachCustomerCookie,
  createCustomerSession,
  getAuthenticatedCustomer,
} from "@/app/api/kabinet/_lib/auth";

interface ChangePasswordPayload {
  current_password?: string;
  new_password?: string;
}

export async function POST(request: Request) {
  const auth = await getAuthenticatedCustomer();
  if (!auth) {
    return NextResponse.json(
      { ok: false, error: "Avtorizatsiya talab qilinadi." },
      { status: 401 }
    );
  }

  let body: ChangePasswordPayload;
  try {
    body = (await request.json()) as ChangePasswordPayload;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Noto'g'ri JSON ma'lumoti." },
      { status: 400 }
    );
  }

  const currentPassword = String(body.current_password ?? "");
  const newPassword = String(body.new_password ?? "");

  if (!currentPassword) {
    return NextResponse.json(
      { ok: false, error: "Joriy parolni kiriting." },
      { status: 400 }
    );
  }

  if (newPassword.length < 6) {
    return NextResponse.json(
      { ok: false, error: "Yangi parol kamida 6 ta belgidan iborat bo'lishi kerak." },
      { status: 400 }
    );
  }
  if (newPassword === currentPassword) {
    return NextResponse.json(
      { ok: false, error: "Yangi parol joriy paroldan farq qilishi kerak." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseServer();
  const { data: verified, error: verifyErr } = await supabase.rpc(
    "verify_customer_password",
    {
      p_phone: auth.customer.phone,
      p_password: currentPassword,
    }
  );

  const account = Array.isArray(verified) ? verified[0] : verified;
  if (verifyErr || !account) {
    return NextResponse.json(
      { ok: false, error: "Joriy parol noto'g'ri." },
      { status: 400 }
    );
  }

  const { error: updateErr } = await supabase.rpc("set_customer_password", {
    p_customer_id: auth.customer.id,
    p_new_password: newPassword,
    p_must_change: false,
  });

  if (updateErr) {
    return NextResponse.json(
      { ok: false, error: "Parolni yangilashda xatolik yuz berdi." },
      { status: 500 }
    );
  }

  // Barcha eski sessiyalarni (shu jumladan boshqa qurilmalardagi) bekor qilib, yangisini berish
  await supabase
    .from("customer_sessions")
    .update({ is_revoked: true, revoked_at: new Date().toISOString() })
    .eq("customer_id", auth.customer.id)
    .eq("is_revoked", false);

  const rawToken = await createCustomerSession(auth.customer.id);
  const response = NextResponse.json(
    { ok: true, relogin_required: !rawToken },
    { status: 200 }
  );
  if (rawToken) attachCustomerCookie(response, rawToken);
  return response;
}
