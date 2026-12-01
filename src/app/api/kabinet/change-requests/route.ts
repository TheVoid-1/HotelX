import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { limitNoteLength } from "@/lib/validation";
import {
  isBookingOwner,
  isRealIsoDate,
  requireCustomer,
  tashkentTodayIso,
} from "@/app/api/kabinet/_lib/auth";

export async function GET() {
  const auth = await requireCustomer();
  if (!auth.ok) return auth.response;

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
  const auth = await requireCustomer();
  if (!auth.ok) return auth.response;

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
    if (!isRealIsoDate(desiredCheckIn) || !isRealIsoDate(desiredCheckOut)) {
      return NextResponse.json(
        { ok: false, error: "Yangi sanalar haqiqiy sana (YYYY-MM-DD) bo'lishi kerak." },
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
    .select("id, booking_code, owner_customer_id, guest_id, status, check_in_date, check_out_date")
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

  if (requestType === "sana_ozgartirish" && desiredCheckIn && desiredCheckOut) {
    const todayYmd = tashkentTodayIso();
    if (booking.status === "joylashgan") {
      // Joylashgan mehmon faqat chiqish sanasini o'zgartira (uzaytira/qisqartira) oladi
      if (desiredCheckIn !== booking.check_in_date) {
        return NextResponse.json(
          {
            ok: false,
            error: "Siz allaqachon joylashgansiz: faqat chiqish sanasini o'zgartirish mumkin.",
          },
          { status: 400 }
        );
      }
      if (desiredCheckOut <= todayYmd) {
        return NextResponse.json(
          { ok: false, error: "Yangi chiqish sanasi bugundan keyin bo'lishi kerak." },
          { status: 400 }
        );
      }
    } else if (desiredCheckIn < todayYmd) {
      return NextResponse.json(
        { ok: false, error: "Kirish sanasi bugungi kundan oldin bo'lishi mumkin emas." },
        { status: 400 }
      );
    }
    if (
      desiredCheckIn === booking.check_in_date &&
      desiredCheckOut === booking.check_out_date
    ) {
      return NextResponse.json(
        { ok: false, error: "Yangi sanalar joriy sanalardan farq qilishi kerak." },
        { status: 400 }
      );
    }
  }

  const { data: pendingSame } = await supabase
    .from("booking_change_requests")
    .select("id")
    .eq("booking_id", booking.id)
    .eq("request_type", requestType)
    .eq("status", "kutilmoqda")
    .limit(1);
  if (pendingSame && pendingSame.length > 0) {
    return NextResponse.json(
      { ok: false, error: "Bu bron uchun shu turdagi so'rov allaqachon ko'rib chiqilmoqda." },
      { status: 409 }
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
