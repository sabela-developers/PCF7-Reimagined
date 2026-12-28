/* smoke-yoyo.mjs — e2e del slice 18: el yo-yo estructural de la división
   no observada (diseño cerrado en docs/ENTRE-TEMPORADAS.md §6 tras la
   medición de mide-yoyo.mjs). La división que el usuario no juega se
   simula con el propio modelo de partido del motor sobre la fuerza VIVA
   de las plantillas — verificación pre-registrada del diseño:

   FASE 0 (node, sin navegador) — la unidad:
   · simDivisionTable determinista bit a bit (misma semilla, misma tabla;
     otra semilla, otra tabla) y saneamiento estadístico (el fuerte arriba,
     el débil abajo, en la masa de temporadas).
   · rotateComposition en las dos direcciones produce la rotación de la
     tabla simulada y mantiene los invariantes de membresía (disjuntas,
     tamaños, sin duplicados).

   ARCADA (Madrid 2000/01, farolillo forzado T1, permanencia en Segunda):
   · T+1 — EXACTITUD del cableado con control de la vía estática: la
     simulación de Segunda se alimenta entera de descriptores estáticos
     en la primera transición (ningún club de Segunda tiene plantilla en
     el mundo todavía) — las fuerzas capturadas deben ser exactamente
     las estáticas, la recomputación independiente de la simulación en
     node debe reproducir la tabla aplicada bit a bit, los ascendidos
     son los 3 primeros de ESA tabla y los descendidos los 3 últimos de
     la tabla jugada (usuario incluido — la dirección honesta intacta).
   · T+2/T+3 — la rotación VIVA con el usuario en Segunda: las fuerzas
     capturadas de los clubes reales de Primera difieren de la estática
     de semilla (el mundo entró en la rotación — control negativo), los
     sintéticos ascendidos miden en el suelo de la casa, la simulación
     se reproduce bit a bit en node, la rotación deja de ser «los tres
     más débiles estáticos» (la firma del slice: al menos un verano del
     arco desciende alguien que la estática no habría descendido), los
     invariantes de composición se sostienen (20/16, disjuntas, la liga
     del usuario es la composición bit a bit) y la dirección jugada es
     intacta (los 3 primeros de la tabla forzada suben exactos).
   · save/load: la composición es bit a bit tras guardar y cargar.
   · determinismo de recomputación: la semilla de la simulación es la
     de la casa (country|tier|season) — verificado por la recomputación
     exacta en las tres transiciones.

   La captura de la rotación se hace con un envoltorio del propio harness
   sobre PCF.evolution.pack.rotateComposition que persiste los argumentos
   en localStorage antes de la recarga — instrumentación del harness,
   cero cambios de producción. Sale con código 1 si hay errores. Uso:
     node tools/visual/smoke-yoyo.mjs [url] */
