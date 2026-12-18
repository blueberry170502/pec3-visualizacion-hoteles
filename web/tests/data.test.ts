import { describe, expect, it } from "vitest";
import raw from "../src/data/story.json";
import type { Story, VariantData } from "../src/data/types";
import { heatCell, monthlySeries, requestPairs } from "../src/data/select";

const story = raw as unknown as Story;
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const close = (a: number, b: number, tol = 1e-3) => expect(Math.abs(a - b)).toBeLessThan(tol);

describe("metadatos y limpieza", () => {
  it("reproduce las dimensiones del script R", () => {
    expect(story.meta.raw_rows).toBe(119390);
    expect(story.meta.raw_cols).toBe(32);
    expect(story.meta.clean_rows).toBe(117395);
    expect(story.meta.dedup_rows).toBeLessThan(story.meta.clean_rows);
  });
});

for (const v of ["all", "dedup"] as const) {
  const d: VariantData = story[v];
  describe(`coherencia interna (${v})`, () => {
    it("las tasas son canceladas / reservas", () => {
      const tables = [d.deposit, d.segment, d.requests, d.repeated, d.lead_bucket_all, d.monthly, d.heatmap, d.lead_line, d.requests_by_lead];
      for (const t of tables) for (const r of t) close(r.rate, r.canceled / r.n, 6e-5);
    });
    it("los totales cuadran entre tablas", () => {
      expect(sum(d.overview.by_hotel.map((r) => r.n))).toBe(d.overview.bookings);
      expect(sum(d.overview.by_hotel.map((r) => r.canceled))).toBe(d.overview.canceled);
      expect(sum(d.monthly.map((r) => r.n))).toBe(d.overview.bookings);
      expect(sum(d.deposit.map((r) => r.n))).toBe(d.overview.bookings);
      const nonDeposit = d.deposit.filter((r) => r.deposit_type !== "Non Refund");
      expect(sum(nonDeposit.map((r) => r.n))).toBe(d.risk_base.n);
      expect(sum(d.requests.map((r) => r.n))).toBe(d.risk_base.n);
      expect(sum(d.lead_bucket_all.map((r) => r.n))).toBe(d.risk_base.n);
    });
    it("el mapa de riesgo: Todas = Ninguna + Alguna, y Ambos = Urbano + Resort", () => {
      for (const s of story.meta.segments) for (const l of story.meta.lead_labels) {
        const all = heatCell(d, "Todos", "Todas", s, l);
        const n0 = heatCell(d, "Todos", "0", s, l)?.n ?? 0;
        const n1 = heatCell(d, "Todos", "1+", s, l)?.n ?? 0;
        const city = heatCell(d, "City Hotel", "Todas", s, l)?.n ?? 0;
        const res = heatCell(d, "Resort Hotel", "Todas", s, l)?.n ?? 0;
        expect(all?.n ?? 0).toBe(n0 + n1);
        expect(all?.n ?? 0).toBe(city + res);
      }
    });
    it("proporciones dentro de [0, 1] y distribución temporal suma 1", () => {
      close(sum(d.cancel_timing.bins.map((b) => b.share)), 1, 2e-3);
      for (const k of ["share_bookings", "rate", "share_cancellations", "share_revenue_canceled"] as const) {
        expect(d.fragile[k]).toBeGreaterThan(0);
        expect(d.fragile[k]).toBeLessThan(1);
      }
    });
    it("selectores devuelven series completas", () => {
      expect(monthlySeries(d, "City Hotel")).toHaveLength(26);
      expect(requestPairs(d, story.meta.lead_labels).every((p) => p.none && p.some)).toBe(true);
    });
    it("intervalos de confianza contienen la estimación", () => {
      for (const o of d.model.odds_ratios) { expect(o.lo).toBeLessThanOrEqual(o.or); expect(o.hi).toBeGreaterThanOrEqual(o.or); }
    });
  });
}

describe("robustez: los hallazgos se mantienen sin duplicados", () => {
  const term = (v: "all" | "dedup", t: string) => story[v].model.odds_ratios.find((o) => o.term.startsWith(t))!;
  it("agencia online y antelación aumentan el riesgo en ambas variantes", () => {
    for (const v of ["all", "dedup"] as const) {
      expect(term(v, "Agencia online").lo).toBeGreaterThan(1);
      expect(term(v, "+100 días").lo).toBeGreaterThan(1);
      expect(term(v, "Al menos una").hi).toBeLessThan(1);
    }
  });
  it("el perfil frágil cancela más del doble que la media en ambas variantes", () => {
    for (const v of ["all", "dedup"] as const) expect(story[v].fragile.rate).toBeGreaterThan(2 * story[v].risk_base.rate);
  });
});
