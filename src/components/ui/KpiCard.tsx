import React, { useEffect, useRef, useState } from "react";
import { DOT_COLORS, type DotTone } from "./StatusPill";

export type KpiVisual =
  | {
      type: "gauge";
      percent: number;
      tone: "warning" | "danger" | "success";
    }
  | {
      type: "sparkline";
      points: number[];
      tone: "neutral" | "danger" | "success";
    };

interface KpiCardProps {
  label: string;
  value: string | number;
  sub?: string;
  delta?: string;
  dot?: DotTone;
  visual?: KpiVisual;
}

function MiniGauge({
  percent,
  tone,
}: {
  percent: number;
  tone: "warning" | "danger" | "success";
}) {
  const clamped = percent <= 0 ? 0 : Math.max(4, Math.min(100, percent));
  const strokeColor =
    tone === "warning"
      ? "var(--warning)"
      : tone === "danger"
        ? "var(--danger)"
        : "var(--success)";

  // Semicircle path radius = 22, center = (28, 28)
  const r = 22;
  const circumference = Math.PI * r;
  const dashOffset = circumference * (1 - clamped / 100);
  const angleRad = Math.PI - (clamped / 100) * Math.PI;
  const nx = 28 + 16 * Math.cos(angleRad);
  const ny = 28 - 16 * Math.sin(angleRad);

  return (
    <svg
      width="56"
      height="32"
      viewBox="0 0 56 32"
      className="shrink-0"
      aria-hidden="true"
    >
      <path
        d="M 6 28 A 22 22 0 0 1 50 28"
        fill="none"
        stroke="var(--border-2)"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M 6 28 A 22 22 0 0 1 50 28"
        fill="none"
        stroke={strokeColor}
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={dashOffset}
      />
      <line
        x1="28"
        y1="28"
        x2={nx}
        y2={ny}
        stroke="var(--text-1)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="28" cy="28" r="2.2" fill="var(--text-0)" />
    </svg>
  );
}

function MiniAreaSparkline({
  points,
  tone,
}: {
  points: number[];
  tone: "neutral" | "danger" | "success";
}) {
  const w = 72;
  const h = 30;
  const safe = points.length >= 2 ? points : [1, 2, 1.5, 2.5];
  const min = Math.min(...safe);
  const max = Math.max(...safe);
  const range = max - min || 1;

  const coords = safe.map((val, idx) => {
    const x = (idx / (safe.length - 1)) * w;
    const y = h - 4 - ((val - min) / range) * (h - 10);
    return { x, y };
  });

  const linePath = coords
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L ${w} ${h} L 0 ${h} Z`;

  const strokeColor =
    tone === "danger"
      ? "var(--danger)"
      : tone === "success"
        ? "var(--success)"
        : "var(--text-3)";

  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      className="shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <path d={areaPath} fill={strokeColor} fillOpacity="0.14" />
      <path
        d={linePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Uzun summalar kartadan chiqib ketmasligi uchun shrift o'lchamini kichraytiradi. */
function valueSizeClass(text: string): string {
  const len = text.length;
  if (len > 22) return "text-[16px]";
  if (len > 18) return "text-[18px]";
  if (len > 15) return "text-[20px]";
  return "text-[22px]";
}

export function KpiCard({
  label,
  value,
  sub,
  delta,
  dot,
  visual,
}: KpiCardProps) {
  const [displayValue, setDisplayValue] = useState(value);
  const [animKey, setAnimKey] = useState(0);
  const prevValue = useRef(value);

  useEffect(() => {
    if (prevValue.current !== value) {
      prevValue.current = value;
      setAnimKey((k) => k + 1);
      setDisplayValue(value);
    }
  }, [value]);

  return (
    <div className="pms-kpi flex flex-col justify-between gap-2 p-4 min-h-[116px] min-w-0">
      <div className="flex items-start justify-between gap-2 min-w-0 min-h-[32px]">
        <span
          className="text-[12px] font-normal leading-[1.35] flex items-start gap-2 min-w-0"
          style={{ color: "var(--text-2)" }}
        >
          {dot && (
            <span
              className="w-[5px] h-[5px] mt-[6px] rounded-full shrink-0"
              style={{ background: DOT_COLORS[dot] }}
            />
          )}
          <span className="line-clamp-2 break-words">{label}</span>
        </span>
        {delta && !visual && (
          <span
            className="text-[11px] font-normal px-1.5 py-0.5 rounded-[6px] border whitespace-nowrap shrink-0 tabular-nums"
            style={{
              background: "var(--bg-control)",
              borderColor: "var(--border-1)",
              color: "var(--text-2)",
            }}
          >
            {delta}
          </span>
        )}
      </div>

      <div className="flex items-end justify-between gap-2 min-w-0">
        <div className="min-w-0 flex-1">
          <div
            key={animKey}
            title={String(displayValue)}
            className={`pms-count-up ${valueSizeClass(String(displayValue))} font-bold leading-tight tracking-[-0.025em] tabular-nums whitespace-nowrap truncate`}
            style={{ color: "var(--text-0)" }}
          >
            {displayValue}
          </div>
          {sub ? (
            <div
              className="text-[11.5px] truncate mt-1 tabular-nums"
              style={{ color: "var(--text-meta)" }}
            >
              {sub}
            </div>
          ) : (
            <div className="h-[16px]" />
          )}
        </div>

        {visual?.type === "gauge" && (
          <MiniGauge percent={visual.percent} tone={visual.tone} />
        )}
        {visual?.type === "sparkline" && (
          <MiniAreaSparkline points={visual.points} tone={visual.tone} />
        )}
      </div>
    </div>
  );
}
