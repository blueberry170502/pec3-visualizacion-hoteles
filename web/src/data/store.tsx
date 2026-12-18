import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import raw from "./story.json";
import type { Story, Variant, VariantData } from "./types";

export const story = raw as unknown as Story;

interface Ctx { variant: Variant; setVariant: (v: Variant) => void; d: VariantData }
const DataCtx = createContext<Ctx | null>(null);

/** Proveedor global: el interruptor "Registradas / Sin duplicados" cambia toda la historia. */
export function DataProvider({ children }: { children: ReactNode }) {
  const [variant, setVariant] = useState<Variant>("all");
  const value = useMemo(() => ({ variant, setVariant, d: story[variant] }), [variant]);
  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}

export function useData() {
  const c = useContext(DataCtx);
  if (!c) throw new Error("useData fuera de DataProvider");
  return c;
}

export const segLabel = (s: string) => story.meta.segment_labels[s] ?? s;
export const hotelLabel = (h: string) => (h === "City Hotel" ? "Hotel urbano (Lisboa)" : h === "Resort Hotel" ? "Resort (Algarve)" : h);
export const hotelShort = (h: string) => (h === "City Hotel" ? "Urbano" : h === "Resort Hotel" ? "Resort" : h);
