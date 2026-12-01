import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  generateTempPassword,
  isUuid,
  jsonError,
  readJson,
  requireStaff,
  writeServerAudit,
} from "../_lib";

/** GET — mijozlarning parol tiklash so'rovlari (faqat administrator) */
export async function GET(req: NextRequest) {
  const guard = await requireStaff(req, ["administrator"]);
  if (!guard.ok) return guard.response;
  const supabase = getSupabaseServer();
  const { data, error } = await supabase
    .from("password_reset_requests")
    .select("id, customer_id, phone, status, note, handled_by, created_at")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) return jsonError("So'rovlarni yuklab bo'lmadi.", 500);
  return NextResponse.json({ requests: data ?? [] });
}

/**
 * PATCH — { id, action: "approve" | "reject" }
 * approve: mijozga kriptografik vaqtinchalik parol o'rnatiladi (faqat javobda bir marta),
 * mijozning barcha sessiyalari yopiladi; parol `note` ga YOZILMAYDI.
 */
export async function PATCH(req: NextRequest) {
  const guard = await requireStaff(req, ["administrator"]);
  if (!guard.ok) return guard.response;
  const body = await readJson<{ id?: string; action?: string }>(req);
  if (!body || !isUuid(body.id) || (body.action !== "approve" && body.action !== "reject")) {
    return jsonError("So'rov formati noto'g'ri.");
  }

  const supabase = getSupabaseServer();
  const { data: request } = await supabase
    .from("password_reset_requests")
    .select("id, customer_id, phone, status")
    .eq("id", body.id)
    .maybeSingle();
  if (!request) return jsonError("So'rov topilmadi.", 404);
  if (request.status !== "kutilmoqda" && request.status !== "yangi") {
    return jsonError("Bu so'rov allaqachon ko'rib chiqilgan.", 409);
  }

  if (body.action === "reject") {
    await supabase
      .from("password_reset_requests")
      .update({ status: "rad_etilgan", handled_by: guard.staff.id, note: "Administrator tomonidan rad etildi" })
      .eq("id", request.id);
    await writeServerAudit(guard.staff, "Xavfsizlik", "Mijoz parol tiklash so'rovi rad etildi", request.phone);
    return NextResponse.json({ ok: true, status: "rad_etilgan" });
  }

  if (!request.customer_id) {
    return jsonError("Bu telefon raqamiga bog'langan mijoz akkaunti topilmadi.");
  }

  const tempPassword = generateTempPassword();
  const { error: pwdErr } = await supabase.rpc("set_customer_password", {
    p_customer_id: request.customer_id,
    p_new_password: tempPassword,
    p_must_change: true,
  });
  if (pwdErr) return jsonError("Mijoz parolini yangilashda xatolik.", 500);

  await supabase
    .from("customer_sessions")
    .update({ is_revoked: true, revoked_at: new Date().toISOString() })
    .eq("customer_id", request.customer_id)
    .eq("is_revoked", false);

  await supabase
    .from("password_reset_requests")
    .update({
      status: "bajarildi",
      handled_by: guard.staff.id,
      note: `Vaqtinchalik parol berildi · ${new Date().toISOString().slice(0, 16).replace("T", " ")}`,
    })
    .eq("id", request.id);

  await writeServerAudit(guard.staff, "Xavfsizlik", "Mijoz paroli tiklandi", request.phone);

  return NextResponse.json({ ok: true, status: "bajarildi", phone: request.phone, tempPassword });
}
