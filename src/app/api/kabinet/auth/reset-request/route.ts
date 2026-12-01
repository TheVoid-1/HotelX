import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  formatUzPhoneInput,
  isValidUzPhone,
  limitNoteLength,
} from "@/lib/validation";

interface ResetRequestPayload {
  phone?: string;
  note?: string;
}

export async function POST(request: Request) {
  let body: ResetRequestPayload;
  try {
    body = (await request.json()) as ResetRequestPayload;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Noto'g'ri JSON ma'lumoti." },
      { status: 400 }
    );
  }

  const formattedPhone = formatUzPhoneInput(String(body.phone ?? ""));
  if (!isValidUzPhone(formattedPhone)) {
    return NextResponse.json(
      {
        ok: false,
        error: "Telefon raqami +998 (XX) XXX-XX-XX formatida bo'lishi shart.",
      },
      { status: 400 }
    );
  }

  const note = body.note ? limitNoteLength(String(body.note).trim(), 300) : null;
  const supabase = getSupabaseServer();

  const { data: customer } = await supabase
    .from("customer_accounts")
    .select("id")
    .eq("phone", formattedPhone)
    .maybeSingle();

  // Spam himoyasi: oxirgi 1 soatda shu raqamdan kutilayotgan so'rov bo'lsa yangisi yozilmaydi
  const { data: recentPending } = await supabase
    .from("password_reset_requests")
    .select("id")
    .eq("phone", formattedPhone)
    .eq("status", "kutilmoqda")
    .gte("created_at", new Date(Date.now() - 3600_000).toISOString())
    .limit(1);
  if (recentPending && recentPending.length > 0) {
    return NextResponse.json(
      {
        ok: true,
        message:
          "So'rovingiz allaqachon qabul qilingan. Resepsion xodimi tez orada bog'lanadi.",
      },
      { status: 200 }
    );
  }

  const { error: insertErr } = await supabase
    .from("password_reset_requests")
    .insert({
      phone: formattedPhone,
      customer_id: customer?.id ?? null,
      note,
      status: "kutilmoqda",
    });

  if (insertErr) {
    return NextResponse.json(
      { ok: false, error: "So'rovni yuborishda xatolik yuz berdi." },
      { status: 500 }
    );
  }

  await supabase.from("notifications").insert({
    title: "Parolni tiklash so'rovi",
    message: limitNoteLength(
      `${formattedPhone} raqamli mijoz parolni tiklash uchun yordam so'radi.`,
      300
    ),
    category: "xavfsizlik",
    target_role: "administrator",
    priority: "muhim",
    action_url: "/sozlamalar",
    is_read: false,
  });

  return NextResponse.json(
    {
      ok: true,
      message:
        "So'rovingiz qabul qilindi. Resepsion xodimi shaxsingizni tasdiqlaganidan so'ng vaqtinchalik parol taqdim etadi.",
    },
    { status: 201 }
  );
}
