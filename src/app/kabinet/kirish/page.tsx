"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatUzPhoneInput, isValidUzPhone } from "@/lib/validation";
import { useCabinet, type CabinetCustomer } from "@/components/kabinet/CabinetContext";
import { CabinetAuthCard } from "@/components/kabinet/CabinetAuthCard";

export default function KabinetLoginPage() {
  const { lang, setCustomerDirect } = useCabinet();
  const router = useRouter();
  const [phone, setPhone] = useState("+998 ");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isRu = lang === "ru";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!isValidUzPhone(phone)) {
      setError(
        isRu
          ? "Введите номер телефона в формате +998 (XX) XXX-XX-XX."
          : "Telefon raqamini +998 (XX) XXX-XX-XX formatida kiriting."
      );
      return;
    }

    if (!password) {
      setError(isRu ? "Введите пароль." : "Parolni kiriting.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/kabinet/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, password }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        customer?: CabinetCustomer;
      };
      if (!res.ok || !data.ok || !data.customer) {
        const errMsg =
          res.status === 401 && isRu
            ? "Неверный номер телефона или пароль."
            : (data.error ??
              (isRu
                ? "Неверный номер телефона или пароль."
                : "Telefon raqami yoki parol noto'g'ri."));
        setError(errMsg);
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
      title={isRu ? "Вход в кабинет гостя" : "Mijoz kabinetiga kirish"}
      subtitle={
        isRu
          ? "Войдите по номеру телефона и паролю для управления бронями и услугами"
          : "Bronlaringiz va xizmatlarni boshqarish uchun telefon raqamingiz bilan kiring"
      }
    >
      <form noValidate onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error ? (
          <div className="rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">
            {error}
          </div>
        ) : null}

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
            {isRu ? "Пароль" : "Parol"}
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
              ? "Вход..."
              : "Kirilmoqda..."
            : isRu
            ? "Войти"
            : "Kirish"}
        </button>

        <div className="pt-3 border-t border-[#E8E1D6] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <Link
            href="/kabinet/royxatdan-otish"
            className="text-[#0D1B2A] font-medium hover:text-[#8B6F47] underline underline-offset-4"
          >
            {isRu ? "Регистрация нового гостя" : "Ro'yxatdan o'tish"}
          </Link>
          <Link
            href="/kabinet/parolni-tiklash"
            className="text-[#4A5568] hover:text-[#0D1B2A]"
          >
            {isRu ? "Забыли пароль?" : "Parolni unutdingizmi?"}
          </Link>
        </div>
      </form>
    </CabinetAuthCard>
  );
}
