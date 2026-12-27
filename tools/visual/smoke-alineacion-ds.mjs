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

const managerClubMenuRemoved = await page.evaluate(() => !document.querySelector('[data-open="club"]')
  && !!document.querySelector('#caption-stadium') && !document.querySelector('#caption-club'));
check('menú manager: Club retirado y dato del estadio conservado', managerClubMenuRemoved, `${managerClubMenuRemoved}`);

const juniorName = await page.evaluate(() => window.PCF?.evolution?.shortName('Vinícius Júnior') || null);
check('nombres: Vinícius Júnior conserva el nombre reconocible', juniorName === 'Vinícius Júnior', juniorName || 'sin formatter');

const employeePhotos = await page.evaluate(async () => {
  const imgs = [...document.querySelectorAll('#staff-strip .portrait--photo .portrait__photo')];
  await Promise.all(imgs.map(img => img.decode().catch(() => null)));
  const staff = window.PCF && window.PCF.league && window.PCF.league.state
    ? window.PCF.league.state.staff2 || {}
    : {};
  const fallback = window.STAFFFACE?.faceFor({ id: 'smoke-installations', role: 'instalaciones', name: 'Carmen Muestra' }) || '';
  const fallbackResponse = fallback ? await fetch(fallback).catch(() => null) : null;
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
    noSilhouettes: document.querySelectorAll('#staff-strip .portrait .avatar').length === 0,
    fallbackLocal: !!fallback && fallback.startsWith('media/staff/') && !!fallbackResponse?.ok,
    accentedFemale: window.STAFFFACE?.esFemenino('Lucía García') === true,
  };
});
check('empleados: retratos WEBP transparentes cargados', !!employeePhotos && employeePhotos.count >= 8 && employeePhotos.loaded === employeePhotos.count && employeePhotos.local, employeePhotos ? `${employeePhotos.loaded}/${employeePhotos.count} cards=${employeePhotos.stripCards} wrappers=${employeePhotos.photoWrappers} img=${employeePhotos.images} módulo=${employeePhotos.module} mapeados=${employeePhotos.mapped} ${employeePhotos.firstPortrait}` : 'sin strip');
check('empleados: rostros locales también para roles sin lámina, sin monigotes', !!employeePhotos && employeePhotos.noSilhouettes && employeePhotos.fallbackLocal && employeePhotos.accentedFemale, employeePhotos ? `sin siluetas=${employeePhotos.noSilhouettes} fallback=${employeePhotos.fallbackLocal} nombre acentuado=${employeePhotos.accentedFemale}` : '');

/* --- 1. navegación y siembra --- */
const initialMotionSettings = await page.evaluate(() => ({
  transitions: window.PCF.settings.get('transitions'),
  speed: window.PCF.settings.get('transitionSpeed'),
}));
await page.evaluate(() => {
  window.PCF.settings.set('transitions', true);
  window.PCF.settings.set('transitionSpeed', 'rapida');
});
await page.locator('[data-open="alineacion"]:visible').first().click();
await page.waitForTimeout(45);
const entryMotion = await page.evaluate(() => {
  const screen = document.querySelector('.scr');
  const animations = screen?.getAnimations() || [];
  const sweep = animations.find(item => item.animationName === 'sweep');
  const mask = screen ? getComputedStyle(screen).maskImage : 'none';
  return {
    duration: sweep?.effect?.getComputedTiming().duration,
    running: sweep?.playState === 'running',
    curtainOnly: animations.includes(sweep) && !animations.some(item => ['scr-in', 'scr-out'].includes(item.animationName)),
    maskActive: mask !== 'none',
    noAnim: document.documentElement.classList.contains('no-anim'),
  };
});
check('entrada: Alineación usa el barrido visible y la velocidad del manager', entryMotion.duration === 400
  && entryMotion.running && entryMotion.curtainOnly && entryMotion.maskActive && !entryMotion.noAnim,
  `cortinilla=${entryMotion.curtainOnly} ${entryMotion.duration}ms running=${entryMotion.running} mask=${entryMotion.maskActive}`);
await page.waitForTimeout(2600);
if (process.env.SMOKE_SHOT) await page.screenshot({ path: process.env.SMOKE_SHOT, fullPage: false });
const semilla = await page.evaluate(() => {
  const fr = document.querySelector('[data-alipro]');
  if (!fr || !fr.contentWindow || !fr.contentWindow.PCFALI) return null;
  const w = fr.contentWindow, A = w.PCFALI;
  A.playEntry();
  const main = fr.contentDocument.querySelector('.main');
  const contentEntry = main?.getAnimations()
    .find(item => item.animationName === 'ali-screen-enter');
  const contentStyle = main ? w.getComputedStyle(main) : null;
  return {
    npl: Object.keys(A.PL).length,
    xi: A.state.xi.length, bench: A.state.bench.length,
    forms: Object.keys(A.F).length, form: A.state.form,
    club: w.PCFALI_DYN ? w.PCFALI_DYN.club : null,
    officialClubNames: ['Málaga CF', 'FC Barcelona', 'Real Madrid CF'].map(name => window.PCF.packboot.alias(name)),
    playerDisplayName: window.PCF.evolution.displayName('Vinícius Júnior'),
    contentEntryDuration: contentEntry?.effect?.getComputedTiming().duration,
    contentEntryRunning: contentEntry?.playState === 'running',
    contentCurtainOnly: !!contentStyle && contentStyle.maskImage !== 'none'
      && contentStyle.transform === 'none' && contentStyle.opacity === '1',
  };
});
check('siembra: plantilla real completa', !!semilla && semilla.npl >= 18, semilla ? 'npl=' + semilla.npl : 'sin iframe');
check('siembra: once + banquillo repartidos', !!semilla && semilla.xi === 11 && semilla.bench >= 5, semilla ? semilla.xi + '+' + semilla.bench : '');
check('siembra: 12 formaciones del motor', !!semilla && semilla.forms === 12, semilla ? 'n=' + semilla.forms : '');
check('siembra: club con nombre real, sin alias', !!semilla && /Málaga/.test(semilla.club) && !/Málaja/.test(semilla.club), semilla ? semilla.club : '');
check('nombres: clubes sin pseudónimos y con su escritura oficial', !!semilla && semilla.officialClubNames.join('|') === 'Málaga CF|FC Barcelona|Real Madrid CF', semilla ? semilla.officialClubNames.join(' · ') : '');
check('nombres: jugador sin abreviar ni alterar mayúsculas', !!semilla && semilla.playerDisplayName === 'Vinícius Júnior', semilla?.playerDisplayName || '');
check('entrada: el contenido usa la cortinilla a la velocidad elegida', semilla?.contentEntryDuration === 400
  && semilla.contentEntryRunning && semilla.contentCurtainOnly,
  semilla ? `${semilla.contentEntryDuration}ms running=${semilla.contentEntryRunning} cortinilla=${semilla.contentCurtainOnly}` : '');

const scrollBeforeRowPick = await page.evaluate(() => {
  const frame = document.querySelector('[data-alipro]');
  return {
    page: window.scrollY,
    screen: document.querySelector('.scr__body')?.scrollTop || 0,
    iframe: frame?.contentDocument?.getElementById('app')?.scrollTop || 0,
  };
});
await page.evaluate(() => {
  const frame = document.querySelector('[data-alipro]');
  const row = frame?.contentDocument?.querySelectorAll('.tbl tbody tr[data-pid]')[2];
  row?.dispatchEvent(new frame.contentWindow.MouseEvent('click', { bubbles: true, button: 0, view: frame.contentWindow }));
});
await page.waitForTimeout(100);
const scrollAfterRowPick = await page.evaluate(() => {
  const frame = document.querySelector('[data-alipro]');
  return {
    page: window.scrollY,
    screen: document.querySelector('.scr__body')?.scrollTop || 0,
    iframe: frame?.contentDocument?.getElementById('app')?.scrollTop || 0,
  };
});
const focusScrollDelta = Math.max(
  Math.abs(scrollAfterRowPick.page - scrollBeforeRowPick.page),
  Math.abs(scrollAfterRowPick.screen - scrollBeforeRowPick.screen),
  Math.abs(scrollAfterRowPick.iframe - scrollBeforeRowPick.iframe),
);
check('selección de fila: no desplaza el foco ni la pantalla', focusScrollDelta <= 1, `salto=${focusScrollDelta}px`);

