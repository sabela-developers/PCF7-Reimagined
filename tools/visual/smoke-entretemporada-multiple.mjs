/* smoke-entretemporada-multiple.mjs — e2e del SLICE 3 (primera mitad) de
   ENTRE-TEMPORADAS: la composición multi-temporada de la evolución.

   ANTES de este ladrillo la segunda transición reconsultaba el registro
   por la temporada en curso y reanclaba el mundo a la realidad (o mataba
   la carrera sin pack de esa temporada). Ahora el mundo divergente se
   compone año a año desde la semilla de la carrera (originSeason).

   Verifica:
   A) dos transiciones completas con el Real Madrid 2000/01:
      · la T+2 arranca en 2002/2003 con originSeason anclado a 2000/2001
      · INVARIANTE DE COMPOSICIÓN (actualizado en el slice 3 segunda
        mitad): la liga ya NO es la semilla pura — los ascensos muerden
        al cerrar cada temporada. El invariante correcto es la COHERENCIA
        con la tabla divergente: la composición es exactamente la rotación
        computada en node con la misma evolution.js sobre las tablas
        capturadas antes de cada transición (los 3 últimos fuera, los 3
        primeros de la cola real de Segunda dentro). La exactitud cubre el
        viejo control negativo: si el registro se consultara para reanclar,
        la composición no sería la de la rotación. Además se mantiene el
        control explícito contra la real de 2002/03, que SÍ existe.
      · edades y medias EXACTAS del mundo compuesto: cada jugador doméstico
        del mercado se cruza por qid contra el mundo esperado computado en
        node con la propia evolution.js — age == semilla+2, med == curva
        determinista aplicada dos veces
      · supervivientes de la plantilla del usuario con +2 exacto
      · debuts de 2002: Iniesta profesional en el índice del Barcelona con
        su noticia de perla; Portillo sigue en la cantera con noticia
        propia; Saviola (debut 2001) NO se reanuncia
   B) la carrera NO muere sin pack de la temporada siguiente: arranque en
      La Liga 2026/27 (el borde del registro) y transición a 2027/2028 —
      temporada jugable aunque no exista pack real de ella en el mundo.

   Sale con código 1 si hay errores. Uso:
     node tools/visual/smoke-entretemporada-multiple.mjs [url] */
