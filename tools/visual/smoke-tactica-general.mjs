/* Verificación end-to-end de la TÁCTICA EN DOS NIVELES (2026-12-12):
   pestaña GENERAL (lo típico: sistema con rejilla de minicampos, presión =
   altura de bloque, enfoque de carriles, predefinidas, esquemas guardados
   y selector de plan A/B/C) y pestaña AVANZADAS (la pizarra pro en iframe).
   Todo el nivel simple escribe el MISMO modelo vivo tactics.pro que
   gobierna el partido — el harness verifica cada canal contra el estado.
   Uso: node tools/visual/smoke-tactica-general.mjs [url] */
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find(existsSync);

const url = process.argv[2] || 'http://localhost:5173/';
const outDir = 'artifacts/visual';
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
const fails = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 180)); });
const check = (cond, msg) => { if (!cond) fails.push(msg); console.log((cond ? '  PASS ' : '  FAIL ') + msg); };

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
await page.waitForTimeout(1000);

// --- entrar en Tácticas ---
await page.locator('[data-open="tacticas"]').first().click();
await page.waitForTimeout(900);

console.log('=== PESTAÑA GENERAL POR DEFECTO ===');
const ini = await page.evaluate(() => {
  const q = (sel) => !!document.querySelector(sel);
  const pro = PCF.league.state.tactics.pro;
  return {
    tabs: q('.tac-tabs'), grid: q('.tacg .fgrid'), slider: q('input[data-bind="propx"]'),
    lanes: document.querySelectorAll('.tacg__lanes button').length,
    presets: document.querySelectorAll('.tacg__preset').length,
    plans: document.querySelectorAll('.tacg__plans button').length,
    iframe: q('iframe[data-tacpro]'),
    activeSlot: pro.activeSlot,
    px0: pro.slots[pro.activeSlot].pressureLineX,
    overflowY: (() => { const el = document.querySelector('#scr-body'); return el ? el.scrollHeight - el.clientHeight : -1; })(),
  };
});
check(ini.tabs && ini.grid && ini.slider, 'la pestaña general monta pestañas, rejilla y slider');
check(ini.lanes === 3, `tres botones de carril (hay ${ini.lanes})`);
check(ini.presets === 4, `cuatro predefinidas (hay ${ini.presets})`);
check(ini.plans === 3, `tres planes A/B/C (hay ${ini.plans})`);
check(!ini.iframe, 'el iframe pro NO se monta en la pestaña general');
await page.screenshot({ path: outDir + '/tacg-general.png' });

console.log('=== SLIDER DE PRESIÓN → pressureLineX ===');
await page.locator('input[data-bind="propx"]').evaluate(el => { el.value = '4'; el.dispatchEvent(new Event('input', { bubbles: true })); });
await page.waitForTimeout(350);
const px1 = await page.evaluate(() => { const p = PCF.league.state.tactics.pro; return p.slots[p.activeSlot].pressureLineX; });
check(Math.abs(px1 - 0.72) < 0.001, `presión 4 escribe px≈0.72 (es ${px1})`);
await page.locator('input[data-bind="propx"]').evaluate(el => { el.value = '0'; el.dispatchEvent(new Event('input', { bubbles: true })); });
await page.waitForTimeout(350);
const px2 = await page.evaluate(() => { const p = PCF.league.state.tactics.pro; return p.slots[p.activeSlot].pressureLineX; });
check(Math.abs(px2 - 0.24) < 0.001, `presión 0 escribe px≈0.24 (es ${px2})`);

console.log('=== CARRILES ===');
await page.locator('.tacg__lanes button').nth(0).click();
await page.waitForTimeout(450);
const lanes = await page.evaluate(() => { const p = PCF.league.state.tactics.pro; return p.slots[p.activeSlot].attackLanes.slice(); });
check(lanes[0] === false && lanes[1] === true, `el clic apaga el carril izquierdo (${JSON.stringify(lanes)})`);
await page.locator('.tacg__lanes button').nth(0).click();
await page.waitForTimeout(450);

console.log('=== PREDEFINIDA ASEDIO ===');
const antes = await page.evaluate(() => PCF.league.state.formation);
await page.locator('[data-action="pro-preset"][data-arg="asedio"]').click();
await page.waitForTimeout(500);
const asedio = await page.evaluate(() => {
  const st = PCF.league.state, p = st.tactics.pro, ps = p.slots[p.activeSlot];
  return { f: st.formation, px: ps.pressureLineX, lanes: ps.attackLanes.slice(), pf: ps.formation, atkN: ps.attackPos.length };
});
check(asedio.f === '4-3-3', `asedio adopta el 4-3-3 (es ${asedio.f}, antes ${antes})`);
check(Math.abs(asedio.px - 0.68) < 0.001, `asedio sube el bloque a 0.68 (es ${asedio.px})`);
check(asedio.lanes.every(Boolean), 'asedio enciende los tres carriles');
check(asedio.pf === '4-3-3' && asedio.atkN === 11, 'el slot activo re-deriva posiciones de fábrica');

