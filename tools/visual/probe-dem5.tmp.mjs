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
await page.evaluate(() => {
  const s = document.querySelector('[data-tacpro]').shadowRoot;
  [...s.querySelectorAll('button,[role="button"]')].find(e => /asesor|segundo/i.test(e.textContent))?.click();
});
await page.waitForTimeout(1400);
await page.evaluate(() => {
  const s = document.querySelector('[data-tacpro]').shadowRoot;
  [...s.querySelectorAll('button,[role="tab"]')].find(e => /^avisos/i.test(e.textContent.trim()))?.click();
});
await page.waitForTimeout(900);

// tarjetas visibles + expandir si hay «más»
for (let k = 0; k < 3; k++) {
  const st = await page.evaluate(() => {
    const s = document.querySelector('[data-tacpro]').shadowRoot;
    const m = s.querySelector('#modal-analyst');
    const btns = m ? [...m.querySelectorAll('button')].map(b => b.textContent.trim()) : [];
    const cards = m ? [...m.querySelectorAll('[data-acard],[class*="acard"],[class*="prop"],li')].map(e => e.textContent.trim().replace(/\s+/g,' ').slice(0,110)) : [];
    const mas = btns.find(b => /más|ver más|ideas/i.test(b));
    return { btns: btns.slice(0, 20), cards: cards.filter(c => c.length > 15), mas };
  });
  console.log('PASO' + k + ':', JSON.stringify(st).slice(0, 1400));
  if (!st.mas) break;
  await page.evaluate(() => {
    const s = document.querySelector('[data-tacpro]').shadowRoot;
    const m = s.querySelector('#modal-analyst');
    [...m.querySelectorAll('button')].find(b => /más|ver más|ideas/i.test(b.textContent))?.click();
  });
  await page.waitForTimeout(800);
}
await page.screenshot({ path: 'artifacts/visual/probe-dem-avisos.png' });
await browser.close();
