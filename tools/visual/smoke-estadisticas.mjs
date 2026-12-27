/* Verificación end-to-end de la pantalla de ESTADÍSTICAS:
   launcher → setup → teamsel 2000/01 → Real Madrid → Estadísticas.
   Comprueba ceros honestos en el arranque, pantalla propia dentro del stage,
   una primera jornada jugada por la interfaz y el resto acelerado por el mismo
   camino real de playNext: PJ de los once, goles/tarjetas/expulsiones exactos
   contra el guion narrado, JP único por partido, derivadas con sentido,
   TOTAL EQUIPO como suma literal de filas, sanción real si aparece una roja,
   y persistencia tras recarga con reentrada por «Cargar liga».
   Uso: node tools/visual/smoke-estadisticas.mjs [url] */
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { cargarLiga } from './lib-saveflow.mjs';
import { shadowEval } from './lib-shadow.mjs';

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
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
const fails = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 180)); });
const check = (cond, msg) => { if (!cond) fails.push(msg); };
/* Las pantallas de la familia viven en el shadow DOM del host
   [data-alipro] desde la unificación — evalScr consulta ese árbol con
   reserva al documento real (ver lib-shadow.mjs). */
const evalScr = shadowEval(page);

/* La familia de pantallas de plantilla (cambio de navegación de la
   línea paralela, 5517482) entra solo por Alineación: en el escritorio
   ya no hay fila propia — se abre Alineación y se pulsa la pestaña. */
async function abrirFamilia() {
  await page.locator('[data-open="alineacion"]').first().click();
  await page.waitForTimeout(900);
  await page.locator('[data-open="estadisticas"]').first().click();
  await page.waitForTimeout(1000);
}

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.PCF && PCF.league, { timeout: 20000 });
await page.waitForTimeout(1000);

/* --- arranque real: Real Madrid 2000/01 --- */
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(2000);
const ypanel = page.locator('[data-ts="ypanel"]').first();
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
else errors.push('no existe el botón de temporada 2000/2001');
let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
if (!(await club.count())) club = page.locator('.ts-club').first();
await club.click();
await page.waitForTimeout(500);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(7000);
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1200);

const boot = await evalScr(() => ({
  booted: PCF.packboot.booted(), season: PCF.DATA.season,
  squad: PCF.league.state.squad.length,
  menuRow: !!document.querySelector('[data-open="alineacion"]'),
  stats: typeof PCF.league.state.stats === 'object' && PCF.league.state.stats !== null,
  matchStats: typeof PCF.league.state.matchStats === 'object' && PCF.league.state.matchStats !== null,
}));
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
check(boot.booted, 'packboot no arrancó');
check(boot.menuRow, 'no existe la fila de menú de Alineación (entrada de la familia de plantilla)');
check(boot.stats && boot.matchStats, 'state.stats/state.matchStats no existen en el arranque');

/* --- pantalla inicial: panel de plantilla con ceros honestos.
       La pantalla vive en el shadow de alipro desde la unificación:
       .stats con KPIs de equipo, ranking goleadores top-8, desglose por
       líneas del once, distribución de edad y contratos. */
await abrirFamilia();
const inicial = await evalScr(() => {
  const kpis = [...document.querySelectorAll('.stats-kpis .kpi')].map((k) => ({
    k: (k.querySelector('.k') || {}).textContent || '',
    v: (k.querySelector('.v') || {}).textContent || '',
  }));
  return {
    screenVisible: !!document.querySelector('#screen:not([hidden])'),
    stats: !!document.querySelector('.stats'),
    dentro: !!(document.querySelector('[data-alipro]') && document.querySelector('[data-alipro]').closest('#screen')),
    stage: !!(document.querySelector('[data-alipro]') && document.querySelector('[data-alipro]').closest('#stage')),
    title: (document.querySelector('#scr-title') || {}).textContent || '',
    kpis,
    bloques: [...document.querySelectorAll('.stat-block h4')].map((h) => h.textContent.trim()),
    rankRows: document.querySelectorAll('.rank.gold .r').length,
    mediaRows: document.querySelectorAll('.rank.blue .r').length,
    lineBars: [...document.querySelectorAll('.stats-grid .stat-block:nth-of-type(3) .lb .vv')].map((x) => x.textContent.trim()),
    dist: [...document.querySelectorAll('.dist .d')].map((d) => ({
      l: (d.querySelector('.lbl') || {}).textContent || '',
      n: Number((d.querySelector('.v') || {}).textContent.trim()) || 0,
    })),
    contratos: [...document.querySelectorAll('.contract-list .c')].map((c) => c.textContent.trim()),
    twin: [...document.querySelectorAll('.twin .col-b .v')].map((v) => v.textContent.trim()),
    squad: PCF.league.state.squad.length,
  };
});
console.log('=== PANTALLA INICIAL ===');
console.log(JSON.stringify(inicial, null, 1));
check(inicial.screenVisible && inicial.stats && inicial.dentro && inicial.stage, 'la pantalla no abrió dentro de #screen/#stage');
check(/Estadísticas/.test(inicial.title), `título inesperado: ${inicial.title}`);
check(inicial.kpis.length === 4, `KPIs del panel ${inicial.kpis.length} != 4`);
check(/Goles totales/.test(inicial.kpis[3] ? inicial.kpis[3].k : '') && /^0$/.test((inicial.kpis[3] || { v: '' }).v.trim()),
  `los goles no arrancan a cero (${JSON.stringify(inicial.kpis)})`);
