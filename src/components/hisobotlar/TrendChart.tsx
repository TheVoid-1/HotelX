"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { formatSom } from "@/lib/format";

export interface TrendPoint {
  key: string;
  /** O'q ostidagi qisqa yozuv (kun raqami yoki oy) */
  shortLabel: string;
  /** Tooltip sarlavhasi */
  label: string;
  inflow: number;
  outflow: number;
}

const HEIGHT = 260;
const PAD = { top: 16, right: 12, bottom: 28, left: 56 };

function compact(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs >= 1_000_000_000) return `${sign}${+(abs / 1_000_000_000).toFixed(1)} mlrd`;
  if (abs >= 1_000_000) return `${sign}${+(abs / 1_000_000).toFixed(1)} mln`;
  if (abs >= 1_000) return `${sign}${+(abs / 1_000).toFixed(0)} ming`;
  return `${sign}${abs}`;
}

/** Chiroyli shkala: 0 dan max gacha 4 bo'lak, yaxlit qadam bilan. */
function niceTicks(max: number): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const top = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(v);
  return ticks;
}

export function TrendChart({ points }: { points: TrendPoint[] }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      setWidth(Math.max(280, Math.floor(entry.contentRect.width)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const hasOutflow = points.some((p) => p.outflow > 0);
  const ticks = useMemo(
    () => niceTicks(Math.max(0, ...points.map((p) => Math.max(p.inflow, p.outflow)))),
    [points]
  );
  const yMax = ticks[ticks.length - 1] || 1;

  const innerW = width - PAD.left - PAD.right;
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const slot = innerW / Math.max(1, points.length);
  const barGroup = Math.min(slot * 0.7, 28);
  const barW = hasOutflow ? barGroup / 2 - 0.5 : barGroup;
  const y = (v: number) => PAD.top + innerH - (v / yMax) * innerH;
  const xCenter = (i: number) => PAD.left + slot * i + slot / 2;

  // O'q yozuvlari ko'p bo'lsa siyraklashtirish (har n-chisi)
  const labelEvery = Math.max(1, Math.ceil(points.length / Math.floor(innerW / 26)));

  const showNet = hasOutflow;
  // Sof natija: faqat operatsiyasi bor nuqtalar; chiziq faqat ketma-ket nuqtalar orasida
  const netDots = points
    .map((p, i) => ({ i, v: p.inflow - p.outflow, has: p.inflow > 0 || p.outflow > 0 }))
    .filter((d) => d.has);
  const netPath = showNet
    ? netDots
        .map((d, k) => {
          const joined = k > 0 && netDots[k - 1].i === d.i - 1;
          return `${joined ? "L" : "M"}${xCenter(d.i).toFixed(1)},${y(Math.max(0, d.v)).toFixed(1)}`;
        })
        .join(" ")
    : "";

  const hp = hover !== null ? points[hover] : null;
  const tipLeft = hover !== null ? xCenter(hover) : 0;
  const tipOnLeft = tipLeft > width * 0.6;

  return (
    <div ref={wrapRef} className="relative w-full select-none">
      <svg
        width={width}
        height={HEIGHT}
        role="img"
        aria-label="Kirim va chiqim grafigi"
        onMouseLeave={() => setHover(null)}
      >
        {/* To'r chiziqlar va shkala */}
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={PAD.left}
              x2={width - PAD.right}
              y1={y(t)}
              y2={y(t)}
              stroke="var(--border-1)"
              strokeDasharray={t === 0 ? undefined : "3 4"}
            />
            <text
              x={PAD.left - 8}
              y={y(t)}
              textAnchor="end"
              dominantBaseline="middle"
              fontSize={10.5}
              fill="var(--text-3)"
              className="tabular-nums"
            >
              {compact(t)}
            </text>
          </g>
        ))}

        {points.map((p, i) => {
          const cx = xCenter(i);
          const active = hover === i;
          const inH = (p.inflow / yMax) * innerH;
          const outH = (p.outflow / yMax) * innerH;
          const inX = hasOutflow ? cx - barW - 0.5 : cx - barW / 2;
          return (
            <g key={p.key}>
              {/* Hover maydoni */}
              {active && (
                <rect
                  x={PAD.left + slot * i}
                  y={PAD.top}
                  width={slot}
                  height={innerH}
                  fill="var(--primary)"
                  opacity={0.07}
                  rx={4}
                />
              )}
              {p.inflow > 0 && (
                <rect
                  x={inX}
                  y={y(p.inflow)}
                  width={barW}
                  height={Math.max(2, inH)}
                  rx={Math.min(3, barW / 2)}
                  fill="var(--primary)"
                  opacity={hover === null || active ? 1 : 0.45}
                />
              )}
              {p.outflow > 0 && (
                <rect
                  x={cx + 0.5}
                  y={y(p.outflow)}
                  width={barW}
                  height={Math.max(2, outH)}
                  rx={Math.min(3, barW / 2)}
                  fill="var(--danger)"
                  opacity={hover === null || active ? 1 : 0.45}
                />
              )}
              {i % labelEvery === 0 && (
                <text
                  x={cx}
                  y={HEIGHT - PAD.bottom + 16}
                  textAnchor="middle"
                  fontSize={10.5}
                  fill={active ? "var(--text-0)" : "var(--text-3)"}
                  className="tabular-nums"
                >
                  {p.shortLabel}
                </text>
              )}
              <rect
                x={PAD.left + slot * i}
                y={PAD.top}
                width={slot}
                height={innerH + PAD.bottom}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
              />
            </g>
          );
        })}

        {showNet && (
          <g pointerEvents="none">
            <path
              d={netPath}
              fill="none"
              stroke="var(--success)"
              strokeWidth={1.75}
              strokeLinejoin="round"
            />
            {netDots.map((d) => (
              <circle
                key={d.i}
                cx={xCenter(d.i)}
                cy={y(Math.max(0, d.v))}
                r={hover === d.i ? 4 : 3}
                fill="var(--bg-surface)"
                stroke="var(--success)"
                strokeWidth={1.75}
              />
            ))}
          </g>
        )}
      </svg>

      {hp && hover !== null && (
        <div
          className="absolute pointer-events-none rounded-[8px] border px-3 py-2 text-[11.5px] min-w-[180px]"
          style={{
            top: PAD.top,
            left: tipOnLeft ? undefined : tipLeft + slot / 2 + 8,
            right: tipOnLeft ? width - tipLeft + slot / 2 + 8 : undefined,
            background: "var(--bg-card-inner)",
            borderColor: "var(--border-2)",
            boxShadow: "var(--shadow-popover)",
          }}
        >
          <div className="font-semibold mb-1.5" style={{ color: "var(--text-0)" }}>
            {hp.label}
          </div>
          <TipRow color="var(--primary)" label="Kirim" value={hp.inflow} />
          <TipRow color="var(--danger)" label="Chiqim" value={hp.outflow} />
          <div
            className="mt-1.5 pt-1.5 border-t flex justify-between gap-4"
            style={{ borderColor: "var(--border-1)" }}
          >
            <span style={{ color: "var(--text-2)" }}>Sof natija</span>
            <strong
              className="tabular-nums"
              style={{ color: hp.inflow - hp.outflow < 0 ? "var(--danger-text)" : "var(--text-0)" }}
            >
              {formatSom(hp.inflow - hp.outflow)}
            </strong>
          </div>
        </div>
      )}
    </div>
  );
}

function TipRow({ color, label, value }: { color: string; label: string; value: number }) {
  return (
    <div className="flex items-center justify-between gap-4 py-0.5">
      <span className="flex items-center gap-1.5" style={{ color: "var(--text-2)" }}>
        <span className="w-2 h-2 rounded-sm" style={{ background: color }} />
        {label}
      </span>
      <span className="tabular-nums font-semibold" style={{ color: "var(--text-0)" }}>
        {formatSom(value)}
      </span>
    </div>
  );
}
