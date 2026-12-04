"use client";

import React, { useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, Save, Trash2 } from "lucide-react";
import { useBrand } from "@/components/shell/BrandContext";
import {
  DEFAULT_LOGIN_BG,
  IMAGE_LIMITS,
  TEXT_LIMITS,
  withBrandDefaults,
  type SystemSettings,
} from "@/lib/systemSettings";
import { formatUzPhoneInput, isValidUzPhone } from "@/lib/validation";
import { loadHotelInfo } from "@/lib/hotelInfoClient";

type ImageKey = keyof typeof IMAGE_LIMITS;

/** Rasmni kichraytirib data URL ga aylantirish (logo/favicon PNG, fon JPEG). */
async function fileToDataUrl(file: File, key: ImageKey): Promise<string> {
  if (file.type === "image/svg+xml") {
    if (file.size > IMAGE_LIMITS[key] * 0.7) throw new Error("size");
    return await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = reject;
      r.readAsDataURL(file);
    });
  }
  const bitmap = await createImageBitmap(file);
  const max = key === "login_bg_url" ? 1600 : key === "favicon_url" ? 64 : 256;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const url =
    key === "login_bg_url"
      ? canvas.toDataURL("image/jpeg", 0.82)
      : canvas.toDataURL("image/png");
  if (url.length > IMAGE_LIMITS[key]) throw new Error("size");
  return url;
}

const TEXT_FIELDS: {
  key: keyof SystemSettings;
  label: string;
  hint?: string;
  placeholder?: string;
}[] = [
  { key: "hotel_name", label: "Mehmonxona nomi", hint: "Sidebar, login va brauzer tabida", placeholder: "HotelX" },
  { key: "monogram", label: "Monogramma", hint: "Logo yo'q bo'lsa ko'rinadi. Bo'sh qolsa nomning bosh harfi olinadi", placeholder: "H" },
  { key: "tagline", label: "Tizim tavsifi", hint: "Nom ostidagi kichik yozuv", placeholder: "Boshqaruv tizimi" },
  { key: "login_caption", label: "Kirish sahifasi yozuvi", placeholder: "Xodimlar portali" },
];

const INFO_FIELDS: { key: keyof SystemSettings; label: string; hint?: string; placeholder?: string; inputMode?: "tel" | "email" | "numeric" }[] = [
  { key: "legal_name", label: "Rasmiy nomi (yuridik)", placeholder: "\"HotelX Resort\" MChJ" },
  { key: "inn", label: "STIR (INN)", placeholder: "123456789", inputMode: "numeric", hint: "9 ta raqam" },
  { key: "phone", label: "Telefon", placeholder: "+998 (71) 200-45-00", inputMode: "tel" },
  { key: "email", label: "Elektron pochta", placeholder: "info@hotelx.uz", inputMode: "email" },
  { key: "address", label: "Manzil", placeholder: "Toshkent viloyati, Chimyon" },
];

const IMAGE_FIELDS: { key: ImageKey; label: string; hint: string }[] = [
  { key: "logo_url", label: "Logo", hint: "Kvadrat, PNG/SVG, shaffof fon tavsiya etiladi" },
  { key: "favicon_url", label: "Favicon", hint: "Brauzer tabidagi kichik belgi" },
  { key: "login_bg_url", label: "Kirish sahifasi fon rasmi", hint: "Keng, gorizontal rasm" },
];

