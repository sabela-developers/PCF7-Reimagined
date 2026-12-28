/* smoke-cesiones.mjs — e2e del SLICE 13 de ENTRE-TEMPORADAS:
   CESIONES IA INTRA-LIGA (la vía de minutos de los ≤23 del mundo).
   Diseño cerrado en docs/ENTRE-TEMPORADAS.md («Deuda de cesiones —
   MEDICIÓN EJECUTADA Y DISEÑO CERRADO») con los parámetros exactos del
   brazo ganador medido en tools/visual/mide-cesiones.mjs (bloque D).

   Verificación PRE-REGISTRADA del documento, en dos secciones:

   A) MECANISMO EN NODE (sin navegador):
      · volumen en [8,16]/verano de media a T+10 en la composición oráculo
      · 100% de cesiones con gap > 0 (escalón abajo estricto, media simple
        de plantilla origen − destino medida en situ tras cada paso)
      · solo ≤23 (la vía de los jóvenes por definición)
      · unicidad intacta en el mundo compuesto T+10 (excluido el duplicado
        preexistente de la semilla Q10547163, documentado en AGENTS.md)
      · determinismo bit a bit en node: dos corridas de la misma oráculo,
        mismas cesiones y misma firma del mundo
      · cuarentena del club del usuario en las dos direcciones (ni origen
        ni destino en 10 veranos)
      · salud reportada: la conversión a traspaso contra la referencia
        real del 12.1% — desde el slice 25 combina la conversión explícita
        del destino con la venta ordinaria del mercado interior

   B) CABLEADO END-TO-END (navegador — Madrid 2000/01, dos temporadas):
      · control negativo de arranque: sin cesiones en el payload inicial
      · payload.offseason.loans de la T+1 con count EXACTO contra la
        oráculo alimentada con el digest vivo extraído por evaluate
      · noticias en payload y diario: agregada del volumen + las dos de
        mayor media si med ≥ 70, categoría Liga
      · COMPOSICIÓN CABLEADA: multiset (pos,med) de CADA club reproduce
        la oráculo bit a bit — el cedido está en el club destino
      · LA PIEZA DELICADA: cirugía de digest — un cedido con 25 goles
        inyectados en el club destino modula EXACTAMENTE donde jugó:
        en la T+2 está de vuelta en el propietario con la media exacta
        de la oráculo CON digest, distinta de la curva pura
      · i18n vivo de las dos plantillas en alemán

   OJO harness: la oráculo usa la plantilla semilla del Madrid como proxy
   del runtime — exacta porque el usuario NO ficha en ninguna sección.
   El selector de temporada es un panel plegable ([data-ts="ypanel"]).
   Sale con código 1 si hay errores. Uso:
     node tools/visual/smoke-cesiones.mjs [url] */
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
const madSeed = seed.clubs.find((c) => (c.club_name || '').includes('Real Madrid'));
const MAD_QID = madSeed.club_qid;
const DUP_QID = 'Q10547163';   // duplicado preexistente de la semilla — excluido de unicidad
const runtimeProxy = madSeed.squad.map((p, i) => ({
  id: p.qid || ('x' + i), num: p.shirt, name: p.name, raw: p.name, pos: p.position,
  med: Math.round((p.pcf || {}).media || 65), age: p.age_in_season, nat: p.nationality,
  f: p.f || null, params: (p.pcf || {}).params || null,
}));
const keyOf = c => c.club_qid || c.club_wikipedia_title;
const medOf = p => Math.round((p.pcf || {}).media || 60);
const avgSimple = c => c.squad && c.squad.length ? c.squad.reduce((a, p) => a + medOf(p), 0) / c.squad.length : 60;
const intlByYear = loadIntlByYearRange(2000, 2010);
const multisetPorClub = oracle => {
  const out = {};
  oracle.pack.clubs.forEach(c => {
    out[keyOf(c)] = (c.squad || []).map(p => p.position + ':' + medOf(p)).sort();
  });
  return out;
};

const errors = [];
const fails = [];
const oks = [];
const ok = (m) => { oks.push(m); console.log('  PASS', m); };
const fail = (m) => { fails.push(m); console.log('  FAIL', m); };
const check = (cond, m) => { if (cond) ok(m); else fail(m); };

