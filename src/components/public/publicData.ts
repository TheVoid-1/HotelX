export interface GalleryImageItem {
  id: string;
  src: string;
  category: "architecture" | "rooms" | "dining" | "wellness" | "nature";
  titleUz: string;
  titleRu: string;
  captionUz: string;
  captionRu: string;
}

export const GALLERY_IMAGES: GalleryImageItem[] = [
  {
    id: "hero-resort",
    src: "/resort-images/hero-resort.jpg",
    category: "architecture",
    titleUz: "Asosiy kurort majmuasi",
    titleRu: "Главный курортный комплекс",
    captionUz: "Ochiq hovuz va tog' manzarali asosiy bino",
    captionRu: "Главное здание с открытым бассейном и видом на горы",
  },
  {
    id: "grand-hall",
    src: "/resort-images/grand-hall.jpg",
    category: "architecture",
    titleUz: "Markaziy qabul zali",
    titleRu: "Центральный холл приема",
    captionUz: "Keng lobby va mehmonlarni kutib olish hududi",
    captionRu: "Просторный лобби и зона приема гостей",
  },
  {
    id: "architecture-staircase",
    src: "/resort-images/architecture-staircase.jpg",
    category: "architecture",
    titleUz: "Me'moriy zinapoya va interyer",
    titleRu: "Архитектурная лестница и интерьер",
    captionUz: "Tabiiy tosh va issiq yog'och uyg'unligi",
    captionRu: "Гармония натурального камня и теплого дерева",
  },
  {
    id: "luxury-amenity",
    src: "/resort-images/luxury-amenity.jpg",
    category: "rooms",
    titleUz: "Xona va qulayliklar",
    titleRu: "Номера и удобства",
    captionUz: "Sokin dam olish uchun tayyorlangan interyer tafsilotlari",
    captionRu: "Детали интерьера для спокойного отдыха",
  },
  {
    id: "gourmet-dining",
    src: "/resort-images/gourmet-dining.jpg",
    category: "dining",
    titleUz: "Restoran va nonushta hududi",
    titleRu: "Ресторан и зона завтраков",
    captionUz: "Milliy va xalqaro taomlar taqdim etiladigan zal",
    captionRu: "Зал с национальной и международной кухней",
  },
  {
    id: "spa-wellness",
    src: "/resort-images/spa-wellness.jpg",
    category: "wellness",
    titleUz: "Spa va sog'lomlashtirish markazi",
    titleRu: "Спа и оздоровительный центр",
    captionUz: "Dam olish va tiklanish muolajalari hududi",
    captionRu: "Зона отдыха и восстановительных процедур",
  },
  {
    id: "scenic-river",
    src: "/resort-images/scenic-river.jpg",
    category: "nature",
    titleUz: "Soy bo'yi sayr yo'lagi",
    titleRu: "Прогулочная зона у реки",
    captionUz: "Yashil hudud va sokin tabiat manzarasi",
    captionRu: "Зеленая территория и спокойный природный пейзаж",
  },
  {
    id: "heritage",
    src: "/resort-images/heritage.jpg",
    category: "rooms",
    titleUz: "Hovli va terassa",
    titleRu: "Внутренний дворик и терраса",
    captionUz: "Kechki hordiq chiqarish uchun ochiq ayvon",
    captionRu: "Открытая терраса для вечернего отдыха",
  },
];

export interface CategoryMeta {
  image: string;
  areaSqm: number;
  bedUz: string;
  bedRu: string;
  descUz: string;
  descRu: string;
  inclusionsUz: string[];
  inclusionsRu: string[];
}

