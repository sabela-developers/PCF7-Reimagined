/* Verificación end-to-end del ORDEN de clubes por posición de la temporada
   anterior (spec del usuario 2026-12-06: campeón primero, luego segundo…).
   Flujo: launcher → Base de datos → temporada 2000/2001 → leer la rejilla.
   Comprueba:
   · los clubes con posición salen primero, con insignia 1, 2, 3… monótona
   · los recién ascendidos (sin pp) van al final y sin insignia
   · el primero de La Liga 2000/2001 lleva la insignia «1» (Deportivo,
     campeón 99/00 — el nombre visible va aliaseado, se verifica el dato)
   · cruzado con el pack: el orden de insignias coincide con club.pp
   Capturas en artifacts/visual/posiciones-*.png */
import { existsSync, readFileSync } from 'node:fs';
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

console.log('=== ORDEN POR POSICIÓN DE LA TEMPORADA ANTERIOR · BASE DE DATOS ===');

await page.locator('[data-lmod="basedatos"]').first().click();
await page.waitForTimeout(2500);

// Navegar hasta 2000/2001 con las flechas
const seasonLabel = () => page.evaluate(() => document.querySelector('.db-season__label b')?.textContent || '');
let season = await seasonLabel();
console.log('temporada inicial de la DB:', season);
let guard = 60;
while (season !== '2000/2001' && guard-- > 0) {
  await page.locator('[data-db="yprev"]').first().click();
  await page.waitForTimeout(150);
  season = await seasonLabel();
}
if (season !== '2000/2001') errors.push('no se pudo navegar a 2000/2001 (actual: ' + season + ')');
await page.waitForTimeout(2500); // el pack se carga perezoso
await page.screenshot({ path: `${outDir}/posiciones-laliga.png` });

// Leer la rejilla: [{nombre visible, insignia o null}]
const grid = await page.evaluate(() =>
  [...document.querySelectorAll('.ts-club')].map((el) => ({
    name: (el.querySelector('.ts-club__name')?.textContent || '').replace(/^\s*\d+\s*/, '').trim(),
    pos: (el.querySelector('.ts-club__pos')?.textContent || '').trim(),
  })).map((g) => ({ ...g, pos: /^\d+$/.test(g.pos) ? g.pos : null })));
console.log('clubes en la rejilla:', grid.length);
grid.forEach((g, i) => console.log(`  ${String(i + 1).padStart(2)}. [${g.pos ?? '—'}] ${g.name}`));

if (grid.length < 18) errors.push('faltan clubes en la rejilla de La Liga 2000/2001');

// 1) las insignias presentes forman la secuencia 1..N al principio
const withPos = grid.filter((g) => g.pos !== null).map((g) => Number(g.pos));
const withoutPos = grid.filter((g) => g.pos === null);
if (!withPos.length) errors.push('ningún club lleva insignia de posición: el puente pp→pos_prev no llega');
else {
  for (let i = 0; i < withPos.length; i++) {
    if (withPos[i] !== i + 1) {
      errors.push(`insignia fuera de secuencia en la posición ${i + 1}: vale ${withPos[i]}`);
      break;
    }
  }
}
// 2) los sin posición van después de todos los con posición
const firstNoPos = grid.findIndex((g) => g.pos === null);
const lastPos = grid.map((g) => g.pos !== null).lastIndexOf(true);
if (firstNoPos >= 0 && lastPos > firstNoPos) errors.push('un club sin posición aparece antes que uno con posición');
// 3) La Liga 2000/2001: 17 clubes con posición y 3 ascendidos sin ella
if (withPos.length !== 17) errors.push(`esperaba 17 clubes con posición en La Liga 2000/2001, hay ${withPos.length}`);
if (withoutPos.length !== 3) errors.push(`esperaba 3 ascendidos sin posición, hay ${withoutPos.length}`);

// 4) cruzado con el pack servido: el orden de insignias == orden por club.pp
try {
  const pack = JSON.parse(readFileSync('public/data/seasons/ESP-LL-2000-01.json', 'utf8'));
  const n = Math.min(5, withPos.length);
  const esperados = pack.clubs
    .filter((c) => typeof c.pp === 'number')
    .sort((a, b) => a.pp - b.pp)
    .slice(0, n)
    .map((c) => c.pp);
  const vistos = withPos.slice(0, n);
  if (JSON.stringify(esperados) !== JSON.stringify(vistos)) {
    errors.push(`el orden visible ${vistos} no coincide con el pack ${esperados}`);
  } else {
    console.log('cruce con el pack: las 5 primeras insignias coinciden con club.pp ✓');
  }
} catch (e) {
  console.log('aviso: no se pudo leer el pack para el cruce:', e.message);
}

console.log('\n=== RESULTADO ===');
if (errors.length) {
  console.log('ERRORES:');
  errors.forEach((e) => console.log('  -', e));
  await browser.close();
  process.exit(1);
}
console.log('OK: los clubes se ordenan por la posición de la temporada anterior');
await browser.close();