console.log('== A) mecanismo de las cesiones en node (composición continua, 10 veranos) ==');

/* composición continua paso a paso — el hilo del registro por ctx.loans,
   la misma mecánica que evolvePack pero con medición en situ tras cada
   verano (el gap hay que medirlo en el momento de la cesión, no a T+10) */
function corridaContinua() {
  const pool = EVP.namePoolOf(seed);
  const ctx = {
    pool, taken: new Set(pool.realNames),
    mineNames: new Set(runtimeProxy.map(p => String(p.name).toLowerCase())),
    loans: new Map(),
    winterSeen: new Set(),
    intlByYear,
  };
  const mine = new Set(runtimeProxy.map(p => p.qid).filter(Boolean));
  let mundo = JSON.parse(JSON.stringify(seed));
  const porVerano = [];
  const conversiones = { devueltos: 0, vendidos: 0 };
  for (let k = 1; k <= 10; k++) {
    const year = 2000 + k;
    const antes = new Map(ctx.loans);
    const st = EVP.evolveStep(mundo, year, MAD_QID, mine, ctx);
    mundo = st.pack;
    /* gap en situ: medias simples de plantilla tras el paso — la cesión
       se acaba de ejecutar como último acto, así que origen y destino
       son exactamente los del momento de la decisión */
    const medias = {};
    mundo.clubs.forEach(c => { medias[keyOf(c)] = avgSimple(c); });
    antes.forEach((reg, id) => {
      conversiones.devueltos++;
      if ((st.moves || []).some(m => (m.qid || m.name) === id && m.from === reg.owner)) conversiones.vendidos++;
    });
    porVerano.push({
      year,
      loans: (st.loanMoves || []).map(m => ({ ...m, gap: medias[m.from] - medias[m.to] })),
    });
  }
  return { mundo, porVerano, conversiones };
}

const R = corridaContinua();
const vols = R.porVerano.map(v => v.loans.length);
const todas = R.porVerano.flatMap(v => v.loans);
const mediaVol = vols.reduce((a, b) => a + b, 0) / vols.length;
console.log('  volumen por verano: ' + vols.join(',') + ' (media ' + mediaVol.toFixed(1) + ', total ' + todas.length + ')');
check(mediaVol >= 8 && mediaVol <= 16, 'volumen en [8,16]/verano de media a T+10 (' + mediaVol.toFixed(1) + ' — banda intra-liga real madura 9-15)');
check(todas.length > 0 && todas.every(m => m.gap > 0), '100% de cesiones con gap > 0 — escalón abajo estricto (' + todas.filter(m => m.gap > 0).length + '/' + todas.length + ')');
check(todas.every(m => m.age <= 23), 'solo ≤23: la cesión es la vía de los jóvenes por definición (máxima edad vista ' + Math.max(...todas.map(m => m.age)) + ')');
check(todas.every(m => m.age >= 18), 'solo ≥18: profesionales en edad de cesión (mínima edad vista ' + Math.min(...todas.map(m => m.age)) + ')');
check(todas.every(m => m.from !== MAD_QID && m.to !== MAD_QID), 'cuarentena del club del usuario en las dos direcciones — ni origen ni destino en 10 veranos (' + todas.length + ' cesiones)');
/* topes: nunca más de 2 salientes ni 2 entrantes por club y verano */
let topesMal = 0;
R.porVerano.forEach(v => {
  const sal = {}, ent = {};
  v.loans.forEach(m => { sal[m.from] = (sal[m.from] || 0) + 1; ent[m.to] = (ent[m.to] || 0) + 1; });
  Object.values(sal).concat(Object.values(ent)).forEach(n => { if (n > 2) topesMal++; });
});
check(topesMal === 0, 'topes de 2 salientes y 2 entrantes por club y verano respetados en los 10 veranos');

/* unicidad en el mundo compuesto T+10 */
const vistos = {}, reps = [];
R.mundo.clubs.forEach(c => (c.squad || []).forEach(p => {
  const id = p.qid || p.name;
  if (id === DUP_QID) return;
  if (vistos[id]) reps.push(id); else vistos[id] = 1;
}));
check(reps.length === 0, 'unicidad intacta en el mundo compuesto T+10 (' + reps.length + ' repetidos, excluido el duplicado preexistente de la semilla)');

