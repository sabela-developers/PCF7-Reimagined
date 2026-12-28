/* smoke-medias-rendimiento.mjs — e2e del SLICE 12 de ENTRE-TEMPORADAS:
   EVOLUCIÓN DE MEDIAS POR RENDIMIENTO (la curva FIFA manda, el
   rendimiento de la temporada jugada modula). Diseño y parámetros
   cerrados por la medición de brazos en docs/ENTRE-TEMPORADAS.md
   (slice 12, brazo ganador q5x).

   Verifica, en dos secciones:

   A) MECANISMO EN NODE (sin navegador):
      · rivalDigest sintético exacto: umbrales por cuantiles con
        mínimos, guarda de expectativa en los negativos (el suplente de
        baja media sin goles NO se castiga; el titular de la ficción
        sí), porteros fuera, usuario fuera del digest pero dentro de la
        población
      · userAdjustments exacto: escalera de minutos en CRECIMIENTO
        (titular +1/+2, rotación 0, poco uso −1, año en blanco −2),
        prensa relativa en PRIME/DECLIVE con mínimo de partidos,
        modificador de goles, cap [−2,+2]
      · evolvePlayer con ajuste: caps del paso — total [−4,+5], pot
        techo duro, suelo 0 en CRECIMIENTO, techo +1 en DECLIVE
      · control negativo puro: evolvePack sin digests es bit a bit la
        curva de siempre

   B) CABLEADO END-TO-END (navegador — Madrid 2000/01):
      · cirugía de stats sobre la temporada simulada: un canterano
        titular con prensa alta, otro convocado sin minutos y un veterano
        con desastre de prensa — la cosecha se extrae EN VIVO por
        evaluate después de la cirugía y alimenta la oráculo en node
      · el digest que el juego guarda en el payload (mdigest) es
        EXACTAMENTE el que la oráculo computa con las mismas entradas
      · COMPOSICIÓN CABLEADA: el multiset (pos,med) de cada club de la
        liga reproduce la oráculo CON digest bit a bit — y NO reproduce
        la oráculo sin digest (la modulación muerde de verdad)
      · señal rica: el canterano titular crece más que el convocado sin
        minutos (con cifras exactas de la oráculo)
      · noticias ±2: brote del canterano y estancamiento del veterano en
        el diario; revelación rival cuando la textura la produce
      · i18n vivo de las tres plantillas en alemán

   Sale con código 1 si hay errores. Uso:
     node tools/visual/smoke-medias-rendimiento.mjs [url] */