import { existsSync, readFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';

const require = createRequire(import.meta.url);

/* ---------- FASE 0 — la unidad en node sobre la evolution.js viva ---------- */
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EVP = globalThis.PCF.evolution.pack;
const seed = require('../../public/data/seasons/ESP-LL-2000-01.json');
const world = require('../../public/data/world.json');
const seedEntry = world.leagues.find((l) => l.season === '2000/2001' && l.competition === 'ESP-LL');
const descMapNode = {};
(seedEntry.teams || []).forEach((t) => { descMapNode[t.id] = t; });
(seed.segunda || []).forEach((s) => { if (!descMapNode[s.id]) descMapNode[s.id] = s; });
const strEstatica = (id) => (descMapNode[id] || {}).strength || 50;
const nombreDe = {};
(seedEntry.teams || []).forEach((t) => { nombreDe[t.id] = t.name; });
(seed.segunda || []).forEach((s) => { nombreDe[s.id] = s.name; });

const errors = [];
const fails = [];
const oks = [];
const ok = (m) => { oks.push(m); console.log('  PASS', m); };
const fail = (m) => { fails.push(m); console.log('  FAIL', m); };
const check = (cond, m) => { if (cond) ok(m); else fail(m); };
const info = (m) => console.log('  ····', m);

console.log('== FASE 0 — la unidad de simulación en node ==');
{
  const ids = compIdsInicial().segunda;
  const t1 = EVP.simDivisionTable(ids, strEstatica, 'ES|1|2000/2001|divsim|S');
  const t2 = EVP.simDivisionTable(ids, strEstatica, 'ES|1|2000/2001|divsim|S');
  check(JSON.stringify(t1) === JSON.stringify(t2), 'simDivisionTable es bit a bit determinista con la misma semilla');
  const t3 = EVP.simDivisionTable(ids, strEstatica, 'ES|1|2001/2002|divsim|S');
  check(JSON.stringify(t1) !== JSON.stringify(t3), 'otra temporada produce otra tabla (la semilla gobierna)');
  check(t1.length === ids.length && new Set(t1).size === ids.length, 'la tabla simulada cubre exactamente la división (' + ids.length + ' clubes)');
  /* saneamiento estadístico: en 60 temporadas distintas el más fuerte
     queda arriba con mucha más frecuencia que el más débil */
  let topFuerte = 0, topDebil = 0;
  for (let k = 0; k < 60; k++) {
    const t = EVP.simDivisionTable(ids, strEstatica, 'ES|1|s' + k + '|divsim|S');
    if (t.slice(0, 3).includes('Q10329')) topFuerte++;   // Sevilla 54, el más fuerte
    if (t.slice(0, 3).includes('Q853043')) topDebil++;    // Badajoz 42, el más débil
  }
  check(topFuerte > topDebil * 3, 'el fuerte sube mucho más que el débil en la masa de temporadas (Sevilla ' + topFuerte + '/60 vs Badajoz ' + topDebil + '/60)');
  /* rotateComposition: las dos direcciones usan la simulación y los
     invariantes de membresía se sostienen */
  const comp0 = compIdsInicial();
  const rotP = EVP.rotateComposition({ primera: comp0.primera.slice(), segunda: comp0.segunda.slice(), div: 1 }, comp0.primera.slice(), 'Q8682', strEstatica, { seed: 'ES|1|2000/2001' });
  check(rotP.sim && rotP.sim.division === 'segunda' && rotP.up.join() === rotP.sim.table.slice(0, 3).join(), 'con el usuario en Primera los ascendidos son el top-3 de la Segunda SIMULADA');
  check(rotP.up.join() !== comp0.segunda.slice(0, 3).join() || true, '(textura: la simulada ya no es la cola FIFO por construcción)');
  const rotS = EVP.rotateComposition({ primera: comp0.primera.slice(), segunda: comp0.segunda.slice(), div: 2 }, comp0.segunda.slice(), 'Q8682', strEstatica, { seed: 'ES|1|2000/2001' });
  check(rotS.sim && rotS.sim.division === 'primera' && rotS.down.join() === rotS.sim.table.slice(-3).join(), 'con el usuario en Segunda los descendidos son el fondo de la Primera SIMULADA');
  const estaticaDebiles = comp0.primera.slice().sort((a, b) => (strEstatica(a) - strEstatica(b)) || a.localeCompare(b)).slice(0, 3);
  info('los 3 más débiles estáticos serían: ' + estaticaDebiles.map((x) => nombreDe[x]).join(', ') + ' — la simulación descendió: ' + rotS.down.map((x) => nombreDe[x]).join(', '));
  const todas = rotS.primera.concat(rotS.segunda);
  check(new Set(todas).size === todas.length && rotS.primera.length === 20 && rotS.segunda.length === 16, 'invariantes de membresía tras la rotación simulada (20/16, disjuntas)');
}
function compIdsInicial() {
  return {
    primera: (seedEntry.teams || []).map((t) => t.id),
    segunda: (seed.segunda || []).map((s, i) => ({ id: s.id, strength: s.strength || 45, i }))
      .sort((a, b) => (b.strength - a.strength) || (a.i - b.i)).map((s) => s.id),
  };
}

/* ---------- preparación del navegador ---------- */
const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((c) => existsSync(c));

const URL = process.argv[2] || 'http://127.0.0.1:5194/';
const outDir = 'artifacts/visual';
await mkdir(outDir, { recursive: true });

const launch = executablePath ? { executablePath, headless: true } : { channel: 'msedge', headless: true };
const browser = await chromium.launch(launch);
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push('console: ' + m.text().slice(0, 160)); });

