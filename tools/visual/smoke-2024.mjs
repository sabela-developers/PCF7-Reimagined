/* Verificación de la cobertura directa FC 24+ (fuente 3, ver SOFIFA_FUENTE.md)
   en juego. Flujo: launcher → setup → teamsel → año 2024/2025 → Real Madrid →
   SEGUIR → imprime plantilla y mercado con medias. Evidencia esperada
   (realidad conocida de La Liga 2024/25, ratings de lanzamiento FC 25):
   Mbappé 91 (no 93 extrapolado), Vinicius/Bellingham ~90, nadie por encima
   de ~92, Courtois ~89 sin subir eternamente, y en el Barça/mercado Lamine
   Yamal ~81 con medición directa (no heurística). */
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

await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(2000);

// teamsel → temporada 2024/2025 (panel plegable: primero abrir)
const ypanel = page.locator('[data-ts="ypanel"]').first();
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
const yr = page.locator('[data-ts="year:2024/2025"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
else errors.push('no existe el botón de temporada 2024/2025');
await page.screenshot({ path: `${outDir}/fc2024-teamsel.png` });

let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
if (!(await club.count())) club = page.locator('.ts-club').first();
await club.click();
await page.waitForTimeout(500);

await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(7000);
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1200);

const diag = await page.evaluate(() => ({
  season: PCF.DATA.season,
  league: PCF.DATA.leagueName,
  userTeam: PCF.DATA.teams.find((t) => t.id === PCF.DATA.userTeam)?.name,
  squad: PCF.DATA.squad
    .slice()
    .sort((a, b) => b.med - a.med)
    .slice(0, 12)
    .map((p) => `${p.name} (${p.pos}) media=${p.med}`),
  mercado: (PCF.DATA.transfers || [])
    .slice()
    .sort((a, b) => b.med - a.med)
    .slice(0, 12)
    .map((p) => `${p.name} (${p.pos}) media=${p.med} club=${p.club}`),
  fuerzas: PCF.DATA.teams
    .slice()
    .sort((a, b) => b.strength - a.strength)
    .map((t) => `${t.strength} ${t.name}`)
    .slice(0, 6),
}));
console.log('=== LA LIGA 2024/25 EN JUEGO (FC 25 directo) ===');
console.log('equipo:', diag.userTeam, '| temporada:', diag.season, '| liga:', diag.league);
console.log('\n-- plantilla (top 12 por media) --');
diag.squad.forEach((s) => console.log(' ', s));
console.log('\n-- mercado de fichajes (top 12 por media) --');
diag.mercado.forEach((s) => console.log(' ', s));
console.log('\n-- fuerzas de club (top 6) --');
diag.fuerzas.forEach((s) => console.log(' ', s));
await page.screenshot({ path: `${outDir}/fc2024-desk.png` });

