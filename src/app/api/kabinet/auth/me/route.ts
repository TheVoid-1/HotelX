import { NextResponse } from "next/server";
import { getAuthenticatedCustomer } from "@/app/api/kabinet/_lib/auth";

export async function GET() {
  const auth = await getAuthenticatedCustomer();
  if (!auth) {
    return NextResponse.json(
      { ok: false, error: "Avtorizatsiya talab qilinadi." },
      { status: 401 }
    );
  }

  return NextResponse.json(
    { ok: true, customer: auth.customer },
    { status: 200 }
  );
}