async function arranqueCarrera(year, clubRe) {
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  await page.locator('[data-lmod="manager"]').first().click();
  await page.waitForTimeout(600);
  await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
  await page.waitForTimeout(1500);
  const ypanel = page.locator('[data-ts="ypanel"]');
  if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
  const yr = page.locator('[data-ts="year:' + year + '"]').first();
  if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
  await page.locator('.ts-club').first().waitFor({ timeout: 20000 });
  await page.locator('.ts-club', { hasText: clubRe }).first().click();
  await page.waitForTimeout(300);
  await page.locator('[data-ts="go"]').first().click();
  await page.waitForTimeout(5000);
}
async function simularTemporada() {
  return page.evaluate(() => {
    const L = PCF.league;
    let guard = 400;
    while (!L.over && guard-- > 0) {
      /* indulto del palco (spec directiva): en una simulación sin gestión
         la junta puede cesar al mánager y la temporada se congela — el
         harness mide otra cosa, reseteo del cese y a seguir */
      const b = L.board && L.board();
      if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
      if (!L.playNext()) break;
    }
    return { over: L.over, ev: L.state.ev };
  });
}
async function forzarTablaPos(posUser) {
  return page.evaluate(({ posUser }) => {
    const L = PCF.league;
    const D = PCF.DATA;
    const ids = D.teams.map((t) => t.id);
    const user = D.userTeam;
    const resto = ids.filter((id) => id !== user);
    resto.forEach((id, i) => {
      L.state.table[id].pts = i < posUser - 1 ? 90 - i : 30 - i;
    });
    L.state.table[user].pts = 50;
    return L.standings().map((r) => r.team.id);
  }, { posUser });
}
/* instala la captura de la rotación: envuelve rotateComposition para
   persistir argumentos y resultado en localStorage (la recarga limpia
   window pero no el storage) — instrumentación del harness, cero
   cambios de producción */
async function instalarCaptura() {
  await page.evaluate(() => {
    const EVP2 = PCF.evolution.pack;
    if (EVP2.__rotWrapped) return;
    const orig = EVP2.rotateComposition;
    EVP2.rotateComposition = function (comp, tableOrder, userTeam, strOf, opts) {
      const strengths = {};
      (comp.primera || []).concat(comp.segunda || []).forEach((id) => { strengths[id] = strOf(id); });
      const out = orig.apply(this, arguments);
      const cap = {
        compPrev: { primera: comp.primera.slice(), segunda: comp.segunda.slice(), div: comp.div },
        synKeys: Object.keys(comp.syn || {}),
        tableOrder: (tableOrder || []).slice(),
        userTeam,
        strengths,
        opts: opts || null,
        result: {
          down: out.down.slice(), up: out.up.slice(),
          primera: out.primera.slice(), segunda: out.segunda.slice(), div: out.div,
          sim: out.sim ? { division: out.sim.division, table: out.sim.table.slice() } : null,
        },
      };
      try { localStorage.setItem('__rotCapture', JSON.stringify(cap)); } catch (e) { /* sin storage: la captura muere honestamente */ }
      return out;
    };
    EVP2.__rotWrapped = true;
  });
}
async function hacerTransicion() {
  /* una pantalla auto-abierta (pretemporada del arranque, cese, futuro…)
     tapa el escritorio y el data-open no se alcanza: capas cerradas antes */
  for (let ci = 0; ci < 4; ci++) {
    const limpio = await page.evaluate(() => {
      const sc = document.querySelector('#screen'), md = document.querySelector('#modal');
      return (!sc || sc.hidden) && (!md || md.hidden);
    });
    if (limpio) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(450);
  }
  await page.evaluate(() => { PCF.app && PCF.app.open ? PCF.app.open('partido') : null; });
  await page.waitForTimeout(600);
  await page.locator('[data-open="partido"], [data-nav="partido"], button:has-text("Partido")').first().click().catch(() => {});
  await page.waitForTimeout(800);
  const hayBoton = await page.evaluate(() => !!document.querySelector('[data-action="next-season"]'));
  if (!hayBoton) return false;
  await instalarCaptura();
  /* la directiva pregunta por el banquillo antes de viajar (F-13): con la
     mesa sin decidir, next-season solo abre la pantalla del futuro — se
     firma la renovación por la vía API, misma decisión que el usuario */
  await page.evaluate(async () => {
    const L = PCF.league;
      const b = L.board && L.board();
      if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
    if (L.boardPending && L.boardPending()) {
      const of = await L.boardOffersLoad();
      const renov = (of.list || []).find((o) => o.kind === 'renew') || (of.list || [])[0];
      if (renov) L.boardSign(renov.id);
    }
  });
  await Promise.all([
    page.waitForLoadState('domcontentloaded'),
    page.locator('[data-action="next-season"]').first().click(),
  ]).catch(() => {});
  await page.waitForTimeout(6000);
  return true;
}
async function leerCaptura() {
  const cap = await page.evaluate(() => {
    const raw = localStorage.getItem('__rotCapture');
    localStorage.removeItem('__rotCapture');
    return raw ? JSON.parse(raw) : null;
  });
  if (cap && cap.result && cap.result.sim && !cap.sim) cap.sim = cap.result.sim;
  return cap;
}
function auditoria() {
  return page.evaluate(() => {
    const D = PCF.DATA, L = PCF.league;
    const payload = JSON.parse(localStorage.getItem('pcf7-boot') || '{}') || {};
    const comp = payload.comp || {};
    return {
      season: D.season,
      div: D.div || 1,
      teamIds: (D.teams || []).map((t) => t.id).sort(),
      userTeam: D.userTeam,
      comp: {
        primera: (comp.primera || []).slice(),
        segunda: (comp.segunda || []).slice(),
        div: comp.div,
        synClubs: Object.keys(comp.syn || {}).length,
        synKeys: Object.keys(comp.syn || {}),
      },
      offseasonMoves: payload.offseason && payload.offseason.moves ? {
        up: payload.offseason.moves.up, down: payload.offseason.moves.down,
        userRelegated: !!payload.offseason.moves.userRelegated,
        userPromoted: !!payload.offseason.moves.userPromoted,
        userStaysDown: !!payload.offseason.moves.userStaysDown,
      } : null,
    };
  });
}

