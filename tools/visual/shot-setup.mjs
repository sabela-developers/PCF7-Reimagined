/* shot-setup.mjs — captura puntual de la pantalla PERSONALIZACIÓN DEL
   MANAGER a dos resoluciones (para el OK visual de F-20).
   Uso: node tools/visual/shot-setup.mjs <salida-base> [url]
   → genera <salida>-1920.png y <salida>-1440.png */
import { launchBrowser, newHarnessPage } from './lib-fixture.mjs';

const base = process.argv[2] || 'docs/factory/capturas/f20-setup';
const url = process.argv[3] || 'http://127.0.0.1:5173/';

const browser = await launchBrowser();
for (const w of [1920, 1440]) {
  const { page } = await newHarnessPage(browser, { width: w, height: w === 1920 ? 1080 : 900 });
  await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(1200);
  await page.locator('[data-lmod="manager"]').first().click();
  await page.waitForTimeout(1400);
  await page.screenshot({ path: `${base}-${w}.png` });
  console.log('capturada', `${base}-${w}.png`);
  await page.close();
}
await browser.close();
