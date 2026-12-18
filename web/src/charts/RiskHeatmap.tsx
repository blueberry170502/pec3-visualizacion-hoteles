import { scaleBand, scaleSequential } from "d3-scale";
import { interpolateRgbBasis } from "d3-interpolate";
import { useState } from "react";
import { useSize } from "../hooks/useSize";
import type { VariantData } from "../data/types";
import { heatCell } from "../data/select";
import { fmtInt, fmtPct, fmtPct0 } from "../lib/format";
import { Tooltip, type TipState } from "../components/Tooltip";
import { segLabel, story } from "../data/store";

// Rampa secuencial de un solo tono (azul claro -> cobalto oscuro).
const RAMP = ["#e6edfb", "#b6c9f2", "#7d9fe6", "#4570d4", "#1f4fbf", "#123383"];
export const heatColor = scaleSequential(interpolateRgbBasis(RAMP)).domain([0, 0.8]);

/** Mapa de riesgo: canal × antelación. Las celdas con menos de 100 reservas se marcan con trama. */
export function RiskHeatmap({ d, hotel, req, highlightFragile }: { d: VariantData; hotel: string; req: string; highlightFragile: boolean }) {
  const [ref, { width }] = useSize<HTMLDivElement>();
  const [tip, setTip] = useState<TipState | null>(null);
  const segs = story.meta.segments;
  const leads = story.meta.lead_labels;
  const narrow = width < 560;
  const m = { t: 34, r: 6, b: 12, l: narrow ? 78 : 200 };
  const cellH = narrow ? 44 : 52;
  const h = segs.length * cellH + m.t + m.b;
  const x = scaleBand<string>().domain(leads).range([m.l, width - m.r]).paddingInner(0.06);
  const y = scaleBand<string>().domain(segs).range([m.t, h - m.b]).paddingInner(0.08);
  const fragile = (s: string, l: string) => highlightFragile && s === "Online TA" && ["91–180", "181–365", ">365"].includes(l);
  const short = (s: string) => (narrow ? segLabel(s).replace("Agencia / turoperador offline", "Ag. offline").replace("Agencia online", "Ag. online") : segLabel(s));
  return (
    <div ref={ref} className="chart" onMouseLeave={() => setTip(null)}>
      {width > 0 && (
        <svg width={width} height={h} role="img" aria-label="Mapa de riesgo de cancelación por canal y antelación">
          <defs>
            <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="6" className="hatch-line" />
            </pattern>
          </defs>
          {!narrow && <text x={m.l - 10} y={m.t - 12} textAnchor="end" className="axis-title">Canal ↓ · Antelación →</text>}
          {leads.map((l) => (
            <text key={l} x={x(l)! + x.bandwidth() / 2} y={m.t - 12} textAnchor="middle" className={`axis-label ${narrow ? "tiny" : ""}`}>{l}</text>
          ))}
          {segs.map((s) => (
            <text key={s} x={m.l - 10} y={y(s)! + y.bandwidth() / 2} dy="0.32em" textAnchor="end" className="row-label small">{short(s)}</text>
          ))}
          {segs.flatMap((s) => leads.map((l) => {
            const c = heatCell(d, hotel, req, s, l);
            const small = !c || c.n < story.meta.min_n;
            const cx = x(l)!, cy = y(s)!;
            const fill = small ? "url(#hatch)" : heatColor(c!.rate);
            const dark = !small && c!.rate > 0.42;
            return (
              <g key={`${s}-${l}`}
                onMouseMove={() => setTip({ x: cx + x.bandwidth() / 2, y: cy + y.bandwidth() / 2, content: c ? (
                  <>
                    <strong>{segLabel(s)} · {l} días</strong>
                    <span>Cancelación: <b>{fmtPct(c.rate)}</b></span>
                    <span>{fmtInt(c.canceled)} de {fmtInt(c.n)} reservas</span>
                    {small && <span>Menos de {story.meta.min_n} reservas: tasa poco fiable</span>}
                  </>
                ) : <><strong>{segLabel(s)} · {l} días</strong><span>Sin reservas con estos filtros</span></> })}>
                <rect x={cx} y={cy} width={x.bandwidth()} height={y.bandwidth()} rx={4} fill={fill} className={`cell ${fragile(s, l) ? "fragile" : ""}`} />
                {c && (
                  <text x={cx + x.bandwidth() / 2} y={cy + y.bandwidth() / 2} dy="0.32em" textAnchor="middle" className={`cell-label ${narrow ? "tiny" : ""} ${dark ? "on-dark" : ""} ${small ? "faint" : ""}`}>
                    {small ? "n<100" : fmtPct0(c.rate)}
                  </text>
                )}
              </g>
            );
          }))}
        </svg>
      )}
      <Tooltip tip={tip} width={width} />
    </div>
  );
}

export function HeatLegend() {
  const stops = [0, 0.2, 0.4, 0.6, 0.8];
  return (
    <div className="heat-legend" aria-hidden="true">
      <span>Tasa de cancelación</span>
      <div className="heat-ramp" style={{ background: `linear-gradient(90deg, ${RAMP.join(",")})` }} />
      <div className="heat-ticks">{stops.map((s) => <span key={s}>{Math.round(s * 100)} %</span>)}</div>
      <span className="hatch-key" /> <span>menos de 100 reservas</span>
    </div>
  );
}
