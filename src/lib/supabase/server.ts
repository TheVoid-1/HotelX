import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { bumpTableVersion } from "@/lib/pmsDbVersions";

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
      fetch: async (input, init) => {
        const res = await fetch(input, {
          ...init,
          signal: init?.signal ?? AbortSignal.timeout(4500),
        });
        markServerWrite(input, init, res);
        return res;
      },
    },
  });
}

export function hasServiceRoleKey(): boolean {
  return Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

/**
 * Server API lari (ommaviy sayt, kabinet, PMS route lari) bazaga yozganda
 * PMS o'qish keshidagi shu jadval yozuvlarini eskirtiradi.
 */
const SERVER_RPC_TOUCHES: Record<string, string[]> = {
  set_staff_password: ["staff"],
  set_customer_password: ["customer_accounts"],
  register_customer_account: ["customer_accounts", "guests"],
  record_payroll_payout: ["payroll_payouts", "payroll_adjustments", "audit_logs"],
};

function markServerWrite(input: RequestInfo | URL, init: RequestInit | undefined, res: Response) {
  const method = (init?.method ?? "GET").toUpperCase();
  if (method === "GET" || method === "HEAD" || !res.ok) return;
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const m = url.match(/\/rest\/v1\/([a-z_][a-z0-9_]*)(?:\/([a-z_][a-z0-9_]*))?/);
  if (!m) return;
  if (m[1] !== "rpc") {
    bumpTableVersion(m[1]);
    return;
  }
  const fn = m[2] ?? "";
  // Faqat tekshiradigan RPC lar hech narsa yozmaydi
  if (fn.startsWith("verify_") || fn === "next_booking_code") return;
  const touches = SERVER_RPC_TOUCHES[fn];
  // Noma'lum RPC: qaysi jadvalga yozishini bilmaymiz, hammasini eskirtiramiz
  if (touches) bumpTableVersion(...touches);
  else bumpTableVersion("*");
}
