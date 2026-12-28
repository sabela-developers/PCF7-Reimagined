/* Verificación end-to-end de la CALIFICACIÓN de prensa:
   launcher → setup → teamsel 2000/01 → Real Madrid → Calificación.
   Comprueba por el CAMINO REAL: la pantalla vacía honesta al arranque
   (sin notas, sin líderes, sin parte), la jornada 1 jugada POR LA
   INTERFAZ con las once notas enteras 1-10 persistidas en matchStats
   (press) y agregadas en state.ratings, la coherencia estadística con el
   rendimiento interno (press ≈ perf acotado, correlación positiva en
   muestra grande), el efecto real en la moral (delta exacto por nota al
   margen del resultado colectivo, entero), la agregación de temporada
   tras acelerar por el camino real de playNext (agregados == suma del
   log, anillo de últimas 5, mejor/peor, TOTAL EQUIPO literal), la
   noticia de prensa del último partido si hubo extremo, y la
   persistencia tras recarga con reentrada real por «Cargar liga».
   Uso: node tools/visual/smoke-calificacion.mjs [url] */
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { cargarLiga } from './lib-saveflow.mjs';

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

/* La familia de plantilla entra solo por Alineación: se abre Alineación y
   se pulsa la pestaña de Calificación. */
async function abrirFamilia() {
  /* Si una pantalla de la familia sigue abierta tapa el escritorio y la fila
     de Alineación no es visible: Escape la cierra antes de navegar. */
  await page.keyboard.press('Escape');
  await page.waitForTimeout(700);
  await page.locator('[data-open="alineacion"]').first().click();
  await page.waitForTimeout(900);
  await page.locator('[data-open="calificacion"]').first().click();
  await page.waitForTimeout(1000);
}

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.PCF && PCF.league, { timeout: 20000 });
await page.waitForTimeout(1000);

/* --- flujo hasta el despacho con Real Madrid 2000/01 --- */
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

const boot = await page.evaluate(() => ({
  booted: PCF.packboot.booted(),
  ratingsVacio: Object.keys(PCF.league.state.ratings || {}).length === 0,
  xiLen: PCF.league.state.xi.filter(Boolean).length,
}));
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
check(boot.booted, 'packboot no arrancó');
check(boot.ratingsVacio, 'las notas de prensa no arrancan vacías (honesto: la prensa aún no ha cubierto nada)');
check(boot.xiLen === 11, `el once no tiene 11 (${boot.xiLen})`);

/* --- pantalla vacía honesta al arranque --- */
await abrirFamilia();
const vacia = await page.evaluate(() => ({
  cal: !!document.querySelector('.cal'),
  dentro: !!(document.querySelector('.cal') && document.querySelector('.cal').closest('#screen')),
  screenVisible: !document.querySelector('#screen').hidden,
  tag: (document.querySelector('#scr-tag') || {}).textContent || '',
  title: (document.querySelector('#scr-title') || {}).textContent || '',
  seps: document.querySelectorAll('.cal__table .ent__sep').length,
  sepTxt: [...document.querySelectorAll('.cal__table .ent__sep')].map((r) => r.textContent.trim()),
  filas: document.querySelectorAll('.cal__table tbody .cal__row').length,
  sinNotas: document.querySelectorAll('.cal__table .cal__last .est__none').length,
  parte: !!document.querySelector('.cal__parte'),
  pieTxt: (document.querySelector('.cal__table tfoot') || { textContent: '' }).textContent.replace(/\s+/g, ' ').trim(),
  honestidad: (document.querySelector('.cal .est__honesty') || { textContent: '' }).textContent,
  tabActiva: (document.querySelector('[data-open="calificacion"]') || {}).disabled === true,
}));
console.log('=== PANTALLA VACÍA (arranque honesto) ===');
console.log(JSON.stringify({ ...vacia, honestidad: vacia.honestidad.slice(0, 100) }, null, 1));
check(vacia.screenVisible && vacia.cal && vacia.dentro, 'la pantalla no abrió como pantalla propia dentro de #screen');
check(/Calificación/.test(vacia.title), `título inesperado: ${vacia.title}`);
check(/Calificación/.test(vacia.tag), `el tag de placa no es Calificación (${vacia.tag})`);
check(vacia.tabActiva, 'la pestaña de Calificación no queda activa en la barra de familia');
check(vacia.seps === 4, `líneas de la tabla ${vacia.seps} != 4`);
check(/PORTEROS/i.test(vacia.sepTxt[0] || ''), 'la primera línea no es PORTEROS');
check(vacia.filas >= 23, `filas ${vacia.filas} < 23`);
check(vacia.sinNotas === vacia.filas, `al arranque todas las filas deberían estar «sin notas» (${vacia.sinNotas}/${vacia.filas})`);
check(!vacia.parte, 'no debería haber último parte sin partidos jugados');
check(/TOTAL EQUIPO/.test(vacia.pieTxt), 'el pie no trae TOTAL EQUIPO');
check(/efecto|moral/i.test(vacia.honestidad), 'la honestidad no declara el efecto en la moral');
await page.screenshot({ path: `${outDir}/calificacion-inicial.png` });

