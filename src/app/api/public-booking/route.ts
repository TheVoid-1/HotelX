import { NextResponse } from "next/server";
import type { BoardType } from "@/types/pms";
import { getSupabaseServer } from "@/lib/supabase/server";
import { getAuthenticatedCustomer } from "@/app/api/kabinet/_lib/auth";
import {
  formatUzPhoneInput,
  isValidUzPhone,
  limitNoteLength,
  sanitizeGuestName,
} from "@/lib/validation";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function getSupabaseServerClient() {
  return getSupabaseServer();
}

/** Haqiqiy kalendar sanasi (2026-02-31 kabi sanalar rad etiladi) */
function isRealIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
  );
}

function diffNightsUtc(checkIn: string, checkOut: string): number {
  const [y1, m1, d1] = checkIn.split("-").map(Number);
  const [y2, m2, d2] = checkOut.split("-").map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return 0;
  return Math.round(
    (Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000
  );
}

const VALID_BOARDS: BoardType[] = ["RO", "BB", "HB", "FB"];

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  const supabase = getSupabaseServerClient();

  const [{ data: rooms, error: roomsErr }, { data: services, error: srvErr }] =
    await Promise.all([
      supabase
        .from("rooms")
        .select("id, room_number, floor, category, base_price, capacity, is_vip")
        .eq("operational_status", "faol")
        .order("room_number"),
      supabase
        .from("services")
        .select("id, name, category, price")
        .eq("is_active", true)
        .eq("show_on_public_site", true)
        .order("name"),
    ]);

  if (roomsErr || srvErr) {
    return NextResponse.json(
      { ok: false, error: "Ma'lumotlarni yuklashda xatolik yuz berdi." },
      { status: 500, headers: CORS_HEADERS }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      rooms: rooms ?? [],
      services: services ?? [],
    },
    { status: 200, headers: CORS_HEADERS }
  );
}

interface PublicBookingPayload {
  full_name?: string;
  guestName?: string;
  name?: string;
  phone?: string;
  email?: string;
  room_id?: string;
  room_number?: string;
  room_category?: string;
  roomName?: string;
  check_in_date?: string;
  checkIn?: string;
  check_out_date?: string;
  checkOut?: string;
  room_count?: number | string;
  roomCount?: number | string;
  board_type?: string;
  boardType?: string;
  notes?: string;
}

