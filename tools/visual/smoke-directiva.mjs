/* smoke-directiva.mjs — e2e de LA JUNTA (factory F-11 y F-12, spec
   docs/factory/specs/directiva.md reglas 1, 2, 3 y 5).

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

   F-12 — el cese (avisos → ultimátum → destitución, regla 3):
  11. API: exports boardCauses/boardCese/boardFired, campos
      ultimatum/fired/sackWarn en S.board y en boardRead, claves
      STAFFDEF.BOARD del cese.
  12. RENDIMIENTO e2e: confianza hundida + objetivo fuera → las semanas
      de liga reales terminan en el comunicado de cese y playNext
      queda bloqueado.
  13. ESCALONADO (pulso directo): comunicado «preocupada» una vez por
      episodio, aviso temprano del asistente por banda, ultimátum por
      números rojos y levantamiento al revertir.
  14. PLANTILLA: <16 disponibles fija el ultimátum más corto y el cese
      por pésima gestión bloquea la temporada.
  15. PERSISTENCIA del cese: fired sobrevive al save/load y la partida
      sigue bloqueada.
  16. UI del cese: línea de ultimátum en Decisiones, chip urgente,
      pantalla propia con comunicado + botón de nueva carrera y
      play-meta «Cesado».

   F-13 — el futuro del mánager (regla 4): la mesa de ofertas del
   verano, la renovación del club y el cambio de banquillo:
  17. API: exports boardOffers/boardOffersLoad/boardSign/boardDecided/
      boardPending, claves STAFFDEF.BOARD de ofertas y
      packboot.foreignClubs; mesa cerrada con la temporada viva.
  18. GENERACIÓN (cirugía de temporada cerrada): renovación con
      confianza sana, ofertas de la liga con objetivo/ficha/años,
      determinismo por carrera, sin renovación con confianza hundida y
      mezcla asíncrona de las llamadas extranjeras.
  19. FIRMA: boardSign fija la decisión, la doble firma se rechaza,
      comunicado/prensa y persistencia save/load de mesa+futuro.
  20. UI: SEGUIR → pantalla de fin → «Futuro del mánager» — rejilla de
      tarjetas, renovación marcada, sello de firmada y el botón de
      comenzar.
  21. CAMBIO DE CLUB e2e: firmar una oferta de la liga y comenzar lleva
      al banquillo nuevo en la temporada siguiente — carreraId reacuñado
      (rama nueva), caja fresca del club, historial conservado.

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
  /* F-12: la racha puede haber consumado el cese de forma orgánica —
     solo se informa (el arco se verifica determinista más abajo). */
  out.ultimatum = s.board.ultimatum;
  out.fired = s.board.fired;
  return out;
}, [PRNG_SRC, SEED + 9, LIGA_WEEK_SRC]);
console.log('  racha mala:', JSON.stringify(racha));
if (racha.fired || racha.ultimatum) console.log('  (la racha activó la máquina del cese:', JSON.stringify(racha.fired || racha.ultimatum) + ')');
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

/* ============================================================
   F-12 — el cese del mánager (regla 3 de la spec de directiva)
   ============================================================ */
console.log('=== F-12: el cese ===');

/* Cirugía de reseteo entre secciones: la máquina vuelve a un palco
   tranquilo sin tocar la temporada jugada. */
const RESET_CESE_SRC = `function resetCese(L) {
  const s = L.state, b = L.board();
  b.ultimatum = null; b.fired = null; b.sackWarn = {};
  b.confidence = 55; b.prev = 55; b.offTrack = 0;
  if (s.finance) s.finance.red = 0;
  (s.squad || []).forEach(p => { p.injured = 0; p.suspended = 0; });
}`;
await grabarFixture(page, FIXTURE_FILE);

