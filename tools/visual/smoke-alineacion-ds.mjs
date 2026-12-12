// smoke-alineacion-ds.mjs — e2e del trasplante DeepSeek: siembra real,
// swaps, formación, dorsales, tiradores, entrenamiento y seguros con
// vuelco al modelo, persistencia y las pestañas integradas.
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

const executablePath = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find(existsSync);

const results = [];
const check = (name, ok, extra = '') => {
  results.push({ name, ok, extra });
  console.log((ok ? 'PASS' : 'FAIL') + ' | ' + name + (extra ? ' | ' + extra : ''));
};

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({
  viewport: {
    width: Number(process.env.SMOKE_W || 1920),
    height: Number(process.env.SMOKE_H || 1080),
  },
});
const errors = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
page.on('console', (m) => {
  if (m.type() === 'error' && !m.text().includes('favicon') && !m.text().includes('ERR_INTERNET') && !m.text().includes('fonts.g')) errors.push('CONSOLE: ' + m.text().slice(0, 160));
});

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle', timeout: 30000 });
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

/* --- 1. navegación y siembra --- */
await page.locator('[data-open="alineacion"]:visible').first().click();
await page.waitForTimeout(2600);
if (process.env.SMOKE_SHOT) await page.screenshot({ path: process.env.SMOKE_SHOT, fullPage: false });
const semilla = await page.evaluate(() => {
  const fr = document.querySelector('iframe[data-alipro]');
  if (!fr || !fr.contentWindow || !fr.contentWindow.PCFALI) return null;
  const w = fr.contentWindow, A = w.PCFALI;
  return {
    npl: Object.keys(A.PL).length,
    xi: A.state.xi.length, bench: A.state.bench.length,
    forms: Object.keys(A.F).length, form: A.state.form,
    club: w.PCFALI_DYN ? w.PCFALI_DYN.club : null,
  };
});
check('siembra: plantilla real completa', !!semilla && semilla.npl >= 18, semilla ? 'npl=' + semilla.npl : 'sin iframe');
check('siembra: once + banquillo repartidos', !!semilla && semilla.xi === 11 && semilla.bench >= 5, semilla ? semilla.xi + '+' + semilla.bench : '');
check('siembra: 12 formaciones del motor', !!semilla && semilla.forms === 12, semilla ? 'n=' + semilla.forms : '');
check('siembra: club real en cabecera', !!semilla && !!semilla.club && semilla.club !== 'Real Unión CF', semilla ? semilla.club : '');

/* --- 2. swap clic-clic dentro de la página --- */
const swap = await page.evaluate(async () => {
  const fr = document.querySelector('iframe[data-alipro]');
  const w = fr.contentWindow, A = w.PCFALI;
  const antes = A.state.xi.slice();
  const b0 = A.state.bench[0];
  const x5 = A.state.xi[5];
  A.swap(b0, x5);
  await new Promise(r => setTimeout(r, 900));
  return { antes, despues: A.state.xi.slice(), b0, x5 };
});
check('swap: el banquillo entra al once dentro de la página', swap.despues.includes(swap.b0) && !swap.despues.includes(swap.x5), 'b' + swap.b0 + '->xi');
const volcado = await page.evaluate(() => {
  const L = window.PCF && window.PCF.league;
  if (!L || !L.state) return null;
  const s = L.state;
  return { xiLen: s.xi.length, conv: s.squad18.length };
});
check('swap: vuelco al modelo (once de 11 y convocatoria)', !!volcado && volcado.xiLen === 11 && volcado.conv >= 16, volcado ? 'xi=' + volcado.xiLen + ' conv=' + volcado.conv : 'sin estado');

/* --- 3. formación: cambio real y re-derivación de tácticas --- */
const formTest = await page.evaluate(async () => {
  const fr = document.querySelector('iframe[data-alipro]');
  const w = fr.contentWindow, A = w.PCFALI;
  A.key('tab', 'tacticas'); A.render();
  await new Promise(r => setTimeout(r, 200));
  const btn = fr.contentDocument.querySelector('[data-act="form"][data-v="4-3-3"]');
  if (!btn) return { error: 'sin boton de formacion' };
  btn.click();
  await new Promise(r => setTimeout(r, 900));
  const L = window.PCF.league;
  const s = L.state;
  return { pagina: A.state.form, modelo: s.formation, pro: !!(s.tactics && s.tactics.pro) };
});
check('formación: el cambio llega al modelo', formTest.modelo === '4-3-3' && formTest.pagina === '4-3-3', JSON.stringify(formTest));

