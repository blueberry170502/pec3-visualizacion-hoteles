"""
Exploración (Fase 1): figuras estáticas y estadísticas de los insights candidatos,
incluidos los descartados. Genera analysis/figures/*.png y analysis/results/eda_stats.json.
Uso: python3 analysis/eda_figures.py (desde la raíz del proyecto)
"""
import json
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy import stats

from build_data import load_clean, LEAD_LABELS

ROOT = Path(__file__).resolve().parents[1]
FIG = ROOT / "analysis" / "figures"; FIG.mkdir(parents=True, exist_ok=True)
RES = ROOT / "analysis" / "results"
COB, GRAY, INK = "#1f4fbf", "#a7b0be", "#15213a"
plt.rcParams.update({"font.size": 10, "axes.spines.top": False, "axes.spines.right": False, "axes.edgecolor": "#8d98ab", "axes.titleweight": "bold"})

x, _ = load_clean()
b = x[x.nonref == 0]
st = {}

def save(fig, name):
    fig.tight_layout(); fig.savefig(FIG / name, dpi=130); plt.close(fig)

# 1. ADR por hotel (script R) + test no paramétrico
fig, ax = plt.subplots(figsize=(7, 3.6))
for h, c in [("City Hotel", COB), ("Resort Hotel", GRAY)]:
    ax.hist(x.loc[x.hotel == h, "adr"], bins=80, range=(0, 400), alpha=.75, color=c, label=h)
ax.set(title="ADR por tipo de hotel", xlabel="Tarifa media diaria (€)", ylabel="Reservas"); ax.legend(frameon=False)
save(fig, "01_adr_hotel.png")
u = stats.mannwhitneyu(x.adr[x.hotel == "City Hotel"], x.adr[x.hotel == "Resort Hotel"])
st["adr_median"] = x.groupby("hotel").adr.median().round(2).to_dict()
st["adr_mannwhitney_p"] = float(u.pvalue)

# 2. Estacionalidad del ADR (insight candidato descartado)
mo = x.groupby(["hotel", x.arrival.dt.month]).adr.median().unstack(0)
fig, ax = plt.subplots(figsize=(7, 3.4))
ax.plot(mo.index, mo["Resort Hotel"], color=COB, lw=2, marker="o", label="Resort")
ax.plot(mo.index, mo["City Hotel"], color=INK, lw=2, marker="o", label="Urbano")
ax.set(title="ADR mediano por mes de llegada", xlabel="Mes", ylabel="€", xticks=range(1, 13)); ax.legend(frameon=False)
save(fig, "02_adr_estacionalidad.png")
st["adr_month_resort"] = {"max": float(mo["Resort Hotel"].max()), "min": float(mo["Resort Hotel"].min()), "ratio": round(float(mo["Resort Hotel"].max() / mo["Resort Hotel"].min()), 2)}
st["adr_month_city"] = {"max": float(mo["City Hotel"].max()), "min": float(mo["City Hotel"].min()), "ratio": round(float(mo["City Hotel"].max() / mo["City Hotel"].min()), 2)}

# 3. Cancelación por antelación con y sin Non Refund (confusión)
a = x.groupby("lead_bucket", observed=True).is_canceled.mean()
c = b.groupby("lead_bucket", observed=True).is_canceled.mean()
fig, ax = plt.subplots(figsize=(7, 3.4)); i = np.arange(len(LEAD_LABELS))
ax.bar(i - .2, a.values, .4, color=GRAY, label="Todas las reservas"); ax.bar(i + .2, c.values, .4, color=COB, label="Sin 'Non Refund'")
ax.set(xticks=i, xticklabels=LEAD_LABELS, title="Cancelación por antelación: efecto de los bloques no reembolsables", ylabel="Tasa", xlabel="Días")
ax.legend(frameon=False); save(fig, "03_antelacion_confusion.png")
st["lead_all"] = a.round(4).to_dict(); st["lead_base"] = c.round(4).to_dict()
st["lead_spearman_base"] = float(stats.spearmanr(b.lead_time, b.is_canceled).statistic)