/* ---------- 11. API del cese ---------- */
const apiCese = await page.evaluate(() => {
  const L = PCF.league, b = L.board();
  return {
    fns: ['boardCauses', 'boardCese', 'boardFired'].every(k => typeof L[k] === 'function'),
    cfg: ['fireConf', 'fireRed', 'fireSquad', 'warnMargin', 'warnWide', 'ultimWeeks', 'ultimSquad']
      .every(k => STAFFDEF.BOARD[k] != null),
    shape: 'ultimatum' in b && 'fired' in b && !!b.sackWarn && typeof b.sackWarn === 'object',
    read: (() => {
      const r = L.boardRead();
      return 'ultimatum' in r && 'fired' in r && typeof r.disponibles === 'number';
    })(),
  };
});
console.log('  api cese:', JSON.stringify(apiCese));
check(apiCese.fns, 'exports del cese incompletos');
check(apiCese.cfg, 'STAFFDEF.BOARD sin las claves del cese');
check(apiCese.shape, 'S.board sin ultimatum/fired/sackWarn');
check(apiCese.read, 'boardRead sin ultimatum/fired/disponibles');

/* ---------- 12. Rendimiento e2e: la temporada real destituye ----------
   Confianza hundida en cirugía con el objetivo ya fuera de alcance (la
   racha de la sección 8 dejó la tabla en barrena): cada jornada real de
   liga alimenta el pulso boardWeek → boardCese hasta el comunicado. */
const ceseRend = await page.evaluate(([src, seed, ligaSrc, resetSrc]) => {
  eval(src); eval(ligaSrc); eval(resetSrc);
  const L = PCF.league, s = L.state;
  resetCese(L);
  const real = Math.random;
  Math.random = mulberry32(seed);
  const out = { weeks: 0, status: L.boardStatus() };
  try {
    for (let i = 0; i < 10 && !s.board.fired; i++) {
      s.board.confidence = 12; s.board.prev = 12;
      ligaWeek(L, 15); out.weeks++;
    }
  } finally { Math.random = real; }
  const b = s.board;
  out.ultimatum = b.ultimatum ? { kind: b.ultimatum.kind, weeks: b.ultimatum.weeks } : null;
  out.fired = b.fired ? { ...b.fired } : null;
  out.fireNotice = b.notices.some(x => String(x.key).indexOf('cesar al mánager') >= 0);
  out.fireNews = (s.news || []).some(n => String(n.key).indexOf('destituye al mánager') >= 0);
  out.playBlocked = L.playNext() === null;
  out.objMiss = L.boardCauses().length ? L.boardCauses() : null;
  return out;
}, [PRNG_SRC, SEED + 21, LIGA_WEEK_SRC, RESET_CESE_SRC]);
console.log('  cese rendimiento:', JSON.stringify(ceseRend));
check(ceseRend.fired && ceseRend.fired.kind === 'rendimiento',
  `la racha con la confianza hundida no terminó en el cese (${JSON.stringify(ceseRend.fired || ceseRend.ultimatum)}, status ${ceseRend.status}, causas ${JSON.stringify(ceseRend.objMiss)})`);
check(ceseRend.fireNotice, 'sin comunicado oficial del cese en la junta');
check(ceseRend.fireNews, 'el cese no llegó a la prensa');
check(ceseRend.playBlocked, 'playNext siguió jugando con la carrera muerta');
await cargarFixture(page, FIXTURE_FILE);

/* ---------- 13. Escalonado: aviso, aviso del asistente, ultimátum,
   levantamiento al revertir (pulso directo de boardCese) ---------- */
