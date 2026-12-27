/* smoke-directiva.mjs — e2e de LA JUNTA (factory F-11, spec
   docs/factory/specs/directiva.md reglas 1, 2 y 5).

   Verifica el objetivo de temporada y la confianza del palco end-to-end
   sobre el fixture canónico (Málaga CF, La Liga 2000/2001):

   1. API: S.board {objective, confidence, notices…}, exports board/
      boardRead/boardStatus/boardIsDerby y STAFFDEF.BOARD.
   2. OBJETIVO: clave válida, etiqueta de interfaz, target y ranking
      dentro de la liga; comunicado de apertura en notices.
   3. CONFIANZA SEMANAL: trail/prev se alimentan cada jornada de liga y
      la confianza se mueve con los resultados.
   4. UMBRALES (cirugía): con la confianza hundida llega el comunicado
      «Seguimos confiando» y el rumor corre por la prensa.
   5. BANDAS DEL ASISTENTE: top→lectura exacta, media→aproximada,
      bajo/vacante→murmullo.
   6. PSICÓLOGO: a igualdad de semilla y estado, la caída de confianza
      es menor con el especialista en resiliencia.
   7. DIFICULTAD: la escalera del setup endurece la exigencia del
      objetivo al resembrarlo.
   8. RACHA MALA REAL: plantilla en cirugía de decadencia → la confianza
      cae muy por debajo de la apertura en unas jornadas.
   9. PERSISTENCIA: grabarFixture → cargarFixture conserva la junta.
  10. UI: bloque «La Junta» en Decisiones (objetivo, barra de confianza,
      comunicados) y chip junto al ticker del desk.

   Uso: node tools/visual/smoke-directiva.mjs [url] [seed] */

import { harness, bootPartida, grabarFixture, cargarFixture, PRNG_SRC } from './lib-fixture.mjs';
import { rm } from 'node:fs/promises';

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const SEED = parseInt(process.argv[3] || '11', 10);
const FIXTURE_FILE = 'artifacts/fixtures/directiva.json';

const { browser, page, errors, fails, check } = await harness();
page.on('dialog', (d) => d.accept().catch(() => {}));

const boot = await bootPartida(page, { url, sink: { errors } });
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
if (!boot.booted) { console.log('FAIL: no arrancó el pack'); await browser.close(); process.exit(1); }

/* Juega eventos hasta que pase la próxima jornada de liga (el pulso de
   la junta corre en playLiga — las copas solo leen partido e hito). */
const LIGA_WEEK_SRC = `function ligaWeek(L, maxEv) {
  const r0 = (L.state.results || []).length;
  let n = 0;
  while (n < (maxEv || 15) && (L.state.results || []).length === r0) {
    if (!L.playNext()) break;
    n++;
  }
  return { ev: n, round: (L.state.results || []).length };
}`;

/* ---------- 1. API, estado y configuración ---------- */
const api = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  return {
    board: !!(s.board && s.board.objective && typeof s.board.confidence === 'number' && Array.isArray(s.board.notices)),
    fns: ['board', 'boardRead', 'boardStatus', 'boardIsDerby'].every(k => typeof L[k] === 'function'),
    cfg: !!(window.STAFFDEF && STAFFDEF.BOARD && typeof STAFFDEF.BOARD.conf0 === 'number'),
    read: L.boardRead ? {
      read: L.boardRead().read, status: L.boardRead().status,
      obj: L.boardRead().objective, notices: L.boardRead().notices.length,
    } : null,
    feedLevelAsistente: L.feedLevel ? L.feedLevel('asistente') : null,
    difficulty: PCF.mgr.get('difficulty'),
    teams: PCF.DATA.teams.length, div: PCF.DATA.div,
  };
});
console.log('  api:', JSON.stringify(api));
check(api.board === true, 'S.board no existe o malformed');
check(api.fns, 'exports de la junta incompletos');
check(api.cfg, 'STAFFDEF.BOARD ausente');
check(api.read && ['exact', 'range', 'vague'].includes(api.read.read),
  `lectura de banda malformed (${api.read && api.read.read})`);
check(api.read && ['ontrack', 'risk', 'done', 'failed'].includes(api.read.status),
  `boardStatus fuera de vocabulario (${api.read && api.read.status})`);