console.log('=== GUARDAR / APLICAR / BORRAR ESQUEMA ===');
await page.locator('[data-scheme-name]').fill('Prueba Asedio');
await page.locator('[data-action="pro-scheme-save"]').click();
await page.waitForTimeout(450);
const nSchemes = await page.evaluate(() => (PCF.league.state.tactics.pro.schemes || []).length);
check(nSchemes === 1, `esquema guardado (hay ${nSchemes})`);
// cambiar a otra cosa y reaplicar
await page.locator('[data-action="pro-preset"][data-arg="cerrojo"]').click();
await page.waitForTimeout(450);
const cerrojoPx = await page.evaluate(() => { const p = PCF.league.state.tactics.pro; return p.slots[p.activeSlot].pressureLineX; });
check(Math.abs(cerrojoPx - 0.28) < 0.001, `cerrojo baja el bloque a 0.28 (es ${cerrojoPx})`);
await page.locator('[data-action="pro-scheme-apply"][data-arg="0"]').click();
await page.waitForTimeout(450);
const reapl = await page.evaluate(() => {
  const st = PCF.league.state, p = st.tactics.pro, ps = p.slots[p.activeSlot];
  return { f: st.formation, px: ps.pressureLineX };
});
check(reapl.f === '4-3-3' && Math.abs(reapl.px - 0.68) < 0.001, `reaplicar el esquema restaura sistema y bloque (${JSON.stringify(reapl)})`);

console.log('=== SELECTOR DE PLAN ===');
await page.locator('.tacg__plans button').nth(1).click();
await page.waitForTimeout(450);
const slotB = await page.evaluate(() => PCF.league.state.tactics.pro.activeSlot);
check(slotB === 1, `el botón Plan B activa el slot 1 (es ${slotB})`);
// el plan B tiene su propia geometría — la presión del slider debe reflejarla
const sliderVal = await page.evaluate(() => document.querySelector('input[data-bind="propx"]').value);
const pxB = await page.evaluate(() => { const p = PCF.league.state.tactics.pro; return p.slots[1].pressureLineX; });
const esperadoB = String(Math.round((pxB - 0.24) / 0.48 * 4));
check(sliderVal === esperadoB, `el slider refleja la presión del plan B (${sliderVal} vs ${esperadoB})`);
await page.locator('.tacg__plans button').nth(0).click();
await page.waitForTimeout(450);
// borrar el esquema para dejar limpio
await page.locator('[data-action="pro-scheme-del"][data-arg="0"]').click();
await page.waitForTimeout(400);
const nSchemes2 = await page.evaluate(() => (PCF.league.state.tactics.pro.schemes || []).length);
check(nSchemes2 === 0, `esquema borrado (quedan ${nSchemes2})`);