/* --- 2. swap clic-clic dentro de la página --- */
const swap = await page.evaluate(async () => {
  const fr = document.querySelector('[data-alipro]');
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
  const fr = document.querySelector('[data-alipro]');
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
  const fr = document.querySelector('[data-alipro]');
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
  const fr = document.querySelector('[data-alipro]');
  const w = fr.contentWindow, A = w.PCFALI;
  const elegido = A.state.xi[9] || A.state.xi[1];
  A.state.tk.penalties = elegido; A.render();
  await new Promise(r => setTimeout(r, 900));
  const L = window.PCF.league;
  const s = L.state;
  const pen = ((s.tactics || {}).takers || {}).pen || [];
  return { frente: pen[0] || null, hay: pen.length };
});
check('tiradores: penalti escribe la lista del motor', !!tiradores.frente, 'pen[0] ok, n=' + tiradores.hay);

/* --- 6. entrenamiento: asignación vuelca por la API del motor --- */
const trainTest = await page.evaluate(async () => {
  const fr = document.querySelector('[data-alipro]');
  const w = fr.contentWindow, A = w.PCFALI;
  const pid = A.state.xi[3];
  if (!A.state.train[pid]) A.state.train[pid] = { type: '', prog: 0 };
  A.state.train[pid].type = 'VE'; A.render();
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
  const fr = document.querySelector('[data-alipro]');
  const w = fr.contentWindow, A = w.PCFALI;
  const pid = A.state.xi[2];
  A.state.ins[pid] = 3; A.render();
  await new Promise(r => setTimeout(r, 900));
  const L = window.PCF.league;
  const s = L.state;
  const conTier = s.squad.filter(pl => L.insuranceTier(pl.id) === 3).length;
  return { conTier };
});
check('seguros: el nivel 3 persiste en el modelo', seguros.conTier >= 1, 'n=' + seguros.conTier);

/* --- 8. pestañas internas montan --- */
const pestanas = await page.evaluate(async () => {
  const fr = document.querySelector('[data-alipro]');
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
  const fr = document.querySelector('[data-alipro]');
  const w = fr.contentWindow, A0 = w.PCFALI;
  /* la medida de simetría es de la pestaña de alineación — las demás son
     de ancho completo y no tienen campo ni lateral */
  if (A0) { A0.key('tab', 'alineacion'); A0.render(); }
  await new Promise(r => setTimeout(r, 400));
  const d = fr.contentDocument;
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
  const dashboard = d.querySelector('.summary-dashboard')?.getBoundingClientRect();
  const employeeCard = d.querySelector('[data-employee-card]')?.getBoundingClientRect();
  const lowerPanelSignedDiff = dashboard && employeeCard
    ? Math.round(dashboard.bottom) - Math.round(employeeCard.bottom) : 999;
  const lowerPanelMetrics = {
    dashboardBottom: dashboard && Math.round(dashboard.bottom),
    employeeBottom: employeeCard && Math.round(employeeCard.bottom),
    columnBottoms: lower,
    dashboardMarginBottom: dashboard && getComputedStyle(d.querySelector('.summary-dashboard')).marginBottom,
    employeeMarginBottom: employeeCard && getComputedStyle(d.querySelector('[data-employee-card]')).marginBottom,
    employeeTransform: employeeCard && getComputedStyle(d.querySelector('[data-employee-card]')).transform,
    employeeParentBottom: employeeCard && Math.round(d.querySelector('[data-employee-card]').parentElement.getBoundingClientRect().bottom),
  };
  const lowerPanelDiff = dashboard && employeeCard
    ? Math.abs(lowerPanelSignedDiff)
    : -1;
  const starters = [...d.querySelectorAll('.tbl tbody tr')];
  const tableViewport = d.querySelector('.tbl')?.closest('.tw')?.getBoundingClientRect();
  const startersVisible = starters.length === 11 && !!tableViewport && starters.every(row => {
    const rect = row.getBoundingClientRect();
    return rect.top >= tableViewport.top - 1 && rect.bottom <= tableViewport.bottom + 1;
  });
  const benchLists = [...d.querySelectorAll('.bench .bl')];
  const benchCounts = benchLists.map(list => list.querySelectorAll('.bi').length);
  const expectedBench = A0.state.bench.length;
  const expectedOut = A0.state.out.length;
  const benchVisible = benchLists.length === 2 && benchLists.every(list => {
    const listRect = list.getBoundingClientRect();
    return [...list.querySelectorAll('.bi')].every(item => {
      const rect = item.getBoundingClientRect();
      return rect.height > 0 && rect.top >= listRect.top - 1 && rect.bottom <= listRect.bottom + 1;
    });
  });
  const benchOverflow = Math.max(0, ...benchLists.map(list => list.scrollHeight - list.clientHeight));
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
    viewportHeight: fr.clientHeight,
    appHeight: app.clientHeight,
    appScrollHeight: app.scrollHeight,
    lowerDiff,
    lowerPanelDiff, lowerPanelSignedDiff, lowerPanelMetrics,
    starterCount: starters.length,
    startersVisible,
    benchCounts,
    expectedBench,
    expectedOut,
    benchVisible,
    benchOverflow,
    /* offset* = píxeles de layout — getBoundingClientRect arrastra el zoom
       del marco del manager (en el iframe la medida interna era sin escala) */
    pitchH: d.querySelector('.pitch')?.offsetHeight || 0,
    pitchW: d.querySelector('.pitch')?.offsetWidth || 0,
    pitchHorizontal: !!d.querySelector('.pitch--horizontal') && d.querySelector('.pitch svg')?.getAttribute('viewBox') === '0 0 90 68',
  };
});
check('simetría: las columnas terminan a la misma altura', !!sim && sim.diff <= 2, sim ? 'diff=' + sim.diff + 'px' : 'sin medida');
check('simetría inferior: se mantiene al final del scroll interno', !!sim && sim.lowerDiff <= 2, sim ? `diff=${sim.lowerDiff}px` : '');
check('simetría visual: dashboard y ficha terminan en el mismo borde', !!sim && sim.lowerPanelDiff <= 2, sim ? `paneles=${sim.lowerPanelDiff}px firmado=${sim.lowerPanelSignedDiff}px detalle=${JSON.stringify(sim.lowerPanelMetrics)}` : '');
check('scroll: Alineación cabe sin scroll global ni interno', !!sim && sim.appScrollable && sim.globalScroll <= 4 && sim.internalScroll <= 4, sim ? `interno=${sim.internalScroll}px global=${sim.globalScroll}px iframe=${sim.frameHeight}px viewport=${sim.viewportHeight}px app=${sim.appHeight}/${sim.appScrollHeight}px` : '');
check('campo: orientación horizontal y altura compacta', !!sim && sim.pitchHorizontal && sim.pitchW > sim.pitchH && sim.pitchH <= 260, sim ? `${sim.pitchW}×${sim.pitchH}px horizontal=${sim.pitchHorizontal}` : '');
check('alineación: los 11 titulares quedan completos en la tabla', !!sim && sim.starterCount === 11 && sim.startersVisible, sim ? `${sim.starterCount}/11 visibles=${sim.startersVisible}` : '');
check('convocatoria: suplentes y no convocados completos en bloques compactos', !!sim
  && sim.benchCounts[0] === sim.expectedBench && sim.benchCounts[1] === sim.expectedOut
  && sim.benchVisible && sim.benchOverflow <= 1,
  sim ? `${sim.benchCounts.join('/')} esperados=${sim.expectedBench}/${sim.expectedOut} visibles=${sim.benchVisible} scroll=${sim.benchOverflow}px` : '');