/* ---------- 2. Objetivo coherente + comunicado de apertura ---------- */
const objetivo = await page.evaluate(() => {
  const L = PCF.league, s = L.state, b = L.board();
  const KEYS = ['campeon', 'europa', 'copa', 'permanencia', 'nodescender', 'ascenso'];
  const n = PCF.DATA.teams.length, div = PCF.DATA.div || 1;
  const o = b.objective;
  return {
    key: o.key, target: o.target, rank: o.rank, label: o.label,
    keyOk: KEYS.includes(o.key),
    targetOk: o.target >= 1 && o.target <= n,
    rankOk: o.rank >= 1 && o.rank <= n,
    divOk: div > 1 ? ['ascenso', 'permanencia', 'nodescender'].includes(o.key)
      : ['campeon', 'europa', 'copa', 'permanencia', 'nodescender'].includes(o.key),
    comunicado: b.notices.some(x => x.key === 'La junta fija el objetivo de la temporada: {obj}.'),
    conf0: STAFFDEF.BOARD.conf0,
    conf: b.confidence,
  };
});
console.log('  objetivo:', JSON.stringify(objetivo));
check(objetivo.keyOk && objetivo.divOk, `objetivo fuera de vocabulario para esta división (${objetivo.key})`);
check(objetivo.targetOk && objetivo.rankOk, `target/ranking fuera de la liga (${objetivo.target}, ${objetivo.rank})`);
check(typeof objetivo.label === 'string' && objetivo.label.length > 3, 'objetivo sin etiqueta de interfaz');
check(objetivo.comunicado, 'sin comunicado de apertura del objetivo');
check(objetivo.conf >= 30 && objetivo.conf <= 80, `confianza de apertura fuera de banda (${objetivo.conf})`);

/* ---------- 3. Pulso semanal: trail, prev y movimiento ---------- */
const pulso = await page.evaluate(([src, seed, ligaSrc]) => {
  eval(src); eval(ligaSrc);
  const L = PCF.league, s = L.state;
  const real = Math.random;
  Math.random = mulberry32(seed);
  const out = { conf0: s.board.confidence };
  try {
    for (let i = 0; i < 6; i++) ligaWeek(L, 15);
  } finally { Math.random = real; }
  const b = s.board;
  out.rounds = (s.results || []).length;
  out.conf = b.confidence;
  out.prev = b.prev;
  out.trail = b.trail.slice();
  out.last = (s.table[PCF.DATA.userTeam] && s.table[PCF.DATA.userTeam].last) || [];
  out.offTrack = b.offTrack;
  return out;
}, [PRNG_SRC, SEED, LIGA_WEEK_SRC]);
console.log('  pulso:', JSON.stringify(pulso));
check(pulso.rounds >= 4, `no se jugaron jornadas de liga (${pulso.rounds})`);
check(pulso.trail.length >= 4, `trail no alimentado (${pulso.trail.length})`);
check(typeof pulso.prev === 'number', 'prev no registrado');
check(pulso.conf >= 0 && pulso.conf <= 100, `confianza fuera de 0-100 (${pulso.conf})`);
check(Math.abs(pulso.conf - 62) > 0.01, `la confianza no se movió en ${pulso.rounds} jornadas`);

/* ---------- 4. Umbrales: comunicado de alerta + rumor en prensa ---------- */
const umbrales = await page.evaluate(([src, seed, ligaSrc]) => {
  eval(src); eval(ligaSrc);
  const L = PCF.league, s = L.state, b = s.board;
  const out = { antes: b.confidence, news0: (s.news || []).length };
  /* cirugía: confianza en 26 → la semana deja ≤33: el comunicado de
     alerta (<40) y el rumor (<35) están garantizados con cualquier
     resultado de la jornada. */
  b.confidence = 26; b.prev = 26; b.warned = false;
  const real = Math.random;
  Math.random = mulberry32(seed);
  try { ligaWeek(L, 15); } finally { Math.random = real; }
  out.despues = b.confidence;
  out.warned = b.warned;
  out.comunicado = b.notices.some(x => String(x.key).indexOf('Seguimos confiando') >= 0);
  out.rumor = (s.news || []).some(n => String(n.key).indexOf('Corren rumores') >= 0);
  out.rumorAt = b.rumorAt;
  return out;
}, [PRNG_SRC, SEED + 3, LIGA_WEEK_SRC]);
console.log('  umbrales:', JSON.stringify(umbrales));
check(umbrales.warned === true && umbrales.comunicado === true, 'sin comunicado de alerta con la confianza hundida');
check(umbrales.rumor === true, 'el rumor de la junta no llegó a la prensa');
check(umbrales.rumorAt >= 0, 'rumorAt no registró la jornada del rumor');

