// Tipos del fichero story.json generado por analysis/build_data.py
export type Variant = "all" | "dedup";

export interface RateRow { n: number; canceled: number; rate: number; [k: string]: string | number }

export interface VariantData {
  overview: {
    bookings: number; canceled: number; cancel_rate: number; no_show: number;
    by_hotel: RateRow[]; date_min: string; date_max: string;
    room_nights_canceled: number; room_nights_total: number;
    revenue_canceled: number; revenue_total: number;
  };
  monthly: RateRow[];
  deposit: RateRow[];
  nonref: {
    n: number; canceled: number; rate: number; share_prt: number; share_groups_offline: number; share_city: number;
    median_lead: number; distinct_cancel_dates: number; top10_dates_share: number;
    top_dates: { date: string; n: number }[]; blocks: number; rows_per_block_median: number;
    share_of_all_cancellations: number;
  };
  nonref_daily: { date: string; n: number }[];
  risk_base: { n: number; rate: number };
  origin: { with_nonref: RateRow[]; without_nonref: RateRow[] };
  lead_line: (RateRow & { seg: string; lead_line: string; mid: number })[];
  lead_bucket_all: RateRow[];
  lead_bucket_with_nonref: RateRow[];
  lead_median: { canceled: number; kept: number };
  segment: RateRow[];
  requests_by_lead: RateRow[];
  requests: RateRow[];
  requests_count: RateRow[];
  requests_by_seg: RateRow[];
  repeated: RateRow[];
  heatmap: (RateRow & { seg: string; lead_bucket: string; hotel: string; req: string })[];
  fragile: {
    definition: string; n: number; share_bookings: number; rate: number;
    share_cancellations: number; share_revenue_canceled: number;
    robust_n: number; robust_rate: number; robust_definition: string;
  };
  cancel_timing: {
    bins: { bin: string; n: number; share: number }[];
    median_days_before: number; share_last_7: number; share_last_30: number; share_more_90: number;
  };
  model: {
    n: number; pseudo_r2: number; auc_test: number;
    odds_ratios: { term: string; or: number; lo: number; hi: number; p: number }[];
  };
}

export interface Story {
  meta: {
    raw_rows: number; raw_cols: number; raw_exact_duplicates: number; clean_rows: number; dedup_rows: number;
    segments: string[]; segment_labels: Record<string, string>; lead_labels: string[]; line_labels: string[];
    min_n: number; source: string; adr_median_by_hotel: Record<string, number>;
  };
  all: VariantData;
  dedup: VariantData;
}
