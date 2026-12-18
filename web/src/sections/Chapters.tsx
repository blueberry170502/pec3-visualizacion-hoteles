import { useState } from "react";
import { Scrolly } from "../components/Scrolly";
import { ChartFrame, Segmented } from "../components/ChartFrame";
import { useData, story, segLabel, hotelLabel } from "../data/store";
import { pick, monthlySeries } from "../data/select";
import { fmtDate, fmtDec, fmtInt, fmtMonth, fmtPct, fmtPct0 } from "../lib/format";
import { MonthlyBars } from "../charts/MonthlyBars";
import { DepositBars } from "../charts/DepositBars";
import { NonRefTimeline } from "../charts/NonRefTimeline";
import { CompositionBar } from "../charts/CompositionBar";
import { LeadLines, LEAD_SERIES } from "../charts/LeadLines";
import { RequestsDumbbell } from "../charts/RequestsDumbbell";
import { ForestPlot } from "../charts/ForestPlot";
import { RiskHeatmap, HeatLegend } from "../charts/RiskHeatmap";
import { TimingBars } from "../charts/TimingBars";

const SRC = "Fuente: Hotel Booking Demand (Antonio, Almeida y Nunes, 2019). Elaboración propia.";
const pct = (v?: number) => (v === undefined ? "—" : fmtPct(v));

/* ------------------------------------------------------------------ 1 */
export function Context() {
  const { d } = useData();
  const [mode, setMode] = useState<"abs" | "pct" | null>(null);
  const city = pick(d.overview.by_hotel, { hotel: "City Hotel" });
  const resort = pick(d.overview.by_hotel, { hotel: "Resort Hotel" });
  const rows = ["City Hotel", "Resort Hotel"].flatMap((h) => monthlySeries(d, h).map((r) => ({ ...r, hotel: h })));
  return (
    <Scrolly
      id="contexto" index={1} kicker="Contexto" title="Dos hoteles, el mismo agujero"
      steps={[
        <p key="a">
          Los datos recogen las {fmtInt(d.overview.bookings)} reservas con llegada entre el {fmtDate(d.overview.date_min)} y
          el {fmtDate(d.overview.date_max)} en dos hoteles portugueses: uno urbano en Lisboa y un resort en el Algarve.
          Cada columna es un mes y la parte azul son las reservas que se cancelaron.
        </p>,
        <p key="b">
          Vistas en proporción, las cancelaciones no son un accidente puntual: el hotel urbano pierde el <strong>{pct(city?.rate)}</strong> de
          sus reservas y el resort el <strong>{pct(resort?.rate)}</strong>, mes tras mes, también en temporada alta.
        </p>,
        <p key="c">
          En total, son {fmtInt(d.overview.room_nights_canceled)} noches de habitación que se reservaron y no se ocuparon. Si todas las
          reservas tuvieran el mismo riesgo, solo cabría resignarse. Los datos dicen otra cosa.
        </p>,
      ]}
      graphic={(s) => {
        const m = mode ?? (s >= 1 ? "pct" : "abs");
        return (
          <ChartFrame
            title={m === "abs" ? "Reservas por mes de llegada" : "Proporción de reservas canceladas por mes de llegada"}
            controls={<Segmented label="Ver" value={m} onChange={(v) => setMode(v)} options={[{ value: "abs", label: "Volumen" }, { value: "pct", label: "Proporción" }]} />}
            legend={<><span><i className="sw sw-cancel" /> Canceladas</span><span><i className="sw sw-kept" /> Llegaron</span></>}
            note={SRC}
            table={{ caption: "Reservas mensuales por hotel", rows, columns: [
              { key: "m", label: "Mes", render: (r) => fmtMonth(r.month) },
              { key: "h", label: "Hotel", render: (r) => hotelLabel(r.hotel) },
              { key: "n", label: "Reservas", render: (r) => fmtInt(r.n), numeric: true },
              { key: "c", label: "Canceladas", render: (r) => fmtInt(r.canceled), numeric: true },
              { key: "r", label: "Tasa", render: (r) => fmtPct(r.rate), numeric: true },
            ] }}
          >
            <MonthlyBars d={d} mode={m} />
          </ChartFrame>
        );
      }}
    />
  );
}

