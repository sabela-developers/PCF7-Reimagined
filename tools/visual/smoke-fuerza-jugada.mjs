/* smoke-fuerza-jugada.mjs — e2e del SLICE 19 de ENTRE-TEMPORADAS: la fuerza
   de partido de la división JUGADA evoluciona (diseño cerrado en
   docs/ENTRE-TEMPORADAS.md §6, medición en mide-fuerza-jugada.mjs).

   Verificación pre-registrada, en cinco secciones:

   A) ARRANQUE T0 BIT A BIT (control del no-op de fábrica):
      · cada strength del payload es exactamente el descriptor del registro
        (20 clubes de Primera y la bolsa de Segunda sin plantilla)
      · invariante índice/fuerza en el arranque: strengthOfSquad del índice
        ligero es exactamente la fuerza del payload para cada club

   B) TEXTURA INVERNAL en la propia T0 (la ventana de enero mueve
      plantillas reales y la fuerza se entera):
      · tras cruzar la jornada mitad, cada club mide exactamente
        strengthOfSquad de su índice mutado
      · los deltas por club reproducen la oráculo node exacta (mismo
        winterPass, índice espejo) — y al menos un club se mueve
      · los clubes no tocados por ningún movimiento no se mueven (no-op
        bit a bit de la invariante)
      · los resultados ya jugados no cambian retroactivamente

   C) SAVE/LOAD de la textura (patrón base/restore):
      · cargar una grabación pre-ventana devuelve las fuerzas al arranque
      · recargar la post-ventana las re-deriva idénticas (punto fijo)

   D) TRANSICIÓN T+1 — la divergencia entra en la liga jugada:
      · al menos un rival difiere de la foto de semilla Y cada fuerza es
        exactamente strengthOfSquad de su índice vivo (la verificación
        exacta sin recomputar la cadena — el índice ES la plantilla)
      · el signo no es uniforme: al menos un club sube y al menos uno baja
      · los ascendidos sintéticos miden su plantilla generada (típicamente
        el suelo 52), no el descriptor fósil de la bolsa de Segunda
      · la economía NO sigue la fuerza viva (decisión cerrada): startMoney,
        baseWages, tvIncome y stadiumCapacity del usuario son los del
        descriptor estático aunque su plantilla viva ya diverge

   Uso: node tools/visual/smoke-fuerza-jugada.mjs [url] */