import { existsSync, readFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';
import { loadIntlByYearRange } from './oracle-intl.mjs';

const require = createRequire(import.meta.url);

/* --- oráculo en node con la misma evolution.js que sirve el juego --- */
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EV = globalThis.PCF.evolution;
const EVP = EV.pack;
const seed = require('../../public/data/seasons/ESP-LL-2000-01.json');
const intlByYear = loadIntlByYearRange(2000, 2010);
const madSeed = seed.clubs.find((c) => (c.club_name || '').includes('Real Madrid'));
const MAD_QID = madSeed.club_qid;
const runtimeProxy = madSeed.squad.map((p, i) => ({
  id: p.qid || ('x' + i), num: p.shirt, name: p.name, raw: p.name, pos: p.position,
  med: Math.round((p.pcf || {}).media || 65), age: p.age_in_season, nat: p.nationality,
  f: p.f || null, params: (p.pcf || {}).params || null,
}));

const errors = [];
const fails = [];
const oks = [];
const ok = (m) => { oks.push(m); console.log('  PASS', m); };
const fail = (m) => { fails.push(m); console.log('  FAIL', m); };
const check = (cond, m) => { if (cond) ok(m); else fail(m); };

console.log('== A) mecanismo de la cosecha y el paso en node ==');

/* A1 — rivalDigest sintético exacto: población controlada a mano.
   20 delanteros con goles 0..19 escalonados (uno cada uno) en C1,
   medias altas en la mitad de arriba: los umbrales salen de la propia
   distribución. */
{
  const delGoles = [];
  for (let i = 0; i < 20; i++) delGoles.push({ s: 'D' + i, pos: 'DEL', med: 60 + (i >= 10 ? 15 : 0), g: i });
  const teams = ['C1', 'C2'];
  const leaguePlayers = {
    C1: delGoles.map(x => ({ s: x.s, pos: x.pos, med: x.med })),
    C2: [{ s: 'P1', pos: 'POR', med: 80 }],
  };
  const pstats = {};
  delGoles.forEach(x => { if (x.g) pstats['C1|' + x.s] = { g: x.g }; });
  const dig = EVP.rivalDigest({ teams, leaguePlayers, pstats, userTeam: 'C2', userSquad: [] });
  /* goles 0..19 — p80 interpolado = 15.2, p97 = 18.43, p20 = 3.8.
     mínimo DEL destacado 7, excelente 11: mandan los cuantiles. */
  const plus2 = Object.keys(dig).filter(k => dig[k] === 2).sort();
  const plus1 = Object.keys(dig).filter(k => dig[k] === 1).sort();
  const menos1 = Object.keys(dig).filter(k => dig[k] === -1).sort();
  check(plus2.length === 1 && plus2[0] === 'C1|D19', 'digest: excelente +2 solo para el extremo p97 (D19 con 19 goles) — ' + JSON.stringify(plus2));
  check(plus1.length === 3 && plus1.every((k, i) => k === 'C1|D' + (16 + i)), 'digest: destacados +1 exactamente los del quintil alto sin extremo (16,17,18) — ' + JSON.stringify(plus1));
  /* negativos: goles ≤ 3.8 y media ≥ mediana. Los de media alta son
     D10..D19 (75) — de ellos los que quedan bajo p20: ninguno (D10+
     tienen 10+ goles). Los de media baja (60) con pocos goles: guarda
     de expectativa — NO se castigan. */
  check(menos1.length === 0, 'digest: guarda de expectativa — los suplentes de baja media sin goles NO se castigan (' + menos1.length + ' negativos)');
  check(!Object.keys(dig).some(k => k.includes('P1')), 'digest: porteros fuera de la modulación rival aunque la población los incluya');
  check(!Object.keys(dig).some(k => k.startsWith('C2|')), 'digest: el club del usuario no recibe digest (la señal rica es su vía)');
  /* ahora subo las medias de los goleadores bajos para que la guarda
     sí muerda: D0..D9 con media 80 (titulares de la ficción en sequía) */
  const lp2 = { C1: delGoles.map(x => ({ s: x.s, pos: x.pos, med: x.g < 10 ? 80 : 60 })), C2: leaguePlayers.C2 };
  const dig2 = EVP.rivalDigest({ teams, leaguePlayers: lp2, pstats, userTeam: 'C2', userSquad: [] });
  const men2 = Object.keys(dig2).filter(k => dig2[k] === -1).sort();
  check(men2.length === 4 && men2.every((k, i) => k === 'C1|D' + i), 'digest: con media alta la sequía ≤p20 sí castiga — exactamente D0..D3 (' + JSON.stringify(men2) + ')');
}

/* A2 — userAdjustments exacto: escalera y prensa relativa */
{
  const ua = EVP.userAdjustments({
    jornadas: 38,
    squad: [
      { id: 'titular', pos: 'DEL', age: 20, pj: 36, g: 3, notaN: 36, notaSum: 216 },   // nota 6.0
      { id: 'explosion', pos: 'MED', age: 21, pj: 36, g: 2, notaN: 36, notaSum: 306 }, // nota 8.5 — sube a +2 por prensa
      { id: 'rotacion', pos: 'DEF', age: 22, pj: 16, g: 0, notaN: 16, notaSum: 96 },
      { id: 'poco', pos: 'MED', age: 20, pj: 6, g: 0, notaN: 6, notaSum: 36 },
      { id: 'blanco', pos: 'DEL', age: 19, pj: 1, g: 0, notaN: 1, notaSum: 6 },
      { id: 'primeok', pos: 'MED', age: 27, pj: 36, g: 3, notaN: 36, notaSum: 252 },   // nota 7.0 — la mejor del grupo prime
      { id: 'primemal', pos: 'DEL', age: 28, pj: 36, g: 0, notaN: 36, notaSum: 144 },  // nota 4.0 — desastre con sequía
      { id: 'herido', pos: 'DEF', age: 29, pj: 2, g: 0, notaN: 2, notaSum: 12 },       // sin mínimo: no-temporada
    ],
  });
  check(ua.titular === 1, 'señal rica: canterano titular crece +1 sobre la curva');
  check(ua.explosion === 2, 'señal rica: titular con prensa excepcional explota +2');
  check(ua.rotacion === undefined, 'señal rica: rotación (share 0.42) sin ajuste — la curva sola');
  check(ua.poco === -1, 'señal rica: poco uso frena −1');
  check(ua.blanco === -2, 'señal rica: año en blanco −2 (el suelo de fase lo deja en estancamiento, nunca en pérdida)');
  check(ua.primeok === 1 || ua.primeok === 2, 'señal rica: prime con mejor prensa relativa sube (' + ua.primeok + ')');
  check(ua.primemal === -2, 'señal rica: desastre de prensa con sequía −2 — solo aquí existe el −2, la evidencia lo sostiene');
  check(ua.herido === undefined, 'señal rica: sin mínimo de partidos no hay ajuste — la lesión larga es no-temporada');
}

/* A3 — evolvePlayer con ajuste: las caps del paso */
{
  /* entrada entera: un prime con trecho al techo (curva +1) recibe el
     +2 completo — diff exacto +2 contra su curva sola */
  const prime = { name: 'M', qid: 'QM', age_in_season: 26, pcf: { media: 80, potencial_max: 86, career_phase: 'PRIME', params: null } };
  const sinAdj = EV.evolvePlayer(JSON.parse(JSON.stringify(prime)), 'MED', 0);
  const con2 = EV.evolvePlayer(JSON.parse(JSON.stringify(prime)), 'MED', 2);
  check(con2.pcf.media === sinAdj.pcf.media + 2, 'paso: el ajuste entra entero en el dm de la curva (' + sinAdj.pcf.media + ' → ' + con2.pcf.media + ' con +2)');
  /* cap total anual: un joven con curva fuerte + el +2 choca en el +5 */
  const base = { name: 'X', qid: 'Q1', age_in_season: 20, pcf: { media: 70, potencial_max: 90, career_phase: 'CRECIMIENTO', params: null } };
  const curvaSola = EV.evolvePlayer(JSON.parse(JSON.stringify(base)), 'DEL', 0);
  const con2j = EV.evolvePlayer(JSON.parse(JSON.stringify(base)), 'DEL', 2);
  const dmCurva = curvaSola.pcf.media - 70;
  const esperadoCap = 70 + Math.min(dmCurva + 2, 5);
  check(con2j.pcf.media === esperadoCap, 'paso: cap total anual [−4,+5] — la curva +' + dmCurva + ' con +2 no pasa de +5 (' + con2j.pcf.media + ' == ' + esperadoCap + ')');
  const neg = EV.evolvePlayer(JSON.parse(JSON.stringify(base)), 'DEL', -9);
  check(neg.pcf.media === 70, 'paso: suelo 0 en CRECIMIENTO — ni el peor ajuste hace perder media al joven (' + neg.pcf.media + ')');
  const vet = { name: 'V', qid: 'Q2', age_in_season: 30, pcf: { media: 80, potencial_max: 95, career_phase: 'DECLIVE', params: null } };
  const vetPos = EV.evolvePlayer(JSON.parse(JSON.stringify(vet)), 'MED', 9);
  check(vetPos && vetPos.pcf.media <= 81, 'paso: techo +1 en DECLIVE — el veterano que aguanta no crece más allá (' + (vetPos && vetPos.pcf.media) + ')');
  const pot = { name: 'P', qid: 'Q3', age_in_season: 20, pcf: { media: 88, potencial_max: 89, career_phase: 'CRECIMIENTO', params: null } };
  const potPos = EV.evolvePlayer(JSON.parse(JSON.stringify(pot)), 'DEL', 2);
  check(potPos.pcf.media <= 89, 'paso: potencial_max es techo duro incluso con ajuste (' + potPos.pcf.media + ')');
}

/* A4 — control negativo puro: sin digests el paso es la curva de siempre */
{
  const oA = EVP.evolvePack(seed, runtimeProxy, MAD_QID, 2001, [], 1, { intlByYear });
  const oB = EVP.evolvePack(seed, runtimeProxy, MAD_QID, 2001, [], 1, { digests: null, userAdj: null, intlByYear });
  const firma = w => JSON.stringify(w.pack.clubs.map(c => (c.squad || []).map(p => Math.round((p.pcf || {}).media || 0))));
  check(firma(oA) === firma(oB), 'control negativo: evolvePack sin digest de rendimiento reproduce bit a bit el mismo mundo con invierno — no hay ruido extra');
}

/* ================= B) cableado end-to-end ================= */
const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((c) => existsSync(c));
const URL = process.argv[2] || 'http://127.0.0.1:5194/';
const outDir = 'artifacts/visual';
await mkdir(outDir, { recursive: true });

console.log('== B) cableado end-to-end: La Liga 2000/01, Real Madrid ==');
const launch = executablePath ? { executablePath, headless: true } : { channel: 'msedge', headless: true };
const browser = await chromium.launch(launch);
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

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

/* control negativo de arranque: sin digest en el payload inicial */
const boot0 = await page.evaluate(() => {
  const payload = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
  return { mdigest: !!(payload && payload.mdigest) };
});
check(boot0.mdigest === false, 'control negativo: el arranque de la carrera NO trae memoria de rendimiento');

/* elegir a los sujetos de la cirugía en la plantilla viva */
const sujetos = await page.evaluate(() => {
  const sq = PCF.league.state.squad.map(p => ({ id: p.id, name: p.name, age: p.age, pos: p.pos, med: p.med }));
  const jovenes = sq.filter(p => p.age <= 23);
  const veteranos = sq.filter(p => p.age >= 27 && (p.pos === 'DEL' || p.pos === 'MED'));
  return {
    perla: jovenes[0] || null,
    sombra: jovenes[1] || null,
    veterano: veteranos[veteranos.length - 1] || null,
    total: sq.length,
  };
});
check(!!(sujetos.perla && sujetos.sombra), 'hay dos canteranos para el control de la señal rica (' + (sujetos.perla || {}).name + ' vs ' + (sujetos.sombra || {}).name + ')');
check(!!sujetos.veterano, 'hay un veterano de ataque/medio para el desastre de prensa (' + (sujetos.veterano || {}).name + ')');

/* simular la temporada completa sin fichar a nadie */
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

/* CIRUGÍA de stats antes de la cosecha: la perla titular con prensa
   excelente, la sombra convocada sin minutos y el veterano con desastre
   de prensa. La extracción viva y la cosecha del juego leen lo mismo. */
await page.evaluate((sj) => {
  const S = PCF.league.state;
  const pon = (id, pj, g, notaN, notaSum) => {
    S.stats[id] = { pj, mj: pj * 90, poses: 0, jp: 0, g, tiros: 0, pases: 0, entradas: 0, paradas: 0, ta: 0, exp: 0 };
    S.ratings[id] = { n: notaN, sum: notaSum, last: [], best: null, worst: null };
  };
  if (sj.perla) pon(sj.perla.id, 36, 8, 36, 324);      // nota 9.0 — titular excepcional
  if (sj.sombra) pon(sj.sombra.id, 0, 0, 0, 0);        // año en blanco
  if (sj.veterano) pon(sj.veterano.id, 36, 0, 36, 108); // nota 3.0 — desastre con sequía
}, sujetos);
ok('cirugía de stats aplicada (perla titular, sombra en blanco, veterano en desastre)');

/* extracción EN VIVO de las entradas de la cosecha, antes de cerrar */
const ext = await page.evaluate(() => {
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
    squadViva: (S.squad || []).map(p => ({ id: p.id, name: p.name, med: p.med, age: p.age })),
  };
});

