import { useSize } from "../hooks/useSize";
import { fmtInt, fmtPct } from "../lib/format";

/** Barra segmentada: de dónde vienen las cancelaciones registradas. */
export function CompositionBar({ total, nonref }: { total: number; nonref: number }) {
  const [ref, { width }] = useSize<HTMLDivElement>();
  const share = nonref / total;
  const w1 = Math.max(0, width * share - 1);
  const w2 = Math.max(0, width * (1 - share) - 1);
  return (
    <div ref={ref} className="chart composition">
      {width > 0 && (
        <svg width={width} height={96} role="img" aria-label={`El ${fmtPct(share)} de las cancelaciones son reservas no reembolsables`}>
          <rect x={0} y={34} width={w1} height={30} rx={4} className="mark-cancel" />
          <rect x={w1 + 2} y={34} width={w2} height={30} rx={4} className="mark-cancel-soft" />
          <text x={0} y={22} className="value-label strong">{fmtPct(share, 0)} · bloques no reembolsables</text>
          <text x={width} y={22} textAnchor="end" className="value-label">{fmtPct(1 - share, 0)} · resto de reservas</text>
          <text x={0} y={84} className="row-sub">{fmtInt(nonref)} cancelaciones</text>
          <text x={width} y={84} textAnchor="end" className="row-sub">{fmtInt(total - nonref)} cancelaciones</text>
        </svg>
      )}
    </div>
  );
}
