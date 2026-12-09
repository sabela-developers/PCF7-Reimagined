import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const { existsSync } = require('fs');
const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const browser = await chromium.launch({ executablePath: exe, headless: true });
const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
const page = await ctx.newPage();
// red lenta para forzar la ventana del flash
const cdp = await ctx.newCDPSession(page);
await cdp.send('Network.enable');
await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 400 * 1024, uploadThroughput: 400 * 1024 });
await ctx.clearCookies();
const t0 = Date.now();
page.goto('http://127.0.0.1:5196/', { waitUntil: 'commit', timeout: 30000 }).catch(() => {});
// muestrear lo que se ve en los primeros instantes: el desk NUNCA debe pintarse
let flashVisto = false;
for (let i = 0; i < 30; i++) {
  const estado = await page.evaluate(() => {
    const app = document.querySelector('.app');
    if (!app) return { existe: false };
    const cs = getComputedStyle(app);
    return { existe: true, vis: cs.visibility, boot: document.documentElement.classList.contains('js-boot'), t: performance.now() | 0 };
  }).catch(() => null);
  if (estado && estado.existe && estado.vis === 'visible' && !estado.boot) flashVisto = true;
  if (estado && estado.boot) break;
  await page.waitForTimeout(180);
}
console.log('flash del desk visible antes de arrancar:', flashVisto ? 'SI — MAL' : 'NO — correcto');
await page.waitForTimeout(6000);
const fin = await page.evaluate(() => ({
  boot: document.documentElement.classList.contains('js-boot'),
  vis: getComputedStyle(document.querySelector('.app')).visibility,
  launcher: !!document.querySelector('.launcher')
}));
console.log('tras arrancar: js-boot=' + fin.boot, '| .app visible=' + fin.vis, '| launcher presente=' + fin.launcher);
console.log('correcto:', fin.boot && fin.vis === 'visible' && fin.launcher ? 'SI' : 'NO');
await browser.close();
