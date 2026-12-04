import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  ALL_SETTINGS_COLUMNS,
  BRAND_COLUMNS,
  IMAGE_LIMITS,
  TEXT_LIMITS,
  withBrandDefaults,
} from "@/lib/systemSettings";
import {
  STAFF_SESSION_COOKIE,
  getActiveStaffFromToken,
} from "../../staff-auth/_lib";
import { jsonError, requireStaff, writeServerAudit } from "../_lib";
import { isValidUzPhone } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * GET: brend (nom, logo, ...) hammaga ochiq — login sahifasi ham ishlatadi.
 * Xodim sessiyasi bo'lsa mehmonxona rekvizitlari ham qaytariladi (cheklar uchun).
 */
export async function GET(req: NextRequest) {
  const supabase = getSupabaseServer();
  const staff = await getActiveStaffFromToken(
    req.cookies.get(STAFF_SESSION_COOKIE)?.value
  );
  // Rekvizitlar cheklarda chop etiladi, shuning uchun har qanday faol xodimga beriladi
  const isStaff = !!staff && !staff.must_change_password;

  const { data } = await supabase
    .from("system_settings")
    .select(isStaff ? ALL_SETTINGS_COLUMNS : BRAND_COLUMNS)
    .eq("id", 1)
    .maybeSingle();

  const row = (data ?? {}) as Record<string, string | null>;
  const brand = withBrandDefaults(row);
  const body = isStaff
    ? {
        settings: {
          ...brand,
          legal_name: row.legal_name ?? null,
          address: row.address ?? null,
          phone: row.phone ?? null,
          email: row.email ?? null,
          inn: row.inn ?? null,
          updated_at: row.updated_at ?? null,
          updated_by: row.updated_by ?? null,
        },
      }
    : { settings: brand };

  return NextResponse.json(body, {
    headers: { "Cache-Control": "no-store" },
  });
}

const TEXT_FIELDS = Object.keys(TEXT_LIMITS);
const REQUIRED_TEXT = new Set(["hotel_name"]);
const NOT_NULL_TEXT = new Set(["hotel_name", "monogram", "tagline", "login_caption"]);
const IMAGE_FIELDS = Object.keys(IMAGE_LIMITS) as (keyof typeof IMAGE_LIMITS)[];

/** PUT: faqat administrator. Faqat yuborilgan maydonlar yangilanadi. */
export async function PUT(req: NextRequest) {
  const guard = await requireStaff(req, ["administrator"]);
  if (!guard.ok) return guard.response;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return jsonError("Noto'g'ri so'rov.");
  }

  const update: Record<string, string | null> = {};

  for (const key of TEXT_FIELDS) {
    if (!(key in body)) continue;
    const raw = body[key];
    if (raw !== null && typeof raw !== "string") return jsonError("Noto'g'ri qiymat.");
    const value = (raw ?? "").replace(/\s+/g, " ").trim();
    if (value.length > TEXT_LIMITS[key]) {
      return jsonError(`Matn juda uzun (eng ko'pi ${TEXT_LIMITS[key]} belgi).`);
    }
    if (REQUIRED_TEXT.has(key) && !value) {
      return jsonError(
        "Mehmonxona nomi bo'sh bo'lmasin."
      );
    }
    if (key === "email" && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      return jsonError("Email manzili noto'g'ri.");
    }
    if (key === "inn" && value && !/^\d{9}$/.test(value)) {
      return jsonError("STIR 9 ta raqamdan iborat bo'lishi kerak.");
    }
    if (key === "phone" && value && value !== "+998" && !isValidUzPhone(value)) {
      return jsonError("Telefon raqami noto'g'ri: +998 (XX) XXX-XX-XX");
    }
    if (key === "phone" && value === "+998") {
      update[key] = null;
      continue;
    }
    // Bu ustunlar bazada NOT NULL: bo'sh qiymat "" sifatida saqlanadi, standart qiymat o'qishda qo'yiladi
    update[key] = value || (NOT_NULL_TEXT.has(key) ? "" : null);
  }

  for (const key of IMAGE_FIELDS) {
    if (!(key in body)) continue;
    const raw = body[key];
    if (raw === null || raw === "") {
      update[key] = null;
      continue;
    }
    if (typeof raw !== "string" || !/^data:image\/(png|jpeg|webp|svg\+xml);base64,/.test(raw)) {
      return jsonError("Rasm formati qo'llab-quvvatlanmaydi.");
    }
    if (raw.length > IMAGE_LIMITS[key]) {
      return jsonError("Rasm hajmi juda katta.");
    }
    update[key] = raw;
  }

  if (Object.keys(update).length === 0) return jsonError("O'zgarish yo'q.");

  const supabase = getSupabaseServer();
  const { error } = await supabase
    .from("system_settings")
    .upsert({
      id: 1,
      ...update,
      updated_at: new Date().toISOString(),
      updated_by: guard.staff.full_name,
    });
  if (error) return jsonError("Sozlamalarni saqlab bo'lmadi.", 500);

  const FIELD_LABELS: Record<string, string> = {
    legal_name: "Rasmiy nomi",
    phone: "Telefon",
    inn: "STIR",
    logo_url: "Logo",
    brand_name: "Brend nomi",
    address: "Manzil",
    email: "Elektron pochta",
  };
  await writeServerAudit(
    guard.staff,
    "Sozlamalar",
    "Tizim sozlamalari yangilandi",
    Object.keys(update)
      .map((k) => FIELD_LABELS[k] ?? k)
      .join(", ")
  );

  return NextResponse.json({ ok: true });
}
