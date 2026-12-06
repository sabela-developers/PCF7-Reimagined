/* Verificación visual del marco: escenario fijo 1440×900 escalado con el
   estadio integrado en los laterales. Captura launcher y despacho a
   1920×1080 y 1440×900 en artifacts/visual/marco-*.png.
   Uso: node tools/visual/verify-marco.mjs [url] [paso]
   paso: launcher | desk | teamsel | all (por defecto all) */
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const chromeCandidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean);
const executablePath = chromeCandidates.find((c) => existsSync(c));
if (!executablePath) throw new Error('No se encuentra Chrome/Edge');

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const wanted = process.argv[3] || 'all';
const outDir = 'artifacts/visual';
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath, headless: true });
const errors = [];

async function shots(width, height, tag) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text().slice(0, 160)); });
  await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(1500);

  if (wanted === 'launcher' || wanted === 'all') {
    await page.screenshot({ path: `${outDir}/marco-launcher-${tag}.png` });
  }

  if (wanted === 'teamsel' || wanted === 'desk' || wanted === 'all') {
    const card = page.locator('[data-lmod="manager"]').first();
    if (await card.count()) { await card.click(); await page.waitForTimeout(900); }
    const go = page.locator('.ps-btn--go, [data-ps="go"]').first();
    if (await go.count()) { await go.click(); await page.waitForTimeout(1800); }
    if (wanted === 'teamsel' || wanted === 'all') {
      await page.screenshot({ path: `${outDir}/marco-teamsel-${tag}.png` });
    }
  }

  if (wanted === 'desk' || wanted === 'all') {
    let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
    if (!(await club.count())) club = page.locator('.ts-club').first();
    if (await club.count()) { await club.click(); await page.waitForTimeout(500); }
    const goBtn = page.locator('[data-ts="go"]').first();
    if (await goBtn.count() && !(await goBtn.isDisabled())) {
      await goBtn.click();
      await page.waitForTimeout(6000);
      await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${outDir}/marco-desk-${tag}.png` });
    }
  }

  // Diagnóstico del encuadre: escala aplicada y bandas laterales reales.
  const diag = await page.evaluate(() => {
    const st = document.querySelector('.stage');
    const r = st ? st.getBoundingClientRect() : null;
    return r ? { scale: getComputedStyle(document.documentElement).getPropertyValue('--scale').trim(),
      stageBox: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
      bandaIzq: Math.round(r.x), bandaDer: Math.round(innerWidth - r.right) } : null;
  });
  console.log(`[${tag}]`, JSON.stringify(diag));
  await page.close();
}

await shots(1920, 1080, '1920');
await shots(1440, 900, '1440');

await browser.close();
if (errors.length) {
  console.log('ERRORES DE CONSOLA:');
  for (const e of [...new Set(errors)].slice(0, 8)) console.log(' -', e);
} else console.log('Sin errores de consola.');
console.log('Capturas en artifacts/visual/marco-*.png');
