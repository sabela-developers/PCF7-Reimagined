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
await page.waitForTimeout(1500);
const probe = await page.evaluate(() => {
  const U = PCF.league.U;
  const tm = PCF.league.team(U);
  const fx = PCF.league.fixtureAt(PCF.league.state.ev);
  const oppId = fx ? (fx.h === U ? fx.a : fx.h) : null;
  const opp = PCF.league.team(oppId);
  return {
    userTeam: { id: U, name: tm.name, colors: tm.colors, pattern: tm.pattern },
    opp: opp ? { id: oppId, name: opp.name, colors: opp.colors, pattern: opp.pattern } : null,
    sig: PCF.tacsim.state.sig,
  };
});
console.log(JSON.stringify(probe, null, 1));
await page.screenshot({ path: 'artifacts/visual/probe-tsim.png' });
await browser.close();
