"use client";

import React, { useEffect, useState } from "react";
import { sanitizeGuestName } from "@/lib/validation";
import { CabinetShell } from "@/components/kabinet/CabinetShell";
import { useCabinet, type CabinetCustomer } from "@/components/kabinet/CabinetContext";
import { CABINET_TEXT } from "@/components/kabinet/cabinetI18n";

export default function KabinetProfilePage() {
  const { lang, customer, setCustomerDirect, refreshCustomer, logout } = useCabinet();
  const t = CABINET_TEXT[lang];
  const isRu = lang === "ru";

  const [fullName, setFullName] = useState(customer?.full_name ?? "");
  const [email, setEmail] = useState(customer?.email ?? "");
  const [profileMsg, setProfileMsg] = useState("");
  const [profileErr, setProfileErr] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwdMsg, setPwdMsg] = useState("");
  const [pwdErr, setPwdErr] = useState("");
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    if (customer) {
      setFullName(customer.full_name);
      setEmail(customer.email ?? "");
    }
  }, [customer]);

  async function handleProfileSave(e: React.FormEvent) {
    e.preventDefault();
    setProfileMsg("");
    setProfileErr("");

    const cleanName = sanitizeGuestName(fullName).trim();
    if (cleanName.length < 2) {
      setProfileErr(
        isRu
          ? "Имя должно содержать минимум 2 буквы."
          : "Ism kamida 2 ta harfdan iborat bo'lishi kerak."
      );
      return;
    }

    setSavingProfile(true);
    try {
      const res = await fetch("/api/kabinet/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: cleanName,
          email: email.trim() || null,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        customer?: CabinetCustomer;
      };
      if (!res.ok || !data.ok || !data.customer) {
        setProfileErr(
          data.error ??
            (isRu ? "Ошибка сохранения профиля." : "Profilni saqlashda xatolik.")
        );
        return;
      }
      setCustomerDirect(data.customer);
      setProfileMsg(isRu ? "Профиль обновлен." : "Profil yangilandi.");
    } catch {
      setProfileErr(isRu ? "Ошибка сети." : "Tarmoq xatosi yuz berdi.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setPwdMsg("");
    setPwdErr("");

    if (!currentPassword || newPassword.length < 6) {
      setPwdErr(
        isRu
          ? "Введите текущий пароль и новый пароль (минимум 6 символов)."
          : "Joriy parol va yangi parolni (kamida 6 ta belgi) kiriting."
      );
      return;
    }

    setSavingPwd(true);
    try {
      const res = await fetch("/api/kabinet/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        relogin_required?: boolean;
      };
      if (!res.ok || !data.ok) {
        setPwdErr(
          data.error ??
            (isRu ? "Не удалось сменить пароль." : "Parolni almashtirishda xatolik.")
        );
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      if (data.relogin_required) {
        await logout();
        return;
      }
      await refreshCustomer();
      setPwdMsg(isRu ? "Пароль успешно изменен." : "Parol muvaffaqiyatli yangilandi.");
    } catch {
      setPwdErr(isRu ? "Ошибка сети." : "Tarmoq xatosi yuz berdi.");
    } finally {
      setSavingPwd(false);
    }
  }

  return (
    <CabinetShell>
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1
              className="text-3xl font-semibold text-[#0D1B2A]"
              style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
            >
              {t.nav.profile}
            </h1>
            <p className="text-sm text-[#4A5568] mt-1">
              {isRu
                ? "Личные данные и безопасность аккаунта"
                : "Shaxsiy ma'lumotlar va hisob xavfsizligi"}
            </p>
          </div>
        </div>

        {customer?.must_change_password && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <strong>
              {isRu
                ? "Требуется смена пароля:"
                : "Parolni almashtirish talab qilinadi:"}
            </strong>{" "}
            {isRu
              ? "Пожалуйста, введите временный (текущий) пароль и установите новый личный пароль ниже, чтобы продолжить работу."
              : "Davom etish uchun quyida vaqtinchalik (joriy) parolni kiritib, yangi shaxsiy parol o'rnating."}
          </div>
        )}

        <div className="bg-white rounded-2xl border border-[#E8E1D6] p-6 shadow-xs">
          <h2
            className="text-2xl font-semibold text-[#0D1B2A] mb-4"
            style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
          >
            {isRu ? "Основные данные" : "Asosiy ma'lumotlar"}
          </h2>

          <form onSubmit={(e) => void handleProfileSave(e)} className="space-y-4">
            {profileErr ? (
              <div className="rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">
                {profileErr}
              </div>
            ) : null}
            {profileMsg ? (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800">
                {profileMsg}
              </div>
            ) : null}

            <div>
              <label className="block text-xs font-medium text-[#132033] mb-1.5">
                {isRu ? "Номер телефона" : "Telefon raqami"}
              </label>
              <input
                type="text"
                value={customer?.phone ?? ""}
                disabled
                className="w-full rounded-lg border border-[#E8E1D6] bg-slate-100 px-3.5 py-2.5 text-sm text-slate-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#132033] mb-1.5">
                {isRu ? "Имя и фамилия" : "Ism va familiya"}
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(sanitizeGuestName(e.target.value))}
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
                className="w-full rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#0D1B2A] focus:outline-none focus:border-[#C5A880]"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-xl bg-[#0D1B2A] hover:bg-[#132033] text-[#C5A880] border border-[#C5A880]/40 px-5 py-2.5 text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {savingProfile ? t.common.saving : t.common.save}
            </button>
          </form>
        </div>

        <div className="bg-white rounded-2xl border border-[#E8E1D6] p-6 shadow-xs">
          <h2
            className="text-2xl font-semibold text-[#0D1B2A] mb-4"
            style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
          >
            {isRu ? "Смена пароля" : "Parolni almashtirish"}
          </h2>

          <form onSubmit={(e) => void handlePasswordChange(e)} className="space-y-4">
            {pwdErr ? (
              <div className="rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">
                {pwdErr}
              </div>
            ) : null}
            {pwdMsg ? (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800">
                {pwdMsg}
              </div>
            ) : null}

            <div>
              <label className="block text-xs font-medium text-[#132033] mb-1.5">
                {isRu ? "Текущий пароль" : "Joriy parol"}
              </label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#0D1B2A] focus:outline-none focus:border-[#C5A880]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#132033] mb-1.5">
                {isRu ? "Новый пароль (минимум 6 символов)" : "Yangi parol (kamida 6 ta belgi)"}
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-lg border border-[#D8CFC2] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#0D1B2A] focus:outline-none focus:border-[#C5A880]"
                required
              />
            </div>

            <button
              type="submit"
              disabled={savingPwd}
              className="rounded-xl bg-[#0D1B2A] hover:bg-[#132033] text-[#C5A880] border border-[#C5A880]/40 px-5 py-2.5 text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {savingPwd
                ? t.common.saving
                : isRu
                ? "Обновить пароль"
                : "Parolni yangilash"}
            </button>
          </form>
        </div>
      </div>
    </CabinetShell>
  );
}