/* --- foto de morales ANTES de la jornada para el chequeo exacto del efecto --- */
const moraleAntes = await page.evaluate(() => {
  const s = PCF.league.state;
  return Object.fromEntries(s.squad.map((p) => [p.id, p.moral]));
});

/* --- JORNADA 1 POR LA INTERFAZ --- */
await page.keyboard.press('Escape');
await page.waitForTimeout(700);
await page.locator('#btn-play').first().click();
await page.waitForTimeout(1500);
const quick = page.locator('button:has-text("Resultado rápido")').first();
if (await quick.count()) await quick.click();
await page.waitForTimeout(4500);
const j1 = await page.evaluate((morale0) => {
  const L = PCF.league, s = L.state;
  const evIds = Object.keys(s.matchStats || {});
  const m = s.matchStats[evIds[0]];
  const rows = m ? Object.entries(m.rows).map(([id, r]) => ({ id, ...r })) : [];
  const conPress = rows.filter((r) => r.press != null);
  const enteras = conPress.every((r) => Number.isInteger(r.press) && r.press >= 1 && r.press <= 10);
  const devs = conPress.map((r) => Math.abs(r.press - r.perf));
  const xiSet = new Set(s.xi.filter(Boolean));
  /* Efecto exacto en la moral: para cada titular sin clampar, el delta real
     menos el colectivo real (resultado + los términos de jornada que el
     motor aplica en la misma pasada: escudo del psicólogo, brazalete,
     ruido uniforme de vestuario/comparecencia) debe ser el delta de
     prensa. La réplica es la gramática de afterMatch línea a línea. */
  const outcome = rows.length ? (m.ug > m.rg ? 'V' : m.ug < m.rg ? 'D' : 'E') : null;
  const moralDelta = outcome === 'V' ? 5 + s.bonus : outcome === 'E' ? 1 : -5;
  const fxm = window.STAFF && s.staff2 && STAFF.fxOf ? STAFF.fxOf(s.staff2) : {};
  const psicoRes = Math.min(fxm.psico_resiliencia || 0, 1);
  const psicoPre = Math.min(fxm.psico_presion || 0, 1);
  const moralDeltaFx = moralDelta < 0 ? moralDelta * (1 - psicoRes * 0.4) : moralDelta;
  let streakLift = 0;
  if (outcome === 'V') {
    let skid = 0;
    for (let j = s.results.length - 2; j >= 0; j--) {
      const um = s.results[j].find((x) => x.h === L.U || x.a === L.U);
      if (!um) break;
      const ganado = (um.h === L.U && um.hg > um.ag) || (um.a === L.U && um.ag > um.hg);
      if (ganado) break;
      skid++;
    }
    if (skid >= 2) streakLift = Math.round(L.capLift() * 6 * Math.min(skid, 3));
  }
  const colectivoEsperado = moralDeltaFx + streakLift;
  /* La jornada aplica además ruidos UNIFORMES al vestuario (estallido o
     sanción delegada de un conflicto → −1 al resto; comparecencia
     confiada/provocadora → +2/+3): se identifican como la moda del
     residuo y deben ser uno de los valores documentados. */
  const residuos = [];
  const vestNombres = (s.news || []).slice(0, 40).filter((n) => n.cat === 'Vestuario')
    .flatMap((n) => [(n.params || {}).p, (n.params || {}).q]).filter(Boolean);
  const chequeoMoral = conPress.map((r) => {
    const p = s.squad.find((q) => q.id === r.id);
    if (!p) return { id: r.id, ok: false, motivo: 'sin ficha' };
    const antes = morale0[r.id];
    const raw = Math.round((r.press - 5.5) * 0.9);
    const esperadoPrensa = raw < 0 ? raw * (1 - psicoPre * 0.5) : raw;
    const deltaReal = p.moral - antes;
    const residuo = deltaReal - esperadoPrensa - colectivoEsperado;
    residuos.push(residuo);
    return {
      id: r.id, name: p.name, short: p.short, press: r.press, esperadoPrensa, deltaReal, residuo, antes,
      enVestuario: vestNombres.some((nm) => p.name === nm || p.short === nm || (p.name || '').indexOf(nm) >= 0),
    };
  });
  const freq = {};
  residuos.forEach((v) => { const k = Math.round(v * 100) / 100; freq[k] = (freq[k] || 0) + 1; });
  const ruido = Number(Object.entries(freq).sort((a, b) => b[1] - a[1])[0][0]);
  /* el ruido uniforme admitido: 0, −1 (el resto del vestuario en un
     estallido o una sanción delegada), +2 (comparecencia confiada),
     +3 (provocadora) — cualquier otro término colectivo es un fallo real */
  const ruidoOk = [-1, 0, 2, 3].includes(Math.round(ruido)) && Math.abs(ruido - Math.round(ruido)) < 0.51;
  chequeoMoral.forEach((x) => {
    const desvio = x.residuo - ruido;
    const clampado = x.antes + colectivoEsperado + ruido + x.esperadoPrensa > 100 || x.antes + colectivoEsperado + ruido + x.esperadoPrensa < 40;
    /* un golpe individual de vestuario (estallido, promesa rota/cumplida)
       desvía a un implicado: se admite solo si la crónica lo nombra */
    x.ok = clampado || Math.abs(desvio) < 0.51 || (x.enVestuario && [-8, -7, -6, -5, -4, 4].includes(Math.round(desvio)));
    x.ruidoComun = ruido;
    x.deltaColectivo = colectivoEsperado;
  });
  const moralMal = chequeoMoral.filter((x) => !x.ok);
  /* Agregados tras un partido: n=1, sum=press, anillo de 1, best=worst. */
  const agregados = conPress.map((r) => {
    const rg = L.ratingsOf(r.id);
    return { id: r.id, ok: rg.n === 1 && rg.sum === r.press && rg.last.length === 1 && rg.last[0].n === r.press && rg.best && rg.best.n === r.press && rg.worst && rg.worst.n === r.press };
  });
  const moralEntera = s.squad.every((p) => Number.isInteger(p.moral));
  /* Si en la primera jornada hubo un extremo de prensa, la noticia sale con
     la cifra exacta (elogio 9+ prioritario sobre el suspenso 3-). */
  const maxP = Math.max(...conPress.map((r) => r.press));
  const minP = Math.min(...conPress.map((r) => r.press));
  let extremo = null;
  if (maxP >= 9) extremo = { tipo: 'elogios', n: maxP };
  else if (minP <= 3) extremo = { tipo: 'señala', n: minP };
  const noticiaJ1 = !extremo || (s.news || []).slice(0, 6).some((nw) => nw.cat === 'Prensa' && nw.key.includes(extremo.tipo) && nw.params && nw.params.n === extremo.n);
  return {
    jugadas: (s.results || []).length,
    partidos: evIds.length, filas: rows.length, conPress: conPress.length, enteras,
    extremo, noticiaJ1,
    devMax: Math.max(...devs, 0),
    colectivoEsperado, ruido, ruidoOk,
    moralMal: moralMal.length, moralMalDetalle: moralMal.slice(0, 3),
    agregadosMal: agregados.filter((a) => !a.ok).length,
    moralEntera,
    ratedCount: Object.keys(s.ratings || {}).length,
    banquilloSinNotas: Object.keys(s.ratings || {}).every((id) => xiSet.has(id)),
  };
}, moraleAntes);
console.log('=== JORNADA 1 POR LA INTERFAZ ===');
console.log(JSON.stringify(j1, null, 1));
check(j1.jugadas === 1, `no se jugó la primera jornada (${j1.jugadas})`);
check(j1.conPress === 11, `notas de prensa ${j1.conPress} != 11 titulares`);
check(j1.enteras, 'hay notas no enteras o fuera del 1-10');
check(j1.devMax <= 1.5, `la nota se desvía del rendimiento más de lo honesto (${j1.devMax})`);
check(j1.ruidoOk !== false, `el ruido uniforme de jornada no es uno de los documentados (${j1.ruido}, colectivo ${j1.colectivoEsperado})`);
check(j1.moralMal === 0, `la moral no cuadra con el efecto exacto de la nota en ${j1.moralMal} jugadores: ${JSON.stringify(j1.moralMalDetalle)}`);
check(j1.agregadosMal === 0, `los agregados de temporada no cuadran tras el primer partido (${j1.agregadosMal})`);
check(j1.moralEntera, 'la moral dejó de ser entera (rompe el formato de las tablas)');
check(j1.ratedCount === 11, `fichas de ratings ${j1.ratedCount} != 11`);
check(j1.banquilloSinNotas, 'la prensa calificó a alguien fuera del once (no debería)');
if (j1.extremo) {
  check(j1.noticiaJ1, `la noticia de prensa de la jornada 1 no existe o no cuadra (${JSON.stringify(j1.extremo)})`);
}
await page.locator('[data-action="close"]').first().click().catch(() => {});
await page.waitForTimeout(700);