/* la oráculo se alimenta con lo extraído — la misma función pura */
const digVivo = EVP.rivalDigest({
  teams: ext.teams, leaguePlayers: ext.leaguePlayers, pstats: ext.pstats,
  userTeam: ext.userTeam, userSquad: ext.userSquadLite,
});
const adjVivo = EVP.userAdjustments({ squad: ext.userFull, jornadas: ext.jornadas });
const mdigest = { 2001: digVivo };
const oracleD = EVP.evolvePack(seed, runtimeProxy, MAD_QID, 2001, [], 1, { digests: mdigest, userAdj: adjVivo, intlByYear });
const oracle0 = EVP.evolvePack(seed, runtimeProxy, MAD_QID, 2001, [], 1, { intlByYear });
const multi = oracle => {
  const out = {};
  oracle.pack.clubs.forEach(c => {
    const key = c.club_qid || c.club_wikipedia_title;
    out[key] = (c.squad || []).map(p => p.position + ':' + Math.round((p.pcf || {}).media || 0)).sort();
  });
  return out;
};
const multiD = multi(oracleD);
const multi0 = multi(oracle0);
/* las expectativas de la señal rica sobre los sujetos de la cirugía */
const adjPerla = adjVivo[sujetos.perla ? sujetos.perla.id : ''] || 0;
const adjSombra = adjVivo[sujetos.sombra ? sujetos.sombra.id : ''] || 0;
const adjVet = adjVivo[sujetos.veterano ? sujetos.veterano.id : ''] || 0;
check(adjPerla === 2, 'oráculo de la señal rica: la perla titular con prensa 9.0 recibe +2 (recibido ' + adjPerla + ')');
check(adjSombra === -2 || adjSombra === -1, 'oráculo de la señal rica: la sombra sin minutos recibe ajuste negativo (' + adjSombra + ')');
check(adjVet === -2, 'oráculo de la señal rica: el veterano con prensa 3.0 y sequía recibe −2, el desastre (recibido ' + adjVet + ')');
const nEntradas = Object.keys(digVivo).length;
check(nEntradas > 10, 'el digest rival de la temporada viva tiene textura (' + nEntradas + ' entradas — la medida de brazos daba ~28% de ajustados)');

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

