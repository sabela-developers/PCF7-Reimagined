/* Verificación de temporada retro (2000/01) + simulación de partido.
   Flujo: launcher → setup → teamsel → año 00/01 → Real Madrid → SEGUIR →
   despacho → SEGUIR (jugar partido) → capturar resultado. */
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

// launcher → Liga Manager
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
// setup → SEGUIR
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(2000);

// teamsel → temporada 2000/2001 (el selector vive en un panel plegable)
const ypanel = page.locator('[data-ts="ypanel"]').first();
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
else errors.push('no existe el botón de temporada 2000/2001');
await page.screenshot({ path: `${outDir}/retro-teamsel.png` });

// España ya viene seleccionada por defecto; elegir Real Madrid
let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
if (!(await club.count())) club = page.locator('.ts-club').first();
await club.click();
await page.waitForTimeout(500);

// SEGUIR → recarga con payload
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(7000);
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1200);

const diag = await page.evaluate(() => ({
  booted: PCF.packboot.booted(),
  season: PCF.DATA.season,
  league: PCF.DATA.leagueName,
  userTeam: PCF.DATA.teams.find((t) => t.id === PCF.DATA.userTeam)?.name,
  teams: PCF.DATA.teams.length,
  squad: PCF.DATA.squad.map((p) => `${p.num} ${p.name} (${p.pos} ${p.med})`).slice(0, 8),
  opponents: PCF.DATA.teams.slice(0, 6).map((t) => t.name),
}));
console.log('=== ARRANQUE RETRO ===');
console.log(JSON.stringify(diag, null, 1));
await page.screenshot({ path: `${outDir}/retro-desk.png` });

// Jugar el primer partido: botón SEGUIR del despacho
const play = page.locator('#btn-play').first();
if (await play.count()) {
  await play.click();
  await page.waitForTimeout(1500);
  // la previa ofrece resultado rápido: lo usamos para verificar la simulación
  const quick = page.locator('button:has-text("RESULTADO RÁPIDO"), button:has-text("Resultado rápido")').first();
  if (await quick.count()) { await quick.click(); }
  await page.waitForTimeout(6000);
  await page.screenshot({ path: `${outDir}/retro-match.png` });
  const state = await page.evaluate(() => {
    const s = PCF.league.state;
    return {
      ev: s.ev,
      played: Object.keys(s.played).length,
      lastMatch: s.lastMatch,
      money: Math.round(s.money),
    };
  });
  console.log('=== TRAS SEGUIR ===');
  console.log(JSON.stringify(state, null, 1));
} else errors.push('no está el botón SEGUIR del despacho');

console.log('=== ERRORES (' + errors.length + ') ===');
errors.slice(0, 8).forEach((e) => console.log(' ·', e));
await browser.close();
process.exit(errors.length ? 1 : 0);
