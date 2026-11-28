import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { limitNoteLength } from "@/lib/validation";
import {
  getAuthenticatedCustomer,
  isBookingOwner,
} from "@/app/api/kabinet/_lib/auth";

export async function GET() {
  const auth = await getAuthenticatedCustomer();
  if (!auth) {
    return NextResponse.json(
      { ok: false, error: "Avtorizatsiya talab qilinadi." },
      { status: 401 }
    );
  }

  const supabase = getSupabaseServer();
  const { data, error } = await supabase
    .from("booking_change_requests")
    .select(
      "id, booking_id, booking_room_id, request_type, desired_check_in, desired_check_out, reason, status, staff_reply, reviewed_at, created_at"
    )
    .eq("customer_id", auth.customer.id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { ok: false, error: "So'rovlarni yuklashda xatolik yuz berdi." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, requests: data ?? [] }, { status: 200 });
}

interface ChangeRequestPayload {
  booking_id?: string;
  booking_room_id?: string | null;
  request_type?: string;
  desired_check_in?: string | null;
  desired_check_out?: string | null;
  reason?: string;
}

export async function POST(request: Request) {
  const auth = await getAuthenticatedCustomer();
  if (!auth) {
    return NextResponse.json(
      { ok: false, error: "Avtorizatsiya talab qilinadi." },
      { status: 401 }
    );
  }

  let body: ChangeRequestPayload;
  try {
    body = (await request.json()) as ChangeRequestPayload;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Noto'g'ri JSON ma'lumoti." },
      { status: 400 }
    );
  }

  const bookingId = String(body.booking_id ?? "").trim();
  const requestType = String(body.request_type ?? "").trim();
  const reason = limitNoteLength(String(body.reason ?? "").trim(), 300);

  if (!bookingId) {
    return NextResponse.json(
      { ok: false, error: "Bron tanlanmagan." },
      { status: 400 }
    );
  }

  if (requestType !== "sana_ozgartirish" && requestType !== "bekor_qilish") {
    return NextResponse.json(
      { ok: false, error: "So'rov turi noto'g'ri." },
      { status: 400 }
    );
  }

  if (reason.length < 3) {
    return NextResponse.json(
      { ok: false, error: "Sabab kamida 3 ta belgidan iborat bo'lishi kerak." },
      { status: 400 }
    );
  }

  let desiredCheckIn: string | null = null;
  let desiredCheckOut: string | null = null;

  if (requestType === "sana_ozgartirish") {
    desiredCheckIn = String(body.desired_check_in ?? "").trim();
    desiredCheckOut = String(body.desired_check_out ?? "").trim();
    const isoRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!isoRegex.test(desiredCheckIn) || !isoRegex.test(desiredCheckOut)) {
      return NextResponse.json(
        { ok: false, error: "Yangi sanalarni YYYY-MM-DD formatida kiriting." },
        { status: 400 }
      );
    }
    const todayYmd = new Date(Date.now() + 5 * 3600_000).toISOString().slice(0, 10);
    if (desiredCheckIn < todayYmd) {
      return NextResponse.json(
        { ok: false, error: "Kirish sanasi bugungi kundan oldin bo'lishi mumkin emas." },
        { status: 400 }
      );
    }
    if (desiredCheckOut <= desiredCheckIn) {
      return NextResponse.json(
        { ok: false, error: "Chiqish sanasi kirish sanasidan keyin bo'lishi kerak." },
        { status: 400 }
      );
    }
  }

  const supabase = getSupabaseServer();
  const { data: booking, error: bookingErr } = await supabase
    .from("bookings")
    .select("id, booking_code, owner_customer_id, guest_id, status")
    .eq("id", bookingId)
    .maybeSingle();

  if (bookingErr || !booking) {
    return NextResponse.json(
      { ok: false, error: "Bron topilmadi." },
      { status: 404 }
    );
  }

  if (!isBookingOwner(booking, auth.customer)) {
    return NextResponse.json(
      { ok: false, error: "Faqat bron egasi o'zgartirish yoki bekor qilish so'rovi yuborishi mumkin." },
      { status: 403 }
    );
  }

  if (booking.status === "chiqgan" || booking.status === "bekor_qilingan") {
    return NextResponse.json(
      { ok: false, error: "Yakunlangan yoki bekor qilingan bron uchun so'rov yuborib bo'lmaydi." },
      { status: 400 }
    );
  }

  let resolvedBookingRoomId: string | null = null;
  if (body.booking_room_id) {
    const requestedRoomId = String(body.booking_room_id).trim();
    const { data: validRoom } = await supabase
      .from("booking_rooms")
      .select("id")
      .eq("id", requestedRoomId)
      .eq("booking_id", booking.id)
      .maybeSingle();
    if (!validRoom) {
      return NextResponse.json(
        { ok: false, error: "Tanlangan xona ushbu bronga tegishli emas." },
        { status: 400 }
      );
    }
    resolvedBookingRoomId = validRoom.id;
  }

  const { data: created, error: insertErr } = await supabase
    .from("booking_change_requests")
    .insert({
      booking_id: booking.id,
      booking_room_id: resolvedBookingRoomId,
      customer_id: auth.customer.id,
      request_type: requestType,
      desired_check_in: desiredCheckIn,
      desired_check_out: desiredCheckOut,
      reason,
      status: "kutilmoqda",
    })
    .select(
      "id, booking_id, request_type, desired_check_in, desired_check_out, reason, status, created_at"
    )
    .single();

  if (insertErr || !created) {
    return NextResponse.json(
      { ok: false, error: "So'rovni saqlashda xatolik yuz berdi." },
      { status: 500 }
    );
  }

  const typeLabel =
    requestType === "sana_ozgartirish"
      ? "Sana o'zgartirish so'rovi"
      : "Bronni bekor qilish so'rovi";

  await supabase.from("notifications").insert({
    title: typeLabel,
    message: limitNoteLength(
      `${booking.booking_code} broni uchun mijoz ${typeLabel.toLowerCase()} yubordi.`,
      300
    ),
    category: "veb_bron",
    target_role: "resepsionist",
    priority: "shoshilinch",
    action_url: "/bronlar",
    is_read: false,
  });

  return NextResponse.json({ ok: true, request: created }, { status: 201 });
}
