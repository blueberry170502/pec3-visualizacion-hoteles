import type { ReactNode } from "react";
import { useActiveStep } from "../hooks/useActiveStep";
import { useMedia } from "../hooks/useMedia";

interface Props {
  id: string;
  index: number;
  kicker: string;
  title: string;
  steps: ReactNode[];
  graphic: (active: number) => ReactNode;
  /** Pasos tras los que se muestra el gráfico en móvil (por defecto, todos). */
  mobileGraphicAt?: number[];
}

/** Capítulo con gráfico fijo (sticky) y pasos de texto que lo van modificando. */
export function Scrolly({ id, index, kicker, title, steps, graphic, mobileGraphicAt }: Props) {
  const [ref, active] = useActiveStep(steps.length);
  // En pantallas estrechas el gráfico fijo quedaría tapado por el texto:
  // se muestra cada paso seguido de su propio estado del gráfico.
  const narrow = useMedia("(max-width: 900px)");
  return (
    <section id={id} className="chapter" aria-labelledby={`${id}-t`}>
      <header className="chapter-head">
        <p className="chapter-num" aria-hidden="true">{index}</p>
        <div>
          <p className="chapter-kicker">{kicker}</p>
          <h2 id={`${id}-t`}>{title}</h2>
        </div>
      </header>
      {narrow ? (
        <div className="stack">
          {steps.map((s, i) => (
            <div key={i} className="stack-step">
              <div className="step-card">{s}</div>
              {(mobileGraphicAt ?? steps.map((_, k) => k)).includes(i) && graphic(i)}
            </div>
          ))}
        </div>
      ) : (
        <div className="scrolly" ref={ref}>
          <div className="graphic">{graphic(active)}</div>
          <div className="steps">
            {steps.map((s, i) => (
              <div key={i} data-step={i} className={`step ${i === active ? "is-active" : ""}`}>
                <div className="step-card">{s}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