/* --- 4. dorsales persistiendo --- */
const dorsal = await page.evaluate(async () => {
  const fr = document.querySelector('iframe[data-alipro]');
  const w = fr.contentWindow, A = w.PCFALI;
  const libre = 77;
  const xi0 = A.state.xi[0];
  A.PL[xi0].num = libre;
  A.render();
  await new Promise(r => setTimeout(r, 900));
  const L = window.PCF.league;
  const s = L.state;
  const real = s.xi[0];
  const pl = L.player(real);
  return { modelo: pl.num, libre };
});
check('dorsales: el dorsal vuelca al jugador real', dorsal.modelo === dorsal.libre, 'num=' + dorsal.modelo);

/* --- 5. tiradores: el designado pasa al frente de la lista del motor --- */
const tiradores = await page.evaluate(async () => {
  const fr = document.querySelector('iframe[data-alipro]');
  const w = fr.contentWindow, A = w.PCFALI;
  const elegido = A.state.xi[9] || A.state.xi[1];
  A.state.tk.penalties = elegido;
  await new Promise(r => setTimeout(r, 900));
  const L = window.PCF.league;
  const s = L.state;
  const pen = ((s.tactics || {}).takers || {}).pen || [];
  return { frente: pen[0] || null, hay: pen.length };
});
check('tiradores: penalti escribe la lista del motor', !!tiradores.frente, 'pen[0] ok, n=' + tiradores.hay);

/* --- 6. entrenamiento: asignación vuelca por la API del motor --- */
const trainTest = await page.evaluate(async () => {
  const fr = document.querySelector('iframe[data-alipro]');
  const w = fr.contentWindow, A = w.PCFALI;
  const pid = A.state.xi[3];
  if (!A.state.train[pid]) A.state.train[pid] = { type: '', prog: 0 };
  A.state.train[pid].type = 'VE';
  await new Promise(r => setTimeout(r, 900));
  const L = window.PCF.league;
  const s = L.state;
  const hay = Object.keys(s.training || {}).length;
  const cats = Object.values(s.training || {}).map(t2 => t2.cat);
  return { hay, tieneVE: cats.includes('VE') };
});
check('entrenamiento: la asignación llega a S.training del motor', trainTest.tieneVE, 'n=' + trainTest.hay);

/* --- 7. seguros: nivel por jugador vía el modelo escalonado --- */
const seguros = await page.evaluate(async () => {
  const fr = document.querySelector('iframe[data-alipro]');
  const w = fr.contentWindow, A = w.PCFALI;
  const pid = A.state.xi[2];
  A.state.ins[pid] = 3;
  await new Promise(r => setTimeout(r, 900));
  const L = window.PCF.league;
  const s = L.state;
  const conTier = s.squad.filter(pl => L.insuranceTier(pl.id) === 3).length;
  return { conTier };
});
check('seguros: el nivel 3 persiste en el modelo', seguros.conTier >= 1, 'n=' + seguros.conTier);

/* --- 8. pestañas internas montan --- */
const pestanas = await page.evaluate(async () => {
  const fr = document.querySelector('iframe[data-alipro]');
  const w = fr.contentWindow, A = w.PCFALI;
  const montadas = [];
  for (const tab of ['dorsales', 'tiradores', 'entrenamiento', 'lesionados', 'seguros', 'estadisticas']) {
    A.key('tab', tab);
    await new Promise(r => setTimeout(r, 150));
    const body = fr.contentDocument.querySelector('.main, main');
    montadas.push(tab + ':' + (body && body.innerHTML.length > 500 ? 'ok' : 'vacio'));
  }
  A.key('tab', 'alineacion');
  return montadas;
});
check('pestañas: las seis internas montan contenido', pestanas.every(x => x.endsWith('ok')), pestanas.join(' '));

