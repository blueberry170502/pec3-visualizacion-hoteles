import { scaleBand, scaleLinear } from "d3-scale";
import { max } from "d3-array";
import { useState } from "react";
import { useSize } from "../hooks/useSize";
import { monthlySeries } from "../data/select";
import type { VariantData } from "../data/types";
import { fmtInt, fmtMonth, fmtPct } from "../lib/format";
import { Tooltip, type TipState } from "../components/Tooltip";
import { barPath } from "./common";
import { hotelLabel } from "../data/store";

const HOTELS = ["City Hotel", "Resort Hotel"];

/** Llegadas mensuales por hotel: canceladas (cobalto) sobre mantenidas (gris). Volumen o proporción. */
export function MonthlyBars({ d, mode }: { d: VariantData; mode: "abs" | "pct" }) {
  const [ref, { width }] = useSize<HTMLDivElement>();
  const [tip, setTip] = useState<TipState | null>(null);
  const series = HOTELS.map((h) => ({ hotel: h, rows: monthlySeries(d, h) }));
  const months = series[0].rows.map((r) => r.month);
  const panelH = width < 520 ? 130 : 160;
  const m = { t: 22, r: 8, b: 26, l: 44 };
  const x = scaleBand<string>().domain(months).range([m.l, width - m.r]).paddingInner(0.18);
  const yMax = max(series.flatMap((s) => s.rows.map((r) => r.n))) ?? 1;
  const y = scaleLinear().domain([0, mode === "abs" ? yMax : 1]).nice().range([panelH - m.b, m.t]);
  const tickEvery = width < 520 ? 6 : 3;

  return (
    <div ref={ref} className="chart" onMouseLeave={() => setTip(null)}>
      {width > 0 &&
        series.map((s) => (
          <svg key={s.hotel} width={width} height={panelH} role="img" aria-label={`Llegadas mensuales en ${hotelLabel(s.hotel)}`}>
            <text x={m.l} y={13} className="panel-title">{hotelLabel(s.hotel)}</text>
            <g className="grid" aria-hidden="true">
              {y.ticks(3).map((t) => (
                <g key={t} transform={`translate(0,${y(t)})`}>
                  <line x1={m.l} x2={width - m.r} className={t === 0 ? "baseline" : ""} />
                  <text x={m.l - 6} dy="0.32em" textAnchor="end">{mode === "abs" ? fmtInt(t) : `${Math.round(t * 100)} %`}</text>
                </g>
              ))}
            </g>
            {s.rows.map((r, i) => {
              const bx = x(r.month)!;
              const bw = x.bandwidth();
              const total = mode === "abs" ? r.n : 1;
              const keptV = mode === "abs" ? r.kept : r.kept / r.n;
              const yTop = y(total);
              const yKeptTop = y(keptV);
              const gap = 2;
              return (
                <g key={r.month}
                  onMouseMove={(e) => {
                    const box = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
                    const host = ref.current!.getBoundingClientRect();
                    setTip({ x: bx + bw / 2, y: box.top - host.top + yTop, content: (
                      <>
                        <strong>{fmtMonth(r.month)} · {hotelLabel(s.hotel)}</strong>
                        <span>{fmtInt(r.n)} reservas con llegada este mes</span>
                        <span><i className="sw sw-cancel" /> {fmtInt(r.canceled)} canceladas ({fmtPct(r.rate)})</span>
                      </>
                    ) });
                  }}>
                  <rect x={bx - 1} y={m.t} width={bw + 2} height={panelH - m.t - m.b} fill="transparent" />
                  <path d={barPath(bx, yKeptTop, bw, y(0) - yKeptTop, 2)} className="mark-kept" />
                  <rect x={bx} y={yTop} width={bw} height={Math.max(0, yKeptTop - yTop - gap)} rx={Math.min(2, bw / 2)} className="mark-cancel" />
                  {i % tickEvery === 0 && (
                    <text x={bx + bw / 2} y={panelH - 8} textAnchor="middle" className="axis-label">{fmtMonth(r.month)}</text>
                  )}
                </g>
              );
            })}
          </svg>
        ))}
      <Tooltip tip={tip} width={width} />
    </div>
  );
}