/* determinismo bit a bit: dos corridas idénticas */
const R2 = corridaContinua();
const firma = r => JSON.stringify({
  loans: r.porVerano.map(v => v.loans.map(m => [m.qid || m.name, m.from, m.to])),
  mundo: r.mundo.clubs.map(c => (c.squad || []).map(p => (p.qid || p.name) + ':' + medOf(p)).join(',')),
});
check(firma(R) === firma(R2), 'determinismo bit a bit en node: dos corridas de la misma oráculo, mismas cesiones y mismo mundo');

/* salud: conversión a traspaso del que vuelve — desde el slice 25 la
   pieza explícita del destino convive con la venta ordinaria del mercado
   interior. Referencia real medida en la SQLite: 12.1%. */
const tasa = R.conversiones.devueltos ? 100 * R.conversiones.vendidos / R.conversiones.devueltos : 0;
console.log('  salud: ' + R.conversiones.vendidos + ' conversiones a traspaso de ' + R.conversiones.devueltos + ' devoluciones — tasa compuesta ' + tasa.toFixed(1) + '% (referencia real 12.1%)');
check(R.conversiones.vendidos > 0, 'la conversión a traspaso EXISTE como desenlace de la composición (' + R.conversiones.vendidos + ' casos — explícita del destino o venta ordinaria)');

/* devolución verificada en la oráculo de un paso: el cedido del primer
   verano está en el destino en T+1 y vuelve al propietario en T+2 (o sale
   por la vía emergente — la recomposición lo decide bit a bit) */
const oracle1pure = EVP.evolvePack(JSON.parse(JSON.stringify(seed)), runtimeProxy, MAD_QID, 2001, [], 1, { intlByYear });
const prestamoControl = (oracle1pure.loans || [])[0];
check(!!prestamoControl, 'la oráculo del primer verano produce cesiones (' + (oracle1pure.loans || []).length + ')');
if (prestamoControl) {
  const idCtl = prestamoControl.qid || prestamoControl.name;
  const dondeEn1 = oracle1pure.pack.clubs.find(c => (c.squad || []).some(p => (p.qid || p.name) === idCtl));
  check(dondeEn1 && keyOf(dondeEn1) === prestamoControl.to, 'el cedido del verano 2001 está en el club DESTINO en el mundo de la T+1 (' + prestamoControl.name + ')');
  const oracle2pure = EVP.evolvePack(JSON.parse(JSON.stringify(seed)), runtimeProxy, MAD_QID, 2002, [], 2, { intlByYear });
  const dondeEn2 = oracle2pure.pack.clubs.find(c => (c.squad || []).some(p => (p.qid || p.name) === idCtl));
  const k2 = dondeEn2 ? keyOf(dondeEn2) : null;
  const recedido = (oracle2pure.loans || []).some(m => (m.qid || m.name) === idCtl);
  const vendidoCtl = (oracle2pure.moves || []).some(m => (m.qid || m.name) === idCtl);
  check(k2 === prestamoControl.from || recedido || vendidoCtl || k2 !== prestamoControl.to,
    'duración UNA temporada: en la T+2 el cedido ya NO está en el club de cesión (vuelve, se re-cede o se vende — ' + (k2 === prestamoControl.from ? 'de vuelta en el propietario' : recedido ? 're-cedido, la recesión en cadena emerge' : vendidoCtl ? 'vendido o convertido en propiedad' : 'en ' + k2) + ')');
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

console.log('== B) cableado end-to-end: La Liga 2000/01, Real Madrid (dos temporadas) ==');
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

/* control negativo de arranque: el mundo semilla arranca SIN cesiones —
   la vía de minutos empieza en el primer verano divergente */
const boot0 = await page.evaluate(() => {
  const payload = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
  return { tieneLoans: !!(payload && payload.offseason && payload.offseason.loans) };
});
check(boot0.tieneLoans === false, 'control negativo: el arranque de la carrera NO trae cesiones (el mundo semilla es la realidad)');

/* extracción de la cosecha en vivo (slice 12) — las mismas entradas que
   packboot lee del estado de league.js en la transición */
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

/* cosecha viva de la T1 y oráculo del verano 2001 */
const ext1 = await extraerCosecha(page);
const mdigest = { 2001: digestDe(ext1) };
const oracle1 = EVP.evolvePack(seed, runtimeProxy, MAD_QID, 2001, [], 1, { digests: mdigest, userAdj: userAdjDe(ext1), intlByYear });
const loans1 = oracle1.loans || [];
const multi1 = multisetPorClub(oracle1);
console.log('oráculo node: verano 2001 = ' + loans1.length + ' cesiones (digest vivo de ' + Object.keys(mdigest[2001]).length + ' entradas)');
check(loans1.length >= 4, 'oráculo: el primer verano tiene volumen de cesiones de liga viva (' + loans1.length + ')');
check(loans1.every(m => m.from !== MAD_QID && m.to !== MAD_QID), 'oráculo: cuarentena del Madrid en el primer verano');
check(loans1.every(m => (m.age || 99) <= 23), 'oráculo: todos los cedidos del verano 2001 tienen ≤23 años');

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
  const idx = {};
  Object.keys(PCF.DATA.leaguePlayers || {}).forEach(k => {
    idx[k] = (PCF.DATA.leaguePlayers[k] || []).map(x => x.pos + ':' + x.med).sort();
  });
  return {
    season: PCF.DATA.season,
    teams: (PCF.DATA.teams || []).map(t => t.id),
    loans: (payload && payload.offseason && payload.offseason.loans) || null,
    news: PCF.league.state.news.map(n => ({ key: n.key, params: n.params || {}, cat: n.cat })),
    idx,
  };
});
if (!t2) { console.log('FATAL: la T+1 no arrancó'); process.exit(1); }
check(t2.season === '2001/2002', 'la T+1 arranca en 2001/2002');

