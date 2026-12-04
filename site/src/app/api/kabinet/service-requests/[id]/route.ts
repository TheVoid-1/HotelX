import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { isBookingOwner, requireCustomer } from "@/app/api/kabinet/_lib/auth";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireCustomer();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const supabase = getSupabaseServer();

  const { data: sr, error } = await supabase
    .from("service_requests")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !sr) {
    return NextResponse.json(
      { ok: false, error: "Xizmat so'rovi topilmadi." },
      { status: 404 }
    );
  }

  const { data: booking } = await supabase
    .from("bookings")
    .select("id, booking_code, owner_customer_id, guest_id")
    .eq("id", sr.booking_id)
    .maybeSingle();

  const owner = booking ? isBookingOwner(booking, auth.customer) : false;
  if (sr.customer_id !== auth.customer.id && !owner) {
    return NextResponse.json(
      { ok: false, error: "Ushbu so'rovga kirish huquqi yo'q." },
      { status: 403 }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      service_request: {
        ...sr,
        booking_code: booking?.booking_code ?? "",
      },
    },
    { status: 200 }
  );
}

interface ConsentPayload {
  price_consent_status?: "rozilik_berildi" | "rad_etildi";
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireCustomer();
  if (!auth.ok) return auth.response;

  let body: ConsentPayload;
  try {
    body = (await request.json()) as ConsentPayload;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Noto'g'ri JSON ma'lumoti." },
      { status: 400 }
    );
  }

  const decision = body.price_consent_status;
  if (decision !== "rozilik_berildi" && decision !== "rad_etildi") {
    return NextResponse.json(
      { ok: false, error: "Noto'g'ri rozilik holati." },
      { status: 400 }
    );
  }

  const { id } = await context.params;
  const supabase = getSupabaseServer();

  const { data: sr } = await supabase
    .from("service_requests")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!sr) {
    return NextResponse.json(
      { ok: false, error: "Xizmat so'rovi topilmadi." },
      { status: 404 }
    );
  }

  const { data: booking } = await supabase
    .from("bookings")
    .select("id, booking_code, owner_customer_id, guest_id")
    .eq("id", sr.booking_id)
    .maybeSingle();

  const owner = booking ? isBookingOwner(booking, auth.customer) : false;
  if (sr.customer_id !== auth.customer.id && !owner) {
    return NextResponse.json(
      { ok: false, error: "Ushbu so'rovga kirish huquqi yo'q." },
      { status: 403 }
    );
  }

  if (
    sr.status === "bajarildi" ||
    sr.status === "bekor_qilingan" ||
    sr.status === "rad_etilgan"
  ) {
    return NextResponse.json(
      { ok: false, error: "Yakunlangan so'rov uchun narx javobini o'zgartirib bo'lmaydi." },
      { status: 400 }
    );
  }

  if (sr.price_consent_status !== "kutilmoqda" || sr.proposed_price === null) {
    return NextResponse.json(
      { ok: false, error: "Bu so'rov uchun narx tasdiqlash kutilmayapti." },
      { status: 400 }
    );
  }

  const { data: updated, error: updateErr } = await supabase
    .from("service_requests")
    .update({
      price_consent_status: decision,
      updated_at: new Date().toISOString(),
    })
    .eq("id", sr.id)
    .eq("price_consent_status", "kutilmoqda")
    .select("*")
    .maybeSingle();

  if (updateErr) {
    return NextResponse.json(
      { ok: false, error: "Javobni saqlashda xatolik yuz berdi." },
      { status: 500 }
    );
  }

  if (!updated) {
    return NextResponse.json(
      { ok: false, error: "Bu so'rov uchun narx allaqachon tasdiqlangan yoki rad etilgan." },
      { status: 409 }
    );
  }

  await supabase.from("notifications").insert({
    category: "xizmat",
    target_role: "resepsionist",
    priority: "muhim",
    action_url: "/xizmatlar",
    title: decision === "rozilik_berildi" ? "Mijoz narxga rozi bo'ldi" : "Mijoz narxni rad etdi",
    message: `${booking?.booking_code ?? sr.booking_id}: ${sr.service_name_snapshot} (${sr.proposed_price} so'm) — ${auth.customer.full_name}`,
    is_read: false,
  });

  return NextResponse.json(
    {
      ok: true,
      service_request: {
        ...updated,
        booking_code: booking?.booking_code ?? "",
      },
    },
    { status: 200 }
  );
}
