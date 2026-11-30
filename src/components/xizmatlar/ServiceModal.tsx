"use client";

import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { formatSom } from "@/lib/format";
import { sanitizePositiveAmount } from "@/lib/validation";
import type { ServiceItem } from "@/types/pms";

export const SERVICE_CATEGORIES = [
  "Ovqatlanish",
  "Sog'lomlashtirish",
  "Transport",
  "Mini-bar",
  "Servis",
] as const;

export interface ServiceFormPayload {
  id?: string;
  name: string;
  category: string;
  price: number;
  show_on_public_site: boolean;
  is_active: boolean;
}

interface ServiceModalProps {
  open: boolean;
  initialService: ServiceItem | null;
  submitting: boolean;
  onClose: () => void;
  onSave: (payload: ServiceFormPayload) => Promise<void>;
}

export function ServiceModal({
  open,
  initialService,
  submitting,
  onClose,
  onSave,
}: ServiceModalProps) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>(SERVICE_CATEGORIES[0]);
  const [price, setPrice] = useState<number>(0);
  const [showOnPublicSite, setShowOnPublicSite] = useState<boolean>(true);
  const [isActive, setIsActive] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialService) {
      setName(initialService.name);
      setCategory(initialService.category);
      setPrice(initialService.price);
      setShowOnPublicSite(initialService.show_on_public_site);
      setIsActive(initialService.is_active);
    } else {
      setName("");
      setCategory(SERVICE_CATEGORIES[0]);
      setPrice(0);
      setShowOnPublicSite(true);
      setIsActive(true);
    }
    setError(null);
  }, [initialService, open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Xizmat nomini kiriting.");
      return;
    }
    if (trimmedName.length > 100) {
      setError("Xizmat nomi 100 ta belgidan oshmasligi kerak.");
      return;
    }
    if (price < 0) {
      setError("Narx manfiy bo'lishi mumkin emas.");
      return;
    }

    await onSave({
      id: initialService?.id,
      name: trimmedName,
      category,
      price,
      show_on_public_site: showOnPublicSite,
      is_active: isActive,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "var(--bg-scrim)", backdropFilter: "blur(4px)" }}
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="pms-panel w-full max-w-[460px] max-h-[90vh] overflow-y-auto p-4 sm:p-5 flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b"
          style={{ borderColor: "var(--border-1)" }}
        >
          <div>
            <h2
              className="text-[14.5px] font-bold"
              style={{ color: "var(--text-0)" }}
            >
              {initialService ? "Xizmatni Tahrirlash" : "Yangi Xizmat Qo'shish"}
            </h2>
            <p className="text-[11px] mt-0.5" style={{ color: "var(--text-3)" }}>
              Xizmatlar katalogi va ommaviy veb-sayt ko&apos;rinishi
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-[6px] border flex items-center justify-center cursor-pointer"
            style={{
              background: "var(--bg-control)",
              borderColor: "var(--border-1)",
              color: "var(--text-2)",
            }}
            aria-label="Yopish"
          >
            <X size={14} />
          </button>
        </div>

        {/* Name */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <label
              className="text-[10px] font-semibold uppercase tracking-[0.06em]"
              style={{ color: "var(--text-2)" }}
            >
              Xizmat Nomi
            </label>
            <span className="text-[10px]" style={{ color: "var(--text-3)" }}>
              {name.length} / 100
            </span>
          </div>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value.slice(0, 100))}
            placeholder="Masalan: Spa va Massaj Dasturi"
            className="pms-input w-full"
          />
        </div>

        {/* Category + Price */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label
              className="text-[10px] font-semibold uppercase tracking-[0.06em]"
              style={{ color: "var(--text-2)" }}
            >
              Kategoriya
            </label>
            <CustomSelect
              value={category}
              onChange={setCategory}
              options={SERVICE_CATEGORIES.map((cat) => ({
                value: cat,
                label: cat,
              }))}
              ariaLabel="Kategoriya"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label
              className="text-[10px] font-semibold uppercase tracking-[0.06em]"
              style={{ color: "var(--text-2)" }}
            >
              Narxi (so&apos;m)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={price > 0 ? formatSom(price, false) : ""}
              onChange={(e) => setPrice(sanitizePositiveAmount(e.target.value, 12))}
              placeholder="0"
              className="pms-input w-full"
            />
          </div>
        </div>

        {/* Public Website Toggle */}
        <div
          className="rounded-[8px] border p-3 flex items-center justify-between gap-3"
          style={{
            background: "var(--bg-card-inner)",
            borderColor: "var(--border-1)",
          }}
        >
          <div>
            <div
              className="text-[12px] font-semibold"
              style={{ color: "var(--text-0)" }}
            >
              Ommaviy saytda ko&apos;rsatish
            </div>
            <div className="text-[10.5px] mt-0.5" style={{ color: "var(--text-3)" }}>
              Mehmonlar onlayn bron qilishda ushbu xizmatni ko&apos;radi
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={showOnPublicSite}
            onClick={() => setShowOnPublicSite((prev) => !prev)}
            className="w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 flex items-center"
            style={{
              background: showOnPublicSite
                ? "var(--primary)"
                : "var(--bg-control)",
              border: "1px solid var(--border-2)",
            }}
          >
            <span
              className="w-4 h-4 rounded-full transition-transform"
              style={{
                background: showOnPublicSite
                  ? "var(--btn-primary-text)"
                  : "var(--switch-knob-off)",
                transform: showOnPublicSite ? "translateX(20px)" : "translateX(2px)",
              }}
            />
          </button>
        </div>

        {/* Active Status Toggle */}
        <div
          className="rounded-[8px] border p-3 flex items-center justify-between gap-3"
          style={{
            background: "var(--bg-card-inner)",
            borderColor: "var(--border-1)",
          }}
        >
          <div>
            <div
              className="text-[12px] font-semibold"
              style={{ color: "var(--text-0)" }}
            >
              Xizmat holati (Faol)
            </div>
            <div className="text-[10.5px] mt-0.5" style={{ color: "var(--text-3)" }}>
              Nofaol qilingan xizmatlar yangi hisob-kitobda chiqmaydi
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isActive}
            onClick={() => setIsActive((prev) => !prev)}
            className="w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 flex items-center"
            style={{
              background: isActive ? "var(--success)" : "var(--bg-control)",
              border: "1px solid var(--border-2)",
            }}
          >
            <span
              className="w-4 h-4 rounded-full transition-transform"
              style={{
                background: isActive
                  ? "var(--btn-primary-text)"
                  : "var(--switch-knob-off)",
                transform: isActive ? "translateX(20px)" : "translateX(2px)",
              }}
            />
          </button>
        </div>

        {error && (
          <div
            className="text-[11.5px] px-3 py-2 rounded-[6px] border"
            style={{
              background: "var(--danger-tint)",
              borderColor: "var(--danger-line)",
              color: "var(--danger-text)",
            }}
          >
            {error}
          </div>
        )}

        <div
          className="flex items-center justify-end gap-2 pt-2 border-t"
          style={{ borderColor: "var(--border-1)" }}
        >
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-[6px] border text-[12px] font-medium cursor-pointer"
            style={{
              background: "var(--bg-control)",
              borderColor: "var(--border-1)",
              color: "var(--text-1)",
            }}
          >
            Bekor qilish
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="btn-primary-gradient px-4 py-2 rounded-[6px] text-[12px] font-semibold cursor-pointer disabled:opacity-50"
          >
            {submitting ? "Saqlanmoqda..." : "Saqlash"}
          </button>
        </div>
      </form>
    </div>
  );
}