const ceseEsc = await page.evaluate(([resetSrc]) => {
  eval(resetSrc);
  const L = PCF.league, s = L.state, b = L.board();
  resetCese(L);
  const out = { hayAsistente: !!(s.staff2 && s.staff2.asistente) };
  /* Zona justa de rendimiento sin causa todavía: el comunicado
     «preocupada» sale una sola vez por episodio. */
  b.confidence = 25; b.prev = 25; b.offTrack = 2;
  L.boardCese();
  out.warnRend = b.sackWarn.rendimiento === true;
  out.warnNotice = b.notices.some(x => String(x.key).indexOf('preocupada: el rumbo deportivo') >= 0);
  const nWarn = b.notices.length;
  L.boardCese();
  out.warnSinDuplicar = b.notices.length === nWarn;
  /* Zona amplia de la cuenta (rojos 2 < 3): solo el asistente con
     oficio avisa antes del martillo. */
  if (s.finance) s.finance.red = 2;
  L.boardCese();
  const feedsEco = () => L.deskFeed('asistente').filter(a => a.sig === 'cese:economico');
  out.feedEarly = out.hayAsistente ? feedsEco().some(a => a.urg === 'warn') : null;
  out.feedDedup = feedsEco().length <= 1;
  /* La causa consumada (4 semanas en rojo) fija el ultimátum con plazo
     y aviso en prensa. */
  if (s.finance) s.finance.red = 4;
  L.boardCese();
  out.ultim = b.ultimatum ? { kind: b.ultimatum.kind, weeks: b.ultimatum.weeks } : null;
  out.ultNotice = b.notices.some(x => String(x.key).indexOf('Ultimátum de la junta') >= 0);
  out.ultNews = (s.news || []).some(n => String(n.key).indexOf('fija un ultimátum') >= 0);
  /* Revertir la causa levanta el ultimátum con comunicado propio. */
  if (s.finance) s.finance.red = 0;
  L.boardCese();
  out.levantado = b.ultimatum === null;
  out.levantaNotice = b.notices.some(x => String(x.key).indexOf('levanta el ultimátum') >= 0);
  /* Si la causa retorna, la junta vuelve a apretar. */
  if (s.finance) s.finance.red = 4;
  L.boardCese();
  out.ultim2 = b.ultimatum ? b.ultimatum.kind : null;
  return out;
}, [RESET_CESE_SRC]);
console.log('  escalonado:', JSON.stringify(ceseEsc));
check(ceseEsc.warnRend && ceseEsc.warnNotice, 'sin comunicado «preocupada» en la zona justa de rendimiento');
check(ceseEsc.warnSinDuplicar, 'el comunicado «preocupada» se repitió dentro del mismo episodio');
if (ceseEsc.hayAsistente) {
  check(ceseEsc.feedEarly === true, 'el asistente no avisó en la zona amplia de la cuenta');
  check(ceseEsc.feedDedup, 'el aviso del asistente se duplicó (sig)');
} else console.log('  (omitido feed temprano: sin asistente en el fixture)');
check(ceseEsc.ultim && ceseEsc.ultim.kind === 'economico' && ceseEsc.ultim.weeks >= 2,
  `los números rojos no fijaron el ultimátum (${JSON.stringify(ceseEsc.ultim)})`);
check(ceseEsc.ultNotice && ceseEsc.ultNews, 'el ultimátum no dejó comunicado/prensa');
check(ceseEsc.levantado && ceseEsc.levantaNotice, 'revertir la causa no levantó el ultimátum');
check(ceseEsc.ultim2 === 'economico', 'la junta no volvió a apretar al retornar la causa');
await cargarFixture(page, FIXTURE_FILE);

