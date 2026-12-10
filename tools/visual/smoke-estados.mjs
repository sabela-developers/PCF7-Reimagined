/* Verificación end-to-end del ESTADO REAL DE PLANTILLA en la Base de datos
   (spec ROADMAP 2026-12-08: la leyenda continúa/nuevo fichaje/ascendido del
   filial/baja viva con datos reales — antes solo vivía en los de ejemplo).

   Flujo: launcher → Base de datos → 2010/2011 → Real Madrid → Plantilla.
   Positivos duros contra la verdad histórica del verano de 2010:
   · diff T-1→T (packs 2009/10 + 2010/11):
     — Özil fichó del Werder → marca «new»
     — Morata subió del filial → marca «up» (hg0 + llegada esta temporada)
     — Casillas seguía → marca «cont»
     — Raúl se fue al Schalke → aparece en la vista como «down» aunque ya
       no es de la plantilla, junto a Guti / Van Nistelrooy / Van der Vaart
   · la cabecera de columna solo cuenta la plantilla vigente
   Fallback sin pack T-1: en 2000/2001 (primera temporada del registro, no
   existe pack 1999/2000) la regla del año de llegada sigue marcando los
   fichajes — Figo (j=2000, pcl=Barcelona) sale «new», Casillas «cont» — y
   NO puede aparecer ninguna baja (límite honesto documentado).
   Capturas en artifacts/visual/estados-*.png */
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
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 150)); });

await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(1000);

// launcher → Base de datos
await page.locator('[data-lmod="basedatos"]').first().click();
await page.waitForTimeout(2500);

console.log('=== ESTADO REAL DE PLANTILLA · BASE DE DATOS ===');

const seasonLabel = () => page.evaluate(() => document.querySelector('.db-season__label b')?.textContent || '');
async function gotoSeason(target) {
  let season = await seasonLabel();
  let guard = 60;
  while (season !== target && guard-- > 0) {
    await page.locator('[data-db="yprev"]').first().click();
    await page.waitForTimeout(150);
    season = await seasonLabel();
  }
  if (season !== target) errors.push(`no se pudo navegar a ${target} (actual: ${season})`);
  await page.waitForTimeout(2500); // el pack se carga perezoso al llegar
  return season;
}

/* Filas de la plantilla en pantalla: nombre propio en minúsculas y marca
   de estado. OJO: se compara contra .db-pl__n, no contra la fila entera —
   «raúl» como substring choca con Raúl Albiol (compañero de plantilla). */
const rowsState = () => page.evaluate(() => [...document.querySelectorAll('.db-pl')].map((b) => ({
  txt: b.textContent.toLowerCase(),
  name: (b.querySelector('.db-pl__n')?.textContent || '').trim().toLowerCase(),
  mark: ((b.querySelector('.db-mark') || {}).className || '').match(/db-mark--(\w+)/)?.[1] || 'none',
})));
const rowOf = (rows, needle) => rows.find((r) => r.name.includes(needle));
/* Nombre exacto: para los monónimos (Raúl) el substring no basta. */
const rowExact = (rows, needle) => rows.find((r) => r.name === needle);

/* ---------- 1) La Liga 2010/2011 · Real Madrid · diff T-1→T ---------- */
await gotoSeason('2010/2011');
const clubBtn = page.locator('[data-db="club:Q8682"]').first();
if (!(await clubBtn.count())) {
  errors.push('no aparece el Real Madrid (Q8682) en la lista de clubes de 2010/2011');
} else {
  await clubBtn.click();
  await page.waitForTimeout(1200);
  await page.locator('[data-db="squad"]').first().click();
  await page.waitForTimeout(1500);
}

// Esperar primero la plantilla real (pack 2010/11) y luego las bajas, que
// exigen la descarga del pack 2009/10 y el repintado perezoso.
let rows = [];
let ok = false;
for (let i = 0; i < 40 && !ok; i++) {
  rows = await rowsState();
  ok = rowOf(rows, 'casillas') && rows.some((r) => r.mark === 'down');
  if (!ok) await page.waitForTimeout(500);
}
await page.screenshot({ path: `${outDir}/estados-madrid-2010.png` });

console.log('\n-- marcas en la plantilla del Real Madrid 2010/2011 --');
const interes = ['casillas', 'özil', 'morata', 'raúl', 'guti', 'nistelrooy', 'vaart', 'di maría', 'khedira', 'adán'];
for (const n of interes) {
  const r = n === 'raúl' ? rowExact(rows, n) : rowOf(rows, n);
  console.log(`  ${n}: ${r ? r.mark : 'NO APARECE'}`);
}
const nDown = rows.filter((r) => r.mark === 'down').length;
const nNew = rows.filter((r) => r.mark === 'new').length;
const nUp = rows.filter((r) => r.mark === 'up').length;
const nCont = rows.filter((r) => r.mark === 'cont').length;
console.log(`  totales: cont=${nCont} new=${nNew} up=${nUp} down=${nDown} filas=${rows.length}`);