/* ------------------------------------------------------------------ 2 */
export function Anomaly() {
  const { d, variant } = useData();
  const nr = d.nonref;
  const top = nr.top_dates[0];
  const label: Record<string, string> = { "No Deposit": "Sin depósito", "Non Refund": "No reembolsable", Refundable: "Reembolsable" };
  return (
    <Scrolly
      id="anomalia" index={2} kicker="La anomalía" title="El depósito que no protege"
      steps={[
        <p key="a">
          Lo lógico sería que un depósito no reembolsable frenara las cancelaciones. En los datos pasa justo lo contrario: se cancelaron
          el <strong>{fmtPct(nr.rate)}</strong> de las {fmtInt(nr.n)} reservas «no reembolsables», frente al {pct(pick(d.deposit, { deposit_type: "No Deposit" })?.rate)} de
          las que no exigían depósito.
        </p>,
        <p key="b">
          No parecen clientes individuales. El {fmtPct0(nr.share_prt)} viene de Portugal, el {fmtPct0(nr.share_groups_offline)} de grupos o turoperadores y
          el {fmtPct0(nr.share_city)} va al hotel urbano. Se cancelan en bloque: el {fmtDate(top.date)} desaparecieron <strong>{fmtInt(top.n)}</strong> de golpe.
          Pasa el cursor por los picos para ver cada día.
        </p>,
        <p key="c">
          Estas reservas forman {fmtInt(nr.blocks)} bloques con la misma fecha de reserva y de llegada, y suman
          el <strong>{fmtPct(nr.share_of_all_cancellations)}</strong> de todas las cancelaciones registradas. Parece más una forma de registrar cupos de grupo
          que una decisión de clientes, así que las analizamos aparte. Sin ellas, la tasa base de cancelación baja al <strong>{fmtPct(d.risk_base.rate)}</strong>.
          {variant === "all" && <> Además, el {fmtPct0(story.all.nonref.n ? 1 - story.dedup.nonref.n / story.all.nonref.n : 0)} de estas filas son copias idénticas de otra fila.</>}
        </p>,
      ]}
      graphic={(s) =>
        s === 0 ? (
          <ChartFrame
            title="Tasa de cancelación por tipo de depósito"
            note={SRC}
            table={{ caption: "Cancelación por depósito", rows: d.deposit, columns: [
              { key: "t", label: "Depósito", render: (r) => label[String(r.deposit_type)] },
              { key: "n", label: "Reservas", render: (r) => fmtInt(r.n), numeric: true },
              { key: "r", label: "Tasa", render: (r) => fmtPct(r.rate), numeric: true },
            ] }}
          >
            <DepositBars rows={d.deposit} highlight="Non Refund" />
          </ChartFrame>
        ) : s === 1 ? (
          <ChartFrame
            title="Reservas no reembolsables canceladas cada día"
            note={`${SRC} Cada línea vertical es un día con cancelaciones (fecha de cambio de estado).`}
            table={{ caption: "Días con más cancelaciones no reembolsables", rows: nr.top_dates, columns: [
              { key: "d", label: "Fecha", render: (r) => fmtDate(r.date) },
              { key: "n", label: "Cancelaciones", render: (r) => fmtInt(r.n), numeric: true },
            ] }}
          >
            <NonRefTimeline daily={d.nonref_daily} top={nr.top_dates} />
          </ChartFrame>
        ) : (
          <ChartFrame title="De dónde vienen las cancelaciones registradas" note={SRC}>
            <CompositionBar total={d.overview.canceled} nonref={nr.canceled} />
            <div className="stat-row">
              <div className="stat"><span className="stat-num">{fmtPct(d.overview.cancel_rate)}</span><span className="stat-label">tasa con todos los registros</span></div>
              <div className="stat"><span className="stat-num ink-cancel">{fmtPct(d.risk_base.rate)}</span><span className="stat-label">tasa sin los bloques no reembolsables</span></div>
            </div>
          </ChartFrame>
        )
      }
    />
  );
}

