/** Xodimlar paneli (PMS) tizim sozlamalari: brend va mehmonxona ma'lumotlari. */

export interface BrandSettings {
  hotel_name: string;
  monogram: string;
  tagline: string;
  login_caption: string;
  logo_url: string | null;
  favicon_url: string | null;
  login_bg_url: string | null;
}

export interface HotelInfoSettings {
  legal_name: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  inn: string | null;
}

export type SystemSettings = BrandSettings &
  HotelInfoSettings & {
    updated_at: string | null;
    updated_by: string | null;
  };

export const DEFAULT_BRAND: BrandSettings = {
  hotel_name: "HotelX",
  monogram: "H",
  tagline: "Boshqaruv tizimi",
  login_caption: "Xodimlar portali",
  logo_url: null,
  favicon_url: null,
  login_bg_url: null,
};

export const DEFAULT_LOGIN_BG = "/resort-images/hero-resort.jpg";

export const BRAND_COLUMNS =
  "hotel_name, monogram, tagline, login_caption, logo_url, favicon_url, login_bg_url";

export const ALL_SETTINGS_COLUMNS = `${BRAND_COLUMNS}, legal_name, address, phone, email, inn, updated_at, updated_by`;

/** Rasm maydonlari uchun ruxsat etilgan eng katta data URL hajmi (belgi soni). */
export const IMAGE_LIMITS: Record<"logo_url" | "favicon_url" | "login_bg_url", number> = {
  logo_url: 300_000,
  favicon_url: 60_000,
  login_bg_url: 1_500_000,
};

export const TEXT_LIMITS: Record<string, number> = {
  hotel_name: 40,
  monogram: 2,
  tagline: 40,
  login_caption: 40,
  legal_name: 120,
  address: 200,
  phone: 40,
  email: 120,
  inn: 20,
};

export function withBrandDefaults(row: Partial<BrandSettings> | null | undefined): BrandSettings {
  return {
    hotel_name: row?.hotel_name?.trim() || DEFAULT_BRAND.hotel_name,
    monogram:
      row?.monogram?.trim() ||
      row?.hotel_name?.trim().charAt(0).toUpperCase() ||
      DEFAULT_BRAND.monogram,
    tagline: row?.tagline?.trim() || DEFAULT_BRAND.tagline,
    login_caption: row?.login_caption?.trim() || DEFAULT_BRAND.login_caption,
    logo_url: row?.logo_url || null,
    favicon_url: row?.favicon_url || null,
    login_bg_url: row?.login_bg_url || null,
  };
}
