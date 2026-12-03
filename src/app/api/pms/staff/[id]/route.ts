import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  isRealIsoDate,
  isUuid,
  jsonError,
  readJson,
  requireStaff,
  revokeAllStaffSessions,
  invalidateStaffSessionCache,
  ROLE_LABELS_UZ,
  STAFF_PUBLIC_COLUMNS,
  writeServerAudit,
} from "../../_lib";

const ROLES = ["administrator", "resepsionist", "xona_xizmatchisi", "xizmat_xodimi"] as const;

type Params = { params: Promise<{ id: string }> };

/** GET /api/pms/staff/[id] — administrator yoki xodimning o'zi */
export async function GET(req: NextRequest, { params }: Params) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Noto'g'ri identifikator.", 404);
  const guard = await requireStaff(req);
  if (!guard.ok) return guard.response;
  if (guard.staff.role !== "administrator" && guard.staff.id !== id) {
    return jsonError("Boshqa xodim profilini ko'rishga ruxsat yo'q.", 403);
  }
  const supabase = getSupabaseServer();
  const { data, error } = await supabase
    .from("staff")
    .select(STAFF_PUBLIC_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return jsonError("Xodim topilmadi.", 404);
  return NextResponse.json({ staff: data });
}

/**
 * PATCH /api/pms/staff/[id] — faqat administrator.
 * Himoyalar: o'zini bloklash/rolini tushirish taqiqlanadi, oxirgi faol administrator saqlanadi,
 * rol o'zgarsa yoki bloklansa faol sessiyalar yopiladi.
 * Xodimning o'zi telefon, telegram, ism va profil rasmini yangilay oladi.
 */