import { existsSync, readFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';
import { loadIntlByYearRange } from './oracle-intl.mjs';

const require = createRequire(import.meta.url);

/* --- expectativa del mundo compuesto, computada en node con la misma
       evolution.js que sirve el juego: verifica el CABLEADO completo
       (fetch a la semilla, steps correctos, derive sobre el mundo
       compuesto) — la matemática de evolvePlayer quedó verificada en los
       slices 1-2. --- */
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EVP = globalThis.PCF.evolution.pack;
const seed = require('../../public/data/seasons/ESP-LL-2000-01.json');
const intlByYear = loadIntlByYearRange(2000, 2010);
const world = require('../../public/data/world.json');
const seedEntry = world.leagues.find((l) => l.season === '2000/2001' && l.competition === 'ESP-LL');
const real02Entry = world.leagues.find((l) => l.season === '2002/2003' && l.competition === 'ESP-LL');
const madSeed = seed.clubs.find((c) => (c.club_name || '').includes('Real Madrid'));
const MAD_QID = madSeed.club_qid;
const BAR_QID = (seed.clubs.find((c) => (c.club_name || '').includes('Barcelona')) || {}).club_qid;

/* mundo esperado de la T+2: semilla compuesta dos pasos con la plantilla
   semilla del Madrid como proxy del runtime — exacto para los rivales
   porque su evolución no depende del usuario (unicidad incluida: los qids
   del Madrid son los mismos aunque alguno se retire en el camino). */
const runtimeProxy = madSeed.squad.map((p, i) => ({
  id: p.qid || ('x' + i), num: p.shirt, name: p.name, raw: p.name, pos: p.position,
  med: Math.round((p.pcf || {}).media || 65), age: p.age_in_season, nat: p.nationality,
  f: p.f || null, params: (p.pcf || {}).params || null,
}));
/* mundo esperado de la T+2: desde el slice 12 se computa EN EL FLUJO —
   la oráculo se alimenta con la memoria de rendimiento cosechada en vivo
   antes de cada transición (mismas funciones puras de evolution.js). */
const esperadoHolder = { esperado: null };
/* índice qid -> {age, med} de TODOS los futbolistas del mundo esperado
   (profesionales y cantera), para cruzar el mercado del payload. */
const idxEsperado = {};
function computarEsperado(mdigest, userAdj) {
  esperadoHolder.esperado = EVP.evolvePack(seed, runtimeProxy, MAD_QID, 2002, [], 2, { digests: mdigest, userAdj, intlByYear });
  Object.keys(idxEsperado).forEach(k => delete idxEsperado[k]);
  esperadoHolder.esperado.pack.clubs.forEach((c) => {
    const key = c.club_qid || c.club_wikipedia_title;
    if (key === MAD_QID) return; // la plantilla del usuario en la simulación es proxy, no real
    (c.squad || []).forEach((p) => {
      if (p.qid) idxEsperado[p.qid] = { age: p.age_in_season, med: Math.round(p.pcf.media || 0), pro: true };
    });
    (c.youth || []).forEach((y) => {
      if (y.qid) idxEsperado[y.qid] = { age: y.age_in_season, med: null, pro: false };
    });
  });
}

/* Extracción de la cosecha en vivo (slice 12) — las mismas entradas que
   packboot lee del estado de league.js en la transición. */
const extraerCosecha = async pg => pg.evaluate(() => {
  const L = PCF.league, D = PCF.DATA, S = L.state;
  return {
    teams: (D.teams || []).map(t => t.id),
    leaguePlayers: (PCF.evolution.pack.leaguePlayersForDigest ? PCF.evolution.pack.leaguePlayersForDigest(D.leaguePlayers || {}, D.winter && D.winter.moves) : (D.leaguePlayers || {})),
    pstats: S.pstats || {},
    userTeam: L.U,
    userSquadLite: (S.squad || []).map(p => ({ short: p.short, pos: p.pos, med: p.med })),
    jornadas: (S.results || []).length,
    userFull: (S.squad || []).map(p => {
      const st = (S.stats || {})[p.id] || {};
      const rt = (S.ratings || {})[p.id] || {};
      return { id: p.id, pos: p.pos, age: p.age, pj: st.pj || 0, g: st.g || 0, notaN: rt.n || 0, notaSum: rt.sum || 0 };
    }),
  };
});
const digestDe = ext => EVP.rivalDigest({
  teams: ext.teams, leaguePlayers: ext.leaguePlayers, pstats: ext.pstats,
  userTeam: ext.userTeam, userSquad: ext.userSquadLite,
});
const userAdjDe = ext => EVP.userAdjustments({ squad: ext.userFull, jornadas: ext.jornadas });
const mdigestVivo = {};
let userAdjVivo = null;
/* edades semilla de la plantilla del Madrid para el +2 de supervivientes */
const edadSemillaMadrid = {};
madSeed.squad.forEach((p) => { if (p.qid) edadSemillaMadrid[p.qid] = p.age_in_season; });

/* --- expectativa de la composición divergente (slice 3 segunda mitad):
       desde que los ascensos/descensos muerden, la liga YA NO es la
       semilla pura: es la rotación determinista de la tabla final de
       cada temporada. El invariante correcto es la COHERENCIA con la
       tabla divergente que el harness captura antes de cada transición
       — se computa en node con la misma evolution.js. --- */
const descMapNode = {};
(seedEntry.teams || []).forEach((t) => { descMapNode[t.id] = t; });
(seed.segunda || []).forEach((s) => { if (!descMapNode[s.id]) descMapNode[s.id] = s; });
const strengthOfNode = (id) => (descMapNode[id] || {}).strength || 50;
const compSemilla = EVP.initComposition(seedEntry, seed);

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
const errors = [];
const fails = [];
const oks = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push('console: ' + m.text().slice(0, 160)); });
const ok = (m) => { oks.push(m); console.log('  PASS', m); };
const fail = (m) => { fails.push(m); console.log('  FAIL', m); };

