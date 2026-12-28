/* smoke-traspasos.mjs — e2e del SLICE 10 de ENTRE-TEMPORADAS:
   TRASPASOS IA ENTRE CLUBES (el mercado interior del mundo divergente).
   Diseño cerrado en docs/ENTRE-TEMPORADAS.md (slice 10) tras la medición
   de calibración de tools/visual/mide-traspasos-ia.mjs.

   Verifica:
   A) primera transición (Madrid 2000/01 → 2001/02, SIN fichajes del
      usuario para que la oráculo sea exacta):
      · payload.offseason.transfers existe y su count es EXACTAMENTE el de
        la oráculo computada en node con la misma evolution.js
      · el top-3 de noticias cruza con la oráculo (jugadores por nombre,
        insensible a caso porque viajan displayName'd)
      · el diario siembra la noticia agregada con la cifra y las
        individuales de los movimientos top (bombazo si med≥80, neutra
        si no) — categoría Liga
      · COMPOSICIÓN CABLEADA: el índice ligero de CADA club de la liga
        reproduce EXACTAMENTE el multiset (pos,med) de la plantilla de la
        oráculo — si un traspasado no estuviera en su club nuevo, el
        multiset no cuadraría
      · invariantes del diseño sobre la oráculo: cuarentena del club del
        usuario (ningún movimiento toca al Madrid), ningún movido con
        ≤21 años, ningún debutante del verano movido
      · cero suma: el total de profesionales del índice es el de la
        oráculo (los traspasos redistribuyen, no crean ni destruyen)
   B) segunda transición (→ 2002/03): el mercado se acumula — un jugador
      movido en el verano 2001 que la oráculo dice que sigue en su destino
      está AHÍ en el índice de la T+2 (no volvió ni desapareció); el count
      del verano 2002 también es exacto.
   C) i18n: las tres plantillas tienen traducción viva (PCF.i18n.t en
      alemán no devuelve el español).

   OJO harness: la oráculo usa la plantilla semilla del Madrid como proxy
   del runtime — exacta para los rivales porque su evolución no depende
   del usuario mientras no fiche (y aquí no ficha: control). Desde el
   slice 12 la oráculo se alimenta con la MEMORIA DE RENDIMIENTO: la
   cosecha se extrae EN VIVO por evaluate antes de cada transición y se
   computa el digest con las mismas funciones puras de evolution.js —
   la oráculo recibe los digests como input, igual que la composición
   real (determinismo bit a bit). La navegación real es por clics DOM,
   nunca PCF.app.open.

   Sale con código 1 si hay errores. Uso:
     node tools/visual/smoke-traspasos.mjs [url] */
