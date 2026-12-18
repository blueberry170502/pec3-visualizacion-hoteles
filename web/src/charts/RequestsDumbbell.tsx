import { scaleBand, scaleLinear } from "d3-scale";
import { useState } from "react";
import { useSize } from "../hooks/useSize";
import type { VariantData } from "../data/types";
import { requestPairs } from "../data/select";
import { fmtInt, fmtPct } from "../lib/format";
import { Tooltip, type TipState } from "../components/Tooltip";

/** Gráfico de pesas: tasa de cancelación sin peticiones vs. con alguna petición, en cada tramo de antelación. */
export function RequestsDumbbell({ d, leadLabels, showGap }: { d: VariantData; leadLabels: string[]; showGap: boolean }) {
  const [ref, { width }] = useSize<HTMLDivElement>();
  const [tip, setTip] = useState<TipState | null>(null);
  const rows = requestPairs(d, leadLabels);
  const m = { t: 34, r: 24, b: 30, l: 84 };
  const h = rows.length * 46 + m.t + m.b;
  const x = scaleLinear().domain([0, 0.8]).range([m.l, width - m.r]);
  const y = scaleBand<string>().domain(leadLabels).range([m.t, h - m.b]).padding(0.3);
  return (
    <div ref={ref} className="chart" onMouseLeave={() => setTip(null)}>
      {width > 0 && (
        <svg width={width} height={h} role="img" aria-label="Cancelación con y sin peticiones especiales por tramo de antelación">
          <g className="grid" aria-hidden="true">
            {[0, 0.2, 0.4, 0.6, 0.8].map((t) => (
              <g key={t} transform={`translate(${x(t)},0)`}>
                <line y1={m.t - 6} y2={h - m.b} className={t === 0 ? "baseline" : ""} />
                <text y={h - 10} textAnchor="middle">{Math.round(t * 100)} %</text>
              </g>
            ))}
            <text x={m.l - 12} y={m.t - 14} textAnchor="end" className="axis-title">Antelación (días)</text>
          </g>
          {rows.map((r) => {
            if (!r.none || !r.some) return null;
            const yy = y(r.lead)! + y.bandwidth() / 2;
            const gap = r.none.rate - r.some.rate;
            return (
              <g key={r.lead}
                onMouseMove={() => setTip({ x: x(r.none!.rate), y: yy, content: (
                  <>
                    <strong>{r.lead} días de antelación</strong>
                    <span><i className="sw sw-cancel" /> Sin peticiones: <b>{fmtPct(r.none!.rate)}</b> <em>({fmtInt(r.none!.n)})</em></span>
                    <span><i className="sw sw-ring" /> Con alguna petición: <b>{fmtPct(r.some!.rate)}</b> <em>({fmtInt(r.some!.n)})</em></span>
                    <span>Diferencia: {Math.round(gap * 100)} puntos</span>
                  </>
                ) })}>
                <rect x={m.l} y={y(r.lead)!} width={Math.max(0, width - m.l - m.r)} height={y.bandwidth()} fill="transparent" />
                <text x={m.l - 12} y={yy} dy="0.32em" textAnchor="end" className="row-label">{r.lead}</text>
                <line x1={x(r.some.rate)} x2={x(r.none.rate)} y1={yy} y2={yy} className={showGap ? "dumbbell-bar on" : "dumbbell-bar"} />
                <circle cx={x(r.some.rate)} cy={yy} r={7} className="dot-ring" />
                <circle cx={x(r.none.rate)} cy={yy} r={7} className="dot-cancel" />
                {showGap && (
                  <text x={(x(r.none.rate) + x(r.some.rate)) / 2} y={yy - 11} textAnchor="middle" className="gap-label">−{Math.round(gap * 100)} pp</text>
                )}
                {r.lead === leadLabels[3] && (
                  <>
                    <text x={x(r.none.rate) + 12} y={yy} dy="0.32em" className="end-label strong">sin peticiones</text>
                    <text x={x(r.some.rate) - 12} y={yy} dy="0.32em" textAnchor="end" className="end-label">con alguna</text>
                  </>
                )}
              </g>
            );
          })}
        </svg>
      )}
      <Tooltip tip={tip} width={width} />
    </div>
  );
}