/* el payload porta las cesiones del verano, exactas contra la oráculo */
check(t2.loans && typeof t2.loans.count === 'number', 'payload.offseason.loans existe en la T+1');
if (t2.loans) {
  check(t2.loans.count === loans1.length,
    'el count de cesiones es EXACTO contra la oráculo (' + t2.loans.count + ' == ' + loans1.length + ')');
  const esperadasTop = loans1.slice().sort((a, b) => (b.med - a.med) || String(a.name).localeCompare(String(b.name))).slice(0, 2).filter(x => x.med >= 70);
  check((t2.loans.top || []).length === esperadasTop.length,
    'el top individual son las cesiones de mayor media con med ≥ 70 (' + (t2.loans.top || []).length + ' == ' + esperadasTop.length + ')');
  const nombresTop = (t2.loans.top || []).map(x => String(x.name || '').toLowerCase());
  const cruzan = esperadasTop.filter(x => nombresTop.some(g => g.includes(x.name.toLowerCase()) || x.name.toLowerCase().includes(g)));
  check(cruzan.length === esperadasTop.length,
    'el top de cesiones cruza con la oráculo (' + esperadasTop.map(x => x.name).join(', ') + ')');
  check((t2.loans.top || []).every(x => x.med >= 70 && x.from && x.to && x.from !== x.to),
    'las individuales llevan med ≥ 70 y clubes origen/destino oficiales y distintos');
}

/* noticias de cesiones en el diario */
const aggL = t2.news.find(n => n.key.includes('jóvenes salen cedidos en busca de los minutos'));
check(!!aggL && aggL.params.n === loans1.length && aggL.cat === 'Liga',
  'noticia agregada del volumen con la cifra exacta (' + (aggL ? aggL.params.n : 'ausente') + ' == ' + loans1.length + ', categoría Liga)');
const indivL = t2.news.filter(n => n.key.includes('se marcha cedido al'));
const esperadasIndiv = loans1.slice().sort((a, b) => (b.med - a.med) || String(a.name).localeCompare(String(b.name))).slice(0, 2).filter(x => x.med >= 70).length;
check(indivL.length === esperadasIndiv, 'las noticias individuales de las cesiones top están en el diario (' + indivL.length + ' == ' + esperadasIndiv + ')');
check(indivL.every(n => n.cat === 'Liga'), 'las cesiones individuales son noticia de categoría Liga');
const devolNews = t2.news.filter(n => n.key.includes('vuelve') && n.key.includes('cedid'));
check(devolNews.length === 0, 'las devoluciones NO son noticia (la norma silenciosa, como en la realidad)');

