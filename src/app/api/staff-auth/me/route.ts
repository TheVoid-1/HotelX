import { NextRequest, NextResponse } from "next/server";
import {
  clearSessionCookie,
  getActiveStaffFromToken,
  STAFF_SESSION_COOKIE,
} from "../_lib";

export async function GET(req: NextRequest) {
  const token = req.cookies.get(STAFF_SESSION_COOKIE)?.value;
  const staff = await getActiveStaffFromToken(token);

  if (!staff) {
    const res = NextResponse.json(
      { error: "Sessiya faol emas yoki bekor qilingan." },
      { status: 401 }
    );
    clearSessionCookie(res);
    return res;
  }

  return NextResponse.json({
    staff: {
      id: staff.id,
      login: staff.login,
      full_name: staff.full_name,
      role: staff.role,
      shift_label: staff.shift_label,
      must_change_password: staff.must_change_password,
    },
  });
}
