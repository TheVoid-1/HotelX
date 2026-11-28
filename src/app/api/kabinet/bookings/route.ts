import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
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

  const { customer } = auth;
  const supabase = getSupabaseServer();

  // 1. Owner bookings (D45/D46: owner_customer_id OR linked guest_id; NO automatic phone matching)
  let ownerQuery = supabase
    .from("bookings")
    .select(
      "id, booking_code, guest_id, owner_customer_id, room_id, check_in_date, check_out_date, board_type, source, status, total_amount, paid_amount, agreed_price, early_late_fee, notes, created_at"
    )
    .order("created_at", { ascending: false });

  if (customer.guest_id) {
    ownerQuery = ownerQuery.or(
      `owner_customer_id.eq.${customer.id},guest_id.eq.${customer.guest_id}`
    );
  } else {
    ownerQuery = ownerQuery.eq("owner_customer_id", customer.id);
  }

  // 2. Non-owner assigned rooms
  const [{ data: ownerBookings, error: ownerErr }, { data: myAssignedRooms, error: roomErr }] =
    await Promise.all([
      ownerQuery,
      supabase
        .from("booking_rooms")
        .select(
          "id, booking_id, room_id, guest_name, customer_account_id, check_in_date, check_out_date, nightly_rate, agreed_rate, status, allocated_advance, consumed_amount"
        )
        .eq("customer_account_id", customer.id),
    ]);

  if (ownerErr || roomErr) {
    return NextResponse.json(
      { ok: false, error: "Bronlarni yuklashda xatolik yuz berdi." },
      { status: 500 }
    );
  }

  const ownerList = ownerBookings ?? [];
  const ownerIds = new Set(ownerList.map((b) => b.id));
  const extraBookingIds = Array.from(
    new Set(
      (myAssignedRooms ?? [])
        .map((br) => br.booking_id)
        .filter((id) => !ownerIds.has(id))
    )
  );

  let nonOwnerBookings: typeof ownerList = [];
  if (extraBookingIds.length > 0) {
    const { data: extraData } = await supabase
      .from("bookings")
      .select(
        "id, booking_code, guest_id, owner_customer_id, room_id, check_in_date, check_out_date, board_type, source, status, total_amount, paid_amount, agreed_price, early_late_fee, notes, created_at"
      )
      .in("id", extraBookingIds)
      .order("created_at", { ascending: false });
    nonOwnerBookings = extraData ?? [];
  }

  const allBookings = [...ownerList, ...nonOwnerBookings].sort((a, b) =>
    b.created_at.localeCompare(a.created_at)
  );
  if (allBookings.length === 0) {
    return NextResponse.json({ ok: true, bookings: [] }, { status: 200 });
  }

  const ownerBookingIds = ownerList.map((b) => b.id);
  const allBookingIds = allBookings.map((b) => b.id);

  // Fetch all booking_rooms ONLY for owner bookings, plus rooms catalog & change requests & service requests
  const [
    { data: ownerBookingRooms },
    { data: changeRequests },
    { data: serviceRequests },
    { data: roomsData },
  ] = await Promise.all([
    ownerBookingIds.length > 0
      ? supabase
          .from("booking_rooms")
          .select(
            "id, booking_id, room_id, guest_name, customer_account_id, check_in_date, check_out_date, nightly_rate, agreed_rate, status, allocated_advance, consumed_amount"
          )
          .in("booking_id", ownerBookingIds)
      : Promise.resolve({ data: [] }),
    ownerBookingIds.length > 0
      ? supabase
          .from("booking_change_requests")
          .select(
            "id, booking_id, request_type, desired_check_in, desired_check_out, reason, status, staff_reply, created_at"
          )
          .in("booking_id", ownerBookingIds)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    supabase
      .from("service_requests")
      .select(
        "id, booking_id, booking_room_id, customer_id, service_name_snapshot, unit_price_snapshot, quantity, proposed_price, price_consent_status, status, charge_recorded, created_at"
      )
      .in("booking_id", allBookingIds)
      .order("created_at", { ascending: false }),
    supabase.from("rooms").select("id, room_number, floor, category, base_price"),
  ]);

  const roomMap = new Map((roomsData ?? []).map((r) => [r.id, r]));
  const myRoomIdsSet = new Set((myAssignedRooms ?? []).map((r) => r.id));

  const enriched = allBookings.map((b) => {
    const owner = isBookingOwner(b, customer);
    const roomsForBooking = owner
      ? (ownerBookingRooms ?? []).filter((br) => br.booking_id === b.id)
      : (myAssignedRooms ?? []).filter((br) => br.booking_id === b.id);

    const mappedRooms = roomsForBooking.map((br) => ({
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
    }));

    const mainRoom = roomMap.get(b.room_id) ?? null;

    const bookingServiceRequests = (serviceRequests ?? []).filter((sr) => {
      if (sr.booking_id !== b.id) return false;
      if (owner) return true;
      return (
        sr.customer_id === customer.id ||
        (sr.booking_room_id !== null && myRoomIdsSet.has(sr.booking_room_id))
      );
    });

    const serviceChargesTotal = owner
      ? bookingServiceRequests
          .filter((sr) => sr.charge_recorded && sr.status !== "rad_etilgan" && sr.status !== "bekor_qilingan")
          .reduce(
            (sum, sr) =>
              sum + (sr.proposed_price ?? sr.unit_price_snapshot) * sr.quantity,
            0
          )
      : 0;

    const baseTotal = owner ? (b.agreed_price ?? b.total_amount) : 0;
    const totalDue = owner ? baseTotal + serviceChargesTotal + (b.early_late_fee ?? 0) : null;
    const paidAmount = owner ? b.paid_amount : null;
    const balance =
      owner && totalDue !== null && paidAmount !== null
        ? Math.max(0, totalDue - paidAmount)
        : null;

    return {
      id: b.id,
      booking_code: b.booking_code,
      check_in_date: b.check_in_date,
      check_out_date: b.check_out_date,
      board_type: b.board_type,
      source: b.source,
      status: b.status,
      notes: owner ? b.notes : null,
      created_at: b.created_at,
      is_owner: owner,
      room: mainRoom
        ? {
            id: mainRoom.id,
            room_number: mainRoom.room_number,
            category: mainRoom.category,
            floor: mainRoom.floor,
          }
        : null,
      booking_rooms: mappedRooms,
      total_amount: owner ? b.total_amount : null,
      agreed_price: owner ? b.agreed_price : null,
      early_late_fee: owner ? b.early_late_fee : null,
      service_charges_total: owner ? serviceChargesTotal : null,
      total_due: totalDue,
      paid_amount: paidAmount,
      balance,
      change_requests: owner
        ? (changeRequests ?? []).filter((cr) => cr.booking_id === b.id)
        : [],
      service_requests_count: bookingServiceRequests.length,
    };
  });

  return NextResponse.json({ ok: true, bookings: enriched }, { status: 200 });
}