/* composición cableada: multiset (pos,med) por club, exacto contra la
   oráculo — si un cedido no estuviera en su club de cesión, el multiset
   no cuadraría */
const cmp = [];
Object.keys(t2.idx).forEach(k => {
  if (k === MAD_QID) return;
  if (!multi1[k]) return;    // ascendidos sintéticos: fuera de la composición real (documentado)
  cmp.push({ k, igual: (multi1[k] || []).join(',') === (t2.idx[k] || []).join(',') });
});
const clubesMal = cmp.filter(x => !x.igual);
check(cmp.length >= 15, 'el índice ligero cubre la liga (' + cmp.length + ' clubes comparados)');
check(clubesMal.length === 0,
  'COMPOSICIÓN CABLEADA: el multiset (pos,med) de CADA club reproduce la oráculo bit a bit — el cedido está en el destino' + (clubesMal.length ? ' — MAL en ' + clubesMal.length + ' clubes: ' + clubesMal.slice(0, 3).map(x => x.k).join(',') : ''));

/* ---- LA PIEZA DELICADA: la modulación del cedido en el club destino ----
   Elegir el sujeto de la cirugía: un cedido de la oráculo cuyo club de
   destino está en la liga viva de la T+1 (los descendidos quedan fuera —
   honesto: la Segunda no se ve), que no sea portero (fuera del digest por
   diseño) y cuyo short sea único en la plantilla del destino compuesta.
   OJO de selección (flake cazada 2026-12-14 noche): el sujeto depende de
   la temporada simulada, que es aleatoria — y la verificación fina exige
   que la media con digest DIFIERA de la curva pura. Si el sujeto llega a
   su techo de potencial por curva natural (caso real medido: Álvaro Novo,
   pot 75 alcanzado en ambas oráculos — el techo es duro y la modulación
   no tiene dónde morder), el control es vacío y falla en falso. Por eso
   el filtro exige HUECO bajo el techo en la oráculo pura de la T+2
   (computable aquí: no depende de nada vivo — es la curva de siempre):
   si la curva pura no alcanza el pot, el +2 de la cirugía crece
   estrictamente más y la diferencia es observable seguro. */
const enLiga = loans1.filter(m => t2.teams.includes(m.to) && m.pos !== 'POR');
const oracleSel2pure = EVP.evolvePack(JSON.parse(JSON.stringify(seed)), runtimeProxy, MAD_QID, 2002, [], 2, { intlByYear });
const enOraclePure2 = (id) => {
  for (const c of oracleSel2pure.pack.clubs) {
    const pl = (c.squad || []).find(p => (p.qid || p.name) === id);
    if (pl) return pl;
  }
  return null;
};
let sujeto = null;
for (const m of enLiga.slice().sort((a, b) => b.med - a.med)) {
  const dstClub = oracle1.pack.clubs.find(c => keyOf(c) === m.to);
  if (!dstClub) continue;
  const shorts = (dstClub.squad || []).map(p => EV.shortName(p.name).toLowerCase());
  const corto = EV.shortName(m.name);
  if (shorts.filter(s => s === corto.toLowerCase()).length !== 1) continue;
  /* hueco bajo el techo en la curva pura de la T+2 — sin él la
     modulación no es observable y el control fino sería vacío */
  const idC = m.qid || m.name;
  const pure2 = enOraclePure2(idC);
  if (!pure2) continue;
  const potC = Math.round((pure2.pcf || {}).potencial_max || 99);
  if (medOf(pure2) >= potC) continue;
  sujeto = { ...m, short: corto };
  break;
}
check(!!sujeto, 'hay un cedido no portero en club de la liga viva con short único y hueco bajo el techo para la cirugía (' + (sujeto ? sujeto.name + ' → ' + sujeto.to : 'ninguno') + ')');