/* ---------- 14. Plantilla <16 disponibles: la regla dura ---------- */
const cesePlant = await page.evaluate(([resetSrc]) => {
  eval(resetSrc);
  const L = PCF.league, s = L.state, b = L.board();
  resetCese(L);
  const out = { squad: s.squad.length, disp0: L.boardRead().disponibles };
  /* La regla dura: los lesionados no cuentan — quedan 14 disponibles. */
  s.squad.forEach((p, i) => { p.injured = i < 14 ? 0 : 2; });
  out.disp = L.boardRead().disponibles;
  L.boardCese();
  out.ultim = b.ultimatum ? { kind: b.ultimatum.kind, weeks: b.ultimatum.weeks } : null;
  out.ultSquad = STAFFDEF.BOARD.ultimSquad;
  /* El plazo de la plantilla es el más corto; al morir cae el cese. */
  if (b.ultimatum) b.ultimatum.weeks = 1;
  L.boardCese();
  out.fired = b.fired ? b.fired.kind : null;
  out.comunicado = b.notices.some(x => String(x.key).indexOf('gestión de la plantilla') >= 0);
  out.news = (s.news || []).some(n => String(n.key).indexOf('número mínimo de jugadores disponibles') >= 0);
  out.playBlocked = L.playNext() === null;
  return out;
}, [RESET_CESE_SRC]);
console.log('  cese plantilla:', JSON.stringify(cesePlant));
check(cesePlant.disp === 14, `la cirugía de plantilla no dejó 14 disponibles (${cesePlant.disp})`);
check(cesePlant.ultim && cesePlant.ultim.kind === 'plantilla',
  `la plantilla <16 no fijó el ultimátum (${JSON.stringify(cesePlant.ultim)})`);
check(cesePlant.ultim && cesePlant.ultim.weeks <= (cesePlant.ultSquad || 2),
  `el plazo de plantilla no es el más corto (${cesePlant.ultim && cesePlant.ultim.weeks})`);
check(cesePlant.fired === 'plantilla' && cesePlant.comunicado && cesePlant.news,
  'el cese por plantilla no consumó su comunicado/prensa');
check(cesePlant.playBlocked, 'playNext siguió jugando tras el cese por plantilla');
await cargarFixture(page, FIXTURE_FILE);

/* ---------- 15. Persistencia del cese ---------- */
const firedMark = await page.evaluate(([resetSrc]) => {
  eval(resetSrc);
  const L = PCF.league, s = L.state;
  resetCese(L);
  L.board().fired = { kind: 'economico', ev: s.ev, round: (s.results || []).length };
  return JSON.stringify(L.board().fired);
}, [RESET_CESE_SRC]);
await grabarFixture(page, FIXTURE_FILE);
const okCeseLoad = await cargarFixture(page, FIXTURE_FILE);
const firedBack = await page.evaluate(() => ({
  fired: PCF.league.state.board && PCF.league.state.board.fired,
  read: PCF.league.boardRead().fired,
  blocked: PCF.league.playNext() === null,
}));
console.log('  persistencia del cese:', JSON.stringify(firedBack));
check(okCeseLoad === true, 'la recarga del save con cese falló');
check(firedBack.fired && firedBack.fired.kind === 'economico'
  && JSON.stringify(firedBack.fired) === firedMark, 'fired no sobrevivió al save/load');
check(firedBack.read && firedBack.read.kind === 'economico', 'boardRead no refleja el cese cargado');
check(firedBack.blocked, 'playNext siguió jugando tras cargar el cese');

/* ---------- 16. UI del cese ---------- */
console.log('=== UI del cese ===');
/* a) El ultimátum en Decisiones: línea propia dentro del bloque junta. */
await page.evaluate(([resetSrc]) => {
  eval(resetSrc);
  const L = PCF.league;
  resetCese(L);
  L.board().ultimatum = { kind: 'economico', weeks: 3, at: L.state.ev };
}, [RESET_CESE_SRC]);
await page.click('[data-open="decisiones"]');
await page.waitForTimeout(600);
const uiUltim = await page.evaluate(() => ({
  linea: (document.querySelector('#modal-body [data-boardult]') || {}).textContent || null,
}));
console.log('  ultimátum en Decisiones:', JSON.stringify(uiUltim));
check(uiUltim.linea && /Ultimátum/.test(uiUltim.linea), 'sin línea de ultimátum en el bloque de la junta');
await page.keyboard.press('Escape');
await page.waitForTimeout(500);
const chipUltim = await page.evaluate(() => {
  const c = document.querySelector('#board-chip');
  return c ? { txt: c.textContent.trim(), urgent: c.classList.contains('is-urgent') } : null;
});
console.log('  chip con ultimátum:', JSON.stringify(chipUltim));
check(chipUltim && /Ultimátum/.test(chipUltim.txt) && chipUltim.urgent,
  `el chip no refleja el ultimátum (${JSON.stringify(chipUltim)})`);