const t2 = await page.evaluate(() => {
  if (!window.PCF || !PCF.league) return null;
  const payload = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
  const idx = {};
  Object.keys(PCF.DATA.leaguePlayers || {}).forEach(k => {
    idx[k] = (PCF.DATA.leaguePlayers[k] || []).map(x => x.pos + ':' + x.med).sort();
  });
  return {
    season: PCF.DATA.season,
    mdigest: (payload && payload.mdigest) || null,
    brokes: (payload && payload.offseason && payload.offseason.brokes) || [],
    news: PCF.league.state.news.map(n => ({ key: n.key, params: n.params || {}, cat: n.cat })),
    idx,
    squad: PCF.league.state.squad.map(p => ({ id: p.id, name: p.name, med: p.med, age: p.age })),
  };
});
if (!t2) { console.log('FATAL: la T+1 no arrancó'); process.exit(1); }
check(t2.season === '2001/2002', 'la T+1 arranca en 2001/2002');

/* B1 — el digest que el juego guardó es exactamente el de la oráculo */
check(!!(t2.mdigest && t2.mdigest['2001']), 'la memoria de rendimiento viaja en el payload (mdigest.2001 presente)');
if (t2.mdigest && t2.mdigest['2001']) {
  const a = JSON.stringify(Object.keys(digVivo).sort().map(k => [k, digVivo[k]]));
  const b = JSON.stringify(Object.keys(t2.mdigest['2001']).sort().map(k => [k, t2.mdigest['2001'][k]]));
  check(a === b, 'el digest cosechado por el juego es EXACTAMENTE el de la oráculo con las mismas entradas (' + Object.keys(digVivo).length + ' entradas)');
}

