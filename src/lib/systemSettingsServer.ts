import { cache } from "react";
import type { Metadata } from "next";
import { getSupabaseServer } from "@/lib/supabase/server";
import { BRAND_COLUMNS, withBrandDefaults, type BrandSettings } from "@/lib/systemSettings";

/** Server tomonda brendni o'qish (so'rov davomida bir marta). Xatoda standart qiymatlar. */
export const getBrandServer = cache(async (): Promise<BrandSettings> => {
  try {
    const { data } = await getSupabaseServer()
      .from("system_settings")
      .select(BRAND_COLUMNS)
      .eq("id", 1)
      .maybeSingle();
    return withBrandDefaults(data);
  } catch {
    return withBrandDefaults(null);
  }
});

/** PMS va login sahifalari uchun brauzer tab sarlavhasi va favicon. */
export async function buildPmsMetadata(): Promise<Metadata> {
  const brand = await getBrandServer();
  return {
    title: `${brand.hotel_name} — ${brand.tagline}`,
    ...(brand.favicon_url ? { icons: { icon: brand.favicon_url } } : {}),
  };
}
