// Sonda del cosmético mercado: con nota de traspaso vacía el sub de cada
// jugador NO lleva el separador «·» colgado; con nota, sí.
import { chromium } from 'playwright-core';
const exe = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
await page.goto('http://127.0.0.1:5194/', { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.PCF && PCF.league, { timeout: 20000 });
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
await page.waitForFunction(() => !document.querySelector('.pb-busy'), { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1200);

const r = await page.evaluate(() => {
  // abrir fichar por el camino real
  document.querySelector('[data-open="fichar"]')?.click();
  const subs = [...document.querySelectorAll('#modal .item__sub, #screen .item__sub')].map((el) => el.textContent);
  const notes = PCF.DATA.transfers.map((tr) => ({ club: tr.club, note: tr.note }));
  return { subs: subs.slice(0, 8), nSubs: subs.length, notes: notes.slice(0, 5) };
});
console.log(JSON.stringify(r, null, 1));
const colgados = r.subs.filter((s) => /·\s*$/.test(s.trim()) || s.includes('·  ')).length;
const sinSep = r.subs.filter((s) => !s.includes('·')).length;
console.log(`subs=${r.nSubs} conSeparadorColgado=${colgados} sinSeparador=${sinSep} errores=${errors.length}`);
const ok = r.nSubs > 0 && colgados === 0 && errors.length === 0;
console.log(ok ? 'SONDA MERCADO-NOTA OK' : 'SONDA MERCADO-NOTA FALLA');
await browser.close();
process.exit(ok ? 0 : 1);