import { existsSync, readFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';
import { loadIntlByYearRange } from './oracle-intl.mjs';

const require = createRequire(import.meta.url);
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EV = globalThis.PCF.evolution;
const EVP = EV.pack;
const seed = require('../../public/data/seasons/ESP-LL-2000-01.json');
const wr = require('../../public/data/world.json');
const lgEntry = wr.leagues.find(l => l.pack === 'ESP-LL-2000-01');
const madSeed = seed.clubs.find((c) => (c.club_name || '').includes('Real Madrid'));
const MAD_QID = madSeed.club_qid;
const keyOf = c => c.club_qid || c.club_wikipedia_title;
const intlByYear = loadIntlByYearRange(2000, 2001);
const cloneClubs = clubs => JSON.parse(JSON.stringify(clubs || []));

/* Descriptores estáticos de la semilla: registro para Primera, metadatos
   del pack para la bolsa de Segunda. */
const descStr = {};
(lgEntry.teams || []).forEach(t => { descStr[t.id] = t.strength; });
const descSegunda = {};
(seed.segunda || []).forEach(s => { descSegunda[s.id] = s.strength; });
const idsPrimera = (lgEntry.teams || []).map(t => t.id);
const nombreDe = {};
(lgEntry.teams || []).forEach(t => { nombreDe[t.id] = t.name; });
(seed.segunda || []).forEach(s => { nombreDe[s.id] = s.name; });

/* Oráculo node de la ventana T0: el mismo winterPass validado en
   smoke-invierno, y la aplicación espejo sobre el índice ligero para
   conocer los deltas esperados club a club. El índice espejo arranca de
   las plantillas semilla en forma ligera (s/pos/med), exactamente como
   derive() construye leaguePlayers. */
const oracleMoves = EVP.winterPass(cloneClubs(seed.clubs), 2000, MAD_QID, {
  intl: intlByYear[2000], competition: seed.competition, country: seed.country,
});
function indiceEspejoInicial() {
  const lp = {};
  seed.clubs.forEach(c => {
    lp[keyOf(c)] = (c.squad || []).map(pl => ({
      s: pl.name,   /* el corto no importa para la medida: solo med */
      pos: pl.position,
      med: Math.max(40, Math.min(99, Math.round((pl.pcf && pl.pcf.media) || 60))),
    }));
  });
  return lp;
}
function aplicaMovimientosEspejo(lp, moves) {
  (moves || []).forEach(m => {
    if (m.type === 'transfer' || m.type === 'loan') {
      const src = lp[m.from];
      if (Array.isArray(src)) {
        const ix = src.findIndex(x => x.pos === m.pos && x.med === m.med);
        if (ix >= 0) src.splice(ix, 1);
      }
    }
    const dst = lp[m.to];
    if (Array.isArray(dst)) dst.push({ s: m.s, pos: m.pos, med: m.med });
  });
  return lp;
}
/* Deltas oráculo por club: fuerza post-ventana menos fuerza de arranque,
   medidos con la forma ligera — exactamente lo que el juego re-deriva. */
const oracleDelta = {};
{
  const lp0 = indiceEspejoInicial();
  const antes = {}, despues = {};
  Object.keys(lp0).forEach(id => { antes[id] = EVP.strengthOfSquad(lp0[id]); });
  const lp1 = aplicaMovimientosEspejo(lp0, oracleMoves);
  Object.keys(lp1).forEach(id => { despues[id] = EVP.strengthOfSquad(lp1[id]); });
  Object.keys(antes).forEach(id => { oracleDelta[id] = despues[id] - antes[id]; });
}

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((c) => existsSync(c));
if (!executablePath) throw new Error('No Chrome/Edge');
const URL = process.argv[2] || 'http://127.0.0.1:5194/';
const outDir = 'artifacts/visual';
await mkdir(outDir, { recursive: true });

const errors = [];
const fails = [];
const oks = [];
const ok = (m) => { oks.push(m); console.log('  PASS', m); };
const fail = (m) => { fails.push(m); console.log('  FAIL', m); };
const check = (cond, m) => { if (cond) ok(m); else fail(m); };

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push('console: ' + m.text().slice(0, 180)); });

console.log('== arranque de carrera: La Liga 2000/01, Real Madrid ==');
await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1100);
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(700);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(1500);
const ypanel = page.locator('[data-ts="ypanel"]');
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(500); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(800); }
await page.locator('.ts-club').first().waitFor({ timeout: 20000 });
await page.locator('.ts-club', { hasText: /madrid/i }).first().click();
await page.waitForTimeout(300);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(5500);

/* ---------- A) arranque T0 bit a bit ---------- */
console.log('== A) arranque T0 bit a bit (control del no-op de fábrica) ==');
const arranque = await page.evaluate(() => {
  const str = {}, idx = {};
  (PCF.DATA.teams || []).forEach(t => { str[t.id] = t.strength; });
  Object.keys(PCF.DATA.leaguePlayers || {}).forEach(id => { idx[id] = true; });
  return {
    season: PCF.DATA.season,
    str,
    idxKeys: Object.keys(idx),
    seg: (PCF.DATA.segundaTeams || []).map(t => ({ id: t.id, strength: t.strength })),
    viva: Object.fromEntries(Object.keys(PCF.DATA.leaguePlayers || {}).map(id => [
      id, PCF.evolution.pack.strengthOfSquad(PCF.DATA.leaguePlayers[id]),
    ])),
  };
});
check(arranque.season === '2000/2001', 'la carrera arranca en La Liga 2000/01');
const difT0 = idsPrimera.filter(id => arranque.str[id] !== descStr[id]);
check(difT0.length === 0, 'los 20 de Primera miden bit a bit el descriptor del registro en T0'
  + (difT0.length ? ' — difieren: ' + difT0.map(id => nombreDe[id] + ' ' + descStr[id] + '→' + arranque.str[id]).join(', ') : ''));
