"use client";

import React from "react";

type Tone = "neutral" | "gold" | "navy" | "success" | "danger" | "warning";

const TONE_CLASSES: Record<Tone, string> = {
  neutral: "bg-slate-100 text-slate-700 border-slate-200",
  gold: "bg-[#C5A880]/15 text-[#7A5C2E] border-[#C5A880]/40",
  navy: "bg-[#0D1B2A]/10 text-[#0D1B2A] border-[#0D1B2A]/20",
  success: "bg-emerald-50 text-emerald-800 border-emerald-200",
  danger: "bg-rose-50 text-rose-800 border-rose-200",
  warning: "bg-amber-50 text-amber-800 border-amber-200",
};

export function getStatusTone(status: string): Tone {
  switch (status) {
    case "joylashgan":
    case "bajarildi":
    case "tasdiqlangan":
    case "rozilik_berildi":
      return "success";
    case "kutilmoqda":
    case "tasdiqlash_kutilmoqda":
    case "yangi":
      return "gold";
    case "rad_etilgan":
    case "rad_etildi":
    case "bekor_qilingan":
      return "danger";
    case "chiqgan":
      return "navy";
    default:
      return "neutral";
  }
}

export function StatusBadge({
  label,
  status,
  tone,
}: {
  label: string;
  status?: string;
  tone?: Tone;
}) {
  const resolvedTone = tone ?? (status ? getStatusTone(status) : "neutral");
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${TONE_CLASSES[resolvedTone]}`}
    >
      {label}
    </span>
  );
}
