'use client';

import React from 'react';

export type MetricFindingItem = {
  key: string;
  label: string;
  severity: string;
  confidence?: string;
};

interface SkinMetricsChartProps {
  findings: MetricFindingItem[];
  confidence?: string;
  estimatedSkinType?: string;
}

const SEVERITY_MAP: Record<string, { score: number; label: string; tone: string }> = {
  None: { score: 0, label: 'None', tone: '#4A5D4B' },
  Low: { score: 1, label: 'Low', tone: '#627963' },
  Mild: { score: 1, label: 'Mild', tone: '#627963' },
  Moderate: { score: 2, label: 'Moderate', tone: '#9A6B2F' },
  High: { score: 3, label: 'High', tone: '#B45D3A' },
  Severe: { score: 4, label: 'Severe', tone: '#A3483F' },
};

export default function SkinMetricsChart({
  findings,
  confidence = 'Medium',
  estimatedSkinType = 'Unknown',
}: SkinMetricsChartProps) {
  const items = findings.slice(0, 6).map((f) => {
    const mapped = SEVERITY_MAP[f.severity];
    return {
      ...f,
      known: Boolean(mapped),
      score: mapped ? mapped.score : null,
      displaySeverity: mapped ? mapped.label : 'Belum dinilai',
      tone: mapped ? mapped.tone : '#C2B8A6',
    };
  });

  const cx = 110;
  const cy = 104;
  const maxR = 64;
  const count = Math.max(items.length, 3);
  const angleFor = (idx: number) => -Math.PI / 2 + (idx * 2 * Math.PI) / count;

  const pointAt = (idx: number, levelRatio: number) => {
    const angle = angleFor(idx);
    const r = maxR * levelRatio;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const polygonPoints = items
    .map((item, idx) => {
      const ratio = item.score === null ? 0.12 : 0.18 + (item.score / 4) * 0.82;
      const pt = pointAt(idx, ratio);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="bg-[#FAF8F4] border border-[#E7DFD2] rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E7DFD2]">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#4A5D4B]">
            Skin Diagnostic Matrix
          </p>
          <h3 className="font-editorial text-xl font-semibold text-[#1B1B19] mt-0.5">
            Indikator Visual Kulit
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-full bg-white border border-[#E7DFD2] text-xs font-semibold text-[#1B1B19]">
            {estimatedSkinType}
          </span>
          <span className="px-3 py-1 rounded-full bg-[#ECF1EC] border border-[#CED9CF] text-xs font-semibold text-[#364637]">
            Keyakinan: {confidence}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center pt-5">
        {items.length >= 3 && (
          <div className="md:col-span-5 flex flex-col items-center justify-center">
            <svg
              viewBox="0 0 220 210"
              className="w-full max-w-[220px]"
              aria-label="Grafik radar indikator visual"
            >
              {[0.25, 0.5, 0.75, 1].map((ring) => {
                const ringPts = Array.from({ length: count })
                  .map((_, i) => {
                    const pt = pointAt(i, ring);
                    return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
                  })
                  .join(' ');
                return (
                  <polygon
                    key={ring}
                    points={ringPts}
                    fill="none"
                    stroke="#E1D8C9"
                    strokeWidth="1"
                  />
                );
              })}

              {items.map((item, i) => {
                const outer = pointAt(i, 1);
                const labelPt = pointAt(i, 1.24);
                return (
                  <g key={item.key}>
                    <line
                      x1={cx}
                      y1={cy}
                      x2={outer.x}
                      y2={outer.y}
                      stroke="#E1D8C9"
                      strokeWidth="1"
                    />
                    <text
                      x={labelPt.x}
                      y={labelPt.y}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      className="fill-[#5E5C56] text-[9px] font-semibold"
                    >
                      {item.label.split(' ')[0]}
                    </text>
                  </g>
                );
              })}

              <polygon
                points={polygonPoints}
                fill="rgba(74, 93, 75, 0.22)"
                stroke="#364637"
                strokeWidth="2"
                strokeLinejoin="round"
              />

              {items.map((item, idx) => {
                const ratio = item.score === null ? 0.12 : 0.18 + (item.score / 4) * 0.82;
                const pt = pointAt(idx, ratio);
                return (
                  <circle
                    key={item.key}
                    cx={pt.x}
                    cy={pt.y}
                    r="3.2"
                    fill={item.known ? '#364637' : '#C2B8A6'}
                    stroke="#FAF8F4"
                    strokeWidth="1.2"
                  />
                );
              })}
            </svg>
          </div>
        )}

        <div className={`${items.length >= 3 ? 'md:col-span-7' : 'md:col-span-12'} space-y-3`}>
          {items.map((item) => {
            const fillPct =
              item.score === null ? 0 : item.score === 0 ? 8 : (item.score / 4) * 100;
            return (
              <div key={item.key} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#1B1B19]">{item.label}</span>
                  <span
                    className={`font-mono text-[11px] font-semibold ${
                      item.known ? 'text-[#364637]' : 'text-[#8A877F]'
                    }`}
                  >
                    {item.displaySeverity}
                  </span>
                </div>
                {item.known ? (
                  <div className="h-2 w-full rounded-full bg-[#E7DFD2] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${fillPct}%`, backgroundColor: item.tone }}
                    />
                  </div>
                ) : (
                  <div className="h-2 w-full rounded-full border border-dashed border-[#D6CBB8] bg-white/70" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      <p className="mt-4 pt-3 border-t border-[#E7DFD2] text-[11px] text-[#8A877F]">
        Skala intensitas visual bersifat informatif (bukan diagnosis klinis).
      </p>
    </div>
  );
}
