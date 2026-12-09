/* Capturas del launcher a varias resoluciones para iterar la panorámica.
   Uso: node tools/_shot-launcher.mjs [url] [prefijo] */
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const { existsSync } = require('fs');
const { mkdir } = require('fs/promises');
const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const url = process.argv[2] || 'http://127.0.0.1:5194/';
const pre = process.argv[3] || 'lp';
await mkdir('artifacts/visual', { recursive: true });
const browser = await chromium.launch({ executablePath: exe, headless: true });
for (const [w, h] of [[1920, 1080], [1440, 900], [2560, 1440], [1366, 768]]) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `artifacts/visual/${pre}-${w}x${h}.png` });
  const m = await page.evaluate(() => {
    const lp = document.querySelector('.lp');
    const sc = getComputedStyle(document.documentElement).getPropertyValue('--scale');
    const r = lp ? lp.getBoundingClientRect() : null;
    return { scale: sc.trim(), lpW: r ? Math.round(r.width) : 0, lpH: r ? Math.round(r.height) : 0, lpX: r ? Math.round(r.x) : 0 };
  });
  console.log(`${w}x${h}:`, JSON.stringify(m));
  await page.close();
}
await browser.close();
console.log('listo');
