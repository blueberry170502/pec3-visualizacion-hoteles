import { formatLocale } from "d3-format";

// Formato numérico en español: coma decimal y punto de miles.
const es = formatLocale({ decimal: ",", thousands: ".", grouping: [3], currency: ["", " €"] });

export const fmtInt = es.format(",d");
export const fmtPct = (v: number, digits = 1) => es.format(`.${digits}%`)(v).replace("%", " %");
export const fmtPct0 = (v: number) => fmtPct(v, 0);
export const fmtDec = (v: number, digits = 2) => es.format(`.${digits}f`)(v);
export const fmtEurM = (v: number) => `${es.format(".1f")(v / 1e6)} M€`;

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export const fmtMonth = (ym: string) => {
  const [y, m] = ym.split("-");
  return `${MONTHS[Number(m) - 1]} ${y.slice(2)}`;
};
export const fmtDate = (iso: string) => {
  const [y, m, d] = iso.split("-");
  return `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}`;
};