/* b) Carrera muerta: SEGUIR lleva a la pantalla de cese, no al partido. */
await page.evaluate(([resetSrc]) => {
  eval(resetSrc);
  const L = PCF.league, s = L.state;
  resetCese(L);
  L.board().fired = { kind: 'rendimiento', ev: s.ev, round: (s.results || []).length };
}, [RESET_CESE_SRC]);
await page.click('#btn-play');
await page.waitForTimeout(800);
const uiCese = await page.evaluate(() => {
  const cese = document.querySelector('#screen .cese, .cese');
  return {
    screen: !!cese, kind: cese ? cese.dataset.cese : null,
    doc: !!document.querySelector('.cese__doc'),
    texto: (document.querySelector('.cese__texto') || { textContent: '' }).textContent.trim(),
    chips: document.querySelectorAll('.cese .cls-chipstat').length,
    nueva: !!document.querySelector('[data-cese-new]'),
    clasif: !!document.querySelector('.cese [data-open="clasificacion"]'),
    titulo: (document.querySelector('#scr-title') || {}).textContent || null,
  };
});
console.log('  pantalla de cese:', JSON.stringify(uiCese));
check(uiCese.screen && uiCese.kind === 'rendimiento', `la pantalla de cese no se abrió (${JSON.stringify({ screen: uiCese.screen, kind: uiCese.kind })})`);
check(uiCese.doc && /decidido cesar/.test(uiCese.texto), 'el comunicado de la junta no está en la pantalla');
check(uiCese.chips >= 3, `el récord del mánager no se pinta (${uiCese.chips} chips)`);
check(uiCese.nueva && uiCese.clasif, 'sin la puerta a una nueva carrera o al repaso');
await page.keyboard.press('Escape');
await page.waitForTimeout(500);
const uiFired = await page.evaluate(() => {
  const c = document.querySelector('#board-chip');
  return {
    chip: c ? { txt: c.textContent.trim(), urgent: c.classList.contains('is-urgent') } : null,
    meta: (document.querySelector('#play-meta') || { textContent: '' }).textContent.trim(),
  };
});
console.log('  desk con la carrera muerta:', JSON.stringify(uiFired));
check(uiFired.chip && /Cesado/.test(uiFired.chip.txt) && uiFired.chip.urgent,
  `el chip no muestra el cese (${JSON.stringify(uiFired.chip)})`);
check(/Cesado/.test(uiFired.meta), `play-meta sin «Cesado» (${uiFired.meta})`);
await rm(FIXTURE_FILE, { force: true });

/* ============================================================
   F-13 — el futuro del mánager (regla 4 de la spec): la mesa de
   ofertas del verano, la renovación del club y el cambio de club
   ============================================================ */
console.log('=== F-13: el futuro del mánager ===');

/* ---------- 17. API ---------- */
const apiFut = await page.evaluate(() => {
  const L = PCF.league;
  return {
    fns: ['boardOffers', 'boardOffersLoad', 'boardSign', 'boardDecided', 'boardPending']
      .every(k => typeof L[k] === 'function'),
    cfg: ['renewConf', 'offerBase', 'offerSameBonus', 'offerOverFade', 'offerOverPen',
      'offerForeignMul', 'offerMax', 'offerMaxForeign'].every(k => STAFFDEF.BOARD[k] != null),
    foreign: PCF.packboot && typeof PCF.packboot.foreignClubs === 'function',
    offersViva: L.boardOffers(),          // temporada en curso → null
    pendingViva: L.boardPending(),
  };
});
console.log('  api futuro:', JSON.stringify(apiFut));
check(apiFut.fns, 'exports del futuro del mánager incompletos');
check(apiFut.cfg, 'STAFFDEF.BOARD sin las claves de las ofertas');
check(apiFut.foreign, 'packboot.foreignClubs no exportado');
check(apiFut.offersViva === null, 'boardOffers devolvió mesa con la temporada viva');
check(apiFut.pendingViva === false, 'boardPending abierto con la temporada viva');

