import { chromium } from 'playwright-core';
const exe = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errs = [];
page.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
await page.goto('http://127.0.0.1:5194/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
// flujo por JS directo, sin depender de visibilidad de clicks
const r = await page.evaluate(async () => {
  const out = {};
  try {
    PCF.setup.show();
    out.setupShown = true;
    PCF.setup.hide();
    PCF.teamsel.show();
    out.teamselShown = true;
  } catch (e) { out.err = e.message; }
  return out;
});
console.log('apertura directa:', JSON.stringify(r));
await page.waitForTimeout(4000);
const ts = await page.evaluate(() => ({
  yrMain: !!document.querySelector('.ts-yr-main'),
  ligas: PCF.world.all().length,
  panelExists: !!document.querySelector('.ts-yr-panel'),
}));
console.log('estado teamsel:', JSON.stringify(ts));
if (ts.yrMain) {
  await page.evaluate(() => { document.querySelector('.ts-yr-main').click(); });
  await page.waitForTimeout(600);
  const panel = await page.evaluate(() => ({
    open: !!document.querySelector('.ts-yr-panel.is-open'),
    tiles: document.querySelectorAll('.ts-yr-panel .ts-yr').length,
    decadas: document.querySelectorAll('.ts-yr-dec').length,
  }));
  console.log('panel:', JSON.stringify(panel));
  await page.screenshot({ path: 'artifacts/visual/years-panel.png' });
  await page.evaluate(() => {
    const t = [...document.querySelectorAll('.ts-yr-panel .ts-yr')].find(x => x.textContent.includes('10/11'));
    if (t) t.click();
  });
  await page.waitForTimeout(800);
  console.log('temporada tras click:', await page.evaluate(() => document.querySelector('.ts-yr-main b')?.textContent),
    '| panel cerrado:', await page.evaluate(() => !document.querySelector('.ts-yr-panel.is-open')));
}
console.log('errores:', errs.length ? errs.slice(0, 4) : 'ninguno');
await browser.close();