export function getCategoryMeta(category: string): CategoryMeta {
  const key = category.toLowerCase();
  if (key.includes("presidential") || key.includes("skyline") || key.includes("penthouse")) {
    return {
      image: "/resort-images/room-presidential.jpg",
      areaSqm: 92,
      bedUz: "King-size karavot + alohida mehmonxona",
      bedRu: "Кровать King-size + отдельная гостиная",
      descUz:
        "Keng panoramali oyna, alohida dam olish hududi va yuqori qulaylikka ega premium toifadagi xona.",
      descRu:
        "Номер премиум-класса с панорамными окнами, отдельной зоной отдыха и повышенным комфортом.",
      inclusionsUz: [
        "Tezkor Wi-Fi va ish stoli",
        "Shaxsiy terassa va panoramali ko'rinish",
        "Keng yuvinish xonasi va xalatlar",
        "24/7 resepsion va xona xizmati",
      ],
      inclusionsRu: [
        "Высокоскоростной Wi-Fi и рабочая зона",
        "Личная терраса и панорамный вид",
        "Просторная ванная комната и халаты",
        "Круглосуточный ресепшн и обслуживание",
      ],
    };
  }
  if (key.includes("villa")) {
    return {
      image: "/resort-images/room-villa.jpg",
      areaSqm: 78,
      bedUz: "King-size karavot va oilaviy zona",
      bedRu: "Кровать King-size и семейная зона",
      descUz:
        "Hovli yoki bog'ga chiqish imkoniyatiga ega, oilaviy va sokin hordiq uchun mo'ljallangan keng villa.",
      descRu:
        "Просторная вилла с выходом в сад или дворик, предназначенная для спокойного семейного отдыха.",
      inclusionsUz: [
        "Alohida kirish va ochiq ayvon",
        "Iqlim nazorati va smart TV",
        "Mini-bar va choy-qahva to'plami",
        "Bepul avtoturargoh",
      ],
      inclusionsRu: [
        "Отдельный вход и открытая веранда",
        "Климат-контроль и Smart TV",
        "Мини-бар и набор для чая и кофе",
        "Бесплатная парковка",
      ],
    };
  }
  if (key.includes("deluxe") || key.includes("garden")) {
    return {
      image: "/resort-images/room-deluxe.jpg",
      areaSqm: 38,
      bedUz: "Queen-size yoki ikkita alohida karavot",
      bedRu: "Кровать Queen-size или две раздельные",
      descUz:
        "Shinam va yorug' deluxe xona — qisqa safarlar hamda oilaviy dam olish uchun qulay tanlov.",
      descRu:
        "Уютный и светлый номер делюкс — удобный выбор для деловых поездок и семейного отдыха.",
      inclusionsUz: [
        "Konditsioner va isitish tizimi",
        "Tezkor Wi-Fi",
        "Dush kabinasi va gigiyena vositalari",
        "24/7 resepsion yordami",
      ],
      inclusionsRu: [
        "Система кондиционирования и отопления",
        "Высокоскоростной Wi-Fi",
        "Душевая кабина и гигиенические принадлежности",
        "Круглосуточная поддержка ресепшн",
      ],
    };
  }
  if (key.includes("lyuks") || key.includes("suite") || key.includes("vip")) {
    return {
      image: "/resort-images/luxury-amenity.jpg",
      areaSqm: 54,
      bedUz: "King-size karavot",
      bedRu: "Кровать King-size",
      descUz:
        "Zamonaviy uslubdagi keng lyuks xona, alohida dam olish burchagi va tabiiy yorug'lik bilan.",
      descRu:
        "Просторный номер люкс в современном стиле с отдельной зоной отдыха и естественным освещением.",
      inclusionsUz: [
        "Ortopedik matras va sifatli choyshablar",
        "Tezkor Wi-Fi va ish burchagi",
        "Choy-qahva burchagi va seyf",
        "Kundalik tozalash xizmati",
      ],
      inclusionsRu: [
        "Ортопедический матрас и качественное белье",
        "Высокоскоростной Wi-Fi и рабочий уголок",
        "Чайный уголок и сейф",
        "Ежедневная уборка номера",
      ],
    };
  }
  return {
    image: "/resort-images/room-standard.jpg",
    areaSqm: 28,
    bedUz: "Ikki kishilik qulay karavot",
    bedRu: "Удобная двуспальная кровать",
    descUz:
      "Barcha asosiy qulayliklarga ega toza, sokin va funksional standart toifadagi mehmonxona xonasi.",
    descRu:
      "Чистый, тихий и функциональный стандартный номер со всеми необходимыми удобствами.",
    inclusionsUz: [
      "Bepul Wi-Fi",
      "Iqlim nazorati",
      "Kundalik tozalash",
      "Shaxsiy seyf",
    ],
    inclusionsRu: [
      "Бесплатный Wi-Fi",
      "Климат-контроль",
      "Ежедневная уборка",
      "Индивидуальный сейф",
    ],
  };
}