console.log('=== PIZARRA SIMPLE: ARRASTRE DE CHAPAS ===');
// token 10 al punto 50% ancho / 8% alto del campo -> hx=0.92, hy=0.5
const pitchBox = await page.locator('[data-tacg-pitch]').boundingBox();
const tokBox = await page.locator('[data-tacg-slot="10"]').boundingBox();
check(!!pitchBox && !!tokBox, 'la pizarra y las chapas tienen geometría');
if (pitchBox && tokBox) {
  await page.mouse.move(tokBox.x + tokBox.width / 2, tokBox.y + tokBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(pitchBox.x + pitchBox.width * 0.5, pitchBox.y + pitchBox.height * 0.08, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  const pos10 = await page.evaluate(() => {
    const p = PCF.league.state.tactics.pro;
    return p.slots[p.activeSlot].attackPos[10];
  });
  check(Math.abs(pos10.x - 0.92) < 0.03 && Math.abs(pos10.y - 0.5) < 0.03,
    `arrastrar la chapa escribe attackPos exacto (${JSON.stringify(pos10)})`);
}

console.log('=== PIZARRA SIMPLE: LÍNEA DE BLOQUE ARRASTRABLE ===');
if (pitchBox) {
  const lbox = await page.locator('[data-tacg-press]').boundingBox();
  if (lbox) {
    await page.mouse.move(pitchBox.x + pitchBox.width * 0.5, lbox.y - 2);
    await page.mouse.down();
    await page.mouse.move(pitchBox.x + pitchBox.width * 0.5, pitchBox.y + pitchBox.height * 0.15, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(400);
  }
  const lin = await page.evaluate(() => {
    const p = PCF.league.state.tactics.pro;
    return {
      px: p.slots[p.activeSlot].pressureLineX,
      slider: document.querySelector('input[data-bind="propx"]').value,
      label: (document.querySelector('#out-propx') || {}).textContent || '',
    };
  });
  check(Math.abs(lin.px - 0.72) < 0.02, `arrastrar la línea arriba escribe el bloque alto (${lin.px})`);
  check(lin.slider === '4' && /Asfixiante/.test(lin.label), `slider y etiqueta se sincronizan en vivo (${lin.slider}, ${lin.label})`);
  // devolver el bloque a medio por el slider para el resto de pruebas
  await page.locator('input[data-bind="propx"]').evaluate(el => { el.value = '2'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(300);
}

console.log('=== FASE SIN BALÓN ===');
await page.locator('[data-action="tac-phase"][data-arg="def"]').click();
await page.waitForTimeout(450);
const faseDef = await page.evaluate(() => {
  const p = PCF.league.state.tactics.pro;
  const ps = p.slots[p.activeSlot];
  const tok = document.querySelector('[data-tacg-slot="5"]');
  const def = ps.defensePos[5];
  return {
    hayTokens: document.querySelectorAll('[data-tacg-slot]').length,
    defPos: def, topTok: tok ? parseFloat(tok.style.top) : null,
    esperadoTop: def ? (1 - def.x) * 100 : null,
  };
});
check(faseDef.hayTokens === 11, 'la fase sin balón pinta las once chapas');
check(faseDef.topTok !== null && Math.abs(faseDef.topTok - faseDef.esperadoTop) < 0.5,
  `las chapas defensivas se colocan por defensePos (${faseDef.topTok} vs ${faseDef.esperadoTop})`);
await page.locator('[data-action="tac-phase"][data-arg="atk"]').click();
await page.waitForTimeout(400);

console.log('=== COHERENCIA CON LA PIZARRA PRO ===');
await page.locator('[data-action="tac-tab"][data-arg="avanzadas"]').click();
await page.waitForTimeout(2400);
const coh = await page.evaluate(() => {
  const fr = document.querySelector('iframe[data-tacpro]');
  if (!fr || !fr.contentWindow || !fr.contentWindow.PCFPRO) return { ok: false };
  const st = fr.contentWindow.PCFPRO.state;
  const p = PCF.league.state.tactics.pro;
  const ps = p.slots[p.activeSlot];
  const pgSlot = st && st.slots ? st.slots[st.activeSlot] : null;
  return {
    ok: true,
    proX: ps.attackPos[10] ? ps.attackPos[10].x : null,
    pgX: pgSlot && pgSlot.attackPos && pgSlot.attackPos[10] ? pgSlot.attackPos[10].x : null,
    proPx: ps.pressureLineX, pgPx: pgSlot ? pgSlot.pressureLineX : null,
  };
});
check(coh.ok, 'la pizarra pro expone su estado para la coherencia');
if (coh.ok && coh.proX !== null && coh.pgX !== null) {
  check(Math.abs(coh.proX - coh.pgX) < 0.02, `la chapa arrastrada en general aparece en la pro (${coh.proX} vs ${coh.pgX})`);
  check(Math.abs(coh.proPx - coh.pgPx) < 0.02, `el bloque arrastrado en general aparece en la pro (${coh.proPx} vs ${coh.pgPx})`);
}
await page.locator('[data-action="tac-tab"][data-arg="general"]').click();
await page.waitForTimeout(500);

console.log('=== PESTAÑA AVANZADAS ===');
await page.locator('[data-action="tac-tab"][data-arg="avanzadas"]').click();
await page.waitForTimeout(2200);
const avz = await page.evaluate(() => {
  const fr = document.querySelector('iframe[data-tacpro]');
  const pro = PCF.league.state.tactics.pro;
  return { iframe: !!fr, sembrado: !!(fr && fr.contentWindow && fr.contentWindow.PCFPRO), activeSlot: pro.activeSlot };
});
check(avz.iframe && avz.sembrado, 'la pizarra pro monta y se siembra en avanzadas');
await page.screenshot({ path: outDir + '/tacg-avanzadas.png' });

console.log('=== IDA Y VUELTA + OVERFLOW ===');
await page.locator('[data-action="tac-tab"][data-arg="general"]').click();
await page.waitForTimeout(600);
const fin = await page.evaluate(() => {
  const el = document.querySelector('#scr-body');
  const tacg = document.querySelector('.tacg');
  return {
    generalVuelve: !!tacg,
    overflowBody: el ? el.scrollHeight - el.clientHeight : -1,
  };
});
check(fin.generalVuelve, 'la vuelta a general remonta la pantalla');
check(fin.overflowBody <= 4, `sin scroll vertical en el cuerpo (overflow ${fin.overflowBody}px)`);
await page.screenshot({ path: outDir + '/tacg-general-final.png' });

console.log('\n=== ERRORES JS ===');
console.log(errors.length ? errors.join('\n') : '(ninguno)');
console.log('\n=== RESULTADO ===');
console.log(fails.length ? `FALLOS (${fails.length}):\n` + fails.join('\n') : 'TODO PASS');
if (errors.length) console.log('ERRORES JS PRESENTES');
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
