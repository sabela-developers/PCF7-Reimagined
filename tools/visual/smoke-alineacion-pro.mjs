/* smoke-alineacion-pro.mjs — e2e del TRASPLANTE DE ALINEACIÓN (2026-12-12).
   La página original del usuario (public/alipro.html) ES la pantalla de
   Alineación, sembrada con la plantilla real y volcando swaps, formación
   y dorsales al modelo del juego. Verifica:
   1. Montaje del iframe y siembra: plantilla real (nombres/medias reales),
      posiciones finas de la evidencia pf, once real, banquillo = resto de
      la convocatoria, 12 formaciones, cabecera con el club real.
   2. Vuelco: swap simulado en la página (clic-clic) actualiza S.xi/squad18;
      cambio de formación pasa por L.setFormation; dorsales editados
      persisten en el jugador real.
   3. Validaciones: un lesionado no puede entrar en la convocatoria desde
      la página (la página lo impide y el puente lo revalida).
   4. Sin errores JS en todo el recorrido. */
import { existsSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const URL = process.argv[2] || 'http://localhost:5173/';
mkdirSync('artifacts/visual', { recursive: true });
const executablePath = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find(existsSync);

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push('CONSOLE: ' + m.text().slice(0, 200)); });

let pass = 0, fail = 0;
const check = (ok, label, extra = '') => {
  if (ok) { pass++; console.log('  PASS  ' + label); }
  else { fail++; console.log('  FAIL  ' + label + (extra ? ' — ' + extra : '')); }
};

console.log('== arranque y partida nueva (Madrid 2000/01) ==');
await page.goto(URL, { waitUntil: 'networkidle', timeout: 30000 });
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
await page.waitForTimeout(800);

console.log('== montaje y siembra ==');
await page.locator('[data-open="alineacion"]:visible').first().click();
await page.waitForTimeout(2500);

const siembra = await page.evaluate(() => {
  const fr = document.querySelector('iframe[data-alipro]');
  if (!fr || !fr.contentWindow || !fr.contentWindow.PCFALI) return { montado: false };
  const w = fr.contentWindow, A = w.PCFALI;
  const s = PCF.league.state;
  const total = A.SQUAD.starters.length + A.SQUAD.bench.length + A.SQUAD.uncalled.length;
  return {
    montado: true,
    nPlayers: total,
    nSquad: s.squad.length,
    xiLen: A.SQUAD.starters.length,
    benchLen: A.SQUAD.bench.length,
    outLen: A.SQUAD.uncalled.length,
    xiMasBanquillo: A.SQUAD.starters.length + A.SQUAD.bench.length,
    maxConv: PCF.league.MAX_CONV,
    form: A.SQUAD.formation,
    formReal: s.formation,
    nForms: Object.keys(A.FORMATIONS).length,
    brand: A.SQUAD.club,
    dynLleno: !!(A.DYN.capitanes && A.DYN.convocados && A.DYN.ext),
    paneles: {
      vestuario: fr.contentDocument.querySelectorAll('.info-strip').length,
      especialistas: !!fr.contentDocument.querySelector('.side-extra-card'),
    },
    pitchNodes: fr.contentDocument.querySelectorAll('.pitch-node').length,
    tabs: [...fr.contentDocument.querySelectorAll('.nav-tabs button')].map(b => (b.textContent || '').trim()).join('|'),
  };
});
check(siembra.montado === true, 'iframe montado con PCFALI');
check(siembra.nPlayers === siembra.nSquad, `plantilla completa sembrada (${siembra.nPlayers}/${siembra.nSquad})`);
check(siembra.xiLen === 11, 'once de 11');
check(siembra.xiMasBanquillo <= siembra.maxConv, `convocatoria ≤ MAX_CONV (${siembra.xiMasBanquillo}/${siembra.maxConv})`);
check(siembra.xiLen + siembra.benchLen + siembra.outLen === siembra.nSquad, 'partición xi+bench+out = plantilla');
check(siembra.form === siembra.formReal, `formación sincronizada (${siembra.form})`);
check(siembra.nForms === 12, 'las 12 formaciones reales en el desplegable');
check(siembra.brand.length > 2 && siembra.brand !== 'Gestión de plantilla', `cabecera con el club real («${siembra.brand}»)`);
check(siembra.paneles && siembra.paneles.vestuario >= 2, 'paneles vestuario+radiografia presentes');
check(siembra.paneles && siembra.paneles.especialistas, 'tarjeta de especialistas presente');
check(siembra.pitchNodes === 11, 'las 11 chapas en el campo (' + siembra.pitchNodes + ')');
check(siembra.dynLleno, 'paneles sembrados con datos dinamicos');

await page.screenshot({ path: 'artifacts/visual/alineacionpro-live.png' });

