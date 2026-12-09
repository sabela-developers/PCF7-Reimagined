/* Medición del invariante scroll-único en 5194 incluyendo CALIFICACIÓN
   (borrable: es la sonda hermana de tools/_probe-scrolls.mjs de la paralela). */
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
await page.goto('http://127.0.0.1:5194/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => window.PCF && PCF.league, { timeout: 20000 });
await page.waitForTimeout(2500);
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(2000);
const ypanel = page.locator('[data-ts="ypanel"]').first();
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
await page.locator('.ts-club').first().click();
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(7000);
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
/* media temporada acelerada para llenar el panel lateral de calificación */
await page.evaluate(() => {
  const L = PCF.league;
  let iter = 0;
  while (L.state.results.length < 12 && iter < 120 && !L.over) { L.playNext(); iter++; }
});
await page.locator('[data-open="alineacion"]').first().click();
await page.waitForTimeout(1200);
const medir = () => page.evaluate(() => {
  const sb = document.querySelector('.scr__body');
  const r = { pantalla: sb ? sb.scrollHeight - sb.clientHeight : -1 };
  for (const sel of ['.ali__side', '.ent__side', '.les__side', '.est__side', '.seg__side']) {
    const el = document.querySelector(sel);
    if (el) r.lateral = el.scrollHeight - el.clientHeight;
  }
  for (const sel of ['.ali__tablewrap', '.ent__tablewrap', '.les__tablewrap', '.est__tablewrap', '.seg__tablewrap']) {
    const el = document.querySelector(sel);
    if (el) r.tabla = el.scrollHeight - el.clientHeight;
  }
  return r;
});
for (const pant of ['alineacion', 'entrenamiento', 'lesionados', 'seguros', 'estadisticas', 'calificacion']) {
  if (pant !== 'alineacion') {
    await page.locator(`.toolbar--alifam [data-open="${pant}"]`).first().click();
    await page.waitForTimeout(1000);
  }
  const m = await medir();
  console.log(pant + ':', 'scrollPantalla=' + m.pantalla, 'scrollLateral=' + (m.lateral ?? '-'), 'scrollTabla=' + (m.tabla ?? '-'));
}
await browser.close();