/* --- 8c. autoconvocar del motor y dashboard dinámico --- */
const autoc = await page.evaluate(async () => {
  const fr = document.querySelector('[data-alipro]');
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
  const btn = fr.contentDocument.querySelector('[data-act="autoconvocar"]');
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
  const fr = document.querySelector('[data-alipro]');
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
  const fr = document.querySelector('[data-alipro]');
  const w = fr.contentWindow, A = w.PCFALI, d = fr.contentDocument;
  A.key('tab', 'alineacion'); A.render();
  await new Promise(r => setTimeout(r, 120));
  const playerPhotoImages = [...d.querySelectorAll('.tbl .av-photo')];
  await Promise.all(playerPhotoImages.map(image => image.decode().catch(() => null)));
  const loadedPlayerPhotos = playerPhotoImages.filter(image => image.complete && image.naturalWidth > 0
    && new URL(image.src).pathname.includes('/media/jugadores/')).length;
  const savedForm = A.state.form;
  A.key('form', '4-3-3'); A.render();
  const demCodes = [...d.querySelectorAll('.tbl tbody tr .dem')].map(node => node.textContent.trim());
  const formSlots = A.F['4-3-3'].map(([pos, x]) => `${pos}@${x}`);
  const showsDem = code => demCodes.some(value => value === code || value.endsWith(`→${code}`));
  const sideDemarcations = ['DFC-I', 'DFC-D', 'INT-I', 'INT-D'].every(showsDem);
  A.key('form', savedForm); A.render();
  const guide = d.querySelector('#position-guide');
  const guideButton = d.querySelector('[data-act="position-guide"]');
  guideButton?.click();
  const guideOpened = !!guide?.open;
  const guideRect = guide?.getBoundingClientRect();
  const guideCentered = !!guideRect
    && Math.abs(guideRect.left + guideRect.width / 2 - w.innerWidth / 2) <= 2
    && Math.abs(guideRect.top + guideRect.height / 2 - w.innerHeight / 2) <= 2;
  const managerModal = document.querySelector('#modal');
  const managerModalWasHidden = managerModal?.hidden;
  if (managerModal) managerModal.hidden = false;
  const managerModalStyle = managerModal && getComputedStyle(managerModal);
  const managerModalDisplay = managerModalStyle?.display || '';
  const managerModalPlaceItems = managerModalStyle?.placeItems || '';
  if (managerModal) managerModal.hidden = managerModalWasHidden;
  const managerModalCentered = managerModalDisplay === 'grid'
    && managerModalPlaceItems.split(/\s+/).every(value => value === 'center');
  const guideEntries = guide?.querySelectorAll('.ali-pos-item').length || 0;
  const guideHasSides = ['DFC-D', 'DFC-I', 'INT-D', 'INT-I'].every(code =>
    [...(guide?.querySelectorAll('.ali-pos-code') || [])].some(node => node.textContent.trim() === code));
  d.querySelector('[data-act="position-close"]')?.click();
  const guideClosed = !!guide && !guide.open;
  const guideHeight = Math.round(guideButton?.getBoundingClientRect().height || 0);
  const guideInActionRow = !!guideButton?.closest('.card.bar');
  const removedTallLegend = !d.querySelector('.demarcacion-bar');
  const localizedSamples = ['España', 'Brasil', 'Bélgica', 'Francia', 'Portugal', 'Inglaterra', 'Alemania', 'Turquía', 'Marruecos', 'Países Bajos', 'Costa de Marfil', 'Eslovenia', 'Italia', 'Cabo Verde', 'República Dominicana', 'Guinea-Bisáu', 'Indonesia', 'Kenia', 'Argelia'];
  const flagSampleId = A.state.xi[0], originalNat = A.PL[flagSampleId].nat;
  const localizedFlagMissing = [];
  for (const nationality of localizedSamples) {
    A.PL[flagSampleId].nat = nationality; A.render();
    const flagNode = d.querySelector(`.tbl tr[data-pid="${flagSampleId}"] .flag`);
    if (!flagNode || flagNode.classList.contains('flag--unknown') || !flagNode.querySelector('svg')) localizedFlagMissing.push(nationality);
  }
  A.PL[flagSampleId].nat = originalNat; A.render();
  const selectedPid = A.state.xi[0], hoveredPid = A.state.xi.find(id => id !== selectedPid);
  A.state.sel = selectedPid; A.state.arm = null; A.render();
  const hoverRow = d.querySelector(`.tbl tr[data-pid="${hoveredPid}"]`);
  hoverRow?.dispatchEvent(new w.PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }));
  const hoverMarker = d.querySelector(`.pn[data-pid="${hoveredPid}"]`);
  const selectedMarker = d.querySelector(`.pn[data-pid="${selectedPid}"]`);
  const hoverLinked = !!hoverRow?.classList.contains('hl') && !!hoverMarker?.classList.contains('hl');
  const selectionDistinct = !!selectedMarker?.classList.contains('sel') && !selectedMarker?.classList.contains('hl')
    && getComputedStyle(hoverMarker?.querySelector('.dot')).boxShadow !== getComputedStyle(selectedMarker?.querySelector('.dot')).boxShadow;
  const selectedCardStable = Number(d.querySelector('.pc')?.dataset.id) === selectedPid;
  hoverRow?.dispatchEvent(new w.PointerEvent('pointerout', { bubbles: true, pointerType: 'mouse', relatedTarget: d.querySelector('.ali-v2') }));
  const swapHint = d.querySelector('.ali-swap-hint');
  const hintBeforeArm = swapHint?.textContent.trim() || '';
  const barHeightBeforeArm = Math.round(d.querySelector('.card.bar')?.getBoundingClientRect().height || 0);
  A.state.arm = selectedPid; A.render();
  const armedCursor = getComputedStyle(d.querySelector('.tbl tr[data-pid]:not(.arm)')).cursor;
  const hintWhileArmed = d.querySelector('.ali-swap-hint')?.textContent.trim() || '';
  const barHeightWhileArmed = Math.round(d.querySelector('.card.bar')?.getBoundingClientRect().height || 0);
  const stableSwapHint = hintBeforeArm === 'Pulsa dos jugadores para intercambiarlos'
    && hintWhileArmed === hintBeforeArm && barHeightWhileArmed === barHeightBeforeArm;
  A.state.arm = null; A.render();
  const roleAlphas = ['POR', 'DEF', 'MED', 'DEL'].map(role => {
    const color = getComputedStyle(d.querySelector(`.tbl tr.z-${role}`)).backgroundColor;
    return Number(color.match(/,\s*([\d.]+)\)$/)?.[1] || 0);
  });
  const roleColorsBalanced = roleAlphas.length === 4 && roleAlphas.every(alpha => alpha >= .15 && alpha <= .25);
  const selectedRow = d.querySelector('.tbl tr.sel');
  const selectionSubtle = !!selectedRow && getComputedStyle(selectedRow).outlineStyle === 'none'
    && getComputedStyle(selectedRow.children[0]).borderTopWidth === '1px';
  const roleColors = roleAlphas.join(',');
  const sampleId = A.state.xi[0];
  const originalName = A.PL[sampleId].name;
  A.PL[sampleId].name = 'Vinícius Júnior';
  A.render();
  await new Promise(r => setTimeout(r, 40));
  const pitchNameLabel = d.querySelector('.pn .lb-name');
  const recognizableName = pitchNameLabel && pitchNameLabel.textContent.trim() === 'Vinícius Júnior';
  const fullNameTitle = pitchNameLabel && pitchNameLabel.parentElement.title === 'Vinícius Júnior';
  A.PL[sampleId].name = originalName;
  A.render();
  await new Promise(r => setTimeout(r, 40));
  const fieldLabels = [...d.querySelectorAll('.pitch .pn .lb')];
  const fieldFlags = d.querySelectorAll('.pitch .pn .lb .flag').length;
  const fieldLabelsVisible = fieldLabels.length === 11
    && fieldLabels.every(label => getComputedStyle(label).display !== 'none'
      && getComputedStyle(label).visibility === 'visible' && label.getBoundingClientRect().height > 0);
  const fieldNamesExact = [...d.querySelectorAll('.pitch .pn')].every(marker =>
    marker.querySelector('.lb-name')?.textContent.trim() === A.PL[marker.dataset.pid]?.name);
  const markerNamesAccessible = [...d.querySelectorAll('.pitch .pn')].length === 11
    && [...d.querySelectorAll('.pitch .pn')].every(marker => !!marker.title && marker.getAttribute('aria-label') === marker.title);
  const statCells = d.querySelector('.tbl tbody tr')?.children || [];
  const energyMoodConsistent = [statCells[10], statCells[11]].every(cell => cell && !cell.hasAttribute('style'));
  const moralInk = d.querySelector('.moral-ring');
  const statusValue = d.querySelector('.dash-status');
  const genericDashValue = d.querySelector('.dash-row .v');
  const genericDashColor = genericDashValue && getComputedStyle(genericDashValue).color;
  const statusDashColor = statusValue && getComputedStyle(statusValue).color;
  const moralRingGradient = moralInk && getComputedStyle(moralInk).backgroundImage;
  const moraleColorConsistent = !!moralInk && !!genericDashColor && moralRingGradient.includes(genericDashColor)
    && !!statusValue && statusDashColor === genericDashColor;
  const plainFieldLabels = fieldLabels.length === 11 && fieldLabels.every(label => {
    const style = getComputedStyle(label);
    return !label.querySelector('.flag, b')
      && style.backgroundColor === 'rgba(0, 0, 0, 0)'
      && style.borderTopWidth === '0px'
      && style.paddingTop === '0px';
  });
  let fieldLabelOverlapCount = 0;
  let fieldMarkerOverlapCount = 0;
  const fieldLabelOverlapPairs = [];
  const fieldLabelRects = fieldLabels.map(label => label.getBoundingClientRect());
  const fieldMarkerRects = [...d.querySelectorAll('.pitch .pn')].map(marker => ({
    pid: marker.dataset.pid, rect: marker.querySelector('.dot')?.getBoundingClientRect(),
  })).filter(marker => marker.rect);
  for (let i = 0; i < fieldLabelRects.length; i++) {
    for (let j = i + 1; j < fieldLabelRects.length; j++) {
      const a = fieldLabelRects[i], b = fieldLabelRects[j];
      if (a.width > 0 && b.width > 0 && a.left < b.right - 1 && a.right > b.left + 1
        && a.top < b.bottom - 1 && a.bottom > b.top + 1) {
        fieldLabelOverlapCount++;
        const position = label => {
          const marker = label.closest('.pn');
          return `${label.title}@${marker?.style.left},${marker?.style.top}`;
        };
        fieldLabelOverlapPairs.push(`${position(fieldLabels[i])}/${position(fieldLabels[j])}`);
      }
    }
    const owner = fieldLabels[i].closest('.pn')?.dataset.pid;
    if (fieldMarkerRects.some(marker => marker.pid !== owner
      && fieldLabelRects[i].left < marker.rect.right - 1
      && fieldLabelRects[i].right > marker.rect.left + 1
      && fieldLabelRects[i].top < marker.rect.bottom - 1
      && fieldLabelRects[i].bottom > marker.rect.top + 1)) fieldMarkerOverlapCount++;
  }
  const managerMenuNode = document.querySelector('.row__label');
  const managerMenuFont = managerMenuNode ? getComputedStyle(managerMenuNode).fontFamily : '';
  const integratedBodyFont = getComputedStyle(d.querySelector('.ali-v2')).fontFamily;
  const integratedTableFont = getComputedStyle(d.querySelector('.tbl td')).fontFamily;
  const managerFontLoaded = w.document.fonts.check('14px Rajdhani');
  const fontMatchesManager = integratedBodyFont === managerMenuFont
    && integratedTableFont === managerMenuFont && managerFontLoaded;
  const assistant = d.querySelector('.asst2');
  const assistantPhoto = assistant && assistant.querySelector('.staff-img');
  const assistantPortraitSize = assistant?.querySelector('.staff-face')?.getBoundingClientRect().width || 0;
  const fieldPitch = d.querySelector('.pitch');
  const playerCard = d.querySelector('.pc');
  const average = d.querySelector('.avg-xi');
  const playerCardTop = playerCard?.getBoundingClientRect().top ?? Infinity;
  const fieldPitchTop = fieldPitch?.getBoundingClientRect().top ?? -Infinity;
  const assistantCardTop = assistant?.getBoundingClientRect().top ?? -Infinity;
  const pitchHeight = fieldPitch ? Math.round(fieldPitch.getBoundingClientRect().height) : 0;
  const playerCardHeight = playerCard ? Math.round(playerCard.getBoundingClientRect().height) : 0;
  const averageHeight = average ? Math.round(average.getBoundingClientRect().height) : 0;
  const detailOrder = playerCardTop < fieldPitchTop && fieldPitchTop < assistantCardTop;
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
  const averageFont = average && getComputedStyle(average.querySelector('.mb')).fontFamily;
  const emptyRoster = d.querySelector('.bench-empty-count');
  const bench = d.querySelector('.bench');
  const benchCard = d.querySelector('.bench--no-out .bx:first-child');
  const benchWidthRatio = bench && benchCard ? benchCard.getBoundingClientRect().width / bench.getBoundingClientRect().width : 0;
  const benchRows = d.querySelectorAll('.bench--no-out .bx:first-child .bi').length;
  const autoButton = d.querySelector('[data-act="auto"]');
  const autoColor = autoButton && getComputedStyle(autoButton).color;
  A.key('tab', 'entrenamiento'); A.render();
  const trainingGrids = [...d.querySelectorAll('.tp-group__grid')];
  const trainingApp = d.querySelector('#app');
  const trainingPanel = d.querySelector('.train');
  const trainingColumns = Math.max(0, ...trainingGrids.map(grid => getComputedStyle(grid).gridTemplateColumns.split(' ').length));
  const trainingRowsLayout = Math.max(0, ...trainingGrids.map(grid => getComputedStyle(grid).gridTemplateRows.split(' ').length));
  const trainingScroll = Math.max(
    trainingApp ? trainingApp.scrollHeight - trainingApp.clientHeight : 999,
    trainingPanel ? trainingPanel.scrollHeight - trainingPanel.clientHeight : 999,
  );
  const trainingRows = d.querySelectorAll('.tcard').length;
  const trainingFlags = d.querySelectorAll('.tcard .flag').length;
  const prepPhoto = d.querySelector('.train-head .staff-img');
  if (prepPhoto) await prepPhoto.decode().catch(() => null);
  const prepPortraitLoaded = !!prepPhoto && prepPhoto.complete && prepPhoto.naturalWidth > 0
    && new URL(prepPhoto.src).pathname.includes('/media/staff/')
    && prepPhoto.getAttribute('src') === (window.PCF?.league?.state?.staff2?.preparador
      && window.STAFFFACE?.faceFor({ ...window.PCF.league.state.staff2.preparador, role: 'preparador' }));
  const injuryIds = A.state.xi.slice(0, 4);
  const savedInjuries = A.state.inj.slice();
  const savedInsurance = { ...A.state.ins };
  const savedPlayerInjuries = Object.fromEntries(injuryIds.map(id => [id, A.PL[id]?.injury || '']));
  const sampleInjuries = [
    { reason: 'Sobrecarga muscular', w: 1, total: 2, sev: 'leve', cost: 1_000_000 },
    { reason: 'Esguince de tobillo', w: 3, total: 4, sev: 'moderada', cost: 2_000_000 },
    { reason: 'Lesión de menisco', w: 6, total: 8, sev: 'grave', cost: 3_000_000 },
    { reason: 'Rotura de ligamentos', w: 10, total: 14, sev: 'grave', cost: 4_000_000 },
  ];
  A.state.inj = injuryIds.map((id, i) => {
    if (A.PL[id]) A.PL[id].injury = sampleInjuries[i].reason;
    return { id, ...sampleInjuries[i], t: false };
  });
  [0, 1, 3, 2].forEach((tier, i) => {
    if (tier) A.state.ins[injuryIds[i]] = tier;
    else delete A.state.ins[injuryIds[i]];
  });
  A.key('tab', 'lesionados'); A.render();
  const injuryCards = d.querySelectorAll('.inj-card').length;
  const injuryFlags = d.querySelectorAll('.inj-card .flag').length;
  const injuryClinic = d.querySelector('.clinic--injuries');
  const injuryList = d.querySelector('.clinic--injuries .clinic__list');
  const injuryApp = d.querySelector('#app');
  const managerBody = document.querySelector('.scr__body');
  const managerGlobalScroll = Math.max(
    document.documentElement.scrollHeight - document.documentElement.clientHeight,
    managerBody ? managerBody.scrollHeight - managerBody.clientHeight : 0,
  );
  const injuryGlobalScroll = Math.max(
    d.querySelector('.ali-v2').scrollHeight - fr.clientHeight,
    d.querySelector('.ali-v2').scrollHeight - d.querySelector('.ali-v2').clientHeight,
    injuryApp ? injuryApp.scrollHeight - injuryApp.clientHeight : 999,
    managerGlobalScroll,
  );
  const injuryListScroll = injuryList ? injuryList.scrollHeight - injuryList.clientHeight : 999;
  const injurySeverityCount = d.querySelectorAll('.inj-card__severity').length;
  const injuryProgressCount = d.querySelectorAll('.inj-card__track[role="progressbar"]').length;
  const injuryStaffPortrait = !!injuryClinic?.querySelector('.clinic__identity .staff-img');
  const injuryActions = injuryClinic?.querySelectorAll('[data-act]').length || 0;
  const injuryCardOverflow = [...d.querySelectorAll('.inj-card')].filter(card => card.scrollHeight > card.clientHeight + 1).length;
  A.key('tab', 'seguros'); A.render();
  const insuranceFlags = d.querySelectorAll('.ins-card .flag').length;
  const insuranceClinic = d.querySelector('.clinic--insurance');
  const insuranceRoster = d.querySelector('.ins-roster');
  const insuranceApp = d.querySelector('#app');
  const managerInsuranceScroll = Math.max(
    document.documentElement.scrollHeight - document.documentElement.clientHeight,
    managerBody ? managerBody.scrollHeight - managerBody.clientHeight : 0,
  );
  const insuranceGlobalScroll = Math.max(
    d.querySelector('.ali-v2').scrollHeight - fr.clientHeight,
    d.querySelector('.ali-v2').scrollHeight - d.querySelector('.ali-v2').clientHeight,
    insuranceApp ? insuranceApp.scrollHeight - insuranceApp.clientHeight : 999,
    managerInsuranceScroll,
  );
  const insuranceRosterScroll = insuranceRoster ? insuranceRoster.scrollHeight - insuranceRoster.clientHeight : 999;
  const insurancePreviewCards = d.querySelectorAll('.ins-roster .ins-card').length;
  const insuranceControls = d.querySelectorAll('.ins-roster .ins-card__controls button').length;
  const injuredInsuranceLocked = [...d.querySelectorAll('.ins-card.is-injured .ins-card__controls button')].every(button => button.disabled);
  const insuranceCardOverflow = [...d.querySelectorAll('.ins-roster .ins-card')].filter(card => card.scrollHeight > card.clientHeight + 1).length;
  const insuranceButtonsReadable = [...d.querySelectorAll('.ins-roster .ins-card__controls button')].every(button =>
    button.disabled || getComputedStyle(button).color.match(/\d+/g)?.slice(0, 3).every(channel => Number(channel) >= 150));
  const insuranceGridColumns = insuranceRoster ? getComputedStyle(insuranceRoster).gridTemplateColumns.split(' ').length : 0;
  A.state.inj = savedInjuries;
  Object.entries(savedPlayerInjuries).forEach(([id, injury]) => { if (A.PL[id]) A.PL[id].injury = injury; });
  Object.keys(A.state.ins).forEach(id => { if (!(id in savedInsurance)) delete A.state.ins[id]; });
  Object.assign(A.state.ins, savedInsurance);
  A.render();

  A.key('tab', 'dorsales'); A.render();
  await new Promise(r => setTimeout(r, 250));
  const rows = [...d.querySelectorAll('.dp')];
  const row = rows[0], avatar = row && row.querySelector('.player-photo');
  const text = row && row.children[1];
  /* el rect viene escalado por el zoom del marco del manager — se desescala
     con el factor medido en el propio host (rect escalado / offset layout) */
  const zoomScale = fr.offsetHeight ? fr.getBoundingClientRect().height / fr.offsetHeight : 1;
  const unscale = r => r && { width: r.width / zoomScale, height: r.height / zoomScale,
    top: r.top / zoomScale, bottom: r.bottom / zoomScale, left: r.left / zoomScale, right: r.right / zoomScale };
  const ar = unscale(avatar && avatar.getBoundingClientRect());
  const tr = unscale(text && text.getBoundingClientRect());
  const rr = unscale(row && row.getBoundingClientRect());
  const flags = rows.filter(x => x.querySelector('.flag')).length;
  const dorsalGroups = [...d.querySelectorAll('.dp-group')].map(group => group.dataset.posGroup);
  const dorsalGrid = d.querySelector('.dp-group__grid');
  const dorsalGridColumns = dorsalGrid ? getComputedStyle(dorsalGrid).gridTemplateColumns.split(' ').length : 0;
  const rootTheme = w.getComputedStyle(d.querySelector('.ali-v2')).getPropertyValue('--tb0-rgb').trim();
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
  const close = document.querySelector('.scr__foot .scr__back');
  const closeStyle = close && getComputedStyle(close);
  const closeRect = close && close.getBoundingClientRect();
  const screenRect = document.querySelector('#screen')?.getBoundingClientRect();
  const footerRect = document.querySelector('.scr__foot')?.getBoundingClientRect();
  const closeInFooter = !!closeRect && !!footerRect && closeRect.top >= footerRect.top && closeRect.bottom <= footerRect.bottom;
  const closeRightInset = closeRect && screenRect ? Math.round(screenRect.right - closeRect.right) : 999;
  const footerRightInset = footerRect && screenRect ? Math.round(screenRect.right - footerRect.right) : 999;
  const footerBottomInset = footerRect && screenRect ? Math.round(screenRect.bottom - footerRect.bottom) : -1;
  const headerTitle = document.querySelector('#scr-title')?.textContent.trim() || '';
  const headerTag = document.querySelector('#scr-tag');
  const headerFormation = document.querySelector('#scr-formation');
  const headerClub = document.querySelector('#scr-club');
  const headerGameReady = headerTitle.length > 0 && !headerTag?.hidden && !headerFormation?.hidden
    && !headerClub?.hidden && !!document.querySelector('#scr-cap-season')?.textContent.trim();
  const screenFoot = document.querySelector('.scr__foot');
  const footerVisible = !!screenFoot && getComputedStyle(screenFoot).display !== 'none';
  const transitionDuration = getComputedStyle(row).getPropertyValue('--manager-motion-duration').trim()
    || getComputedStyle(d.querySelector('.ali-v2')).getPropertyValue('--manager-motion-duration').trim();
  const originalColor = document.documentElement.style.getPropertyValue('--tb0-rgb');
  const originalMotion = document.documentElement.style.getPropertyValue('--t-dur');
  const originalMotionDuration = document.documentElement.style.getPropertyValue('--manager-motion-duration');
  const hadNoAnim = document.documentElement.classList.contains('no-anim');
  document.documentElement.style.setProperty('--tb0-rgb', '12 34 56');
  document.documentElement.style.setProperty('--t-dur', '2s');
  document.documentElement.style.setProperty('--manager-motion-duration', '280ms');
  document.documentElement.classList.add('no-anim');
  await new Promise(r => setTimeout(r, 40));
  const liveTheme = getComputedStyle(d.querySelector('.ali-v2')).getPropertyValue('--tb0-rgb').trim() === '12 34 56';
  const liveMotion = getComputedStyle(d.querySelector('.ali-v2')).getPropertyValue('--manager-motion-duration').trim() === '280ms';
  const livePageDuration = ['2000ms', '2s'].includes(
    getComputedStyle(d.querySelector('.ali-v2')).getPropertyValue('--t-dur').trim());
  const liveNoAnim = document.documentElement.classList.contains('no-anim');
  if (originalColor) document.documentElement.style.setProperty('--tb0-rgb', originalColor);
  else document.documentElement.style.removeProperty('--tb0-rgb');
  if (originalMotion) document.documentElement.style.setProperty('--t-dur', originalMotion);
  else document.documentElement.style.removeProperty('--t-dur');
  if (originalMotionDuration) document.documentElement.style.setProperty('--manager-motion-duration', originalMotionDuration);
  else document.documentElement.style.removeProperty('--manager-motion-duration');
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
  settings.set('transitions', true);
  settings.set('transitionSpeed', 'muy-lenta');
  fr.contentWindow.PCFALI.playEntry();
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const entryColumn = d.querySelector('.main');
  const entryAnimation = entryColumn?.getAnimations().find(animation => animation.animationName === 'ali-screen-enter');
  const entryStyle = entryColumn && getComputedStyle(entryColumn);
  const entryTransition = entryAnimation?.effect?.getComputedTiming().duration === 1600
    && entryAnimation.playState === 'running' && entryStyle?.maskImage !== 'none'
    && entryStyle?.transform === 'none' && entryStyle?.opacity === '1';
  await new Promise(r => setTimeout(r, 60));
  document.querySelector('.toolbar--alifam [data-open="seguros"]')?.click();
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const animatedColumn = d.querySelector('.main .col');
  const tabAnimation = animatedColumn?.getAnimations().find(animation => animation.animationName === 'ali-tab-enter');
  const tabMask = animatedColumn ? getComputedStyle(animatedColumn).maskImage : 'none';
  const tabStyle = animatedColumn && getComputedStyle(animatedColumn);
  const speedDuration = getComputedStyle(animatedColumn).animationDuration;
  const actualAnimationDuration = tabAnimation?.effect?.getComputedTiming().duration;
  const actualAnimationRunning = tabAnimation?.playState === 'running';
  const navDuration = getComputedStyle(document.querySelector('.toolbar--alifam [data-open="dorsales"]')).transitionDuration;
  const navMotionMs = Number.parseFloat(navDuration) * (navDuration.includes('ms') ? 1 : 1000);
  const exactSpeed = getComputedStyle(d.querySelector('.ali-v2')).getPropertyValue('--t-dur').trim() === '1600ms'
    && (speedDuration === '1.6s' || speedDuration === '1600ms')
    && actualAnimationDuration === 1600 && actualAnimationRunning && tabMask !== 'none'
    && tabStyle?.transform === 'none' && tabStyle?.opacity === '1' && navMotionMs === 280;
  settings.set('transitions', false);
  document.querySelector('.toolbar--alifam [data-open="dorsales"]')?.click();
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const noMotionColumn = d.querySelector('.main .col');
  const animationsDisabled = getComputedStyle(noMotionColumn).animationName === 'none'
    && !noMotionColumn.getAnimations().some(animation => animation.animationName === 'ali-tab-enter')
    && getComputedStyle(document.querySelector('.toolbar--alifam [data-open="seguros"]')).transitionDuration === '0s';
  settings.set('transitions', true);
  settings.set('transitionSpeed', 'muy-lenta');
  document.querySelector('.toolbar--alifam [data-open="alineacion"]')?.click();
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const alignmentColumn = d.querySelector('.main .col');
  const alignmentAnimation = alignmentColumn?.getAnimations().find(animation => animation.animationName === 'ali-tab-enter');
  const alignmentTransition = alignmentAnimation?.effect?.getComputedTiming().duration === 1600
    && alignmentAnimation.playState === 'running';
  const selectedBefore = A.state.sel;
  const nextPlayer = A.state.xi.find(id => id !== selectedBefore);
  d.querySelector(`.tbl tr[data-pid="${nextPlayer}"]`)?.click();
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const cardAnimation = d.querySelector('.pc')?.getAnimations().find(animation => animation.animationName === 'ali-card-swap');
  const cardAnimationDuration = cardAnimation?.effect?.getComputedTiming().duration;
  const cardAnimationRunning = cardAnimation?.playState === 'running';
  const cardAnimationCss = getComputedStyle(d.querySelector('.pc')).animationDuration;
  const cardAnimationName = getComputedStyle(d.querySelector('.pc')).animationName;
  const rowMotion = getComputedStyle(d.querySelector('.tbl tbody tr')).transitionDuration;
  const rowMotionMs = Number.parseFloat(rowMotion) * (rowMotion.includes('ms') ? 1 : 1000);
  const itemTransition = cardAnimationDuration === 1600
    && cardAnimationRunning && rowMotionMs === 280;
  document.querySelector('.toolbar--alifam [data-open="tiradores"]')?.click();
  const activeFamilyButton = document.querySelector('.toolbar--alifam [data-open="tiradores"]');
  const activeFamilyColor = activeFamilyButton && getComputedStyle(activeFamilyButton).color;
  const activeFamilyTextLight = !!activeFamilyColor
    && activeFamilyColor.match(/\d+/g)?.slice(0, 3).every(channel => Number(channel) >= 160);
  const familyButtonsReadable = [...document.querySelectorAll('.toolbar--alifam .btn')].every(button =>
    getComputedStyle(button).color.match(/\d+/g)?.slice(0, 3).every(channel => Number(channel) >= 160));
  const noCalificacionTab = !document.querySelector('.toolbar--alifam [data-open="calificacion"]');
  settings.set('transitions', originalTransitions);
  settings.set('transitionSpeed', originalSpeed);
  await new Promise(r => setTimeout(r, 60));
  A.key('tab', 'tiradores'); A.render();
  await new Promise(r => setTimeout(r, 250));
  const integratedButtonsReadable = [...d.querySelectorAll('button')].filter(button => button.getClientRects().length)
    .every(button => getComputedStyle(button).color.match(/\d+/g)?.slice(0, 3).every(channel => Number(channel) >= 150));
  return {
    sideDemarcations, sideDemCodes: demCodes, formSlots,
    guideOpened, guideClosed, guideEntries, guideHasSides, guideHeight, guideInActionRow, removedTallLegend,
    guideCentered, managerModalCentered,
    managerModalPlaceItems,
    stableSwapHint,
    localizedFlagCount: localizedSamples.length - localizedFlagMissing.length,
    localizedFlagMissing,
    hoverLinked, selectionDistinct, selectedCardStable, armedCursor,
    roleColorsBalanced, roleColors, selectionSubtle,
    rows: rows.length, flags, dorsalGroups, dorsalGridColumns,
    avatarW: ar && Math.round(ar.width), avatarH: ar && Math.round(ar.height),
    rowH: rr && Math.round(rr.height),
    centerDelta: ar && tr ? Math.abs((ar.top + ar.height / 2) - (tr.top + tr.height / 2)) : 99,
    rowHeights,
    themeSynced: !!rootTheme && rootTheme === managerTheme && liveTheme,
    playerPhotoImages: playerPhotoImages.length,
    loadedPlayerPhotos,
    motionSynced: !!transitionDuration && liveMotion,
    reducedMotionSynced: liveNoAnim,
    closeButton: !!close && close.classList.contains('scr__back')
      && close.textContent.trim().toLowerCase() === 'volver' && closeStyle.display !== 'none'
      && !!closeRect && closeRect.width > 0 && closeInFooter && footerVisible
      && closeRightInset <= 36 && footerRightInset >= 4 && footerBottomInset >= 3
      && !document.querySelector('.toolbar--alifam .alifam-close'),
    closeRightInset,
    footerRightInset,
    footerBottomInset,
    headerTitle,
    headerGameReady,
    insuranceButtonsOriginal: insuranceButtonCount === 40 && !!insuranceButton && insuranceButton.classList.contains('btn') && insuranceButton.classList.contains('sm') && insuranceButton.dataset.act === 'ins-prev' && insuranceButtonHeight >= 38,
    insuranceTab, insuranceCards, insuranceButtonCount, insuranceButtonClass,
    insuranceButtonHeight,
    sportFont: /Rajdhani/.test(type),
    fontMatchesManager,
    managerMenuFont,
    integratedBodyFont,
    integratedTableFont,
    takerFlags: d.querySelectorAll('.tk-flag .flag').length,
    fieldFlags,
    plainFieldLabels,
    fieldLabelsVisible,
    fieldNamesExact,
    markerNamesAccessible,
    energyMoodConsistent,
    moraleColorConsistent,
    moralRingGradient,
    genericDashColor,
    statusDashColor,
    fieldLabelOverlapCount,
    fieldLabelOverlapPairs,
    fieldMarkerOverlapCount,
    recognizableName: !!recognizableName && !!fullNameTitle,
    actualAnimationDuration,
    actualAnimationRunning,
    cardAnimationDuration,
    cardAnimationRunning,
    cardAnimationCss,
    cardAnimationName,
    itemTransition,
    activeFamilyTextLight,
    familyButtonsReadable,
    integratedButtonsReadable,
    noCalificacionTab,
    assistantLayout,
    assistantHeight, assistantPortraitSize, pitchHeight, playerCardHeight, averageHeight, detailOrder,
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
    trainingColumns,
    trainingRowsLayout,
    trainingScroll,
    insuranceFlags,
    injuryCards,
    injuryFlags,
    injurySeverityCount,
    injuryProgressCount,
    injuryListScroll,
    injuryGlobalScroll,
    injuryStaffPortrait,
    injuryActions,
    injuryCardOverflow,
    insurancePreviewCards,
    insuranceControls,
    injuredInsuranceLocked,
    insuranceCardOverflow,
    insuranceButtonsReadable,
    insuranceGridColumns,
    insuranceRosterScroll,
    insuranceGlobalScroll,
    managerSoundPreference,
    exactSpeed,
    entryTransition,
    alignmentTransition,
    animationsDisabled,
    livePageDuration,
  };
});
check('avatares: foto/vector usan caja contenida de retrato', !!visual && visual.avatarW === 27 && visual.avatarH === 32, visual ? `${visual.avatarW}×${visual.avatarH}px` : '');
check('avatares: texto y retrato quedan centrados en la fila', !!visual && visual.centerDelta <= 2, visual ? 'delta=' + visual.centerDelta + 'px' : '');
check('avatares: las filas con/sin foto mantienen la misma altura', !!visual && Math.max(...visual.rowHeights) - Math.min(...visual.rowHeights) <= 1, visual ? 'rango=' + Math.min(...visual.rowHeights) + '-' + Math.max(...visual.rowHeights) + 'px' : '');
check('banderas: nacionalidades localizadas resuelven a su escudo', !!visual && visual.localizedFlagCount === 19 && visual.localizedFlagMissing.length === 0, visual ? `${visual.localizedFlagCount}/19; faltan=${visual.localizedFlagMissing.join(',') || 'ninguna'}` : '');
check('caras de jugadores: retratos reales de la plantilla siguen cargando', !!visual && visual.loadedPlayerPhotos > 0, visual ? `${visual.loadedPlayerPhotos}/${visual.playerPhotoImages} fotos locales` : '');
check('banderas: cada jugador de Dorsales tiene bandera visible', !!visual && visual.rows > 0 && visual.flags === visual.rows, visual ? visual.flags + '/' + visual.rows : '');
check('dorsales: grupos completos con tres columnas en escritorio', !!visual
  && ['POR', 'DEF', 'MED', 'DEL'].every(group => visual.dorsalGroups.includes(group))
  && visual.dorsalGridColumns === 3 && visual.rows === semilla?.npl,
  visual ? `grupos=${visual.dorsalGroups.join('/')} columnas=${visual.dorsalGridColumns} jugadores=${visual.rows}/${semilla?.npl}` : '');