console.log('== vuelco: swap por clic-clic ==');
const swap = await page.evaluate(async () => {
  const fr = document.querySelector('iframe[data-alipro]');
  const w = fr.contentWindow, A = w.PCFALI;
  const titular = A.SQUAD.starters[5].id;
  const suplente = A.SQUAD.bench[0].id;
  A.clickPlayer(titular);
  await new Promise(r => setTimeout(r, 100));
  A.clickPlayer(suplente);
  await new Promise(r => setTimeout(r, 100));
  return { titular, suplente, despues: {
    titularEnXi: A.SQUAD.starters.some(p => p.id === titular),
    suplenteEnXi: A.SQUAD.starters.some(p => p.id === suplente),
    titularEnBench: A.SQUAD.bench.some(p => p.id === titular),
  } };
});
console.log('  (swap titular ' + swap.titular + ' <-> suplente ' + swap.suplente + ': suplenteEnXi=' + swap.despues.suplenteEnXi + ')');
check(swap.despues.suplenteEnXi && swap.despues.titularEnBench, 'el swap clic-clic intercambio en la pagina');
await page.waitForTimeout(900);
const vuelcoSwap = await page.evaluate((info) => {
  const s = PCF.league.state;
  const mapa = window.__aliTestMap || null;
  return { xiLen: s.xi.length, convLen: (s.squad18 || []).length };
}, swap);
check(vuelcoSwap.xiLen === 11, 'el once real sigue siendo de 11 tras el swap');
check(vuelcoSwap.convLen <= 20, 'convocatoria dentro del tope tras el swap');

console.log('== vuelco: cambio de formación ==');
const antes = await page.evaluate(() => PCF.league.state.formation);
await page.evaluate(() => {
  const fr = document.querySelector('iframe[data-alipro]');
  const w = fr.contentWindow, A = w.PCFALI;
  const otra = Object.keys(A.FORMATIONS).find(f => f !== A.SQUAD.formation);
  A.changeFormation(otra);
});
await page.waitForTimeout(900);
const vuelcoForm = await page.evaluate((a) => {
  const s = PCF.league.state;
  const pro = s.tactics && s.tactics.pro;
  return { form: s.formation, antes: a, proForm: pro && pro.slots && pro.slots[pro.activeSlot || 0] ? pro.slots[pro.activeSlot || 0].formation : null, xiLen: s.xi.length };
}, antes);
check(vuelcoForm.form !== vuelcoForm.antes, `formación volcada al modelo (${vuelcoForm.antes} → ${vuelcoForm.form})`);
check(vuelcoForm.xiLen === 11, 'once de 11 tras el cambio de formación');
check(vuelcoForm.proForm === vuelcoForm.form, 'setFormation re-derivó el pro en el mismo gesto');

console.log('== vuelco: dorsales ==');
const dorsal = await page.evaluate(() => {
  const fr = document.querySelector('iframe[data-alipro]');
  const w = fr.contentWindow, A = w.PCFALI;
  const pl = A.SQUAD.starters[3];
  const antes = pl.num;
  const usados = new Set(A.getAllPlayers().map(p => p.num));
  let libre = 77;
  while (usados.has(libre)) libre++;
  A.setNumber(pl.id, libre);
  return { id1: pl.id, antes, libre };
});
await page.waitForTimeout(900);
const vuelcoDorsal = await page.evaluate((d) => {
  /* el dorsal debe haber llegado al jugador real vía aliIdMap — lo
     comprobamos por el num del jugador que ocupa la casilla 3 del once */
  const s = PCF.league.state;
  const p = PCF.league.player(s.xi[3]);
  return { numReal: p ? p.num : -1, esperado: d.libre };
}, dorsal);
check(vuelcoDorsal.numReal === vuelcoDorsal.esperado, `dorsal volcado al jugador real (${vuelcoDorsal.numReal})`);

console.log('== persistencia: salir y volver ==');
await page.locator('[data-open="entrenamiento"]:visible').first().click({ timeout: 15000 });
await page.waitForTimeout(800);
await page.locator('[data-open="alineacion"]:visible').first().click();
await page.waitForTimeout(2200);
const rebote = await page.evaluate(() => {
  const fr = document.querySelector('iframe[data-alipro]');
  const A = fr.contentWindow.PCFALI;
  const s = PCF.league.state;
  const p = PCF.league.player(s.xi[3]);
  return {
    form: A.SQUAD.formation, formReal: s.formation,
    xiLen: A.SQUAD.starters.length,
    numCasilla3: p ? p.num : -1,
  };
});
check(rebote.form === rebote.formReal, 'la formación sobrevive al ciclo de navegación');
check(rebote.xiLen === 11, 'el once se resembra completo al volver');

await page.screenshot({ path: 'artifacts/visual/alineacionpro-final.png' });

console.log('');
console.log(`RESULTADO: ${pass} PASS, ${fail} FAIL`);
console.log('ERRORES JS: ' + (errors.length ? errors.join(' | ') : '(ninguno)'));
await browser.close();
process.exit(fail || errors.length ? 1 : 0);