if (!rows.length) errors.push('la plantilla del Madrid 2010/2011 no pinta filas');
// continúa: Casillas estaba en 2009/10 y sigue
if (rowOf(rows, 'casillas')?.mark !== 'cont') errors.push('Casillas debería ser «cont» en 2010/2011');
// nuevo fichaje: Özil llegó del Werder en verano 2010
if (rowOf(rows, 'özil')?.mark !== 'new') errors.push('Özil debería ser «new» en 2010/2011');
if (rowOf(rows, 'khedira')?.mark !== 'new') errors.push('Khedira debería ser «new» en 2010/2011');
// ascendido del filial: Morata y Adán subieron del Castilla esa temporada
if (rowOf(rows, 'morata')?.mark !== 'up') errors.push('Morata debería ser «up» en 2010/2011');
if (rowOf(rows, 'adán')?.mark !== 'up') errors.push('Adán debería ser «up» en 2010/2011');
// bajas del verano: Raúl, Guti, Van Nistelrooy y Van der Vaart se fueron
for (const n of ['raúl', 'guti', 'nistelrooy', 'vaart']) {
  const r = n === 'raúl' ? rowExact(rows, n) : rowOf(rows, n);
  if (r?.mark !== 'down') errors.push(`${n} debería aparecer como «down» en 2010/2011`);
}
if (nDown < 4) errors.push(`se esperaban al menos 4 bajas en el Madrid 2010/2011, hay ${nDown}`);
// coherencia: las bajas no entran en el contador de plantilla vigente
const contCols = await page.evaluate(() => [...document.querySelectorAll('.db-col h3 b')].map((b) => parseInt(b.textContent, 10) || 0));
const vigente = rows.filter((r) => r.mark !== 'down').length;
const sumaCols = contCols.reduce((a, b) => a + b, 0);
console.log(`  contadores de columna: ${contCols.join('+')} = ${sumaCols} (vigente ${vigente})`);
if (sumaCols !== vigente) errors.push(`los contadores de columna (${sumaCols}) no cuadran con la plantilla vigente (${vigente})`);
// la leyenda sigue mostrando los cuatro estados
const legend = await page.locator('.db-legend span').count();
if (legend !== 4) errors.push(`la leyenda debería tener 4 entradas, tiene ${legend}`);

/* ---------- 2) La Liga 2000/2001 · fallback sin pack T-1 ---------- */
console.log('\n-- fallback 2000/2001 (no existe pack 1999/2000) --');
await gotoSeason('2000/2001');
// seguimos dentro de la ficha del Madrid: la vista plantilla se repinta sola
let rows00 = [];
ok = false;
for (let i = 0; i < 30 && !ok; i++) {
  rows00 = await rowsState();
  ok = rowOf(rows00, 'figo') && rowOf(rows00, 'casillas');
  if (!ok) await page.waitForTimeout(500);
}
await page.screenshot({ path: `${outDir}/estados-madrid-2000.png` });
for (const n of ['figo', 'casillas', 'raúl', 'makélélé']) {
  const r = n === 'raúl' ? rowExact(rows00, n) : rowOf(rows00, n);
  console.log(`  ${n}: ${r ? r.mark : 'NO APARECE'}`);
}
const down00 = rows00.filter((r) => r.mark === 'down').length;
console.log(`  bajas pintadas en 2000/2001: ${down00} (deben ser 0)`);

// Figo llegó del Barcelona en verano de 2000 → nuevo fichaje por la regla j
if (rowOf(rows00, 'figo')?.mark !== 'new') errors.push('Figo debería ser «new» en 2000/2001 (fallback f.j)');
// Makélélé también fichó en 2000 (del Celta)
if (rowOf(rows00, 'makélélé')?.mark !== 'new') errors.push('Makélélé debería ser «new» en 2000/2001 (fallback f.j)');
// Casillas debutó en 1999 → continúa
if (rowOf(rows00, 'casillas')?.mark !== 'cont') errors.push('Casillas debería ser «cont» en 2000/2001 (fallback f.j)');
// Raúl es de la casa y sigue en 2000/01: aquí NO puede ser baja
if (rowExact(rows00, 'raúl')?.mark !== 'cont') errors.push('Raúl debería ser «cont» en 2000/2001 (fallback f.j)');
// límite honesto: sin pack de la temporada anterior no se pintan bajas
if (down00 !== 0) errors.push(`en 2000/2001 no debería haber bajas pintadas y hay ${down00}`);

await browser.close();
console.log('\n' + (errors.length ? `FALLOS (${errors.length}):\n - ` + errors.join('\n - ') : 'SMOKE-ESTADOS: VERDE'));
process.exit(errors.length ? 1 : 0);