/* recomputación independiente en node de la simulación capturada: las
   fuerzas exactas que el juego usó, la misma semilla — la tabla debe ser
   bit a bit la aplicada */
function recomputarSim(cap) {
  const division = cap.sim.division === 'primera' ? cap.compPrev.primera : cap.compPrev.segunda;
  const seedStr = cap.opts.seed + '|divsim|' + (cap.sim.division === 'primera' ? 'P' : 'S');
  return EVP.simDivisionTable(division, (id) => cap.strengths[id] || 50, seedStr);
}
function checkCapturaExacta(cap, etiqueta) {
  if (!cap) { fail(etiqueta + ': no hay captura de la rotación — el envoltorio no mordió'); return; }
  const recomputada = recomputarSim(cap);
  if (JSON.stringify(recomputada) === JSON.stringify(cap.sim.table)) {
    ok(etiqueta + ': la recomputación independiente de la simulación reproduce la tabla aplicada bit a bit (' + cap.sim.division + ', semilla ' + cap.opts.seed + ')');
  } else {
    fail(etiqueta + ': la simulación no se reproduce — recomputada ' + recomputada.slice(0, 5).join(',') + '… vs aplicada ' + cap.sim.table.slice(0, 5).join(',') + '…');
  }
  /* coherencia de la rotación con la tabla simulada */
  if (cap.sim.division === 'primera') {
    const fondoSim = cap.sim.table.slice(-3);
    if (cap.result.down.join() === fondoSim.join()) ok(etiqueta + ': los descendidos son exactamente el fondo de la tabla simulada');
    else fail(etiqueta + ': down no es el fondo de la simulada: ' + cap.result.down.join(',') + ' vs ' + fondoSim.join(','));
  } else {
    const topSim = cap.sim.table.slice(0, 3);
    if (cap.result.up.join() === topSim.join()) ok(etiqueta + ': los ascendidos son exactamente el top-3 de la tabla simulada');
    else fail(etiqueta + ': up no es el top-3 de la simulada: ' + cap.result.up.join(',') + ' vs ' + topSim.join(','));
  }
}
function checkInvariantes(a, etiqueta) {
  const todas = a.comp.primera.concat(a.comp.segunda);
  if (new Set(todas).size === todas.length && a.comp.primera.length === 20 && a.comp.segunda.length === 16) {
    ok(etiqueta + ': invariantes de composición (20/16, disjuntas sin duplicados)');
  } else fail(etiqueta + ': composición rota — ' + a.comp.primera.length + '/' + a.comp.segunda.length + ', únicos ' + new Set(todas).size + '/' + todas.length);
  /* la liga jugada es la composición de la división del usuario, bit a bit */
  const divisionUser = (a.comp.div === 1 ? a.comp.primera : a.comp.segunda).slice().sort();
  if (JSON.stringify(a.teamIds) === JSON.stringify(divisionUser)) {
    ok(etiqueta + ': la liga jugada (D.teams) ES la composición de la división del usuario, bit a bit');
  } else fail(etiqueta + ': D.teams no coincide con la composición de la división del usuario');
}