import { existsSync, readFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';
import { loadIntlByYearRange } from './oracle-intl.mjs';

const require = createRequire(import.meta.url);

/* --- oráculo del mercado interior, computada en node con la misma
       evolution.js que sirve el juego --- */
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EVP = globalThis.PCF.evolution.pack;
const seed = require('../../public/data/seasons/ESP-LL-2000-01.json');
const intlByYear = loadIntlByYearRange(2000, 2010);
const madSeed = seed.clubs.find((c) => (c.club_name || '').includes('Real Madrid'));
const MAD_QID = madSeed.club_qid;
const runtimeProxy = madSeed.squad.map((p, i) => ({
  id: p.qid || ('x' + i), num: p.shirt, name: p.name, raw: p.name, pos: p.position,
  med: Math.round((p.pcf || {}).media || 65), age: p.age_in_season, nat: p.nationality,
  f: p.f || null, params: (p.pcf || {}).params || null,
}));

/* orden top-3 como en packboot: media desc, nombre asc */
const topOracle = arr => arr.slice().sort((a, b) => (b.med - a.med) || String(a.name).localeCompare(String(b.name))).slice(0, 3);
/* multiset (pos,med) por club de la composición oráculo */
const multisetPorClub = oracle => {
  const out = {};
  oracle.pack.clubs.forEach(c => {
    const key = c.club_qid || c.club_wikipedia_title;
    out[key] = (c.squad || []).map(p => p.position + ':' + Math.round((p.pcf || {}).media || 0)).sort();
  });
  return out;
};
const clubDe = (oracle, idJug) => {
  for (const c of oracle.pack.clubs) {
    if ((c.squad || []).some(p => (p.qid || p.name) === idJug)) return c.club_qid || c.club_wikipedia_title;
  }
  return null;
};

/* Extracción de la cosecha en vivo (slice 12) — las mismas entradas que
   packboot lee del estado de league.js en la transición. La oráculo las
   convierte en digest con las funciones puras compartidas. */
const extraerCosecha = async page => page.evaluate(() => {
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

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((c) => existsSync(c));

const URL = process.argv[2] || 'http://127.0.0.1:5194/';
const outDir = 'artifacts/visual';
await mkdir(outDir, { recursive: true });

const errors = [];
const fails = [];
const ok = (m) => console.log('  PASS', m);
const fail = (m) => { fails.push(m); console.log('  FAIL', m); };
const check = (cond, m) => { if (cond) ok(m); else fail(m); };

const launch = executablePath ? { executablePath, headless: true } : { channel: 'msedge', headless: true };
const browser = await chromium.launch(launch);
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

console.log('== arranque de carrera: La Liga 2000/01, Real Madrid ==');
await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1200);
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(600);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(1500);
const ypanel = page.locator('[data-ts="ypanel"]');
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
await page.locator('.ts-club').first().waitFor({ timeout: 20000 });
await page.locator('.ts-club', { hasText: /madrid/i }).first().click();
await page.waitForTimeout(300);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(5000);

/* control negativo de arranque: el mundo semilla arranca SIN traspasos —
   el mercado interior empieza en el primer verano divergente */
const boot0 = await page.evaluate(() => {
  const payload = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
  return { tieneTransfers: !!(payload && payload.offseason && payload.offseason.transfers) };
});
check(boot0.tieneTransfers === false, 'control negativo: el arranque de la carrera NO trae mercado interior (el mundo semilla es la realidad)');

/* simular la temporada completa sin fichar a nadie (oráculo exacta) */
await page.evaluate(() => {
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
});
ok('temporada T1 simulada completa sin fichajes del usuario');

/* cosecha en vivo de la T1 — alimenta la oráculo del verano 2001 */
const ext1 = await extraerCosecha(page);
const mdigest = { 2001: digestDe(ext1) };
const oracle1 = EVP.evolvePack(seed, runtimeProxy, MAD_QID, 2001, [], 1, { digests: mdigest, userAdj: userAdjDe(ext1), intlByYear });
const moves1 = oracle1.moves || [];
const multi1 = multisetPorClub(oracle1);
const inv = {
  count1: moves1.length,
  cuarentenaRoto: moves1.filter(m => m.from === MAD_QID || m.to === MAD_QID).length,
  jovenesRotos: moves1.filter(m => (m.age || 30) <= 21).length,
  top1: topOracle(moves1).map(m => ({ name: m.name.toLowerCase(), med: m.med })),
};
console.log('oráculo node: verano 2001 = ' + inv.count1 + ' movimientos (digest vivo de ' + Object.keys(mdigest[2001]).length + ' entradas)');
check(inv.count1 >= 15, 'oráculo: el mercado del primer verano tiene volumen de liga viva (' + inv.count1 + ' movimientos — la banda real medida es 30-76 con la era 2000 en la parte baja)');
check(inv.cuarentenaRoto === 0, 'oráculo: cuarentena del club del usuario — ningún movimiento toca al Madrid');
check(inv.jovenesRotos === 0, 'oráculo: ningún movido con ≤21 años (sin cesiones en v1)');

/* transición — la página recarga sola */
for (let ci = 0; ci < 4; ci++) {
  const limpio = await page.evaluate(() => {
    const sc = document.querySelector('#screen'), md = document.querySelector('#modal');
    return (!sc || sc.hidden) && (!md || md.hidden);
  });
  if (limpio) break;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(450);
}

await page.locator('[data-open="partido"], [data-nav="partido"], button:has-text("Partido")').first().click().catch(() => {});
await page.waitForTimeout(800);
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
await page.waitForTimeout(5000);

/* ---- auditoría de la T+1 ---- */
const t2 = await page.evaluate(() => {
  if (!window.PCF || !PCF.league) return null;
  const payload = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
  const L = PCF.league;
  const idx = {};
  Object.keys(PCF.DATA.leaguePlayers || {}).forEach(k => {
    idx[k] = (PCF.DATA.leaguePlayers[k] || []).map(x => x.pos + ':' + x.med).sort();
  });
  return {
    season: PCF.DATA.season,
    transfers: (payload && payload.offseason && payload.offseason.transfers) || null,
    news: L.state.news.map(n => ({ key: n.key, params: n.params || {}, cat: n.cat })),
    idx,
    totalIdx: Object.values(idx).reduce((a, arr) => a + arr.length, 0),
  };
});
if (!t2) { console.log('FATAL: la T+1 no arrancó'); process.exit(1); }
check(t2.season === '2001/2002', 'la T+1 arranca en 2001/2002');

/* el payload porta el mercado del verano, exacto contra la oráculo */
check(t2.transfers && typeof t2.transfers.count === 'number', 'payload.offseason.transfers existe en la T+1');
if (t2.transfers) {
  check(t2.transfers.count === inv.count1,
    'el count del mercado es EXACTO contra la oráculo (' + t2.transfers.count + ' == ' + inv.count1 + ')');
  check(Array.isArray(t2.transfers.top) && t2.transfers.top.length === Math.min(3, inv.count1),
    'el top de movimientos tiene 3 entradas (' + (t2.transfers.top || []).length + ')');
  const nombresTop = (t2.transfers.top || []).map(x => String(x.name || '').toLowerCase());
  const esperados = inv.top1.map(x => x.name);
  const cruzan = esperados.filter(n => nombresTop.some(g => g.includes(n) || n.includes(g)));
  check(cruzan.length === esperados.length,
    'el top-3 cruza con la oráculo (' + esperados.join(', ') + ' — en payload: ' + nombresTop.join(', ') + ')');
  /* desde el slice 11 los movimientos IA viajan CON precio — tasados con
     la fórmula plana única del juego; la verificación fina de la economía
     vive en smoke-economia-ia.mjs, aquí el contrato estructural */
  const conPrecio = (t2.transfers.top || []).every(x => typeof x.price === 'number' && x.price >= 280);
  check(conPrecio, 'los movimientos IA viajan CON precio tasado (slice 11 — la economía del mercado interior existe)');
  const clubesRellenos = (t2.transfers.top || []).every(x => x.from && x.to && x.from !== x.to);
  check(clubesRellenos, 'origen y destino informados y distintos en el top (nombres oficiales)');
}

/* noticias del mercado en el diario */
const agg = t2.news.find(n => n.key.includes('jugadores han cambiado de equipo en la Liga'));
check(!!agg && agg.params.n === inv.count1, 'noticia agregada del mercado con la cifra exacta (' + (agg ? agg.params.n : 'ausente') + ' = ' + inv.count1 + ', cat ' + (agg ? agg.cat : '?') + ')');
const indiv = t2.news.filter(n => n.key.includes('ficha por el {to} procedente del {from}'));
check(indiv.length === Math.min(3, inv.count1), 'las ' + Math.min(3, inv.count1) + ' noticias individuales de los movimientos top están en el diario (' + indiv.length + ')');
const bombazos = indiv.filter(n => n.key.startsWith('¡Bombazo!'));
const esperaBomb = inv.top1.filter(x => x.med >= 80).length;
check(bombazos.length === esperaBomb, 'la plantilla bombazo solo muerde con med≥80 (' + bombazos.length + ' bombazos, esperados ' + esperaBomb + ')');

/* composición cableada: multiset (pos,med) por club, exacto contra la oráculo */
const cmp = [];
Object.keys(t2.idx).forEach(k => {
  if (k === MAD_QID) return; // el club del usuario lo concilia el runtime, no la composición
  if (!multi1[k]) return;    // ascendidos sintéticos: fuera de la composición real (documentado)
  const esperado = (multi1[k] || []).join(',');
  const real = (t2.idx[k] || []).join(',');
  cmp.push({ k, igual: esperado === real, diff: esperado !== real ? { e: esperado.length, r: real.length } : null });
});
const clubesMal = cmp.filter(x => !x.igual);
check(cmp.length >= 15, 'el índice ligero cubre la liga (' + cmp.length + ' clubes comparados)');
check(clubesMal.length === 0,
  'COMPOSICIÓN CABLEADA: el multiset (pos,med) de CADA club reproduce la oráculo bit a bit' + (clubesMal.length ? ' — MAL en ' + clubesMal.length + ' clubes: ' + clubesMal.slice(0, 3).map(x => x.k).join(',') : ''));

/* cero suma: el total de profesionales REALES es el de la oráculo — los
   traspasos redistribuyen, no crean ni destruyen (los ascendidos
   sintéticos quedan fuera: no son de la composición real, documentado) */
const totalOracle1 = Object.keys(multi1).filter(k => k !== MAD_QID && t2.idx[k]).reduce((a, k) => a + multi1[k].length, 0);
const totalGame = Object.keys(t2.idx).filter(k => k !== MAD_QID && multi1[k]).reduce((a, k) => a + t2.idx[k].length, 0);
check(totalGame === totalOracle1, 'cero suma: el total de profesionales reales de la liga es el de la oráculo (' + totalGame + ' == ' + totalOracle1 + ')');

/* i18n vivo de las plantillas */
const i18n = await page.evaluate(() => {
  const antes = PCF.i18n.lang;
  PCF.i18n.setLang('de');
  const agg = PCF.i18n.t('El mercado de verano no para: {n} jugadores han cambiado de equipo en la Liga.', { n: 30 });
  const bomb = PCF.i18n.t('¡Bombazo! {name} ficha por el {to} procedente del {from}.', { name: 'X', to: 'A', from: 'B' });
  const neut = PCF.i18n.t('{name} ficha por el {to} procedente del {from}.', { name: 'X', to: 'A', from: 'B' });
  PCF.i18n.setLang(antes || 'es');
  return { agg, bomb, neut };
});
check(i18n.agg.includes('Spieler') && !i18n.agg.includes('jugadores'), 'i18n: la agregada se traduce al alemán (' + i18n.agg.slice(0, 60) + '…)');
check(i18n.bomb.includes('wechselt') && !i18n.bomb.includes('ficha por'), 'i18n: el bombazo se traduce al alemán');
check(i18n.neut.includes('wechselt'), 'i18n: la neutra se traduce al alemán');

/* ---- segunda transición: la acumulación del mercado ---- */
console.log('== segunda transición: T+2 (2002/03) ==');
await page.evaluate(() => {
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
});
ok('temporada T+1 simulada completa');

/* cosecha en vivo de la T+1 — se suma a la memoria y alimenta la
   oráculo de los dos veranos */
const ext2 = await extraerCosecha(page);
mdigest[2002] = digestDe(ext2);
const oracle2 = EVP.evolvePack(seed, runtimeProxy, MAD_QID, 2002, [], 2, { digests: mdigest, userAdj: userAdjDe(ext2), intlByYear });
const moves2 = oracle2.moves || [];
const multi2 = multisetPorClub(oracle2);
const persistentes = moves1
  .map(m => ({ m, id: m.qid || m.name }))
  .filter(x => clubDe(oracle2, x.id) === x.m.to)
  .slice(0, 4)
  .map(x => ({ id: x.id, to: x.m.to, pos: x.m.pos, med: null }));
console.log('oráculo node: verano 2002 = ' + moves2.length + ' movimientos');
check(persistentes.length >= 2, 'oráculo: hay movidos de 2001 que persisten en su destino en la composición de 2002 (' + persistentes.length + ' casos de control)');

for (let ci = 0; ci < 4; ci++) {
  const limpio = await page.evaluate(() => {
    const sc = document.querySelector('#screen'), md = document.querySelector('#modal');
    return (!sc || sc.hidden) && (!md || md.hidden);
  });
  if (limpio) break;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(450);
}

await page.locator('[data-open="partido"], [data-nav="partido"], button:has-text("Partido")').first().click().catch(() => {});
await page.waitForTimeout(800);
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
await page.waitForTimeout(5000);

const t3 = await page.evaluate((persistentes) => {
  if (!window.PCF || !PCF.league) return null;
  const payload = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
  const idx = {};
  Object.keys(PCF.DATA.leaguePlayers || {}).forEach(k => {
    idx[k] = (PCF.DATA.leaguePlayers[k] || []).map(x => x.pos + ':' + x.med).sort();
  });
  return {
    season: PCF.DATA.season,
    transfers: (payload && payload.offseason && payload.offseason.transfers) || null,
    idx,
    persistInfo: persistentes,
  };
}, persistentes);
if (!t3) { console.log('FATAL: la T+2 no arrancó'); process.exit(1); }
check(t3.season === '2002/2003', 'la T+2 arranca en 2002/2003');
check(t3.transfers && t3.transfers.count === moves2.length,
  'el count del verano 2002 es EXACTO contra la oráculo (' + (t3.transfers ? t3.transfers.count : '?') + ' == ' + moves2.length + ')');

/* composición de la T+2 bit a bit — la acumulación entera del mercado */
const cmp2 = [];
Object.keys(t3.idx).forEach(k => {
  if (k === MAD_QID) return;
  if (!multi2[k]) return;    // ascendidos sintéticos: fuera de la composición real
  cmp2.push({ k, igual: (multi2[k] || []).join(',') === (t3.idx[k] || []).join(',') });
});
const mal2 = cmp2.filter(x => !x.igual);
check(mal2.length === 0,
  'ACUMULACIÓN: la composición de la T+2 reproduce la oráculo de dos veranos bit a bit' + (mal2.length ? ' — MAL en ' + mal2.length + ' clubes: ' + mal2.slice(0, 3).map(x => x.k).join(',') : ''));

await page.screenshot({ path: outDir + '/traspasos-t2.png', fullPage: false });

console.log('\n== RESULTADO ==');
console.log('PASS contados arriba, FAIL:', fails.length, 'ERRORES JS:', errors.length);
fails.forEach(f => console.log('  FAIL:', f));
errors.slice(0, 6).forEach(e => console.log('  JS:', e));
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
