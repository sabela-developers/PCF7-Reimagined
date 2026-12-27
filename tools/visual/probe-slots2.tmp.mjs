import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.goto('http://127.0.0.1:5194/', { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
await page.locator('[data-lmod="manager"]').first().click();
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(1200);
const yp = page.locator('[data-ts="ypanel"]').first();
if (await yp.count()) await yp.click();
await page.locator('[data-ts="year:2026/2027"]').first().click().catch(()=>{});
await page.waitForTimeout(400);
let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
if (!await club.count()) club = page.locator('.ts-club').first();
await club.click();
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(6000);
// limpieza
await page.evaluate(() => {
  const L = PCF.league; try{localStorage.removeItem('pcf7-slots');localStorage.removeItem('pcf7-current');for(let i=1;i<=8;i++)localStorage.removeItem('pcf7-slot-'+i);}catch(e){}
  // clave legacy de esta carrera (saveKey)
});
const keyName = await page.evaluate(() => Object.keys(localStorage).filter(k=>k.startsWith('pcf7-')&&!k.includes('slot')&&!k.includes('slots')&&!k.includes('current')));
console.log('KEYS-PRE:', JSON.stringify(keyName));
// grabar en hueco 2
await page.locator('.tool--save').click();
await page.waitForSelector('.saveui');
await page.locator('.saveui__slot[data-sv="2"]').click();
await page.locator('[data-sv="go-save"]').click();
await page.waitForTimeout(400);
const st = await page.evaluate(() => ({
  current: localStorage.getItem('pcf7-current'),
  slot2: !!localStorage.getItem('pcf7-slot-2'),
  keys: Object.keys(localStorage).filter(k=>k.startsWith('pcf7-')&&!k.includes('slot')&&!k.includes('slots')&&!k.includes('current')&&!k.includes('boot')&&!k.includes('manager')&&!k.includes('theme')&&!k.includes('lang')&&!k.includes('sound')&&!k.includes('flag')&&!k.includes('demo')&&!k.includes('note')&&!k.includes('world')&&!k.includes('saved')&&!k.includes('start')),
  careerId: PCF.league.state.careerId
}));
console.log('POST-SAVE:', JSON.stringify(st));
// mutar y recargar: debe restaurar el hueco (estado de la grabación)
await page.evaluate(() => { PCF.league.state.ev = 99; PCF.league.state.money = 123456; });
const pre = await page.evaluate(() => PCF.league.unsavedProgress());
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(800);
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(1500);
const post = await page.evaluate(() => ({
  ev: PCF.league.state.ev, money: PCF.league.state.money,
  dirty: PCF.league.unsavedProgress(),
  hasSave: PCF.league.hasSave()
}));
console.log('RELOAD:', 'pre-dirty='+pre, JSON.stringify(post));
await browser.close();