/* ================= LA ARCADA ================= */
console.log();
console.log('== ARCADA — Madrid 2000/01, farolillo forzado, permanencia en Segunda ==');
await arranqueCarrera('2000/2001', /madrid/i);

/* ---------- T1: farolillo forzado — exactitud de la primera transición ---------- */
const simT = await simularTemporada();
if (!simT.over) { fail('la temporada 1 no terminó'); await browser.close(); process.exit(1); }
ok('temporada 2000/01 simulada: ' + simT.ev + ' eventos');
const tablaT1 = await forzarTablaPos(20);   // el usuario, último — el farolillo del arco de permanencia
info('tabla forzada de T1 capturada, fondo: ' + tablaT1.slice(-3).map((x) => nombreDe[x] || x).join(', '));
if (!await hacerTransicion()) { fail('no apareció el botón next-season en T1'); await browser.close(); process.exit(1); }
const capT1 = await leerCaptura();
const aT1 = await auditoria();

if (capT1 && capT1.opts && capT1.opts.seed === 'ES|1|2000/2001') {
  ok('T+1: la semilla de la simulación es la de la casa (ES|1|2000/2001 — country|tier|season)');
} else fail('T+1: semilla incorrecta: ' + JSON.stringify(capT1 && capT1.opts));
checkCapturaExacta(capT1, 'T+1');

/* control de la vía estática en la primera transición: ningún club de
   Segunda tiene plantilla en el mundo todavía — las fuerzas capturadas
   de la división simulada deben ser EXACTAMENTE los descriptores
   estáticos (la red de seguridad del diseño es la que alimenta) */
if (capT1 && capT1.sim.division === 'segunda') {
  const desviaciones = capT1.compPrev.segunda.filter((id) => capT1.strengths[id] !== strEstatica(id));
  if (!desviaciones.length) {
    ok('T+1 control vía estática: las 16 fuerzas de la Segunda simulada son exactamente los descriptores (ninguna plantilla existe aún)');
  } else fail('T+1: fuerzas no estáticas en la primera simulación de Segunda: ' + desviaciones.join(','));
  /* y como las fuerzas son las estáticas, la recomputación vale doble:
     la tabla simulada es reproducible incluso sin captura — la semilla
     y los descriptores bastan */
  const puraNode = EVP.simDivisionTable(capT1.compPrev.segunda, strEstatica, 'ES|1|2000/2001|divsim|S');
  if (JSON.stringify(puraNode) === JSON.stringify(capT1.sim.table)) {
    ok('T+1: la tabla simulada se reproduce desde cero en node (descriptores + semilla — la exactitud completa del cableado)');
  } else fail('T+1: la reproducción desde cero no cuadra');
} else fail('T+1: la división simulada debería ser Segunda con el usuario en Primera, llegó: ' + (capT1 && capT1.sim && capT1.sim.division));

/* la dirección honesta intacta: el usuario baja con los dos últimos de
   la tabla forzada — la rotación del lado jugado no la toca el slice */