/* ------------------------------------------------------------------ 3 */
export function Lead() {
  const { d } = useData();
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const lb = (k: string) => pick(d.lead_bucket_all, { lead_bucket: k })?.rate;
  const online = d.lead_line.filter((r) => r.seg === "Online TA").sort((a, b) => a.mid - b.mid);
  const direct = d.lead_line.filter((r) => r.seg === "Direct");
  const dMin = Math.min(...direct.map((r) => r.rate));
  const dMax = Math.max(...direct.map((r) => r.rate));
  const oMax = online.reduce((a, b) => (b.rate > a.rate ? b : a), online[0]);
  const toggle = (s: string) => setHidden((h) => { const n = new Set(h); if (n.has(s)) n.delete(s); else n.add(s); return n; });
  return (
    <Scrolly
      id="antelacion" index={3} kicker="Primera señal" title="Reservar pronto, cancelar fácil (sobre todo online)"
      steps={[
        <p key="a">
          Sin los bloques de grupo, la antelación es la señal más clara. Quien reserva con menos de una semana cancela en
          el <strong>{pct(lb("0–7"))}</strong> de los casos; quien lo hace con entre seis meses y un año, en el <strong>{pct(lb("181–365"))}</strong>.
          La mediana de antelación es de {fmtInt(d.lead_median.canceled)} días en las canceladas y de {fmtInt(d.lead_median.kept)} en las que llegaron.
        </p>,
        <p key="b">
          Pero la curva cambia mucho según el canal. En las agencias online sube del <strong>{fmtPct0(online[0].rate)}</strong> (primeros 30 días)
          hasta el <strong>{fmtPct0(oMax.rate)}</strong> ({oMax.lead_line === ">360" ? "más de 360" : oMax.lead_line} días). Las agencias online son
          además el canal más grande: {fmtInt(pick(d.segment, { seg: "Online TA" })?.n ?? 0)} reservas.
        </p>,
        <p key="c">
          En la venta directa la curva es mucho más plana: se queda entre el {fmtPct0(dMin)} y el {fmtPct0(dMax)} en todos los tramos, lejos
          del {fmtPct0(oMax.rate)} online. El riesgo no está tanto en reservar pronto como en reservar pronto a través de una plataforma online. El dataset no indica la política de cancelación de cada reserva,
          así que no podemos atribuirlo a la cancelación gratuita, aunque es la explicación más plausible.
        </p>,
      ]}
      graphic={(s) => (
        <ChartFrame
          title="Tasa de cancelación según la antelación, por canal de venta"
          note={`${SRC} Excluye reservas no reembolsables. Tramos de 30 días; solo se muestran tramos con al menos ${story.meta.min_n} reservas.`}
          legend={s >= 1 ? (
            <div className="chips" role="group" aria-label="Mostrar u ocultar canales">
              {LEAD_SERIES.map((k) => (
                <button key={k} className={`chip ${hidden.has(k) ? "off" : ""} ${(s === 1 && k === "Online TA") || (s === 2 && (k === "Direct" || k === "Online TA")) ? "focus" : ""}`} aria-pressed={!hidden.has(k)} onClick={() => toggle(k)}>
                  <i className={`sw ${(s === 1 && k === "Online TA") || (s === 2 && k === "Direct") ? "sw-cancel" : s === 2 && k === "Online TA" ? "sw-ink" : "sw-muted"}`} /> {segLabel(k)}
                </button>
              ))}
            </div>
          ) : undefined}
          table={{ caption: "Cancelación por canal y antelación", rows: d.lead_line, columns: [
            { key: "s", label: "Canal", render: (r) => (r.seg === "Todos" ? "Todos" : segLabel(r.seg)) },
            { key: "l", label: "Antelación (días)", render: (r) => r.lead_line },
            { key: "n", label: "Reservas", render: (r) => fmtInt(r.n), numeric: true },
            { key: "r", label: "Tasa", render: (r) => fmtPct(r.rate), numeric: true },
          ] }}
        >
          <LeadLines d={d} showChannels={s >= 1} focus={s === 1 ? ["Online TA"] : s === 2 ? ["Direct", "Online TA"] : ["Todos"]} hidden={hidden} />
        </ChartFrame>
      )}
    />
  );
}

