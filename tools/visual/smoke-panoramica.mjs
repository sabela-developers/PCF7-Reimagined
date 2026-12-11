/* Verificación de la COMPOSICIÓN PANORÁMICA FLUIDA del launcher
   (docs/PANORAMICA.md — prueba de concepto, segunda época):
   · el launcher cubre el viewport exacto en cualquier panorámica, sin
     bandas de estadio de relleno;
   · INVARIANTE ANTI-DEFORMACIÓN (la lección del rechazo de 2026-12-09):
     tarjetas, centro, panel y raíles conservan su medida de diseño al
     píxel a cualquier resolución — nada se estira;
   · los raíles se anclan a los bordes reales de la ventana;
   · a 16:10 o menos la composición es bit a bit la de siempre;
   · el modo móvil fluido queda intacto; teclado vivo; Enter abre el setup;
   · el teletipo usa el ancho real creciente en panorámico;
   · 0 errores de consola.
   Uso: node tools/visual/smoke-panoramica.mjs [url] */
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const chromeCandidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean);
const executablePath = chromeCandidates.find((c) => existsSync(c));
if (!executablePath) throw new Error('No se encuentra Chrome/Edge');

const url = process.argv[2] || 'http://127.0.0.1:5194/';
await mkdir('artifacts/visual', { recursive: true });

const browser = await chromium.launch({ executablePath, headless: true });
const errors = [];
let pass = 0, fail = 0;
const ok = (cond, label) => {
  if (cond) { pass++; console.log('  PASS', label); }
  else { fail++; console.log('  FAIL', label); }
};
const near = (a, b, tol = 1.5) => Math.abs(a - b) <= tol;

/* Medidas en unidades de diseño (dividiendo por --scale). */
async function measure(page) {
  return page.evaluate(() => {
    const scale = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--scale')) || 1;
    const box = sel => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        x: r.x / scale, y: r.y / scale, w: r.width / scale, h: r.height / scale,
        rx: r.x, rw: r.width, rh: r.height, right: r.right / scale,
      };
    };
    return {
      scale,
      lpw: getComputedStyle(document.documentElement).getPropertyValue('--lp-w').trim(),
      lp: box('.lp'),
      main: box('.lp__main'),
      card: box('.lp-card'),
      panel: box('.lp-panel'),
      railL: box('.lp-rail--left'),
      railR: box('.lp-rail--right'),
      foot: box('.lp__foot'),
      news: box('.lp__news'),
      scrollW: document.documentElement.scrollWidth,
      iw: innerWidth, ih: innerHeight,
      gridCols: (() => { const g = document.querySelector('.lp__grid'); return g ? getComputedStyle(g).gridTemplateColumns.split(' ').length : 0; })(),
      transform: (() => { const lp = document.querySelector('.lp'); return lp ? getComputedStyle(lp).transform : ''; })(),
    };
  });
}

async function openPage(width, height) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', (err) => errors.push(`PAGEERROR ${width}x${height}: ` + err.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(`console ${width}x${height}: ` + msg.text().slice(0, 160)); });
  await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(1300);
  return page;
}

/* ---------- 1. Panorámicas: cobertura exacta + invariante anti-deformación ---------- */
const PANORAMICAS = [[1920, 1080], [2560, 1440], [1366, 768], [3440, 1440]];
const medidas = {};
for (const [w, h] of PANORAMICAS) {
  console.log(`\n[${w}x${h}] panorámica`);
  const page = await openPage(w, h);
  const m = await measure(page);
  medidas[`${w}x${h}`] = m;

  ok(near(m.lp.rx, 0, 1) && near(m.lp.rw, w, 1.5) && near(m.lp.rh, h, 1.5),
    `.lp cubre el viewport exacto (real ${m.lp.rx},${m.lp.rw}×${m.lp.rh} de ${w}×${h})`);
  ok(near(m.card.w, 373.3, 1) && near(m.card.h, 172, 1),
    `tarjeta conserva su medida de diseño 373×172 (mide ${m.card.w}×${m.card.h})`);
  ok(near(m.main.w, 1160, 1), `zona central fija en 1160 de diseño (mide ${m.main.w})`);
  ok(near(m.panel.w, 1160, 1), `panel de selección sin estirar (mide ${m.panel.w})`);
  ok(near(m.railL.w, 108, 1) && near(m.railR.w, 108, 1),
    `raíles sin estirar (miden ${m.railL.w}/${m.railR.w})`);
  ok(near(m.railL.x, 22, 1), `raíl izquierdo anclado al borde real (x diseño ${m.railL.x})`);
  ok(near(m.railR.right, m.iw / m.scale - 22, 2.5) || near(m.railR.right, parseFloat(m.lpw) - 22, 2.5),
    `raíl derecho anclado al borde real (right diseño ${m.railR.right})`);
  ok(m.scrollW <= m.iw + 1, `sin desborde horizontal (scrollW ${m.scrollW} <= iw ${m.iw})`);
  ok(m.gridCols === 3, `rejilla de 3 columnas (${m.gridCols})`);
  if (w === 1920) await page.screenshot({ path: 'artifacts/visual/panoramica-1920.png' });
  if (w === 3440) await page.screenshot({ path: 'artifacts/visual/panoramica-ultrawide.png' });
  await page.close();
}

