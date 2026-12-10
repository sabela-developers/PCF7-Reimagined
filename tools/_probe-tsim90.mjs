/* Partido completo del simulador: x4 hasta el minuto 90, descanso, final. */
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';
const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((c) => existsSync(c));
const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 160)); });
await page.goto(process.argv[2] || 'http://127.0.0.1:5194/', { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(1000);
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
await page.locator('[data-open="tacticas"]').first().click();
await page.waitForTimeout(900);
await page.locator('[data-action="tac-mode"][data-arg="avanzadas"]').first().click();
await page.waitForTimeout(700);
await page.locator('[data-action="adv-tab"][data-arg="simulation"]').first().click();
await page.waitForTimeout(800);
await page.locator('[data-action="tsim-speed"][data-arg="4"]').first().click();
// esperar a que termine (90 min a x4 ≈ 16s de reloj real) con margen
await page.waitForFunction(() => PCF.tacsim.state.finished, { timeout: 40000 }).catch(() => {});
const fin = await page.evaluate(() => {
  const st = PCF.tacsim.state;
  return {
    finished: st.finished, minute: st.minute,
    score: st.scoreH + ' - ' + st.scoreA,
    shots: st.shotsH + '/' + st.shotsA,
    log: st.log.slice(0, 8).map(e => e.min + "' " + e.html.replace(/<[^>]+>/g, '')),
    entries: st.log.length,
    half: st.log.some(e => e.html.includes('escanso')),
    endBadge: document.querySelector('[data-tsim-badge]')?.textContent || '',
  };
});
console.log(JSON.stringify(fin, null, 1));
console.log('errores JS:', errors.length);
errors.slice(0, 5).forEach(e => console.log(' ·', e));
await page.screenshot({ path: 'artifacts/visual/probe-tsim90.png' });
await browser.close();
process.exit(errors.length || !fin.finished ? 1 : 0);