export function SystemSettingsPanel() {
  const { setBrand } = useBrand();
  const [form, setForm] = useState<SystemSettings | null>(null);
  const [saved, setSaved] = useState<SystemSettings | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const fileRefs = useRef<Partial<Record<ImageKey, HTMLInputElement | null>>>({});

  useEffect(() => {
    let alive = true;
    fetch("/api/pms/system-settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!alive) return;
        if (d?.settings && "legal_name" in d.settings) {
          setForm(d.settings);
          setSaved(d.settings);
        } else {
          setLoadError("Sozlamalarni yuklab bo'lmadi.");
        }
      })
      .catch(() => alive && setLoadError("Server bilan aloqa uzildi."));
    return () => {
      alive = false;
    };
  }, []);

  if (loadError) {
    return (
      <div className="pms-panel p-6 text-[12px]" style={{ color: "var(--danger-text)" }}>
        {loadError}
      </div>
    );
  }
  if (!form || !saved) {
    return (
      <div className="pms-panel p-8 text-center text-[12px]" style={{ color: "var(--text-3)" }}>
        Tizim sozlamalari yuklanmoqda...
      </div>
    );
  }

  const set = (key: keyof SystemSettings, value: string | null) =>
    setForm((f) => (f ? { ...f, [key]: value } : f));

  const changedKeys = (Object.keys(form) as (keyof SystemSettings)[]).filter(
    (k) => k !== "updated_at" && k !== "updated_by" && (form[k] ?? "") !== (saved[k] ?? "")
  );
  const dirty = changedKeys.length > 0;

  const onPickImage = async (key: ImageKey, file: File | undefined) => {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) {
      setMessage({ type: "error", text: "Faqat PNG, JPEG, WebP yoki SVG rasm yuklang." });
      return;
    }
    try {
      set(key, await fileToDataUrl(file, key));
      setMessage(null);
    } catch {
      setMessage({ type: "error", text: "Rasm juda katta. Kichikroq rasm tanlang." });
    }
  };

  const onSave = async () => {
    if (!dirty || saving) return;
    const phone = (form.phone ?? "").trim();
    if (phone && phone !== "+998" && !isValidUzPhone(phone)) {
      setMessage({ type: "error", text: "Telefon raqamini to'liq kiriting: +998 (XX) XXX-XX-XX" });
      return;
    }
    if (form.inn && !/^\d{9}$/.test(form.inn)) {
      setMessage({ type: "error", text: "STIR 9 ta raqamdan iborat bo'lishi kerak." });
      return;
    }
    setSaving(true);
    setMessage(null);
    const payload: Record<string, string | null> = {};
    for (const k of changedKeys) payload[k] = (form[k] as string | null) ?? null;
    try {
      const res = await fetch("/api/pms/system-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage({ type: "error", text: data.error ?? "Saqlashda xatolik." });
        return;
      }
      const next = { ...form, updated_at: new Date().toISOString() };
      setSaved(next);
      setForm(next);
      setBrand(withBrandDefaults(next));
      void loadHotelInfo(true);
      setMessage({ type: "ok", text: "Sozlamalar saqlandi." });
    } catch {
      setMessage({ type: "error", text: "Server bilan aloqa uzildi." });
    } finally {
      setSaving(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    background: "var(--bg-control)",
    borderColor: "var(--border-2)",
    color: "var(--text-0)",
  };

  const renderText = (f: { key: keyof SystemSettings; label: string; hint?: string; placeholder?: string; inputMode?: "tel" | "email" | "numeric" }) => (
    <label key={f.key} className="flex flex-col gap-1.5">
      <span className="text-[11.5px] font-semibold" style={{ color: "var(--text-1)" }}>
        {f.label}
      </span>
      <input
        type="text"
        value={(form[f.key] as string | null) ?? ""}
        onChange={(e) => {
          const v = e.target.value;
          if (f.key === "phone") {
            const formatted = formatUzPhoneInput(v);
            set(f.key, formatted.trim() === "+998" ? "" : formatted);
          } else if (f.key === "inn") {
            set(f.key, v.replace(/\D/g, "").slice(0, 9));
          } else {
            set(f.key, v);
          }
        }}
        onFocus={(e) => {
          if (f.key === "phone" && !e.target.value) set("phone", "+998 ");
        }}
        onBlur={(e) => {
          if (f.key === "phone" && e.target.value.trim() === "+998") set("phone", "");
        }}
        maxLength={f.key === "phone" || f.key === "inn" ? undefined : TEXT_LIMITS[f.key as string]}
        placeholder={f.placeholder}
        inputMode={f.inputMode}
        className="h-9 px-3 rounded-[7px] border text-[12.5px] outline-none"
        style={inputStyle}
      />
      {f.hint && (
        <span className="text-[10.5px]" style={{ color: "var(--text-3)" }}>
          {f.hint}
        </span>
      )}
    </label>
  );

  return (
    <div className="flex flex-col gap-3">
      {/* Brend */}
      <section className="pms-panel p-4 flex flex-col gap-4">
        <div>
          <h3 className="text-[13px] font-bold" style={{ color: "var(--text-0)" }}>
            Brend
          </h3>
          <p className="text-[11.5px] mt-0.5" style={{ color: "var(--text-3)" }}>
            Xodimlar panelida, login sahifasida va brauzer tabida ko&apos;rinadi.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{TEXT_FIELDS.map(renderText)}</div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {IMAGE_FIELDS.map((f) => {
            const value = form[f.key];
            const preview = value ?? (f.key === "login_bg_url" ? DEFAULT_LOGIN_BG : null);
            return (
              <div
                key={f.key}
                className="rounded-[8px] border p-3 flex flex-col gap-2"
                style={{ borderColor: "var(--border-1)", background: "var(--bg-surface)" }}
              >
                <div className="text-[11.5px] font-semibold" style={{ color: "var(--text-1)" }}>
                  {f.label}
                </div>
                <div
                  className="h-[88px] rounded-[7px] border flex items-center justify-center overflow-hidden"
                  style={{ borderColor: "var(--border-1)", background: "var(--bg-control)" }}
                >
                  {preview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={preview}
                      alt=""
                      className={
                        f.key === "login_bg_url"
                          ? "w-full h-full object-cover"
                          : "max-w-[72px] max-h-[72px] object-contain"
                      }
                    />
                  ) : (
                    <span
                      className="text-[30px] leading-none"
                      style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: "var(--text-2)" }}
                    >
                      {form.monogram || form.hotel_name.trim().charAt(0).toUpperCase() || "H"}
                    </span>
                  )}
                </div>
                <div className="text-[10.5px]" style={{ color: "var(--text-3)" }}>
                  {f.hint}
                  {!value && " · Hozir standart ko'rinish"}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    ref={(el) => {
                      fileRefs.current[f.key] = el;
                    }}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => {
                      void onPickImage(f.key, e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileRefs.current[f.key]?.click()}
                    className="flex-1 h-8 rounded-[6px] border text-[11.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    style={inputStyle}
                  >
                    <ImagePlus size={13} />
                    <span>{value ? "Almashtirish" : "Yuklash"}</span>
                  </button>
                  {value && (
                    <button
                      type="button"
                      onClick={() => set(f.key, null)}
                      className="w-8 h-8 rounded-[6px] border flex items-center justify-center cursor-pointer"
                      style={{ ...inputStyle, color: "var(--danger-text)" }}
                      aria-label={`${f.label}ni olib tashlash`}
                      title="Olib tashlash"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Mehmonxona ma'lumotlari */}
      <section className="pms-panel p-4 flex flex-col gap-4">
        <div>
          <h3 className="text-[13px] font-bold" style={{ color: "var(--text-0)" }}>
            Mehmonxona ma&apos;lumotlari
          </h3>
          <p className="text-[11.5px] mt-0.5" style={{ color: "var(--text-3)" }}>
            Rasmiy rekvizitlar: cheklar, hisobotlar va eksport sarlavhalari uchun.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{INFO_FIELDS.map(renderText)}</div>
      </section>

      {/* Saqlash paneli */}
      <div
        className="pms-panel p-3 flex flex-wrap items-center justify-between gap-3 sticky bottom-0"
        style={{ borderColor: dirty ? "var(--primary-border)" : undefined }}
      >
        <div className="text-[11.5px]" style={{ color: message?.type === "error" ? "var(--danger-text)" : message ? "var(--success-text)" : "var(--text-3)" }}>
          {message?.text ??
            (dirty
              ? `${changedKeys.length} ta o'zgarish saqlanmagan`
              : saved.updated_by
                ? `Oxirgi o'zgarish: ${saved.updated_by}${saved.updated_at ? `, ${new Date(saved.updated_at).toLocaleString("uz-UZ")}` : ""}`
                : "O'zgarishlar yo'q")}
        </div>
        <div className="flex items-center gap-2">
          {dirty && (
            <button
              type="button"
              onClick={() => {
                setForm(saved);
                setMessage(null);
              }}
              disabled={saving}
              className="h-8 px-3 rounded-[6px] border text-[11.5px] cursor-pointer"
              style={{ borderColor: "var(--border-1)", color: "var(--text-2)" }}
            >
              Bekor qilish
            </button>
          )}
          <button
            type="button"
            onClick={onSave}
            disabled={!dirty || saving}
            className="h-8 px-4 rounded-[6px] text-[11.5px] font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ background: "var(--btn-primary-bg)", color: "#fff" }}
          >
            {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
            <span>{saving ? "Saqlanmoqda..." : "Saqlash"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