check('tiradores: la bandera del especialista acompaña su selector', !!visual && visual.takerFlags === 4, visual ? 'banderas=' + visual.takerFlags : '');
check('campo: nombres reales completos en las chapas, legibles y sin solapes', !!visual
  && visual.fieldFlags === 0 && visual.fieldLabelsVisible && visual.fieldNamesExact
  && visual.markerNamesAccessible && visual.fieldLabelOverlapCount === 0 && visual.fieldMarkerOverlapCount === 0
  && visual.recognizableName,
  visual ? `visibles=${visual.fieldLabelsVisible} exactos=${visual.fieldNamesExact} flags=${visual.fieldFlags} accesibles=${visual.markerNamesAccessible} solapes texto/chapa=${visual.fieldLabelOverlapCount}/${visual.fieldMarkerOverlapCount}` : '');
check('colores: moral, estado físico, energía y moral de jugador siguen la escala común', !!visual
  && visual.energyMoodConsistent && visual.moraleColorConsistent,
  visual ? `tabla EN/MO=${visual.energyMoodConsistent} panel=${visual.moraleColorConsistent} · ring=${visual.moralRingGradient} status=${visual.statusDashColor} base=${visual.genericDashColor}` : '');
check('demarcaciones: botón compacto en la fila superior y modal completo', !!visual && visual.guideOpened && visual.guideClosed && visual.guideEntries >= 15 && visual.guideHasSides && visual.guideHeight <= 40 && visual.guideInActionRow && visual.removedTallLegend, visual ? `abrió/cerró=${visual.guideOpened}/${visual.guideClosed} entradas=${visual.guideEntries} alto=${visual.guideHeight}px arriba=${visual.guideInActionRow}` : '');
check('modales: centrados en los dos ejes', !!visual && visual.guideCentered && visual.managerModalCentered, visual ? `guía=${visual.guideCentered} manager=${visual.managerModalCentered} place=${visual.managerModalPlaceItems}` : '');
check('demarcaciones: lado de centrales e interiores viene de la plaza', !!visual && visual.sideDemarcations, visual ? `DFC-D/I e INT-D/I=${visual.sideDemarcations} · ${visual.sideDemCodes.join(',')}` : '');
check('hover: fila y chapa se iluminan sin mover la selección ni la ficha', !!visual && visual.hoverLinked && visual.selectionDistinct && visual.selectedCardStable, visual ? `vínculo=${visual.hoverLinked} distingue=${visual.selectionDistinct} ficha estable=${visual.selectedCardStable}` : '');
check('selección: cursor estándar y resaltado sutil', !!visual && visual.armedCursor === 'pointer' && visual.selectionSubtle, visual ? `cursor=${visual.armedCursor} selección sutil=${visual.selectionSubtle}` : '');
check('selección: el aviso queda fijo sin alterar la altura', !!visual && visual.stableSwapHint, visual ? `alto estable=${visual.stableSwapHint}` : '');
check('colores por línea: visibles pero contenidos', !!visual && visual.roleColorsBalanced, visual ? `alfas=${visual.roleColors}` : '');
check('banderas: alineación, entrenamiento, lesiones y seguros', !!visual && visual.trainingRows > 0 && visual.trainingFlags === visual.trainingRows && visual.injuryCards > 0 && visual.injuryFlags === visual.injuryCards && visual.insuranceFlags === 20, visual ? `entreno=${visual.trainingFlags}/${visual.trainingRows} lesiones=${visual.injuryFlags}/${visual.injuryCards} seguros=${visual.insuranceFlags}/20` : '');
check('lesionados: cuatro casos de muestra cubren gravedad, recuperación y cobertura', !!visual
  && visual.injuryCards === 4 && visual.injurySeverityCount === 4 && visual.injuryProgressCount === 4
  && visual.injuryStaffPortrait,
  visual ? `casos=${visual.injuryCards} gravedad=${visual.injurySeverityCount} progreso=${visual.injuryProgressCount} médico=${visual.injuryStaffPortrait}` : '');
