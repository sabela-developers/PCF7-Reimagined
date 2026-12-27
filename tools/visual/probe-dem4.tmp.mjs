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

// abrir el modal del asesor (tarjeta del segundo / botón analyst)
const opened = await page.evaluate(() => {
  const s = document.querySelector('[data-tacpro]').shadowRoot;
  const cand = [...s.querySelectorAll('button,[role="button"],[data-open],[class*="assistant"],[class*="analyst"],[class*="coach"]')]
    .filter(e => /asesor|segundo|analist|aragon|marcos/i.test(e.textContent));
  if (cand[0]) { cand[0].click(); return cand[0].textContent.trim().slice(0, 80); }
  return null;
});
console.log('OPEN:', opened);
await page.waitForTimeout(1400);

// pestaña Avisos dentro del modal
const tab = await page.evaluate(() => {
  const s = document.querySelector('[data-tacpro]').shadowRoot;
  const b = [...s.querySelectorAll('button,[role="tab"]')].find(e => /avisos/i.test(e.textContent));
  if (b) { b.click(); return b.textContent.trim(); }
  return null;
});
console.log('TAB:', tab);
await page.waitForTimeout(900);

const cards = await page.evaluate(() => {
  const s = document.querySelector('[data-tacpro]').shadowRoot;
  const m = s.querySelector('#modal-analyst') || s.querySelector('[class*="analyst"]') || s;
  const txt = (m.innerText || '').split('\n').map(x => x.trim()).filter(x => x);
  return { dem: txt.filter(x => /fuera de puesto|morientes/i.test(x)), head: txt.slice(0, 40) };
});
console.log('AVISOS:', JSON.stringify(cards.dem));
console.log('HEAD:', JSON.stringify(cards.head.slice(0, 25)));
await browser.close();