/* ------------------------------------------------------------------ 4 */
export function Commitment() {
  const { d } = useData();
  const r0 = pick(d.requests, { has_request: 0 });
  const r1 = pick(d.requests, { has_request: 1 });
  const rep = pick(d.repeated, { is_repeated_guest: 1 });
  const nrep = pick(d.repeated, { is_repeated_guest: 0 });
  return (
    <Scrolly
      id="compromiso" index={4} kicker="Segunda señal" title="Quien pide algo, viene"
      steps={[
        <p key="a">
          Una cuna, una planta alta, una cama de matrimonio… Las reservas sin ninguna petición especial se cancelan en
          el <strong>{pct(r0?.rate)}</strong> de los casos; las que tienen al menos una, en el <strong>{pct(r1?.rate)}</strong>.
        </p>,
        <p key="b">
          La diferencia se mantiene al comparar reservas con la misma antelación, así que no es la antelación disfrazada. Los clientes repetidores
          siguen el mismo patrón: cancelan el {pct(rep?.rate)}, frente al {pct(nrep?.rate)} de los nuevos. Una cautela: algunas peticiones pueden
          añadirse cerca de la llegada, así que esta señal muestra compromiso, no lo provoca.
        </p>,
      ]}
      graphic={(s) => (
        <ChartFrame
          title="Tasa de cancelación con y sin peticiones especiales, por antelación"
          legend={<><span><i className="sw sw-cancel" /> Sin peticiones</span><span><i className="sw sw-ring" /> Con al menos una</span></>}
          note={`${SRC} Excluye reservas no reembolsables.`}
          table={{ caption: "Cancelación por peticiones y antelación", rows: d.requests_by_lead, columns: [
            { key: "l", label: "Antelación (días)", render: (r) => String(r.lead_bucket) },
            { key: "q", label: "Peticiones", render: (r) => (r.has_request ? "Al menos una" : "Ninguna") },
            { key: "n", label: "Reservas", render: (r) => fmtInt(r.n), numeric: true },
            { key: "r", label: "Tasa", render: (r) => fmtPct(r.rate), numeric: true },
          ] }}
        >
          <RequestsDumbbell d={d} leadLabels={story.meta.lead_labels} showGap={s >= 1} />
        </ChartFrame>
      )}
    />
  );
}

/* ------------------------------------------------------------------ 5 */
export function Model() {
  const { d } = useData();
  const or = (t: string) => d.model.odds_ratios.find((o) => o.term.startsWith(t));
  const online = or("Agencia online");
  const lead = or("+100 días");
  const req = or("Al menos una");
  const prt = or("Cliente de Portugal");
  const repeated = or("Cliente repetidor");
  return (
    <Scrolly
      id="modelo" index={5} mobileGraphicAt={[0]} kicker="Todo a la vez" title="¿Qué pesa más cuando se tiene en cuenta todo?"
      steps={[
        <p key="a">
          Un modelo de regresión logística con {fmtInt(d.model.n)} reservas mide cada factor manteniendo fijos los demás. Reservar a través de una
          agencia online multiplica las probabilidades de cancelar por <strong>{fmtDec(online?.or ?? 0, 1)}</strong> frente a la venta directa, y cada
          100 días de antelación las multiplican por <strong>{fmtDec(lead?.or ?? 0, 1)}</strong>.
        </p>,
        <p key="b">
          Una petición especial las reduce a menos de un tercio (×{fmtDec(req?.or ?? 0, 2)}) y ser cliente repetidor, a la mitad (×{fmtDec(repeated?.or ?? 0, 2)}).
          El origen portugués pesa mucho (×{fmtDec(prt?.or ?? 0, 1)}), pero el dataset no permite explicar por qué. Lo tratamos como una señal, no como una causa.
        </p>,
        <p key="c">
          En reservas que no vio durante el ajuste, el modelo ordena bien el riesgo (AUC = {fmtDec(d.model.auc_test, 2)}), aunque explica una parte
          modesta de la variación (pseudo-R² = {fmtDec(d.model.pseudo_r2, 2)}). Sirve para decidir dónde mirar, no para juzgar a cada cliente.
        </p>,
      ]}
      graphic={() => (
        <ChartFrame
          title="Cuánto multiplica cada factor las probabilidades de cancelar"
          legend={<><span><i className="sw sw-cancel" /> Aumenta el riesgo</span><span><i className="sw sw-muted" /> Lo reduce</span><span className="legend-note">Línea: intervalo de confianza del 95 %</span></>}
          note={`${SRC} Regresión logística sobre reservas sin depósito no reembolsable y con país conocido. Escala logarítmica.`}
          table={{ caption: "Odds ratios del modelo", rows: d.model.odds_ratios, columns: [
            { key: "t", label: "Factor", render: (r) => r.term },
            { key: "o", label: "Odds ratio", render: (r) => fmtDec(r.or, 2), numeric: true },
            { key: "ci", label: "IC 95 %", render: (r) => `${fmtDec(r.lo, 2)} – ${fmtDec(r.hi, 2)}`, numeric: true },
          ] }}
        >
          <ForestPlot d={d} />
        </ChartFrame>
      )}
    />
  );
}

