"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  formatUzPhoneInput,
  isValidUzPhone,
  limitNoteLength,
} from "@/lib/validation";
import { useCabinet } from "@/components/kabinet/CabinetContext";
import { CabinetAuthCard } from "@/components/kabinet/CabinetAuthCard";

export default function KabinetPasswordResetPage() {
  const { lang } = useCabinet();
  const [phone, setPhone] = useState("+998 ");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isRu = lang === "ru";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!isValidUzPhone(phone)) {
      setError(
        isRu
          ? "Введите телефон в формате +998 (XX) XXX-XX-XX."
          : "Telefon raqamini +998 (XX) XXX-XX-XX formatida kiriting."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/kabinet/auth/reset-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone,
          note: note.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        message?: string;
      };
      if (!res.ok || !data.ok) {
        setError(
          data.error ??
            (isRu
              ? "Не удалось отправить запрос."
              : "So'rovni yuborishda xatolik yuz berdi.")
        );
        return;
      }
      setSuccessMsg(
        isRu
          ? "Запрос принят. Сотрудник ресепшн проверит ваши данные и предоставит временный пароль."
          : data.message ??
              "So'rovingiz qabul qilindi. Resepsion xodimi shaxsingizni tasdiqlagandan so'ng vaqtinchalik parol taqdim etadi."
      );
      setNote("");
    } catch {
      setError(isRu ? "Ошибка сети." : "Tarmoq xatoligi yuz berdi.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <CabinetAuthCard
      title={isRu ? "Восстановление пароля" : "Parolni tiklash"}
      subtitle={
        isRu
          ? "Восстановление выполняется с помощью администратора отеля без автоматического сброса"
          : "Parolni tiklash resepsion xodimi yordamida amalga oshiriladi"
      }
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="rounded-lg bg-[#FAF8F5] border border-[#C5A880]/40 px-3.5 py-2.5 text-xs text-[#4A5568]">
          {isRu
            ? "После отправки заявки обратитесь на стойку ресепшн или дождитесь звонка для подтверждения личности."
            : "Ariza yuborilgandan so'ng resepsion xodimi shaxsingizni tasdiqlab, vaqtinchalik parol beradi."}
        </div>

        {error ? (
          <div className="rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">
            {error}
          </div>
        ) : null}

        {successMsg ? (
          <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800">
            {successMsg}
          </div>
        ) : null}

        <div>
          <label className="block text-xs font-medium text-[#132033] mb-1.5">
            {isRu ? "Номер телефона аккаунта" : "Hisob telefon raqami"}
          </label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(formatUzPhoneInput(e.target.value))}
            placeholder="+998 (90) 123-45-67"
            className="w-full rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#0D1B2A] focus:outline-none focus:border-[#C5A880]"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#132033] mb-1.5">
            {isRu ? "Комментарий (необязательно)" : "Qo'shimcha izoh (ixtiyoriy)"}
          </label>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(limitNoteLength(e.target.value, 300))}
            placeholder={
              isRu
                ? "Например: номер брони или удобное время для связи"
                : "Masalan: bron kodi yoki bog'lanish uchun qulay vaqt"
            }
            className="w-full rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3.5 py-2 text-sm text-[#0D1B2A] focus:outline-none focus:border-[#C5A880]"
          />
          <div className="text-[11px] text-[#718096] text-right mt-1">
            {note.length}/300
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-[#0D1B2A] hover:bg-[#132033] text-[#C5A880] border border-[#C5A880]/40 py-2.5 text-sm font-semibold transition-colors disabled:opacity-60"
        >
          {submitting
            ? isRu
              ? "Отправка..."
              : "Yuborilmoqda..."
            : isRu
            ? "Отправить запрос"
            : "Tiklash so'rovini yuborish"}
        </button>

        <div className="pt-3 border-t border-[#E8E1D6] text-xs text-center">
          <Link
            href="/kabinet/kirish"
            className="text-[#0D1B2A] font-medium hover:text-[#8B6F47] underline underline-offset-4"
          >
            {isRu ? "Вернуться ко входу" : "Kirish sahifasiga qaytish"}
          </Link>
        </div>
      </form>
    </CabinetAuthCard>
  );
}
