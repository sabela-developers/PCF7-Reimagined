// probe-empcand.mjs — sonda de los retratos de candidatos del mercado de
// empleados (empcand): arranca la carrera real del harness de la casa,
// navega a Empleados y comprueba que las tarjetas de candidato de los
// puestos vacantes muestran retrato, que las fotos media/staff decodifican
// (naturalWidth > 0) y que la cara servida es la que el hash determinista
// de STAFFFACE dicta para ese candidato persistido.
//
// Uso: node tools/visual/probe-empcand.mjs [url]
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

const executablePath = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find(existsSync);
const appUrl = process.argv[2] || process.env.SMOKE_URL || 'http://127.0.0.1:5194/';

const results = [];
const check = (name, ok, extra = '') => {
  results.push({ name, ok });
  console.log((ok ? 'PASS' : 'FAIL') + ' | ' + name + (extra ? ' | ' + extra : ''));
};

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));

await page.goto(appUrl, { waitUntil: 'networkidle', timeout: 30000 });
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

/* navegar a Empleados */
const opened = await page.evaluate(() => {
  const btn = document.querySelector('[data-action="open-empleados"], [data-open="empleados"], [data-view="empleados"]')
    || [...document.querySelectorAll('button, a, nav *')].find(b => /empleados/i.test(b.textContent || '') && (b.tagName === 'BUTTON' || b.tagName === 'A' || b.dataset.action || b.dataset.open));
  if (btn) { btn.click(); return true; }
  return false;
});
check('navegación: Empleados se abre desde el desk', opened);
await page.waitForTimeout(2000);

/* las fotos son loading=lazy: hay que recorrer la pantalla para que el
   navegador las pida — scroll en pasos por el contenedor con desborde */
await page.evaluate(async () => {
  const scrs = [...document.querySelectorAll('*')].filter(el => el.scrollHeight > el.clientHeight + 200 && el.clientHeight > 200);
  for (const el of scrs) {
    for (let y = 0; y <= el.scrollHeight; y += 300) { el.scrollTop = y; await new Promise(r => setTimeout(r, 60)); }
    el.scrollTop = 0;
  }
  window.scrollTo(0, 0);
});
await page.waitForTimeout(1500);

const probe = await page.evaluate(() => {
  const cands = [...document.querySelectorAll('.empcand')];
  const avatars = [...document.querySelectorAll('.empcand__avatar')];
  const imgs = [...document.querySelectorAll('.empcand__avatar img')];
  const fotos = imgs.filter(i => (i.getAttribute('src') || '').includes('media/staff/'));
  /* coherencia con STAFFFACE: el primer candidato del mercado persistido
     contra la cara que dicta su hash */
  const st = (window.PCF && window.PCF.league && window.PCF.league.state) || {};
  const market = st.staffMarket || {};
  let coherencia = null;
  for (const [role, arr] of Object.entries(market)) {
    if (!Array.isArray(arr) || !arr.length) continue;
    const c0 = arr[0];
    const exp = window.STAFFFACE && window.STAFFFACE.faceFor({ ...c0, role });
    if (!exp) continue;
    coherencia = { role, esperado: exp, enDom: fotos.some(i => new URL(i.src).pathname.endsWith(exp.replace('media/staff/', '/media/staff/'))) || fotos.some(i => new URL(i.src).pathname.includes(exp)) };
    break;
  }
  return {
    nCands: cands.length,
    nAvatars: avatars.length,
    nImgs: imgs.length,
    nFotos: fotos.length,
    decode: fotos.map(i => i.naturalWidth),
    conLook: (window.PCF && window.PCF.league && window.PCF.league.state && window.PCF.league.state.staffMarket)
      ? Object.values(window.PCF.league.state.staffMarket).flat().filter(c => c && c.look).length : -1,
    totalMarket: (window.PCF && window.PCF.league && window.PCF.league.state && window.PCF.league.state.staffMarket)
      ? Object.values(window.PCF.league.state.staffMarket).flat().length : -1,
    coherencia,
    sinVacantes: cands.length === 0,
  };
});
console.log('  sonda:', JSON.stringify(probe));

if (probe.sinVacantes) {
  check('mercado de empleados: hay candidatos visibles (puestos vacantes en el club)', false, 'sin vacantes — el Málaga arranca con todo cubierto o la sonda no llegó a la pantalla');
} else {
  check('candidatos: las tarjetas llevan avatar', probe.nAvatars >= probe.nCands, `${probe.nAvatars}/${probe.nCands}`);
  check('candidatos: todos los del mercado persistido traen look propio', probe.conLook === probe.totalMarket && probe.totalMarket > 0, `${probe.conLook}/${probe.totalMarket}`);
  check('candidatos: las fotos media/staff decodifican', probe.nFotos > 0 && probe.decode.every(w => w > 0), `${probe.nFotos} fotos, widths=${probe.decode.join(',')}`);
  check('candidatos: la cara servida es la del hash STAFFFACE', !probe.coherencia || probe.coherencia.enDom, probe.coherencia ? `${probe.coherencia.role}: ${probe.coherencia.esperado}` : 'sin muestra');
}
check('sin errores JS en la sesión', errors.length === 0, errors.slice(0, 3).join(' ; '));

await browser.close();
const fails = results.filter(r => !r.ok).length;
console.log(`\n${results.length - fails}/${results.length} PASS — ${fails} FAIL`);
process.exit(fails ? 1 : 0);
