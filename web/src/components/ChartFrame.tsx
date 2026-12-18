import { useState, type ReactNode } from "react";

export interface Column<T> { key: string; label: string; render: (r: T) => ReactNode; numeric?: boolean }

interface Props<T> {
  title: string;
  note?: ReactNode;
  children: ReactNode;
  legend?: ReactNode;
  controls?: ReactNode;
  table?: { rows: T[]; columns: Column<T>[]; caption: string };
}

/** Marco común: título, controles, gráfico, nota de fuente y vista de tabla accesible. */
export function ChartFrame<T>({ title, note, children, legend, controls, table }: Props<T>) {
  const [showTable, setShowTable] = useState(false);
  return (
    <figure className="chart-frame">
      <div className="chart-head">
        <figcaption className="chart-title">{title}</figcaption>
        {table && (
          <button className="link-btn" onClick={() => setShowTable((s) => !s)} aria-pressed={showTable}>
            {showTable ? "Ver gráfico" : "Ver tabla"}
          </button>
        )}
      </div>
      {controls && <div className="chart-controls">{controls}</div>}
      {legend && !showTable && <div className="chart-legend">{legend}</div>}
      {showTable && table ? (
        <div className="table-wrap">
          <table>
            <caption className="sr-only">{table.caption}</caption>
            <thead>
              <tr>{table.columns.map((c) => <th key={c.key} className={c.numeric ? "num" : ""}>{c.label}</th>)}</tr>
            </thead>
            <tbody>
              {table.rows.map((r, i) => (
                <tr key={i}>{table.columns.map((c) => <td key={c.key} className={c.numeric ? "num" : ""}>{c.render(r)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        children
      )}
      {note && <p className="chart-note">{note}</p>}
    </figure>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: {
  value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string;
}) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      <span className="segmented-label">{label}</span>
      {options.map((o) => (
        <button key={o.value} role="radio" aria-checked={value === o.value} className={value === o.value ? "on" : ""} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