# 4. Segmento de mercado y depósito
for col, name, title in [("seg", "04_segmento.png", "Cancelación por segmento de mercado"), ("deposit_type", "05_deposito.png", "Cancelación por tipo de depósito")]:
    g = x.groupby(col).is_canceled.agg(["mean", "size"]).sort_values("mean")
    fig, ax = plt.subplots(figsize=(7, 3))
    ax.barh(g.index, g["mean"], color=[COB if v == g["mean"].max() else GRAY for v in g["mean"]])
    for k, (m_, n_) in enumerate(zip(g["mean"], g["size"])): ax.text(m_ + .01, k, f"{m_:.1%} (n={n_:,})", va="center", fontsize=9)
    ax.set(title=title, xlim=(0, 1.2)); save(fig, name)

# 5. Chi-cuadrado y V de Cramér para variables categóricas
def cramer(col, df):
    t = pd.crosstab(df[col], df.is_canceled); chi2, p, dof, _ = stats.chi2_contingency(t)
    return {"chi2": round(float(chi2), 1), "p": float(p), "dof": int(dof), "cramers_v": round(float(np.sqrt(chi2 / (t.values.sum() * (min(t.shape) - 1)))), 4)}
st["assoc_all"] = {c_: cramer(c_, x) for c_ in ["deposit_type", "seg", "hotel", "local", "has_request", "is_repeated_guest", "customer_type", "lead_bucket"]}
st["assoc_base"] = {c_: cramer(c_, b) for c_ in ["seg", "hotel", "local", "has_request", "is_repeated_guest", "lead_bucket"]}

# 6. Anomalías / variables con fuga de información (descartadas)
ch = x.reserved_room_type != x.assigned_room_type
st["room_change"] = {"changed_rate": round(float(x[ch].is_canceled.mean()), 4), "same_rate": round(float(x[~ch].is_canceled.mean()), 4), "n_changed": int(ch.sum())}
pk = x.required_car_parking_spaces > 0
st["parking"] = {"with_rate": round(float(x[pk].is_canceled.mean()), 4), "n_with": int(pk.sum()), "without_rate": round(float(x[~pk].is_canceled.mean()), 4)}
pc = x.previous_cancellations > 0
st["previous_cancellations"] = {"rate": round(float(x[pc].is_canceled.mean()), 4), "n": int(pc.sum()), "share_nonref": round(float(x[pc].nonref.mean()), 4)}
st["outliers_raw"] = {"adults_ge5": 0}
raw = pd.read_csv(ROOT / "data" / "hotel_bookings.csv")
st["outliers_raw"] = {"adults_ge5": int((raw.adults >= 5).sum()), "adr_le0": int((raw.adr <= 0).sum()), "adr_ge1000": int((raw.adr >= 1000).sum()),
                      "zero_nights": int(((raw.stays_in_week_nights + raw.stays_in_weekend_nights) == 0).sum()), "children_na": int(raw.children.isna().sum()),
                      "country_null": int(raw.country.isna().sum()), "exact_duplicates": int(raw.duplicated().sum())}

# 7. Origen
st["origin"] = {k: round(float(v), 4) for k, v in x[x.local != "Desconocido"].groupby("local").is_canceled.mean().items()}
st["origin_base"] = {k: round(float(v), 4) for k, v in b[b.local != "Desconocido"].groupby("local").is_canceled.mean().items()}

# 8. Momento de la cancelación
cc = b[b.is_canceled == 1]; db = (cc.arrival - cc.status_date).dt.days
fig, ax = plt.subplots(figsize=(7, 3.2)); ax.hist(db.clip(upper=400), bins=40, color=COB)
ax.set(title="Días entre la cancelación y la llegada prevista", xlabel="Días (recortado a 400)", ylabel="Cancelaciones"); save(fig, "06_momento_cancelacion.png")

(RES / "eda_stats.json").write_text(json.dumps(st, indent=1, ensure_ascii=False, default=str))
print(json.dumps({k: st[k] for k in ["adr_median", "adr_month_resort", "adr_month_city", "room_change", "parking", "previous_cancellations", "origin", "lead_spearman_base", "outliers_raw"]}, indent=0, ensure_ascii=False))
print({k: v["cramers_v"] for k, v in st["assoc_base"].items()}, {k: v["cramers_v"] for k, v in st["assoc_all"].items()})
