import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { limitNoteLength } from "@/lib/validation";
import {
  isBookingOwner,
  isRealIsoDate,
  requireCustomer,
} from "@/app/api/kabinet/_lib/auth";

export async function GET() {
  const auth = await requireCustomer();
  if (!auth.ok) return auth.response;

  const { customer } = auth;
  const supabase = getSupabaseServer();

  let ownerQuery = supabase
    .from("bookings")
    .select("id, booking_code, room_id, check_in_date, check_out_date, status, owner_customer_id, guest_id");

  if (customer.guest_id) {
    ownerQuery = ownerQuery.or(
      `owner_customer_id.eq.${customer.id},guest_id.eq.${customer.guest_id}`
    );
  } else {
    ownerQuery = ownerQuery.eq("owner_customer_id", customer.id);
  }

  const [
    { data: servicesData },
    { data: ownerBookings },
    { data: myRooms },
    { data: roomsData },
  ] = await Promise.all([
    supabase
      .from("services")
      .select("id, name, category, price")
      .eq("is_active", true)
      .order("category")
      .order("name"),
    ownerQuery,
    supabase
      .from("booking_rooms")
      .select("id, booking_id, room_id, check_in_date, check_out_date, status")
      .eq("customer_account_id", customer.id),
    supabase.from("rooms").select("id, room_number, category"),
  ]);

  const ownerIds = new Set((ownerBookings ?? []).map((b) => b.id));
  const extraIds = Array.from(
    new Set(
      (myRooms ?? [])
        .map((r) => r.booking_id)
        .filter((id) => !ownerIds.has(id))
    )
  );

  let nonOwnerBookings: NonNullable<typeof ownerBookings> = [];
  if (extraIds.length > 0) {
    const { data } = await supabase
      .from("bookings")
      .select("id, booking_code, room_id, check_in_date, check_out_date, status, owner_customer_id, guest_id")
      .in("id", extraIds);
    nonOwnerBookings = data ?? [];
  }

  const allBookings = [...(ownerBookings ?? []), ...nonOwnerBookings];
  const roomMap = new Map((roomsData ?? []).map((r) => [r.id, r]));

  const eligibleStays = allBookings
    .filter((b) => b.status === "kutilmoqda" || b.status === "joylashgan")
    .map((b) => {
      const r = roomMap.get(b.room_id);
      const assignedRoom = (myRooms ?? []).find((mr) => mr.booking_id === b.id);
      const assignedRoomInfo = assignedRoom
        ? roomMap.get(assignedRoom.room_id)
        : null;
      return {
        booking_id: b.id,
        booking_code: b.booking_code,
        booking_room_id: assignedRoom?.id ?? null,
        room_number: assignedRoomInfo?.room_number ?? r?.room_number ?? "",
        room_category: assignedRoomInfo?.category ?? r?.category ?? "",
        check_in_date: b.check_in_date,
        check_out_date: b.check_out_date,
        status: b.status,
      };
    });

  // Service requests owned by customer or on customer's owned bookings
  const ownedBookingIds = (ownerBookings ?? []).map((b) => b.id);
  const myRoomIds = new Set((myRooms ?? []).map((r) => r.id));

  let srQuery = supabase
    .from("service_requests")
    .select(
      "id, booking_id, booking_room_id, customer_id, service_id, service_name_snapshot, unit_price_snapshot, quantity, requested_date, requested_time, guest_note, proposed_price, price_consent_status, status, rejection_reason, staff_reply, charge_recorded, created_at, updated_at"
    )
    .order("created_at", { ascending: false });

  if (ownedBookingIds.length > 0) {
    srQuery = srQuery.or(
      `customer_id.eq.${customer.id},booking_id.in.(${ownedBookingIds.join(",")})`
    );
  } else {
    srQuery = srQuery.eq("customer_id", customer.id);
  }

  const { data: requestsData } = await srQuery;
  const bookingMap = new Map(allBookings.map((b) => [b.id, b]));

  const filteredRequests = (requestsData ?? [])
    .filter((sr) => {
      const b = bookingMap.get(sr.booking_id);
      if (b && isBookingOwner(b, customer)) return true;
      if (sr.customer_id === customer.id) return true;
      if (sr.booking_room_id && myRoomIds.has(sr.booking_room_id)) return true;
      return false;
    })
    .map((sr) => {
      const b = bookingMap.get(sr.booking_id);
      return {
        ...sr,
        booking_code: b?.booking_code ?? "",
      };
    });

  return NextResponse.json(
    {
      ok: true,
      services: servicesData ?? [],
      eligible_stays: eligibleStays,
      requests: filteredRequests,
    },
    { status: 200 }
  );
}

interface CreateServiceRequestPayload {
  booking_id?: string;
  booking_room_id?: string | null;
  service_id?: string;
  quantity?: number;
  requested_date?: string | null;
  requested_time?: string | null;
  guest_note?: string | null;
}

