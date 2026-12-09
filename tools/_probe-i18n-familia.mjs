/* Sonda de catálogo i18n de la familia de plantilla: arranca el juego en
   italiano y abre cada pantalla midiendo el DELTA de PCF.i18n.missing
   (las claves que cayeron al fallback español al renderizar). Así se
   capturan también las claves dinámicas (t(CAT_LABEL[c]) y compañía) que
   el análisis estático no ve. No verifica nada: solo cataloga.
   Uso: node tools/_probe-i18n-familia.mjs [url] */
import { existsSync, writeFileSync } from 'node:fs';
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
page.on('pageerror', (err) => console.error('PAGEERROR: ' + err.message));

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.PCF && PCF.league, { timeout: 20000 });
await page.waitForTimeout(800);

/* flujo hasta el despacho con Real Madrid 2000/01 */
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(2000);
const ypanel = page.locator('[data-ts="ypanel"]').first();
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
if (!(await club.count())) club = page.locator('.ts-club').first();
await club.click();
await page.waitForTimeout(500);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(7000);
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1000);

/* idioma italiano: a partir de aquí todo fallback queda registrado en missing */
await page.evaluate(() => PCF.i18n.setLang('it'));

const catalogo = {};
async function delta(tag, fn) {
  const antes = await page.evaluate(() => [...PCF.i18n.missing]);
  await fn();
  const despues = await page.evaluate(() => [...PCF.i18n.missing]);
  const d = despues.filter((k) => !antes.includes(k));
  catalogo[tag] = [...new Set([...(catalogo[tag] || []), ...d])];
}

async function abrir(screen) {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  await page.locator('[data-open="alineacion"]').first().click();
  await page.waitForTimeout(800);
  if (screen !== 'alineacion') {
    await page.locator(`[data-open="${screen}"]`).first().click();
    await page.waitForTimeout(900);
  }
}

/* estado vacío de arranque: recorro las seis para catalogar la deuda entera
   (la sesion decide cuál mitad traduce; el catálogo sirve para ambas) */
for (const sc of ['alineacion', 'entrenamiento', 'lesionados', 'seguros', 'estadisticas', 'calificacion']) {
  await delta(sc + ':vacío', () => abrir(sc));
}

/* poblar: 4 jornadas por el camino real para que estadísticas y
   calificación tengan filas, parte y líderes (3+ partidos) */
await page.keyboard.press('Escape');
await page.evaluate(async () => {
  for (let i = 0; i < 4; i++) await PCF.league.playNext();
});
await page.waitForTimeout(800);

for (const sc of ['alineacion', 'entrenamiento', 'lesionados', 'seguros', 'estadisticas', 'calificacion']) {
  await delta(sc + ':poblado', () => abrir(sc));
}

/* el diario recoge las noticias de prensa/sanción/enfermería si las hubo */
await delta('diario', async () => {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  const d = page.locator('[data-open="diario"]').first();
  if (await d.count()) { await d.click(); await page.waitForTimeout(900); }
});

writeFileSync('artifacts/i18n-catalogo.json', JSON.stringify(catalogo, null, 1));
for (const [k, v] of Object.entries(catalogo)) console.log(`\n### ${k} (${v.length})\n` + v.map((x) => JSON.stringify(x)).join('\n'));
await browser.close();
console.log('\ncatálogo en artifacts/i18n-catalogo.json');