/* ---------- 1b. El teletipo usa el ancho real creciente ---------- */
{
  const n1440ref = medidas['1366x768']; // mismo DW 1600 que 1920: comparativa real abajo
  console.log('\n[teletipo] el pie crece con la ventana');
  // En 1366 y 1920 el ancho de diseño es el mismo (1600) pero el real no:
  // el pie real de 2560 debe ser el doble que el de 1280-ish. Comparativa
  // honesta entre resoluciones de distinto DW: ultrawide > 1920 en diseño.
  const d1920 = medidas['1920x1080'], dUW = medidas['3440x1440'];
  ok(dUW.foot.w > d1920.foot.w + 400,
    `el pie usa más ancho de diseño en ultrawide (${dUW.foot.w} vs ${d1920.foot.w})`);
  ok(near(d1920.foot.w, 1600, 2), `el pie cubre el ancho real del lienzo a 1920 (${d1920.foot.w} de 1600)`);
  // Contenido real que antes se truncaba: con un titular largo inyectado,
  // el teletipo alcanza el ancho real disponible — y ese techo crece con
  // la ventana. Se mide el comportamiento, no la expresión CSS.
  async function newsWidthAt(w, h) {
    const page = await openPage(w, h);
    const r = await page.evaluate(() => {
      const tip = document.querySelector('.launcher__tip');
      if (tip) tip.textContent = 'Titular largo del diario: '.repeat(12);
      const n = document.querySelector('.lp__news');
      const scale = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--scale')) || 1;
      return n ? n.getBoundingClientRect().width / scale : 0;
    });
    await page.close();
    return r;
  }
  const nw1920 = await newsWidthAt(1920, 1080);
  const nw1440 = await newsWidthAt(1440, 900);
  ok(nw1920 > 900, `con titular largo el teletipo usa el ancho real a 1920 (${Math.round(nw1920)} de diseño)`);
  ok(nw1920 > nw1440 + 100, `el techo del teletipo crece con la ventana (${Math.round(nw1920)} vs ${Math.round(nw1440)} a 1440)`);
}

/* ---------- 2. 16:10 y estrechas: composición bit a bit ---------- */
for (const [w, h] of [[1440, 900], [1680, 1050], [1400, 1000]]) {
  console.log(`\n[${w}x${h}] marco base`);
  const page = await openPage(w, h);
  const m = await measure(page);
  ok(near(parseFloat(m.lpw), 1440, 1.5), `--lp-w queda en el suelo 1440 (mide ${m.lpw})`);
  ok(near(m.main.w, 1160, 1) && near(m.main.x, 140, 1.5),
    `centro en su sitio de siempre (x diseño ${m.main.x}, ancho ${m.main.w})`);
  ok(near(m.card.w, 373.3, 1), `tarjetas intactas (${m.card.w})`);
  ok(m.scrollW <= m.iw + 1, `sin desborde horizontal (scrollW ${m.scrollW} <= iw ${m.iw})`);
  await page.close();
}

/* ---------- 3. Móvil intacto y mediana no-fluida ---------- */
{
  console.log('\n[700x900] modo fluido móvil');
  const page = await openPage(700, 900);
  const m = await measure(page);
  ok(m.transform === 'none', `.lp sin transform (mide "${m.transform}")`);
  ok(m.gridCols === 2, `rejilla de 2 columnas en fluido (${m.gridCols})`);
  await page.close();
}
{
  // 900×800 NO es fluido desde la corrección del umbral (e997d04: 1100→760px):
  // es escritorio mediano con marco escalado — mismo comportamiento de siempre.
  console.log('\n[900x800] escritorio mediano no-fluido');
  const page = await openPage(900, 800);
  const m = await measure(page);
  ok(near(m.lp.rw, 900, 1.5), `.lp cubre el ancho exacto (${m.lp.rw} de 900)`);
  ok(near(parseFloat(m.lpw), 1440, 1.5), `--lp-w en el suelo 1440 (${m.lpw})`);
  ok(m.scrollW <= m.iw + 1, `sin desborde horizontal (scrollW ${m.scrollW} <= iw ${m.iw})`);
  await page.close();
}

/* ---------- 4. Teclado vivo y entrada al setup ---------- */
{
  console.log('\n[teclado] navegación y entrada');
  const page = await openPage(1920, 1080);
  const selAntes = await page.evaluate(() => document.querySelector('.lp-card.is-sel')?.dataset.idx);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(250);
  const selDespues = await page.evaluate(() => document.querySelector('.lp-card.is-sel')?.dataset.idx);
  ok(selAntes !== selDespues, `flecha mueve la selección (${selAntes} -> ${selDespues})`);
  // Volver a Liga Manager y entrar con Enter
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(200);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1200);
  const setupVisible = await page.evaluate(() => {
    const s = document.querySelector('.setup');
    return !!(s && !s.hidden);
  });
  ok(setupVisible, 'Enter abre el setup desde el launcher');
  await page.screenshot({ path: 'artifacts/visual/panoramica-setup-1920.png' });
  await page.close();
}

await browser.close();

console.log(`\n${pass} PASS, ${fail} FAIL`);
if (errors.length) {
  console.log('ERRORES DE CONSOLA:');
  for (const e of [...new Set(errors)].slice(0, 8)) console.log(' -', e);
}
process.exit(fail || errors.length ? 1 : 0);
