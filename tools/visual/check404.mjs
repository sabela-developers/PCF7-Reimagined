import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';
const executablePath = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].find((c) => existsSync(c));
const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const bad = [];
page.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
await page.goto('http://127.0.0.1:5194/', { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(1500);
console.log('recursos con error:');
bad.forEach((b) => console.log(' ·', b));
if (!bad.length) console.log(' (ninguno)');
// probar la ventana PLANTILLA con datos reales
await page.click('[data-open="plantilla"]').catch((e) => console.log('click plantilla falló:', e.message));
await page.waitForTimeout(1200);
const txt = await page.evaluate(() => {
  const el = document.getElementById('scr-body') || document.getElementById('modal-body');
  return el ? el.textContent.slice(0, 500) : 'sin modal';
});
console.log('=== PLANTILLA ===');
console.log(txt);
await page.screenshot({ path: 'artifacts/visual/smoke-plantilla.png' });
await browser.close();