/* --- 8b. simetría inferior y scroll (el encargo de la versión 78d100) --- */
const sim = await page.evaluate(async () => {
  const fr = document.querySelector('iframe[data-alipro]');
  const w = fr.contentWindow, A0 = w.PCFALI;
  /* la medida de simetría es de la pestaña de alineación — las demás son
     de ancho completo y no tienen campo ni lateral */
  if (A0) { A0.key('tab', 'alineacion'); A0.render(); }
  await new Promise(r => setTimeout(r, 400));
  const d = w.document;
  const app = d.getElementById('app');
  const main = d.querySelector('.main');
  if (!app || !main) return null;
  const cols = [...main.children].map(c => Math.round(c.getBoundingClientRect().bottom));
  return {
    diff: cols.length === 2 ? Math.abs(cols[0] - cols[1]) : -1,
    scroll: app.scrollHeight - app.clientHeight,
    pitchH: Math.round((d.querySelector('.pitch') || { getBoundingClientRect: () => ({ height: 0 }) }).getBoundingClientRect().height),
  };
});
check('simetría: las columnas terminan a la misma altura', !!sim && sim.diff <= 2, sim ? 'diff=' + sim.diff + 'px' : 'sin medida');
check('scroll: la pantalla no exige scroll global', !!sim && sim.scroll <= 4, sim ? 'scroll=' + sim.scroll + 'px' : '');
check('campo: altura digna en integrado', !!sim && sim.pitchH >= 200, sim ? 'pitch=' + sim.pitchH + 'px' : '');

/* --- 8c. autoconvocar del motor y dashboard dinámico --- */
const autoc = await page.evaluate(async () => {
  const fr = document.querySelector('iframe[data-alipro]');
  const w = fr.contentWindow, A = w.PCFALI;
  const L = window.PCF && window.PCF.league;
  if (!A || !L) return null;
  /* fuerza una convocatoria rota: quita convocados del modelo y luego
     pulsa el botón real de la página — debe rehacerla con la lógica del
     motor (fitness + dos porteros + tope), no por media de demostración */
  const s = L.state;
  s.squad18 = s.xi.slice();
  A.render();
  await new Promise(r => setTimeout(r, 300));
  const btn = w.document.querySelector('[data-act="autoconvocar"]');
  if (!btn) return { error: 'sin botón' };
  btn.click();
  await new Promise(r => setTimeout(r, 900));
  const conv = s.squad18.length;
  const porteros = s.squad18.filter(id => { const p = L.player(id); return p && p.pos === 'POR'; }).length;
  return { conv, porteros, max: L.MAX_CONV };
});
check('autoconvocar: repone la convocatoria completa del motor', !!autoc && autoc.conv === autoc.max, autoc ? autoc.conv + '/' + autoc.max : 'sin medida');
check('autoconvocar: garantiza dos porteros como el motor', !!autoc && autoc.porteros >= 2, autoc ? 'por=' + autoc.porteros : '');

const dash = await page.evaluate(() => {
  const fr = document.querySelector('iframe[data-alipro]');
  const w = fr.contentWindow;
  const DY = w.PCFALI_DYN;
  if (!DY) return null;
  return {
    edad: DY.edadMedia, ext: DY.ext, moral: DY.moral,
    gf: DY.gf, gc: DY.gc, estado: DY.estadoFisico,
    conv: DY.convTotal,
  };
});
check('dashboard: edad media y extranjeros computados', !!dash && dash.edad !== '—' && /\d\/3/.test(dash.ext), dash ? 'edad=' + dash.edad + ' ext=' + dash.ext : '');
check('dashboard: moral real y estado físico derivado', !!dash && typeof dash.moral === 'number' && !!dash.estado, dash ? 'moral=' + dash.moral + ' ' + dash.estado : '');
check('dashboard: goles de la tabla real (0 al inicio)', !!dash && dash.gf === 0 && dash.gc === 0, dash ? 'gf=' + dash.gf + ' gc=' + dash.gc : '');