export async function POST(request: Request) {
  const auth = await requireCustomer();
  if (!auth.ok) return auth.response;

  let body: CreateServiceRequestPayload;
  try {
    body = (await request.json()) as CreateServiceRequestPayload;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Noto'g'ri JSON ma'lumoti." },
      { status: 400 }
    );
  }

  const bookingId = String(body.booking_id ?? "").trim();
  const serviceId = String(body.service_id ?? "").trim();
  const rawQty = Number(body.quantity ?? 1);
  if (!Number.isFinite(rawQty) || rawQty < 1 || rawQty > 20) {
    return NextResponse.json(
      { ok: false, error: "Miqdor 1 dan 20 gacha bo'lgan son bo'lishi kerak." },
      { status: 400 }
    );
  }
  const quantity = Math.round(rawQty);
  const guestNote = body.guest_note
    ? limitNoteLength(String(body.guest_note).trim(), 300)
    : null;
  const requestedDate = body.requested_date ? String(body.requested_date).trim() : null;
  const requestedTime = body.requested_time
    ? String(body.requested_time).trim().slice(0, 5)
    : null;
  if (requestedDate && !isRealIsoDate(requestedDate)) {
    return NextResponse.json(
      { ok: false, error: "Xizmat sanasi noto'g'ri." },
      { status: 400 }
    );
  }
  if (requestedTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(requestedTime)) {
    return NextResponse.json(
      { ok: false, error: "Xizmat vaqti HH:MM formatida bo'lishi kerak." },
      { status: 400 }
    );
  }

  if (!bookingId || !serviceId) {
    return NextResponse.json(
      { ok: false, error: "Bron va xizmatni tanlash shart." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseServer();
  const [{ data: booking }, { data: service }, { data: myRoom }] =
    await Promise.all([
      supabase
        .from("bookings")
        .select("id, booking_code, owner_customer_id, guest_id, status")
        .eq("id", bookingId)
        .maybeSingle(),
      supabase
        .from("services")
        .select("id, name, price, is_active")
        .eq("id", serviceId)
        .eq("is_active", true)
        .maybeSingle(),
      supabase
        .from("booking_rooms")
        .select("id")
        .eq("booking_id", bookingId)
        .eq("customer_account_id", auth.customer.id)
        .in("status", ["kutilmoqda", "joylashgan"])
        .limit(1)
        .maybeSingle(),
    ]);

  if (!booking) {
    return NextResponse.json(
      { ok: false, error: "Bron topilmadi." },
      { status: 404 }
    );
  }

  const owner = isBookingOwner(booking, auth.customer);
  if (!owner && !myRoom) {
    return NextResponse.json(
      { ok: false, error: "Ushbu bronga xizmat buyurtma berish huquqi yo'q." },
      { status: 403 }
    );
  }

  if (booking.status !== "kutilmoqda" && booking.status !== "joylashgan") {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Faqat tasdiqlangan (kutilmoqda) yoki faol (joylashgan) bronlar uchun xizmat so'rovi yuborish mumkin.",
      },
      { status: 400 }
    );
  }

  if (!service) {
    return NextResponse.json(
      { ok: false, error: "Tanlangan xizmat topilmadi yoki faol emas." },
      { status: 404 }
    );
  }

  let resolvedBookingRoomId: string | null = myRoom?.id ?? null;
  if (body.booking_room_id) {
    const requestedRoomId = String(body.booking_room_id).trim();
    const { data: validRoom } = await supabase
      .from("booking_rooms")
      .select("id, customer_account_id, status")
      .eq("id", requestedRoomId)
      .eq("booking_id", booking.id)
      .maybeSingle();
    if (!validRoom || (!owner && validRoom.customer_account_id !== auth.customer.id)) {
      return NextResponse.json(
        { ok: false, error: "Tanlangan xona ushbu bronga tegishli emas." },
        { status: 400 }
      );
    }
    if (validRoom.status !== "kutilmoqda" && validRoom.status !== "joylashgan") {
      return NextResponse.json(
        { ok: false, error: "Tanlangan xona ushbu bronga tegishli emas." },
        { status: 400 }
      );
    }
    resolvedBookingRoomId = validRoom.id;
  }

  const { data: created, error: insertErr } = await supabase
    .from("service_requests")
    .insert({
      booking_id: booking.id,
      booking_room_id: resolvedBookingRoomId,
      service_id: service.id,
      customer_id: auth.customer.id,
      service_name_snapshot: service.name,
      unit_price_snapshot: service.price,
      quantity,
      requested_date: requestedDate || null,
      requested_time: requestedTime || null,
      guest_note: guestNote,
      status: "yangi",
      price_consent_status: "kerak_emas",
      charge_recorded: false,
    })
    .select("*")
    .single();

  if (insertErr || !created) {
    return NextResponse.json(
      { ok: false, error: "Xizmat so'rovini yuborishda xatolik yuz berdi." },
      { status: 500 }
    );
  }

  await supabase.from("notifications").insert({
    title: "Yangi xizmat so'rovi",
    message: limitNoteLength(
      `${booking.booking_code}: ${service.name} (${quantity}x) buyurtma qilindi.`,
      300
    ),
    category: "xizmat",
    target_role: "resepsionist",
    priority: "muhim",
    action_url: "/xizmatlar",
    is_read: false,
  });

  return NextResponse.json({ ok: true, service_request: created }, { status: 201 });
}