export interface SiteContactsContent {
  phone: string;
  email: string;
  address: string;
  hours: string;
  telegram?: string;
}

export const DEFAULT_CONTACTS_UZ: SiteContactsContent = {
  phone: "+998 (71) 200-45-00",
  email: "info@hotelx.uz",
  address: "Toshkent viloyati, Bo'stonliq tumani, Chimyon yo'li 14-uy",
  hours: "Resepsion: 24/7 · Bron bo'limi: 08:00 — 22:00",
  telegram: "@hotelx_uz",
};

export const DEFAULT_CONTACTS_RU: SiteContactsContent = {
  phone: "+998 (71) 200-45-00",
  email: "info@hotelx.uz",
  address: "Ташкентская область, Бостанлыкский район, ул. Чимган 14",
  hours: "Ресепшн: 24/7 · Отдел бронирования: 08:00 — 22:00",
  telegram: "@hotelx_uz",
};

export function formatPublicSom(amount: number, lang: "uz" | "ru"): string {
  const num = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return lang === "ru" ? `${formatted} сум` : `${formatted} so'm`;
}

export function ruPlural(
  count: number,
  one: string,
  few: string,
  many: string
): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

const SERVICE_CATEGORY_RU: Record<string, string> = {
  transport: "Трансфер и транспорт",
  "sog'lomlashtirish": "Спа и оздоровление",
  soglomlashtirish: "Спа и оздоровление",
  ovqatlanish: "Питание",
  ekskursiya: "Экскурсии",
  umumiy: "Общие услуги",
  bolalar: "Для детей",
  biznes: "Бизнес-услуги",
};

export function translateServiceCategory(
  category: string,
  lang: "uz" | "ru"
): string {
  if (lang !== "ru") return category;
  const key = category.trim().toLowerCase();
  return SERVICE_CATEGORY_RU[key] ?? category;
}

export function translateServiceName(name: string, lang: "uz" | "ru"): string {
  if (lang !== "ru") return name;
  const lower = name.toLowerCase();
  if (lower.includes("aeroport") && lower.includes("transfer")) {
    return "VIP-трансфер из аэропорта (Mercedes S-Class)";
  }
  if (lower.includes("spa") && lower.includes("hamam")) {
    return "Спа и хаммам комплекс (2 часа)";
  }
  if (lower.includes("xonaga kechki ovqat")) {
    return "Ужин в номер (Меню от шефа)";
  }
  if (lower.includes("nonushta")) {
    return "Завтрак в номер";
  }
  if (lower.includes("ekskursiya") || lower.includes("tog'")) {
    return "Горная экскурсия с гидом";
  }
  if (lower.includes("kir yuvish") || lower.includes("kimyoviy")) {
    return "Прачечная и химчистка";
  }
  return name;
}

export interface FaqEntry {
  q: string;
  a: string;
}

export const DEFAULT_FAQ_UZ: FaqEntry[] = [
  {
    q: "Onlayn bron so'rovi yuborilgandan keyin xona darhol band qilinadimi?",
    a: "Yo'q. Sayt orqali yuborilgan murojaat dastlabki bron so'rovi hisoblanadi. Resepsion xodimi xonaning haqiqiy bandligini tekshirib, siz bilan telefon orqali bog'lanadi va tasdiqlaydi.",
  },
  {
    q: "Kirish (Check-in) va chiqish (Check-out) vaqtlari qanday?",
    a: "Standart kirish vaqti 14:00 dan boshlanadi, chiqish vaqti esa 12:00 gacha. Erta kirish yoki kech chiqish imkoniyati resepsion bilan oldindan kelishiladi.",
  },
  {
    q: "Ovqatlanish turlari (RO, BB, HB, FB) nimani anglatadi?",
    a: "RO — ovqatlanishsiz, BB — nonushta bilan, HB — yarim pansion (nonushta va kechki ovqat), FB — to'liq pansion (uch mahal ovqat).",
  },
  {
    q: "Kelganda qanday hujjatlar talab qilinadi?",
    a: "Ro'yxatdan o'tishda O'zbekiston fuqarolari uchun pasport yoki ID-karta, xorijiy mehmonlar uchun amaldagi pasport talab qilinadi.",
  },
];

