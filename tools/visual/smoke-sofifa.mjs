/* Verificación de medias reales FIFA/FC en juego (ladrillo SoFIFA).
   Flujo: launcher → setup → teamsel → año 18/19 → FC Barcelona → SEGUIR →
   imprime la plantilla con medias (Messi debe salir ~94) y el mercado de
   fichajes (los mejores de la liga: medias reales, no planas). */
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

// teamsel → temporada 2018/2019 (panel plegable: primero abrir)
const ypanel = page.locator('[data-ts="ypanel"]').first();
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
const yr = page.locator('[data-ts="year:2018/2019"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
else errors.push('no existe el botón de temporada 2018/2019');
await page.screenshot({ path: `${outDir}/sofifa-teamsel.png` });

let club = page.locator('.ts-club', { hasText: 'Barsalona' }).first();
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
    .slice(0, 10)
    .map((p) => `${p.name} (${p.pos}) media=${p.med}`),
  mercado: (PCF.DATA.transfers || [])
    .slice()
    .sort((a, b) => b.med - a.med)
    .slice(0, 10)
    .map((p) => `${p.name} (${p.pos}) media=${p.med} club=${p.club}`),
  fuerzas: PCF.DATA.teams
    .slice()
    .sort((a, b) => b.strength - a.strength)
    .map((t) => `${t.strength} ${t.name}`)
    .slice(0, 6),
}));
console.log('=== LA LIGA 2018/19 EN JUEGO ===');
console.log('equipo:', diag.userTeam, '| temporada:', diag.season, '| liga:', diag.league);
console.log('\n-- plantilla (top 10 por media) --');
diag.squad.forEach((s) => console.log(' ', s));
console.log('\n-- mercado de fichajes (top 10 por media) --');
diag.mercado.forEach((s) => console.log(' ', s));
console.log('\n-- fuerzas de club (top 6) --');
diag.fuerzas.forEach((s) => console.log(' ', s));
await page.screenshot({ path: `${outDir}/sofifa-desk.png` });

// chequeos blandos de coherencia
const flat = await page.evaluate(() => {
  const meds = PCF.DATA.squad.map((p) => p.med);
  return { min: Math.min(...meds), max: Math.max(...meds), n: meds.length };
});
if (flat.max < 88) errors.push(`la mejor media de la plantilla del Barça es ${flat.max}: esperada ~90+ (medidas planas?)`);
console.log(`\nplantilla: n=${flat.n} media min=${flat.min} max=${flat.max}`);

console.log('=== ERRORES (' + errors.length + ') ===');
errors.slice(0, 8).forEach((e) => console.log(' ·', e));
await browser.close();
process.exit(errors.length ? 1 : 0);