/* ------------------------------------------------------------------ 6 */
export function Risk() {
  const { d } = useData();
  const [hotel, setHotel] = useState("Todos");
  const [req, setReq] = useState("Todas");
  const f = d.fragile;
  return (
    <Scrolly
      id="riesgo" index={6} kicker="Mapa de riesgo" title="Dónde se concentra el riesgo"
      steps={[
        <p key="a">
          Al cruzar el canal con la antelación aparece una zona oscura: las reservas online con mucha antelación. Usa los filtros para ver cada hotel o
          separar las reservas con y sin peticiones.
        </p>,
        <p key="b">
          El perfil más frágil es el de las reservas <strong>online, con más de 90 días de antelación y sin ninguna petición</strong>. Son
          el {fmtPct0(f.share_bookings)} de las reservas, pero se cancela el <strong>{fmtPct0(f.rate)}</strong> y acumulan
          el <strong>{fmtPct0(f.share_cancellations)}</strong> de todas las cancelaciones y el {fmtPct0(f.share_revenue_canceled)} del importe de las reservas canceladas.
        </p>,
        <p key="c">
          En el otro extremo, las reservas con 30 días o menos de antelación y alguna petición (fuera de grupos) solo se cancelan en
          el <strong>{fmtPct(f.robust_rate)}</strong> de los casos ({fmtInt(f.robust_n)} reservas). Pedir a todas el mismo compromiso no tiene sentido.
        </p>,
      ]}
      graphic={(s) => (
        <ChartFrame
          title="Tasa de cancelación por canal y antelación (días)"
          controls={
            <>
              <Segmented label="Hotel" value={hotel} onChange={setHotel} options={[{ value: "Todos", label: "Ambos" }, { value: "City Hotel", label: "Urbano" }, { value: "Resort Hotel", label: "Resort" }]} />
              <Segmented label="Peticiones" value={req} onChange={setReq} options={[{ value: "Todas", label: "Todas" }, { value: "0", label: "Ninguna" }, { value: "1+", label: "Alguna" }]} />
            </>
          }
          legend={<HeatLegend />}
          note={`${SRC} Excluye reservas no reembolsables. El recuadro marca el perfil frágil.`}
          table={{ caption: "Mapa de riesgo", rows: d.heatmap.filter((c) => c.hotel === hotel && c.req === req), columns: [
            { key: "s", label: "Canal", render: (r) => segLabel(r.seg) },
            { key: "l", label: "Antelación", render: (r) => r.lead_bucket },
            { key: "n", label: "Reservas", render: (r) => fmtInt(r.n), numeric: true },
            { key: "r", label: "Tasa", render: (r) => fmtPct(r.rate), numeric: true },
          ] }}
        >
          <RiskHeatmap d={d} hotel={hotel} req={req} highlightFragile={s >= 1} />
        </ChartFrame>
      )}
    />
  );
}

/* ------------------------------------------------------------------ 7 */
export function Timing() {
  const { d } = useData();
  const t = d.cancel_timing;
  return (
    <Scrolly
      id="cuando" index={7} kicker="Cuándo" title="Casi siempre hay tiempo para reaccionar"
      steps={[
        <p key="a">
          La mitad de las cancelaciones se comunican con al menos <strong>{fmtInt(t.median_days_before)} días</strong> de margen, y
          el {fmtPct0(t.share_more_90)} con más de 90. Hay tiempo de sobra para volver a poner la habitación a la venta.
        </p>,
        <p key="b">
          El problema está en la cola: el <strong>{fmtPct0(t.share_last_7)}</strong> de las cancelaciones llega en la última semana, cuando revender
          es difícil. Ese es el hueco que debe cubrir una sobreventa calibrada por segmento.
        </p>,
      ]}
      graphic={(s) => (
        <ChartFrame
          title="Cancelaciones según los días que faltaban para la llegada"
          note={`${SRC} Excluye reservas no reembolsables. Días entre la fecha de cancelación y la fecha de llegada prevista.`}
          table={{ caption: "Momento de la cancelación", rows: t.bins, columns: [
            { key: "b", label: "Días antes", render: (r) => r.bin },
            { key: "n", label: "Cancelaciones", render: (r) => fmtInt(r.n), numeric: true },
            { key: "s", label: "Porcentaje", render: (r) => fmtPct(r.share), numeric: true },
          ] }}
        >
          <TimingBars d={d} highlight={s === 0 ? ["91–180", "181–365", ">365"] : ["0–7"]} />
        </ChartFrame>
      )}
    />
  );
}