export const DEFAULT_FAQ_RU: FaqEntry[] = [
  {
    q: "Бронируется ли номер мгновенно после отправки заявки на сайте?",
    a: "Нет. Заявка с сайта является предварительным запросом. Администратор ресепшн проверяет актуальную доступность и связывается с вами по телефону для подтверждения.",
  },
  {
    q: "Какое время заезда (Check-in) и выезда (Check-out)?",
    a: "Стандартное время заезда — с 14:00, выезда — до 12:00. Возможность раннего заезда или позднего выезда согласовывается с ресепшн заранее.",
  },
  {
    q: "Что означают типы питания (RO, BB, HB, FB)?",
    a: "RO — без питания, BB — с завтраком, HB — полупансион (завтрак и ужин), FB — полный пансион (трехразовое питание).",
  },
  {
    q: "Какие документы нужны при заселении?",
    a: "При регистрации требуется паспорт или ID-карта для граждан Узбекистана, действующий паспорт — для иностранных гостей.",
  },
];

export const DEFAULT_ABOUT_UZ = {
  subtitle: "Sokin tabiat va zamonaviy qulaylik uyg'unligi",
  lead: "HotelX — mehmonlarga qulay turar joy, tartibli xizmat ko'rsatish va shaffof bron qilish jarayonini taklif etuvchi dam olish majmuasi namunasidir.",
  paragraphs: [
    "Majmuamizda turli toifadagi xonalar, ovqatlanish dasturlari (RO, BB, HB, FB) va qo'shimcha dam olish xizmatlari bir tizimda boshqariladi.",
    "Har bir onlayn murojaat resepsionist tomonidan alohida ko'rib chiqiladi, shuning uchun siz xona holati va narxlar bo'yicha aniq ma'lumot olasiz.",
  ],
  pillars: [
    {
      title: "Shaffof jarayon",
      desc: "Bron so'rovlari va narxlar oldindan aniq ko'rsatiladi, yashirin to'lovlarsiz.",
    },
    {
      title: "Doimiy aloqa",
      desc: "Resepsion jamoasi 24/7 tartibida mehmonlar savollariga javob beradi.",
    },
    {
      title: "Qulay joylashuv",
      desc: "Tabiatga yaqin sokin muhit va toza havo.",
    },
  ],
};

export const DEFAULT_ABOUT_RU = {
  subtitle: "Гармония спокойной природы и современного комфорта",
  lead: "HotelX — образец курортного комплекса с продуманным размещением, упорядоченным сервисом и прозрачным процессом бронирования.",
  paragraphs: [
    "В комплексе представлены номера различных категорий, программы питания (RO, BB, HB, FB) и дополнительные услуги отдыха в единой системе.",
    "Каждая онлайн-заявка рассматривается администратором индивидуально, чтобы вы получили точную информацию по наличию и стоимости.",
  ],
  pillars: [
    {
      title: "Прозрачный процесс",
      desc: "Заявки на бронирование и тарифы понятны заранее, без скрытых доплат.",
    },
    {
      title: "Постоянная связь",
      desc: "Команда ресепшн круглосуточно помогает гостям по всем вопросам.",
    },
    {
      title: "Удобное расположение",
      desc: "Спокойная атмосфера рядом с природой и свежим воздухом.",
    },
  ],
};

