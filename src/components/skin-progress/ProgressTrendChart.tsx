'use client';

import React from 'react';
import { jakartaDateKey, severityScore } from '@/lib/skinProgress';

type TrendFinding = {
  key: string;
  label: string;
  severity: string;
};

type TrendLog = {
  id: string;
  checkedAt: string;
  entryDate?: string | null;
  findings: TrendFinding[];
};

const LINE_COLORS = ['#3E5040', '#9A6B2F', '#3E5C6E', '#A3483F'];

export default function ProgressTrendChart({ logs }: { logs: TrendLog[] }) {
  if (logs.length < 2) return null;

  // Pick up to 4 most frequently tracked findings that have numeric severity scores
  const freq = new Map<string, { label: string; count: number }>();
  for (const log of logs) {
    for (const f of log.findings) {
      if (severityScore(f.severity) === undefined) continue;
      const existing = freq.get(f.key);
      freq.set(f.key, { label: f.label, count: (existing?.count || 0) + 1 });
    }
  }

  const series = Array.from(freq.entries())
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 4)
    .map(([key, info], idx) => ({
      key,
      label: info.label,
      color: LINE_COLORS[idx % LINE_COLORS.length],
    }));

  if (series.length === 0) return null;

  const recentLogs = logs.slice(-8);
  const w = 640;
  const h = 210;
  const padL = 56;
  const padR = 24;
  const padT = 22;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const xFor = (i: number) =>
    recentLogs.length === 1 ? padL + plotW / 2 : padL + (i / (recentLogs.length - 1)) * plotW;
  const yFor = (score: number) => padT + plotH - (score / 4) * plotH;

  const yLabels = [
    { score: 0, text: 'None' },
    { score: 1, text: 'Low' },
    { score: 2, text: 'Mod' },
    { score: 3, text: 'High' },
    { score: 4, text: 'Sev' },
  ];

  return (
    <section className="mt-5 rounded-[24px] border border-[#E8E3D9] bg-white p-5 sm:p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#556B57]">
            Visual Severity Trend
          </p>
          <h2 className="font-display text-lg font-bold text-[#1C1D1B]">
            Tren Intensitas Temuan Antar Pemeriksaan
          </h2>
        </div>

        <div className="flex flex-wrap gap-3">
          {series.map((s) => (
            <div key={s.key} className="flex items-center gap-1.5 text-xs text-[#5C5E58]">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: s.color }}
              />
              <span>{s.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="w-full max-w-full overflow-x-auto">
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full min-w-[440px] h-auto">
          {yLabels.map((yl) => {
            const y = yFor(yl.score);
            return (
              <g key={yl.score}>
                <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="#EFECE4" strokeWidth="1" />
                <text
                  x={padL - 8}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-[#868881] text-[10px] font-mono"
                >
                  {yl.text}
                </text>
              </g>
            );
          })}

          {recentLogs.map((log, i) => {
            const key = log.entryDate ? String(log.entryDate).slice(0, 10) : jakartaDateKey(log.checkedAt);
            const label = new Date(`${key}T00:00:00Z`).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short',
              timeZone: 'UTC',
            });
            return (
              <text
                key={log.id}
                x={xFor(i)}
                y={h - 10}
                textAnchor="middle"
                className="fill-[#868881] text-[10px] font-mono"
              >
                {label}
              </text>
            );
          })}

          {series.map((s) => {
            const pts: Array<{ x: number; y: number }> = [];
            recentLogs.forEach((log, i) => {
              const found = log.findings.find((f) => f.key === s.key);
              const score = severityScore(found?.severity);
              if (score !== undefined) {
                pts.push({ x: xFor(i), y: yFor(score) });
              }
            });

            if (pts.length === 0) return null;
            const pathD = pts
              .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
              .join(' ');

            return (
              <g key={s.key}>
                {pts.length > 1 && (
                  <path
                    d={pathD}
                    fill="none"
                    stroke={s.color}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                {pts.map((p, idx) => (
                  <circle
                    key={idx}
                    cx={p.x}
                    cy={p.y}
                    r="3.8"
                    fill={s.color}
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                ))}
              </g>
            );
          })}
        </svg>
      </div>

      <p className="mt-2 text-[11px] text-[#868881]">
        Menampilkan perubahan intensitas visual terdeteksi per pemeriksaan. Nilai lebih rendah berarti tampilan visual lebih ringan.
      </p>
    </section>
  );
}