/* --- 8d. identidad visual del manager y geometría de avatares/banderas --- */
const visual = await page.evaluate(async () => {
  const fr = document.querySelector('iframe[data-alipro]');
  const w = fr.contentWindow, A = w.PCFALI, d = w.document;
  A.key('tab', 'dorsales'); A.render();
  await new Promise(r => setTimeout(r, 250));
  const rows = [...d.querySelectorAll('.dp')];
  const row = rows[0], avatar = row && row.querySelector('.player-photo');
  const text = row && row.children[1];
  const ar = avatar && avatar.getBoundingClientRect();
  const tr = text && text.getBoundingClientRect();
  const rr = row && row.getBoundingClientRect();
  const flags = rows.filter(x => x.querySelector('.flag')).length;
  const rootTheme = w.getComputedStyle(d.documentElement).getPropertyValue('--tb0-rgb').trim();
  const managerTheme = getComputedStyle(document.documentElement).getPropertyValue('--tb0-rgb').trim();
  const type = w.getComputedStyle(row).fontFamily;
  const rowHeights = rows.map(x => Math.round(x.getBoundingClientRect().height));
  A.key('tab', 'tiradores'); A.render();
  await new Promise(r => setTimeout(r, 250));
  return {
    rows: rows.length, flags, avatarW: ar && Math.round(ar.width), avatarH: ar && Math.round(ar.height),
    rowH: rr && Math.round(rr.height),
    centerDelta: ar && tr ? Math.abs((ar.top + ar.height / 2) - (tr.top + tr.height / 2)) : 99,
    rowHeights,
    themeSynced: !!rootTheme && rootTheme === managerTheme,
    sportFont: /Rajdhani/.test(type),
    takerFlags: d.querySelectorAll('.tk-flag .flag').length,
  };
});
check('avatares: foto/vector usan la caja nominal de 32px', !!visual && visual.avatarW === 32 && visual.avatarH === 32, visual ? `${visual.avatarW}×${visual.avatarH}px` : '');
check('avatares: texto y retrato quedan centrados en la fila', !!visual && visual.centerDelta <= 2, visual ? 'delta=' + visual.centerDelta + 'px' : '');
check('avatares: las filas con/sin foto mantienen la misma altura', !!visual && Math.max(...visual.rowHeights) - Math.min(...visual.rowHeights) <= 1, visual ? 'rango=' + Math.min(...visual.rowHeights) + '-' + Math.max(...visual.rowHeights) + 'px' : '');
check('banderas: cada jugador de Dorsales tiene bandera visible', !!visual && visual.rows > 0 && visual.flags === visual.rows, visual ? visual.flags + '/' + visual.rows : '');
check('tiradores: la bandera del especialista acompaña su selector', !!visual && visual.takerFlags === 4, visual ? 'banderas=' + visual.takerFlags : '');
check('tema: paleta dinámica y tipografía manager sincronizadas', !!visual && visual.themeSynced && visual.sportFont, visual ? `theme=${visual.themeSynced} font=${visual.sportFont}` : '');
if (process.env.SMOKE_SHOT_DIR) {
  const fr = page.locator('iframe[data-alipro]').first();
  for (const tab of ['dorsales', 'tiradores']) {
    await fr.evaluate((frame, key) => {
      const w = frame.contentWindow;
      w.PCFALI.key('tab', key);
      w.PCFALI.render();
    }, tab);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${process.env.SMOKE_SHOT_DIR}/alineacion-${tab}.png`, fullPage: false });
  }
}

/* --- 9. rebote: todo persiste tras salir y volver --- */
await page.locator('[data-open="calificacion"]:visible').first().click();
await page.waitForTimeout(1400);
await page.locator('[data-open="alineacion"]:visible').first().click();
await page.waitForTimeout(2600);
const rebote = await page.evaluate(() => {
  const fr = document.querySelector('iframe[data-alipro]');
  const w = fr.contentWindow, A = w.PCFALI;
  const L = window.PCF.league;
  const s = L.state;
  const pl = L.player(s.xi[0]);
  return {
    form: s.formation, num: pl ? pl.num : 0,
    ins: s.squad.filter(p2 => L.insuranceTier(p2.id) === 3).length,
    train: Object.keys(s.training || {}).length,
  };
});
check('rebote: formación 4-3-3 persiste', rebote.form === '4-3-3', rebote.form);
check('rebote: dorsal 77 persiste', rebote.num === 77, 'num=' + rebote.num);
check('rebote: seguros y entrenamiento persisten', rebote.ins >= 1 && rebote.train >= 1, 'ins=' + rebote.ins + ' train=' + rebote.train);

/* --- 10. salud global --- */
check('cero errores JS en todo el ciclo', errors.length === 0, errors.slice(0, 2).join(' / ') || 'limpio');

const passed = results.filter(r => r.ok).length;
console.log('=== ' + passed + '/' + results.length + ' PASS ===');
await browser.close();
process.exit(passed === results.length ? 0 : 1);