check('enfermería y seguros: cero scroll global', !!visual
  && visual.injuryGlobalScroll <= 2 && visual.insuranceGlobalScroll <= 2,
  visual ? `enfermería=${visual.injuryGlobalScroll}px seguros=${visual.insuranceGlobalScroll}px` : '');
check('lesionados: ficha pasiva y tarjetas sin recorte', !!visual
  && visual.injuryActions === 0 && visual.injuryCardOverflow === 0 && visual.injuryListScroll <= 2,
  visual ? `acciones=${visual.injuryActions} tarjetas recortadas=${visual.injuryCardOverflow} lista=${visual.injuryListScroll}px` : '');
check('seguros: plantilla completa, controles originales y bajas bloqueadas', !!visual
  && visual.insurancePreviewCards === semilla?.npl && visual.insuranceControls === 40
  && visual.insuranceGridColumns >= 4 && visual.injuredInsuranceLocked,
  visual ? `fichas=${visual.insurancePreviewCards}/${semilla?.npl} controles=${visual.insuranceControls} columnas=${visual.insuranceGridColumns} bloqueadas=${visual.injuredInsuranceLocked}` : '');
check('seguros: contenido de fichas legible, sin recorte y botones claros', !!visual
  && visual.insuranceCardOverflow === 0 && visual.insuranceButtonsReadable
  && visual.insuranceRosterScroll <= 2,
  visual ? `fichas recortadas=${visual.insuranceCardOverflow} botones legibles=${visual.insuranceButtonsReadable} lista interna=${visual.insuranceRosterScroll}px` : '');