check(/Masa salarial/.test(inicial.kpis[1] ? inicial.kpis[1].k : ''), `falta la KPI de masa salarial (${JSON.stringify(inicial.kpis)})`);
check(inicial.rankRows === 8, `ranking goleadores ${inicial.rankRows} != 8 filas`);
check(inicial.mediaRows === 5, `top media ${inicial.mediaRows} != 5 filas`);
check(inicial.bloques.some((b) => /Desglose por líneas/.test(b)), `falta el bloque de líneas (${inicial.bloques})`);
check(inicial.lineBars.length === 4 && inicial.lineBars.reduce((a, t) => a + (Number((/\((\d+)\)/.exec(t) || [])[1]) || 0), 0) === 11,
  `el desglose por líneas no cubre el once (${JSON.stringify(inicial.lineBars)})`);
check(inicial.dist.length === 4 && inicial.dist.reduce((a, d) => a + d.n, 0) === inicial.squad,
  `la distribución de edad no cubre la plantilla (${JSON.stringify(inicial.dist)} vs ${inicial.squad})`);
check(inicial.contratos.length >= 1, 'no se listan los contratos por año');
check(inicial.twin.length === 2 && inicial.twin.every((v) => Number(v) > 0),
  `el once real vs potencial no calcula (${inicial.twin})`);
await page.screenshot({ path: `${outDir}/estadisticas-inicial.png` });

/* --- jornada 1 por la interfaz: contadores por el camino real --- */
await page.keyboard.press('Escape');
await page.waitForTimeout(700);
const xiAntes = await evalScr(() => PCF.league.state.xi.filter(Boolean).slice());
await page.locator('#btn-play').first().click();
await page.waitForTimeout(1500);
const quick = page.locator('button:has-text("Resultado rápido")').first();
if (await quick.count()) await quick.click();
await page.waitForTimeout(4500);
const j1 = await evalScr((xi) => {
  const s = PCF.league.state;
  const lm = s.lastMatch || {};
  const ms = (s.matchStats || {})[0] || null;
  const rows = ms ? Object.values(ms.rows) : [];
  const sum = (k) => rows.reduce((a, r) => a + (r[k] || 0), 0);
  const eventos = lm.events || [];
  const xiSet = new Set(xi);
  return {
    jugados: Object.keys(s.matchStats || {}).length,
    resultado: lm.resultado, comp: lm.comp, ug: ms ? ms.ug : null, rg: ms ? ms.rg : null,
    pj: sum('pj'), mj: sum('mj'), goles: sum('g'), ta: sum('ta'), exp: sum('exp'), jp: sum('jp'),
    poses: sum('poses'), tiros: sum('tiros'), pases: sum('pases'), entradas: sum('entradas'), paradas: sum('paradas'),
    xiConPJ: xi.filter((id) => (PCF.league.statsOf(id).pj || 0) === 1).length,
    xiN: xiSet.size,
    golesNarrados: eventos.filter((e) => e.type === 'goal' && e.user).length,
    taNarradas: eventos.filter((e) => e.type === 'card').length,
    expNarradas: eventos.filter((e) => e.type === 'red').length,
    perfs: rows.filter((r) => r.perf > 0).length,
  };
}, xiAntes);
console.log('=== JORNADA 1 REAL ===');
console.log(JSON.stringify(j1, null, 1));
check(j1.jugados === 1, `no quedó registrado el partido (${j1.jugados})`);
check(j1.pj === 11 && j1.xiConPJ === 11, `PJ del once incorrectos: pj=${j1.pj}, xiConPJ=${j1.xiConPJ}`);
check(j1.goles === j1.ug && j1.goles === j1.golesNarrados, `goles no cuadran: stats ${j1.goles}, marcador ${j1.ug}, narrados ${j1.golesNarrados}`);
check(j1.ta === j1.taNarradas, `amarillas no cuadran con lo narrado (${j1.ta} vs ${j1.taNarradas})`);
check(j1.exp === j1.expNarradas, `expulsiones no cuadran con lo narrado (${j1.exp} vs ${j1.expNarradas})`);
check(j1.jp === 1 && j1.perfs === 11, `JP/rendimiento interno incorrectos (${j1.jp}, perfs ${j1.perfs})`);
check(j1.poses > 10 && j1.pases > 100 && j1.tiros >= j1.goles && j1.entradas > 0, `derivadas sin sentido: ${JSON.stringify(j1)}`);
check(j1.mj <= 990 && j1.mj >= 990 - 89 * j1.exp, `minutos incoherentes con once/expulsiones (${j1.mj})`);
await page.locator('[data-action="close"]').first().click().catch(() => {});
await page.waitForTimeout(700);

