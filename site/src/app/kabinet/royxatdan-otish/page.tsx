"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  formatUzPhoneInput,
  isValidUzPhone,
  sanitizeGuestName,
} from "@/lib/validation";
import { useCabinet, type CabinetCustomer } from "@/components/kabinet/CabinetContext";
import { CabinetAuthCard } from "@/components/kabinet/CabinetAuthCard";

export default function KabinetRegisterPage() {
  const { lang, setCustomerDirect } = useCabinet();
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("+998 ");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isRu = lang === "ru";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const cleanName = sanitizeGuestName(fullName).trim();
    if (cleanName.length < 2) {
      setError(
        isRu
          ? "Имя должно содержать минимум 2 буквы."
          : "Ism kamida 2 ta harfdan iborat bo'lishi kerak."
      );
      return;
    }

    if (!isValidUzPhone(phone)) {
      setError(
        isRu
          ? "Введите телефон в формате +998 (XX) XXX-XX-XX."
          : "Telefon raqamini +998 (XX) XXX-XX-XX formatida kiriting."
      );
      return;
    }

    if (password.length < 6) {
      setError(
        isRu
          ? "Пароль должен содержать минимум 6 символов."
          : "Parol kamida 6 ta belgidan iborat bo'lishi kerak."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/kabinet/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: cleanName,
          phone,
          password,
          email: email.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        customer?: CabinetCustomer;
      };
      if (!res.ok || !data.ok || !data.customer) {
        setError(
          data.error ??
            (isRu ? "Ошибка при регистрации." : "Ro'yxatdan o'tishda xatolik yuz berdi.")
        );
        return;
      }
      setCustomerDirect(data.customer);
      router.replace("/kabinet");
    } catch {
      setError(isRu ? "Ошибка сети." : "Tarmoq xatoligi yuz berdi.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <CabinetAuthCard
      title={isRu ? "Регистрация гостя" : "Mijoz ro'yxatdan o'tishi"}
      subtitle={
        isRu
          ? "Создайте личный кабинет без SMS-кода — достаточно номера телефона и пароля"
          : "SMS-kodsiz shaxsiy kabinet oching — telefon raqamingiz va parol kifoya"
      }
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error ? (
          <div className="rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">
            {error}
          </div>
        ) : null}

        <div>
          <label className="block text-xs font-medium text-[#132033] mb-1.5">
            {isRu ? "Имя и фамилия" : "Ism va familiya"}
          </label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(sanitizeGuestName(e.target.value))}
            placeholder={isRu ? "Азизбек Каримов" : "Azizbek Karimov"}
            className="w-full rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#0D1B2A] focus:outline-none focus:border-[#C5A880]"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#132033] mb-1.5">
            {isRu ? "Номер телефона" : "Telefon raqami"}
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
            {isRu ? "Email (необязательно)" : "Elektron pochta (ixtiyoriy)"}
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="guest@example.com"
            className="w-full rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#0D1B2A] focus:outline-none focus:border-[#C5A880]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#132033] mb-1.5">
            {isRu ? "Пароль (минимум 6 символов)" : "Parol (kamida 6 ta belgi)"}
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#0D1B2A] focus:outline-none focus:border-[#C5A880]"
            required
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-[#0D1B2A] hover:bg-[#132033] text-[#C5A880] border border-[#C5A880]/40 py-2.5 text-sm font-semibold transition-colors disabled:opacity-60"
        >
          {submitting
            ? isRu
              ? "Создание..."
              : "Yaratilmoqda..."
            : isRu
            ? "Зарегистрироваться"
            : "Ro'yxatdan o'tish"}
        </button>

        <div className="pt-3 border-t border-[#E8E1D6] text-xs text-center">
          <Link
            href="/kabinet/kirish"
            className="text-[#0D1B2A] font-medium hover:text-[#8B6F47] underline underline-offset-4"
          >
            {isRu ? "Уже есть аккаунт? Войти" : "Hisobingiz bormi? Kirish"}
          </Link>
        </div>
      </form>
    </CabinetAuthCard>
  );
}
