import { useData } from "../data/store";
import { useActiveSection } from "../hooks/useActiveStep";
import { Segmented } from "./ChartFrame";
import type { Variant } from "../data/types";

export const CHAPTERS = [
  { id: "contexto", label: "Contexto" },
  { id: "anomalia", label: "La anomalía" },
  { id: "antelacion", label: "Antelación" },
  { id: "compromiso", label: "Compromiso" },
  { id: "modelo", label: "Todo a la vez" },
  { id: "riesgo", label: "Mapa de riesgo" },
  { id: "cuando", label: "Cuándo" },
  { id: "propuesta", label: "Propuesta" },
];
const IDS = CHAPTERS.map((c) => c.id);

/** Barra superior: progreso por capítulos e interruptor global de datos. */
export function Header() {
  const { variant, setVariant } = useData();
  const active = useActiveSection(IDS);
  const idx = IDS.indexOf(active);
  return (
    <div className="topbar">
      <a className="brand" href="#inicio">La habitación vacía</a>
      <nav aria-label="Capítulos" className="progress">
        {CHAPTERS.map((c, i) => (
          <a key={c.id} href={`#${c.id}`} className={i === idx ? "on" : i < idx ? "done" : ""} aria-current={i === idx ? "step" : undefined}>
            <span className="pip" /> <span className="pip-label">{c.label}</span>
          </a>
        ))}
      </nav>
      <Segmented<Variant>
        label="Datos"
        value={variant}
        onChange={setVariant}
        options={[{ value: "all", label: "Registradas" }, { value: "dedup", label: "Sin duplicados" }]}
      />
    </div>
  );
}
