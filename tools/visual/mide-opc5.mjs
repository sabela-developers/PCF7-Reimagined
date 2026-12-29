import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';
const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((c) => existsSync(c));
const browser = await chromium.launch({ executablePath, headless: true });
for (const vp of [{ width: 1920, height: 1080 }, { width: 1440, height: 900 }]) {
  const page = await browser.newPage({ viewport: vp });
  await page.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded', timeout: 30000 });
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
  await page.locator('.ts-club').first().click();
  await page.waitForTimeout(500);
  await page.locator('[data-ts="go"]').first().click();
  await page.waitForTimeout(7000);
  await page.waitForFunction(() => !document.querySelector('.pb-busy'), { timeout: 20000 }).catch(() => {});
  await page.locator('[data-open="opciones"]:visible').first().click();
  await page.waitForTimeout(700);
  const m = await page.evaluate(() => {
    const p = document.querySelector('.modal__panel');
    const b = document.querySelector('#modal-body');
    const st = document.querySelector('.opc5-status');
    return {
      panelH: Math.round(p.getBoundingClientRect().height),
      bodyScroll: b.scrollHeight, bodyClient: b.clientHeight,
      statusVisible: st ? st.getBoundingClientRect().bottom <= b.getBoundingClientRect().bottom : 'no-status',
      stageScale: document.querySelector('#stage') ? getComputedStyle(document.querySelector('#stage')).transform : '',
    };
  });
  console.log(vp.width + 'x' + vp.height, JSON.stringify(m));
  await page.close();
}
await browser.close();
