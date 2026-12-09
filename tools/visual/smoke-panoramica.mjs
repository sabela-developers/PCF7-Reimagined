/* Verificación end-to-end de la COMPOSICIÓN PANORÁMICA del launcher
   (ladrillo 2026-12-09): en ventanas más anchas que el marco 16:10 el ancho
   de diseño del launcher crece con la proporción real (--lp-w) y el interior
   se reparte — el escenario cubre el viewport EXACTO sin bandas de estadio
   de relleno y sin deformar (el alto de diseño es siempre 900 y la escala
   uniforme no cambia de valor). El manager NO se toca: prueba de concepto
   acotada al launcher.
   Comprueba:
   1. 1920×1080, 2560×1440 y 1366×768 (16:9): .lp cubre el viewport exacto
      (x=0, ancho=viewport, alto=viewport) y la zona central ensancha más
      allá de los 1160px de diseño del marco base.
   2. 1440×900 y 1680×1050 (16:10 exacto): composición idéntica a la de
      siempre (main en 1160 de diseño).
   3. 1400×1000 (más estrecho que el marco): comportamiento de antes —
      el ancho manda, bandas horizontales como siempre, sin desbordes.
   4. Modo fluido de móvil intacto (900×800): .lp al 100% sin transform.
   5. Navegación de teclado viva (flecha cambia la selección) y entrada
      real al setup pulsando Enter con Liga Manager seleccionado.
   6. Sin errores de consola en ninguna resolución.
   Uso: node tools/visual/smoke-panoramica.mjs [url] */
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((c) => existsSync(c));
if (!executablePath) throw new Error('No Chrome/Edge');

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const outDir = 'artifacts/visual';
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath, headless: true });
const errors = [];
const fails = [];
const check = (cond, msg) => { if (!cond) fails.push(msg); };

const medir = () => {
  const lp = document.querySelector('.lp');
  const r = lp.getBoundingClientRect();
  const main = document.querySelector('.lp__main');
  const mr = main ? main.getBoundingClientRect() : null;
  const grid = document.querySelector('.lp__grid');
  const cols = grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').length : 0;
  return {
    lpX: Math.round(r.x), lpY: Math.round(r.y), lpW: Math.round(r.width), lpH: Math.round(r.height),
    mainW: mr ? Math.round(mr.width) : -1,
    cols,
    transform: getComputedStyle(lp).transform,
    vw: innerWidth, vh: innerHeight,
    lpwProp: getComputedStyle(document.documentElement).getPropertyValue('--lp-w').trim(),
    scale: getComputedStyle(document.documentElement).getPropertyValue('--scale').trim(),
  };
};

for (const [w, h, nombre] of [[1920, 1080, '1920'], [2560, 1440, '2560'], [1366, 768, '1366'], [1440, 900, '1440'], [1680, 1050, '1680'], [1400, 1000, '1400x1000'], [900, 800, 'movil']]) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
  page.on('pageerror', (err) => errors.push(`${nombre} PAGEERROR: ` + err.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(`${nombre}: ` + m.text().slice(0, 160)); });
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3200);
  const m = await page.evaluate(medir);
  console.log(`${nombre}:`, JSON.stringify(m));

  const esPano = [1920, 2560, 1366].includes(w);
  if (esPano) {
    check(m.lpX === 0 && m.lpW === w, `${nombre}: el launcher no cubre el ancho real (x=${m.lpX}, w=${m.lpW} vs ${w})`);
    check(m.lpY === 0 && m.lpH === h, `${nombre}: el launcher no cubre el alto real (y=${m.lpY}, h=${m.lpH} vs ${h})`);
    /* la zona central ensancha con el marco: a 16:9 son 1300px de diseño
       (vs 1160 del marco base); en px reales depende de la escala */
    const scale = parseFloat(m.scale);
    const mainDisenyo = m.mainW / scale;
    check(mainDisenyo > 1200, `${nombre}: la zona central no ensancha (${Math.round(mainDisenyo)}px de diseño)`);
  }
  if (w === 1440 || w === 1680) {
    const scale = parseFloat(m.scale);
    const mainDisenyo = m.mainW / scale;
    check(Math.abs(mainDisenyo - 1160) < 2, `${nombre}: el marco base/16:10 debe componer como siempre (${Math.round(mainDisenyo)} vs 1160)`);
    check(m.lpX === 0 && m.lpW === w, `${nombre}: a 16:10 el marco llena el ancho exacto (x=${m.lpX}, w=${m.lpW})`);
  }
  if (nombre === '1400x1000') {
    /* más estrecho que el marco: el ancho manda y sobra altura (letterbox
       de siempre), pero nada desborda horizontalmente */
    check(m.lpW === w, `${nombre}: el ancho debe ajustar exacto (w=${m.lpW})`);
    check(m.lpH < h, `${nombre}: debe sobrar altura como antes (h=${m.lpH} vs ${h})`);
  }
  if (nombre === 'movil') {
    check(m.transform === 'none', `movil: el modo fluido no usa transform (${m.transform})`);
    check(m.lpW === w, `movil: el launcher llena la ventana (w=${m.lpW})`);
  }
  if (nombre === '1920') {
    /* teclado vivo: la flecha derecha cambia la tarjeta seleccionada y
       Enter abre el setup con Liga Manager */
    await page.screenshot({ path: `${outDir}/panoramica-1920.png` });
    const selAntes = await page.evaluate(() => document.querySelector('.lp-card.is-sel [data-lmod], .lp-card.is-sel')?.getAttribute('data-lmod'));
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(400);
    const selDespues = await page.evaluate(() => document.querySelector('.lp-card.is-sel')?.getAttribute('data-lmod'));
    console.log('teclado: selección', selAntes, '->', selDespues);
    check(selAntes !== selDespues, 'la flecha derecha no movió la selección');
    /* volver a Liga Manager y entrar con Enter */
    await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(300);
    const esManager = await page.evaluate(() => document.querySelector('.lp-card.is-sel')?.getAttribute('data-lmod'));
    check(esManager === 'manager', `la selección no volvió a Liga Manager (${esManager})`);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1500);
    const setupVisible = await page.evaluate(() => !!(PCF.setup && PCF.setup.visible));
    check(setupVisible, 'Enter no abrió el setup desde Liga Manager');
    await page.screenshot({ path: `${outDir}/panoramica-setup.png` });
  }
  await page.close();
}

console.log('\n=== RESULTADO ===');
if (errors.length) console.log('ERRORES JS:', errors.slice(0, 6).join(' | '));
if (fails.length) { console.log('FALLOS:'); fails.forEach(f => console.log(' -', f)); }
else if (!errors.length) console.log('PANORÁMICA OK — sin fallos ni errores de consola');
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
