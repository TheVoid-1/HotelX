import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { isoDateRange } from "@/lib/payroll";
import {
  isRealIsoDate,
  isUuid,
  jsonError,
  readJson,
  requireStaff,
  tashkentTodayIso,
  writeServerAudit,
  writeServerNotification,
} from "../_lib";

const LEAVE_TYPES = ["tatil", "kasallik", "shaxsiy"] as const;
const LEAVE_LABELS: Record<string, string> = {
  tatil: "Ta'til",
  kasallik: "Kasallik",
  shaxsiy: "Shaxsiy sabab",
};

/**
 * GET /api/pms/leave-requests?staffId=&status=
 * Administrator: hammasi (yoki staffId bo'yicha). Boshqalar: faqat o'ziniki.
 */
export async function GET(req: NextRequest) {
  const guard = await requireStaff(req);
  if (!guard.ok) return guard.response;
  const sp = req.nextUrl.searchParams;
  const status = sp.get("status");
  let staffId = sp.get("staffId");
  if (guard.staff.role !== "administrator") staffId = guard.staff.id;

  const supabase = getSupabaseServer();
  let query = supabase
    .from("staff_leave_requests")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);
  if (staffId) {
    if (!isUuid(staffId)) return jsonError("Noto'g'ri xodim.");
    query = query.eq("staff_id", staffId);
  }
  if (status === "kutilmoqda" || status === "tasdiqlangan" || status === "rad_etildi") {
    query = query.eq("status", status);
  }
  const { data, error } = await query;
  if (error) return jsonError("So'rovlarni yuklab bo'lmadi.", 500);
  return NextResponse.json({ requests: data ?? [] });
}

/** POST — xodim o'zi uchun ta'til/ruxsat so'rovi yuboradi */
export async function POST(req: NextRequest) {
  const guard = await requireStaff(req);
  if (!guard.ok) return guard.response;
  const body = await readJson<{
    startDate?: string;
    endDate?: string;
    leaveType?: string;
    reason?: string;
  }>(req);
  if (!body) return jsonError("So'rov formati noto'g'ri.");
  const leaveType = LEAVE_TYPES.find((t) => t === body.leaveType);
  const reason = (body.reason ?? "").trim().slice(0, 300);
  if (!leaveType) return jsonError("So'rov turi noto'g'ri.");
  if (!isRealIsoDate(body.startDate) || !isRealIsoDate(body.endDate)) return jsonError("Sanalar noto'g'ri.");
  if (body.endDate < body.startDate) return jsonError("Tugash sanasi boshlanish sanasidan oldin bo'lmasin.");
  if (isoDateRange(body.startDate, body.endDate).length > 61) return jsonError("Bir so'rov 60 kundan oshmasin.");
  if (leaveType !== "kasallik" && body.startDate < tashkentTodayIso()) {
    return jsonError("O'tgan sanalar uchun faqat kasallik so'rovi yuborish mumkin.");
  }
  if (reason.length < 3) return jsonError("Sababni kamida 3 ta belgi bilan yozing.");

  const supabase = getSupabaseServer();
  const { data: overlap } = await supabase
    .from("staff_leave_requests")
    .select("id")
    .eq("staff_id", guard.staff.id)
    .in("status", ["kutilmoqda", "tasdiqlangan"])
    .lte("start_date", body.endDate)
    .gte("end_date", body.startDate)
    .limit(1);
  if (overlap && overlap.length > 0) {
    return jsonError("Bu sanalar uchun so'rovingiz allaqachon mavjud.", 409);
  }

  const { data, error } = await supabase
    .from("staff_leave_requests")
    .insert({
      staff_id: guard.staff.id,
      start_date: body.startDate,
      end_date: body.endDate,
      leave_type: leaveType,
      reason,
      status: "kutilmoqda",
    })
    .select("*")
    .single();
  if (error || !data) return jsonError("So'rovni saqlab bo'lmadi.", 500);

  await writeServerNotification({
    title: `${LEAVE_LABELS[leaveType]} so'rovi: ${guard.staff.full_name}`,
    message: `${body.startDate} — ${body.endDate}. Sabab: ${reason}`,
    category: "maosh",
    targetRole: "administrator",
    priority: "muhim",
    actionUrl: `/profil/${guard.staff.id}`,
  });
  await writeServerAudit(guard.staff, "Davomat", `${LEAVE_LABELS[leaveType]} so'rovi yuborildi`, `${body.startDate} — ${body.endDate}`);

  return NextResponse.json({ request: data }, { status: 201 });
}

