import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  generateTempPassword,
  isUuid,
  jsonError,
  requireStaff,
  revokeAllStaffSessions,
  writeServerAudit,
  writeServerNotification,
} from "../../../_lib";

type Params = { params: Promise<{ id: string }> };

/**
 * POST /api/pms/staff/[id]/password — administrator xodim parolini tiklaydi.
 * Kriptografik tasodifiy vaqtinchalik parol faqat javobda BIR MARTA qaytadi,
 * hech qayerda saqlanmaydi. Xodimning barcha sessiyalari yopiladi.
 */
export async function POST(req: NextRequest, { params }: Params) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Noto'g'ri identifikator.", 404);
  const guard = await requireStaff(req, ["administrator"]);
  if (!guard.ok) return guard.response;
  if (guard.staff.id === id) {
    return jsonError("O'z parolingizni profil sahifasidagi 'Parolni almashtirish' orqali o'zgartiring.");
  }

  const supabase = getSupabaseServer();
  const { data: target } = await supabase
    .from("staff")
    .select("id, full_name, login")
    .eq("id", id)
    .maybeSingle();
  if (!target) return jsonError("Xodim topilmadi.", 404);

  const tempPassword = generateTempPassword();
  const { error } = await supabase.rpc("set_staff_password", {
    p_staff_id: id,
    p_new_password: tempPassword,
    p_must_change: true,
  });
  if (error) return jsonError("Parolni tiklashda xatolik yuz berdi.", 500);

  await revokeAllStaffSessions(id);
  await Promise.all([
    writeServerAudit(guard.staff, "Sozlamalar", `${target.full_name} paroli tiklandi`, `Login: ${target.login}`),
    writeServerNotification({
      title: `Parol tiklandi: ${target.full_name}`,
      message: `${target.login} akkaunti uchun vaqtinchalik parol berildi. Kirishda yangi parol talab etiladi.`,
      category: "xavfsizlik",
      priority: "muhim",
      actionUrl: `/profil/${id}`,
    }),
  ]);

  return NextResponse.json({
    ok: true,
    login: target.login,
    fullName: target.full_name,
    tempPassword,
  });
}
