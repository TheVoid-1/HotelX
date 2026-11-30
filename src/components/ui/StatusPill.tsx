import React from "react";

export type DotTone =
  | "band"
  | "bosh"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "vip"
  /** Xronikadagi zarar yozuvi: tunda yoqut, kunda kahrabo nishon */
  | "damagelog";

export const DOT_COLORS: Record<DotTone, string> = {
  band: "var(--info)",
  bosh: "var(--success)",
  success: "var(--success)",
  warning: "var(--warning)",
  danger: "var(--danger)",
  info: "var(--info)",
  vip: "var(--vip)",
  damagelog: "var(--log-damage-dot)",
};

/**
 * Toifa -> sokin rang sxemasi.
 * Toza / Bo'sh / To'langan / Faol  -> zumrad
 * Tozalanmoqda / Kutilmoqda       -> kahrabo
 * Zarar / Bekor / Jarima / Chiqish -> yoqut-qizil
 * Band / Veb-onlayn / Ma'lumot     -> indigo
 * VIP                              -> shampan-tilla
 */
const TONE_STYLE: Record<
  DotTone,
  { tint: string; line: string; text: string; dot: string }
> = {
  bosh: {
    tint: "var(--success-tint)",
    line: "var(--success-line)",
    text: "var(--success-text)",
    dot: "var(--success)",
  },
  success: {
    tint: "var(--success-tint)",
    line: "var(--success-line)",
    text: "var(--success-text)",
    dot: "var(--success)",
  },
  warning: {
    tint: "var(--warning-tint)",
    line: "var(--warning-line)",
    text: "var(--warning-text)",
    dot: "var(--warning)",
  },
  danger: {
    tint: "var(--danger-tint)",
    line: "var(--danger-line)",
    text: "var(--danger-text)",
    dot: "var(--danger)",
  },
  band: {
    tint: "var(--info-tint)",
    line: "var(--info-line)",
    text: "var(--info-text)",
    dot: "var(--info)",
  },
  info: {
    tint: "var(--info-tint)",
    line: "var(--info-line)",
    text: "var(--info-text)",
    dot: "var(--info)",
  },
  vip: {
    tint: "var(--vip-tint)",
    line: "var(--vip-line)",
    text: "var(--vip-text)",
    dot: "var(--vip)",
  },
  damagelog: {
    tint: "var(--log-damage-tint)",
    line: "var(--log-damage-line)",
    text: "var(--log-damage-text)",
    dot: "var(--log-damage-dot)",
  },
};

interface StatusPillProps {
  label: string;
  tone?: DotTone;
  compact?: boolean;
  hideDot?: boolean;
  /** Qutichasiz ko'rinish: 6px nuqta + hech qachon qirqilmaydigan matn */
  plain?: boolean;
}

export function StatusPill({
  label,
  tone = "bosh",
  compact = false,
  hideDot = false,
  plain = false,
}: StatusPillProps) {
  const t = TONE_STYLE[tone] ?? TONE_STYLE.bosh;

  if (plain) {
    return (
      <span
        className="inline-flex items-center gap-1.5 whitespace-nowrap text-[11px] font-medium shrink-0"
        style={{ color: tone === "danger" ? "var(--status-damage-text)" : t.text }}
      >
        {!hideDot && (
          <span
            aria-hidden
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{ background: t.dot }}
          />
        )}
        {label}
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center min-w-0 max-w-full rounded-full border whitespace-nowrap font-medium"
      style={{
        gap: compact ? "5px" : "6px",
        padding: compact ? "2px 8px" : "3px 9px",
        fontSize: compact ? "11.5px" : "12px",
        lineHeight: 1.4,
        letterSpacing: "0.005em",
        background: t.tint,
        borderColor: t.line,
        color: t.text,
      }}
    >
      {!hideDot && (
        <span
          className="rounded-full shrink-0"
          style={{
            width: "6px",
            height: "6px",
            background: t.dot,
          }}
        />
      )}
      <span className="truncate">{label}</span>
    </span>
  );
}
