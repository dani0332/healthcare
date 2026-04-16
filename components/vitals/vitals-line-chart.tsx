"use client";

import { useMemo, useState } from "react";

export type ChartPoint = {
  id: string;
  x: number;
  y: number;
  color: string;
  xLabel: string;
  tooltip: string;
};

type Props = {
  points: ChartPoint[];
  yMin: number;
  yMax: number;
  /** Optional shaded “target” band in y-axis data units */
  bandLow?: number;
  bandHigh?: number;
  yLabel?: string;
};

export function VitalsLineChart({ points, yMin, yMax, bandLow, bandHigh, yLabel }: Props) {
  const [hover, setHover] = useState<ChartPoint | null>(null);
  const w = 640;
  const h = 220;
  const padL = 44;
  const padR = 16;
  const padT = 20;
  const padB = 36;

  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const scaleX = (i: number) => {
    if (points.length <= 1) return padL + innerW / 2;
    return padL + (i / (points.length - 1)) * innerW;
  };

  const scaleY = (y: number) => {
    const span = yMax - yMin || 1;
    return padT + innerH - ((y - yMin) / span) * innerH;
  };

  const pathD = useMemo(() => {
    if (points.length === 0) return "";
    return points
      .map((p, i) => `${i === 0 ? "M" : "L"} ${scaleX(i)} ${scaleY(p.y)}`)
      .join(" ");
  }, [points, yMin, yMax]);

  let bandRect: { y: number; height: number } | null = null;
  if (bandLow != null && bandHigh != null) {
    const y1 = scaleY(bandHigh);
    const y2 = scaleY(bandLow);
    bandRect = { y: y1, height: Math.max(2, y2 - y1) };
  }

  return (
    <div className="relative w-full overflow-x-auto rounded-2xl border border-[#E8E0D8] bg-white p-3">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full min-w-[320px]" role="img" aria-label="Trend chart">
        <defs>
          <linearGradient id="chartBand" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#7BAE8A" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#7BAE8A" stopOpacity="0.06" />
          </linearGradient>
        </defs>
        {bandRect ? (
          <rect
            x={padL}
            y={bandRect.y}
            width={innerW}
            height={bandRect.height}
            fill="url(#chartBand)"
            rx="4"
          />
        ) : null}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const yv = yMin + (yMax - yMin) * t;
          const y = scaleY(yv);
          return (
            <g key={t}>
              <line x1={padL} x2={w - padR} y1={y} y2={y} stroke="#E8E0D8" strokeWidth="1" />
              <text x={8} y={y + 4} fontSize="10" fill="#8A9A8D">
                {Math.round(yv)}
              </text>
            </g>
          );
        })}
        {points.length > 1 ? (
          <path d={pathD} fill="none" stroke="#1A2E22" strokeWidth="2" strokeLinejoin="round" opacity="0.35" />
        ) : null}
        {points.map((p, i) => (
          <g key={p.id}>
            <circle
              cx={scaleX(i)}
              cy={scaleY(p.y)}
              r={hover?.id === p.id ? 9 : 6}
              fill={p.color}
              stroke="white"
              strokeWidth="2"
              className="cursor-pointer transition-all"
              onMouseEnter={() => setHover(p)}
              onMouseLeave={() => setHover((h) => (h?.id === p.id ? null : h))}
            />
          </g>
        ))}
        {points.map((p, i) => (
          <text
            key={`${p.id}-lab`}
            x={scaleX(i)}
            y={h - 10}
            textAnchor="middle"
            fontSize="9"
            fill="#8A9A8D"
          >
            {p.xLabel}
          </text>
        ))}
        {yLabel ? (
          <text x={4} y={14} fontSize="10" fill="#5C6D5F">
            {yLabel}
          </text>
        ) : null}
      </svg>
      {hover ? (
        <div className="pointer-events-none absolute left-1/2 top-2 z-10 -translate-x-1/2 rounded-xl border border-[#E8E0D8] bg-white px-3 py-2 text-xs font-medium text-[#1A2E22] shadow-md">
          {hover.tooltip}
        </div>
      ) : null}
    </div>
  );
}
