import { NextRequest, NextResponse } from "next/server";
import { currentPeriodMonth, isPeriodMonthValue } from "@/lib/payroll";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  isUuid,
  jsonError,
  readJson,
  requireStaff,
  writeServerAudit,
  writeServerNotification,
} from "../../_lib";
import { friendlyRpcError } from "../../_payroll";

const MAX_AMOUNT = 1_000_000_000;

/**
 * POST /api/pms/payroll/adjustments
 * - administrator: { staffId, type: "bonus" | "jarima", amount, reason, month?, notifyStaff? }
 * - har qanday xodim o'zi uchun: { type: "avans", amount, reason } -> "kutilmoqda" so'rov
 */
export async function POST(req: NextRequest) {
  const guard = await requireStaff(req);
  if (!guard.ok) return guard.response;
  const body = await readJson<{
    staffId?: string;
    type?: string;
    amount?: number;
    reason?: string;
    month?: string;
    notifyStaff?: boolean;
  }>(req);
  if (!body) return jsonError("So'rov formati noto'g'ri.");

  const amount = Math.floor(Number(body.amount));
  const reason = (body.reason ?? "").trim().slice(0, 300);
  const month = isPeriodMonthValue(body.month) ? body.month : currentPeriodMonth();
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) return jsonError("Summa noto'g'ri.");
  if (reason.length < 3) return jsonError("Sababni kamida 3 ta belgi bilan yozing.");

  const supabase = getSupabaseServer();

  if (body.type === "avans") {
    // Avans so'rovi: xodim faqat o'zi uchun yuboradi (administrator to'lov orqali tasdiqlaydi)
    const { data: pending } = await supabase
      .from("payroll_adjustments")
      .select("id")
      .eq("staff_id", guard.staff.id)
      .eq("adjustment_type", "avans")
      .eq("status", "kutilmoqda")
      .limit(1);
    if (pending && pending.length > 0) {
      return jsonError("Sizda ko'rib chiqilmagan avans so'rovi bor.", 409);
    }
    const { data, error } = await supabase
      .from("payroll_adjustments")
      .insert({
        staff_id: guard.staff.id,
        adjustment_type: "avans",
        amount,
        reason,
        notify_staff: true,
        period_month: month,
        status: "kutilmoqda",
        requested_by: guard.staff.id,
      })
      .select("*")
      .single();
    if (error || !data) return jsonError("Avans so'rovini saqlab bo'lmadi.", 500);
    await writeServerNotification({
      title: `Avans so'rovi: ${guard.staff.full_name}`,
      message: `${amount.toLocaleString("ru-RU").replace(/,/g, " ")} so'm · ${reason}`,
      category: "maosh",
      targetRole: "administrator",
      priority: "muhim",
      actionUrl: "/maoshlar",
    });
    await writeServerAudit(guard.staff, "Maosh", "Avans so'rovi yuborildi", `${amount} so'm · ${reason}`);
    return NextResponse.json({ adjustment: data }, { status: 201 });
  }

  if (guard.staff.role !== "administrator") {
    return jsonError("Bonus va jarimani faqat administrator belgilaydi.", 403);
  }
  if (body.type !== "bonus" && body.type !== "jarima") return jsonError("Tur noto'g'ri.");
  if (!isUuid(body.staffId)) return jsonError("Xodim tanlanmagan.");

  const { data: target } = await supabase
    .from("staff")
    .select("id, full_name")
    .eq("id", body.staffId)
    .maybeSingle();
  if (!target) return jsonError("Xodim topilmadi.", 404);

  const { data, error } = await supabase
    .from("payroll_adjustments")
    .insert({
      staff_id: target.id,
      adjustment_type: body.type,
      amount,
      reason,
      notify_staff: body.notifyStaff !== false,
      approved_by: guard.staff.id,
      period_month: month,
      status: "tasdiqlangan",
      requested_by: guard.staff.id,
    })
    .select("*")
    .single();
  if (error || !data) return jsonError("Saqlab bo'lmadi.", 500);

  if (body.notifyStaff !== false) {
    await writeServerNotification({
      title: body.type === "bonus" ? `Bonus belgilandi: ${target.full_name}` : `Jarima belgilandi: ${target.full_name}`,
      message: `${amount} so'm — ${reason}`,
      category: "maosh",
      targetRole: "administrator",
      actionUrl: "/maoshlar",
    });
  }
  await writeServerAudit(
    guard.staff,
    "Maosh",
    body.type === "bonus" ? `${target.full_name} ga bonus qo'shildi` : `${target.full_name} ga jarima belgilandi`,
    `${amount} so'm · ${reason} · ${month}`
  );
  return NextResponse.json({ adjustment: data }, { status: 201 });
}

