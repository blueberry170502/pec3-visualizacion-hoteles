import { scaleBand, scaleLinear } from "d3-scale";
import { useSize } from "../hooks/useSize";
import type { RateRow } from "../data/types";
import { fmtInt, fmtPct } from "../lib/format";
import { barPath } from "./common";

const LABEL: Record<string, string> = {
  "No Deposit": "Sin depósito",
  "Non Refund": "No reembolsable",
  Refundable: "Reembolsable",
};

/** Tasa de cancelación por tipo de depósito (barras horizontales, etiquetadas). */
export function DepositBars({ rows, highlight }: { rows: RateRow[]; highlight: string }) {
  const [ref, { width }] = useSize<HTMLDivElement>();
  const order = ["No Deposit", "Refundable", "Non Refund"];
  const data = order.map((k) => rows.find((r) => r.deposit_type === k)).filter(Boolean) as RateRow[];
  const labelW = width < 480 ? 112 : 140;
  const m = { t: 8, r: 64, b: 24, l: labelW };
  const h = data.length * 64 + m.t + m.b;
  const x = scaleLinear().domain([0, 1]).range([m.l, Math.max(m.l + 10, width - m.r)]);
  const y = scaleBand<string>().domain(data.map((r) => String(r.deposit_type))).range([m.t, h - m.b]).padding(0.38);
  return (
    <div ref={ref} className="chart">
      {width > 0 && (
        <svg width={width} height={h} role="img" aria-label="Tasa de cancelación por tipo de depósito">
          <g className="grid" aria-hidden="true">
            {[0, 0.25, 0.5, 0.75, 1].map((t) => (
              <g key={t} transform={`translate(${x(t)},0)`}>
                <line y1={m.t} y2={h - m.b} className={t === 0 ? "baseline" : ""} />
                <text y={h - 6} textAnchor="middle">{Math.round(t * 100)} %</text>
              </g>
            ))}
          </g>
          {data.map((r) => {
            const k = String(r.deposit_type);
            const yy = y(k)!;
            const on = k === highlight;
            return (
              <g key={k}>
                <text x={m.l - 10} y={yy + y.bandwidth() / 2 - 6} textAnchor="end" className="row-label">{LABEL[k]}</text>
                <text x={m.l - 10} y={yy + y.bandwidth() / 2 + 10} textAnchor="end" className="row-sub">{fmtInt(r.n)} reservas</text>
                <path d={barPath(x(0), yy, x(r.rate) - x(0), y.bandwidth(), 4, true)} className={on ? "mark-cancel" : "mark-muted"} />
                <text x={x(r.rate) + 6} y={yy + y.bandwidth() / 2} dy="0.32em" className={`value-label ${on ? "strong" : ""}`}>{fmtPct(r.rate)}</text>
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}
