import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';
const executablePath = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].filter(Boolean).find(c => existsSync(c));
const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
await page.goto('http://127.0.0.1:5194/', { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.PCF && PCF.league, { timeout: 20000 });
await page.waitForTimeout(800);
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
await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const del = s.squad.find(p => p.pos === 'DEL' && s.xi.includes(p.id));
  const i = s.xi.indexOf(del.id);
  const other = s.xi[7]; s.xi[i] = other; s.xi[7] = del.id;
});
await page.locator('[data-open="tacticas"]').first().click();
await page.waitForTimeout(2500);

const sh = () => document.querySelector('[data-tacpro]').shadowRoot;
// estado inicial de la pestaña Avisos
const antes = await page.evaluate(() => {
  const s = document.querySelector('[data-tacpro]').shadowRoot;
  const cards = [...s.querySelectorAll('[data-acard],[data-card],[class*="adv-card"],[class*="card"]')].map(e => e.textContent.trim().slice(0, 90));
  const mas = [...s.querySelectorAll('button')].filter(b => /más|more/i.test(b.textContent)).map(b => b.textContent.trim());
  return { cards: cards.slice(0, 8), mas };
});
console.log('ANTES:', JSON.stringify(antes, null, 0).slice(0, 900));
// expandir Más propuestas
const masBtn = await page.evaluate(() => {
  const s = document.querySelector('[data-tacpro]').shadowRoot;
  const b = [...s.querySelectorAll('button')].find(b => /más propuestas/i.test(b.textContent));
  if (b) { b.click(); return b.textContent.trim(); }
  return null;
});
console.log('MAS:', masBtn);
await page.waitForTimeout(900);
const tras = await page.evaluate(() => {
  const s = document.querySelector('[data-tacpro]').shadowRoot;
  const dem = [...s.querySelectorAll('*')].filter(e => e.children.length === 0 && /fuera de puesto/i.test(e.textContent)).map(e => e.textContent.trim());
  return { dem };
});
console.log('DEM-VISIBLE:', JSON.stringify(tras));
await browser.close();