const difSeg = arranque.seg.filter(t => typeof descSegunda[t.id] === 'number' && t.strength !== descSegunda[t.id]);
check(difSeg.length === 0, 'la bolsa de Segunda sin plantilla mide bit a bit el descriptor en T0'
  + (difSeg.length ? ' — difieren: ' + difSeg.map(t => (nombreDe[t.id] || t.id) + ' ' + descSegunda[t.id] + '→' + t.strength).join(', ') : ''));
const malInv = idsPrimera.filter(id => arranque.viva[id] != null && arranque.viva[id] !== arranque.str[id]);
check(malInv.length === 0, 'invariante índice/fuerza en el arranque: strengthOfSquad del índice == fuerza del payload en los 20'
  + (malInv.length ? ' — rompe en: ' + malInv.join(',') : ''));

/* ---------- B) textura invernal en la T0 ---------- */
console.log('== B) textura invernal al cruzar la jornada mitad ==');
const preWin = await page.evaluate(() => {
  const str = {};
  (PCF.DATA.teams || []).forEach(t => { str[t.id] = t.strength; });
  PCF.league.save();
  return {
    str,
    raw: localStorage.getItem(PCF.DATA.saveKey),
    resSig: JSON.stringify(PCF.league.state.results),
  };
});
check(!!preWin.raw, 'grabación pre-ventana creada');

await page.evaluate(() => {
  const L = PCF.league;
  let guard = 220;
  while (!L.over && L.state.results.length < L.WINTER_ROUND && guard-- > 0) L.playNext();
});
const postWin = await page.evaluate(() => {
  const str = {}, viva = {};
  (PCF.DATA.teams || []).forEach(t => { str[t.id] = t.strength; });
  Object.keys(PCF.DATA.leaguePlayers || {}).forEach(id => {
    viva[id] = PCF.evolution.pack.strengthOfSquad(PCF.DATA.leaguePlayers[id]);
  });
  return {
    rounds: PCF.league.state.results.length,
    wr: PCF.league.WINTER_ROUND,
    str, viva,
    resSig: JSON.stringify(PCF.league.state.results),
  };
});
check(postWin.rounds === postWin.wr, 'la simulación cruzó exactamente la jornada mitad (' + postWin.rounds + ')');
const malViva = idsPrimera.filter(id => postWin.viva[id] != null && postWin.str[id] !== postWin.viva[id]);
check(malViva.length === 0, 'tras el cruce cada club mide exactamente strengthOfSquad de su índice mutado'
  + (malViva.length ? ' — rompe en: ' + malViva.map(id => nombreDe[id]).join(', ') : ''));
/* deltas contra la oráculo exacta */
const malDelta = idsPrimera.filter(id => {
  const esp = oracleDelta[id] || 0;
  const real = (postWin.str[id] || 0) - (preWin.str[id] || 0);
  return real !== esp;
});
check(malDelta.length === 0, 'los deltas por club reproducen la oráculo node exacta'
  + (malDelta.length ? ' — difieren: ' + malDelta.map(id => nombreDe[id] + ' oráculo+' + (oracleDelta[id] || 0) + ' real+' + ((postWin.str[id] || 0) - (preWin.str[id] || 0))).join(', ') : ''));
const movidos = idsPrimera.filter(id => (postWin.str[id] || 0) !== (preWin.str[id] || 0));
check(movidos.length >= 1, 'la textura existe en la ventana determinista: ' + movidos.length + ' clubes se mueven ('
  + movidos.map(id => (nombreDe[id] || id) + ' ' + preWin.str[id] + '→' + postWin.str[id]).join(', ') + ')');