check('media del once: bloque horizontal compacto', !!visual && visual.averageHeight <= 70, visual ? `alto=${visual.averageHeight}px` : '');
check('segundo entrenador: retrato, descripción e indicadores sin solaparse', !!visual && visual.assistantLayout && visual.assistantHeight >= 110, visual ? `layout=${visual.assistantLayout} alto=${visual.assistantHeight}px` : '');
check('segundo entrenador: retrato WEBP local visible y de tamaño suficiente', !!visual && visual.assistantPortraitLoaded && visual.assistantPortraitSize >= 60, visual ? `foto=${visual.assistantPortraitLoaded} ancho=${visual.assistantPortraitSize}px src=${visual.assistantPhotoSrc}` : '');
check('alineación: ficha y cuerpo técnico con más aire, campo ampliado', !!visual && visual.detailOrder && visual.playerCardHeight >= 200 && visual.pitchHeight >= 245, visual ? `ficha=${visual.playerCardHeight}px campo=${visual.pitchHeight}px` : '');
check('entrenamiento: foto WEBP del preparador real', !!visual && visual.prepPortraitLoaded, visual ? `foto=${visual.prepPortraitLoaded}` : '');
check('entrenamiento: rejilla compacta sin scroll general', !!visual && visual.trainingRows > 0 && visual.trainingColumns >= 5 && visual.trainingScroll <= 2, visual ? `jugadores=${visual.trainingRows} cols=${visual.trainingColumns} filas=${visual.trainingRowsLayout} scroll=${visual.trainingScroll}px` : '');
check('media del once: jerarquía tipográfica de manager', !!visual && /Orbitron/.test(visual.averageFont), visual ? `font=${visual.averageFont}` : '');
check('plantilla: el banquillo ocupa el ancho y declara cero no convocados', !!visual && visual.emptyRoster && visual.benchWidthRatio >= .98 && visual.benchRows === 9, visual ? `empty=${visual.emptyRoster} ancho=${Math.round(visual.benchWidthRatio*100)}% filas=${visual.benchRows}` : '');
check('autoalinear: control neutro en blanco como los botones originales', !!visual && visual.autoColor.match(/\d+/g)?.slice(0, 3).every(channel => Number(channel) >= 240), visual ? `color=${visual.autoColor}` : '');
check('sonido: las acciones delegan en el ajuste global del manager', !!visual && visual.managerSoundPreference, visual ? `ajuste=${visual.managerSoundPreference}` : '');
check('tema: tipografía integrada coincide con la del menú del manager', !!visual && visual.themeSynced && visual.fontMatchesManager, visual ? `theme=${visual.themeSynced} manager="${visual.managerMenuFont}" iframe="${visual.integratedBodyFont}" tabla="${visual.integratedTableFont}"` : '');
check('transiciones: entrada, navegación y selección siguen la velocidad configurada', !!visual
  && visual.entryTransition && visual.alignmentTransition && visual.exactSpeed && visual.itemTransition,
  visual ? `entrada=${visual.entryTransition} pestaña=${visual.exactSpeed}/${visual.alignmentTransition} ficha=${visual.itemTransition} anim=${visual.cardAnimationName}/${visual.cardAnimationDuration}ms css=${visual.cardAnimationCss} running=${visual.cardAnimationRunning}` : '');
