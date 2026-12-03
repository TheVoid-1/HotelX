import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  invalidateStaffSessionCache,
  isUuid,
  jsonError,
  requireStaff,
  revokeAllStaffSessions,
  writeServerAudit,
} from "../../../_lib";

type Params = { params: Promise<{ id: string }> };

/** GET — faol sessiyalar ro'yxati (administrator yoki o'zi) */
export async function GET(req: NextRequest, { params }: Params) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Noto'g'ri identifikator.", 404);
  const guard = await requireStaff(req);
  if (!guard.ok) return guard.response;
  if (guard.staff.role !== "administrator" && guard.staff.id !== id) {
    return jsonError("Ruxsat yo'q.", 403);
  }
  const supabase = getSupabaseServer();
  const { data, error } = await supabase
    .from("staff_sessions")
    .select("id, created_at, last_seen_at, expires_at, user_agent")
    .eq("staff_id", id)
    .eq("is_revoked", false)
    .gt("expires_at", new Date().toISOString())
    .order("last_seen_at", { ascending: false });
  if (error) return jsonError("Sessiyalarni yuklab bo'lmadi.", 500);
  return NextResponse.json({
    sessions: (data ?? []).map((s) => ({
      ...s,
      is_current: s.id === guard.staff.session_id,
    })),
  });
}

/**
 * DELETE — sessiyalarni yopish.
 * ?scope=others : o'zi uchun joriy sessiyadan boshqa hammasini yopish
 * ?sessionId=   : bitta sessiyani yopish
 * (default)     : barcha sessiyalar (administrator boshqa xodim uchun)
 */
export async function DELETE(req: NextRequest, { params }: Params) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Noto'g'ri identifikator.", 404);
  const guard = await requireStaff(req);
  if (!guard.ok) return guard.response;
  const isSelf = guard.staff.id === id;
  if (guard.staff.role !== "administrator" && !isSelf) return jsonError("Ruxsat yo'q.", 403);

  const scope = req.nextUrl.searchParams.get("scope");
  const sessionId = req.nextUrl.searchParams.get("sessionId");
  const supabase = getSupabaseServer();

  if (sessionId) {
    if (!isUuid(sessionId)) return jsonError("Noto'g'ri sessiya.", 404);
    await supabase
      .from("staff_sessions")
      .update({ is_revoked: true, revoked_at: new Date().toISOString() })
      .eq("id", sessionId)
      .eq("staff_id", id);
    invalidateStaffSessionCache();
  } else if (isSelf || scope === "others") {
    await revokeAllStaffSessions(id, isSelf ? guard.staff.session_id : undefined);
  } else {
    await revokeAllStaffSessions(id);
  }

  const { data: target } = await supabase.from("staff").select("full_name").eq("id", id).maybeSingle();
  await writeServerAudit(
    guard.staff,
    "Xavfsizlik",
    `${target?.full_name ?? "Xodim"} sessiyalari yopildi`,
    sessionId ? "Bitta qurilma" : isSelf ? "Boshqa qurilmalar" : "Barcha qurilmalar"
  );
  return NextResponse.json({ ok: true });
}