export async function PATCH(req: NextRequest, { params }: Params) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Noto'g'ri identifikator.", 404);
  const guard = await requireStaff(req);
  if (!guard.ok) return guard.response;
  const actor = guard.staff;
  const isAdmin = actor.role === "administrator";
  const isSelf = actor.id === id;
  if (!isAdmin && !isSelf) return jsonError("Bu amal uchun ruxsatingiz yo'q.", 403);

  const body = await readJson<{
    fullName?: string;
    role?: string;
    baseSalary?: number;
    workDays?: number;
    isActive?: boolean;
    phone?: string | null;
    telegramUsername?: string | null;
    hiredAt?: string | null;
    avatarUrl?: string | null;
  }>(req);
  if (!body) return jsonError("So'rov formati noto'g'ri.");

  const supabase = getSupabaseServer();
  const { data: target } = await supabase
    .from("staff")
    .select("id, full_name, login, role, is_active")
    .eq("id", id)
    .maybeSingle();
  if (!target) return jsonError("Xodim topilmadi.", 404);

  const update: {
    full_name?: string;
    role?: string;
    base_salary?: number;
    work_days?: number;
    is_active?: boolean;
    phone?: string | null;
    telegram_username?: string | null;
    hired_at?: string | null;
    avatar_url?: string | null;
  } = {};

  if (body.phone !== undefined) {
    update.phone = body.phone ? String(body.phone).replace(/[^\d+()\- ]/g, "").slice(0, 25) : null;
  }
  if (body.telegramUsername !== undefined) {
    update.telegram_username = body.telegramUsername
      ? String(body.telegramUsername).replace(/[^A-Za-z0-9_@]/g, "").slice(0, 40)
      : null;
  }

  if (body.avatarUrl !== undefined) {
    if (body.avatarUrl === null || body.avatarUrl === "") {
      update.avatar_url = null;
    } else {
      const v = String(body.avatarUrl);
      if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v) || v.length > 200_000) {
        return jsonError("Rasm formati noto'g'ri yoki juda katta.");
      }
      update.avatar_url = v;
    }
  }

  const adminOnlyTouched =
    body.role !== undefined ||
    body.baseSalary !== undefined ||
    body.workDays !== undefined ||
    body.isActive !== undefined ||
    body.hiredAt !== undefined;
  if (adminOnlyTouched && !isAdmin) {
    return jsonError("Bu maydonlarni faqat administrator o'zgartira oladi.", 403);
  }

  if (body.fullName !== undefined) {
    const name = String(body.fullName).replace(/\s+/g, " ").trim().slice(0, 80);
    if (name.length < 3) return jsonError("F.I.Sh. kamida 3 ta harf bo'lishi kerak.");
    update.full_name = name;
  }
  if (body.role !== undefined) {
    const role = ROLES.find((r) => r === body.role);
    if (!role) return jsonError("Rol noto'g'ri.");
    update.role = role;
  }
  if (body.baseSalary !== undefined) {
    const v = Math.floor(Number(body.baseSalary));
    if (!Number.isFinite(v) || v < 0 || v > 1_000_000_000) return jsonError("Bazaviy maosh noto'g'ri.");
    update.base_salary = v;
  }
  if (body.workDays !== undefined) {
    const v = Math.floor(Number(body.workDays));
    if (!Number.isFinite(v) || v < 1 || v > 31) return jsonError("Ish kunlari normasi 1–31 bo'lishi kerak.");
    update.work_days = v;
  }
  if (body.isActive !== undefined) update.is_active = Boolean(body.isActive);
  if (body.hiredAt !== undefined) {
    if (body.hiredAt !== null && !isRealIsoDate(body.hiredAt)) return jsonError("Ishga kirgan sana noto'g'ri.");
    update.hired_at = body.hiredAt;
  }

  const losesAdmin =
    target.role === "administrator" &&
    ((update.role !== undefined && update.role !== "administrator") || update.is_active === false);

  if (isSelf && losesAdmin) {
    return jsonError("O'zingizni bloklash yoki administrator rolidan tushirish mumkin emas.");
  }
  if (losesAdmin && target.is_active) {
    const { count } = await supabase
      .from("staff")
      .select("id", { count: "exact", head: true })
      .eq("role", "administrator")
      .eq("is_active", true);
    if ((count ?? 0) <= 1) {
      return jsonError("Tizimda kamida bitta faol administrator qolishi shart.");
    }
  }

  if (Object.keys(update).length === 0) return jsonError("O'zgartiriladigan maydon yo'q.");

  const { data: updated, error } = await supabase
    .from("staff")
    .update(update)
    .eq("id", id)
    .select(STAFF_PUBLIC_COLUMNS)
    .single();
  if (error || !updated) return jsonError("Xodim ma'lumotlarini saqlab bo'lmadi.", 500);

  invalidateStaffSessionCache();
  const roleChanged = update.role !== undefined && update.role !== target.role;
  const deactivated = update.is_active === false && target.is_active;
  if (roleChanged || deactivated) {
    await revokeAllStaffSessions(id);
  }

  const changes: string[] = [];
  if (roleChanged) changes.push(`Rol: ${ROLE_LABELS_UZ[target.role]} -> ${ROLE_LABELS_UZ[update.role!]}`);
  if (update.is_active !== undefined && update.is_active !== target.is_active)
    changes.push(update.is_active ? "Faollashtirildi" : "Faolsizlantirildi");
  if (update.base_salary !== undefined) changes.push(`Maosh: ${update.base_salary}`);
  if (update.work_days !== undefined) changes.push(`Norma: ${update.work_days} kun`);
  if (update.phone !== undefined || update.telegram_username !== undefined) changes.push("Aloqa ma'lumotlari");
  if (update.full_name !== undefined && update.full_name !== target.full_name)
    changes.push(`Ism: ${target.full_name} -> ${update.full_name}`);
  if (update.avatar_url !== undefined) changes.push(update.avatar_url ? "Profil rasmi yangilandi" : "Profil rasmi olib tashlandi");

  await writeServerAudit(
    actor,
    "Sozlamalar",
    `${target.full_name} ma'lumotlari yangilandi`,
    changes.join(" · ") || null
  );

  return NextResponse.json({ staff: updated, sessionsRevoked: roleChanged || deactivated });
}
