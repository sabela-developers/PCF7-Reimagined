import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';
const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find(p => existsSync(p));
const url = process.argv[2] || 'http://127.0.0.1:5194/';
const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text().slice(0, 250)); });
await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(700);
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(700);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(1500);
const yearPanel = page.locator('[data-ts="ypanel"]').first();
if (await yearPanel.count()) await yearPanel.click();
const year = page.locator('[data-ts="year:2000/2001"]').first();
if (await year.count()) await year.click();
await page.waitForTimeout(500);
let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
if (!await club.count()) club = page.locator('.ts-club').first();
await club.click();
await page.waitForTimeout(300);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(6500);
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(500);
for (let i = 0; i < await page.locator('[data-open="tacticas"]').count(); i++) {
  const c = page.locator('[data-open="tacticas"]').nth(i);
  if (await c.isVisible()) { await c.click(); break; }
}
await page.waitForTimeout(1200);
const probe = await page.evaluate(() => {
  const host = document.querySelector('#scr-body [data-tacpro]');
  if (!host) return { host: false };
  const cd = host.contentDocument;
  return {
    host: true,
    hasShadow: !!host.shadowRoot,
    cdType: cd ? cd.nodeType : 'sin contentDocument',
    cdTacV2: cd && cd.querySelector ? !!cd.querySelector('.tac-v2') : 'no querySelector',
    shadowChildren: host.shadowRoot ? host.shadowRoot.children.length : 0,
    tacV2: host.shadowRoot ? !!host.shadowRoot.querySelector('.tac-v2') : false,
    firstChild: host.shadowRoot && host.shadowRoot.firstElementChild ? host.shadowRoot.firstElementChild.className : '',
    PCFPRO: !!window.PCFPRO,
    managerReady: !!(window.PCFPRO && window.PCFPRO.managerReady),
  };
});
const probe2 = await page.evaluate(() => {
  const host = globalThis.document.querySelector('[data-tacpro]');
  const document = host.contentDocument;
  return { docIsShadow: document && document.nodeType === 11, tacV2: !!document.querySelector('.tac-v2') };
}).catch(e => 'FALLO: ' + e.message);
console.log('probe2:', JSON.stringify(probe2));
// abrir asesor y medir el modal
await page.locator('[data-tacpro]').locator('#assistant-card').click().catch(async () => {
  await page.evaluate(() => document.querySelector('[data-tacpro]').shadowRoot.getElementById('assistant-card').click());
});
await page.waitForTimeout(1200);
const modalProbe = await page.evaluate(() => {
  const host = document.querySelector('[data-tacpro]');
  const doc = host.shadowRoot;
  const bg = doc.getElementById('modal-analyst');
  const btn = doc.querySelector('[data-close="modal-analyst"]');
  if (!bg || !btn) return { missing: true };
  const r = bg.getBoundingClientRect();
  const br = btn.getBoundingClientRect();
  const stage = document.getElementById('stage');
  const host_ = document.elementFromPoint(br.left + br.width / 2, br.top + br.height / 2);
  return {
    open: bg.classList.contains('open'),
    bgRect: { l: r.left, t: r.top, w: r.width, h: r.height },
    btnRect: { l: br.left, t: br.top, w: br.width, h: br.height },
    stageTransform: stage ? getComputedStyle(stage).transform : 'sin stage',
    hitAtBtn: host_ ? `${host_.tagName}.${host_.className}#${host_.id}` : 'null',
    scrHeadZ: getComputedStyle(document.querySelector('.scr__head')).zIndex,
    scrBodyPos: getComputedStyle(document.querySelector('.scr__body')).position,
    shellPos: getComputedStyle(host.parentElement).position,
  };
});
console.log('MODAL:', JSON.stringify(modalProbe, null, 1));
console.log(JSON.stringify(probe, null, 1));
console.log('ERRORS:', errors.slice(0, 12).join('\n') || 'ninguno');
await browser.close();