/* --- la pantalla tras la jornada 1 --- */
await abrirFamilia();
const trasJ1 = await page.evaluate(() => ({
  chipsNota: document.querySelectorAll('.cal__table .cal__notes .cal__n').length,
  parte: !!document.querySelector('.cal__parte'),
  parteRows: document.querySelectorAll('.cal__parte-row').length,
  parteAvg: (document.querySelector('.cal__parte-avg') || { textContent: '' }).textContent,
  chips: [...document.querySelectorAll('.cal .est__bar .les__chip')].map((c) => c.textContent.trim().replace(/\s+/g, ' ')),
  pieTxt: (document.querySelector('.cal__table tfoot') || { textContent: '' }).textContent.replace(/\s+/g, ' ').trim(),
  mejorVacio: (document.querySelectorAll('.cal .est__fact .est__none') || []).length,
}));
console.log('=== PANTALLA TRAS J1 ===');
console.log(JSON.stringify(trasJ1, null, 1));
check(trasJ1.chipsNota === 11, `chips de última nota pintados ${trasJ1.chipsNota} != 11`);
check(trasJ1.parte && trasJ1.parteRows === 11, `el último parte no trae las 11 notas (${trasJ1.parteRows})`);
check(/Media del equipo en el partido/.test(trasJ1.parteAvg), 'el parte no trae la media del equipo en el partido');
check(trasJ1.chips.some((c) => /Partidos cubiertos 1/.test(c)), `la chip de partidos cubiertos no marca 1 (${trasJ1.chips})`);
check(/el mejor|el peor/.test(trasJ1.pieTxt), 'el pie no nombra al mejor y al peor del equipo');
check(trasJ1.mejorVacio >= 3, 'los líderes no deberían coronarse con un solo partido (mínimo 3)');
await page.screenshot({ path: `${outDir}/calificacion-j1.png` });

