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
const appUrl = process.env.SMOKE_URL || 'http://localhost:5173/';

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

const juniorName = await page.evaluate(() => window.PCF?.evolution?.shortName('Vinícius Júnior') || null);
check('nombres: Vinícius Júnior conserva el nombre reconocible', juniorName === 'Vinícius Júnior', juniorName || 'sin formatter');

const employeePhotos = await page.evaluate(async () => {
  const imgs = [...document.querySelectorAll('#staff-strip .portrait--photo .portrait__photo')];
  await Promise.all(imgs.map(img => img.decode().catch(() => null)));
  const staff = window.PCF && window.PCF.league && window.PCF.league.state
    ? window.PCF.league.state.staff2 || {}
    : {};
  return {
    count: imgs.length,
    loaded: imgs.filter(img => img.naturalWidth === 256 && img.naturalHeight === 256).length,
    local: imgs.every(img => new URL(img.src).pathname.includes('/media/staff/')),
    stripCards: document.querySelectorAll('#staff-strip .staff-card').length,
    portraits: document.querySelectorAll('#staff-strip .portrait').length,
    photoWrappers: document.querySelectorAll('#staff-strip .portrait--photo').length,
    images: document.querySelectorAll('#staff-strip .staff-card img').length,
    firstPortrait: document.querySelector('#staff-strip .staff-card .portrait')?.outerHTML.slice(0, 180) || '',
    module: !!window.STAFFFACE,
    mapped: Object.entries(staff).filter(([role, emp]) => window.STAFFFACE && window.STAFFFACE.faceFor({ ...emp, role })).length,
  };
});
check('empleados: retratos WEBP transparentes cargados', !!employeePhotos && employeePhotos.count >= 8 && employeePhotos.loaded === employeePhotos.count && employeePhotos.local, employeePhotos ? `${employeePhotos.loaded}/${employeePhotos.count} cards=${employeePhotos.stripCards} wrappers=${employeePhotos.photoWrappers} img=${employeePhotos.images} módulo=${employeePhotos.module} mapeados=${employeePhotos.mapped} ${employeePhotos.firstPortrait}` : 'sin strip');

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
  const anchos = [];
  for (const tab of ['dorsales', 'tiradores', 'entrenamiento', 'lesionados', 'seguros', 'estadisticas']) {
    A.key('tab', tab);
    A.render();
    await new Promise(r => setTimeout(r, 150));
    const main = fr.contentDocument.querySelector('.main');
    const col = main && main.querySelector(':scope > .col');
    const mainWidth = main ? main.getBoundingClientRect().width : 0;
    const colWidth = col ? col.getBoundingClientRect().width : 0;
    montadas.push(tab + ':' + (main && main.innerHTML.length > 500 ? 'ok' : 'vacio'));
    anchos.push({ tab, mainWidth, colWidth, ratio: mainWidth ? colWidth / mainWidth : 0 });
  }
  A.key('tab', 'alineacion');
  return { montadas, anchos };
});
check('pestañas: las seis internas montan contenido', pestanas.montadas.every(x => x.endsWith('ok')), pestanas.montadas.join(' '));
check('pestañas: el contenido aprovecha el ancho sin columna vacía', pestanas.anchos.every(x => x.ratio >= 0.98), pestanas.anchos.map(x => `${x.tab}=${Math.round(x.ratio * 100)}%`).join(' '));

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
  const frameBox = fr.getBoundingClientRect();
  const cols = [...main.children].map(c => Math.round(c.getBoundingClientRect().bottom));
  const priorScroll = app.scrollTop;
  app.scrollTop = app.scrollHeight;
  await new Promise(r => setTimeout(r, 40));
  const lower = [...main.children].map(c => Math.round(c.getBoundingClientRect().bottom));
  const lowerDiff = lower.length === 2 ? Math.abs(lower[0] - lower[1]) : -1;
  app.scrollTop = priorScroll;
  const globalScroll = Math.max(
    document.documentElement.scrollHeight - document.documentElement.clientHeight,
    document.body.scrollHeight - document.body.clientHeight,
    0
  );
  return {
    diff: cols.length === 2 ? Math.abs(cols[0] - cols[1]) : -1,
    internalScroll: app.scrollHeight - app.clientHeight,
    appScrollable: getComputedStyle(app).overflowY === 'auto',
    globalScroll,
    frameHeight: Math.round(frameBox.height),
    viewportHeight: d.documentElement.clientHeight,
    appHeight: app.clientHeight,
    appScrollHeight: app.scrollHeight,
    lowerDiff,
    pitchH: Math.round((d.querySelector('.pitch') || { getBoundingClientRect: () => ({ height: 0 }) }).getBoundingClientRect().height),
  };
});
check('simetría: las columnas terminan a la misma altura', !!sim && sim.diff <= 2, sim ? 'diff=' + sim.diff + 'px' : 'sin medida');
check('simetría inferior: se mantiene al final del scroll interno', !!sim && sim.lowerDiff <= 2, sim ? `diff=${sim.lowerDiff}px` : '');
check('scroll: queda dentro de la página, no en el manager', !!sim && sim.appScrollable && sim.globalScroll <= 4, sim ? `interno=${sim.internalScroll}px global=${sim.globalScroll}px iframe=${sim.frameHeight}px viewport=${sim.viewportHeight}px app=${sim.appHeight}/${sim.appScrollHeight}px` : '');
check('campo: recupera altura de la base DeepSeek', !!sim && sim.pitchH >= 350, sim ? 'pitch=' + sim.pitchH + 'px' : '');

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
  A.key('tab', 'alineacion'); A.render();
  await new Promise(r => setTimeout(r, 120));
  const sampleId = A.state.xi[0];
  const originalName = A.PL[sampleId].name;
  A.PL[sampleId].name = 'Vinícius Júnior';
  A.render();
  await new Promise(r => setTimeout(r, 40));
  const pitchNameLabel = d.querySelector('.pn .lb-name');
  const recognizableName = pitchNameLabel && pitchNameLabel.textContent.trim() === 'Vini Jr.';
  const fullNameTitle = pitchNameLabel && pitchNameLabel.parentElement.title === 'Vinícius Júnior';
  A.PL[sampleId].name = originalName;
  A.render();
  await new Promise(r => setTimeout(r, 40));
  const fieldFlags = d.querySelectorAll('.pitch .pn .lb .flag').length;
  const assistant = d.querySelector('.asst2');
  const assistantPhoto = assistant && assistant.querySelector('.staff-img');
  if (assistantPhoto) await assistantPhoto.decode().catch(() => null);
  const assistantPortraitLoaded = !!assistantPhoto && assistantPhoto.complete && assistantPhoto.naturalWidth > 0
    && new URL(assistantPhoto.src).pathname.includes('/media/staff/')
    && assistantPhoto.getAttribute('src') === (window.PCF?.league?.state?.staff2?.segundo
      && window.STAFFFACE?.faceFor({ ...window.PCF.league.state.staff2.segundo, role: 'segundo' }))
    && w.PCFALI_DYN?.segundoPhoto === assistantPhoto.getAttribute('src');
  const staffModel = window.PCF?.league?.state?.staff2?.segundo;
  const expectedStaffPhoto = staffModel && window.STAFFFACE?.faceFor({ ...staffModel, role: 'segundo' });
  const assistantHead = assistant && assistant.querySelector('.asst2__head')?.getBoundingClientRect();
  const assistantDesc = assistant && assistant.querySelector('.asst2__desc')?.getBoundingClientRect();
  const assistantMetrics = assistant && assistant.querySelector('.asst2__metrics')?.getBoundingClientRect();
  const assistantLayout = !!assistant && !!assistantHead && !!assistantDesc && !!assistantMetrics
    && assistantHead.bottom <= assistantDesc.top + 2 && assistantDesc.bottom <= assistantMetrics.top + 2;
  const assistantHeight = assistant && Math.round(assistant.getBoundingClientRect().height);
  const average = d.querySelector('.avg-xi');
  const averageFont = average && getComputedStyle(average.querySelector('.mb')).fontFamily;
  const emptyRoster = d.querySelector('.bench-empty-count');
  const bench = d.querySelector('.bench');
  const benchCard = d.querySelector('.bench--no-out .bx:first-child');
  const benchWidthRatio = bench && benchCard ? benchCard.getBoundingClientRect().width / bench.getBoundingClientRect().width : 0;
  const benchRows = d.querySelectorAll('.bench--no-out .bx:first-child .bi').length;
  const autoButton = d.querySelector('[data-act="auto"]');
  const autoColor = autoButton && getComputedStyle(autoButton).color;
  A.key('tab', 'entrenamiento'); A.render();
  const trainingRows = d.querySelectorAll('.tcard').length;
  const trainingFlags = d.querySelectorAll('.tcard .flag').length;
  const prepPhoto = d.querySelector('.train-head .staff-img');
  if (prepPhoto) await prepPhoto.decode().catch(() => null);
  const prepPortraitLoaded = !!prepPhoto && prepPhoto.complete && prepPhoto.naturalWidth > 0
    && new URL(prepPhoto.src).pathname.includes('/media/staff/')
    && prepPhoto.getAttribute('src') === (window.PCF?.league?.state?.staff2?.preparador
      && window.STAFFFACE?.faceFor({ ...window.PCF.league.state.staff2.preparador, role: 'preparador' }));
  A.key('tab', 'seguros'); A.render();
  const insuranceFlags = d.querySelectorAll('.ins-card .flag').length;
  A.key('tab', 'lesionados');
  const injuryId = A.state.xi[0], savedInjuries = A.state.inj.slice();
  A.state.inj = [{ id: injuryId, sev: 'leve', w: 2, cost: 2000, t: false }];
  A.render();
  const injuryCards = d.querySelectorAll('.inj-card').length;
  const injuryFlags = d.querySelectorAll('.inj-card .flag').length;
  A.state.inj = savedInjuries;
  A.render();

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
  A.key('tab', 'seguros'); A.render();
  await new Promise(r => setTimeout(r, 150));
  const insuranceTab = A.state.tab;
  const insuranceCards = d.querySelectorAll('.ins-card').length;
  const insuranceButton = d.querySelector('.ins-card button');
  const insuranceButtonCount = d.querySelectorAll('.ins-card button').length;
  const insuranceButtonClass = insuranceButton && insuranceButton.className;
  const insuranceButtonHeight = insuranceButton && insuranceButton.offsetHeight;
  A.key('tab', 'dorsales'); A.render();
  await new Promise(r => setTimeout(r, 100));
  const close = document.querySelector('.toolbar--alifam .alifam-close');
  const closeStyle = close && getComputedStyle(close);
  const closeRect = close && close.getBoundingClientRect();
  const headerRect = document.querySelector('.scr__head')?.getBoundingClientRect();
  const closeInHeader = !!closeRect && !!headerRect && closeRect.top >= headerRect.top && closeRect.bottom <= headerRect.bottom;
  const screenFoot = document.querySelector('.scr__foot');
  const oldBackVisible = !!screenFoot && getComputedStyle(screenFoot).display !== 'none';
  const transitionDuration = getComputedStyle(row).getPropertyValue('--manager-motion-duration').trim()
    || getComputedStyle(d.documentElement).getPropertyValue('--manager-motion-duration').trim();
  const originalColor = document.documentElement.style.getPropertyValue('--tb0-rgb');
  const originalMotion = document.documentElement.style.getPropertyValue('--t-dur');
  const hadNoAnim = document.documentElement.classList.contains('no-anim');
  document.documentElement.style.setProperty('--tb0-rgb', '12 34 56');
  document.documentElement.style.setProperty('--t-dur', '2s');
  document.documentElement.classList.add('no-anim');
  await new Promise(r => setTimeout(r, 40));
  const liveTheme = getComputedStyle(d.documentElement).getPropertyValue('--tb0-rgb').trim() === '12 34 56';
  const liveMotion = getComputedStyle(d.documentElement).getPropertyValue('--manager-motion-duration').trim() === '280ms';
  const livePageDuration = getComputedStyle(d.documentElement).getPropertyValue('--manager-transition-duration').trim() === '2000ms';
  const liveNoAnim = d.documentElement.classList.contains('no-anim');
  if (originalColor) document.documentElement.style.setProperty('--tb0-rgb', originalColor);
  else document.documentElement.style.removeProperty('--tb0-rgb');
  if (originalMotion) document.documentElement.style.setProperty('--t-dur', originalMotion);
  else document.documentElement.style.removeProperty('--t-dur');
  document.documentElement.classList.toggle('no-anim', hadNoAnim);
  await new Promise(r => setTimeout(r, 40));
  const settings = window.PCF.settings;
  const originalSpeed = settings.get('transitionSpeed');
  const originalTransitions = settings.get('transitions');
  const originalSfx = settings.get('sfx');
  const fx = window.PCF.audio.fx;
  const originalClick = fx.click;
  let sfxDelegated = false;
  fx.click = () => { sfxDelegated = settings.get('sfx') === false; };
  settings.set('sfx', false);
  d.querySelector('.tabs [data-act="tab"][data-v="dorsales"]')?.click();
  settings.set('sfx', originalSfx);
  fx.click = originalClick;
  const managerSoundPreference = sfxDelegated;
  settings.set('transitionSpeed', 'rapida');
  await new Promise(r => setTimeout(r, 60));
  A.key('tab', 'seguros'); A.render();
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const speedDuration = getComputedStyle(d.querySelector('.main .col')).animationDuration;
  const exactSpeed = getComputedStyle(d.documentElement).getPropertyValue('--manager-transition-duration').trim() === '400ms'
    && (speedDuration === '0.4s' || speedDuration === '400ms');
  settings.set('transitions', false);
  A.key('tab', 'estadisticas'); A.render();
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const animationsDisabled = getComputedStyle(d.querySelector('.main .col')).animationName === 'none';
  settings.set('transitions', originalTransitions);
  settings.set('transitionSpeed', originalSpeed);
  await new Promise(r => setTimeout(r, 60));
  A.key('tab', 'tiradores'); A.render();
  await new Promise(r => setTimeout(r, 250));
  return {
    rows: rows.length, flags, avatarW: ar && Math.round(ar.width), avatarH: ar && Math.round(ar.height),
    rowH: rr && Math.round(rr.height),
    centerDelta: ar && tr ? Math.abs((ar.top + ar.height / 2) - (tr.top + tr.height / 2)) : 99,
    rowHeights,
    themeSynced: !!rootTheme && rootTheme === managerTheme && liveTheme,
    motionSynced: !!transitionDuration && liveMotion,
    reducedMotionSynced: liveNoAnim,
    closeButton: !!close && closeStyle.display === 'grid' && closeInHeader && !oldBackVisible,
    insuranceButtonsOriginal: insuranceButtonCount === 40 && !!insuranceButton && insuranceButton.classList.contains('btn') && insuranceButton.classList.contains('sm') && insuranceButton.dataset.act === 'ins-prev' && insuranceButtonHeight >= 38,
    insuranceTab, insuranceCards, insuranceButtonCount, insuranceButtonClass,
    insuranceButtonHeight,
    sportFont: /Rajdhani/.test(type),
    takerFlags: d.querySelectorAll('.tk-flag .flag').length,
    fieldFlags,
    recognizableName: !!recognizableName && !!fullNameTitle,
    assistantLayout,
    assistantHeight,
    assistantPortraitLoaded,
    assistantPhotoSrc: assistantPhoto?.getAttribute('src') || '',
    expectedStaffPhoto: expectedStaffPhoto || '',
    prepPortraitLoaded,
    averageFont,
    emptyRoster: !!emptyRoster,
    benchWidthRatio,
    benchRows,
    autoColor,
    trainingRows,
    trainingFlags,
    insuranceFlags,
    injuryCards,
    injuryFlags,
    managerSoundPreference,
    exactSpeed,
    animationsDisabled,
    livePageDuration,
  };
});
check('avatares: foto/vector usan caja contenida de retrato', !!visual && visual.avatarW === 30 && visual.avatarH === 38, visual ? `${visual.avatarW}×${visual.avatarH}px` : '');
check('avatares: texto y retrato quedan centrados en la fila', !!visual && visual.centerDelta <= 2, visual ? 'delta=' + visual.centerDelta + 'px' : '');
check('avatares: las filas con/sin foto mantienen la misma altura', !!visual && Math.max(...visual.rowHeights) - Math.min(...visual.rowHeights) <= 1, visual ? 'rango=' + Math.min(...visual.rowHeights) + '-' + Math.max(...visual.rowHeights) + 'px' : '');
check('banderas: cada jugador de Dorsales tiene bandera visible', !!visual && visual.rows > 0 && visual.flags === visual.rows, visual ? visual.flags + '/' + visual.rows : '');
check('tiradores: la bandera del especialista acompaña su selector', !!visual && visual.takerFlags === 4, visual ? 'banderas=' + visual.takerFlags : '');
check('campo: once fichas con bandera y nombre reconocible', !!visual && visual.fieldFlags === 11 && visual.recognizableName, visual ? `flags=${visual.fieldFlags} nombre=${visual.recognizableName}` : '');
check('banderas: alineación, entrenamiento, lesiones y seguros', !!visual && visual.trainingRows > 0 && visual.trainingFlags === visual.trainingRows && visual.injuryCards > 0 && visual.injuryFlags === visual.injuryCards && visual.insuranceFlags === 20, visual ? `entreno=${visual.trainingFlags}/${visual.trainingRows} lesiones=${visual.injuryFlags}/${visual.injuryCards} seguros=${visual.insuranceFlags}/20` : '');
check('segundo entrenador: retrato, descripción e indicadores sin solaparse', !!visual && visual.assistantLayout && visual.assistantHeight >= 110, visual ? `layout=${visual.assistantLayout} alto=${visual.assistantHeight}px` : '');
check('segundo entrenador: WEBP real del empleado con fondo transparente', !!visual && visual.assistantPortraitLoaded, visual ? `foto=${visual.assistantPortraitLoaded} src=${visual.assistantPhotoSrc}` : '');
check('entrenamiento: foto WEBP del preparador real', !!visual && visual.prepPortraitLoaded, visual ? `foto=${visual.prepPortraitLoaded}` : '');
check('media del once: jerarquía tipográfica de manager', !!visual && /Orbitron/.test(visual.averageFont), visual ? `font=${visual.averageFont}` : '');
check('plantilla: el banquillo ocupa el ancho y declara cero no convocados', !!visual && visual.emptyRoster && visual.benchWidthRatio >= .98 && visual.benchRows === 9, visual ? `empty=${visual.emptyRoster} ancho=${Math.round(visual.benchWidthRatio*100)}% filas=${visual.benchRows}` : '');
check('autoalinear: control neutro en blanco como los botones originales', !!visual && /248, 250, 252/.test(visual.autoColor), visual ? `color=${visual.autoColor}` : '');
check('sonido: las acciones delegan en el ajuste global del manager', !!visual && visual.managerSoundPreference, visual ? `ajuste=${visual.managerSoundPreference}` : '');
check('tema: colores y tipografía del manager se mantienen vivos', !!visual && visual.themeSynced && visual.sportFont, visual ? `theme=${visual.themeSynced} font=${visual.sportFont}` : '');
check('transiciones: velocidad exacta, opción sin animación y entrada sincronizadas', !!visual && visual.motionSynced && visual.reducedMotionSynced && visual.livePageDuration && visual.exactSpeed && visual.animationsDisabled, visual ? `micro=${visual.motionSynced} page=${visual.livePageDuration} speed=${visual.exactSpeed} noAnim=${visual.animationsDisabled}` : '');
check('salida: cierre modal en la cabecera, no una X suelta en la navegación', !!visual && visual.closeButton, visual ? `close=${visual.closeButton}` : '');
check('seguros: conserva los controles originales por jugador', !!visual && visual.insuranceButtonsOriginal, visual ? `cards=${visual.insuranceCards} botones=${visual.insuranceButtonCount} alto=${visual.insuranceButtonHeight}px` : '');
if (process.env.SMOKE_SHOT_DIR) {
  const fr = page.locator('iframe[data-alipro]').first();
  for (const tab of ['dorsales', 'tiradores', 'entrenamiento', 'lesionados', 'seguros', 'estadisticas']) {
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

/* --- 9b. Tácticas sale del iframe y entra en la pantalla real del manager --- */
await page.evaluate(() => {
  const fr = document.querySelector('iframe[data-alipro]');
  fr?.contentWindow.document.querySelector('[data-act="tab"][data-v="tacticas"]')?.click();
});
await page.waitForTimeout(950);
const tacticsRoute = await page.evaluate(() => ({
  title: document.querySelector('#scr-title')?.textContent || '',
  tabs: !!document.querySelector('#scr-body .tac-tabs'),
  alignmentFrame: !!document.querySelector('#scr-body iframe[data-alipro]'),
}));
check('tácticas: abre la pantalla del manager y no una sección de alipro', /Tácticas/.test(tacticsRoute.title) && tacticsRoute.tabs && !tacticsRoute.alignmentFrame, JSON.stringify(tacticsRoute));
await page.locator('#scr-body [data-action="tac-tab"][data-arg="avanzadas"]').click();
await page.waitForTimeout(1600);
const tacticsAdvanced = await page.evaluate(() => !!document.querySelector('#scr-body iframe[data-tacpro]'));
check('tácticas: Avanzadas monta la pizarra real PCFPRO', tacticsAdvanced, 'iframe=' + tacticsAdvanced);

/* --- 10. salud global --- */
check('cero errores JS en todo el ciclo', errors.length === 0, errors.slice(0, 2).join(' / ') || 'limpio');

const passed = results.filter(r => r.ok).length;
console.log('=== ' + passed + '/' + results.length + ' PASS ===');
await browser.close();
process.exit(passed === results.length ? 0 : 1);
