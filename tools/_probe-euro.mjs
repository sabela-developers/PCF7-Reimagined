import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const { existsSync } = require('fs');
const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
await page.goto('http://127.0.0.1:5196/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(4000);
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
const r = await page.evaluate(() => {
  const L = PCF.league, S = L.state;
  const comps = Object.keys(L.COMPS);
  const cups = Object.fromEntries(Object.entries(S.cups).map(([k, c]) => [k, { alive: c.alive }]));
  const myStr = L.team(L.U).strength;
  const rank = 1 + PCF.DATA.teams.filter(t => (t.strength || 0) > myStr).length;
  const poolUcl = PCF.DATA.uefaTeams.filter(t => t.euro === 'ucl').length;
  const poolUefa = PCF.DATA.uefaTeams.filter(t => t.euro === 'uefa').length;
  const uclNames = PCF.DATA.uefaTeams.filter(t => t.euro === 'ucl').slice(0, 5).map(t => `${t.name}(${t.strength})`);
  const uefaNames = PCF.DATA.uefaTeams.filter(t => t.euro === 'uefa').slice(0, 4).map(t => `${t.name}(${t.strength})`);
  const evUcl = L.EVENTS.filter(e => e.comp === 'ucl').length;
  const evUefa = L.EVENTS.filter(e => e.comp === 'uefa').length;
  return { euroComp: S.euroComp, rank, myStr, cups, comps, poolUcl, poolUefa, uclNames, uefaNames, evUcl, evUefa,
    compName: L.COMPS.ucl ? L.COMPS.ucl.name : 'FALTA' };
});
console.log(JSON.stringify(r, null, 1));
const news = await page.evaluate(() => (PCF.league.state.news || []).slice(0, 4).map(n => n.txt || n.text || JSON.stringify(n).slice(0, 90)));
console.log('noticias:', JSON.stringify(news));
await browser.close();
console.log('probe euro listo');