/* --- acelerar varios partidos por playNext real; presión alta legítima para
       que el subsistema disciplinario tenga ocasión de mostrar una roja --- */
const acel = await evalScr(() => {
  const L = PCF.league;
  L.state.tactics.pressure = 4; // mismo efecto que poner presión asfixiante en Táctica
  const antes = Object.keys(L.state.matchStats || {}).length;
  let roja = null;
  let verificada = null;
  let n = 0;
  while (n < 24 && !L.over && !roja) {
    L.playNext(); n++;
    const idx = Object.keys(L.state.matchStats || {}).map(Number).sort((a, b) => b - a)[0];
    const ms = L.state.matchStats[idx];
    const rows = Object.entries(ms.rows || {});
    const exp = rows.find(([, r]) => r.exp > 0);
    if (exp) {
      const p = L.player(exp[0]);
      roja = { idx, id: exp[0], jugador: p && p.short, suspended: p && p.suspended, exp: exp[1].exp, mj: exp[1].mj };
      /* el siguiente partido real debe excluirlo del once y consumir la sanción */
      if (!L.over) {
        L.playNext();
        const idx2 = Object.keys(L.state.matchStats || {}).map(Number).sort((a, b) => b - a)[0];
        const ms2 = L.state.matchStats[idx2];
        verificada = {
          enOnceSancionado: !!(ms2.rows || {})[exp[0]],
          suspendedDespues: p.suspended,
          idx2,
        };
      }
    }
  }
  const s = L.state;
  const agg = Object.values(s.stats || {}).reduce((a, r) => {
    ['pj','mj','poses','jp','g','tiros','pases','entradas','paradas','ta','exp'].forEach((k) => { a[k] = (a[k] || 0) + (r[k] || 0); });
    return a;
  }, {});
  const log = Object.values(s.matchStats || {}).reduce((a, ms) => {
    Object.values(ms.rows || {}).forEach((r) => {
      ['pj','mj','poses','jp','g','tiros','pases','entradas','paradas','ta','exp'].forEach((k) => { a[k] = (a[k] || 0) + (r[k] || 0); });
    });
    return a;
  }, {});
  const compBreak = Object.values(s.matchStats || {}).reduce((a, ms) => { a[ms.comp] = (a[ms.comp] || 0) + 1; return a; }, {});
  return { antes, jugadosExtra: n, totalPartidos: Object.keys(s.matchStats || {}).length, roja, verificada, agg, log, compBreak, over: L.over };
});
console.log('=== ACELERACIÓN REAL + INTEGRIDAD DEL LOG ===');
console.log(JSON.stringify(acel, null, 1));
const mismas = JSON.stringify(acel.agg) === JSON.stringify(acel.log);
check(mismas, `los agregados no son la suma exacta del log por partido: ${JSON.stringify(acel.agg)} vs ${JSON.stringify(acel.log)}`);
check(acel.agg.jp === acel.totalPartidos, `JP total ${acel.agg.jp} != partidos ${acel.totalPartidos}`);
if (acel.roja) {
  check(acel.roja.suspended === 1, `la roja no dejó sanción inmediata (${JSON.stringify(acel.roja)})`);
  if (acel.verificada) {
    check(!acel.verificada.enOnceSancionado, 'el sancionado jugó el partido de sanción');
    check(acel.verificada.suspendedDespues === 0, `la sanción no se consumió tras un partido (${acel.verificada.suspendedDespues})`);
  }
} else console.log('AVISO: no salió roja en la ventana acelerada; el efecto de sanción queda no observado en esta ejecución');

