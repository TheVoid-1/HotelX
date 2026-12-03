"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  User,
} from "lucide-react";
import { getHomePathForRole } from "@/lib/pmsAccess";
import { BrandMark, useBrand } from "@/components/shell/BrandContext";
import { DEFAULT_LOGIN_BG } from "@/lib/systemSettings";
import type { StaffRole } from "@/types/pms";

const SERIF = "var(--font-cormorant), Georgia, serif";
const GOLD = "#C6A87C";

const WEEKDAYS = [
  "Yakshanba",
  "Dushanba",
  "Seshanba",
  "Chorshanba",
  "Payshanba",
  "Juma",
  "Shanba",
];
const MONTHS = [
  "yanvar",
  "fevral",
  "mart",
  "aprel",
  "may",
  "iyun",
  "iyul",
  "avgust",
  "sentabr",
  "oktabr",
  "noyabr",
  "dekabr",
];

function formatNow(d: Date) {
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm} · ${WEEKDAYS[d.getDay()]}, ${d.getDate()}-${MONTHS[d.getMonth()]}`;
}

function LiveClock() {
  const [now, setNow] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => setNow(formatNow(new Date()));
    tick();
    const id = setInterval(tick, 15000);
    return () => clearInterval(id);
  }, []);
  return (
    <div
      className="flex items-center gap-2 text-[14px] h-5"
      style={{ color: "rgba(255,255,255,0.62)" }}
    >
      {now && (
        <>
          <Clock size={15} />
          <span>{now}</span>
        </>
      )}
    </div>
  );
}

function Field({
  id,
  label,
  icon,
  type,
  value,
  onChange,
  placeholder,
  autoComplete,
  autoFocus,
  disabled,
  invalid,
  onKeyEvent,
  trailing,
}: {
  id: string;
  label: string;
  icon: React.ReactNode;
  type: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  autoComplete: string;
  autoFocus?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  onKeyEvent?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  trailing?: React.ReactNode;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-[13px] font-medium mb-2"
        style={{ color: "var(--text-1)" }}
      >
        {label}
      </label>
      <div
        className="login-field flex items-center gap-2.5 h-12 px-3.5 rounded-[10px] border"
        data-invalid={invalid ? "true" : undefined}
      >
        <span style={{ color: "var(--text-3)" }} className="shrink-0">
          {icon}
        </span>
        <input
          id={id}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyEvent}
          onKeyUp={onKeyEvent}
          placeholder={placeholder}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          disabled={disabled}
          required
          aria-invalid={invalid || undefined}
          className="bg-transparent border-none outline-none text-[15px] w-full h-full disabled:opacity-60"
          style={{ color: "var(--text-0)" }}
        />
        {trailing}
      </div>
    </div>
  );
}

function PasswordToggle({
  shown,
  onToggle,
}: {
  shown: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={shown ? "Parolni yashirish" : "Parolni ko'rsatish"}
      className="login-icon-btn shrink-0 p-1 -mr-1 rounded-md cursor-pointer"
    >
      {shown ? <EyeOff size={17} /> : <Eye size={17} />}
    </button>
  );
}

export default function StaffLoginPage() {
  const router = useRouter();
  const { brand } = useBrand();
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Inline password change state when must_change_password === true
  const [mustChange, setMustChange] = useState(false);
  const [pendingRole, setPendingRole] = useState<StaffRole>("administrator");
  const [pendingName, setPendingName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);

  const trackCaps = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (typeof e.getModifierState === "function") {
      setCapsLock(e.getModifierState("CapsLock"));
    }
  };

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

  const pwd = newPassword.trim();
  const rules = [
    { ok: pwd.length >= 8, text: "Kamida 8 ta belgi" },
    { ok: /[A-Za-z]/.test(pwd), text: "Kamida bitta harf" },
    { ok: /\d/.test(pwd), text: "Kamida bitta raqam" },
    {
      ok: pwd.length > 0 && pwd === confirmPassword.trim(),
      text: "Parollar mos keladi",
    },
  ];

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(pwd)) {
      setError(
        "Yangi parol kamida 8 ta belgidan iborat bo'lishi hamda harf va raqam o'z ichiga olishi shart."
      );
      return;
    }
    if (pwd !== confirmPassword.trim()) {
      setError("Parollar mos kelmadi.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/staff-auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword: pwd }),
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
      className="min-h-screen w-full flex"
      style={{ background: "var(--bg-base)" }}
    >
      <style>{`
        .login-field {
          background: var(--bg-control);
          border-color: var(--border-1);
          transition: border-color 150ms ease, box-shadow 150ms ease;
        }
        .login-field:hover { border-color: var(--border-2); }
        .login-field:focus-within {
          border-color: var(--border-focus);
          box-shadow: 0 0 0 3px var(--primary-subtle);
        }
        .login-field[data-invalid="true"] { border-color: var(--danger); }
        .login-field input:focus,
        .login-field input:focus-visible { outline: none; box-shadow: none; }
        .login-icon-btn { color: var(--text-3); }
        .login-icon-btn:hover { color: var(--text-1); }
        .login-icon-btn:focus-visible,
        .login-submit:focus-visible {
          outline: 2px solid var(--border-focus);
          outline-offset: 2px;
        }
        @keyframes login-fade {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: none; }
        }
        .login-enter { animation: login-fade 400ms cubic-bezier(0.22, 1, 0.36, 1) both; }
        @media (prefers-reduced-motion: reduce) {
          .login-enter { animation: none; }
        }
      `}</style>

      {/* Chap panel: brend va atmosfera */}
      <aside
        className="hidden lg:flex relative w-[55%] flex-col justify-end p-12 xl:p-16 overflow-hidden"
        aria-hidden="true"
      >
        <img
          src={brand.login_bg_url ?? DEFAULT_LOGIN_BG}
          alt=""
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(to top, rgba(9,12,20,0.95) 0%, rgba(9,12,20,0.55) 35%, rgba(9,12,20,0.05) 70%)",
          }}
        />
        <div className="relative">
          <div
            className="text-[64px] xl:text-[76px] leading-none tracking-[0.18em] font-medium [overflow-wrap:anywhere]"
            style={{ fontFamily: SERIF, color: GOLD }}
          >
            {brand.hotel_name.toUpperCase()}
          </div>
          <div
            className="mt-3 text-[34px] leading-tight"
            style={{ fontFamily: SERIF, color: "#F4F1EA" }}
          >
            {brand.login_caption}
          </div>
          <div className="mt-6">
            <LiveClock />
          </div>
        </div>
      </aside>

      {/* O'ng panel: forma */}
      <main className="flex-1 flex flex-col min-h-screen px-6 sm:px-10">
        <div className="flex-1 flex items-center justify-center py-12">
          <div className="login-enter w-full max-w-[400px]">
            {/* Monogram */}
            <div className="flex flex-col items-center text-center mb-9">
              <div
                className="w-14 h-14 rounded-full border flex items-center justify-center text-[30px] leading-none"
                style={{
                  fontFamily: SERIF,
                  color: GOLD,
                  borderColor: "rgba(198,168,124,0.45)",
                  background: "rgba(198,168,124,0.06)",
                }}
              >
                <BrandMark size={34} fontSize={30} />
              </div>
              <div
                className="lg:hidden mt-4 text-[26px] tracking-[0.18em]"
                style={{ fontFamily: SERIF, color: GOLD }}
              >
                {brand.hotel_name.toUpperCase()}
              </div>
              <h1
                className="mt-6 text-[30px] font-semibold tracking-[-0.01em]"
                style={{ color: "var(--text-0)" }}
              >
                {mustChange ? "Yangi parol" : "Xush kelibsiz"}
              </h1>
              <p className="mt-2 text-[14px]" style={{ color: "var(--text-3)" }}>
                {mustChange
                  ? `${pendingName}, davom etish uchun shaxsiy parol o'rnating`
                  : "Xodimlar boshqaruv tizimiga kirish"}
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 px-3.5 py-2.5 rounded-[10px] border text-[13px] font-medium"
                style={{
                  background: "var(--danger-tint)",
                  borderColor: "var(--danger-line)",
                  color: "var(--danger-text)",
                }}
              >
                {error}
              </div>
            )}

            {!mustChange ? (
              <form onSubmit={handleLogin} className="flex flex-col gap-5" noValidate={false}>
                <Field
                  id="login"
                  label="Login"
                  icon={<User size={17} />}
                  type="text"
                  value={login}
                  onChange={setLogin}
                  placeholder="Loginni kiriting"
                  autoComplete="username"
                  autoFocus
                  disabled={loading}
                  invalid={!!error}
                />
                <div>
                  <Field
                    id="password"
                    label="Parol"
                    icon={<Lock size={17} />}
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={setPassword}
                    placeholder="Parolni kiriting"
                    autoComplete="current-password"
                    disabled={loading}
                    invalid={!!error}
                    onKeyEvent={trackCaps}
                    trailing={
                      <PasswordToggle
                        shown={showPassword}
                        onToggle={() => setShowPassword((v) => !v)}
                      />
                    }
                  />
                  {capsLock && (
                    <div
                      className="mt-2 text-[12.5px] font-medium"
                      style={{ color: "var(--warning-text)" }}
                    >
                      Caps Lock yoqilgan
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="login-submit btn-primary-gradient mt-2 h-12 rounded-[10px] text-[15px] font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70 disabled:cursor-wait"
                >
                  {loading && <Loader2 size={17} className="animate-spin" />}
                  <span>{loading ? "Tekshirilmoqda..." : "Tizimga kirish"}</span>
                </button>

                <p
                  className="text-center text-[13px]"
                  style={{ color: "var(--text-3)" }}
                >
                  Parolni unutdingizmi? Administratorga murojaat qiling
                </p>
              </form>
            ) : (
              <form
                onSubmit={handleChangePassword}
                className="flex flex-col gap-5"
              >
                <Field
                  id="new-password"
                  label="Yangi parol"
                  icon={<KeyRound size={17} />}
                  type={showNew ? "text" : "password"}
                  value={newPassword}
                  onChange={setNewPassword}
                  placeholder="Yangi parolni kiriting"
                  autoComplete="new-password"
                  autoFocus
                  disabled={loading}
                  onKeyEvent={trackCaps}
                  trailing={
                    <PasswordToggle
                      shown={showNew}
                      onToggle={() => setShowNew((v) => !v)}
                    />
                  }
                />
                <Field
                  id="confirm-password"
                  label="Yangi parolni tasdiqlang"
                  icon={<Lock size={17} />}
                  type={showNew ? "text" : "password"}
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  placeholder="Parolni qayta kiriting"
                  autoComplete="new-password"
                  disabled={loading}
                  onKeyEvent={trackCaps}
                />
                {capsLock && (
                  <div
                    className="-mt-2 text-[12.5px] font-medium"
                    style={{ color: "var(--warning-text)" }}
                  >
                    Caps Lock yoqilgan
                  </div>
                )}

                <ul className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-x-3 gap-y-2 text-[12.5px]">
                  {rules.map((r) => (
                    <li
                      key={r.text}
                      className="flex items-center gap-1.5"
                      style={{
                        color: r.ok ? "var(--success-text)" : "var(--text-3)",
                      }}
                    >
                      <span
                        className="w-4 h-4 rounded-full border flex items-center justify-center shrink-0"
                        style={{
                          borderColor: r.ok ? "var(--success)" : "var(--border-2)",
                          background: r.ok ? "var(--success-tint)" : "transparent",
                        }}
                      >
                        {r.ok && <Check size={10} strokeWidth={3} />}
                      </span>
                      {r.text}
                    </li>
                  ))}
                </ul>

                <button
                  type="submit"
                  disabled={loading}
                  className="login-submit btn-primary-gradient mt-1 h-12 rounded-[10px] text-[15px] font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70 disabled:cursor-wait"
                >
                  {loading && <Loader2 size={17} className="animate-spin" />}
                  <span>
                    {loading ? "Saqlanmoqda..." : "Parolni saqlash va kirish"}
                  </span>
                </button>
              </form>
            )}
          </div>
        </div>

        <footer
          className="pb-6 text-center text-[12px]"
          style={{ color: "var(--text-3)" }}
        >
          v1.0 · {brand.hotel_name}
        </footer>
      </main>
    </div>
  );
}
