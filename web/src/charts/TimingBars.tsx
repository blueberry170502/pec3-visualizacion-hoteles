import { scaleBand, scaleLinear } from "d3-scale";
import { useState } from "react";
import { useSize } from "../hooks/useSize";
import type { VariantData } from "../data/types";
import { fmtInt, fmtPct, fmtPct0 } from "../lib/format";
import { Tooltip, type TipState } from "../components/Tooltip";
import { barPath, YGridPct } from "./common";

/** ¿Cuántos días antes de la llegada se produce la cancelación? */
export function TimingBars({ d, highlight }: { d: VariantData; highlight: string[] }) {
  const [ref, { width }] = useSize<HTMLDivElement>();
  const [tip, setTip] = useState<TipState | null>(null);
  const bins = d.cancel_timing.bins;
  const h = width < 520 ? 260 : 320;
  const m = { t: 24, r: 8, b: 46, l: 44 };
  const x = scaleBand<string>().domain(bins.map((b) => b.bin)).range([m.l, width - m.r]).padding(0.22);
  const y = scaleLinear().domain([0, 0.3]).range([h - m.b, m.t]);
  return (
    <div ref={ref} className="chart" onMouseLeave={() => setTip(null)}>
      {width > 0 && (
        <svg width={width} height={h} role="img" aria-label="Distribución de las cancelaciones según los días que faltaban para la llegada">
          <YGridPct y={y} width={width - m.r} left={m.l} ticks={3} />
          {bins.map((b) => {
            const on = highlight.includes(b.bin);
            const bx = x(b.bin)!;
            return (
              <g key={b.bin} onMouseMove={() => setTip({ x: bx + x.bandwidth() / 2, y: y(b.share), content: (
                <><strong>Cancelada {b.bin} días antes de llegar</strong><span>{fmtInt(b.n)} cancelaciones · {fmtPct(b.share)} del total</span></>
              ) })}>
                <rect x={bx} y={m.t} width={x.bandwidth()} height={h - m.t - m.b} fill="transparent" />
                <path d={barPath(bx, y(b.share), x.bandwidth(), y(0) - y(b.share))} className={on ? "mark-cancel" : "mark-muted"} />
                <text x={bx + x.bandwidth() / 2} y={y(b.share) - 6} textAnchor="middle" className={`value-label small ${on ? "strong" : ""}`}>{fmtPct0(b.share)}</text>
                <text x={bx + x.bandwidth() / 2} y={h - m.b + 16} textAnchor="middle" className={`axis-label ${width < 520 ? "tiny" : ""}`}>{b.bin}</text>
              </g>
            );
          })}
          <text x={(m.l + width - m.r) / 2} y={h - 6} textAnchor="middle" className="axis-title">Días que faltaban para la llegada cuando se canceló</text>
        </svg>
      )}
      <Tooltip tip={tip} width={width} />
    </div>
  );
}