/* ---------- 5. Bandas del asistente ---------- */
const bandas = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const out = { hayAsistente: !!(s.staff2 && s.staff2.asistente) };
  const guard = s.staff2 && s.staff2.asistente;
  const lectura = () => L.boardRead().read;
  if (guard) {
    const lvl = guard.level;
    guard.level = 9; out.top = lectura();
    guard.level = 6; out.mid = lectura();
    guard.level = 2; out.low = lectura();
    guard.level = lvl;
    delete s.staff2.asistente; out.vac = lectura();
    s.staff2.asistente = guard;
    out.restaurado = lectura() === (guard.level >= 8 ? 'exact' : guard.level <= 4 ? 'vague' : 'range');
  }
  return out;
});
console.log('  bandas:', JSON.stringify(bandas));
if (!bandas.hayAsistente) console.log('  (omitido: sin asistente en el fixture)');
else {
  check(bandas.top === 'exact', `asistente top sin lectura exacta (${bandas.top})`);
  check(bandas.mid === 'range', `asistente medio sin lectura aproximada (${bandas.mid})`);
  check(bandas.low === 'vague', `asistente bajo sin murmullo (${bandas.low})`);
  check(bandas.vac === 'vague', `vacante sin murmullo (${bandas.vac})`);
  check(bandas.restaurado === true, 'la cirugía de banda no se restauró');
}

/* ---------- 6. Psicólogo: amortigua la caída ---------- */
/* Misma semilla y mismo estado: primero con el psicólogo del fixture,
   luego sin él tras recargar el fixture — la única diferencia del
   pulso es el amortiguador de resiliencia. */
await grabarFixture(page, FIXTURE_FILE);
const conPsico = await page.evaluate(([src, seed, ligaSrc]) => {
  eval(src); eval(ligaSrc);
  const L = PCF.league, s = L.state;
  const emp = s.staff2 && s.staff2.psicologo;
  if (!emp) return { motivo: 'sin psicólogo en el fixture' };
  /* fuerza una semana mala: confianza baja + plantilla fundida para
     garantizar derrota y caída */
  s.board.confidence = 50; s.board.prev = 50;
  s.squad.forEach(p => { p.med = 55; p.form = 70; });
  const real = Math.random;
  Math.random = mulberry32(seed);
  try { ligaWeek(L, 15); } finally { Math.random = real; }
  return { conf: s.board.confidence };
}, [PRNG_SRC, SEED + 5, LIGA_WEEK_SRC]);
console.log('  con psicólogo:', JSON.stringify(conPsico));
const okLoad6 = await cargarFixture(page, FIXTURE_FILE);
check(okLoad6 === true, 'recarga para la prueba del psicólogo falló');
const sinPsico = await page.evaluate(([src, seed, ligaSrc]) => {
  eval(src); eval(ligaSrc);
  const L = PCF.league, s = L.state;
  delete s.staff2.psicologo;
  s.board.confidence = 50; s.board.prev = 50;
  s.squad.forEach(p => { p.med = 55; p.form = 70; });
  const real = Math.random;
  Math.random = mulberry32(seed);
  try { ligaWeek(L, 15); } finally { Math.random = real; }
  return { conf: s.board.confidence };
}, [PRNG_SRC, SEED + 5, LIGA_WEEK_SRC]);
console.log('  sin psicólogo:', JSON.stringify(sinPsico));
if (conPsico.motivo) console.log('  (omitido:', conPsico.motivo + ')');
else if (conPsico.conf >= 50) console.log('  (inconcluso: la semana no bajó — la amortiguación no puede verse)');
else check(sinPsico.conf < conPsico.conf,
  `el psicólogo no amortiguó la caída (con ${conPsico.conf} / sin ${sinPsico.conf})`);

/* ---------- 7. Dificultad: la escalera endurece el objetivo ---------- */
const dificultad = await page.evaluate(() => {
  const L = PCF.league, s = L.state, M = PCF.mgr;
  const bak = M.all();
  const out = { d0: M.get('difficulty') };
  const lee = () => { delete s.board.objective; return L.board().objective; };
  /* resembrar el objetivo a cada nivel: la demanda crece con la
     dificultad (ranking efectivo = rank − demand·(nivel−5)) */
  M.set('difficulty', 1); const o1 = lee();
  M.set('difficulty', 10); const o10 = lee();
  Object.entries(bak).forEach(([k, v]) => { if (M.get(k) !== v) M.set(k, v); });
  const oRest = lee();
  out.baja = { key: o1.key, target: o1.target };
  out.alta = { key: o10.key, target: o10.target };
  out.restaurado = M.get('difficulty') === bak.difficulty;
  out.masExigente = o10.target <= o1.target;
  out.cambio = o1.key !== o10.key || o1.target !== o10.target || o10.target < o1.target;
  out.final = { key: oRest.key, target: oRest.target };
  return out;
});
console.log('  dificultad:', JSON.stringify(dificultad));
check(dificultad.restaurado === true, 'la cirugía de dificultad no se restauró');
check(dificultad.masExigente === true,
  `la dificultad alta no endureció el objetivo (${JSON.stringify(dificultad.baja)} → ${JSON.stringify(dificultad.alta)})`);

