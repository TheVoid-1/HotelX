export type CabinetLang = "uz" | "ru";

export const CABINET_TEXT = {
  uz: {
    brandSub: "Mehmon Kabineti",
    nav: {
      home: "Bosh sahifa",
      bookings: "Bronlarim",
      services: "Xizmatlar",
      billing: "Hisobim",
      profile: "Profilim",
      notifications: "Bildirishnomalar",
      logout: "Chiqish",
    },
    common: {
      loading: "Yuklanmoqda...",
      save: "Saqlash",
      saving: "Saqlanmoqda...",
      cancel: "Bekor qilish",
      back: "Orqaga",
      submit: "Yuborish",
      submitting: "Yuborilmoqda...",
      noData: "Ma'lumot topilmadi",
      sum: "so'm",
      room: "xona",
      nights: "kecha",
      ownerBadge: "Bron egasi",
      guestBadge: "Biriktirilgan mehmon",
      viewAll: "Barchasini ko'rish",
      details: "Batafsil",
    },
    bookingStatus: {
      tasdiqlash_kutilmoqda: "Tasdiqlash kutilmoqda",
      kutilmoqda: "Tasdiqlangan",
      joylashgan: "Joylashgan (Faol)",
      chiqgan: "Yakunlangan",
      bekor_qilingan: "Bekor qilingan",
    } as Record<string, string>,
    serviceStatus: {
      yangi: "Yangi so'rov",
      tasdiqlangan: "Tasdiqlangan",
      bajarildi: "Bajarildi",
      rad_etilgan: "Rad etilgan",
      bekor_qilingan: "Bekor qilingan",
    } as Record<string, string>,
    consentStatus: {
      kerak_emas: "Kelishilgan narx shart emas",
      kutilmoqda: "Narx roziligi kutilmoqda",
      rozilik_berildi: "Narxga rozilik berildi",
      rad_etildi: "Taklif rad etildi",
    } as Record<string, string>,
    changeStatus: {
      kutilmoqda: "Ko'rib chiqilmoqda",
      tasdiqlangan: "Tasdiqlangan",
      rad_etilgan: "Rad etilgan",
    } as Record<string, string>,
    boardTypes: {
      RO: "Faqat xona (RO)",
      BB: "Nonushta bilan (BB)",
      HB: "Yarim pansion (HB)",
      FB: "To'liq pansion (FB)",
    } as Record<string, string>,
  },
  ru: {
    brandSub: "Кабинет гостя",
    nav: {
      home: "Главная",
      bookings: "Мои брони",
      services: "Услуги",
      billing: "Мой счет",
      profile: "Профиль",
      notifications: "Уведомления",
      logout: "Выйти",
    },
    common: {
      loading: "Загрузка...",
      save: "Сохранить",
      saving: "Сохранение...",
      cancel: "Отмена",
      back: "Назад",
      submit: "Отправить",
      submitting: "Отправка...",
      noData: "Данные не найдены",
      sum: "сум",
      room: "номер",
      nights: "ночей",
      ownerBadge: "Владелец брони",
      guestBadge: "Прикрепленный гость",
      viewAll: "Посмотреть все",
      details: "Подробнее",
    },
    bookingStatus: {
      tasdiqlash_kutilmoqda: "Ожидает подтверждения",
      kutilmoqda: "Подтверждено",
      joylashgan: "Проживает (Активно)",
      chiqgan: "Завершено",
      bekor_qilingan: "Отменено",
    } as Record<string, string>,
    serviceStatus: {
      yangi: "Новый запрос",
      tasdiqlangan: "Подтвержден",
      bajarildi: "Выполнен",
      rad_etilgan: "Отклонен",
      bekor_qilingan: "Отменен",
    } as Record<string, string>,
    consentStatus: {
      kerak_emas: "Согласование цены не требуется",
      kutilmoqda: "Ожидает вашего согласия",
      rozilik_berildi: "Цена согласована",
      rad_etildi: "Предложение отклонено",
    } as Record<string, string>,
    changeStatus: {
      kutilmoqda: "На рассмотрении",
      tasdiqlangan: "Одобрено",
      rad_etilgan: "Отклонено",
    } as Record<string, string>,
    boardTypes: {
      RO: "Только номер (RO)",
      BB: "С завтраком (BB)",
      HB: "Полупансион (HB)",
      FB: "Полный пансион (FB)",
    } as Record<string, string>,
  },
};

export function formatCabinetMoney(amount: number, lang: CabinetLang): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${formatted} ${CABINET_TEXT[lang].common.sum}`;
}