/* --- acelerar media temporada por el camino real de playNext --- */
const sim = await page.evaluate(() => {
  const L = PCF.league;
  let iter = 0;
  while (L.state.results.length < 12 && iter < 120 && !L.over) {
    const b = L.board && L.board();
    if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
    L.playNext(); iter++;
  }
  return { semanas: L.state.results.length, iter, over: L.over };
});
console.log('=== SIMULACIÓN ACELERADA ===');
console.log(JSON.stringify(sim, null, 1));
check(sim.semanas >= 12, `no se alcanzaron las 12 jornadas (${sim.semanas})`);

const acel = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  /* 1) agregados == suma literal del log partido a partido */
  const sumaLog = {};
  let muestras = [];
  Object.entries(s.matchStats || {}).forEach(([k, m]) => {
    Object.entries(m.rows || {}).forEach(([id, r]) => {
      if (r.press == null) return;
      if (!sumaLog[id]) sumaLog[id] = { n: 0, sum: 0 };
      sumaLog[id].n++;
      sumaLog[id].sum += r.press;
      muestras.push({ press: r.press, perf: r.perf });
    });
  });
  const drift = Object.entries(sumaLog).map(([id, sl]) => {
    const rg = L.ratingsOf(id);
    return { id, ok: rg.n === sl.n && rg.sum === sl.sum };
  });
  const driftMal = drift.filter((x) => !x.ok);
  /* 2) correlación honesta press/perf en muestra grande: la media del ruido
        tiende a cero y la covarianza es positiva (la nota sigue al rendimiento) */
  const n = muestras.length;
  const meanD = muestras.reduce((a, x) => a + (x.press - x.perf), 0) / n;
  const meanPerf = muestras.reduce((a, x) => a + x.perf, 0) / n;
  const meanPress = muestras.reduce((a, x) => a + x.press, 0) / n;
  let cov = 0, varP = 0;
  muestras.forEach((x) => { cov += (x.perf - meanPerf) * (x.press - meanPress); varP += (x.perf - meanPerf) ** 2; });
  const correlacionPositiva = cov > 0 && varP > 0;
  /* 3) anillo de últimas 5 y mejor/peor coherentes con el log */
  const anillos = Object.entries(s.ratings || {}).map(([id, rg]) => {
    const partidos = Object.keys(s.matchStats || {}).filter((k) => s.matchStats[k].rows && s.matchStats[k].rows[id] && s.matchStats[k].rows[id].press != null).map(Number).sort((a, b) => b - a);
    const ultimo = partidos[0];
    const ultimos5 = partidos.slice(0, 5);
    const anilloOk = rg.last.length === Math.min(5, partidos.length)
      && rg.last.every((x, i) => x.e === ultimos5[i] && x.n === s.matchStats[ultimos5[i]].rows[id].press);
    const notas = partidos.map((e) => s.matchStats[e].rows[id].press);
    const bestOk = rg.best && rg.best.n === Math.max(...notas);
    const worstOk = rg.worst && rg.worst.n === Math.min(...notas);
    return { id, anilloOk, bestOk, worstOk, pj: partidos.length };
  });
  const anilloMal = anillos.filter((x) => !x.anilloOk).length;
  const bestMal = anillos.filter((x) => !x.bestOk).length;
  const worstMal = anillos.filter((x) => !x.worstOk).length;
  const conPartidos = anillos.filter((x) => x.pj >= 3).length;
  /* 4) último partido: si hubo extremo, la noticia de prensa correspondiente
        está cerca de la cima del log de noticias */
  const evs = Object.keys(s.matchStats || {}).map(Number).sort((a, b) => b - a);
  const ultEv = evs[0];
  const ultRows = Object.values(s.matchStats[ultEv].rows || {}).filter((r) => r.press != null);
  const maxP = Math.max(...ultRows.map((r) => r.press));
  const minP = Math.min(...ultRows.map((r) => r.press));
  let noticiaOk = true, esperada = null;
  if (maxP >= 9) esperada = { tipo: 'elogios', n: maxP };
  else if (minP <= 3) esperada = { tipo: 'señala', n: minP };
  if (esperada) {
    noticiaOk = (s.news || []).slice(0, 6).some((nw) => nw.cat === 'Prensa' && nw.key.includes(esperada.tipo) && nw.params && nw.params.n === esperada.n);
  }
  const moralEntera = s.squad.every((p) => Number.isInteger(p.moral));
  return {
    muestras: n, meanD: Math.round(meanD * 100) / 100, correlacionPositiva,
    driftMal: driftMal.length, anilloMal, bestMal, worstMal, conPartidos,
    ultEv, maxP, minP, esperada, noticiaOk, moralEntera,
  };
});
console.log('=== TRAS ACELERAR (agregados y coherencia) ===');
console.log(JSON.stringify(acel, null, 1));
check(acel.driftMal === 0, `los agregados de temporada no son la suma literal del log en ${acel.driftMal} jugadores`);
check(acel.muestras > 100, `muestra de notas demasiado pequeña (${acel.muestras})`);
check(Math.abs(acel.meanD) < 0.35, `el ruido de la prensa no tiende a cero (${acel.meanD}) — la nota no es lectura honesta del rendimiento`);
check(acel.correlacionPositiva, 'la nota no sigue al rendimiento en muestra grande (covarianza no positiva)');
check(acel.anilloMal === 0, `el anillo de últimas 5 no cuadra en ${acel.anilloMal} jugadores`);
check(acel.bestMal === 0 && acel.worstMal === 0, `mejor/peor no cuadran con el log (${acel.bestMal}/${acel.worstMal})`);
check(acel.conPartidos >= 10, `pocos jugadores con 3+ partidos calificados (${acel.conPartidos})`);
check(acel.noticiaOk, `la noticia de prensa del último partido no existe o no cuadra (${JSON.stringify(acel.esperada)})`);
check(acel.moralEntera, 'la moral dejó de ser entera tras acelerar');

