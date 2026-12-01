import { NextResponse } from "next/server";
import { getAuthenticatedCustomer } from "@/app/api/kabinet/_lib/auth";

export async function GET() {
  const auth = await getAuthenticatedCustomer();
  if (!auth) {
    // Kirmagan foydalanuvchi oddiy holat: konsolda 401 chiqmasligi uchun 200 + null
    return NextResponse.json(
      { ok: true, customer: null },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }

  return NextResponse.json(
    { ok: true, customer: auth.customer },
    { status: 200 }
  );
}