/* ---------- 18. Generación: renovación, llamadas y determinismo ---------- */
const gen = await page.evaluate(async ([resetSrc]) => {
  eval(resetSrc);
  const L = PCF.league, s = L.state, b = L.board();
  resetCese(L);
  s.ev = L.EVENTS.length;                     // temporada cerrada por cirugía
  const OBJ_KEYS = ['campeon', 'europa', 'copa', 'permanencia', 'nodescender', 'ascenso'];
  const mesa = () => { delete b.offers; return L.boardOffers(); };
  const t0 = mesa();
  const shape = t0.list.every(o => o.id && o.kind && o.teamId && o.name
    && o.objective && OBJ_KEYS.includes(o.objective.key) && typeof o.objective.label === 'string'
    && o.salary > 0 && o.years >= 1 && o.years <= 2);
  const ids0 = t0.list.map(o => o.id);
  const ids1 = mesa().list.map(o => o.id);    // regenerada: la mesa es determinista
  const pending = L.boardPending();
  /* confianza hundida → la junta no renueva */
  b.confidence = 10; b.prev = 10;
  const sinRen = mesa();
  b.confidence = 55; b.prev = 55;
  const restaurada = mesa();
  /* las llamadas del extranjero: mezcla asíncrona del registro del mundo */
  const full = await L.boardOffersLoad();
  const foreignOk = !full.list.some(o => o.kind === 'foreign')
    || full.list.filter(o => o.kind === 'foreign').every(o => o.league && o.country && o.season && o.tier);
  const mesaAgain = L.boardOffers();
  return {
    n: t0.list.length,
    renew: t0.list.some(o => o.kind === 'renew'),
    clubes: t0.list.filter(o => o.kind === 'club').length,
    shape,
    determinista: ids0.join('|') === ids1.join('|'),
    pending,
    sinRenovacion: !sinRen.list.some(o => o.kind === 'renew'),
    restaurada: restaurada.list.some(o => o.kind === 'renew'),
    foreign: full.list.filter(o => o.kind === 'foreign').map(o => ({ team: o.name, league: o.league, season: o.season, tier: o.tier })),
    foreignOk,
    merged: mesaAgain.list.length === (b.offers.length + (b.offersForeign || []).length),
    cap: t0.list.filter(o => o.kind === 'club').length <= STAFFDEF.BOARD.offerMax,
  };
}, [RESET_CESE_SRC]);
console.log('  generación:', JSON.stringify(gen));
check(gen.n > 0, 'la mesa del verano salió vacía con renovación disponible');
check(gen.renew, 'la junta no ofreció la renovación con la confianza sana');
check(gen.shape, 'oferta malformed (id/objetivo/ficha/años)');
check(gen.determinista, 'la mesa no es determinista por carrera');
check(gen.pending === true, 'boardPending no se abrió con ofertas sin decidir');
check(gen.sinRenovacion, 'la junta renovó con la confianza hundida');
check(gen.restaurada, 'la renovación no volvió al restaurar la confianza');
check(gen.foreignOk, 'oferta extranjera malformed (sin liga/temporada/tier)');
check(gen.merged, 'las extranjeras no se fundieron en la mesa');
check(gen.cap, `demasiadas ofertas de la liga (${gen.clubes})`);

