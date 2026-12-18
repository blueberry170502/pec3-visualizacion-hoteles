import { scaleLinear } from "d3-scale";
import { line, curveMonotoneX } from "d3-shape";
import { useState } from "react";
import { useSize } from "../hooks/useSize";
import type { VariantData } from "../data/types";
import { fmtInt, fmtPct } from "../lib/format";
import { Tooltip, type TipState } from "../components/Tooltip";
import { YGridPct } from "./common";
import { segLabel } from "../data/store";

export const LEAD_SERIES = ["Online TA", "Offline TA/TO", "Groups", "Direct", "Corporate"];

type Row = VariantData["lead_line"][number];

/**
 * Tasa de cancelación según días de antelación (tramos de 30 días), por canal.
 * Énfasis: la serie destacada en cobalto, el resto en gris con etiqueta directa.
 */
export function LeadLines({ d, focus, showChannels, hidden }: {
  d: VariantData; focus: string[]; showChannels: boolean; hidden: Set<string>;
}) {
  const [ref, { width }] = useSize<HTMLDivElement>();
  const [tip, setTip] = useState<TipState | null>(null);
  const [hoverMid, setHoverMid] = useState<number | null>(null);
  const narrow = width < 560;
  const h = narrow ? 300 : 380;
  const m = { t: 16, r: narrow ? 92 : 150, b: 40, l: 44 };
  const x = scaleLinear().domain([0, 410]).range([m.l, width - m.r]);
  const y = scaleLinear().domain([0, 1]).range([h - m.b, m.t]);
  const series = (showChannels ? LEAD_SERIES : ["Todos"]).filter((s) => !hidden.has(s));
  const bySeg = (s: string) => d.lead_line.filter((r) => r.seg === s).sort((a, b) => a.mid - b.mid);
  const path = line<Row>().x((r) => x(r.mid)).y((r) => y(r.rate)).curve(curveMonotoneX);
  const mids = Array.from(new Set(d.lead_line.map((r) => r.mid))).sort((a, b) => a - b);
  const isFocus = (s: string) => focus.includes(s) || (!showChannels && s === "Todos");
  // La primera serie del foco va en cobalto; las demás del foco, en tinta (referencia).
  const cls = (s: string) => (!isFocus(s) ? "" : s === focus[0] || !showChannels ? "focus" : "ref");

  // Colocación de etiquetas finales evitando solapes (relajación simple).
  const ends = series.map((s) => { const rows = bySeg(s); const last = rows[rows.length - 1]; return { s, y: last ? y(last.rate) : 0, x: last ? x(last.mid) : 0 }; })
    .sort((a, b) => a.y - b.y);
  for (let k = 0; k < 20; k++) for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 15) { ends[i].y += 1; ends[i - 1].y -= 1; }

  const onMove = (e: React.MouseEvent<SVGRectElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left + m.l;
    const v = x.invert(px);
    const nearest = mids.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a), mids[0]);
    setHoverMid(nearest);
    const rows = series.map((s) => d.lead_line.find((r) => r.seg === s && r.mid === nearest)).filter(Boolean) as Row[];
    if (!rows.length) return setTip(null);
    setTip({ x: x(nearest), y: y(Math.max(...rows.map((r) => r.rate))), content: (
      <>
        <strong>{rows[0].lead_line === ">360" ? "Más de 360 días" : `${rows[0].lead_line} días de antelación`}</strong>
        {rows.sort((a, b) => b.rate - a.rate).map((r) => (
          <span key={r.seg}><i className={`sw ${cls(r.seg) === "focus" ? "sw-cancel" : cls(r.seg) === "ref" ? "sw-ink" : "sw-muted"}`} /> {r.seg === "Todos" ? "Todas las reservas" : segLabel(r.seg)}: <b>{fmtPct(r.rate)}</b> <em>({fmtInt(r.n)})</em></span>
        ))}
      </>
    ) });
  };

  return (
    <div ref={ref} className="chart" onMouseLeave={() => { setTip(null); setHoverMid(null); }}>
      {width > 0 && (
        <svg width={width} height={h} role="img" aria-label="Tasa de cancelación según la antelación de la reserva, por canal">
          <YGridPct y={y} width={width - m.r} left={m.l} ticks={4} />
          <g className="grid" aria-hidden="true">
            {(narrow ? [0, 180, 360] : [0, 90, 180, 270, 360]).map((t) => (
              <text key={t} x={x(t)} y={h - m.b + 18} textAnchor="middle">{t}</text>
            ))}
            {!narrow && <text x={x(400)} y={h - m.b + 18} textAnchor="middle">+360</text>}
            <text x={(m.l + width - m.r) / 2} y={h - 4} textAnchor="middle" className="axis-title">Días entre la reserva y la llegada</text>
          </g>
          {hoverMid !== null && <line className="crosshair" x1={x(hoverMid)} x2={x(hoverMid)} y1={m.t} y2={h - m.b} />}
          {[...series].sort((a, b) => Number(isFocus(a)) - Number(isFocus(b))).map((s) => {
            const rows = bySeg(s);
            const f = isFocus(s);
            return (
              <g key={s} className={`series ${cls(s)}`}>
                <path d={path(rows) ?? ""} className="line" />
                {rows.map((r) => (
                  <circle key={r.mid} cx={x(r.mid)} cy={y(r.rate)} r={hoverMid === r.mid ? 5 : f ? 3.2 : 2.4} className="dot" />
                ))}
              </g>
            );
          })}
          {ends.map((e) => (
            <text key={e.s} x={e.x + 8} y={e.y} dy="0.32em" className={`end-label ${isFocus(e.s) ? "strong" : ""}`}>
              {e.s === "Todos" ? "Todas" : narrow ? segLabel(e.s).replace("Agencia / turoperador offline", "Ag. offline").replace("Agencia online", "Ag. online") : segLabel(e.s).replace("Agencia / turoperador offline", "Agencia offline")}
            </text>
          ))}
          <rect x={m.l} y={m.t} width={Math.max(0, width - m.r - m.l)} height={h - m.t - m.b} fill="transparent" onMouseMove={onMove} />
        </svg>
      )}
      <Tooltip tip={tip} width={width} />
    </div>
  );
}