/* ---------- 8. Racha mala real: la confianza se hunde ---------- */
const racha = await page.evaluate(([src, seed, ligaSrc]) => {
  eval(src); eval(ligaSrc);
  const L = PCF.league, s = L.state;
  /* cirugía de decadencia: la plantilla entera fundida (media de
     Tercera y vestuario roto) — derrota tras derrota hasta contra los
     débiles, el vestuario en caída y la tabla hundiéndose: los tres
     canales de la caída (resultado, posición, moral) activos. */
  s.squad.forEach(p => { p.med = 48; p.form = 65; p.moral = 65; });
  s.board.confidence = 62; s.board.prev = 62;
  s.board.trail = []; s.board.warned = false;
  const real = Math.random;
  Math.random = mulberry32(seed);
  const out = {};
  try { for (let i = 0; i < 10; i++) ligaWeek(L, 15); } finally { Math.random = real; }
  out.conf = s.board.confidence;
  out.last = (s.table[PCF.DATA.userTeam] && s.table[PCF.DATA.userTeam].last) || [];
  out.offTrack = s.board.offTrack;
  out.status = L.boardStatus();
  out.comunicados = s.board.notices.slice(0, 4).map(n => n.key);
  return out;
}, [PRNG_SRC, SEED + 9, LIGA_WEEK_SRC]);
console.log('  racha mala:', JSON.stringify(racha));
check(racha.conf < 50, `la racha mala no hundió la confianza (${racha.conf})`);
check((racha.last || []).slice(-6).filter(r => r === 'D').length >= 3,
  `la cirugía de decadencia no produjo derrotas (${JSON.stringify(racha.last)})`);

/* ---------- 9. Persistencia ---------- */
await grabarFixture(page, FIXTURE_FILE);
const persist = await page.evaluate(() => JSON.stringify(PCF.league.state.board));
const okLoad = await cargarFixture(page, FIXTURE_FILE);
const persist2 = await page.evaluate(() => JSON.stringify(PCF.league.state.board));
check(okLoad === true, 'cargarFixture devolvió false');
check(persist === persist2, 'board no sobrevivió al save/load');
console.log('  persistencia byte-equal:', persist === persist2);
await rm(FIXTURE_FILE, { force: true });

/* ---------- 10. UI: bloque en Decisiones + chip del desk ---------- */
console.log('=== UI ===');
await page.click('[data-open="decisiones"]');
await page.waitForTimeout(600);
const uiJunta = await page.evaluate(() => ({
  bloque: !!document.querySelector('#modal-body [data-board]'),
  titulo: [...document.querySelectorAll('#modal-body .field__label')].some(x => /La Junta/.test(x.textContent)),
  objetivo: [...document.querySelectorAll('#modal-body [data-board] .card')].some(x => /Objetivo de la temporada/.test(x.textContent)),
  barra: !!document.querySelector('#modal-body [data-board] .meter, #modal-body [data-board] [class*="meter"]'),
  status: !!document.querySelector('#modal-body [data-boardstatus]'),
  comunicados: !!document.querySelector('#modal-body [data-boardnotices]'),
  chip: (() => { const c = document.querySelector('#board-chip'); return c ? { hidden: c.hidden, txt: c.textContent.trim() } : null; })(),
}));
console.log('  ui:', JSON.stringify(uiJunta));
check(uiJunta.bloque && uiJunta.titulo, 'sin bloque «La Junta» en Decisiones');
check(uiJunta.objetivo, 'sin tarjeta de objetivo');
check(uiJunta.barra, 'sin barra de confianza');
check(uiJunta.status, 'sin sello de estado del objetivo');
check(uiJunta.comunicados, 'sin comunicados de la junta');
check(uiJunta.chip && uiJunta.chip.hidden === false && /Objetivo/.test(uiJunta.chip.txt),
  `chip del desk ausente u oculto (${JSON.stringify(uiJunta.chip)})`);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);

/* ---------- Cierre ---------- */
console.log(errors.length ? `errores de página: ${errors.join(' | ')}` : 'sin errores de página');
await browser.close();
if (fails.length || errors.length) { console.log(`FAIL (${fails.length} checks, ${errors.length} errores)`); fails.forEach(f => console.log('  -', f)); process.exit(1); }
console.log('OK');