const enMovimiento = new Set();
oracleMoves.forEach(m => { if (m.from) enMovimiento.add(m.from); if (m.to) enMovimiento.add(m.to); });
const ajenosMovidos = idsPrimera.filter(id => !enMovimiento.has(id) && (postWin.str[id] || 0) !== (preWin.str[id] || 0));
check(ajenosMovidos.length === 0, 'los clubes no tocados por ningún movimiento no se mueven (no-op bit a bit)'
  + (ajenosMovidos.length ? ' — se movieron: ' + ajenosMovidos.join(',') : ''));
const resCruce = postWin.resSig;

/* ---------- C) save/load de la textura ---------- */
console.log('== C) save/load: base/restore de la textura invernal ==');
const postWinSave = await page.evaluate(() => {
  PCF.league.save();
  return { raw: localStorage.getItem(PCF.DATA.saveKey) };
});
const loadPre = await page.evaluate((raw) => {
  localStorage.setItem(PCF.DATA.saveKey, raw);
  const okLoad = PCF.league.load();
  const str = {};
  (PCF.DATA.teams || []).forEach(t => { str[t.id] = t.strength; });
  return { okLoad, str };
}, preWin.raw);
check(loadPre.okLoad === true, 'load() acepta la grabación pre-ventana');
const malRestore = idsPrimera.filter(id => loadPre.str[id] !== preWin.str[id]);
check(malRestore.length === 0, 'cargar la pre-ventana devuelve las fuerzas al arranque bit a bit'
  + (malRestore.length ? ' — quedaron movidas: ' + malRestore.map(id => nombreDe[id]).join(', ') : ''));
const loadPost = await page.evaluate((raw) => {
  localStorage.setItem(PCF.DATA.saveKey, raw);
  const okLoad = PCF.league.load();
  const str = {};
  (PCF.DATA.teams || []).forEach(t => { str[t.id] = t.strength; });
  return { okLoad, str, resSig: JSON.stringify(PCF.league.state.results) };
}, postWinSave.raw);
const malPuntoFijo = idsPrimera.filter(id => loadPost.str[id] !== postWin.str[id]);
check(malPuntoFijo.length === 0, 'recargar la post-ventana re-deriva las mismas fuerzas (punto fijo)'
  + (malPuntoFijo.length ? ' — difieren: ' + malPuntoFijo.map(id => nombreDe[id]).join(', ') : ''));
check(loadPost.resSig === resCruce, 'los resultados ya jugados son hechos cerrados: save/load no reescribe ni una jornada');

/* ---------- D) transición T+1: la divergencia entra en la liga jugada ---------- */
console.log('== D) transición a la T+1: la fuerza viva entra en la liga jugada ==');
await page.evaluate((raw) => {
  localStorage.setItem(PCF.DATA.saveKey, raw);
  PCF.league.load();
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
}, postWinSave.raw);
const finT0 = await page.evaluate(() => ({ over: PCF.league.over, ev: PCF.league.state.ev }));
check(finT0.over === true, 'la temporada T0 se jugó completa hasta el final');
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
const endInfo = await page.evaluate(() => {
  const btn = document.querySelector('[data-action="next-season"]');
  return { hasNext: !!btn };
});
check(endInfo.hasNext === true, 'el botón de transición a la T+1 comparece');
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
await page.waitForTimeout(6500);