/**
 * PATCH — administrator avans so'rovini ko'rib chiqadi:
 * { id, action: "approve", method: "naqd" | "karta", amount? } -> kassadan chiqim + ushlab qolish (atomik)
 * { id, action: "reject", note? }
 * Xodim o'z kutilayotgan so'rovini { id, action: "cancel" } bilan bekor qiladi.
 */
export async function PATCH(req: NextRequest) {
  const guard = await requireStaff(req);
  if (!guard.ok) return guard.response;
  const body = await readJson<{
    id?: string;
    action?: string;
    method?: string;
    amount?: number;
    note?: string;
  }>(req);
  if (!body || !isUuid(body.id)) return jsonError("So'rov formati noto'g'ri.");

  const supabase = getSupabaseServer();
  const { data: adj } = await supabase
    .from("payroll_adjustments")
    .select("*")
    .eq("id", body.id)
    .maybeSingle();
  if (!adj || adj.adjustment_type !== "avans") return jsonError("Avans so'rovi topilmadi.", 404);
  if (adj.status !== "kutilmoqda") return jsonError("So'rov allaqachon ko'rib chiqilgan.", 409);

  if (body.action === "cancel") {
    if (adj.staff_id !== guard.staff.id) return jsonError("Ruxsat yo'q.", 403);
    await supabase.from("payroll_adjustments").delete().eq("id", adj.id).eq("status", "kutilmoqda");
    return NextResponse.json({ ok: true });
  }

  if (guard.staff.role !== "administrator") return jsonError("Faqat administrator ko'rib chiqadi.", 403);

  if (body.action === "reject") {
    await supabase
      .from("payroll_adjustments")
      .update({ status: "rad_etildi", approved_by: guard.staff.id })
      .eq("id", adj.id)
      .eq("status", "kutilmoqda");
    await writeServerAudit(guard.staff, "Maosh", "Avans so'rovi rad etildi", `${adj.amount} so'm`);
    return NextResponse.json({ ok: true, status: "rad_etildi" });
  }

  if (body.action !== "approve") return jsonError("Amal noto'g'ri.");
  if (body.method !== "naqd" && body.method !== "karta") return jsonError("To'lov usulini tanlang.");
  const amount = body.amount !== undefined ? Math.floor(Number(body.amount)) : adj.amount;
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) return jsonError("Summa noto'g'ri.");

  const { data: payout, error } = await supabase.rpc("record_payroll_payout", {
    p_staff_id: adj.staff_id,
    p_period: adj.period_month,
    p_type: "avans",
    p_amount: amount,
    p_method: body.method,
    p_by: guard.staff.id,
    p_note: adj.reason,
    p_adjustment_id: adj.id,
  });
  if (error || !payout) return jsonError(friendlyRpcError(error?.message, "Avansni to'lashda xatolik."), 400);

  await writeServerAudit(guard.staff, "Maosh", "Avans so'rovi tasdiqlanib to'landi", `${amount} so'm · ${body.method}`);
  return NextResponse.json({ ok: true, status: "tasdiqlangan", payout });
}
