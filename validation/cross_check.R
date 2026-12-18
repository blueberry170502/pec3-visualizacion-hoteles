options(width = 200)
# ==============================================================================
# Validación cruzada independiente: recalcula en R (implementación distinta de
# la de Python) las cifras clave que muestra la visualización y las compara con
# web/src/data/story.json. Uso: Rscript validation/cross_check.R (desde la raíz)
# ==============================================================================
suppressMessages({ library(dplyr); library(jsonlite) })
x <- read.csv("data/hotel_bookings.csv", stringsAsFactors = FALSE)
j <- fromJSON("web/src/data/story.json", simplifyVector = TRUE)

# Limpieza idéntica al script del enunciado
x <- x[x$adults < 5, ]
x$children[is.na(x$children)] <- 0
x <- x[x$children < 5 & x$babies < 5, ]
x <- x[x$adr > 0 & x$adr < 1000, ]
x <- x[(x$stays_in_week_nights + x$stays_in_weekend_nights) > 0 & (x$adults + x$children + x$babies) > 0, ]

res <- data.frame(check = character(), r = numeric(), json = numeric(), stringsAsFactors = FALSE)
add <- function(name, r, js) res[nrow(res) + 1, ] <<- list(name, r, js)

add("Reservas tras limpieza", nrow(x), j$meta$clean_rows)
add("Tasa de cancelación global", mean(x$is_canceled), j$all$overview$cancel_rate)
add("Tasa hotel urbano", mean(x$is_canceled[x$hotel == "City Hotel"]), j$all$overview$by_hotel$rate[j$all$overview$by_hotel$hotel == "City Hotel"])
nr <- x[x$deposit_type == "Non Refund", ]
add("Tasa no reembolsable", mean(nr$is_canceled), j$all$nonref$rate)
add("% cancelaciones que son no reembolsables", sum(nr$is_canceled) / sum(x$is_canceled), j$all$nonref$share_of_all_cancellations)
b <- x[x$deposit_type != "Non Refund", ]
add("Tasa base sin no reembolsables", mean(b$is_canceled), j$all$risk_base$rate)
add("Tasa 0-7 días (base)", mean(b$is_canceled[b$lead_time <= 7]), j$all$lead_bucket_all$rate[j$all$lead_bucket_all$lead_bucket == "0\u20137"])
add("Tasa 181-365 días (base)", mean(b$is_canceled[b$lead_time > 180 & b$lead_time <= 365]), j$all$lead_bucket_all$rate[j$all$lead_bucket_all$lead_bucket == "181\u2013365"])
add("Tasa sin peticiones (base)", mean(b$is_canceled[b$total_of_special_requests == 0]), j$all$requests$rate[j$all$requests$has_request == 0])
add("Tasa repetidores (base)", mean(b$is_canceled[b$is_repeated_guest == 1]), j$all$repeated$rate[j$all$repeated$is_repeated_guest == 1])
fr <- b$market_segment == "Online TA" & b$lead_time > 90 & b$total_of_special_requests == 0
add("Perfil frágil: % reservas", mean(fr), j$all$fragile$share_bookings)
add("Perfil frágil: tasa", mean(b$is_canceled[fr]), j$all$fragile$rate)
add("Perfil frágil: % cancelaciones", sum(b$is_canceled[fr]) / sum(b$is_canceled), j$all$fragile$share_cancellations)
arr <- as.Date(paste(b$arrival_date_year, b$arrival_date_month, b$arrival_date_day_of_month), "%Y %B %d")
c <- b$is_canceled == 1
days <- as.numeric(arr[c] - as.Date(b$reservation_status_date[c]))
add("Mediana días antes de cancelar", median(days), j$all$cancel_timing$median_days_before)
add("% cancelaciones última semana", mean(days <= 7), j$all$cancel_timing$share_last_7)
xd <- x[!duplicated(x), ]
add("Reservas sin duplicados", nrow(xd), j$meta$dedup_rows)
add("Tasa sin duplicados", mean(xd$is_canceled), j$dedup$overview$cancel_rate)

# Modelo logístico (misma especificación)
m <- b %>% filter(!is.na(country), country != "NULL", market_segment != "Undefined" | TRUE) %>%
  mutate(seg = recode(market_segment, Aviation = "Corporate", Complementary = "Direct", Undefined = "Direct"),
         local = ifelse(country == "PRT", "Portugal", "Internacional"), lt100 = lead_time / 100,
         has_request = as.integer(total_of_special_requests > 0)) %>%
  filter(seg %in% c("Online TA", "Offline TA/TO", "Groups", "Direct", "Corporate"))
m$seg <- relevel(factor(m$seg), "Direct"); m$local <- relevel(factor(m$local), "Internacional")
fit <- glm(is_canceled ~ lt100 + hotel + local + seg + has_request + is_repeated_guest, data = m, family = binomial)
or <- j$all$model$odds_ratios
add("OR agencia online", exp(coef(fit)[["segOnline TA"]]), or$or[or$term == "Agencia online (vs. directo)"])
add("OR +100 días", exp(coef(fit)[["lt100"]]), or$or[or$term == "+100 días de antelación"])
add("OR petición especial", exp(coef(fit)[["has_request"]]), or$or[or$term == "Al menos una petición especial"])

res$diff <- abs(res$r - res$json)
res$ok <- res$diff < 1e-3 | (res$diff / pmax(abs(res$json), 1e-9)) < 1e-3
print(res, digits = 6, row.names = FALSE)
cat(sprintf("\n%d/%d comprobaciones coinciden\n", sum(res$ok), nrow(res)))
if (!all(res$ok)) quit(status = 1)
