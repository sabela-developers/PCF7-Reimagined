// Sonda puntual: abre alineación en italiano y vuelca la toolbar de familia,
// las medidas de scroll y el estado real de los botones. Uso:
//   node tools/_probe-familia.mjs [url]
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((c) => existsSync(c));

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.on('pageerror', (err) => console.log('PAGEERROR: ' + err.message));

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.PCF && PCF.league, { timeout: 20000 });
await page.waitForTimeout(900);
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
await page.waitForTimeout(6500);
await page.waitForFunction(() => !document.querySelector('.pb-busy'), { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1000);

await page.evaluate(() => { PCF.i18n.setLang('it'); PCF.i18n.missing.clear(); });
// abrir alineación por la fila del menú
await page.evaluate(() => {
  const row = [...document.querySelectorAll('[data-open]')].find((el) => el.dataset.open === 'alineacion');
  if (row) row.click();
});
await page.waitForTimeout(1200);

const info = await page.evaluate(() => {
  const sc = document.querySelector('#screen');
  const bar = document.querySelector('.toolbar--alifam');
  const sb = document.querySelector('.scr__body');
  const side = document.querySelector('.ali__side');
  const btns = bar ? [...bar.querySelectorAll('button')].map((b) => ({
    txt: b.textContent, open: b.dataset.open,
    display: getComputedStyle(b).display, w: b.getBoundingClientRect().width,
  })) : null;
  const stage = document.querySelector('#stage, .stage');
  return {
    screenPresent: !!sc,
    barPresent: !!bar,
    barDisplay: bar ? getComputedStyle(bar).display : null,
    btns,
    scrBody: sb ? { scrollH: sb.scrollHeight, clientH: sb.clientHeight, diff: sb.scrollHeight - sb.clientHeight } : null,
    side: side ? { scrollH: side.scrollHeight, clientH: side.clientHeight, diff: side.scrollHeight - side.clientHeight } : null,
    aliMain: (() => { const m = document.querySelector('.ali__main, .ali__pitch, .ali'); return m ? { cls: m.className, h: m.getBoundingClientRect().height } : null; })(),
    stageRect: stage ? stage.getBoundingClientRect().toJSON() : null,
    innerTextHead: sc ? sc.innerText.slice(0, 300) : '',
    docScroll: document.scrollingElement.scrollHeight - document.scrollingElement.clientHeight,
  };
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
