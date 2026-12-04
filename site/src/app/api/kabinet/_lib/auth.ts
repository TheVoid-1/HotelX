import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";

export const CUSTOMER_COOKIE_NAME = "hotelx_customer_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

export interface AuthenticatedCustomer {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  email_verified: boolean;
  must_change_password: boolean;
  is_blocked: boolean;
  guest_id: string | null;
  created_at: string;
}

export function hashSessionToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export async function createCustomerSession(customerId: string): Promise<string | null> {
  const supabase = getSupabaseServer();
  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);

  const { error } = await supabase.from("customer_sessions").insert({
    customer_id: customerId,
    token_hash: tokenHash,
    is_revoked: false,
    expires_at: new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000).toISOString(),
  });

  if (error) {
    return null;
  }
  return rawToken;
}

export function attachCustomerCookie(response: NextResponse, rawToken: string): void {
  response.cookies.set(CUSTOMER_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
    secure: process.env.NODE_ENV === "production",
  });
}

export function clearCustomerCookie(response: NextResponse): void {
  response.cookies.set(CUSTOMER_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure: process.env.NODE_ENV === "production",
  });
}

export async function getAuthenticatedCustomer(): Promise<{
  customer: AuthenticatedCustomer;
  sessionId: string;
} | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(CUSTOMER_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = hashSessionToken(rawToken);
  const supabase = getSupabaseServer();

  const { data: session, error: sessionError } = await supabase
    .from("customer_sessions")
    .select(
      "id, customer_id, is_revoked, created_at, expires_at, customer:customer_accounts(id, full_name, phone, email, email_verified, must_change_password, is_blocked, guest_id, created_at)"
    )
    .eq("token_hash", tokenHash)
    .eq("is_revoked", false)
    .maybeSingle();

  if (sessionError || !session) return null;

  const createdMs = new Date(session.created_at).getTime();
  const expiresMs = new Date(session.expires_at).getTime();
  if (
    !Number.isFinite(createdMs) ||
    Date.now() - createdMs > SESSION_MAX_AGE_SECONDS * 1000 ||
    !Number.isFinite(expiresMs) ||
    expiresMs <= Date.now()
  ) {
    await supabase
      .from("customer_sessions")
      .update({ is_revoked: true, revoked_at: new Date().toISOString() })
      .eq("id", session.id);
    return null;
  }

  const rawCustomer = (
    session as unknown as {
      customer?: AuthenticatedCustomer | AuthenticatedCustomer[] | null;
    }
  ).customer;
  const account = Array.isArray(rawCustomer) ? rawCustomer[0] : rawCustomer;

  if (!account || account.is_blocked) return null;

  return {
    customer: account,
    sessionId: session.id,
  };
}

export function isBookingOwner(
  booking: { owner_customer_id: string | null; guest_id: string },
  customer: AuthenticatedCustomer
): boolean {
  if (booking.owner_customer_id && booking.owner_customer_id === customer.id) {
    return true;
  }
  if (customer.guest_id && booking.guest_id === customer.guest_id) {
    return true;
  }
  return false;
}

/**
 * Kabinet API lari uchun himoya. `must_change_password` bo'lgan mijoz faqat
 * parolni almashtirish, profilni ko'rish va chiqish amallarini bajara oladi.
 */
export async function requireCustomer(options?: {
  allowMustChange?: boolean;
}): Promise<
  | { ok: true; customer: AuthenticatedCustomer; sessionId: string }
  | { ok: false; response: NextResponse }
> {
  const auth = await getAuthenticatedCustomer();
  if (!auth) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Avtorizatsiya talab qilinadi." },
        { status: 401 }
      ),
    };
  }
  if (auth.customer.must_change_password && !options?.allowMustChange) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          ok: false,
          code: "must_change_password",
          error: "Avval vaqtinchalik parolni yangi parolga almashtiring.",
        },
        { status: 403 }
      ),
    };
  }
  return { ok: true, customer: auth.customer, sessionId: auth.sessionId };
}

/** Haqiqiy kalendar sanasi (YYYY-MM-DD) */
export function isRealIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
  );
}

export function tashkentTodayIso(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(
    new Date()
  );
}