/**
 * PATCH — administrator: { id, action: "approve" | "reject", note? }
 * Tasdiqlansa shu kunlar davomatga yoziladi (ta'til -> "tatil", boshqalari -> "sababli"),
 * lekin allaqachon "Keldi/Kechikdi" deb belgilangan kunlar o'zgartirilmaydi.
 * Xodimning o'zi kutilayotgan so'rovini { id, action: "cancel" } bilan bekor qila oladi.
 */
export async function PATCH(req: NextRequest) {
  const guard = await requireStaff(req);
  if (!guard.ok) return guard.response;
  const body = await readJson<{ id?: string; action?: string; note?: string }>(req);
  if (!body || !isUuid(body.id)) return jsonError("So'rov formati noto'g'ri.");

  const supabase = getSupabaseServer();
  const { data: request } = await supabase
    .from("staff_leave_requests")
    .select("*")
    .eq("id", body.id)
    .maybeSingle();
  if (!request) return jsonError("So'rov topilmadi.", 404);
  if (request.status !== "kutilmoqda") return jsonError("So'rov allaqachon ko'rib chiqilgan.", 409);

  if (body.action === "cancel") {
    if (request.staff_id !== guard.staff.id) return jsonError("Ruxsat yo'q.", 403);
    await supabase.from("staff_leave_requests").delete().eq("id", request.id).eq("status", "kutilmoqda");
    return NextResponse.json({ ok: true });
  }

  if (guard.staff.role !== "administrator") return jsonError("Faqat administrator ko'rib chiqadi.", 403);
  if (body.action !== "approve" && body.action !== "reject") return jsonError("Amal noto'g'ri.");
  const note = body.note ? String(body.note).trim().slice(0, 300) : null;
  const nextStatus = body.action === "approve" ? "tasdiqlangan" : "rad_etildi";

  const { error } = await supabase
    .from("staff_leave_requests")
    .update({
      status: nextStatus,
      reviewed_by: guard.staff.id,
      review_note: note,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", request.id)
    .eq("status", "kutilmoqda");
  if (error) return jsonError("So'rovni yangilab bo'lmadi.", 500);

  let written = 0;
  if (nextStatus === "tasdiqlangan") {
    const days = isoDateRange(request.start_date, request.end_date);
    const { data: existing } = await supabase
      .from("staff_attendance")
      .select("work_date, status")
      .eq("staff_id", request.staff_id)
      .gte("work_date", request.start_date)
      .lte("work_date", request.end_date);
    const present = new Set(
      (existing ?? [])
        .filter((e) => e.status === "keldi" || e.status === "kechikdi")
        .map((e) => e.work_date)
    );
    const status = request.leave_type === "tatil" ? "tatil" : "sababli";
    const rows = days
      .filter((d) => !present.has(d))
      .map((d) => ({
        staff_id: request.staff_id,
        work_date: d,
        status,
        late_minutes: 0,
        note: `${LEAVE_LABELS[request.leave_type]}: ${request.reason}`.slice(0, 300),
        marked_by: guard.staff.id,
      }));
    if (rows.length > 0) {
      await supabase.from("staff_attendance").upsert(rows, { onConflict: "staff_id,work_date" });
      written = rows.length;
    }
  }

  const { data: target } = await supabase.from("staff").select("full_name").eq("id", request.staff_id).maybeSingle();
  await writeServerAudit(
    guard.staff,
    "Davomat",
    `${target?.full_name ?? "Xodim"}: ${LEAVE_LABELS[request.leave_type]} so'rovi ${nextStatus === "tasdiqlangan" ? "tasdiqlandi" : "rad etildi"}`,
    `${request.start_date} — ${request.end_date}${note ? ` · ${note}` : ""}`
  );

  return NextResponse.json({ ok: true, status: nextStatus, attendanceDays: written });
}