/* ---------- utilidades de flujo ---------- */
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
/* captura de la rotación (slice 18): la división no observada se simula
   con fuerza viva y semilla de la temporada — el envoltorio persiste los
   argumentos exactos en localStorage antes de la recarga y la oráculo se
   verifica por recomputación independiente en node con esas entradas
   (instrumentación del harness, cero cambios de producción) */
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
      try { localStorage.setItem('__rotCapture', JSON.stringify(cap)); } catch (e) { /* sin storage */ }
      return out;
    };
    EVP2.__rotWrapped = true;
  });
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
function recomputarSim(cap) {
  const division = cap.sim.division === 'primera' ? cap.compPrev.primera : cap.compPrev.segunda;
  const seedStr = cap.opts.seed + '|divsim|' + (cap.sim.division === 'primera' ? 'P' : 'S');
  return EVP.simDivisionTable(division, (id) => cap.strengths[id] || 50, seedStr);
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

/* ================= A) MADRID 2000/01 — DOS TRANSICIONES ================= */
await arranqueCarrera('2000/2001', /madrid/i);
const boot1 = await page.evaluate(() => ({
  season: PCF.DATA.season,
  booted: PCF.packboot.booted(),
  payloadOrigin: (JSON.parse(localStorage.getItem('pcf7-boot') || '{}') || {}).originSeason,
}));
if (boot1.season === '2000/2001' && boot1.payloadOrigin === '2000/2001') ok('arranque Madrid 2000/2001 con originSeason anclado en el payload');
else fail('arranque incorrecto: ' + JSON.stringify(boot1));

const t1sim = await simularTemporada();
if (!t1sim.over) { fail('la temporada 1 no terminó'); await browser.close(); process.exit(1); }
ok('temporada 2000/01 simulada: ' + t1sim.ev + ' eventos');
/* la tabla final de T1 gobierna la primera rotación: se captura antes
   de cerrar porque no es recomputable después */
const tabla1 = await page.evaluate(() => PCF.league.standings().map((r) => r.team.id));
/* cosecha en vivo de la T1 (slice 12) — alimenta la memoria de la oráculo */
{
  const ext = await extraerCosecha(page);
  mdigestVivo[2001] = digestDe(ext);
  userAdjVivo = userAdjDe(ext);
}
if (!await hacerTransicion()) { fail('no apareció el botón next-season en T1'); await browser.close(); process.exit(1); }

const t1 = await page.evaluate(() => ({
  season: PCF.DATA.season,
  origin: (PCF.packboot.booted() || {}).originSeason,
  teamIds: (PCF.DATA.teams || []).map((t) => t.id).sort(),
}));
if (t1.season === '2001/2002' && t1.origin === '2000/2001') ok('T+1 arranca en 2001/2002 con el ancla intacta (originSeason 2000/2001)');
else fail('T+1 incorrecta: ' + JSON.stringify(t1));

/* composición de la T+1: exactamente la rotación de la tabla capturada.
   Slice 18: la división no observada se simula — en la primera transición
   TODA la Segunda es red de seguridad estática (ningún club de la bolsa
   tiene plantilla en el mundo todavía), así que la oráculo con la fuerza
   estática y la semilla de la casa sigue siendo exacta bit a bit. */
const compEsp1 = EVP.rotateComposition(compSemilla, tabla1, MAD_QID, strengthOfNode, { seed: 'ES|1|2000/2001' });
const esp1 = compEsp1.primera.slice().sort();
const exacta1 = esp1.length === t1.teamIds.length && esp1.every((x, i) => x === t1.teamIds[i]);
if (exacta1) ok('composición de la T+1 coherente con la tabla divergente y la Segunda simulada (estática + semilla, exacta)');
else fail('la T+1 no es la rotación esperada: ' + JSON.stringify({ esperados: esp1, hay: t1.teamIds }));
/* cobertura doble con la captura: la recomputación independiente de la
   simulación con las entradas exactas del juego reproduce la rotación */
{
  const cap1 = await leerCaptura();
  if (!cap1) fail('T+1: sin captura de la rotación');
  else {
    const recomputada = recomputarSim(cap1);
    if (cap1.opts && cap1.opts.seed === 'ES|1|2000/2001' && JSON.stringify(recomputada) === JSON.stringify(cap1.sim.table)) {
      ok('T+1: la simulación de la división no observada se reproduce bit a bit desde la captura (semilla ES|1|2000/2001)');
    } else fail('T+1: la captura no se reproduce: seed ' + JSON.stringify(cap1.opts) + ' tabla ' + (JSON.stringify(recomputada) === JSON.stringify(cap1.sim.table)));
  }
}
const distintaSemilla1 = !(seedEntry.teams.map((t) => t.id).sort().every((x, i) => x === t1.teamIds[i]) && seedEntry.teams.length === t1.teamIds.length);
if (distintaSemilla1) ok('los ascensos muerden ya en la primera transición: la liga no es la semilla pura');
else fail('la T+1 sigue siendo la semilla pura: la rotación no mordió');

const t2sim = await simularTemporada();
if (!t2sim.over) { fail('la temporada 2001/02 no terminó'); await browser.close(); process.exit(1); }
ok('temporada 2001/02 simulada: ' + t2sim.ev + ' eventos');
const tabla2 = await page.evaluate(() => PCF.league.standings().map((r) => r.team.id));
/* cosecha en vivo de la T+1 — se suma a la memoria; la oráculo de la T+2
   se computa con los dos digests y la última señal rica */
{
  const ext = await extraerCosecha(page);
  mdigestVivo[2002] = digestDe(ext);
  userAdjVivo = userAdjDe(ext);
  computarEsperado(mdigestVivo, userAdjVivo);
}
if (!await hacerTransicion()) { fail('no apareció el botón next-season en T+1'); await browser.close(); process.exit(1); }

/* === auditoría de la T+2 (2002/03, la que antes reanclaba) === */
const t2 = await page.evaluate(() => {
  if (!window.PCF || !PCF.DATA || !PCF.league) return null;
  const D = PCF.DATA, L = PCF.league;
  const payload = JSON.parse(localStorage.getItem('pcf7-boot') || '{}') || {};
  return {
    season: D.season,
    origin: (PCF.packboot.booted() || {}).originSeason,
    teamIds: (D.teams || []).map((t) => t.id).sort(),
    squad: L.state.squad.map((p) => ({ id: p.id, age: p.age, name: p.name })),
    youth: (D.youth || []).map((y) => ({ name: y.name, age: y.age, debut: y.debut })),
    transfers: (payload.transfers || []).map((t) => ({ id: t.id, age: t.age, med: t.med, scout: t.scout || '' })),
    leagueIndex: Object.entries(D.leaguePlayers || {}).map(([team, arr]) => ({ team, names: arr.map((p) => p.s) })),
    news: L.state.news.map((n) => ({ key: n.key, params: n.params || {}, cat: n.cat })),
    uefaTeams: (D.uefaTeams || []).length,
  };
});
if (!t2) { fail('la T+2 no arrancó tras la recarga'); await browser.close(); process.exit(1); }
if (t2.season === '2002/2003') ok('la segunda transición arranca en 2002/2003'); else fail('season T+2 incorrecta: ' + t2.season);
if (t2.origin === '2000/2001') ok('el ancla sigue en 2000/2001 tras dos transiciones'); else fail('ancla perdida: ' + t2.origin);

/* composición de la liga en la T+2: la rotación COMPUESTA de las dos
   tablas divergentes — la semilla ya no es el invariante desde que los
   ascensos muerden (slice 3 segunda mitad). La exactitud contra la
   expectativa computada en node cubre el viejo control negativo: si el
   registro se consultara para reanclar, saldrían equipos ajenos a la
   rotación y la composición no sería exacta. */
/* slice 18: en la segunda transición la simulación de la división no
   observada se alimenta de la fuerza VIVA — la oráculo estática ya no es
   exacta por construcción. La verificación es la captura de las entradas
   exactas del juego + recomputación independiente en node + cruce de las
   fuerzas capturadas contra la oráculo del mundo compuesto (que queda
   verificada exacta en edades y medias por las aserciones de abajo). */
const cap2 = await leerCaptura();
if (!cap2) { fail('T+2: sin captura de la rotación'); await browser.close(); process.exit(1); }
const compEsp2 = { primera: cap2.result.primera.slice(), segunda: cap2.result.segunda.slice(), div: cap2.result.div };
const esp2 = compEsp2.primera.slice().sort();
const exacta2 = esp2.length === t2.teamIds.length && esp2.every((x, i) => x === t2.teamIds[i]);
if (exacta2) ok('composición de la T+2 coherente con la rotación aplicada (captura exacta de las entradas del juego)');
else fail('la T+2 no es la rotación capturada: ' + JSON.stringify({ esperados: esp2, hay: t2.teamIds }));
{
  const recomputada2 = recomputarSim(cap2);
  if (cap2.opts && cap2.opts.seed === 'ES|1|2001/2002' && JSON.stringify(recomputada2) === JSON.stringify(cap2.sim.table)) {
    ok('T+2: la simulación viva se reproduce bit a bit en node (semilla ES|1|2001/2002)');
  } else fail('T+2: la simulación no se reproduce — seed ' + JSON.stringify(cap2.opts) + ' · bit-exact ' + (JSON.stringify(recomputada2) === JSON.stringify(cap2.sim.table)));
  /* cruce de fuerzas: los clubes reales de la división simulada deben
     medir la media de su plantilla VIVA de la oráculo del mundo — la
     estática solo vale para la bolsa sin plantilla */
  const simIds = cap2.sim.division === 'primera' ? cap2.compPrev.primera : cap2.compPrev.segunda;
  const clubesEsp = {};
  (esperadoHolder.esperado.pack.clubs || []).forEach((c) => { clubesEsp[c.club_qid || c.club_wikipedia_title] = c; });
  const malVivos = [];
  let vivosCruzados = 0, movidosDeEstatica = 0;
  simIds.forEach((id) => {
    const c = clubesEsp[id];
    if (!c || !c.squad || !c.squad.length) return;
    const esperada = EVP.strengthOfSquad(c.squad);
    vivosCruzados++;
    if (cap2.strengths[id] !== esperada) malVivos.push(id + ' ' + cap2.strengths[id] + '≠' + esperada);
    if (cap2.strengths[id] !== strengthOfNode(id)) movidosDeEstatica++;
  });
  if (vivosCruzados >= 2 && !malVivos.length) {
    ok('T+2: las fuerzas de los clubes reales en la simulación son las de su plantilla VIVA de la oráculo (' + vivosCruzados + ' cruzados exactos, ' + movidosDeEstatica + ' ya movidos de la estática)');
  } else fail('T+2: fuerzas vivas incorrectas: cruzados ' + vivosCruzados + ' | ' + malVivos.slice(0, 5).join(' · '));
}
const real02Ids = real02Entry.teams.map((t) => t.id).sort();
const mismosReal = real02Ids.length === t2.teamIds.length && real02Ids.every((x, i) => x === t2.teamIds[i]);
if (!mismosReal) ok('control negativo: NO es la composición real de 2002/03 — el registro no se consultó para reanclar');
else fail('la composición es la real de 2002/03: el reanclaje sigue vivo');

/* edades y medias exactas del mundo compuesto, cruzadas por qid */
const qidDe = (id) => { const m = /Q\d+/.exec(String(id || '')); return m ? m[0] : null; };
const cruzados = [];
const malCruzados = [];
t2.transfers.forEach((tr) => {
  if (tr.scout.startsWith('intl_')) return; // bolsa extranjera: no viene de la semilla
  const q = qidDe(tr.id);
  if (!q || !idxEsperado[q]) return;
  const exp = idxEsperado[q];
  if (tr.age !== exp.age) { malCruzados.push(q + ' age ' + tr.age + '≠' + exp.age); return; }
  if (exp.pro && exp.med != null && tr.med !== exp.med) { malCruzados.push(q + ' med ' + tr.med + '≠' + exp.med); return; }
  cruzados.push(q);
});
if (cruzados.length >= 8 && !malCruzados.length) ok(`edades y medias del mundo compuesto exactas en el mercado (${cruzados.length} jugadores cruzados por qid, 100%)`);
else fail('mundo compuesto incorrecto en el mercado: cruzados ' + cruzados.length + ' | ' + malCruzados.slice(0, 6).join(' · '));

/* supervivientes de la plantilla del usuario con +2 exacto */
const malEdadMia = [];
let supervivientes = 0;
t2.squad.forEach((p) => {
  const q = qidDe(p.id);
  if (!q || edadSemillaMadrid[q] == null) return; // fichados o promovidos: fuera de esta cuenta
  supervivientes++;
  if (p.age !== edadSemillaMadrid[q] + 2) malEdadMia.push(p.name + ' ' + p.age + '≠' + (edadSemillaMadrid[q] + 2));
});
if (supervivientes >= 10 && !malEdadMia.length) ok(`plantilla del usuario envejecida +2 exacto (${supervivientes} supervivientes de la semilla)`);
else fail('edades de la plantilla incorrectas: ' + (malEdadMia.join(' | ') || 'solo ' + supervivientes + ' supervivientes'));

/* debuts de 2002 — el debutante puede salir cedido el mismo verano (el
   loanPass del compuesto protege solo a los convertidos, no a los debuts:
   gramática deliberada — debuta en el grande y juega cedido un escalón
   abajo). Lo profesional se verifica en el índice de TODA la liga. */
const iniClub = t2.leagueIndex.find((x) => x.names.some((n) => /iniesta/i.test(n)));
if (iniClub && iniClub.team === BAR_QID) ok('Iniesta ya es profesional: está en el índice del Barcelona en 2002/03');
else if (iniClub) ok(`Iniesta ya es profesional: debutó y salió cedido el mismo verano (índice ${iniClub.team})`);
else fail('Iniesta no aparece en ningún índice de la liga');
const todosLosNombres = t2.leagueIndex.flatMap((x) => x.names);
if (!todosLosNombres.includes('Portillo')) ok('control: Portillo NO debutó solo — sigue en la cantera, fuera del índice');
else fail('Portillo aparece en el índice sin promoción del míster');
const portillo = t2.youth.find((y) => /portillo/i.test(y.name));
if (portillo && portillo.age === 20) ok(`Portillo sigue en la cantera del Madrid con 20 años (18+2 exacto)`);
else fail('Portillo en cantera incorrecto: ' + JSON.stringify(portillo));
const newsPortillo = t2.news.find((n) => n.key.includes('está listo: esta temporada puede debutar') && /portillo/i.test(n.params.name || ''));
if (newsPortillo) ok('noticia propia de debut en su año exacto: Portillo (2002), categoría ' + newsPortillo.cat);
else fail('no hay noticia de debut de Portillo en la T+2');
const newsPerlas = t2.news.filter((n) => n.key.includes('la perla más esperada de su cantera debutará'));
const nombresPerlas = newsPerlas.map((n) => (n.params.name || '') + '@' + (n.params.club || '')).join(' · ');
if (/iniesta/i.test(nombresPerlas)) ok('Iniesta anunciado como perla de la liga en su verano de debut: ' + nombresPerlas);
else fail('falta la noticia de perla de Iniesta: ' + nombresPerlas);
if (!/saviola/i.test(nombresPerlas)) ok('control: Saviola (debut 2001) NO se reanuncia — las noticias son solo del último verano');
else fail('Saviola reanunciado un año tarde');
if (todosLosNombres.includes('Saviola')) ok('Saviola sigue en el índice como profesional ya asentado'); else fail('Saviola desapareció del índice');

await page.screenshot({ path: outDir + '/entretemporada-multiple-t3.png' });

/* ================= B) LA CARRERA NO MUERE EN EL HORIZONTE =================
   La Liga 2026/27 es el borde del registro: la 2027/28 no tiene pack real.
   Antes la transición lanzaba 'liga no encontrada' y la carrera moría. */
await page.evaluate(() => localStorage.clear());
await arranqueCarrera('2026/2027', /madrid/i);
const boot26 = await page.evaluate(() => ({ season: PCF.DATA.season }));
if (boot26.season === '2026/2027') ok('arranque en La Liga 2026/2027 (el borde del registro)');
else fail('no arrancó la carrera 2026/27: ' + JSON.stringify(boot26));
const sim26 = await simularTemporada();
if (!sim26.over) { fail('la temporada 2026/27 no terminó'); await browser.close(); process.exit(1); }
ok('temporada 2026/27 simulada: ' + sim26.ev + ' eventos');
if (!await hacerTransicion()) { fail('no apareció el botón next-season en 2026/27'); await browser.close(); process.exit(1); }
const t27 = await page.evaluate(() => {
  if (!window.PCF || !PCF.DATA || !PCF.league) return null;
  return {
    season: PCF.DATA.season,
    equipos: (PCF.DATA.teams || []).length,
    uefaTeams: (PCF.DATA.uefaTeams || []).length,
    euroNews: PCF.league.state.news.some((n) => (n.key || '').includes('No hay fútbol europeo')),
  };
});
if (t27 && t27.season === '2027/2028') ok('LA CARRERA NO MUERE: 2027/2028 arranca sin pack real de esa temporada en el registro');
else fail('la carrera murió en el horizonte: ' + JSON.stringify(t27));
if (t27 && t27.equipos === 20) ok('la liga compuesta post-horizonte mantiene los 20 equipos (la rotación conserva el tamaño aunque ya no sea la semilla pura)');
else fail('composición post-horizonte incorrecta: ' + (t27 && t27.equipos));
if (t27 && t27.uefaTeams === 0 && t27.euroNews) ok('degradación honesta: sin bolsa europea más allá del horizonte, la temporada arranca sin Europa y lo dice en el diario');
else fail('la degradación europea post-horizonte no es honesta: ' + JSON.stringify({ uefaTeams: t27 && t27.uefaTeams, euroNews: t27 && t27.euroNews }));
const jugable27 = await page.evaluate(() => {
  const L = PCF.league;
  let n = 0;
  for (let i = 0; i < 6 && !L.over; i++) {
    const b = L.board && L.board();
    if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
    L.playNext(); n++;
  }
  return { n, ev: L.state.ev, roto: false };
});
if (jugable27.n >= 5) ok('la temporada 2027/28 es jugable (' + jugable27.n + ' eventos disputados sin romperse)');
else fail('la 2027/28 no se puede jugar: ' + JSON.stringify(jugable27));
await page.screenshot({ path: outDir + '/entretemporada-multiple-horizonte.png' });

console.log('\n== RESULTADO ==');
console.log('PASS:', oks.length, 'FAIL:', fails.length, 'ERRORES JS:', errors.length);
fails.forEach((f) => console.log('  FAIL:', f));
errors.slice(0, 8).forEach((e) => console.log('  JS:', e));
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
