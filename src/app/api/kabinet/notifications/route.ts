import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { getAuthenticatedCustomer } from "@/app/api/kabinet/_lib/auth";

export interface CustomerNotificationItem {
  id: string;
  title_uz: string;
  title_ru: string;
  message_uz: string;
  message_ru: string;
  category: "bron" | "xizmat" | "ozgarish" | "narx";
  created_at: string;
  link: string;
}

export async function GET() {
  const auth = await getAuthenticatedCustomer();
  if (!auth) {
    return NextResponse.json(
      { ok: false, error: "Avtorizatsiya talab qilinadi." },
      { status: 401 }
    );
  }

  const { customer } = auth;
  const supabase = getSupabaseServer();

  let ownerQuery = supabase
    .from("bookings")
    .select("id, booking_code, status, check_in_date, check_out_date, created_at");

  if (customer.guest_id) {
    ownerQuery = ownerQuery.or(
      `owner_customer_id.eq.${customer.id},guest_id.eq.${customer.guest_id}`
    );
  } else {
    ownerQuery = ownerQuery.eq("owner_customer_id", customer.id);
  }

  const [{ data: ownerBookings }, { data: serviceRequests }, { data: changeRequests }] =
    await Promise.all([
      ownerQuery,
      supabase
        .from("service_requests")
        .select(
          "id, booking_id, service_name_snapshot, status, price_consent_status, proposed_price, staff_reply, rejection_reason, updated_at, created_at"
        )
        .eq("customer_id", customer.id)
        .order("updated_at", { ascending: false })
        .limit(20),
      supabase
        .from("booking_change_requests")
        .select("id, booking_id, request_type, reason, status, staff_reply, reviewed_at, created_at")
        .eq("customer_id", customer.id)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

  const items: CustomerNotificationItem[] = [];

  for (const b of ownerBookings ?? []) {
    if (b.status === "kutilmoqda") {
      items.push({
        id: `booking-${b.id}`,
        title_uz: `Bron tasdiqlandi (${b.booking_code})`,
        title_ru: `Бронирование подтверждено (${b.booking_code})`,
        message_uz: `${b.check_in_date} — ${b.check_out_date} sanalari uchun broningiz tasdiqlandi.`,
        message_ru: `Ваше бронирование на ${b.check_in_date} — ${b.check_out_date} подтверждено.`,
        category: "bron",
        created_at: b.created_at,
        link: `/kabinet/bronlarim/${b.id}`,
      });
    } else if (b.status === "joylashgan") {
      items.push({
        id: `booking-active-${b.id}`,
        title_uz: `Xush kelibsiz (${b.booking_code})`,
        title_ru: `Добро пожаловать (${b.booking_code})`,
        message_uz: `Sizning turishingiz faol. Qo'shimcha xizmatlarni kabinet orqali buyurtma qilishingiz mumkin.`,
        message_ru: `Ваше проживание активно. Вы можете заказывать дополнительные услуги через кабинет.`,
        category: "bron",
        created_at: b.created_at,
        link: `/kabinet/bronlarim/${b.id}`,
      });
    }
  }

  for (const sr of serviceRequests ?? []) {
    if (sr.price_consent_status === "kutilmoqda" && sr.proposed_price !== null) {
      items.push({
        id: `sr-price-${sr.id}`,
        title_uz: `Kelishilgan narx taklifi: ${sr.service_name_snapshot}`,
        title_ru: `Предложение цены: ${sr.service_name_snapshot}`,
        message_uz: `Xodim tomonidan yangi narx taklif qilindi. Rozilik berish yoki rad etish uchun bosing.`,
        message_ru: `Сотрудник предложил новую цену. Нажмите, чтобы подтвердить или отклонить.`,
        category: "narx",
        created_at: sr.updated_at,
        link: `/kabinet/xizmatlar/tarix/${sr.id}`,
      });
    } else if (sr.status !== "yangi") {
      const statusUz =
        sr.status === "tasdiqlangan"
          ? "tasdiqlandi"
          : sr.status === "bajarildi"
          ? "bajarildi"
          : "rad etildi";
      const statusRu =
        sr.status === "tasdiqlangan"
          ? "подтвержден"
          : sr.status === "bajarildi"
          ? "выполнен"
          : "отклонен";
      items.push({
        id: `sr-${sr.id}`,
        title_uz: `Xizmat so'rovi ${statusUz}`,
        title_ru: `Запрос услуги ${statusRu}`,
        message_uz: `${sr.service_name_snapshot}${sr.staff_reply ? ` — ${sr.staff_reply}` : ""}`,
        message_ru: `${sr.service_name_snapshot}${sr.staff_reply ? ` — ${sr.staff_reply}` : ""}`,
        category: "xizmat",
        created_at: sr.updated_at,
        link: `/kabinet/xizmatlar/tarix/${sr.id}`,
      });
    }
  }

  for (const cr of changeRequests ?? []) {
    const typeUz = cr.request_type === "sana_ozgartirish" ? "Sana o'zgartirish" : "Bekor qilish";
    const typeRu = cr.request_type === "sana_ozgartirish" ? "Изменение дат" : "Отмена брони";
    const stUz =
      cr.status === "tasdiqlangan"
        ? "tasdiqlandi"
        : cr.status === "rad_etilgan"
        ? "rad etildi"
        : "ko'rib chiqilmoqda";
    const stRu =
      cr.status === "tasdiqlangan"
        ? "одобрен"
        : cr.status === "rad_etilgan"
        ? "отклонен"
        : "на рассмотрении";
    items.push({
      id: `cr-${cr.id}`,
      title_uz: `${typeUz} so'rovi ${stUz}`,
      title_ru: `Запрос (${typeRu}) ${stRu}`,
      message_uz: cr.staff_reply ?? cr.reason,
      message_ru: cr.staff_reply ?? cr.reason,
      category: "ozgarish",
      created_at: cr.reviewed_at ?? cr.created_at,
      link: `/kabinet/bronlarim/${cr.booking_id}`,
    });
  }

  items.sort((a, b) => (b.created_at > a.created_at ? 1 : -1));

  return NextResponse.json({ ok: true, notifications: items }, { status: 200 });
}
