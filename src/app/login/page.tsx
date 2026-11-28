"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Lock, LogIn, User } from "lucide-react";
import type { StaffRole } from "@/types/pms";

function getHomePathForRole(role: StaffRole): string {
  if (role === "xona_xizmatchisi") return "/tozalash";
  if (role === "xizmat_xodimi") return "/xizmatlar";
  return "/pms";
}

export default function StaffLoginPage() {
  const router = useRouter();
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Inline password change state when must_change_password === true
  const [mustChange, setMustChange] = useState(false);
  const [pendingRole, setPendingRole] = useState<StaffRole>("administrator");
  const [pendingName, setPendingName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/staff-auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ login: login.trim(), password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Kirishda xatolik yuz berdi.");
        setLoading(false);
        return;
      }

      const staff = data.staff;
      const role = (staff.role ?? "resepsionist") as StaffRole;
      if (staff.must_change_password) {
        setMustChange(true);
        setPendingRole(role);
        setPendingName(staff.full_name ?? staff.login);
        setLoading(false);
        return;
      }

      router.replace(getHomePathForRole(role));
    } catch {
      setError("Server bilan aloqa uzildi.");
      setLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.trim().length < 6) {
      setError("Yangi parol kamida 6 ta belgidan iborat bo'lishi kerak.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Parollar mos kelmadi.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/staff-auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword: newPassword.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Parolni yangilashda xatolik.");
        setLoading(false);
        return;
      }
      router.replace(getHomePathForRole(pendingRole));
    } catch {
      setError("Server bilan aloqa uzildi.");
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen w-full flex items-center justify-center p-4"
      style={{ background: "var(--bg-base)" }}
    >
      <div
        className="w-full max-w-[400px] rounded-[14px] border p-6 shadow-2xl"
        style={{
          background: "var(--bg-surface)",
          borderColor: "var(--border-1)",
        }}
      >
        {/* Brand Header */}
        <div
          className="flex items-center gap-3 pb-4 mb-5 border-b"
          style={{ borderColor: "var(--border-1)" }}
        >
          <div
            className="w-10 h-10 rounded-[10px] border flex items-center justify-center font-semibold text-[18px]"
            style={{
              background: "var(--bg-control)",
              borderColor: "var(--border-2)",
              color: "var(--text-0)",
              fontFamily: "var(--font-cormorant), Georgia, serif",
            }}
          >
            H
          </div>
          <div>
            <div
              className="text-[19px] font-bold tracking-[0.12em] leading-tight"
              style={{
                fontFamily: "var(--font-cormorant), Georgia, serif",
                color: "var(--text-0)",
              }}
            >
              HOTELX PMS
            </div>
            <div
              className="text-[11px] font-medium"
              style={{ color: "var(--text-3)" }}
            >
              Xodimlar boshqaruv tizimiga kirish
            </div>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 px-3 py-2 rounded-[8px] border text-[12px] font-medium"
            style={{
              background: "rgba(229, 72, 77, 0.1)",
              borderColor: "var(--danger)",
              color: "var(--danger-text)",
            }}
          >
            {error}
          </div>
        )}

        {!mustChange ? (
          <form onSubmit={handleLogin} className="flex flex-col gap-3.5">
            <div>
              <label
                className="block text-[11px] font-semibold mb-1.5"
                style={{ color: "var(--text-2)" }}
              >
                Login
              </label>
              <div
                className="flex items-center gap-2 px-3 py-2 rounded-[8px] border"
                style={{
                  background: "var(--bg-control)",
                  borderColor: "var(--border-1)",
                }}
              >
                <User size={14} style={{ color: "var(--text-3)" }} />
                <input
                  type="text"
                  value={login}
                  onChange={(e) => setLogin(e.target.value)}
                  placeholder="Masalan: javohir.admin"
                  required
                  autoFocus
                  className="bg-transparent border-none outline-none text-[12.5px] w-full"
                  style={{ color: "var(--text-0)" }}
                />
              </div>
            </div>

            <div>
              <label
                className="block text-[11px] font-semibold mb-1.5"
                style={{ color: "var(--text-2)" }}
              >
                Parol
              </label>
              <div
                className="flex items-center gap-2 px-3 py-2 rounded-[8px] border"
                style={{
                  background: "var(--bg-control)",
                  borderColor: "var(--border-1)",
                }}
              >
                <Lock size={14} style={{ color: "var(--text-3)" }} />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Parolni kiriting"
                  required
                  className="bg-transparent border-none outline-none text-[12.5px] w-full"
                  style={{ color: "var(--text-0)" }}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary-gradient mt-2 py-2.5 rounded-[8px] text-[12.5px] font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <LogIn size={14} />
              <span>{loading ? "Tekshirilmoqda..." : "Tizimga kirish"}</span>
            </button>
          </form>
        ) : (
          <form
            onSubmit={handleChangePassword}
            className="flex flex-col gap-3.5"
          >
            <div
              className="p-3 rounded-[8px] border text-[11.5px]"
              style={{
                background: "var(--primary-subtle)",
                borderColor: "var(--primary-border)",
                color: "var(--text-1)",
              }}
            >
              <div className="font-semibold flex items-center gap-1.5 mb-0.5">
                <KeyRound size={13} />
                <span>Parolni yangilash talab qilinadi</span>
              </div>
              <div style={{ color: "var(--text-2)" }}>
                Xush kelibsiz, {pendingName}. Davom etish uchun yangi shaxsiy
                parol o&apos;rnating.
              </div>
            </div>

            <div>
              <label
                className="block text-[11px] font-semibold mb-1.5"
                style={{ color: "var(--text-2)" }}
              >
                Yangi parol (kamida 6 belgi)
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Yangi parol"
                required
                autoFocus
                className="w-full px-3 py-2 rounded-[8px] border text-[12.5px] outline-none"
                style={{
                  background: "var(--bg-control)",
                  borderColor: "var(--border-1)",
                  color: "var(--text-0)",
                }}
              />
            </div>

            <div>
              <label
                className="block text-[11px] font-semibold mb-1.5"
                style={{ color: "var(--text-2)" }}
              >
                Yangi parolni tasdiqlang
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Parolni qayta kiriting"
                required
                className="w-full px-3 py-2 rounded-[8px] border text-[12.5px] outline-none"
                style={{
                  background: "var(--bg-control)",
                  borderColor: "var(--border-1)",
                  color: "var(--text-0)",
                }}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary-gradient mt-2 py-2.5 rounded-[8px] text-[12.5px] font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <KeyRound size={14} />
              <span>{loading ? "Saqlanmoqda..." : "Parolni saqlash va kirish"}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
