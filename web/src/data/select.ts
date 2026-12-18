import type { RateRow, VariantData } from "./types";

/** Busca una fila por igualdad de claves. */
export function pick<T extends RateRow>(rows: T[], where: Record<string, string | number>): T | undefined {
  return rows.find((r) => Object.entries(where).every(([k, v]) => String(r[k]) === String(v)));
}

/** Pares (sin petición, con petición) por tramo de antelación para el gráfico de pesas. */
export function requestPairs(d: VariantData, leadLabels: string[]) {
  return leadLabels.map((lb) => {
    const none = pick(d.requests_by_lead, { lead_bucket: lb, has_request: 0 });
    const some = pick(d.requests_by_lead, { lead_bucket: lb, has_request: 1 });
    return { lead: lb, none, some };
  });
}

/** Serie mensual para un hotel: canceladas y mantenidas. */
export function monthlySeries(d: VariantData, hotel: string) {
  return d.monthly
    .filter((r) => r.hotel === hotel)
    .map((r) => ({ month: String(r.month), canceled: r.canceled, kept: r.n - r.canceled, n: r.n, rate: r.rate }))
    .sort((a, b) => a.month.localeCompare(b.month));
}

/** Celda del mapa de riesgo. */
export function heatCell(d: VariantData, hotel: string, req: string, seg: string, lead: string) {
  return d.heatmap.find((c) => c.hotel === hotel && c.req === req && c.seg === seg && c.lead_bucket === lead);
}
