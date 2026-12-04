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
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ ok: false, error: "Bron topilmadi." }, { status: 404 });
  }
  const { customer } = auth;
  const supabase = getSupabaseServer();

  const { data: booking, error: bookingErr } = await supabase
    .from("bookings")
    .select(
      "id, booking_code, guest_id, owner_customer_id, room_id, check_in_date, check_out_date, board_type, source, status, total_amount, paid_amount, agreed_price, early_late_fee, early_late_reason, cancellation_reason, notes, created_at"
    )
    .eq("id", id)
    .maybeSingle();

  if (bookingErr || !booking) {
    return NextResponse.json(
      { ok: false, error: "Bron topilmadi." },
      { status: 404 }
    );
  }

  const owner = isBookingOwner(booking, customer);

  const { data: allBookingRooms } = await supabase
    .from("booking_rooms")
    .select(
      "id, booking_id, room_id, guest_name, customer_account_id, check_in_date, check_out_date, nightly_rate, agreed_rate, status, allocated_advance, consumed_amount"
    )
    .eq("booking_id", booking.id);

  const myRooms = (allBookingRooms ?? []).filter(
    (br) => br.customer_account_id === customer.id
  );

  if (!owner && myRooms.length === 0) {
    return NextResponse.json(
      { ok: false, error: "Ushbu bronga kirish huquqi yo'q." },
      { status: 403 }
    );
  }

  const visibleRooms = owner ? allBookingRooms ?? [] : myRooms;
  const myRoomIds = new Set(myRooms.map((r) => r.id));

  const [
    { data: roomsData },
    { data: serviceRequests },
    { data: changeRequests },
    { data: payments },
  ] = await Promise.all([
    supabase.from("rooms").select("id, room_number, floor, category, base_price"),
    supabase
      .from("service_requests")
      .select(
        "id, booking_id, booking_room_id, customer_id, service_id, service_name_snapshot, unit_price_snapshot, quantity, requested_date, requested_time, guest_note, proposed_price, price_consent_status, status, rejection_reason, staff_reply, charge_recorded, created_at"
      )
      .eq("booking_id", booking.id)
      .order("created_at", { ascending: false }),
    owner
      ? supabase
          .from("booking_change_requests")
          .select(
            "id, booking_id, booking_room_id, request_type, desired_check_in, desired_check_out, reason, status, staff_reply, reviewed_at, created_at"
          )
          .eq("booking_id", booking.id)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    owner
      ? supabase
          .from("payments")
          .select("id, tx_code, receipt_code, amount, direction, payment_method, description, status, created_at")
          .eq("booking_id", booking.id)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  const roomMap = new Map((roomsData ?? []).map((r) => [r.id, r]));
  const mainRoom = roomMap.get(booking.room_id) ?? null;

  const visibleServices = (serviceRequests ?? []).filter((sr) => {
    if (owner) return true;
    return (
      sr.customer_id === customer.id ||
      (sr.booking_room_id !== null && myRoomIds.has(sr.booking_room_id))
    );
  });

  const serviceChargesTotal = owner
    ? visibleServices
        .filter(
          (sr) =>
            sr.charge_recorded &&
            sr.status !== "rad_etilgan" &&
            sr.status !== "bekor_qilingan"
        )
        .reduce(
          (sum, sr) =>
            sum + (sr.proposed_price ?? sr.unit_price_snapshot) * sr.quantity,
          0
        )
    : 0;

  // `total_amount` PMS da yakuniy hisob: xizmatlar, erta/kech to'lov va zararlar
  // allaqachon qo'shilgan. Xona ulushi shundan ajratib ko'rsatiladi.
  const totalDue = owner ? booking.total_amount : null;
  const roomCharges = owner
    ? Math.max(
        0,
        booking.total_amount - serviceChargesTotal - (booking.early_late_fee ?? 0)
      )
    : null;
  const balance =
    owner && totalDue !== null ? Math.max(0, totalDue - booking.paid_amount) : null;

  return NextResponse.json(
    {
      ok: true,
      booking: {
        id: booking.id,
        booking_code: booking.booking_code,
        check_in_date: booking.check_in_date,
        check_out_date: booking.check_out_date,
        board_type: booking.board_type,
        source: booking.source,
        status: booking.status,
        cancellation_reason: booking.cancellation_reason,
        notes: owner ? booking.notes : null,
        created_at: booking.created_at,
        is_owner: owner,
        room: mainRoom
          ? {
              id: mainRoom.id,
              room_number: mainRoom.room_number,
              category: mainRoom.category,
              floor: mainRoom.floor,
            }
          : null,
        booking_rooms: visibleRooms.map((br) => ({
          id: br.id,
          room_id: br.room_id,
          room_number: roomMap.get(br.room_id)?.room_number ?? "",
          category: roomMap.get(br.room_id)?.category ?? "",
          floor: roomMap.get(br.room_id)?.floor ?? null,
          guest_name: br.guest_name,
          check_in_date: br.check_in_date,
          check_out_date: br.check_out_date,
          status: br.status,
          nightly_rate: owner ? br.nightly_rate : null,
          agreed_rate: owner ? br.agreed_rate : null,
        })),
        bill: owner
          ? {
              room_charges: roomCharges ?? 0,
              service_charges: serviceChargesTotal,
              early_late_fee: booking.early_late_fee ?? 0,
              early_late_reason: booking.early_late_reason,
              total_due: totalDue ?? 0,
              paid_amount: booking.paid_amount,
              balance: balance ?? 0,
            }
          : null,
        payments: owner ? payments ?? [] : [],
        service_requests: visibleServices,
        change_requests: owner ? changeRequests ?? [] : [],
      },
    },
    { status: 200 }
  );
}
