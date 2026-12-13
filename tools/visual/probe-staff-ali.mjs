// probe-staff-ali.mjs — sonda del cableado de retratos de staff en la
// alineación trasplantada (puente DYN): entra en Alineación con la siembra
// real del harness de la casa y comprueba que los retratos del segundo
// entrenador, el fisio y el preparador llegan al iframe y cargan de verdad
// (naturalWidth > 0 — la única prueba honesta de que el webp se decodifica).
// Verifica además la coherencia con STAFFFACE: la cara servida es la que el
// hash determinista del empleado real del save dicta.
//
// Uso: node tools/visual/probe-staff-ali.mjs [url]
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

/* entrar en Alineación: el botón del desk varía con la piel — buscar por
   acción o por texto */
const opened = await page.evaluate(() => {
  const btn = document.querySelector('[data-action="open-alipro"], [data-open="alineacion"], [data-view="alineacion"]')
    || [...document.querySelectorAll('button, a')].find(b => /alineaci/i.test(b.textContent || ''));
  if (btn) { btn.click(); return true; }
  return false;
});
check('navegación: la pantalla de Alineación se abre desde el desk', opened);
await page.waitForTimeout(2500);

/* el iframe de la página trasplantada */
const frameHandle = await page.$('iframe');
check('alineación: el iframe de la página existe', !!frameHandle);
if (frameHandle) {
  const frame = await frameHandle.contentFrame();
  await frame.waitForTimeout(1200);
  const probe = await frame.evaluate(() => {
    const w = window;
    const DYN = w.PCFALI_DYN || null;
    const staff = (w.PCFALI && w.PCFALI.STAFF) || w.STAFF || {};
    const roles = ['assistant', 'physio', 'prep'];
    const out = { dyn: {}, model: {}, dom: {} };
    roles.forEach(r => {
      const st = staff[r] || {};
      out.model[r] = { name: st.name || null, img: st.img || null };
    });
    if (DYN) {
      ['segundoNombre', 'segundoPhoto', 'segundoFoto', 'fisioNombre', 'fisioPhoto', 'fisioFoto', 'prepNombre', 'prepPhoto', 'prepFoto'].forEach(k => {
        if (DYN[k] != null) out.dyn[k] = DYN[k];
      });
    }
    /* todas las imágenes de staff servidas en la página, estén en la vista
       que estén — el dashboard monta al segundo y las pestañas al resto */
    out.dom.imgs = [...document.querySelectorAll('img')].filter(img => (img.getAttribute('src') || '').includes('media/staff/')).map(img => ({
      src: new URL(img.src).pathname, w: img.naturalWidth, h: img.naturalHeight, cls: img.className || ''
    }));
    return out;
  });

  const esperado = await page.evaluate(() => {
    const st = (window.PCF && window.PCF.league && window.PCF.league.state && window.PCF.league.state.staff2) || {};
    const pick = {};
    if (st.segundo) pick.assistant = window.STAFFFACE.faceFor({ ...st.segundo, role: 'segundo' });
    const med = st.medico || st.fisioterapeuta;
    if (med) pick.physio = window.STAFFFACE.faceFor({ ...med, role: st.medico ? 'medico' : 'fisioterapeuta' });
    if (st.preparador) pick.prep = window.STAFFFACE.faceFor({ ...st.preparador, role: 'preparador' });
    return pick;
  });

  console.log('  DYN keys con foto:', JSON.stringify(probe.dyn));
  console.log('  modelo STAFF del iframe:', JSON.stringify(probe.model));
  console.log('  esperado por STAFFFACE:', JSON.stringify(esperado));
  console.log('  imgs media/staff en la página:', JSON.stringify(probe.dom.imgs));

  for (const r of ['assistant', 'physio', 'prep']) {
    const exp = esperado[r];
    if (!exp) { check(`staff ${r}: el club no tiene el puesto — nada que verificar`, true, 'vacante'); continue; }
    const mod = probe.model[r] || {};
    check(`staff ${r}: el retrato llega al modelo de la página`, mod.img === exp, `modelo=${mod.img} esperado=${exp}`);
  }
  const cargadas = (probe.dom.imgs || []).filter(i => i.w > 0);
  check('staff: las imágenes de la página decodifican (naturalWidth>0)', (probe.dom.imgs || []).length > 0 && cargadas.length === probe.dom.imgs.length,
    `${cargadas.length}/${(probe.dom.imgs || []).length} ${(probe.dom.imgs || []).map(i => i.src.split('/').pop() + '@' + i.w).join(' ')}`);

  /* las demás superficies de staff viven en pestañas propias: entrenamiento
     gobierna el preparador y lesionados al fisio — recorrer y comprobar
     que sus retratos también se pintan y decodifican en DOM */
  for (const tab of ['entrenamiento', 'lesionados']) {
    try {
      await frame.evaluate(tb => { const b = document.querySelector(`[data-act="tab"][data-v="${tb}"]`); if (b) b.click(); }, tab);
      await frame.waitForTimeout(900);
      const imgs = await frame.evaluate(() => [...document.querySelectorAll('img')].filter(i => (i.getAttribute('src') || '').includes('media/staff/')).map(i => ({ src: new URL(i.src).pathname, w: i.naturalWidth })));
      const ok = imgs.length > 0 && imgs.every(i => i.w > 0);
      check(`staff en pestaña ${tab}: retrato pintado y decodificado`, ok, imgs.map(i => i.src.split('/').slice(-2).join('/') + '@' + i.w).join(' ') || 'sin imgs');
    } catch (e) {
      check(`staff en pestaña ${tab}: retrato pintado y decodificado`, false, 'error: ' + e.message.slice(0, 80));
    }
  }
}

check('sin errores JS en la sesión', errors.length === 0, errors.slice(0, 3).join(' ; '));
await browser.close();
const fails = results.filter(r => !r.ok).length;
console.log(`\n${results.length - fails}/${results.length} PASS — ${fails} FAIL`);
process.exit(fails ? 1 : 0);
