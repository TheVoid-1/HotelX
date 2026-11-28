import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { sanitizeGuestName } from "@/lib/validation";
import { getAuthenticatedCustomer } from "@/app/api/kabinet/_lib/auth";

export async function GET() {
  const auth = await getAuthenticatedCustomer();
  if (!auth) {
    return NextResponse.json(
      { ok: false, error: "Avtorizatsiya talab qilinadi." },
      { status: 401 }
    );
  }
  return NextResponse.json({ ok: true, customer: auth.customer }, { status: 200 });
}

interface ProfileUpdatePayload {
  full_name?: string;
  email?: string | null;
}

export async function PATCH(request: Request) {
  const auth = await getAuthenticatedCustomer();
  if (!auth) {
    return NextResponse.json(
      { ok: false, error: "Avtorizatsiya talab qilinadi." },
      { status: 401 }
    );
  }

  let body: ProfileUpdatePayload;
  try {
    body = (await request.json()) as ProfileUpdatePayload;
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

  const email = body.email ? String(body.email).trim() : null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json(
      { ok: false, error: "Elektron pochta manzili noto'g'ri." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseServer();
  const { data: updated, error } = await supabase
    .from("customer_accounts")
    .update({
      full_name: fullName,
      email,
    })
    .eq("id", auth.customer.id)
    .select(
      "id, full_name, phone, email, email_verified, must_change_password, is_blocked, guest_id, created_at"
    )
    .single();

  if (error || !updated) {
    return NextResponse.json(
      { ok: false, error: "Profilni yangilashda xatolik yuz berdi." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, customer: updated }, { status: 200 });
}
