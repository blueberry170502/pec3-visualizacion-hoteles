import { useEffect, useState } from "react";
import { useData } from "../data/store";
import { fmtInt, fmtPct, fmtDate } from "../lib/format";
import { prefersReducedMotion } from "../hooks/useActiveStep";

/** Portada: 100 azulejos; cada azulejo cobalto es una reserva de cada cien que se canceló. */
export function Hero() {
  const { d } = useData();
  const target = Math.round(d.overview.cancel_rate * 100);
  const [lit, setLit] = useState(prefersReducedMotion() ? target : 0);
  useEffect(() => {
    if (prefersReducedMotion()) { setLit(target); return; }
    let i = lit;
    const step = target > i ? 1 : -1;
    const id = window.setInterval(() => {
      if (i === target) return window.clearInterval(id);
      i += step; setLit(i);
    }, 28);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  return (
    <header className="hero" id="inicio">
      <div className="hero-text">
        <p className="hero-kicker">Dos hoteles en Portugal, {fmtDate(d.overview.date_min).replace(/^\d+ /, "")} – {fmtDate(d.overview.date_max).replace(/^\d+ /, "")}</p>
        <h1>La habitación vacía</h1>
        <p className="hero-lede">
          De cada 100 reservas, <strong className="ink-cancel">{target}</strong> nunca llegaron a ocupar su habitación.
          Pero no todas tenían el mismo riesgo: el canal, la antelación y unas pocas señales de compromiso permiten
          anticipar cuáles se perderán.
        </p>
        <p className="hero-meta">
          {fmtInt(d.overview.bookings)} reservas analizadas · {fmtPct(d.overview.cancel_rate)} canceladas
        </p>
        <a className="hero-cta" href="#contexto">Empezar la historia</a>
      </div>
      <div className="waffle" role="img" aria-label={`${target} de cada 100 reservas se cancelaron`}>
        {Array.from({ length: 100 }, (_, i) => (
          <span key={i} className={`tile ${i < lit ? "on" : ""}`} />
        ))}
        <p className="waffle-key"><span className="tile on" /> reserva cancelada <span className="tile" /> reserva que llegó</p>
      </div>
    </header>
  );
}
