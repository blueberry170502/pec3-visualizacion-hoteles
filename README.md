# La habitación vacía — PEC 3 · Visualización de Datos

Visualización narrativa sobre las cancelaciones en dos hoteles portugueses (dataset *Hotel Booking Demand*, 2015–2017).

**Big Idea:** el riesgo de cancelación se puede anticipar en el momento de la reserva. Las reservas de agencia online, con más de 90 días de antelación y sin peticiones especiales, son el 7,6 % del total pero acumulan el 18 % de las cancelaciones (el 68 % de ellas se cancela). Pedir compromiso solo a ese perfil puede proteger los ingresos sin penalizar al cliente fiel.

## Ver la visualización
- **Sin instalar nada:** abre `web/dist-single/index.html` en el navegador (un único archivo autocontenido).
- **Sitio estático:** sube `web/dist/` a GitHub Pages, Netlify o similar.
- **Desarrollo:** `cd web && npm install && npm run dev`.

## Estructura
```
data/                     hotel_bookings.csv (original, sin modificar)
analysis/
  hotel_bookings_original.R   script del enunciado (sin cambios)
  hotel_bookings_run.R        versión ejecutada (3 paquetes sustituidos; ver memoria 2.2)
  r_output/                   registro, 19 gráficas en PDF y hoja resumen
  explore.py, explore2.py     exploración inicial
  build_data.py               pipeline reproducible -> web/src/data/story.json
  eda_figures.py              figuras y estadísticos exploratorios
  figures/, results/          figuras PNG y tablas de evidencia (CSV/JSON)
web/                      React + TypeScript + D3 (Vite)
  src/charts/                 un componente por gráfico
  src/sections/               texto narrativo por capítulo
  src/components/, hooks/     scrollytelling, marco de gráfico, tooltip, cabecera
  src/data/                   story.json, tipos, almacén y selectores
  tests/                      data.test.ts (Vitest) y e2e.mjs (Playwright)
validation/               comprobación cruzada en R y salidas de las pruebas
docs/
  01_memoria.pdf              memoria completa (preguntas, hipótesis, EDA, insights, Big Idea, storyboard, diseño, limitaciones)
```

## Reproducir
```bash
pip install pandas numpy scipy statsmodels scikit-learn matplotlib
python3 analysis/build_data.py
python3 analysis/eda_figures.py
Rscript validation/cross_check.R      # 20/20 cifras coinciden
cd web && npm install && npm run build && npm test
npx vite preview --port 4173 &  node tests/e2e.mjs    # 17/17 pruebas
```
Para `e2e.mjs`, indica la ruta de Chrome con `CHROME=/ruta/a/chrome` si no está en `/usr/bin/google-chrome`.