if (sujeto) {
  /* simular la temporada T+1 completa y operar: 25 goles inyectados al
     cedido EN EL CLUB DESTINO — la cirugía de digest como la de
     smoke-medias-rendimiento, pero la modulación debe morder DONDE JUGÓ */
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
  await page.evaluate((sj) => {
    const S = PCF.league.state;
    const k = sj.to + '|' + sj.short;
    /* la entrada conserva la forma completa de noteGoal (team/name/pos/g)
       — el render del Pichichi la lee entera; fijar solo g rompería la vista */
    const cur = S.pstats[k] || { team: sj.to, name: sj.short, pos: sj.pos, g: 0 };
    cur.g = 25;
    S.pstats[k] = cur;
  }, sujeto);
  ok('cirugía de digest aplicada: 25 goles al cedido en el club destino (' + sujeto.to + '|' + sujeto.short + ')');

  const ext2 = await extraerCosecha(page);
  mdigest[2002] = digestDe(ext2);
  /* la entrada del digest para el cedido existe y es positiva — quintil
     alto garantizado con 25 goles en cualquier demarcación de campo */
  const entradaCedido = mdigest[2002][sujeto.to + '|' + sujeto.short] || 0;
  check(entradaCedido > 0, 'el digest vivo recoge al cedido EN EL CLUB DESTINO con ajuste positivo (' + entradaCedido + ' — la clave es ' + sujeto.to + '|' + sujeto.short + ')');

  const oracle2 = EVP.evolvePack(seed, runtimeProxy, MAD_QID, 2002, [], 2, { digests: mdigest, userAdj: userAdjDe(ext2), intlByYear });
  const oracle2pure = EVP.evolvePack(seed, runtimeProxy, MAD_QID, 2002, [], 2, { digests: null, userAdj: null, intlByYear });
  const multi2 = multisetPorClub(oracle2);
  const multi2pure = multisetPorClub(oracle2pure);
  const idSj = sujeto.qid || sujeto.name;
  const enOracle = (or, id) => {
    for (const c of or.pack.clubs) {
      const pl = (c.squad || []).find(p => (p.qid || p.name) === id);
      if (pl) return { club: keyOf(c), med: medOf(pl), p: pl };
    }
    return null;
  };
  const enOr2 = enOracle(oracle2, idSj);
  const enOr2pure = enOracle(oracle2pure, idSj);
  check(!!enOr2, 'el cedido de la cirugía existe en la oráculo de la T+2');

  /* transición a la T+2 */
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

  const t3 = await page.evaluate(() => {
    if (!window.PCF || !PCF.league) return null;
    const payload = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
    const idx = {};
    Object.keys(PCF.DATA.leaguePlayers || {}).forEach(k => {
      idx[k] = (PCF.DATA.leaguePlayers[k] || []).map(x => ({ pos: x.pos, med: x.med, s: x.s }));
    });
    return {
      season: PCF.DATA.season,
      teams: (PCF.DATA.teams || []).map(t => t.id),
      idx,
      mdigest: (payload && payload.mdigest) || null,
      loans: (payload && payload.offseason && payload.offseason.loans) || null,
    };
  });
  if (!t3) { console.log('FATAL: la T+2 no arrancó'); process.exit(1); }
  check(t3.season === '2002/2003', 'la T+2 arranca en 2002/2003');

  /* composición cableada de la T+2 entera contra la oráculo con digest */
  const cmp2 = [];
  Object.keys(t3.idx).forEach(k => {
    if (k === MAD_QID) return;
    if (!multi2[k]) return;
    const esperado = (multi2[k] || []).join(',');
    const real = (t3.idx[k] || []).map(x => x.pos + ':' + x.med).sort().join(',');
    cmp2.push({ k, igual: esperado === real });
  });
  const mal2 = cmp2.filter(x => !x.igual);
  check(mal2.length === 0,
    'COMPOSICIÓN CABLEADA T+2: la acumulación de dos veranos (mercado + cesiones + devoluciones) reproduce la oráculo bit a bit' + (mal2.length ? ' — MAL en ' + mal2.length + ' clubes: ' + mal2.slice(0, 3).map(x => x.k).join(',') : ''));

  /* la verificación fina del cedido: dónde está y con qué media */
  if (enOr2) {
    const clubEnOracle = enOr2.club;
    /* en el juego: buscar su short en el índice del club que la oráculo dice */
    const listaGame = t3.idx[clubEnOracle] || [];
    const enGame = listaGame.find(x => x.s === sujeto.short);
    /* Rama de rotación: si el club que la oráculo manda bajó al final de
       la T+1, el jugador queda fuera de la división observada y el índice
       ligero no puede verlo — la abstracción honesta de siempre, no un
       fallo de cableado. La composición bit a bit de arriba es el control
       de los clubes visibles; aquí solo exigimos presencia cuando el club
       sigue en la liga viva. */
    if (!(t3.teams || []).includes(clubEnOracle)) {
      ok('el club que la oráculo manda para el cedido está fuera de la liga viva de la T+2 (' + clubEnOracle + ') — rama invisible de la rotación, sin cicatriz en el índice');
    } else {
      const convertidoSj = (oracle2.moves || []).some(m => (m.qid || m.name) === idSj && m.conversion);
      check(!!enGame, 'el cedido está en el club que la oráculo manda en la T+2 (' + clubEnOracle + (clubEnOracle === sujeto.from ? ' — DE VUELTA en el propietario tras la devolución' : clubEnOracle === sujeto.to ? (convertidoSj ? ' — CONVERTIDO: el destino lo compra en propiedad (slice 25)' : ' — sigue en el destino??') : ' — movido por el mercado interior') + ')');
    }
    if (enGame) {
      check(enGame.med === enOr2.med,
        'la media del cedido es EXACTAMENTE la de la oráculo CON digest (' + enGame.med + ' == ' + enOr2.med + ') — moduló donde jugó');
    }
    /* control de que la modulación mordió de verdad: la oráculo pura sin
       digest da otra media para él (los 25 goles pesan) */
    if (enOr2pure) {
      check(enOr2.med !== enOr2pure.med,
        'la modulación muerde EN EL DESTINO: la media con digest (' + enOr2.med + ') difiere de la curva pura (' + enOr2pure.med + ') — el cedido creció por lo que hizo donde jugó');
    }
    /* el destino de la cesión era el club correcto en el momento de la
       modulación: control estructural del diseño — la devolución ocurre
       DESPUÉS de la modulación, así que en T+2 ya no está cedido */
    check(clubEnOracle !== sujeto.to || (oracle2.loans || []).some(m => (m.qid || m.name) === idSj) || (oracle2.moves || []).some(m => (m.qid || m.name) === idSj && m.conversion),
      'la cesión duró UNA temporada: en la T+2 el jugador ya no está en el club de cesión salvo recesión en cadena o conversión explícita en propiedad (' + clubEnOracle + ')');
  }

  /* la memoria de rendimiento sigue viajando intacta con las dos temporadas */
  check(!!(t3.mdigest && t3.mdigest['2001'] && t3.mdigest['2002']), 'la memoria mdigest acumula las dos temporadas en el payload');
}