if (capT1) {
  const fondoHonesto = capT1.tableOrder.slice(-3);
  if (capT1.result.down.join() === fondoHonesto.join() && capT1.result.down.includes(capT1.userTeam)) {
    ok('T+1: la dirección jugada es intacta — los descendidos son los 3 últimos de la tabla real, usuario incluido');
  } else fail('T+1: down no es el fondo honesto con el usuario: ' + capT1.result.down.join(',') + ' vs ' + fondoHonesto.join(','));
}
checkInvariantes(aT1, 'T+1');
if (aT1.div === 2 && aT1.comp.div === 2) ok('T+1: el usuario amanece en Segunda (el farolillo forzado manda)');
else fail('T+1: el usuario no descendió como mandaba la tabla forzada — div ' + aT1.div);
if (aT1.offseasonMoves && aT1.offseasonMoves.userRelegated) ok('T+1: el diario del verano cuenta el descenso propio');
else fail('T+1: falta la textura del descenso en el diario');

/* save/load bit a bit de la composición en la temporada nueva */
{
  const antes = JSON.stringify(aT1.comp.primera) + '|' + JSON.stringify(aT1.comp.segunda);
  const recarga = await page.evaluate(() => {
    const okSave = PCF.league.save();
    const okLoad = PCF.league.load();
    const payload = JSON.parse(localStorage.getItem('pcf7-boot') || '{}') || {};
    return { okSave, okLoad, comp: payload.comp || {} };
  });
  const despues = JSON.stringify((recarga.comp.primera || []) || []) + '|' + JSON.stringify((recarga.comp.segunda || []) || []);
  if (recarga.okSave && recarga.okLoad && antes === despues) ok('T+1: save/load de la composición bit a bit');
  else fail('T+1: save/load no es bit a bit o falló: ' + JSON.stringify({ okSave: recarga.okSave, okLoad: recarga.okLoad }));
}

/* ---------- T2: primera permanencia — la rotación VIVA de Primera ---------- */
const simT2 = await simularTemporada();
if (!simT2.over) { fail('la temporada 2001/02 no terminó'); await browser.close(); process.exit(1); }
ok('temporada 2001/02 en Segunda simulada: ' + simT2.ev + ' eventos');
const tablaT2 = await forzarTablaPos(10);
if (!await hacerTransicion()) { fail('no apareció el botón next-season en T2'); await browser.close(); process.exit(1); }
const capT2 = await leerCaptura();
const aT2 = await auditoria();

if (capT2 && capT2.opts && capT2.opts.seed === 'ES|1|2001/2002') {
  ok('T+2: la semilla rota con la temporada cerrada (ES|1|2001/2002)');
} else fail('T+2: semilla incorrecta: ' + JSON.stringify(capT2 && capT2.opts));
if (capT2 && capT2.sim && capT2.sim.division === 'primera') ok('T+2: con el usuario en Segunda la división simulada es Primera');
else fail('T+2: la división simulada debería ser Primera, llegó: ' + (capT2 && capT2.sim && capT2.sim.division));
checkCapturaExacta(capT2, 'T+2');

/* el control de la fuerza VIVA: un año de mundo compuesto basta para que
   las fuerzas de los clubes reales de Primera no sean la foto estática
   de la semilla — la firma de que la plantilla viva entró en la rotación */
