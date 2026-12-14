// Sonda de simetría y scroll de la alineación integrada (versión 78d100).
// Mide en vivo dentro del iframe:
//   - el borde inferior de cada columna de .main (deben coincidir)
//   - el scroll interno de #app (objetivo: cero o mínimo)
//   - la altura útil del campo
// Uso: node tools/visual/mide-simetria-ali.mjs [url] [ancho] [alto]
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

const url = process.argv[2] || 'http://localhost:5173/';
const W = Number(process.argv[3] || 1920);
const H = Number(process.argv[4] || 1080);

const executablePath = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find(existsSync);

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: W, height: H } });
const errors = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));

await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(900);
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(800);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(1800);
const ypanel = page.locator('[data-ts="ypanel"]').first();
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(500); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(800); }
let club = page.locator('[data-ts="club:Q8857"]').first();
if (!(await club.count())) club = page.locator('.ts-club').first();
await club.click();
await page.waitForTimeout(450);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(7000);
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});

await page.locator('[data-open="alineacion"]:visible').first().click();
await page.waitForTimeout(2600);

const medida = await page.evaluate(() => {
  const fr = document.querySelector('iframe[data-alipro]');
  if (!fr || !fr.contentWindow || !fr.contentWindow.document) return { error: 'sin iframe' };
  const describe = selector => {
    const el = document.querySelector(selector);
    if (!el) return { selector, missing: true };
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    return {
      selector,
      x: Math.round(r.x), y: Math.round(r.y),
      width: Math.round(r.width), height: Math.round(r.height),
      clientHeight: el.clientHeight, scrollHeight: el.scrollHeight,
      display: cs.display, flex: cs.flex, minHeight: cs.minHeight,
      overflow: cs.overflow, transform: cs.transform,
    };
  };
  const outerLayout = [
    '.stage', '#app-main', '#screen', '.scr__head', '.scr__body',
    '.toolbar--alifam', '.alipro-shell', '.alipro-frame', '.scr__foot', '.scr__back',
  ].map(describe);
  const d = fr.contentWindow.document;
  const app = d.getElementById('app');
  const main = d.querySelector('.main');
  if (!app || !main) return { error: 'sin app/main' };
  const cols = [...main.children].map(c => {
    const r = c.getBoundingClientRect();
    return { bottom: Math.round(r.bottom), height: Math.round(r.height) };
  });
  const children = [...main.children].map(c => [...c.children].map(n => ({
    class: String(n.className || '').slice(0, 24),
    height: Math.round(n.getBoundingClientRect().height),
  })));
  const pitch = d.querySelector('.pitch');
  const pr = pitch ? pitch.getBoundingClientRect() : null;
  const foot = d.querySelector('.foot');
  const fr2 = foot ? foot.getBoundingClientRect() : null;
  const summary = d.querySelector('.summary-dashboard');
  const playerCard = d.querySelector('.pc');
  const summaryR = summary ? summary.getBoundingClientRect() : null;
  const playerCardR = playerCard ? playerCard.getBoundingClientRect() : null;
  const mainR = main.getBoundingClientRect();
  const appR = app.getBoundingClientRect();
  const pc = d.querySelector('.pc');
  const profileParts = pc ? [...pc.children].map(n => ({
    class: String(n.className || ''),
    height: Math.round(n.getBoundingClientRect().height),
  })) : [];
  return {
    cols,
    children,
    profileParts,
    diffBordes: cols.length === 2 ? Math.abs(cols[0].bottom - cols[1].bottom) : -1,
    diffPanelesInferiores: summaryR && playerCardR
      ? Math.abs(Math.round(summaryR.bottom) - Math.round(playerCardR.bottom))
      : -1,
    scrollInterno: app.scrollHeight - app.clientHeight,
    appH: app.clientHeight,
    mainBottom: Math.round(mainR.bottom),
    pitchH: pr ? Math.round(pr.height) : 0,
    pitchW: pr ? Math.round(pr.width) : 0,
    footVisible: fr2 ? fr2.bottom <= appR.bottom + 1 && fr2.height > 0 : false,
    iframeH: Math.round(fr.getBoundingClientRect().height),
    viewportIframe: fr.contentWindow.innerHeight,
    outerLayout,
  };
});
console.log(JSON.stringify({ viewport: [W, H], ...medida, errores: errors.slice(0, 4) }));
await browser.close();
