/* Verificación end-to-end de las carreras PICHICHI y ZAMORA:
   arranque Real Madrid 2000/01 → índice leaguePlayers → jornada 1 por la
   interfaz → aceleración por el camino real de playNext verificando EN CADA
   PARTIDO que los goles del usuario en la carrera son exactamente los que la
   crónica narró (coherencia Pichichi↔crónica↔Estadísticas, ladrillo de
   noche XV) → pantalla de Clasificación en #scr-body (ya no es modal) con
   las secciones de trofeo, la regla de mínimos del Zamora, el cruce de
   pestañas con Resultados y el FALLBACK honesto de la liga inventada
   (sin leaguePlayers la sección no se pinta).
   Capturas en artifacts/visual/pichichi-*.png.
   Uso: node tools/visual/smoke-pichichi.mjs [url] */
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((c) => existsSync(c));
if (!executablePath) throw new Error('No Chrome/Edge');

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const outDir = 'artifacts/visual';
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
const errors = [];
const fails = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 150)); });
const check = (cond, msg) => { console.log((cond ? ' PASS ' : ' FAIL ') + msg); if (!cond) fails.push(msg); };

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.PCF && PCF.league, { timeout: 20000 });
await page.waitForTimeout(1000);

/* --- arranque Real Madrid 2000/01 por la interfaz --- */
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(2000);
const ypanel = page.locator('[data-ts="ypanel"]').first();
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
if (!(await club.count())) club = page.locator('.ts-club').first();
await club.click();
await page.waitForTimeout(500);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(7000);
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1200);
/* el overlay de carga de packboot puede sobrevivir unos instantes */
await page.waitForSelector('.pb-busy', { state: 'detached', timeout: 15000 }).catch(() => {});

/* --- el payload trae el índice de jugadores de liga --- */
const lp = await page.evaluate(() => {
  const lp = PCF.DATA.leaguePlayers || {};
  const ids = Object.keys(lp);
  const muestra = ids.length ? lp[ids[0]].slice(0, 3) : [];
  return { equipos: ids.length, muestra, total: ids.reduce((a, k) => a + lp[k].length, 0) };
});
console.log('leaguePlayers:', lp.equipos, 'equipos,', lp.total, 'jugadores; muestra:', JSON.stringify(lp.muestra));
check(lp.equipos >= 18, `el índice cubre ${lp.equipos} equipos de liga`);
check(lp.muestra.every(p => p.s && p.pos), 'las entradas llevan corto y posición');

/* --- jornada 1 por la interfaz (camino real del usuario) --- */
await page.locator('#btn-play').first().click();
await page.waitForTimeout(1500);
const quick = page.locator('button:has-text("Resultado rápido")').first();
if (await quick.count()) await quick.click();
await page.waitForTimeout(4000);
await page.locator('#modal [data-action="close"]').first().click().catch(() => {});
await page.waitForTimeout(700);
const j1 = await page.evaluate(() => {
  const s = PCF.league.state;
  return { jugadas: s.results.length, comp: s.lastMatch && s.lastMatch.comp };
});
check(j1.jugadas === 1 && j1.comp === 'liga', `la jornada 1 se jugó por la interfaz (${JSON.stringify(j1)})`);

/* --- aceleración hasta 8 jornadas verificando la COHERENCIA en cada partido:
       los goles que suma el usuario en la carrera son exactamente los que la
       crónica acabó de narrar, ni un sorteo paralelo --- */
const acel = await page.evaluate(() => {
  const L = PCF.league, s = L.state, u = PCF.DATA.userTeam;
  const canon = o => JSON.stringify(Object.keys(o).sort().map(k => [k, o[k]]));
  const golesUserLiga = () => s.results.reduce((a, r) => a + r.reduce((x, m) =>
    x + (m.h === u ? m.hg : m.a === u ? m.ag : 0), 0), 0);
  const snapUser = () => {
    const snap = {};
    Object.values(s.pstats || {}).forEach(v => { if (v.team === u) snap[v.name] = v.g; });
    return snap;
  };
  let ligas = 0, copas = 0, mismatch = 0, detalle = null, golesEnPartidos = 0;
  while (s.results.length < 8 && !L.over) {
    const antes = snapUser();
    L.playNext();
    const lm = s.lastMatch;
    if (!lm) break;
    if (lm.comp !== 'liga') { copas++; continue; }
    ligas++;
    const scorers = {};
    (lm.events || []).filter(e => e.type === 'goal' && e.user && e.pid)
      .forEach(e => { scorers[e.player] = (scorers[e.player] || 0) + 1; });
    const despues = snapUser();
    const incs = {};
    Object.keys(despues).forEach(n => {
      const inc = despues[n] - (antes[n] || 0);
      if (inc) incs[n] = inc;
    });
    golesEnPartidos += Object.values(scorers).reduce((a, x) => a + x, 0);
    if (canon(scorers) !== canon(incs)) { mismatch++; if (!detalle) detalle = { scorers, incs }; }
  }
  /* agregado: los goles del usuario en la carrera son la suma exacta de sus
     goles de liga en los marcadores */
  const pichUser = Object.values(s.pstats || {}).filter(v => v.team === u).reduce((a, v) => a + v.g, 0);
  return {
    ligas, copas, mismatch, detalle, golesEnPartidos,
    jugadas: s.results.length,
    pichUser, marcadorUser: golesUserLiga(),
    npstats: Object.keys(s.pstats || {}).length,
    nkstats: Object.keys(s.kstats || {}).length,
    pich: L.pichichi().slice(0, 5),
    zam: (() => { const z = L.zamora(); return { minPj: z.minPj, top: z.lista.slice(0, 5).map(k => ({ name: k.name, pj: k.pj, gc: k.gc, ratio: +k.ratio.toFixed(2) })), infraccion: z.lista.filter(k => k.pj < z.minPj).length, n: z.lista.length }; })(),
  };
});
console.log('=== COHERENCIA Y CARRERAS TRAS', acel.jugadas, 'JORNADAS ===');
console.log('ligas aceleradas:', acel.ligas, '| copas:', acel.copas, '| goles user narrados:', acel.golesEnPartidos);
console.log('pichichi top5:', JSON.stringify(acel.pich));
console.log('zamora (minPj', acel.zam.minPj + '):', JSON.stringify(acel.zam.top));
check(acel.jugadas >= 8, `se jugaron ${acel.jugadas} jornadas`);
check(acel.mismatch === 0, `COHERENCIA: en ${acel.mismatch} partidos el Pichichi contradijo la crónica ${JSON.stringify(acel.detalle || {})}`);
check(acel.pichUser === acel.marcadorUser, `los goles del usuario en la carrera (${acel.pichUser}) son la suma exacta de sus goles de liga (${acel.marcadorUser})`);
check(acel.npstats > 30, 'hay decenas de goleadores agregados en la liga');
check(acel.nkstats >= 18, 'hay porteros de casi todos los equipos');
check(acel.pich.length > 0 && acel.pich[0].g >= 2, 'el líder Pichichi tiene goles');
check(acel.zam.infraccion === 0, 'REGLA ZAMORA: ningún portero por debajo del mínimo aparece en la lista');
check(acel.zam.n > 0, 'hay porteros que cumplen el mínimo en la lista Zamora');