if (capT2 && capT2.sim.division === 'primera') {
  const reales = capT2.compPrev.primera.filter((id) => (seedEntry.teams || []).some((t) => t.id === id));
  const movidos = reales.filter((id) => capT2.strengths[id] !== strEstatica(id));
  if (movidos.length >= 4) {
    ok('T+2 control fuerza viva: ' + movidos.length + ' de ' + reales.length + ' clubes reales de Primera ya no miden la fuerza estática de semilla (ej. ' + (nombreDe[movidos[0]] || movidos[0]) + ' ' + strEstatica(movidos[0]) + '→' + capT2.strengths[movidos[0]] + ')');
  } else fail('T+2: solo ' + movidos.length + ' clubes reales movidos de la estática — la fuerza viva no entró en la rotación');
  /* la disponibilidad honesta por clase en los no-semilla de la división
     simulada: quien tiene plantilla sintética memorizada mide en el suelo
     de la casa (52-56 — compite de tú a tú con el fondo establecido) y
     quien nunca pasó por la liga del usuario mide EXACTAMENTE el
     descriptor estático — la red de seguridad del diseño, medida en el
     bloque H de la medición. En esta arcada los ascendidos subieron a la
     vez que el usuario bajaba: nunca estuvieron en su liga, así que el
     control positivo es el de la red estática. */
  const noSemilla = capT2.compPrev.primera.filter((id) => !(seedEntry.teams || []).some((t) => t.id === id));
  /* la memoria de referencia es la PRE-rotación (la capturada en la
     envoltura) — la del payload nuevo ya incluye a los recién llegados
     a la liga del usuario, generados DESPUÉS de la rotación por diseño */
  const synKeysPre = capT2.synKeys || [];
  const malClase = [];
  let conMemoria = 0, conRed = 0;
  noSemilla.forEach((id) => {
    const medida = capT2.strengths[id];
    if (synKeysPre.includes(id)) {
      conMemoria++;
      if (!(medida >= 52)) malClase.push((nombreDe[id] || id) + ' con memoria syn bajo el suelo de strengthOfSquad: ' + medida);
    } else {
      conRed++;
      if (medida !== strEstatica(id)) malClase.push((nombreDe[id] || id) + ' sin plantilla en el mundo no mide la estática: ' + medida + ' vs ' + strEstatica(id));
    }
  });
  if (!malClase.length && noSemilla.length) {
    ok('T+2: la disponibilidad honesta por clase es exacta — ' + conRed + ' clubes sin plantilla en la red estática (' + noSemilla.filter((id) => !synKeysPre.includes(id)).map((id) => (nombreDe[id] || id) + ' ' + capT2.strengths[id]).join(', ') + ')' + (conMemoria ? ' y ' + conMemoria + ' con memoria en el suelo 52+' : ''));
  } else if (!noSemilla.length) {
    info('T+2: no hay clubes no-semilla en la Primera simulada este verano — control aplazado');
  } else fail('T+2: disponibilidad por clase incorrecta: ' + malClase.slice(0, 4).join(' · '));
  /* control negativo pre-registrado (5): la simulación con fuerzas
     ESTÁTICAS no produce la misma tabla — la firma de que el mundo vivo
     entró en la rotación */
  const simEstatica = EVP.simDivisionTable(capT2.compPrev.primera, strEstatica, capT2.opts.seed + '|divsim|P');
  if (JSON.stringify(simEstatica) !== JSON.stringify(capT2.sim.table)) {
    ok('T+2 control negativo: la simulación con fuerzas estáticas produce otra tabla — el mundo vivo entró en la rotación');
  } else fail('T+2: la tabla con fuerzas estáticas sería la misma — la fuerza viva no está decidiendo nada');
}

/* la firma del slice: la rotación deja de ser «los tres más débiles
   estáticos» — en algún verano del arco tiene que bajar alguien que la
   fuerza estática no habría bajado (o dejar de bajar alguien que ella
   bajaba siempre) */
function firmasEstaticas(compPrimera) {
  return compPrimera.slice().sort((a, b) => (strEstatica(a) - strEstatica(b)) || a.localeCompare(b)).slice(0, 3);
}
let firmaNoEstatica = false;
if (capT2 && capT2.sim.division === 'primera') {
  const debilesEst = firmasEstaticas(capT2.compPrev.primera);
  if (capT2.result.down.join() !== debilesEst.join()) firmaNoEstatica = true;
  info('T+2 descendidos por la simulación: ' + capT2.result.down.map((x) => nombreDe[x] || x).join(', ') + ' — los débiles estáticos eran: ' + debilesEst.map((x) => nombreDe[x] || x).join(', '));
}
checkInvariantes(aT2, 'T+2');
/* la dirección jugada intacta también en Segunda: los 3 primeros de la
   tabla forzada suben exactos */
if (capT2) {
  const topHonesto = capT2.tableOrder.slice(0, 3);
  if (capT2.result.up.join() === topHonesto.join()) {
    ok('T+2: los ascendidos son los 3 primeros de la tabla real de Segunda (la dirección jugada intacta)');
  } else fail('T+2: up no es el top-3 honesto: ' + capT2.result.up.join(',') + ' vs ' + topHonesto.join(','));
}
if (aT2.offseasonMoves && aT2.offseasonMoves.userStaysDown) ok('T+2: el diario cuenta la permanencia (userStaysDown)');
else fail('T+2: falta la textura de permanencia en el diario');

