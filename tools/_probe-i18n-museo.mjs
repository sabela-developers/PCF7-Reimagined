// Sonda de inventario i18n de la BASE DE DATOS + MUSEO: recorre todas las
// vistas en italiano y vuelca PCF.i18n.missing — atrapa tambien las claves
// variables (etiquetas de campo, cabeceras de tabla, posiciones finas,
// regiones del atlas) invisibles al extractor estatico.
// Uso: node tools/_probe-i18n-museo.mjs [url]
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((c) => existsSync(c));
if (!executablePath) throw new Error('No Chrome/Edge');

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForTimeout(1200);

// launcher → Base de datos
await page.locator('[data-lmod="basedatos"]').first().click();
await page.waitForTimeout(2500);

// navegar a 2000/2001 con las flechas
const seasonLabel = () => page.evaluate(() => document.querySelector('.db-season__label b')?.textContent || '');
let season = await seasonLabel();
let guard = 60;
while (season !== '2000/2001' && guard-- > 0) {
  await page.locator('[data-db="yprev"]').first().click();
  await page.waitForTimeout(150);
  season = await seasonLabel();
}
console.log('temporada:', season);
await page.waitForTimeout(2500); // pack perezoso

// idioma italiano y registro limpio
await page.evaluate(() => { PCF.i18n.setLang('it'); PCF.i18n.missing.clear(); });

const fase = async (nombre, fn) => {
  try { await fn(); } catch (e) { errors.push(nombre + ': ' + e.message.slice(0, 120)); }
  await page.waitForTimeout(450);
};
const dump = async (tag) => {
  const miss = await page.evaluate(() => [...PCF.i18n.missing]);
  console.log(`\n### ${tag} (${miss.length})`);
  miss.forEach((k) => console.log('  ' + JSON.stringify(k)));
  await page.evaluate(() => PCF.i18n.missing.clear());
};

// 1) atlas de clubes: regiones + panel de temporada
await fase('regiones', async () => {
  for (const r of ['mundo', 'america_sur', 'africa', 'asia', 'oceania', 'america_norte', 'europa']) {
    const b = page.locator(`[data-db="region:${r}"]`).first();
    if (await b.count()) { await b.click(); await page.waitForTimeout(320); }
  }
});
await fase('ypanel', async () => {
  const y = page.locator('[data-db="ypanel"]').first();
  if (await y.count()) { await y.click(); await page.waitForTimeout(500); await y.click(); }
});
await dump('atlas');

// 2) ficha del club Real Madrid
await fase('club', async () => { await page.locator('[data-db="club:Q8682"]').first().click(); await page.waitForTimeout(1400); });
await dump('club');

// 3) palmarés/museo: sala, vitrina, ficha ampliada, cambio de sala
await fase('honours', async () => { await page.locator('[data-db="honours"]').first().click(); await page.waitForTimeout(1800); });
await fase('vitrina', async () => {
  const v = page.locator('.museum-case').first();
  if (await v.count()) { await v.click({ timeout: 8000 }).catch(() => {}); await page.waitForTimeout(500); }
  const z = page.locator('[data-m="zoom"]').first();
  if (await z.count()) { await z.click().catch(() => {}); await page.waitForTimeout(600); }
});
await fase('sala-next', async () => { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(900); });
await fase('sala-prev', async () => { await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(700); });
await fase('cerrar-detalle', async () => { await page.keyboard.press('Escape'); });
await dump('museo');

// 4) plantilla + entrenador con todas sus pestañas
await fase('squad', async () => {
  await page.locator('[data-db="back"]').first().click(); await page.waitForTimeout(500);
  await page.locator('[data-db="squad"]').first().click(); await page.waitForTimeout(1200);
});
await dump('plantilla');
await fase('coach', async () => { await page.locator('[data-db="coach"]').first().click(); await page.waitForTimeout(1000); });
for (const pg of ['otros', 'sistemas', 'palmares', 'anecdotario', 'ultima', 'trayectoria', 'notas', 'declaraciones']) {
  await fase('coach-' + pg, async () => { await page.locator(`[data-db="page:${pg}"]`).first().click(); });
}
await dump('entrenador');

// 5) ficha de jugador con todas sus pestañas (volver a plantilla y abrir el primero)
await fase('player', async () => {
  await page.locator('[data-db="back"]').first().click(); await page.waitForTimeout(600);
  await page.locator('.db-pl').nth(4).click(); await page.waitForTimeout(1100);
});
for (const pg of ['datos', 'tecnicas', 'palmares', 'trayectoria', 'internac', 'anecdotario', 'anterior', 'notas', 'seguimiento']) {
  await fase('player-' + pg, async () => { await page.locator(`[data-db="page:${pg}"]`).first().click(); });
}
await dump('jugador');

// 6) club pequeño sin museo (estado vacío): Numancia si está en la lista
await fase('smallclub', async () => {
  await page.locator('[data-db="back"]').first().click(); await page.waitForTimeout(400);
  await page.locator('[data-db="back"]').first().click(); await page.waitForTimeout(700);
  const small = page.locator('.ts-club').nth(15);
  if (await small.count()) { await small.click(); await page.waitForTimeout(1000); }
  const h = page.locator('[data-db="honours"]').first();
  if (await h.count()) { await h.click(); await page.waitForTimeout(1400); }
});
await dump('club-humilde');

console.log('\n=== ERRORES DE NAVEGACION (' + errors.length + ') ===');
errors.slice(0, 10).forEach((e) => console.log(' ·', e));
await browser.close();
