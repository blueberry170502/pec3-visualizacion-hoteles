import { scaleLinear, scaleTime } from "d3-scale";
import { max } from "d3-array";
import { useState } from "react";
import { useSize } from "../hooks/useSize";
import { fmtDate, fmtInt } from "../lib/format";
import { Tooltip, type TipState } from "../components/Tooltip";

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** Cancelaciones diarias de reservas "no reembolsables": picos de bloques cancelados en un solo día. */
export function NonRefTimeline({ daily, top }: { daily: { date: string; n: number }[]; top: { date: string; n: number }[] }) {
  const [ref, { width }] = useSize<HTMLDivElement>();
  const [tip, setTip] = useState<TipState | null>(null);
  const h = width < 520 ? 220 : 280;
  const m = { t: 28, r: 12, b: 28, l: 44 };
  const parse = (s: string) => new Date(`${s}T00:00:00`);
  const x = scaleTime().domain([new Date(2014, 10, 1), new Date(2017, 8, 30)]).range([m.l, width - m.r]);
  const y = scaleLinear().domain([0, max(daily, (d) => d.n) ?? 1]).nice().range([h - m.b, m.t]);
  const topSet = new Set(top.slice(0, 3).map((t) => t.date));
  const years = [2015, 2016, 2017];
  return (
    <div ref={ref} className="chart" onMouseLeave={() => setTip(null)}>
      {width > 0 && (
        <svg width={width} height={h} role="img" aria-label="Cancelaciones diarias de reservas no reembolsables">
          <g className="grid" aria-hidden="true">
            {y.ticks(4).map((t) => (
              <g key={t} transform={`translate(0,${y(t)})`}>
                <line x1={m.l} x2={width - m.r} className={t === 0 ? "baseline" : ""} />
                <text x={m.l - 6} dy="0.32em" textAnchor="end">{fmtInt(t)}</text>
              </g>
            ))}
            {years.map((yr) => (
              <text key={yr} x={x(new Date(yr, 0, 1))} y={h - 8} textAnchor="middle">{yr}</text>
            ))}
          </g>
          {daily.map((p) => {
            const xx = x(parse(p.date));
            const isTop = topSet.has(p.date);
            return (
              <g key={p.date}
                onMouseMove={() => setTip({ x: xx, y: y(p.n), content: (
                  <><strong>{fmtDate(p.date)}</strong><span>{fmtInt(p.n)} reservas no reembolsables canceladas ese día</span></>
                ) })}>
                <rect x={xx - 4} y={m.t} width={8} height={h - m.t - m.b} fill="transparent" />
                <line x1={xx} x2={xx} y1={y(0)} y2={y(p.n)} className={isTop ? "spike strong" : "spike"} />
              </g>
            );
          })}
          {top.slice(0, 1).map((t) => {
            const xx = x(parse(t.date));
            const [yy, mm, dd] = t.date.split("-");
            return (
              <text key={t.date} x={xx + 8} y={y(t.n) + 4} className="annot">
                {Number(dd)} {MONTHS[Number(mm) - 1]} {yy}: {fmtInt(t.n)} en un día
              </text>
            );
          })}
        </svg>
      )}
      <Tooltip tip={tip} width={width} />
    </div>
  );
}
