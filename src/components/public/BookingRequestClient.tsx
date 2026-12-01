"use client";

import React, { useEffect, useId, useMemo, useState } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowRight, CheckCircle2, Info } from "lucide-react";
import {
  formatUzPhoneInput,
  isValidUzPhone,
  limitNoteLength,
  sanitizeGuestName,
} from "@/lib/validation";
import { usePublicLang } from "./PublicLangContext";
import {
  formatPublicSom,
  getCategoryMeta,
  translateServiceName,
} from "./publicData";
import { CustomSelect } from "@/components/ui/CustomSelect";
import type { PublicRoomSummary, PublicServiceSummary } from "./serverPublicData";

interface BookingRequestClientProps {
  rooms: PublicRoomSummary[];
  services: PublicServiceSummary[];
}

function getIsoDate(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDaysToIso(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return getIsoDate(days);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function calcNights(checkIn: string, checkOut: string): number {
  const [y1, m1, d1] = checkIn.split("-").map(Number);
  const [y2, m2, d2] = checkOut.split("-").map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return 0;
  return Math.round(
    (Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000
  );
}

export function BookingRequestClient({
  rooms,
  services,
}: BookingRequestClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { lang, t } = usePublicLang();
  const baseId = useId();

  const categories = useMemo(
    () => Array.from(new Set(rooms.map((r) => r.category))),
    [rooms]
  );

  const initialCategory = searchParams.get("category") ?? categories[0] ?? "";
  const rawGuests = searchParams.get("guests") || "2";
  const normalizedGuests = rawGuests === "5+" ? "5" : rawGuests;
  const initialService = searchParams.get("service") ?? "";
  const matchedInitialService = services.some((s) => s.name === initialService)
    ? initialService
    : "";

  const [checkIn, setCheckIn] = useState(
    searchParams.get("checkIn") || getIsoDate(1)
  );
  const [checkOut, setCheckOut] = useState(
    searchParams.get("checkOut") || getIsoDate(3)
  );
  const [guestCount, setGuestCount] = useState(normalizedGuests);
  const [roomCount, setRoomCount] = useState("1");
  const [roomCategory, setRoomCategory] = useState(initialCategory);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("+998 ");
  const [email, setEmail] = useState("");
  const [boardType, setBoardType] = useState<"RO" | "BB" | "HB" | "FB">("BB");
  const [serviceInterest, setServiceInterest] = useState(matchedInitialService);
  const [note, setNote] = useState("");
  const [loggedGuestName, setLoggedGuestName] = useState<string | null>(null);

  const handleCheckInChange = (nextCheckIn: string) => {
    setCheckIn(nextCheckIn);
    if (nextCheckIn && (!checkOut || checkOut <= nextCheckIn)) {
      setCheckOut(addDaysToIso(nextCheckIn, 1));
    }
  };

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/kabinet/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            customer?: { full_name?: string; phone?: string; email?: string | null };
          } | null
        ) => {
          if (!active || !data?.customer) return;
          const c = data.customer;
          if (c.full_name) {
            setLoggedGuestName(c.full_name);
            setFullName((prev) => prev || c.full_name || "");
          }
          if (c.phone) setPhone((prev) => (prev === "+998 " || !prev ? formatUzPhoneInput(c.phone || "") : prev));
          if (c.email) setEmail((prev) => prev || c.email || "");
        }
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const nights = calcNights(checkIn, checkOut);

  const selectedSampleRoom = useMemo(() => {
    if (!rooms.length) return null;
    return (
      rooms.find(
        (r) => r.category.toLowerCase() === roomCategory.toLowerCase()
      ) ?? rooms[0]
    );
  }, [rooms, roomCategory]);

  const selectedServiceObj = useMemo(
    () => services.find((s) => s.name === serviceInterest) ?? null,
    [services, serviceInterest]
  );

  const baseStayTotal =
    nights > 0 && selectedSampleRoom
      ? nights * selectedSampleRoom.base_price * Math.max(1, Number(roomCount) || 1)
      : 0;
  const estimatedTotal = baseStayTotal;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanName = sanitizeGuestName(fullName).trim();
    if (cleanName.length < 2) {
      setErrorMsg(
        t(
          "Iltimos, to'liq ismingizni kiriting (kamida 2 ta harf).",
          "Пожалуйста, введите полное имя (минимум 2 буквы)."
        )
      );
      return;
    }

    if (!isValidUzPhone(phone)) {
      setErrorMsg(
        t(
          "Telefon raqami +998 (XX) XXX-XX-XX formatida to'liq kiritilishi shart.",
          "Номер телефона должен быть указан в формате +998 (XX) XXX-XX-XX."
        )
      );
      return;
    }

    const trimmedEmail = email.trim();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg(
        t(
          "Iltimos, to'g'ri email manzilini kiriting.",
          "Пожалуйста, введите корректный адрес email."
        )
      );
      return;
    }

    if (nights <= 0 || nights > 90) {
      setErrorMsg(
        t(
          "Chiqish sanasi kirish sanasidan keyin bo'lishi kerak (1 dan 90 kechagacha).",
          "Дата выезда должна быть позже даты заезда (от 1 до 90 ночей)."
        )
      );
      return;
    }

    const extraParts: string[] =
      lang === "ru"
        ? [`Гостей: ${guestCount}`, `Номеров: ${roomCount}`]
        : [`Mehmonlar: ${guestCount}`, `Xonalar soni: ${roomCount}`];
    if (serviceInterest) {
      extraParts.push(
        lang === "ru"
          ? `Услуга: ${serviceInterest}`
          : `Qiziqtirgan xizmat: ${serviceInterest}`
      );
    }
    if (note.trim()) {
      extraParts.push(note.trim());
    }
    const combinedNotes = limitNoteLength(extraParts.join(" · "), 300);

    setSubmitting(true);
    try {
      const res = await fetch("/api/public-booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: cleanName,
          phone,
          email: email.trim() || undefined,
          room_category: roomCategory || undefined,
          room_count: Math.max(1, Number(roomCount) || 1),
          check_in_date: checkIn,
          check_out_date: checkOut,
          board_type: boardType,
          notes: combinedNotes,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.booking?.booking_code) {
        setErrorMsg(
          data?.error ||
            t(
              "So'rovni yuborishda xatolik yuz berdi. Iltimos, qayta urinib ko'ring.",
              "Ошибка при отправке заявки. Пожалуйста, попробуйте снова."
            )
        );
        setSubmitting(false);
        return;
      }

      router.push(
        `/sorov-yuborildi?code=${encodeURIComponent(data.booking.booking_code)}`
      );
    } catch {
      setErrorMsg(
        t(
          "Server bilan aloqa o'rnatilmadi. Internetni tekshirib qayta urinib ko'ring.",
          "Не удалось связаться с сервером. Проверьте подключение и повторите."
        )
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#FAF8F5] py-14 text-[#0D1B2A]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#7A5E35]">
            {t("Onlayn murojaat", "Онлайн-заявка")}
          </p>
          <h1
            className="mt-2 text-4xl font-semibold text-[#0D1B2A] sm:text-5xl"
            style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
          >
            {t("Bron so'rovi yuborish", "Заявка на бронирование")}
          </h1>
          <p className="mt-3 text-base text-[#5C5346]">
            {t(
              "Ma'lumotlaringizni qoldiring — resepsionistimiz bo'sh xonani tekshirib, siz bilan bog'lanadi.",
              "Оставьте ваши данные — наш администратор проверит наличие номера и свяжется с вами."
            )}
          </p>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-12">
          <form
            noValidate
            onSubmit={handleSubmit}
            className="space-y-6 rounded-2xl border border-[#E6DFD3] bg-white p-6 shadow-sm sm:p-8 lg:col-span-8"
          >
            {errorMsg && (
              <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor={`${baseId}-checkin`}
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-[#5C5346]"
                >
                  {t("Kirish sanasi *", "Дата заезда *")}
                </label>
                <input
                  id={`${baseId}-checkin`}
                  type="date"
                  value={checkIn}
                  min={getIsoDate(0)}
                  onChange={(e) => handleCheckInChange(e.target.value)}
                  required
                  className="w-full rounded-lg border border-[#DED5C7] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#0D1B2A] outline-none focus:border-[#7A5E35]"
                />
              </div>
              <div>
                <label
                  htmlFor={`${baseId}-checkout`}
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-[#5C5346]"
                >
                  {t("Chiqish sanasi *", "Дата выезда *")}
                </label>
                <input
                  id={`${baseId}-checkout`}
                  type="date"
                  value={checkOut}
                  min={addDaysToIso(checkIn || getIsoDate(0), 1)}
                  onChange={(e) => setCheckOut(e.target.value)}
                  required
                  className="w-full rounded-lg border border-[#DED5C7] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#0D1B2A] outline-none focus:border-[#7A5E35]"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor={`${baseId}-category`}
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-[#5C5346]"
                >
                  {t("Xona toifasi", "Категория номера")}
                </label>
                <CustomSelect
                  id={`${baseId}-category`}
                  variant="resort"
                  value={roomCategory}
                  onChange={setRoomCategory}
                  ariaLabel={t("Xona toifasi", "Категория номера")}
                  options={
                    categories.length === 0
                      ? [{ value: "", label: t("Standart", "Стандарт") }]
                      : categories.map((cat) => ({ value: cat, label: cat }))
                  }
                />
              </div>
              <div>
                <label
                  htmlFor={`${baseId}-guests`}
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-[#5C5346]"
                >
                  {t("Mehmonlar soni", "Количество гостей")}
                </label>
                <CustomSelect
                  id={`${baseId}-guests`}
                  variant="resort"
                  value={guestCount}
                  onChange={setGuestCount}
                  ariaLabel={t("Mehmonlar soni", "Количество гостей")}
                  options={["1", "2", "3", "4", "5", "6"].map((n) => ({
                    value: n,
                    label: n === "5" && rawGuests === "5+" ? "5+" : n,
                  }))}
                />
              </div>
              <div>
                <label
                  htmlFor={`${baseId}-rooms`}
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-[#5C5346]"
                >
                  {t("Xonalar soni", "Количество номеров")}
                </label>
                <CustomSelect
                  id={`${baseId}-rooms`}
                  variant="resort"
                  value={roomCount}
                  onChange={setRoomCount}
                  ariaLabel={t("Xonalar soni", "Количество номеров")}
                  options={["1", "2", "3", "4"].map((n) => ({
                    value: n,
                    label: n,
                  }))}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor={`${baseId}-fullname`}
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-[#5C5346]"
                >
                  {t("To'liq ism-familiya *", "Полное имя *")}
                </label>
                <input
                  id={`${baseId}-fullname`}
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(sanitizeGuestName(e.target.value))}
                  placeholder={t("Masalan: Azizbek Karimov", "Например: Азизбек Каримов")}
                  required
                  className="w-full rounded-lg border border-[#DED5C7] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#0D1B2A] outline-none focus:border-[#7A5E35]"
                />
              </div>
              <div>
                <label
                  htmlFor={`${baseId}-phone`}
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-[#5C5346]"
                >
                  {t("Telefon raqami *", "Телефон *")}
                </label>
                <input
                  id={`${baseId}-phone`}
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(formatUzPhoneInput(e.target.value))}
                  placeholder="+998 (90) 123-45-67"
                  required
                  className="w-full rounded-lg border border-[#DED5C7] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#0D1B2A] outline-none focus:border-[#7A5E35]"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor={`${baseId}-email`}
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-[#5C5346]"
                >
                  {t("Email (ixtiyoriy)", "Email (необязательно)")}
                </label>
                <input
                  id={`${baseId}-email`}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-lg border border-[#DED5C7] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#0D1B2A] outline-none focus:border-[#7A5E35]"
                />
              </div>
              <div>
                <label
                  htmlFor={`${baseId}-board`}
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-[#5C5346]"
                >
                  {t("Ovqatlanish turi", "Тип питания")}
                </label>
                <CustomSelect
                  id={`${baseId}-board`}
                  variant="resort"
                  value={boardType}
                  onChange={(val) =>
                    setBoardType(val as "RO" | "BB" | "HB" | "FB")
                  }
                  ariaLabel={t("Ovqatlanish turi", "Тип питания")}
                  options={[
                    { value: "RO", label: `RO — ${t("Ovqatlanishsiz", "Без питания")}` },
                    { value: "BB", label: `BB — ${t("Nonushta bilan", "С завтраком")}` },
                    { value: "HB", label: `HB — ${t("Yarim pansion", "Полупансион")}` },
                    { value: "FB", label: `FB — ${t("To'liq pansion", "Полный пансион")}` },
                  ]}
                />
              </div>
            </div>

            {services.length > 0 && (
              <div>
                <label
                  htmlFor={`${baseId}-service`}
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-[#5C5346]"
                >
                  {t("Qo'shimcha xizmatga qiziqish (ixtiyoriy)", "Интерес к доп. услуге (необязательно)")}
                </label>
                <CustomSelect
                  id={`${baseId}-service`}
                  variant="resort"
                  value={serviceInterest}
                  onChange={setServiceInterest}
                  ariaLabel={t("Qo'shimcha xizmatga qiziqish (ixtiyoriy)", "Интерес к доп. услуге (необязательно)")}
                  options={[
                    { value: "", label: t("Tanlanmagan", "Не выбрано") },
                    ...services.map((srv) => ({
                      value: srv.name,
                      label: `${translateServiceName(srv.name, lang)} (${formatPublicSom(srv.price, lang)})`,
                    })),
                  ]}
                />
              </div>
            )}

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor={`${baseId}-note`}
                  className="text-xs font-semibold uppercase tracking-[0.12em] text-[#5C5346]"
                >
                  {t("Qo'shimcha izoh", "Дополнительный комментарий")}
                </label>
                <span className="text-[11px] text-[#5C5346]">
                  {note.length}/300
                </span>
              </div>
              <textarea
                id={`${baseId}-note`}
                rows={3}
                value={note}
                onChange={(e) => setNote(limitNoteLength(e.target.value, 300))}
                placeholder={t(
                  "Maxsus istaklar, kelish vaqti yoki savollaringiz...",
                  "Особые пожелания, время заезда или вопросы..."
                )}
                className="w-full rounded-lg border border-[#DED5C7] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#0D1B2A] outline-none focus:border-[#7A5E35]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0D1B2A] px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white transition-colors hover:bg-[#16293E] disabled:opacity-60"
            >
              {submitting
                ? t("Yuborilmoqda...", "Отправка...")
                : t("Bron so'rovini yuborish", "Отправить заявку")}
              <ArrowRight className="h-4 w-4 text-[#C5A880]" />
            </button>
          </form>

          <aside className="space-y-5 lg:col-span-4">
            {loggedGuestName && (
              <div className="rounded-2xl border border-[#C5A880]/50 bg-[#F5EFE6] px-5 py-3.5 text-xs text-[#4A4034]">
                <span className="font-semibold text-[#0D1B2A]">
                  {t(`Xush kelibsiz, ${loggedGuestName}`, `Добро пожаловать, ${loggedGuestName}`)}
                </span>{" "}
                — {t("ma'lumotlaringiz avtomatik to'ldirildi.", "ваши данные заполнены автоматически.")}
              </div>
            )}
            <div className="overflow-hidden rounded-2xl border border-[#E2D6C3] bg-white">
              <div className="relative h-40 w-full">
                <Image
                  src={getCategoryMeta(roomCategory || "Standart").image}
                  alt={roomCategory || "Standart"}
                  fill
                  quality={75}
                  sizes="(max-width: 1024px) 100vw, 33vw"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0D1B2A]/75 via-transparent to-transparent" />
                <span className="absolute bottom-3 left-4 text-xs font-semibold uppercase tracking-[0.14em] text-white">
                  {roomCategory || t("Standart", "Стандарт")}
                </span>
              </div>
              <div className="p-6">
              <h2
                className="text-2xl font-semibold text-[#0D1B2A]"
                style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
              >
                {t("So'rov xulosasi", "Сводка заявки")}
              </h2>

              <dl className="mt-5 space-y-3 border-t border-[#EFEAE0] pt-4 text-sm">
                <div className="flex justify-between">
                  <dt className="text-[#6E6254]">{t("Sanalar", "Даты")}</dt>
                  <dd className="font-medium text-[#0D1B2A]">
                    {checkIn} — {checkOut}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#6E6254]">{t("Kecha soni", "Ночей")}</dt>
                  <dd className="font-medium text-[#0D1B2A]">
                    {nights > 0 ? nights : "—"}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#6E6254]">{t("Toifa", "Категория")}</dt>
                  <dd className="font-medium text-[#0D1B2A]">
                    {roomCategory || t("Standart", "Стандарт")}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#5C5346]">{t("Ovqatlanish", "Питание")}</dt>
                  <dd className="font-medium text-[#0D1B2A]">{boardType}</dd>
                </div>
                {selectedServiceObj && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#5C5346]">{t("Qo'shimcha xizmat", "Доп. услуга")}</dt>
                    <dd className="font-medium text-[#0D1B2A] text-right">
                      {translateServiceName(selectedServiceObj.name, lang)} ({formatPublicSom(selectedServiceObj.price, lang)})
                    </dd>
                  </div>
                )}
              </dl>

              {estimatedTotal > 0 && (
                <div className="mt-5 border-t border-[#EFEAE0] pt-4">
                  <span className="block text-xs uppercase tracking-wider text-[#5C5346]">
                    {t("Taxminiy bazaviy hisob", "Ориентировочная стоимость")}
                  </span>
                  <span className="mt-1 block text-2xl font-semibold text-[#0D1B2A]">
                    {formatPublicSom(estimatedTotal, lang)}
                  </span>
                  {(boardType !== "RO" || selectedServiceObj) && (
                    <span className="mt-1 block text-[11px] text-[#5C5346]">
                      {t(
                        "Tanlangan ovqatlanish va qo'shimcha xizmat narxi resepsionist tasdiqlashida alohida hisoblanadi.",
                        "Стоимость выбранного питания и доп. услуги рассчитывается администратором при подтверждении."
                      )}
                    </span>
                  )}
                </div>
              )}
              </div>
            </div>

            <div className="rounded-2xl border border-[#1E334B] bg-[#0D1B2A] p-6 text-sm text-[#D1D8E0]">
              <div className="flex items-start gap-3">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#C5A880]" />
                <p>
                  {t(
                    "Bu shakl orqali yuborilgan murojaat dastlabki so'rov hisoblanadi. To'lov va yakuniy tasdiq resepsionist bilan bog'langandan so'ng amalga oshiriladi.",
                    "Заявка через эту форму является предварительной. Оплата и окончательное подтверждение производятся после связи с администратором."
                  )}
                </p>
              </div>
              <div className="mt-4 flex items-center gap-2 text-xs text-[#C5A880]">
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {t("Resepsion javobi: 15–30 daqiqa ichida", "Ответ ресепшн: в течение 15–30 минут")}
                </span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
