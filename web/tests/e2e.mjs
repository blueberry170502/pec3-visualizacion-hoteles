// Pruebas funcionales en navegador real (Playwright + Chrome).
// Uso: npm run build && npx vite preview --port 4173 & node tests/e2e.mjs
import { chromium } from "playwright";
const URL = process.env.URL ?? "http://localhost:4173/";
const exe = process.env.CHROME ?? "/usr/bin/google-chrome";
const results = [];
const check = (name, ok, extra = "") => { results.push({ name, ok }); console.log(`${ok ? "PASA" : "FALLA"}  ${name}${extra ? "  · " + extra : ""}`); };

const b = await chromium.launch({ executablePath: exe });
for (const vp of [{ width: 1440, height: 900, name: "escritorio" }, { width: 390, height: 844, name: "móvil" }]) {
  const p = await b.newPage({ viewport: vp });
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await p.goto(URL, { waitUntil: "networkidle" });
  await p.waitForTimeout(3200);
  const v = vp.name;

  // 1. Portada: 37 azulejos encendidos
  check(`[${v}] portada: 37 de 100 azulejos`, (await p.locator(".waffle > .tile.on").count()) === 37);

  // 2. Interruptor global de datos
  await p.getByRole("radio", { name: "Sin duplicados" }).click();
  await p.waitForTimeout(2000);
  const dedupTiles = await p.locator(".waffle > .tile.on").count();
  const meta = await p.locator(".hero-meta").innerText();
  check(`[${v}] interruptor «Sin duplicados» recalcula la portada`, dedupTiles === 28 && meta.includes("85.582"), `${dedupTiles} azulejos, «${meta}»`);
  await p.getByRole("radio", { name: "Registradas" }).click();
  await p.waitForTimeout(1500);

  // 3. Navegación por capítulos
  if (v === "escritorio") {
    await p.locator('.progress a[href="#riesgo"]').click();
    await p.waitForTimeout(3000);
    const top = await p.locator("#riesgo").evaluate((e) => e.getBoundingClientRect().top);
    check(`[${v}] navegación lleva al capítulo`, Math.abs(top) < 120, `top=${Math.round(top)}`);
  }

  // 4. Filtros del mapa de riesgo
  const sec = p.locator("#riesgo");
  await sec.scrollIntoViewIfNeeded();
  const frame = sec.locator(".chart-frame").first();
  await frame.scrollIntoViewIfNeeded();
  const before = await frame.locator(".cell-label").allTextContents();
  await frame.getByRole("radio", { name: "Resort" }).click();
  await frame.getByRole("radio", { name: "Ninguna" }).click();
  await p.waitForTimeout(500);
  const after = await frame.locator(".cell-label").allTextContents();
  check(`[${v}] filtros del mapa de riesgo cambian las celdas`, before.join() !== after.join(), `${after.slice(0, 3).join(" | ")}`);

  // 5. Vista de tabla
  await frame.getByRole("button", { name: "Ver tabla" }).click();
  const rows = await frame.locator("tbody tr").count();
  check(`[${v}] «Ver tabla» muestra la tabla de datos`, rows >= 25, `${rows} filas`);
  await frame.getByRole("button", { name: "Ver gráfico" }).click();

  // 6. Tooltip
  const cell = frame.locator("rect.cell").first();
  await cell.hover();
  await p.waitForTimeout(200);
  check(`[${v}] tooltip al pasar sobre una celda`, await frame.locator(".tooltip").isVisible());

  // 7. Leyenda interactiva del gráfico de antelación (paso 2)
  const lead = p.locator("#antelacion");
  if (v === "escritorio") {
    const step = lead.locator('[data-step="1"]');
    await step.scrollIntoViewIfNeeded();
    await p.evaluate(() => window.scrollBy(0, -window.innerHeight * 0.2));
    await p.waitForTimeout(800);
  }
  const g = lead.locator(".chart-frame").last();
  await g.scrollIntoViewIfNeeded();
  const nBefore = await g.locator("g.series").count();
  await g.getByRole("button", { name: /Grupos/ }).click();
  await p.waitForTimeout(300);
  const nAfter = await g.locator("g.series").count();
  check(`[${v}] la leyenda oculta/muestra canales`, nAfter === nBefore - 1, `${nBefore} → ${nAfter} series`);

  // 8. Sin desbordamiento horizontal ni errores
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(`[${v}] sin desbordamiento horizontal`, overflow <= 0, `${overflow}px`);
  check(`[${v}] sin errores en consola`, errors.length === 0, errors.join(" / "));
  await p.close();
}
await b.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} pruebas superadas`);
process.exit(failed ? 1 : 0);