check('transiciones: opción desactivada detiene animaciones y movimientos', !!visual
  && visual.motionSynced && visual.reducedMotionSynced && visual.livePageDuration && visual.animationsDisabled,
  visual ? `sync=${visual.motionSynced}/${visual.reducedMotionSynced} live=${visual.livePageDuration} desactivadas=${visual.animationsDisabled}` : '');
check('botones: texto claro en el menú y las acciones de Alineación', !!visual
  && visual.activeFamilyTextLight && visual.familyButtonsReadable && visual.integratedButtonsReadable,
  visual ? `Tiradores=${visual.activeFamilyTextLight} familia=${visual.familyButtonsReadable} iframe=${visual.integratedButtonsReadable}` : '');
check('navegación: Calificación no aparece en la familia de Alineación', !!visual && visual.noCalificacionTab, visual ? `${visual.noCalificacionTab}` : '');
check('cabecera: jerarquía de videojuego con club, sistema y temporada', !!visual && visual.headerGameReady, visual ? `título=${visual.headerTitle} completa=${visual.headerGameReady}` : '');
check('salida: Volver queda dentro del contenedor con margen derecho e inferior', !!visual && visual.closeButton, visual ? `Volver=${visual.closeButton} derecha botón/pie=${visual.closeRightInset}/${visual.footerRightInset}px abajo=${visual.footerBottomInset}px` : '');
check('seguros: conserva los controles originales por jugador', !!visual && visual.insuranceButtonsOriginal, visual ? `cards=${visual.insuranceCards} botones=${visual.insuranceButtonCount} alto=${visual.insuranceButtonHeight}px` : '');
if (process.env.SMOKE_SHOT_DIR) {
  const fr = page.locator('[data-alipro]').first();
  const alignmentTab = page.locator('.toolbar--alifam [data-open="alineacion"]');
  if (await alignmentTab.isEnabled()) await alignmentTab.click();
  await page.waitForTimeout(300);
  await fr.evaluate(frame => {
    const A = frame.contentWindow.PCFALI;
    A.key('tab', 'alineacion');
    A.render();
  });
  await page.waitForTimeout(450);
  await page.screenshot({ path: `${process.env.SMOKE_SHOT_DIR}/alineacion.png`, fullPage: false });
  await fr.evaluate(frame => {
    const app = frame.contentDocument.getElementById('app');
    app.scrollTop = app.scrollHeight;
  });
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${process.env.SMOKE_SHOT_DIR}/alineacion-inferior.png`, fullPage: false });
  await fr.evaluate(frame => { frame.contentDocument.getElementById('app').scrollTop = 0; });
  const injuryPreview = await fr.evaluate(frame => {
    const A = frame.contentWindow.PCFALI;
    const ids = A.state.xi.slice(0, 4);
    const saved = {
      injuries: JSON.parse(JSON.stringify(A.state.inj)),
      players: Object.fromEntries(ids.map(id => [id, A.PL[id]?.injury || ''])),
    };
    const samples = [
      { reason: 'Sobrecarga muscular', w: 1, total: 2, sev: 'leve', cost: 1_000_000 },
      { reason: 'Esguince de tobillo', w: 3, total: 4, sev: 'moderada', cost: 2_000_000 },
      { reason: 'Lesión de menisco', w: 6, total: 8, sev: 'grave', cost: 3_000_000 },
      { reason: 'Rotura de ligamentos', w: 10, total: 14, sev: 'grave', cost: 4_000_000 },
    ];
    A.state.inj = ids.map((id, i) => {
      if (A.PL[id]) A.PL[id].injury = samples[i].reason;
      return { id, ...samples[i], t: false };
    });
    return saved;
  });
  for (const tab of ['dorsales', 'tiradores', 'entrenamiento', 'lesionados', 'seguros', 'estadisticas']) {
    await fr.evaluate((frame, key) => {
      const w = frame.contentWindow;
      w.PCFALI.key('tab', key);
      w.PCFALI.render();
    }, tab);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${process.env.SMOKE_SHOT_DIR}/alineacion-${tab}.png`, fullPage: false });
  }
  await fr.evaluate((frame, saved) => {
    const A = frame.contentWindow.PCFALI;
    A.state.inj = saved.injuries;
    Object.entries(saved.players).forEach(([id, injury]) => { if (A.PL[id]) A.PL[id].injury = injury; });
    A.render();
  }, injuryPreview);
}