export const DEFAULT_RULES_UZ = {
  intro: "Mehmonlarning xavfsizligi va sokin dam olishini ta'minlash uchun quyidagi ichki tartib-qoidalar amal qiladi (namuna matn):",
  sections: [
    {
      title: "1. Joylashish va chiqish tartibi",
      items: [
        "Joylashish (Check-in): soat 14:00 dan.",
        "Chiqish (Check-out): soat 12:00 gacha.",
        "Ro'yxatdan o'tish uchun shaxsni tasdiqlovchi hujjat (pasport / ID-karta) taqdim etiladi.",
      ],
    },
    {
      title: "2. Sokinlik va xavfsizlik",
      items: [
        "Soat 23:00 dan 07:00 gacha xonalar va yo'laklarda sokinlik saqlanadi.",
        "Xonalarda chekish taqiqlanadi; buning uchun maxsus belgilangan ochiq hududlar mavjud.",
        "Mehmonxona mulkiga yetkazilgan zarar amaldagi tariflar asosida qoplanadi.",
      ],
    },
    {
      title: "3. Bronni bekor qilish va o'zgartirish",
      items: [
        "Sayt orqali yuborilgan so'rov resepsion tasdiqlaganidan so'ng kuchga kiradi.",
        "Sana o'zgartirish yoki bekor qilish bo'yicha kirish sanasidan kamida 24 soat oldin xabar berish tavsiya etiladi.",
      ],
    },
  ],
};

export const DEFAULT_RULES_RU = {
  intro: "Для безопасности и спокойного отдыха гостей действуют следующие правила проживания (пример текста):",
  sections: [
    {
      title: "1. Заезд и выезд",
      items: [
        "Заезд (Check-in): с 14:00.",
        "Выезд (Check-out): до 12:00.",
        "Для регистрации необходим документ, удостоверяющий личность (паспорт / ID-карта).",
      ],
    },
    {
      title: "2. Тишина и безопасность",
      items: [
        "С 23:00 до 07:00 просим соблюдать тишину в номерах и коридорах.",
        "Курение в номерах запрещено; предусмотрены специально отведенные открытые зоны.",
        "Ущерб имуществу отеля возмещается согласно действующему прейскуранту.",
      ],
    },
    {
      title: "3. Изменение и отмена брони",
      items: [
        "Заявка с сайта вступает в силу после подтверждения администратором ресепшн.",
        "Об изменении дат или отмене рекомендуется сообщить не менее чем за 24 часа до заезда.",
      ],
    },
  ],
};

export const DEFAULT_PRIVACY_UZ = {
  intro: "Ushbu maxfiylik siyosati mehmonlarning sayt orqali yuborgan shaxsiy ma'lumotlarini qayta ishlash tartibini tushuntiradi (namuna matn).",
  sections: [
    {
      title: "1. Yig'iladigan ma'lumotlar",
      body: "Bron so'rovi yuborilganda ismingiz, telefon raqamingiz, ixtiyoriy elektron pochta manzilingiz hamda tanlangan sanalar va xona toifasi saqlanadi.",
    },
    {
      title: "2. Ma'lumotlardan foydalanish maqsadi",
      body: "Ma'lumotlar faqat bron so'rovingizni ko'rib chiqish, siz bilan bog'lanish va mehmonxona xizmatlarini tashkil etish uchun ishlatiladi.",
    },
    {
      title: "3. Ma'lumotlarni himoyalash",
      body: "Shaxsiy ma'lumotlar uchinchi shaxslarga sotilmaydi va ruxsatsiz kirishdan himoyalangan tizimda saqlanadi.",
    },
  ],
};

export const DEFAULT_PRIVACY_RU = {
  intro: "Настоящая политика конфиденциальности описывает порядок обработки данных, передаваемых через сайт (пример текста).",
  sections: [
    {
      title: "1. Собираемые данные",
      body: "При отправке заявки на бронирование сохраняются ваше имя, номер телефона, необязательный email, выбранные даты и категория номера.",
    },
    {
      title: "2. Цель использования данных",
      body: "Данные используются исключительно для рассмотрения заявки, связи с вами и организации гостиничных услуг.",
    },
    {
      title: "3. Защита информации",
      body: "Персональные данные не передаются третьим лицам в коммерческих целях и хранятся в защищенной системе.",
    },
  ],
};
