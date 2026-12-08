import React, { useState } from 'react';
import type { Language } from '../../types/salon';

export interface ChartDatum {
  label: { ar: string; en: string };
  value: number;
  secondaryValue?: number;
}

interface InteractiveBarChartProps {
  data: ChartDatum[];
  lang: Language;
  valueSuffix?: string;
  height?: number;
}

export const InteractiveBarChart: React.FC<InteractiveBarChartProps> = ({
  data,
  lang,
  valueSuffix = '',
  height = 190,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxVal = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="w-full select-none">
      <div
        className="flex items-end justify-between gap-3 pt-6 pb-2 px-1"
        style={{ height }}
      >
        {data.map((item, idx) => {
          const pct = Math.max(8, Math.round((item.value / maxVal) * 100));
          const isHovered = hoveredIdx === idx;
          return (
            <button
              key={idx}
              type="button"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onFocus={() => setHoveredIdx(idx)}
              onBlur={() => setHoveredIdx(null)}
              className="flex-1 h-full flex flex-col items-center justify-end gap-2 group focus:outline-none"
            >
              <span
                className={`text-xs font-mono-nums transition-opacity duration-150 ${
                  isHovered ? 'opacity-100 text-[var(--text-primary)] font-semibold' : 'opacity-75 text-[var(--text-secondary)]'
                }`}
              >
                {item.value.toLocaleString('en-US')}
                {valueSuffix ? ` ${valueSuffix}` : ''}
              </span>
              <div className="w-full max-w-[48px] flex-1 flex items-end">
                <div
                  className="w-full rounded-t-md transition-all duration-200"
                  style={{
                    height: `${pct}%`,
                    backgroundColor: isHovered ? 'var(--accent-rose)' : 'var(--accent-mauve)',
                    opacity: hoveredIdx === null || isHovered ? 0.92 : 0.45,
                  }}
                />
              </div>
              <span className="text-[11px] text-[var(--text-secondary)] text-center truncate w-full">
                {item.label[lang]}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface InteractiveTrendSvgProps {
  points: { label: string; revenue: number; bookings: number }[];
  lang: Language;
}

export const InteractiveTrendSvg: React.FC<InteractiveTrendSvgProps> = ({ points, lang }) => {
  const [activeIdx, setActiveIdx] = useState<number>(points.length - 1);
  const w = 520;
  const h = 160;
  const padX = 28;
  const padY = 20;
  const maxRev = Math.max(...points.map((p) => p.revenue), 1);
  const minRev = Math.min(...points.map((p) => p.revenue)) * 0.85;

  const coords = points.map((p, i) => {
    const x = padX + (i * (w - padX * 2)) / Math.max(1, points.length - 1);
    const y =
      h -
      padY -
      ((p.revenue - minRev) / Math.max(1, maxRev - minRev)) * (h - padY * 2);
    return { x, y, ...p };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${h - padY} L ${coords[0].x.toFixed(1)} ${h - padY} Z`;

  const selected = coords[activeIdx] || coords[0];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
        <span>{selected.label}</span>
        <div className="flex items-center gap-3 font-mono-nums text-[var(--text-primary)] font-medium">
          <span>
            {selected.revenue.toLocaleString('en-US')} {lang === 'ar' ? 'ر.س' : 'SAR'}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {selected.bookings} {lang === 'ar' ? 'حجز' : 'bookings'}
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full h-44 overflow-visible"
        role="img"
        aria-label={lang === 'ar' ? 'مخطط الإيرادات الأسبوعي' : 'Weekly Revenue Trend'}
      >
        <defs>
          <linearGradient id="sereneAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent-rose)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--accent-rose)" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0.25, 0.5, 0.75].map((ratio) => {
          const gy = padY + ratio * (h - padY * 2);
          return (
            <line
              key={ratio}
              x1={padX}
              x2={w - padX}
              y1={gy}
              y2={gy}
              stroke="var(--border-hairline)"
              strokeDasharray="3 3"
            />
          );
        })}

        <path d={areaPath} fill="url(#sereneAreaGrad)" />
        <path
          d={linePath}
          fill="none"
          stroke="var(--accent-rose)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {coords.map((pt, i) => {
          const active = i === activeIdx;
          return (
            <g key={pt.label} className="cursor-pointer" onClick={() => setActiveIdx(i)} onMouseEnter={() => setActiveIdx(i)}>
              <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
              <circle
                cx={pt.x}
                cy={pt.y}
                r={active ? 5.5 : 3.5}
                fill={active ? 'var(--bg-surface)' : 'var(--accent-rose)'}
                stroke="var(--accent-rose)"
                strokeWidth="2.2"
              />
              <text
                x={pt.x}
                y={h - 2}
                textAnchor="middle"
                fontSize="10"
                fill="var(--text-muted)"
              >
                {pt.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
