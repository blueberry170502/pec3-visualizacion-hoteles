import { useData, story } from "../data/store";
import { fmtInt, fmtPct, fmtPct0, fmtEurM } from "../lib/format";

/** Cierre: llamada a la acción, límites y método. */
export function Conclusion() {
  const { d, variant } = useData();
  const f = d.fragile;
  return (
    <section id="propuesta" className="conclusion" aria-labelledby="propuesta-t">
      <header className="chapter-head">
        <p className="chapter-num" aria-hidden="true">8</p>
        <div>
          <p className="chapter-kicker">Propuesta</p>
          <h2 id="propuesta-t">No todas las reservas merecen la misma confianza</h2>
        </div>
      </header>
      <p className="big-idea">
        En el momento de la reserva, los hoteles ya tienen los datos para saber qué reservas tienen más papeletas de no llegar: las que entran por una agencia online, con
        meses de antelación y sin ninguna petición. Pedir un compromiso solo a ese {fmtPct0(f.share_bookings)} de reservas, que concentra
        el {fmtPct0(f.share_cancellations)} de las cancelaciones, puede proteger los ingresos sin penalizar al cliente que sí va a venir.
      </p>
      <div className="actions">
        <article>
          <h3>Pedir compromiso donde hay riesgo</h3>
          <p>Prepago parcial o confirmación activa a los 30 días de la llegada, solo para el perfil frágil ({fmtInt(f.n)} reservas, {fmtPct0(f.rate)} de cancelación).</p>
        </article>
        <article>
          <h3>Calibrar la sobreventa por segmento</h3>
          <p>Usar la tasa de cada celda del mapa de riesgo en lugar de una media única, y reservar margen para el {fmtPct0(d.cancel_timing.share_last_7)} que cancela en la última semana.</p>
        </article>
        <article>
          <h3>Auditar los cupos de grupo</h3>
          <p>Revisar cómo se registran los bloques «no reembolsables» ({fmtPct0(d.nonref.share_of_all_cancellations)} de las cancelaciones registradas): distorsionan cualquier indicador de cancelación.</p>
        </article>
        <article>
          <h3>Probar antes de generalizar</h3>
          <p>Invitar a hacer peticiones después de reservar puede reflejar compromiso, no crearlo. Conviene validarlo con una prueba A/B antes de aplicarlo.</p>
        </article>
      </div>

      <div className="fine">
        <div>
          <h3>Qué no dicen estos datos</h3>
          <ul>
            <li>Son dos hoteles concretos entre 2015 y 2017; no representan el sector ni el mercado actual.</li>
            <li>No hay identificador de reserva. {fmtInt(story.meta.raw_exact_duplicates)} filas son idénticas a otra; el interruptor «Sin duplicados» recalcula toda la historia sin ellas{variant === "dedup" ? " (vista actual)" : ""} y las conclusiones se mantienen.</li>
            <li>No sabemos la política de cancelación de cada reserva ni si una petición se hizo al reservar o más tarde.</li>
            <li>Los importes usan la tarifa media diaria registrada por noches reservadas ({fmtEurM(d.overview.revenue_canceled)} en reservas canceladas); no son ingresos contables.</li>
            <li>Las relaciones son asociaciones, no efectos causales demostrados.</li>
          </ul>
        </div>
        <div>
          <h3>Método</h3>
          <p>
            Limpieza idéntica a la del script R de la asignatura: se eliminan grupos de 5 o más adultos, tarifas ≤ 0 o ≥ 1.000 €, estancias de 0 noches
            y reservas sin huéspedes ({fmtInt(story.meta.raw_rows)} → {fmtInt(story.meta.clean_rows)} reservas). Las tasas con menos
            de {story.meta.min_n} reservas se marcan como poco fiables. Tasa de cancelación con todos los registros: {fmtPct(d.overview.cancel_rate)}.
          </p>
          <p>Datos: {story.meta.source}</p>
        </div>
      </div>
    </section>
  );
}