// chequeos blandos contra la realidad conocida de FC 25 (lanzamiento)
const flat = await page.evaluate(() => {
  const meds = PCF.DATA.squad.map((p) => p.med);
  return { min: Math.min(...meds), max: Math.max(...meds), n: meds.length };
});
const mbappe = diag.squad.find((s) => s.toLowerCase().includes('mbapp'));
if (!mbappe) errors.push('Mbappé no está en la plantilla del Madrid 2024/25');
else {
  const m = Number(mbappe.match(/media=(\d+)/)?.[1] || 0);
  if (m < 90 || m > 91) errors.push(`Mbappé media=${m}: esperada 90-91 (FC 25 lanzamiento), no 93 extrapolado`);
}
for (const star of ['vinícius', 'bellingham']) {
  if (!diag.squad.join(' ').toLowerCase().includes(star)) {
    errors.push(`no aparece ${star} en el top del Madrid 2024/25`);
  }
}
// Yamal (media 81) no entra en el mercado en juego: el mercado se limita a los
// 12 mejores de otros equipos (tope 4 por posición y los DEL de 84+ lo llenan).
// Su sanidad se verifica sobre el pack servido por el propio servidor — es el
// mismo del que arranca el juego.
const pack = await page.evaluate(async () => {
  const r = await fetch('/data/seasons/ESP-LL-2024-25.json');
  if (!r.ok) return { error: 'pack no servido: ' + r.status };
  const d = await r.json();
  const out = {};
  for (const c of d.clubs) {
    for (const p of c.squad) {
      if (p.name.includes('Yamal')) out.yamal = p;
      if (p.name.includes('Endrick')) out.endrick = p;
      if (p.name.includes('Güler')) out.guler = p;
      if (p.name.includes('Lewandowski')) out.lewa = p;
    }
  }
  const y = out.yamal;
  if (!y) return { error: 'Yamal no está en la plantilla del Barcelona del pack' };
  const rd = (p) => p && { media: p.pcf.media, src: p.pcf.attributes_source, pot: p.pcf.potencial_max, age: p.age_in_season };
  return { yamal: rd(y), endrick: rd(out.endrick), guler: rd(out.guler), lewa: rd(out.lewa) };
});
if (pack.error) {
  errors.push(pack.error);
} else {
  const y = pack.yamal;
  console.log(`\n-- Yamal en el pack servido --\n  media=${y.media} [${y.src}] pot ${y.pot}`);
  if (y.src !== 'sofifa') errors.push(`Yamal attributes_source=${y.src}: esperada medición directa 'sofifa'`);
  if (y.media < 79 || y.media > 86) errors.push(`Yamal media=${y.media}: esperada ~81-85 (FC 25), no 90 heurístico`);
  /* slice I.7 (2026-12-12): el potencial de los juveniles con carrera
     censurada se rescata con la evidencia vecina — Yamal tenía pot 89 por
     pico censurado y el pot real de FC26 del mismo pid es 95. Los rangos
     llevan margen por revisiones de la fuente, pero el contrato es «techo
     real de la evidencia, nunca el pico censurado». */
  if (y.pot < 90 || y.pot > 96) errors.push(`Yamal pot=${y.pot}: esperado ~95 (evidencia vecina FC26), no 89 censurado`);
  if (!pack.endrick) {
    errors.push('Endrick no está en la plantilla del Madrid 2024/25 del pack');
  } else {
    console.log(`-- Endrick --\n  media=${pack.endrick.media} [${pack.endrick.src}] pot ${pack.endrick.pot}`);
    if (pack.endrick.pot < 88 || pack.endrick.pot > 93) {
      errors.push(`Endrick pot=${pack.endrick.pot}: esperado ~91 (pot real FC26), no 77=media censurado`);
    }
  }
  if (pack.guler) {
    console.log(`-- Güler --\n  media=${pack.guler.media} [${pack.guler.src}] pot ${pack.guler.pot}`);
    if (pack.guler.pot < 84 || pack.guler.pot > 90) {
      errors.push(`Güler pot=${pack.guler.pot}: esperado ~87-89 (evidencia vecina), no 81 censurado`);
    }
  }
  /* control negativo de veteranos: pasados los 24 el potential es la propia
     media — la evidencia vecina NO se consulta (la validación midió que
     para 28+ la regla media=pot es casi exacta y la vecina solo añade
     ruido). */
  if (pack.lewa) {
    console.log(`-- Lewandowski (control veterano) --\n  media=${pack.lewa.media} pot ${pack.lewa.pot}`);
    if (pack.lewa.pot !== pack.lewa.media) {
      errors.push(`Lewandowski pot=${pack.lewa.pot} != media=${pack.lewa.media}: el veterano no debe ganar potential de vecinas`);
    }
  }
}
if (flat.max > 92) {
  errors.push(`la mejor media del Madrid es ${flat.max}: nadie debe superar ~92 en FC 25`);
}
console.log(`\nplantilla: n=${flat.n} media min=${flat.min} max=${flat.max}`);

console.log('=== ERRORES (' + errors.length + ') ===');
errors.slice(0, 8).forEach((e) => console.log(' ·', e));
await browser.close();
process.exit(errors.length ? 1 : 0);
