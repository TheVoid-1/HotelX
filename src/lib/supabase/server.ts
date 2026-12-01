import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

let warnedAboutFallback = false;

/**
 * Server-side Supabase client.
 *
 * `SUPABASE_SERVICE_ROLE_KEY` (faqat serverda, NEXT_PUBLIC_ prefiksisiz) bo'lsa
 * u ishlatiladi va RLS ni chetlab o'tadi — shunda sezgir jadvallar (sessiyalar,
 * parol xeshlari, davomat, maosh) anon kalitdan yopib qo'yilishi mumkin.
 *
 * Kalit yo'q bo'lsa anon kalitga qaytadi va bir marta aniq ogohlantirish
 * chiqaradi: bu holatda `rls_hardening` migratsiyasini qo'llab bo'lmaydi.
 */
export function getSupabaseServer() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    "";

  if (!serviceKey && !warnedAboutFallback) {
    warnedAboutFallback = true;
    console.warn(
      "[hotelx] SUPABASE_SERVICE_ROLE_KEY topilmadi: server anon kalit bilan ishlayapti. " +
        ".env.local ga SUPABASE_SERVICE_ROLE_KEY qo'shing, so'ng supabase/migrations/*_rls_hardening.sql ni qo'llang."
    );
  }

  return createClient<Database>(url, serviceKey || anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      fetch: (input, init) =>
        fetch(input, {
          ...init,
          signal: init?.signal ?? AbortSignal.timeout(4500),
        }),
    },
  });
}

export function hasServiceRoleKey(): boolean {
  return Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
}