/* ---------- 19. Firma + persistencia ---------- */
const firma = await page.evaluate(([resetSrc]) => {
  eval(resetSrc);
  const L = PCF.league, s = L.state, b = L.board();
  resetCese(L);
  s.ev = L.EVENTS.length;
  delete b.offers; delete b.offersForeign; b.future = null;
  const of = L.boardOffers();
  const o = of.list.find(x => x.kind === 'club') || of.list[0];
  const sig = L.boardSign(o.id);
  const sig2 = L.boardSign(of.list[of.list.length - 1].id);
  return {
    elegida: o ? { id: o.id, kind: o.kind, team: o.name, teamId: o.teamId } : null,
    firmada: sig ? sig.id : null,
    rechazada: sig2 === null,
    decided: L.boardDecided() ? L.boardDecided().id : null,
    pending: L.boardPending(),
    notice: b.notices.some(x => /renueva su contrato|firma su marcha/.test(x.key)),
    news: (s.news || []).some(n => /renovación|cambia de banquillo|se marcha a la/.test(n.key)),
    season: PCF.DATA.season,
  };
}, [RESET_CESE_SRC]);
console.log('  firma:', JSON.stringify(firma));
check(firma.firmada === (firma.elegida && firma.elegida.id), 'boardSign no devolvió la oferta firmada');
check(firma.rechazada, 'boardSign firmó dos ofertas');
check(firma.decided === firma.firmada, 'boardDecided no refleja la firma');
check(firma.pending === false, 'boardPending siguió abierto tras la firma');
check(firma.notice && firma.news, 'la firma no dejó comunicado/prensa');
await grabarFixture(page, FIXTURE_FILE);
const futMark = await page.evaluate(() => JSON.stringify({
  future: PCF.league.state.board.future, offers: PCF.league.state.board.offers,
}));
const okFutLoad = await cargarFixture(page, FIXTURE_FILE);
const futBack = await page.evaluate(() => JSON.stringify({
  future: PCF.league.state.board.future, offers: PCF.league.state.board.offers,
}));
console.log('  persistencia del futuro:', okFutLoad, futMark === futBack);
check(okFutLoad === true, 'la recarga del save con la firma falló');
check(futMark === futBack, 'la mesa/firma del futuro no sobrevivió al save/load');

/* ---------- 20. UI: la pantalla del futuro (SEGUIR → fin → mesa) ---------- */
console.log('=== UI del futuro ===');
await page.evaluate(() => {               // la pantalla del cese quedó abierta
  const scr = document.querySelector('#screen');
  if (scr && !scr.hidden) { const b = scr.querySelector('.scr__back'); if (b) b.click(); }
  const mod = document.querySelector('#modal');
  if (mod && !mod.hidden) { const c = mod.querySelector('.modal__close'); if (c) c.click(); }
});
await page.waitForTimeout(400);
await page.click('#btn-play');            // temporada cerrada → modal de fin
await page.waitForTimeout(800);
const uiFin = await page.evaluate(() => ({
  fin: !!document.querySelector('#modal-body .fin'),
  enlace: !!document.querySelector('#modal-body [data-open="futuro"]'),
}));
console.log('  fin de temporada:', JSON.stringify(uiFin));
check(uiFin.fin && uiFin.enlace, 'sin pantalla de fin o sin acceso a «Futuro del mánager»');
await page.click('#modal-body [data-open="futuro"]');
await page.waitForTimeout(900);
const uiFut = await page.evaluate(() => ({
  screen: !!document.querySelector('#screen .fut, .fut'),
  grid: document.querySelectorAll('.fut__card').length,
  renov: !!document.querySelector('.fut__card.is-renew'),
  firmada: !!document.querySelector('.fut__card.is-signed .fut__stamp'),
  descartadas: document.querySelectorAll('.fut__stamp.is-off').length,
  comenzar: (document.querySelector('.fut [data-action="next-season"]') || { textContent: '' }).textContent.trim(),
  hero: (document.querySelector('.fut .fin__hero__name') || { textContent: '' }).textContent.trim(),
}));
console.log('  pantalla del futuro:', JSON.stringify(uiFut));
check(uiFut.screen && uiFut.grid >= 1, `la pantalla del futuro no se abrió (${JSON.stringify(uiFut)})`);
check(uiFut.renov, 'sin tarjeta de renovación marcada');
check(uiFut.firmada, 'la oferta firmada no muestra el sello');
check(uiFut.descartadas === uiFut.grid - 1, 'las ofertas no firmadas no quedaron descartadas');
check(/Jugar la/.test(uiFut.comenzar), `sin botón de comenzar la temporada nueva (${uiFut.comenzar})`);

