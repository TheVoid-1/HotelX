import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { jsonError, readJson, requireStaff } from "../_lib";

const ALLOWED_TAGS = ["public-rooms", "public-services", "site-content"] as const;

/**
 * POST /api/pms/revalidate { tags: ["public-rooms" | "public-services" | "site-content"] }
 * PMS da xona/xizmat/sayt kontenti o'zgarganda ommaviy sayt keshini darhol yangilaydi
 * (aks holda 60 soniyagacha eski ma'lumot ko'rinadi).
 */
export async function POST(req: NextRequest) {
  const guard = await requireStaff(req, ["administrator", "resepsionist"]);
  if (!guard.ok) return guard.response;
  const body = await readJson<{ tags?: string[] }>(req);
  const tags = (body?.tags ?? []).filter((t): t is (typeof ALLOWED_TAGS)[number] =>
    (ALLOWED_TAGS as readonly string[]).includes(t)
  );
  if (tags.length === 0) return jsonError("Yangilanadigan teg ko'rsatilmagan.");
  for (const tag of tags) revalidateTag(tag);
  return NextResponse.json({ ok: true, revalidated: tags });
}