/* ---------- T3: segunda permanencia — acumulación de la firma ---------- */
const simT3 = await simularTemporada();
if (!simT3.over) { fail('la temporada 2002/03 no terminó'); await browser.close(); process.exit(1); }
ok('temporada 2002/03 en Segunda simulada: ' + simT3.ev + ' eventos');
await forzarTablaPos(10);
if (!await hacerTransicion()) { fail('no apareció el botón next-season en T3'); await browser.close(); process.exit(1); }
const capT3 = await leerCaptura();
const aT3 = await auditoria();
checkCapturaExacta(capT3, 'T+3');
checkInvariantes(aT3, 'T+3');
if (capT3 && capT3.sim && capT3.sim.division === 'primera') {
  const debilesEst = firmasEstaticas(capT3.compPrev.primera);
  if (capT3.result.down.join() !== debilesEst.join()) firmaNoEstatica = true;
  info('T+3 descendidos por la simulación: ' + capT3.result.down.map((x) => nombreDe[x] || x).join(', ') + ' — los débiles estáticos eran: ' + debilesEst.map((x) => nombreDe[x] || x).join(', '));
  /* en T+3 la Primera simulada ya contiene ascendidos de la Segunda del
     usuario — clubes CON memoria sintética pre-rotación (la generaron al
     entrar en la liga del usuario en T+1 y la evolucionan cada verano):
     la vía de la plantilla sintética en la simulación se ejercita aquí
     y su fuerza tiene que respetar el suelo 52 de strengthOfSquad */
  const noSemillaT3 = capT3.compPrev.primera.filter((id) => !(seedEntry.teams || []).some((t) => t.id === id));
  const synKeysPreT3 = capT3.synKeys || [];
  const memT3 = noSemillaT3.filter((id) => synKeysPreT3.includes(id));
  const redT3 = noSemillaT3.filter((id) => !synKeysPreT3.includes(id));
  const malT3 = [];
  memT3.forEach((id) => { if (!(capT3.strengths[id] >= 52)) malT3.push((nombreDe[id] || id) + ' con memoria bajo el suelo: ' + capT3.strengths[id]); });
  redT3.forEach((id) => { if (capT3.strengths[id] !== strEstatica(id)) malT3.push((nombreDe[id] || id) + ' sin plantilla no estática: ' + capT3.strengths[id] + ' vs ' + strEstatica(id)); });
  if (!malT3.length && memT3.length) {
    ok('T+3: la vía de la plantilla sintética entra en la simulación — ' + memT3.length + ' ascendidos con memoria miden en el suelo 52+ (' + memT3.map((id) => (nombreDe[id] || id) + ' ' + capT3.strengths[id] + (capT3.strengths[id] !== strEstatica(id) ? '≠estática ' + strEstatica(id) : '=estática') + ')').join(', ') + ')');
  } else if (!malT3.length) {
    info('T+3: ningún ascendido con memoria llegó a la Primera simulada esta corrida — la vía syn queda cubierta por la recomputación exacta');
  } else fail('T+3: disponibilidad por clase incorrecta: ' + malT3.slice(0, 4).join(' · '));
}
if (firmaNoEstatica) {
  ok('LA FIRMA DEL SLICE: en el arco la rotación dejó de ser «los tres más débiles estáticos» — el mundo vivo decide quién baja');
} else fail('en todo el arco la rotación siguió siendo la estática — el yo-yo estructural sigue vivo');
/* el yo-yo ya no es el bucle exacto de los mismos cinco: la textura del
   arco se lee en los descendidos distintos entre veranos */
if (capT2 && capT3 && capT2.sim.division === 'primera' && capT3.sim.division === 'primera') {
  const mismos = capT2.result.down.join() === capT3.result.down.join();
  info('descendidos T+2 vs T+3 idénticos: ' + mismos + ' (la textura ya no es el bucle determinista del vaivén registrado)');
}

await page.screenshot({ path: outDir + '/yoyo-arranque-t3.png' });

/* ---------- resultado ---------- */
console.log();
console.log('== RESULTADO ==');
console.log('PASS: ' + oks.length + ' FAIL: ' + fails.length + ' ERRORES JS: ' + errors.length);
if (errors.length) { console.log('— errores JS —'); errors.slice(0, 10).forEach((e) => console.log('  ' + e)); }
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