/* ---------- 21. Cambio de club e2e: la firma salta de banquillo ---------- */
const antes = await page.evaluate(() => ({
  team: PCF.DATA.userTeam, careerId: PCF.packboot.booted() && PCF.packboot.booted().careerId,
  season: PCF.DATA.season,
  next: PCF.evolution.pack.nextSeasonLabel(PCF.DATA.season),
  kind: PCF.league.boardDecided() && PCF.league.boardDecided().kind,
  teamId: PCF.league.boardDecided() && PCF.league.boardDecided().teamId,
  club: PCF.league.boardDecided() && PCF.league.boardDecided().name,
}));
console.log('  decisión firmada:', JSON.stringify(antes));
let cambio = { skipped: true };
if (antes.kind !== 'club') console.log('  (omitido e2e del salto: la mesa no trajo oferta de club)');
else {
  await page.click('.fut [data-action="next-season"]');
  const okCambio = await page.waitForFunction(
    ([teamB, nextSeason]) => window.PCF && PCF.DATA
      && PCF.DATA.userTeam === teamB && PCF.DATA.season === nextSeason
      && PCF.packboot && PCF.packboot.booted && PCF.packboot.booted()
      && PCF.league && PCF.league.state && typeof PCF.league.state.ev === 'number',
    [antes.teamId, antes.next],
    { timeout: 120000 },
  ).then(() => true).catch(() => false);
  cambio = await page.evaluate(([teamB, oldCareerId, seasonCerrada]) => {
    const L = PCF.league, s = L.state, b = L.board();
    return {
      ok: PCF.DATA.userTeam === teamB,
      team: PCF.DATA.userTeam, season: PCF.DATA.season, league: PCF.DATA.leagueName,
      careerId: PCF.packboot.booted() && PCF.packboot.booted().careerId,
      careerIdNuevo: (PCF.packboot.booted() && PCF.packboot.booted().careerId) !== oldCareerId,
      ramaNueva: !('money' in (s.career || {})),
      historia: (s.career && s.career.history || []).some(h => h.season === seasonCerrada),
      ev0: s.ev === 0,
      board: !!(b && b.objective && b.objective.key),
      futureNull: !b.future,
      squad: (s.squad || []).length,
    };
  }, [antes.teamId, antes.careerId, antes.season]);
  cambio.okCambio = okCambio;
  console.log('  cambio de club:', JSON.stringify(cambio));
}
if (!cambio.skipped) {
  check(cambio.okCambio === true, 'la transición al club firmado no llegó');
  check(cambio.ok === true, `el banquillo no cambió de club (${cambio.team})`);
  check(cambio.careerIdNuevo === true, 'el cambio de club no abrió una rama de carrera nueva');
  check(cambio.ramaNueva === true, 'la caja del club anterior viajó a la rama nueva');
  check(cambio.historia === true, 'la temporada cerrada no quedó en la memoria de la carrera');
  check(cambio.ev0 === true && cambio.board === true, 'la rama nueva no arrancó con su junta de verano');
  check(cambio.futureNull === true, 'la firma del verano anterior sangró a la temporada nueva');
  check(cambio.squad >= 14, `la plantilla del club nuevo no llegó (${cambio.squad})`);
}
await rm(FIXTURE_FILE, { force: true });

/* ---------- Cierre ---------- */
console.log(errors.length ? `errores de página: ${errors.join(' | ')}` : 'sin errores de página');
await browser.close();
if (fails.length || errors.length) { console.log(`FAIL (${fails.length} checks, ${errors.length} errores)`); fails.forEach(f => console.log('  -', f)); process.exit(1); }
console.log('OK');