/* --- abrir pantalla: el ranking goleadores y la KPI deben cuadrar con
       state.stats — goles de la página llegan sembrados desde statsOf --- */
await abrirFamilia();
const pintado = await evalScr(() => {
  const s = PCF.league.state;
  const stats = s.stats || {};
  const golesModelo = Object.entries(stats)
    .map(([id, r]) => ({ id, g: r.g || 0 }))
    .sort((a, b) => b.g - a.g);
  const kpiGoles = [...document.querySelectorAll('.stats-kpis .kpi')]
    .filter((k) => /Goles totales/.test((k.querySelector('.k') || {}).textContent || ''))
    .map((k) => Number((k.querySelector('.v') || {}).textContent.trim()) || 0)[0];
  const ranking = [...document.querySelectorAll('.rank.gold .r')].map((r) => ({
    name: (r.querySelector('.nm') || {}).textContent || '',
    g: Number((r.querySelector('.v') || {}).textContent.trim()) || 0,
  }));
  const totalGoles = golesModelo.reduce((a, r) => a + r.g, 0);
  return { kpiGoles, ranking, totalGoles, topModelo: golesModelo.slice(0, 8).map((r) => r.g) };
});
console.log('=== PANEL TRAS PARTIDOS ===');
console.log(JSON.stringify(pintado, null, 1));
check(pintado.kpiGoles === pintado.totalGoles, `la KPI de goles ${pintado.kpiGoles} != suma del modelo ${pintado.totalGoles}`);
check(JSON.stringify(pintado.ranking.map((r) => r.g)) === JSON.stringify(pintado.topModelo),
  `el ranking goleadores no es el top-8 del modelo (${JSON.stringify(pintado.ranking.map((r) => r.g))} vs ${JSON.stringify(pintado.topModelo)})`);
await page.screenshot({ path: `${outDir}/estadisticas-tras-partidos.png` });

/* --- persistencia tras recarga con reentrada real --- */
const antesPersist = await evalScr(() => {
  PCF.league.save();
  return {
    stats: PCF.league.state.stats,
    partidos: Object.keys(PCF.league.state.matchStats || {}).length,
  };
});
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.PCF && PCF.league && PCF.league.state, { timeout: 20000 });
await page.waitForTimeout(1500);
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
const loadBtn = page.locator('[data-ps="load"]').first();
if (await loadBtn.count()) {
  await cargarLiga(page);
  await page.waitForTimeout(400);
} else errors.push('no apareció el botón «Cargar liga» tras recargar con partida');
await abrirFamilia();
const pers = await evalScr(() => ({
  stats: PCF.league.state.stats,
  partidos: Object.keys(PCF.league.state.matchStats || {}).length,
  statsPanel: !!document.querySelector('.stats'),
  rankRows: document.querySelectorAll('.rank.gold .r').length,
  kpiGoles: [...document.querySelectorAll('.stats-kpis .kpi')]
    .filter((k) => /Goles totales/.test((k.querySelector('.k') || {}).textContent || ''))
    .map((k) => Number((k.querySelector('.v') || {}).textContent.trim()) || 0)[0],
}));
console.log('=== PERSISTENCIA ===');
console.log(JSON.stringify({ partidosAntes: antesPersist.partidos, partidosDespues: pers.partidos, rankRows: pers.rankRows, kpiGoles: pers.kpiGoles }, null, 1));
check(JSON.stringify(antesPersist.stats) === JSON.stringify(pers.stats), 'state.stats no sobrevivió a la recarga');
check(antesPersist.partidos === pers.partidos, 'matchStats no conservó el número de partidos');
check(pers.statsPanel && pers.rankRows > 0 && pers.kpiGoles > 0, 'el panel no pintó los contadores tras recargar');
await page.screenshot({ path: `${outDir}/estadisticas-persistencia.png` });

console.log('\n=== RESULTADO ===');
if (errors.length) { console.log('ERRORES JS:'); errors.forEach((e) => console.log('  ' + e)); }
if (fails.length) { console.log('FALLOS:'); fails.forEach((f) => console.log('  ' + f)); }
if (!errors.length && !fails.length) console.log('TODO EN VERDE — estadísticas correcto');
await browser.close();
process.exit(errors.length || fails.length ? 1 : 0);
