/* Verificación end-to-end de ENTRENADORES REALES en la Base de datos
   (ladrillo export_coaches: el qid enlaza club-temporada con la ficha).
   Flujo: launcher → Base de datos → temporada 2000/2001 → Real Madrid →
   Plantilla → el cuadro de entrenador debe decir «Vicente del Bosque»
   (nunca el texto de ejemplo inventado) → ficha del entrenador.
   Barcelona: Serra Ferrer. Valencia: Cúper. Negative checks: el texto
   «Texto de ejemplo» no debe aparecer en ninguna parte.
   Capturas en artifacts/visual/entrenador-*.png. Sale 1 si hay errores.
   Uso: node tools/visual/smoke-entrenador.mjs [url] */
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

const url = process.argv[2] || 'http://127.0.0.1:5173/';
const outDir = 'artifacts/visual';
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 150)); });
const check = (cond, msg) => { console.log((cond ? ' PASS ' : ' FAIL ') + msg); if (!cond) errors.push(msg); };

await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(1000);

// launcher → Base de datos
await page.locator('[data-lmod="basedatos"]').first().click();
await page.waitForTimeout(2500);

// Navegar hasta 2000/2001 con las flechas (no hay salto directo en la barra)
const seasonLabel = () => page.evaluate(() => document.querySelector('.db-season__label b')?.textContent || '');
let season = await seasonLabel();
console.log('temporada inicial de la DB:', season);
let guard = 60;
while (season !== '2000/2001' && guard-- > 0) {
  await page.locator('[data-db="yprev"]').first().click();
  await page.waitForTimeout(150);
  season = await seasonLabel();
}
check(season === '2000/2001', 'navegado a 2000/2001 en la base de datos');
await page.waitForTimeout(2500); // carga perezosa del pack

/* --- Real Madrid: Vicente del Bosque --- */
async function verEntrenador(clubQid, clubFrag, esperado) {
  const btn = page.locator(`[data-db="club:${clubQid}"]:visible`).first();
  if (!(await btn.count())) { errors.push('no aparece ' + clubFrag + ' en 2000/2001'); return; }
  await btn.click();
  await page.waitForTimeout(1300);
  // entrar en la plantilla
  const sq = page.locator('[data-db="squad"]:visible').first();
  if (!(await sq.count())) { errors.push('no está el botón Plantilla de ' + clubFrag); return; }
  await sq.click();
  await page.waitForTimeout(1300);
  const coachName = await page.evaluate(() => document.querySelector('.db-coachcard__n')?.textContent || '');
  console.log(`  entrenador de ${clubFrag}: "${coachName}"`);
  check(coachName.includes(esperado), `${clubFrag}: el cuadro de entrenador dice "${coachName}", esperaba "${esperado}"`);
  check(!/texto de ejemplo/i.test(coachName), clubFrag + ': el entrenador no es el texto de ejemplo inventado');

  // ficha del entrenador
  const cbtn = page.locator('[data-db="coach"]:visible').first();
  if (await cbtn.count()) {
    await cbtn.click();
    await page.waitForTimeout(1100);
    await page.screenshot({ path: `${outDir}/entrenador-${esperado.replace(/\s+/g, '-').toLowerCase()}.png` });
    // el titular con el nombre vive fuera del contenedor principal: body entero
    const ficha = await page.evaluate(() => document.body.textContent);
    check(!/Texto de ejemplo/.test(ficha || ''), clubFrag + ': la ficha del entrenador no usa texto de ejemplo inventado');
    // la cabecera pinta el nombre en mayúsculas: comparación insensible a caso
    const apellido = esperado.split(' ').pop().toLowerCase();
    check((ficha || '').toLowerCase().includes(apellido), clubFrag + ': la ficha nombra a ' + esperado);
  }
  // volver a la lista de clubes: atrás en bucle hasta ver la rejilla
  for (let k = 0; k < 5; k++) {
    if (await page.locator('[data-db^="club:"]:visible').count()) break;
    const back = page.locator('[data-db="back"]:visible').first();
    if (!(await back.count())) break;
    await back.click().catch(() => {});
    await page.waitForTimeout(600);
  }
}

console.log('=== ENTRENADORES REALES 2000/01 ===');
// la DB presenta los nombres oficiales de los clubes
await verEntrenador('Q8682', 'Real Madrid', 'Vicente del Bosque');
await verEntrenador('Q7156', 'Barcelona', 'Serra Ferrer');
await verEntrenador('Q10333', 'Valencia', 'Cúper');

console.log('=== ERRORES (' + errors.length + ') ===');
errors.slice(0, 8).forEach((e) => console.log(' ·', e));
await browser.close();
process.exit(errors.length ? 1 : 0);