export async function POST(request: Request) {
  let body: PublicBookingPayload;
  try {
    body = (await request.json()) as PublicBookingPayload;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Yuborilgan JSON ma'lumoti noto'g'ri." },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const rawName = body.full_name ?? body.guestName ?? body.name ?? "";
  const fullName = sanitizeGuestName(String(rawName)).trim();
  if (fullName.length < 2) {
    return NextResponse.json(
      { ok: false, error: "Mehmon ismi kamida 2 ta harfdan iborat bo'lishi kerak." },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const formattedPhone = formatUzPhoneInput(String(body.phone ?? ""));
  if (!isValidUzPhone(formattedPhone)) {
    return NextResponse.json(
      {
        ok: false,
        error: "Telefon raqami +998 (XX) XXX-XX-XX formatida bo'lishi shart.",
      },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const checkIn = String(body.check_in_date ?? body.checkIn ?? "").trim();
  const checkOut = String(body.check_out_date ?? body.checkOut ?? "").trim();
  if (!isRealIsoDate(checkIn) || !isRealIsoDate(checkOut)) {
    return NextResponse.json(
      {
        ok: false,
        error: "Kirish va chiqish sanalari haqiqiy sana (YYYY-MM-DD) bo'lishi kerak.",
      },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const todayYmd = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tashkent",
  }).format(new Date());
  if (checkIn < todayYmd) {
    return NextResponse.json(
      {
        ok: false,
        error: "Kirish sanasi bugungi kundan oldin bo'lishi mumkin emas.",
      },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const nights = diffNightsUtc(checkIn, checkOut);
  if (nights <= 0 || nights > 90) {
    return NextResponse.json(
      {
        ok: false,
        error: "Chiqish sanasi kirish sanasidan keyin bo'lishi kerak (1–90 kecha).",
      },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const rawRoomCount = Number(body.room_count ?? body.roomCount ?? 1);
  const roomCount = Number.isFinite(rawRoomCount)
    ? Math.min(10, Math.max(1, Math.round(rawRoomCount)))
    : 1;

  const rawBoard = String(body.board_type ?? body.boardType ?? "RO").toUpperCase();
  const boardType: BoardType = VALID_BOARDS.includes(rawBoard as BoardType)
    ? (rawBoard as BoardType)
    : "RO";

  const supabase = getSupabaseServerClient();

  // Faol xonalar ro'yxatidan mos xonani topish (inventarni band qilmasdan faqat taklif etilayotgan xonani biriktirish)
  const { data: activeRooms, error: roomsError } = await supabase
    .from("rooms")
    .select("id, room_number, category, base_price, operational_status")
    .eq("operational_status", "faol")
    .order("room_number");

  if (roomsError || !activeRooms || activeRooms.length === 0) {
    return NextResponse.json(
      { ok: false, error: "Hozircha faol xonalar mavjud emas." },
      { status: 503, headers: CORS_HEADERS }
    );
  }

  const requestedCategory = String(
    body.room_category ?? body.roomName ?? ""
  )
    .trim()
    .toLowerCase();

  let targetRoom =
    (body.room_id
      ? activeRooms.find((r) => r.id === body.room_id)
      : undefined) ??
    (body.room_number
      ? activeRooms.find((r) => r.room_number === String(body.room_number).trim())
      : undefined) ??
    (requestedCategory
      ? activeRooms.find(
          (r) =>
            r.category.toLowerCase().includes(requestedCategory) ||
            requestedCategory.includes(r.category.toLowerCase())
        )
      : undefined);

  if (!targetRoom) {
    // Agar hotelx-resort dagi marketing nom kelgan bo'lsa (masalan "Deluxe Garden Suite"), mos toifa qidiriladi
    if (requestedCategory.includes("villa")) {
      targetRoom = activeRooms.find((r) => r.category.toLowerCase().includes("villa"));
    } else if (requestedCategory.includes("penthouse") || requestedCategory.includes("presidential")) {
      targetRoom = activeRooms.find(
        (r) =>
          r.category.toLowerCase().includes("presidential") ||
          r.category.toLowerCase().includes("skyline")
      );
    } else if (requestedCategory.includes("deluxe") || requestedCategory.includes("garden")) {
      targetRoom = activeRooms.find(
        (r) =>
          r.category.toLowerCase().includes("garden") ||
          r.category.toLowerCase().includes("deluxe")
      );
    }
  }

  if (!targetRoom) {
    if (body.room_id || body.room_number || requestedCategory) {
      return NextResponse.json(
        { ok: false, error: "Tanlangan xona yoki toifa faol ro'yxatda topilmadi." },
        { status: 400, headers: CORS_HEADERS }
      );
    }
    targetRoom = activeRooms[0];
  }

  // Avtorizatsiyadan o'tgan mijozni aniqlash
  let authCustomer: Awaited<ReturnType<typeof getAuthenticatedCustomer>> = null;
  try {
    authCustomer = await getAuthenticatedCustomer();
  } catch {
    authCustomer = null;
  }
  const customer = authCustomer?.customer ?? null;
  const ownerCustomerId: string | null = customer?.id ?? null;

  // Mehmon profilini aniqlash (IDOR himoyasi):
  // - akkaunti mehmonga bog'langan mijoz -> faqat o'z guest_id si
  // - akkaunt telefoni yuborilgan telefon bilan bir xil -> shu telefon bo'yicha mehmon
  // - boshqa holatda begona mehmon profiliga HECH QACHON bog'lanmaydi
  let guestId: string | null = null;
  let linkGuestToAccount = false;

  if (customer?.guest_id) {
    guestId = customer.guest_id;
  } else {
    const { data: existingGuest } = await supabase
      .from("guests")
      .select("id")
      .eq("phone", formattedPhone)
      .maybeSingle();
    guestId = existingGuest?.id ?? null;

    const phoneBelongsToCustomer =
      customer !== null &&
      formatUzPhoneInput(customer.phone) === formattedPhone;

    if (customer && !phoneBelongsToCustomer && guestId) {
      // Begona telefon: mavjud mehmonga biriktirmaymiz, yangi profil ochamiz
      guestId = null;
    }
    linkGuestToAccount = Boolean(customer && phoneBelongsToCustomer);
  }

  if (!guestId) {
    const guestNote = body.email
      ? limitNoteLength(`Veb-sayt pochtasi: ${String(body.email).trim()}`, 300)
      : null;

    const { data: createdGuest, error: guestErr } = await supabase
      .from("guests")
      .insert({
        full_name: fullName,
        phone: formattedPhone,
        passport_serial: null,
        is_vip: false,
        notes: guestNote,
      })
      .select("id")
      .single();

    if (guestErr || !createdGuest) {
      return NextResponse.json(
        { ok: false, error: "Mehmon profilini yaratishda xatolik yuz berdi." },
        { status: 500, headers: CORS_HEADERS }
      );
    }
    guestId = createdGuest.id;
  }

  if (customer && !customer.guest_id && linkGuestToAccount && guestId) {
    // Faqat guest_id hali bo'sh bo'lsa (poyga holatida ustidan yozmaslik uchun)
    await supabase
      .from("customer_accounts")
      .update({ guest_id: guestId })
      .eq("id", customer.id)
      .is("guest_id", null);
  }

  const noteParts: string[] = [];
  if (requestedCategory) {
    noteParts.push(`Sayt tanlovi: ${body.room_category ?? body.roomName}`);
  }
  if (body.email) {
    noteParts.push(`Email: ${String(body.email).trim()}`);
  }
  if (body.notes) {
    noteParts.push(String(body.notes).trim());
  }
  const combinedNotes = noteParts.length
    ? limitNoteLength(noteParts.join(" · "), 300)
    : null;

  // Narx: faqat yashash (kecha x xona narxi x xonalar soni). Ovqatlanish turi va
  // qiziqtirgan xizmat resepsion tasdiqlaganda alohida kelishiladi.
  const totalAmount = nights * targetRoom.base_price * roomCount;

  const { data: codeData } = await supabase.rpc("next_booking_code", {
    p_prefix: "WB",
  });
  const bookingCode =
    typeof codeData === "string" && codeData
      ? codeData
      : `WB-${Date.now().toString().slice(-8)}`;

  // Qat'iy qoida: veb-onlayn bronlar "tasdiqlash_kutilmoqda" holatida tushadi va inventarni band qilmaydi
  const { data: insertedBooking, error: bookingErr } = await supabase
    .from("bookings")
    .insert({
      booking_code: bookingCode,
      guest_id: guestId,
      owner_customer_id: ownerCustomerId,
      room_id: targetRoom.id,
      check_in_date: checkIn,
      check_out_date: checkOut,
      board_type: boardType,
      source: "veb_onlayn",
      status: "tasdiqlash_kutilmoqda",
      total_amount: totalAmount,
      paid_amount: 0,
      notes: combinedNotes,
      created_by: null,
    })
    .select("id, booking_code, status, total_amount, check_in_date, check_out_date")
    .single();

  if (bookingErr || !insertedBooking) {
    return NextResponse.json(
      { ok: false, error: "Veb-bron so'rovini saqlashda xatolik yuz berdi." },
      { status: 500, headers: CORS_HEADERS }
    );
  }

  await Promise.all([
    supabase.from("notifications").insert({
      title: "Yangi veb-bron so'rovi",
      message: limitNoteLength(
        `${fullName} (${targetRoom.room_number}-xona, ${checkIn} — ${checkOut}) tasdiqlash kutilmoqda.`,
        300
      ),
      category: "veb_bron",
      target_role: "resepsionist",
      priority: "shoshilinch",
      action_url: "/bronlar",
      is_read: false,
    }),
    supabase.from("audit_logs").insert({
      actor_name: "Ommaviy Sayt",
      actor_role: "veb_tizim",
      category: "Veb-bron",
      action: "Yangi onlayn bron so'rovi",
      details: limitNoteLength(
        `${insertedBooking.booking_code} · ${fullName} · ${targetRoom.room_number}-xona (${checkIn} -> ${checkOut})`,
        300
      ),
    }),
  ]);

  return NextResponse.json(
    {
      ok: true,
      booking: insertedBooking,
      room_number: targetRoom.room_number,
      room_category: targetRoom.category,
      nights,
      price_breakdown: {
        nightly_rate: targetRoom.base_price,
        nights,
        room_count: roomCount,
        stay_total: totalAmount,
        board_type: boardType,
        board_included: false,
        services_included: false,
      },
      message:
        "Bron so'rovingiz qabul qilindi. Resepsion tasdiqlaganidan so'ng xona rasman band qilinadi.",
    },
    { status: 201, headers: CORS_HEADERS }
  );
}