/* B2 — composición cableada bit a bit contra la oráculo CON digest */
const cmp = [];
Object.keys(t2.idx).forEach(k => {
  if (k === MAD_QID) return;
  if (!multiD[k]) return;
  cmp.push({ k, igual: (multiD[k] || []).join(',') === (t2.idx[k] || []).join(',') });
});
const malD = cmp.filter(x => !x.igual);
check(malD.length === 0,
  'COMPOSICIÓN CABLEADA: el multiset (pos,med) de CADA club reproduce la oráculo CON digest bit a bit' + (malD.length ? ' — MAL en ' + malD.length + ' clubes: ' + malD.slice(0, 3).map(x => x.k).join(',') : ''));

/* B3 — control negativo: la composición NO es la del mundo sin digest de rendimiento */
const cmp0 = [];
Object.keys(t2.idx).forEach(k => {
  if (k === MAD_QID || !multi0[k]) return;
  cmp0.push({ k, igual: (multi0[k] || []).join(',') === (t2.idx[k] || []).join(',') });
});
const iguales0 = cmp0.filter(x => x.igual).length;
check(iguales0 < cmp0.length,
  'control negativo: la composición del juego NO reproduce el mundo sin digest de rendimiento — la modulación muerde de verdad (' + (cmp0.length - iguales0) + ' clubes difieren de ' + cmp0.length + ')');