/* --- la pantalla con media temporada encima --- */
await abrirFamilia();
const llena = await page.evaluate(() => {
  const pieTxt = (document.querySelector('.cal__table tfoot') || { textContent: '' }).textContent.replace(/\s+/g, ' ');
  /* TOTAL EQUIPO: el PJ del pie debe ser la suma literal de la columna */
  const pjCols = [...document.querySelectorAll('.cal__table tbody .cal__row')].map((r) => Number(r.children[2].textContent) || 0);
  const sumaPj = pjCols.reduce((a, x) => a + x, 0);
  const piePj = Number((document.querySelector('.cal__table tfoot td:nth-child(3)') || { textContent: 'x' }).textContent);
  return {
    chips: [...document.querySelectorAll('.cal .est__bar .les__chip')].map((c) => c.textContent.trim().replace(/\s+/g, ' ')),
    sumaPj, piePj,
    estrellas: document.querySelectorAll('.cal__row--star').length,
    lideres: [...document.querySelectorAll('.cal .est__fact strong')].map((x) => x.textContent.trim()),
    parteRows: document.querySelectorAll('.cal__parte-row').length,
    chips5: document.querySelectorAll('.cal__table .cal__notes').length,
  };
});
console.log('=== PANTALLA CON MEDIA TEMPORADA ===');
console.log(JSON.stringify(llena, null, 1));
check(llena.sumaPj === llena.piePj, `el pie TOTAL EQUIPO (${llena.piePj}) no es la suma literal de las filas (${llena.sumaPj})`);
check(llena.lideres.filter((x) => x && !x.includes('—')).length >= 2, `los líderes no se coronaron con media temporada (${JSON.stringify(llena.lideres)})`);
check(llena.parteRows === 11, 'el último parte no sigue pintando 11 notas');
await page.screenshot({ path: `${outDir}/calificacion-acelerada.png` });

