import React from "react";

export type DotTone =
  | "band"
  | "bosh"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "vip";

const DOT_COLORS: Record<DotTone, string> = {
  band: "var(--primary)",
  bosh: "var(--text-3)",
  success: "var(--success)",
  warning: "var(--warning)",
  danger: "var(--danger)",
  info: "var(--info)",
  vip: "var(--vip)",
};

interface StatusPillProps {
  label: string;
  tone?: DotTone;
  compact?: boolean;
}

export function StatusPill({
  label,
  tone = "bosh",
  compact = false,
}: StatusPillProps) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-[6px] border whitespace-nowrap font-normal"
      style={{
        padding: compact ? "2px 6px" : "3px 8px",
        fontSize: compact ? "10.5px" : "11.5px",
        background: "var(--bg-card-inner)",
        borderColor: "var(--border-1)",
        color: "var(--text-1)",
      }}
    >
      <span
        className="rounded-full shrink-0"
        style={{
          width: "5px",
          height: "5px",
          background: DOT_COLORS[tone],
        }}
      />
      <span>{label}</span>
    </span>
  );
}