/* B4 — la señal rica del usuario en las medias de la T+1 */
const medSemilla = {};
madSeed.squad.forEach(p => { medSemilla[p.qid || p.name] = Math.round((p.pcf || {}).media || 65); });
const enJuego = id => (t2.squad.find(p => p.id === id) || {}).med;
const dPerla = enJuego(sujetos.perla.id) - (medSemilla[sujetos.perla.id] || 0);
const dSombra = enJuego(sujetos.sombra.id) - (medSemilla[sujetos.sombra.id] || 0);
check(dPerla > dSombra,
  'señal rica end-to-end: la perla titular crece más que la convocada sin minutos (+' + dPerla + ' vs +' + dSombra + ' sobre la semilla)');
/* exactitud contra la oráculo: la conciliación del usuario también se
   reproduce — los dos canteranos con su media exacta de la oráculo */
const oracleMio = {};
(oracleD.pack.clubs.find(c => (c.club_qid || c.club_wikipedia_title) === MAD_QID).squad || []).forEach(p => {
  oracleMio[p.qid || p.name] = Math.round((p.pcf || {}).media || 0);
});
check(enJuego(sujetos.perla.id) === oracleMio[sujetos.perla.id],
  'la media de la perla es EXACTAMENTE la de la oráculo (' + enJuego(sujetos.perla.id) + ' == ' + oracleMio[sujetos.perla.id] + ')');
check(enJuego(sujetos.sombra.id) === oracleMio[sujetos.sombra.id],
  'la media de la sombra es EXACTAMENTE la de la oráculo (' + enJuego(sujetos.sombra.id) + ' == ' + oracleMio[sujetos.sombra.id] + ')');

/* B5 — noticias ±2 en el payload y el diario */
const broteMio = t2.brokes.find(b => b.mine && b.kind === 'brote');
const estancoMio = t2.brokes.find(b => b.mine && b.kind === 'estancamiento');
check(!!broteMio, 'el payload porta el brote de la perla (+2 de la señal rica)');
check(!!estancoMio, 'el payload porta el estancamiento del veterano (−2 de la señal rica)');
const newsBrote = t2.news.find(n => n.key.includes('da un salto de nivel tras cuajar una temporada excelente'));
const newsEstanco = t2.news.find(n => n.key.includes('es para olvidar'));
check(!!newsBrote && /perla|salto/i.test(newsBrote.key) && newsBrote.cat === 'Club', 'el diario siembra la noticia de brote de la perla en categoría Club');
check(!!newsEstanco && newsEstanco.cat === 'Club', 'el diario siembra la noticia de estancamiento del veterano en categoría Club');
const broteRivalNews = t2.news.filter(n => n.key.includes('salto de nivel evidente'));
ok('brotes rivales en el diario: ' + broteRivalNews.length + ' (textura de la temporada — no hay cifra garantizada por diseño)');

/* B6 — i18n vivo de las tres plantillas */
const i18n = await page.evaluate(() => {
  const antes = PCF.i18n.lang;
  PCF.i18n.setLang('de');
  const brote = PCF.i18n.t('{name} da un salto de nivel tras cuajar una temporada excelente.', { name: 'X' });
  const estanco = PCF.i18n.t('La temporada de {name} es para olvidar: ni la prensa ni los números le respaldan y su progresión se resiente.', { name: 'X' });
  const rival = PCF.i18n.t('{name} cuaja una temporada excelente en el {club} y da un salto de nivel evidente.', { name: 'X', club: 'Y' });
  PCF.i18n.setLang(antes || 'es');
  return { brote, estanco, rival };
});
check(i18n.brote.includes('Saison') && !i18n.brote.includes('temporada'), 'i18n: la noticia de brote se traduce al alemán');
check(i18n.estanco.includes('Vergessen') && !i18n.estanco.includes('prensa'), 'i18n: la noticia de estancamiento se traduce al alemán');
check(i18n.rival.includes('Saison') && i18n.rival.includes('Y'), 'i18n: la noticia de brote rival se traduce al alemán con el club interpolado');

await page.screenshot({ path: outDir + '/medias-rendimiento-t2.png', fullPage: false });

console.log('\n== RESULTADO ==');
console.log('PASS:', oks.length, 'FAIL:', fails.length, 'ERRORES JS:', errors.length);
fails.forEach((f) => console.log('  FAIL:', f));
errors.slice(0, 6).forEach((e) => console.log('  JS:', e));
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