/* i18n vivo de las dos plantillas */
const i18n = await page.evaluate(() => {
  const antes = PCF.i18n.lang;
  PCF.i18n.setLang('de');
  const agg = PCF.i18n.t('{n} jóvenes salen cedidos en busca de los minutos que no tenían.', { n: 10 });
  const ind = PCF.i18n.t('{name} se marcha cedido al {to} — el {from} confía en que vuelva hecho un futbolista.', { name: 'X', to: 'A', from: 'B' });
  PCF.i18n.setLang(antes || 'es');
  return { agg, ind };
});
check(i18n.agg.includes('junge') && !i18n.agg.includes('jóvenes'), 'i18n: la agregada de cesiones se traduce al alemán (' + i18n.agg.slice(0, 70) + '…)');
check(i18n.ind.includes('Leihe') && !i18n.ind.includes('cedido'), 'i18n: la individual de cesión se traduce al alemán');

await page.screenshot({ path: outDir + '/cesiones-t2.png', fullPage: false });

console.log('\n== RESULTADO ==');
console.log('PASS:', oks.length, 'FAIL:', fails.length, 'ERRORES JS:', errors.length);
fails.forEach((f) => console.log('  FAIL:', f));
errors.slice(0, 6).forEach((e) => console.log('  JS:', e));
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
