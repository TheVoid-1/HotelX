"use client";

import React from "react";
import Link from "next/link";
import { Phone, Mail, MapPin, Clock } from "lucide-react";
import { usePublicLang } from "./PublicLangContext";
import {
  DEFAULT_CONTACTS_RU,
  DEFAULT_CONTACTS_UZ,
  type SiteContactsContent,
} from "./publicData";

interface PublicFooterProps {
  contactsUz?: Partial<SiteContactsContent> | null;
  contactsRu?: Partial<SiteContactsContent> | null;
}

export function PublicFooter({ contactsUz, contactsRu }: PublicFooterProps) {
  const { lang, t } = usePublicLang();

  const cUz = { ...DEFAULT_CONTACTS_UZ, ...(contactsUz ?? {}) };
  const cRu = { ...DEFAULT_CONTACTS_RU, ...(contactsRu ?? {}) };
  const contacts = lang === "ru" ? cRu : cUz;

  return (
    <footer className="border-t border-[#1D3045] bg-[#0D1B2A] pb-16 text-[#E6DFD3] lg:pb-0">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <div
              className="text-2xl font-semibold tracking-[0.22em] text-white"
              style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
            >
              HOTELX
            </div>
            <p className="text-sm leading-relaxed text-[#B7C2CE]">
              {t(
                "Sokin tabiat qo'ynidagi dam olish majmuasi. Onlayn bron so'rovingizni yuboring, resepsion jamoamiz siz bilan bog'lanib tasdiqlaydi.",
                "Курортный комплекс на лоне природы. Отправьте онлайн-заявку на бронирование, и команда ресепшн свяжется с вами для подтверждения."
              )}
            </p>
          </div>

          <div>
            <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-[#C5A880]">
              {t("Asosiy bo'limlar", "Основные разделы")}
            </h3>
            <ul className="space-y-2.5 text-sm text-[#D1D8E0]">
              <li>
                <Link href="/xonalar-royxati" className="hover:text-[#C5A880]">
                  {t("Xonalar ro'yxati", "Номера и категории")}
                </Link>
              </li>
              <li>
                <Link href="/sayt-xizmatlar" className="hover:text-[#C5A880]">
                  {t("Xizmatlar katalogi", "Каталог услуг")}
                </Link>
              </li>
              <li>
                <Link href="/galereya" className="hover:text-[#C5A880]">
                  {t("Fotogalereya", "Фотогалерея")}
                </Link>
              </li>
              <li>
                <Link href="/bron-sorovi" className="hover:text-[#C5A880]">
                  {t("Bron so'rovi yuborish", "Отправить заявку")}
                </Link>
              </li>
              <li>
                <Link href="/kabinet/kirish" className="hover:text-[#C5A880]">
                  {t("Mehmon kabineti", "Личный кабинет")}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-[#C5A880]">
              {t("Ma'lumotlar", "Информация")}
            </h3>
            <ul className="space-y-2.5 text-sm text-[#D1D8E0]">
              <li>
                <Link href="/biz-haqimizda" className="hover:text-[#C5A880]">
                  {t("Biz haqimizda", "О комплексе")}
                </Link>
              </li>
              <li>
                <Link href="/aloqa" className="hover:text-[#C5A880]">
                  {t("Aloqa va manzil", "Контакты и адрес")}
                </Link>
              </li>
              <li>
                <Link href="/savol-javob" className="hover:text-[#C5A880]">
                  {t("Savol-javob (FAQ)", "Вопросы и ответы")}
                </Link>
              </li>
              <li>
                <Link href="/qoidalar" className="hover:text-[#C5A880]">
                  {t("Mehmonxona qoidalari", "Правила проживания")}
                </Link>
              </li>
              <li>
                <Link href="/maxfiylik" className="hover:text-[#C5A880]">
                  {t("Maxfiylik siyosati", "Политика конфиденциальности")}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-[#C5A880]">
              {t("Bog'lanish", "Контакты")}
            </h3>
            <ul className="space-y-3 text-sm text-[#D1D8E0]">
              <li className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#C5A880]" />
                <span>{contacts.phone}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#C5A880]" />
                <span>{contacts.email}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C5A880]" />
                <span>{contacts.address}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#C5A880]" />
                <span>{contacts.hours}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-[#1D3045] pt-6 text-xs text-[#9AA8B8] sm:flex-row sm:items-center">
          <p>
            {t(
              "© 2026 HotelX. Namoyish maqsadida namuna ma'lumotlar keltirilgan.",
              "© 2026 HotelX. Приведены демонстрационные данные для ознакомления."
            )}
          </p>
          <p>
            {t(
              "Onlayn so'rovlar resepsionist tomonidan tasdiqlanadi.",
              "Онлайн-заявки подтверждаются администратором ресепшн."
            )}
          </p>
        </div>
      </div>
    </footer>
  );
}
