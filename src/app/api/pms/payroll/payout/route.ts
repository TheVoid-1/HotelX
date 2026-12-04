import { NextRequest, NextResponse } from "next/server";
import { isPeriodMonthValue } from "@/lib/payroll";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  isUuid,
  jsonError,
  readJson,
  requireStaff,
  writeServerAudit,
  writeServerNotification,
} from "../../_lib";
import { buildPayrollRows, friendlyRpcError } from "../../_payroll";

/**
 * POST /api/pms/payroll/payout — faqat administrator.
 * { staffId, month, type: "oylik" | "avans", method: "naqd" | "karta", amount?, note? }
 * "oylik" summasi serverda davomat asosida qayta hisoblanadi (client summasiga ishonilmaydi)
 * va bir oyga bir marta to'lanadi (DB unique index + RPC tekshiruvi).
 */
export async function POST(req: NextRequest) {
  const guard = await requireStaff(req, ["administrator"]);
  if (!guard.ok) return guard.response;
  const body = await readJson<{
    staffId?: string;
    month?: string;
    type?: string;
    method?: string;
    amount?: number;
    note?: string;
  }>(req);
  if (!body || !isUuid(body.staffId) || !isPeriodMonthValue(body.month)) {
    return jsonError("Xodim yoki davr noto'g'ri.");
  }
  if (body.type !== "oylik" && body.type !== "avans") return jsonError("To'lov turi noto'g'ri.");
  if (body.method !== "naqd" && body.method !== "karta") return jsonError("To'lov usulini tanlang.");

  const [row] = await buildPayrollRows(body.month, [body.staffId]);
  if (!row) return jsonError("Xodim topilmadi.", 404);

  let amount: number;
  if (body.type === "oylik") {
    if (row.isPaid) return jsonError("Bu oy uchun oylik allaqachon to'langan.", 409);
    amount = row.calc.netSalary;
    if (amount <= 0) return jsonError("To'lanadigan sof maosh 0 so'm (davomat yoki ushlanmalarni tekshiring).");
  } else {
    amount = Math.floor(Number(body.amount));
    if (!Number.isFinite(amount) || amount <= 0) return jsonError("Avans summasini kiriting.");
    // Avans hisoblangan sof maoshdan oshmasligi kerak
    const ceiling = Math.max(0, row.calc.earnedBase + row.calc.bonusTotal - row.calc.fineTotal - row.calc.advanceTotal);
    if (amount > ceiling) {
      return jsonError(`Avans shu oy hisoblangan qoldiqdan (${ceiling} so'm) oshmasligi kerak.`);
    }
  }

  const supabase = getSupabaseServer();
  const { data: payout, error } = await supabase.rpc("record_payroll_payout", {
    p_staff_id: body.staffId,
    p_period: body.month,
    p_type: body.type,
    p_amount: amount,
    p_method: body.method,
    p_by: guard.staff.id,
    p_note: body.note ? String(body.note).slice(0, 200) : undefined,
  });
  if (error || !payout) {
    return jsonError(friendlyRpcError(error?.message, "To'lovni yozishda xatolik yuz berdi."), 400);
  }

  const label = body.type === "oylik" ? "Oylik maosh" : "Avans";
  await Promise.all([
    writeServerNotification({
      title: `${label} to'landi: ${row.staff.full_name}`,
      message: `${body.month} davri uchun ${amount} so'm (${body.method === "karta" ? "Karta" : "Naqd"}).`,
      category: "maosh",
      targetRole: "administrator",
      actionUrl: "/maoshlar",
    }),
    writeServerAudit(guard.staff, "Maosh", `${row.staff.full_name}: ${label.toLowerCase()} to'landi`, `${amount} so'm · ${body.method} · ${body.month}`),
  ]);

  return NextResponse.json({ ok: true, payout, amount });
}
