import type { ReactNode } from "react";

export interface TipState { x: number; y: number; content: ReactNode }

/** Tooltip HTML posicionado dentro del contenedor del gráfico; se voltea cerca del borde derecho. */
export function Tooltip({ tip, width }: { tip: TipState | null; width: number }) {
  if (!tip) return null;
  const flip = tip.x > width * 0.6;
  return (
    <div
      className="tooltip"
      role="status"
      style={{ left: tip.x, top: tip.y, transform: `translate(${flip ? "calc(-100% - 14px)" : "14px"}, -50%)` }}
    >
      {tip.content}
    </div>
  );
}
