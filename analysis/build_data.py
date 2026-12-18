"""
PEC 3 · Visualización de Datos — Pipeline reproducible de datos.

Lee data/hotel_bookings.csv, aplica exactamente la misma limpieza que el
script R del enunciado (analysis/hotel_bookings_original.R) y genera:

  * web/src/data/story.json   -> todas las cifras que muestra la visualización
  * analysis/results/*.csv    -> tablas de evidencia para la documentación

Cada métrica se calcula en dos variantes:
  * "all":   dataset limpio (117.395 reservas) — criterio del script R
  * "dedup": además se eliminan filas idénticas (el dataset no tiene ID de
             reserva, así que no sabemos si son duplicados reales o reservas
             de grupo idénticas). Sirve como prueba de robustez.

Uso:  python3 analysis/build_data.py   (desde la raíz del proyecto)
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pandas as pd
import statsmodels.formula.api as smf
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import train_test_split

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "hotel_bookings.csv"
OUT_JSON = ROOT / "web" / "src" / "data" / "story.json"
OUT_RES = ROOT / "analysis" / "results"
OUT_RES.mkdir(parents=True, exist_ok=True)

LEAD_BUCKETS = [-1, 7, 30, 90, 180, 365, 10_000]
LEAD_LABELS = ["0–7", "8–30", "31–90", "91–180", "181–365", ">365"]
LINE_BINS = list(range(-1, 361, 30)) + [10_000]  # 30-day bins
LINE_LABELS = [f"{a + 1}–{b}" for a, b in zip(LINE_BINS[:-2], LINE_BINS[1:-1])] + [">360"]
LINE_MID = [(a + 1 + b) / 2 for a, b in zip(LINE_BINS[:-2], LINE_BINS[1:-1])] + [400]
SEGMENTS = ["Online TA", "Offline TA/TO", "Groups", "Direct", "Corporate"]
SEG_ES = {
    "Online TA": "Agencia online",
    "Offline TA/TO": "Agencia / turoperador offline",
    "Groups": "Grupos",
    "Direct": "Directo",
    "Corporate": "Empresa",
}
MIN_N = 100  # mínimo de reservas para mostrar una tasa


# ----------------------------------------------------------------------------
# 1. Carga y limpieza (réplica del script R, sección 3 y 4)
# ----------------------------------------------------------------------------
def load_clean() -> tuple[pd.DataFrame, dict]:
    raw = pd.read_csv(RAW)
    log = {"raw_rows": len(raw), "raw_cols": raw.shape[1], "raw_exact_duplicates": int(raw.duplicated().sum())}
    x = raw[raw.adults < 5].copy()
    x["children"] = x["children"].fillna(0)
    x = x[(x.children < 5) & (x.babies < 5)]
    x = x[(x.adr > 0) & (x.adr < 1000)]
    nights = x.stays_in_week_nights + x.stays_in_weekend_nights
    people = x.adults + x.children + x.babies
    x = x[(nights > 0) & (people > 0)].copy()
    x.loc[x.country == "CN", "country"] = "CHN"
    x.loc[x.country == "TMP", "country"] = "TLS"
    x.loc[x.country.isna() | (x.country == "NULL"), "country"] = np.nan
    log["clean_rows"] = len(x)

    # Variables derivadas
    x["nights"] = x.stays_in_week_nights + x.stays_in_weekend_nights
    x["revenue"] = x.adr * x.nights
    x["arrival"] = pd.to_datetime(
        x.arrival_date_year.astype(str) + "-" + x.arrival_date_month + "-" + x.arrival_date_day_of_month.astype(str),
        format="%Y-%B-%d",
    )
    x["status_date"] = pd.to_datetime(x.reservation_status_date)
    x["booking_date"] = x.arrival - pd.to_timedelta(x.lead_time, unit="D")
    x["lead_bucket"] = pd.cut(x.lead_time, LEAD_BUCKETS, labels=LEAD_LABELS)
    x["lead_line"] = pd.cut(x.lead_time, LINE_BINS, labels=LINE_LABELS)
    x["has_request"] = (x.total_of_special_requests > 0).astype(int)
    x["local"] = np.where(x.country == "PRT", "Portugal", "Internacional")
    x.loc[x.country.isna(), "local"] = "Desconocido"
    x["nonref"] = (x.deposit_type == "Non Refund").astype(int)
    x["seg"] = x.market_segment.replace({"Aviation": "Corporate", "Complementary": "Direct", "Undefined": "Direct"})
    raw_cols = list(raw.columns)
    x["is_dup"] = x.duplicated(subset=raw_cols, keep="first")
    return x, log


def rate_table(df: pd.DataFrame, by: list[str]) -> list[dict]:
    g = df.groupby(by, observed=True).agg(n=("is_canceled", "size"), canceled=("is_canceled", "sum")).reset_index()
    g["rate"] = g.canceled / g.n
    out = []
    for r in g.to_dict("records"):  # to_dict conserva el tipo de cada columna
        row = {}
        for k in by:
            v = r[k]
            row[k] = int(v) if isinstance(v, (int, np.integer)) else str(v)
        row.update(n=int(r["n"]), canceled=int(r["canceled"]), rate=round(float(r["rate"]), 4))
        out.append(row)
    return out


# ----------------------------------------------------------------------------
# 2. Métricas por variante
# ----------------------------------------------------------------------------
def compute(x: pd.DataFrame) -> dict:
    out: dict = {}
    n = len(x)
    out["overview"] = {
        "bookings": n,
        "canceled": int(x.is_canceled.sum()),
        "cancel_rate": round(x.is_canceled.mean(), 4),
        "no_show": int((x.reservation_status == "No-Show").sum()),
        "by_hotel": rate_table(x, ["hotel"]),
        "date_min": x.arrival.min().strftime("%Y-%m-%d"),
        "date_max": x.arrival.max().strftime("%Y-%m-%d"),
        "room_nights_canceled": int(x.loc[x.is_canceled == 1, "nights"].sum()),
        "room_nights_total": int(x.nights.sum()),
        "revenue_canceled": round(float(x.loc[x.is_canceled == 1, "revenue"].sum()), 0),
        "revenue_total": round(float(x.revenue.sum()), 0),
    }

    # --- Contexto: serie mensual por hotel
    m = x.assign(month=x.arrival.dt.to_period("M").astype(str))
    out["monthly"] = rate_table(m, ["month", "hotel"])

    # --- Depósito
    out["deposit"] = rate_table(x, ["deposit_type"])
    nr = x[x.nonref == 1]
    if len(nr):
        top_dates = nr[nr.is_canceled == 1].status_date.value_counts()
        blocks = nr.groupby(["hotel", "booking_date", "arrival"]).size()
        out["nonref"] = {
            "n": len(nr),
            "canceled": int(nr.is_canceled.sum()),
            "rate": round(nr.is_canceled.mean(), 4),
            "share_prt": round((nr.country == "PRT").mean(), 4),
            "share_groups_offline": round(nr.seg.isin(["Groups", "Offline TA/TO"]).mean(), 4),
            "share_city": round((nr.hotel == "City Hotel").mean(), 4),
            "median_lead": float(nr.lead_time.median()),
            "distinct_cancel_dates": int(top_dates.size),
            "top10_dates_share": round(float(top_dates.head(10).sum() / top_dates.sum()), 4),
            "top_dates": [{"date": d.strftime("%Y-%m-%d"), "n": int(v)} for d, v in top_dates.head(12).items()],
            "blocks": int(blocks.size),
            "rows_per_block_median": float(blocks.median()),
            "share_of_all_cancellations": round(float(nr.is_canceled.sum() / x.is_canceled.sum()), 4),
        }
        # Distribución diaria de las cancelaciones NR (para un gráfico tipo "barcode")
        daily = nr[nr.is_canceled == 1].groupby("status_date").size()
        out["nonref_daily"] = [{"date": d.strftime("%Y-%m-%d"), "n": int(v)} for d, v in daily.items()]

    # --- A partir de aquí: base de riesgo = sin depósitos 'Non Refund'
    b = x[x.nonref == 0]
    out["risk_base"] = {"n": len(b), "rate": round(b.is_canceled.mean(), 4)}
    out["origin"] = {
        "with_nonref": rate_table(x[x.local != "Desconocido"], ["local"]),
        "without_nonref": rate_table(b[b.local != "Desconocido"], ["local"]),
    }

    # --- Antelación por canal (línea)
    bl = b[b.seg.isin(SEGMENTS)]
    line = rate_table(bl, ["seg", "lead_line"]) + [
        {**r, "seg": "Todos"} for r in rate_table(bl, ["lead_line"])
    ]
    mid = dict(zip(LINE_LABELS, LINE_MID))
    for r in line:
        r["mid"] = mid[r["lead_line"]]
    out["lead_line"] = [r for r in line if r["n"] >= MIN_N]
    out["lead_bucket_all"] = rate_table(b, ["lead_bucket"])
    out["lead_bucket_with_nonref"] = rate_table(x, ["lead_bucket"])
    out["lead_median"] = {
        "canceled": float(b.loc[b.is_canceled == 1, "lead_time"].median()),
        "kept": float(b.loc[b.is_canceled == 0, "lead_time"].median()),
    }
    out["segment"] = rate_table(bl, ["seg"])

    # --- Compromiso: peticiones especiales por antelación
    out["requests_by_lead"] = rate_table(b, ["lead_bucket", "has_request"])
    out["requests"] = rate_table(b, ["has_request"])
    out["requests_count"] = rate_table(b.assign(req=b.total_of_special_requests.clip(upper=3)), ["req"])
    out["requests_by_seg"] = rate_table(bl, ["seg", "has_request"])
    out["repeated"] = rate_table(b, ["is_repeated_guest"])

    # --- Mapa de riesgo: canal x antelación x hotel x peticiones
    cells = []
    for hotel in ["Todos", "City Hotel", "Resort Hotel"]:
        hb = bl if hotel == "Todos" else bl[bl.hotel == hotel]
        for req in ["Todas", "0", "1+"]:
            rb = hb if req == "Todas" else hb[hb.has_request == (0 if req == "0" else 1)]
            for r in rate_table(rb, ["seg", "lead_bucket"]):
                cells.append({**r, "hotel": hotel, "req": req})
    out["heatmap"] = cells

    # --- Segmento frágil
    fr = (b.seg == "Online TA") & (b.lead_time > 90) & (b.has_request == 0)
    ro = (b.seg != "Groups") & (b.lead_time <= 30) & (b.has_request == 1)
    out["fragile"] = {
        "definition": "Agencia online + más de 90 días de antelación + ninguna petición especial",
        "n": int(fr.sum()),
        "share_bookings": round(float(fr.mean()), 4),
        "rate": round(float(b[fr].is_canceled.mean()), 4),
        "share_cancellations": round(float(b[fr].is_canceled.sum() / b.is_canceled.sum()), 4),
        "share_revenue_canceled": round(float(b[fr & (b.is_canceled == 1)].revenue.sum() / b[b.is_canceled == 1].revenue.sum()), 4),
        "robust_n": int(ro.sum()),
        "robust_rate": round(float(b[ro].is_canceled.mean()), 4),
        "robust_definition": "Cualquier canal salvo grupos + 30 días o menos + al menos una petición",
    }

    # --- Cuándo se cancela (días antes de la llegada)
    c = b[b.is_canceled == 1].copy()
    c["days_before"] = (c.arrival - c.status_date).dt.days
    edges = [-10_000, 7, 14, 30, 60, 90, 180, 365, 10_000]
    labels = ["0–7", "8–14", "15–30", "31–60", "61–90", "91–180", "181–365", ">365"]
    c["db"] = pd.cut(c.days_before, edges, labels=labels)
    h = c.db.value_counts().reindex(labels)
    out["cancel_timing"] = {
        "bins": [{"bin": k, "n": int(v), "share": round(float(v / len(c)), 4)} for k, v in h.items()],
        "median_days_before": float(c.days_before.median()),
        "share_last_7": round(float((c.days_before <= 7).mean()), 4),
        "share_last_30": round(float((c.days_before <= 30).mean()), 4),
        "share_more_90": round(float((c.days_before > 90).mean()), 4),
    }

    # --- Modelo logístico multivariante (base sin Non Refund)
    md = bl.assign(lt100=bl.lead_time / 100).query("local != 'Desconocido'")
    formula = (
        "is_canceled ~ lt100 + C(hotel) + C(local, Treatment('Internacional')) + "
        "C(seg, Treatment('Direct')) + has_request + is_repeated_guest"
    )
    model = smf.logit(formula, data=md).fit(disp=0)
    ci = model.conf_int()
    names = {
        "lt100": "+100 días de antelación",
        "C(hotel)[T.Resort Hotel]": "Hotel resort (vs. urbano)",
        "C(local, Treatment('Internacional'))[T.Portugal]": "Cliente de Portugal (vs. internacional)",
        "C(seg, Treatment('Direct'))[T.Online TA]": "Agencia online (vs. directo)",
        "C(seg, Treatment('Direct'))[T.Offline TA/TO]": "Agencia offline (vs. directo)",
        "C(seg, Treatment('Direct'))[T.Groups]": "Grupos (vs. directo)",
        "C(seg, Treatment('Direct'))[T.Corporate]": "Empresa (vs. directo)",
        "has_request": "Al menos una petición especial",
        "is_repeated_guest": "Cliente repetidor",
    }
    out["model"] = {
        "n": int(model.nobs),
        "pseudo_r2": round(float(model.prsquared), 4),
        "odds_ratios": [
            {
                "term": names[k],
                "or": round(float(np.exp(model.params[k])), 3),
                "lo": round(float(np.exp(ci.loc[k, 0])), 3),
                "hi": round(float(np.exp(ci.loc[k, 1])), 3),
                "p": float(model.pvalues[k]),
            }
            for k in names
        ],
    }
    tr, te = train_test_split(md, test_size=0.3, random_state=42, stratify=md.is_canceled)
    m2 = smf.logit(formula, data=tr).fit(disp=0)
    out["model"]["auc_test"] = round(float(roc_auc_score(te.is_canceled, m2.predict(te))), 4)
    return out


def main() -> None:
    x, log = load_clean()
    variants = {"all": x, "dedup": x[~x.is_dup]}
    data = {"meta": {**log, "dedup_rows": int((~x.is_dup).sum()), "segments": SEGMENTS, "segment_labels": SEG_ES,
                     "lead_labels": LEAD_LABELS, "line_labels": LINE_LABELS, "min_n": MIN_N,
                     "source": "Antonio, Almeida & Nunes (2019). Hotel booking demand datasets. Data in Brief, 22, 41–49."}}
    for k, df in variants.items():
        data[k] = compute(df)

    # Contexto adicional (script R): ADR por hotel y temporada (variante all)
    adr = x.groupby(["hotel", x.arrival.dt.month]).adr.median().reset_index()
    data["meta"]["adr_median_by_hotel"] = {h: round(float(v), 2) for h, v in x.groupby("hotel").adr.median().items()}
    data["meta"]["adr_month"] = [{"hotel": r.hotel, "month": int(r.arrival), "adr": round(float(r.adr), 2)} for r in adr.itertuples()]

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(data, ensure_ascii=False, indent=1, default=str))

    # Tablas de evidencia en CSV
    for k in ["deposit", "segment", "lead_bucket_all", "requests_by_lead", "repeated"]:
        pd.DataFrame(data["all"][k]).to_csv(OUT_RES / f"{k}.csv", index=False)
    pd.DataFrame(data["all"]["model"]["odds_ratios"]).to_csv(OUT_RES / "model_odds_ratios.csv", index=False)
    pd.DataFrame(data["dedup"]["model"]["odds_ratios"]).to_csv(OUT_RES / "model_odds_ratios_dedup.csv", index=False)
    print(json.dumps({k: data[k]["overview"]["cancel_rate"] for k in variants}), "->", OUT_JSON)


if __name__ == "__main__":
    main()
