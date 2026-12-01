import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  generateTempPassword,
  jsonError,
  readJson,
  requireStaff,
  ROLE_LABELS_UZ,
  STAFF_PUBLIC_COLUMNS,
  writeServerAudit,
} from "../_lib";

const ROLES = ["administrator", "resepsionist", "xona_xizmatchisi", "xizmat_xodimi"] as const;

/**
 * GET /api/pms/staff
 * - administrator: to'liq ro'yxat + faol sessiyalar soni
 * - boshqalar: faqat ism/rol (ish taqsimoti uchun), maoshsiz
 */
export async function GET(req: NextRequest) {
  const guard = await requireStaff(req);
  if (!guard.ok) return guard.response;
  const supabase = getSupabaseServer();

  if (guard.staff.role !== "administrator") {
    const { data, error } = await supabase
      .from("staff")
      .select("id, full_name, role, is_active")
      .eq("is_active", true)
      .order("full_name");
    if (error) return jsonError("Xodimlar ro'yxatini yuklab bo'lmadi.", 500);
    return NextResponse.json({ staff: data ?? [] });
  }

  const [staffRes, sessRes] = await Promise.all([
    supabase
      .from("staff")
      .select(STAFF_PUBLIC_COLUMNS)
      .order("is_active", { ascending: false })
      .order("role", { ascending: true })
      .order("full_name", { ascending: true }),
    supabase
      .from("staff_sessions")
      .select("staff_id")
      .eq("is_revoked", false)
      .gt("expires_at", new Date().toISOString()),
  ]);
  if (staffRes.error) return jsonError("Xodimlar ro'yxatini yuklab bo'lmadi.", 500);

  const sessionCounts: Record<string, number> = {};
  for (const row of sessRes.data ?? []) {
    sessionCounts[row.staff_id] = (sessionCounts[row.staff_id] ?? 0) + 1;
  }
  return NextResponse.json({ staff: staffRes.data ?? [], sessionCounts });
}

/** POST /api/pms/staff — yangi xodim (faqat administrator). Vaqtinchalik parol bir marta qaytariladi. */
export async function POST(req: NextRequest) {
  const guard = await requireStaff(req, ["administrator"]);
  if (!guard.ok) return guard.response;

  const body = await readJson<{
    fullName?: string;
    login?: string;
    role?: string;
    baseSalary?: number;
    workDays?: number;
    phone?: string;
    telegramUsername?: string;
  }>(req);
  if (!body) return jsonError("So'rov formati noto'g'ri.");

  const fullName = (body.fullName ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  const login = (body.login ?? "").toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 40);
  const role = ROLES.find((r) => r === body.role);
  const baseSalary = Math.floor(Number(body.baseSalary ?? 0));
  const workDays = Math.floor(Number(body.workDays ?? 26));

  if (fullName.length < 3) return jsonError("Xodim F.I.Sh. kamida 3 ta harf bo'lishi kerak.");
  if (login.length < 3) return jsonError("Login kamida 3 ta belgi bo'lishi kerak.");
  if (!role) return jsonError("Rol noto'g'ri tanlangan.");
  if (!Number.isFinite(baseSalary) || baseSalary < 0 || baseSalary > 1_000_000_000)
    return jsonError("Bazaviy maosh noto'g'ri.");
  if (!Number.isFinite(workDays) || workDays < 1 || workDays > 31)
    return jsonError("Oylik ish kunlari normasi 1–31 oralig'ida bo'lishi kerak.");

  const supabase = getSupabaseServer();
  const { data: existing } = await supabase
    .from("staff")
    .select("id")
    .eq("login", login)
    .maybeSingle();
  if (existing) return jsonError(`"${login}" logini allaqachon mavjud.`, 409);

  const { data: created, error } = await supabase
    .from("staff")
    .insert({
      full_name: fullName,
      login,
      role,
      base_salary: baseSalary,
      work_days: workDays,
      is_active: true,
      must_change_password: true,
      phone: body.phone ? String(body.phone).slice(0, 25) : null,
      telegram_username: body.telegramUsername
        ? String(body.telegramUsername).replace(/[^A-Za-z0-9_@]/g, "").slice(0, 40)
        : null,
    })
    .select(STAFF_PUBLIC_COLUMNS)
    .single();
  if (error || !created) return jsonError("Xodim akkauntini yaratib bo'lmadi.", 500);

  const tempPassword = generateTempPassword();
  const { error: pwdErr } = await supabase.rpc("set_staff_password", {
    p_staff_id: created.id,
    p_new_password: tempPassword,
    p_must_change: true,
  });
  if (pwdErr) {
    await supabase.from("staff").update({ is_active: false }).eq("id", created.id);
    return jsonError("Xodim yaratildi, lekin parol o'rnatilmadi. Akkaunt bloklandi.", 500);
  }

  await writeServerAudit(
    guard.staff,
    "Sozlamalar",
    `Yangi xodim akkaunti yaratildi: ${fullName}`,
    `Login: ${login} · Rol: ${ROLE_LABELS_UZ[role]}`
  );

  return NextResponse.json({ staff: created, tempPassword });
}
