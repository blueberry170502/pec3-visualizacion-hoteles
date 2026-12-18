import type { ScaleLinear } from "d3-scale";
import { fmtPct0 } from "../lib/format";

/** Rejilla horizontal recesiva + etiquetas del eje Y en porcentaje. */
export function YGridPct({ y, width, ticks = 5, left = 0 }: { y: ScaleLinear<number, number>; width: number; ticks?: number; left?: number }) {
  return (
    <g className="grid" aria-hidden="true">
      {y.ticks(ticks).map((t) => (
        <g key={t} transform={`translate(0,${y(t)})`}>
          <line x1={left} x2={width} className={t === 0 ? "baseline" : ""} />
          <text x={left - 8} dy="0.32em" textAnchor="end">{fmtPct0(t)}</text>
        </g>
      ))}
    </g>
  );
}

/** Ruta de barra con las esquinas de datos redondeadas (4px) y anclada a la base. */
export function barPath(x: number, y: number, w: number, h: number, r = 4, horizontal = false) {
  if (h <= 0 || w <= 0) return "";
  if (horizontal) {
    const rr = Math.min(r, w, h / 2);
    return `M${x},${y} H${x + w - rr} Q${x + w},${y} ${x + w},${y + rr} V${y + h - rr} Q${x + w},${y + h} ${x + w - rr},${y + h} H${x} Z`;
  }
  const rr = Math.min(r, h, w / 2);
  return `M${x},${y + h} V${y + rr} Q${x},${y} ${x + rr},${y} H${x + w - rr} Q${x + w},${y} ${x + w},${y + rr} V${y + h} Z`;
}