/* --- persistencia: grabar, recargar y reentrar por «Cargar liga» --- */
const antesDeGrabar = await page.evaluate(() => {
  PCF.league.save();
  return {
    ratings: JSON.stringify(PCF.league.state.ratings),
    morales: JSON.stringify(Object.fromEntries(PCF.league.state.squad.map((p) => [p.id, p.moral]))),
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
const pers = await page.evaluate(() => ({
  ratings: JSON.stringify(PCF.league.state.ratings),
  morales: JSON.stringify(Object.fromEntries(PCF.league.state.squad.map((p) => [p.id, p.moral]))),
}));
console.log('=== PERSISTENCIA ===');
console.log(JSON.stringify({
  ratingsIguales: antesDeGrabar.ratings === pers.ratings,
  moralesIguales: antesDeGrabar.morales === pers.morales,
}, null, 1));
check(antesDeGrabar.ratings === pers.ratings, 'las notas agregadas no sobrevivieron a la recarga');
check(antesDeGrabar.morales === pers.morales, 'la moral no sobrevivió a la recarga');

/* --- la pantalla repinta igual tras la reentrada real --- */
await abrirFamilia();
const reentrada = await page.evaluate(() => ({
  cal: !!document.querySelector('.cal'),
  filas: document.querySelectorAll('.cal__table tbody .cal__row').length,
  chipsNota: document.querySelectorAll('.cal__table .cal__notes .cal__n').length,
  parteRows: document.querySelectorAll('.cal__parte-row').length,
  piePj: Number((document.querySelector('.cal__table tfoot td:nth-child(3)') || { textContent: 'x' }).textContent),
}));
console.log('=== TRAS RECARGAR (reentrada real) ===');
console.log(JSON.stringify(reentrada, null, 1));
check(reentrada.cal && reentrada.filas >= 23, 'la pantalla no repinta tras la reentrada real');
check(reentrada.chipsNota > 30, `pocas fichas de últimas notas tras recargar (${reentrada.chipsNota})`);
check(reentrada.parteRows === 11, 'el último parte no sobrevive a la recarga');
check(reentrada.piePj === llena.piePj, `el pie cambió tras recargar (${reentrada.piePj} vs ${llena.piePj})`);
await page.screenshot({ path: `${outDir}/calificacion-tras-recarga.png` });

console.log('\n=== ERRORES JS ===');
console.log(errors.length ? errors.join('\n') : '(ninguno)');
console.log('\n=== FALLOS ===');
console.log(fails.length ? fails.join('\n') : '(ninguno)');
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