/* --- 9. rebote: todo persiste tras salir y volver --- */
  await page.locator('.scr__foot .scr__back:visible').first().click();
await page.waitForTimeout(1400);
await page.locator('[data-open="alineacion"]:visible').first().click();
await page.waitForTimeout(2600);
const rebote = await page.evaluate(() => {
  const fr = document.querySelector('[data-alipro]');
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
  const fr = document.querySelector('[data-alipro]');
  fr?.contentDocument.querySelector('[data-act="tab"][data-v="tacticas"]')?.click();
});
await page.waitForTimeout(45);
const screenSwap = await page.evaluate(() => {
  const body = document.querySelector('.scr__body');
  const sweep = body?.getAnimations().find(animation => animation.animationName === 'sweep');
  const speed = getComputedStyle(document.documentElement).getPropertyValue('--t-dur').trim();
  const amount = Number.parseFloat(speed) * (speed.endsWith('s') && !speed.endsWith('ms') ? 1000 : 1);
  return {
    duration: sweep?.effect?.getComputedTiming().duration,
    expected: amount,
    running: sweep?.playState === 'running',
    maskActive: !!body && getComputedStyle(body).maskImage !== 'none',
    curtainOnly: !!body && body.getAnimations().length === 1,
  };
});
check('navegación entre pantallas: el barrido del manager conserva la duración configurada',
  Math.abs(screenSwap.duration - screenSwap.expected) < 1 && screenSwap.running
    && screenSwap.maskActive && screenSwap.curtainOnly,
  `duración=${screenSwap.duration}ms esperada=${screenSwap.expected}ms running=${screenSwap.running} cortinilla=${screenSwap.curtainOnly}`);
await page.waitForTimeout(950);
const tacticsRoute = await page.evaluate(() => ({
  title: document.querySelector('#scr-title')?.textContent || '',
  tabs: !!document.querySelector('#scr-body .tac-tabs'),
  directBoard: !!document.querySelector('#scr-body [data-tacpro]'),
  alignmentFrame: !!document.querySelector('#scr-body [data-alipro]'),
}));
check('tácticas: abre directamente la única pizarra PCFPRO', /Tácticas/.test(tacticsRoute.title)
  && !tacticsRoute.tabs && tacticsRoute.directBoard && !tacticsRoute.alignmentFrame, JSON.stringify(tacticsRoute));
await page.waitForTimeout(1600);
const tacticsAdvanced = await page.evaluate(() => {
  const host = document.querySelector('#scr-body [data-tacpro]');
  return !!(host && host.contentDocument && host.contentDocument.querySelector('.tac-v2'));
});
check('tácticas: la pizarra se monta sin selector General/Avanzadas', tacticsAdvanced, 'shadow=' + tacticsAdvanced);

await page.evaluate(({ transitions, speed }) => {
  window.PCF.settings.set('transitions', transitions);
  window.PCF.settings.set('transitionSpeed', speed);
}, initialMotionSettings);

/* --- 10. salud global --- */
check('cero errores JS en todo el ciclo', errors.length === 0, errors.slice(0, 2).join(' / ') || 'limpio');

const passed = results.filter(r => r.ok).length;
console.log('=== ' + passed + '/' + results.length + ' PASS ===');
await browser.close();
process.exit(passed === results.length ? 0 : 1);
