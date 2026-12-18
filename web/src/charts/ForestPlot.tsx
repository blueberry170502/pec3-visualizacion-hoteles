import { scaleBand, scaleLog } from "d3-scale";
import { useState } from "react";
import { useSize } from "../hooks/useSize";
import type { VariantData } from "../data/types";
import { fmtDec } from "../lib/format";
import { Tooltip, type TipState } from "../components/Tooltip";

/**
 * Odds ratios del modelo logístico (escala logarítmica, IC 95 %).
 * Cobalto = aumenta el riesgo de cancelar; gris = lo reduce.
 */
export function ForestPlot({ d }: { d: VariantData }) {
  const [ref, { width }] = useSize<HTMLDivElement>();
  const [tip, setTip] = useState<TipState | null>(null);
  const rows = [...d.model.odds_ratios].sort((a, b) => b.or - a.or);
  const narrow = width < 560;
  const m = { t: 30, r: 46, b: 36, l: narrow ? 12 : 250 };
  const h = rows.length * (narrow ? 54 : 34) + m.t + m.b;
  const x = scaleLog().domain([0.2, 10]).range([m.l, width - m.r]);
  const y = scaleBand<string>().domain(rows.map((r) => r.term)).range([m.t, h - m.b]).padding(0.4);
  const ticks = narrow ? [0.25, 1, 4] : [0.25, 0.5, 1, 2, 4, 8];
  return (
    <div ref={ref} className="chart" onMouseLeave={() => setTip(null)}>
      {width > 0 && (
        <svg width={width} height={h} role="img" aria-label="Efecto de cada factor sobre la probabilidad de cancelar, manteniendo el resto constante">
          <g className="grid" aria-hidden="true">
            {ticks.map((t) => (
              <g key={t} transform={`translate(${x(t)},0)`}>
                <line y1={m.t - 8} y2={h - m.b} className={t === 1 ? "baseline" : ""} />
                <text y={h - m.b + 16} textAnchor="middle">{t < 1 ? `×${fmtDec(t, 2)}` : `×${t}`}</text>
              </g>
            ))}
            <text x={x(1) - 8} y={m.t - 14} textAnchor="end" className="axis-title">← reduce el riesgo</text>
            <text x={x(1) + 8} y={m.t - 14} className="axis-title">aumenta el riesgo →</text>
          </g>
          {rows.map((r) => {
            const yy = y(r.term)! + y.bandwidth() / 2 + (narrow ? 8 : 0);
            const up = r.lo > 1;
            const down = r.hi < 1;
            return (
              <g key={r.term}
                onMouseMove={() => setTip({ x: x(r.or), y: yy, content: (
                  <>
                    <strong>{r.term}</strong>
                    <span>Multiplica las probabilidades (odds) de cancelar por <b>{fmtDec(r.or, 2)}</b></span>
                    <span>IC 95 %: {fmtDec(r.lo, 2)} – {fmtDec(r.hi, 2)}</span>
                    <span>{r.p < 0.001 ? "p < 0,001" : `p = ${fmtDec(r.p, 3)}`}</span>
                  </>
                ) })}>
                <rect x={0} y={y(r.term)!} width={width} height={y.bandwidth()} fill="transparent" />
                {narrow ? <text x={m.l} y={yy - 13} className="row-label small">{r.term}</text> : <text x={m.l - 12} y={yy} dy="0.32em" textAnchor="end" className="row-label small">{r.term}</text>}
                <line x1={x(r.lo)} x2={x(r.hi)} y1={yy} y2={yy} className="ci" />
                <circle cx={x(r.or)} cy={yy} r={6.5} className={up ? "dot-cancel" : down ? "dot-muted" : "dot-ring"} />
                <text x={x(Math.max(r.hi, r.or)) + 10} y={yy} dy="0.32em" className={`value-label ${up ? "strong" : ""}`}>×{fmtDec(r.or, 1)}</text>
              </g>
            );
          })}
        </svg>
      )}
      <Tooltip tip={tip} width={width} />
    </div>
  );
}