/* --- pantalla de Clasificación (propio stage, ya no modal) --- */
await page.evaluate(() => {
  const btn = document.querySelector('.row[data-open="clasificacion"]') || document.querySelector('[data-open="clasificacion"]');
  if (btn) btn.click();
});
await page.waitForTimeout(1100);
const pantalla = await page.evaluate(() => {
  const body = document.getElementById('scr-body');
  const txt = body ? body.textContent : '';
  return {
    screenVisible: !!document.querySelector('#screen:not([hidden])'),
    dentroDeScreen: !!document.querySelector('#screen .trofeos-liga'),
    pichichi: txt.includes('Pichichi'),
    zamora: txt.includes('Zamora'),
    lider: !!document.querySelector('#scr-body .trofeo-cat .is-leader'),
    tabRes: !!document.querySelector('#scr-body [data-open="resultados"]'),
    tabla: !!document.querySelector('#scr-body .tbl--cls'),
  };
});
check(pantalla.screenVisible, 'la clasificación abre como pantalla propia (#screen)');
check(pantalla.tabla, 'la tabla de clasificación está en la pantalla');
check(pantalla.pichichi && pantalla.dentroDeScreen, 'la pantalla muestra la sección Trofeo Pichichi');
check(pantalla.zamora, 'la pantalla muestra la sección Trofeo Zamora');
check(pantalla.lider, 'cada carrera marca a su líder');
check(pantalla.tabRes, 'la pestaña Resultados/Partidos cruza a la otra pantalla');
await page.screenshot({ path: `${outDir}/pichichi-clasificacion.png` });

/* cruzar a resultados por la pestaña y volver */
const tabR = page.locator('#scr-body [data-open="resultados"]').first();
if (await tabR.count()) {
  await tabR.click();
  await page.waitForTimeout(1100);
  const res = await page.evaluate(() => ({
    titulo: (document.getElementById('scr-title') || {}).textContent || '',
    vuelve: !!document.querySelector('#scr-body [data-open="clasificacion"]'),
    fixtures: !!document.querySelector('#scr-body .fixtures'),
  }));
  check(res.fixtures, 'resultados muestra los partidos de la jornada en pantalla propia');
  check(res.vuelve, 'resultados devuelve a clasificación por pestaña');
  await page.screenshot({ path: `${outDir}/pichichi-resultados.png` });
  await page.locator('#scr-body [data-open="clasificacion"]').first().click();
  await page.waitForTimeout(900);
}

/* --- FALLBACK liga inventada: sin leaguePlayers no hay carrera que contar --- */
const fb = await page.evaluate(() => {
  const D = PCF.DATA;
  const backup = D.leaguePlayers;
  D.leaguePlayers = null; // la liga inventada de emergencia nunca lo trae
  const btn = document.querySelector('.row[data-open="clasificacion"]') || document.querySelector('[data-open="clasificacion"]');
  btn.click(); // re-render síncrono de la pantalla
  const sinDato = {
    seccion: !!document.querySelector('#scr-body .trofeos-liga'),
    texto: (document.getElementById('scr-body') || {}).textContent?.includes('Pichichi') || false,
    tablaSigue: !!document.querySelector('#scr-body .tbl--cls'),
  };
  D.leaguePlayers = backup; // restaurar: el pack real sí lo trae
  btn.click();
  const conDato = { seccion: !!document.querySelector('#scr-body .trofeos-liga') };
  return { sinDato, conDato };
});
check(!fb.sinDato.seccion && !fb.sinDato.texto, 'FALLBACK: sin plantillas rivales la sección de trofeos no se pinta');
check(fb.sinDato.tablaSigue, 'la tabla de clasificación sigue pintándose en el fallback');
check(fb.conDato.seccion, 'con el índice restaurado la sección vuelve');

console.log('=== errores de página ===');
errors.slice(0, 6).forEach(e => console.log('  ', e));
if (errors.length) fails.push('hay errores de página');
console.log(fails.length ? `\n*** ${fails.length} FALLOS ***` : '\n*** TODO OK ***');
await browser.close();
process.exit(fails.length ? 1 : 0);
