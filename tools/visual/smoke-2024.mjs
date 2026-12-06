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
  const fcb = d.clubs.find((c) => c.club_name === 'FC Barcelona');
  const y = fcb && fcb.squad.find((p) => p.name.includes('Yamal'));
  if (!y) return { error: 'Yamal no está en la plantilla del Barcelona del pack' };
  return { media: y.pcf.media, src: y.pcf.attributes_source, pot: y.pcf.potencial_max };
});
if (pack.error) {
  errors.push(pack.error);
} else {
  console.log(`\n-- Yamal en el pack servido --\n  media=${pack.media} [${pack.src}] pot ${pack.pot}`);
  if (pack.src !== 'sofifa') errors.push(`Yamal attributes_source=${pack.src}: esperada medición directa 'sofifa'`);
  if (pack.media < 79 || pack.media > 86) errors.push(`Yamal media=${pack.media}: esperada ~81-85 (FC 25), no 90 heurístico`);
}
if (flat.max > 92) {
  errors.push(`la mejor media del Madrid es ${flat.max}: nadie debe superar ~92 en FC 25`);
}
console.log(`\nplantilla: n=${flat.n} media min=${flat.min} max=${flat.max}`);

console.log('=== ERRORES (' + errors.length + ') ===');
errors.slice(0, 8).forEach((e) => console.log(' ·', e));
await browser.close();
process.exit(errors.length ? 1 : 0);