const t1 = await page.evaluate(() => {
  if (!window.PCF || !PCF.DATA || !PCF.league) return null;
  const str = {}, viva = {};
  (PCF.DATA.teams || []).forEach(t => { str[t.id] = t.strength; });
  Object.keys(PCF.DATA.leaguePlayers || {}).forEach(id => {
    viva[id] = PCF.evolution.pack.strengthOfSquad(PCF.DATA.leaguePlayers[id]);
  });
  return {
    season: PCF.DATA.season,
    str, viva,
    idxKeys: Object.keys(PCF.DATA.leaguePlayers || {}),
    eco: {
      startMoney: PCF.DATA.startMoney, baseWages: PCF.DATA.baseWages,
      tvIncome: PCF.DATA.tvIncome, stadiumCapacity: PCF.DATA.stadiumCapacity,
    },
  };
});
check(!!t1 && t1.season === '2001/2002', 'la T+1 arranca (2001/2002)');
if (t1) {
  /* divergencia: al menos un rival se movió de la foto de semilla */
  const realesEnLiga = Object.keys(t1.str).filter(id => descStr[id] != null);
  const divergidos = realesEnLiga.filter(id => id !== MAD_QID && t1.str[id] !== descStr[id]);
  check(divergidos.length >= 1, 'la divergencia entra en la liga jugada: ' + divergidos.length + ' rivales reales difieren de la foto de semilla ('
    + divergidos.slice(0, 5).map(id => (nombreDe[id] || id) + ' ' + descStr[id] + '→' + t1.str[id]).join(', ') + ')');
  /* exactitud: cada fuerza es strengthOfSquad de su índice vivo */
  const malT1 = Object.keys(t1.str).filter(id => t1.viva[id] != null && t1.str[id] !== t1.viva[id]);
  check(malT1.length === 0, 'cada fuerza de la T+1 es exactamente strengthOfSquad de su índice vivo'
    + (malT1.length ? ' — rompe en: ' + malT1.join(',') : ''));
  /* el signo no es uniforme: al menos uno sube y al menos uno baja */
  const suben = realesEnLiga.filter(id => id !== MAD_QID && t1.str[id] > descStr[id]);
  const bajan = realesEnLiga.filter(id => id !== MAD_QID && t1.str[id] < descStr[id]);
  check(suben.length >= 1 && bajan.length >= 1, 'el signo es el de la verdad (no un offset uniforme): ' + suben.length + ' suben / ' + bajan.length + ' bajan');
  /* los ascendidos sintéticos miden su plantilla generada, no el fósil */
  const ascendidos = Object.keys(t1.str).filter(id => descStr[id] == null);
  const ascConFosil = ascendidos.filter(id => descSegunda[id] != null);
  const ascDiversos = ascConFosil.filter(id => t1.str[id] !== descSegunda[id]);
  check(ascendidos.length >= 1, 'hay ascendidos nuevos en la T+1 (' + ascendidos.length + ')');
  if (ascConFosil.length) {
    check(ascDiversos.length >= 1, 'los ascendidos sintéticos miden su plantilla generada real, no el descriptor fósil ('
      + ascDiversos.map(id => (nombreDe[id] || id) + ' fósil ' + descSegunda[id] + ' → viva ' + t1.str[id]).join(', ') + ')');
  } else ok('control informativo: ningún ascendido de la T+1 tiene descriptor en la bolsa semilla');
  /* la economía NO sigue la fuerza viva — ancla estática del descriptor */
  const madStr = descStr[MAD_QID] || 79;
  const espMoney = Math.round(400 + madStr * 16);
  const espWages = Math.round(20 + madStr * 0.6);
  const espTv = Math.max(1, Math.round(8 + madStr * 0.2));
  const espStad = Math.round((15000 + madStr * 450) / 100) * 100;
  check(t1.eco.startMoney === espMoney && t1.eco.baseWages === espWages && t1.eco.tvIncome === espTv && t1.eco.stadiumCapacity === espStad,
    'la economía sigue anclada al descriptor estático (decisión cerrada): money ' + t1.eco.startMoney + '==' + espMoney
    + ' · wages ' + t1.eco.baseWages + '==' + espWages + ' · tv ' + t1.eco.tvIncome + '==' + espTv + ' · aforo ' + t1.eco.stadiumCapacity + '==' + espStad);
}

await page.screenshot({ path: outDir + '/smoke-fuerza-jugada-t1.png', fullPage: false }).catch(() => {});
done();

function done(msg) {
  if (msg) fail(msg);
  console.log('\n== RESULTADO ==');
  console.log('PASS:', oks.length, 'FAIL:', fails.length, 'ERRORES JS:', errors.length);
  fails.forEach(f => console.log('  FAIL:', f));
  errors.slice(0, 8).forEach(e => console.log('  JS:', e));
  browser.close();
  process.exit(fails.length || errors.length ? 1 : 0);
}
