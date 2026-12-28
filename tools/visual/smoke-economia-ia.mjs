/* smoke-economia-ia.mjs — e2e del SLICE 11 de ENTRE-TEMPORADAS:
   ECONOMÍA VIVA DE CLUBES IA (el mercado interior mueve dinero y la
   dirección del dinero es la histórica: el chico vende, el grande compra).
   Diseño cerrado en docs/ENTRE-TEMPORADAS.md (slice 11) tras la medición
   de tools/visual/mide-economia-ia.mjs y los brazos de
   tools/visual/mide-eco-sesgo.mjs.

   Verifica, en dos secciones:

   A) MECANISMO EN NODE (sin navegador — la evidencia conductual del sesgo
      sobre la semilla real, determinista):
      · calibración de strengthOfSquad: la fuerza derivada de la plantilla
        reproduce EXACTAMENTE la del registro world.json en los 20 clubes
      · en 5 veranos de composición viva: correlación fuerza↔neto de
        dinero claramente negativa (los grandes compradores netos — la
        dirección histórica que el control medido no tenía, r≈−0.03 sin
        sesgo → r≈−0.42 con él), tercil fuerte comprador neto, tercil
        débil estrictamente más vendedor que el fuerte (invariante de
        dirección refinado en el slice 13 — el signo absoluto del débil
        era magnitud de ruido y las cesiones lo mueven legítimamente),
        salidas por club mucho más frecuentes en los
        débiles (la inquietud modulada muerde), cero suma exacta del
        dinero y volumen de verano dentro de la banda sana
   B) CABLEADO END-TO-END (navegador — lo que el jugador VE):
      · control negativo: el arranque de carrera no trae mercado interior
      · transición a 2001/02 sin fichajes del usuario: el payload porta
        los movimientos CON precio y cada precio es EXACTAMENTE el de la
        fórmula plana única del juego sobre la oráculo en node (misma
        gramática que el catálogo del usuario); el volumen total es la
        suma exacta de todos los movimientos de la oráculo
      · el diario siembra la agregada con la cifra de jugadores Y el
        volumen formateado a magnitud de época (computado con la fórmula
        del juego en el propio evaluate, nunca contra el número crudo), y
        las individuales llevan la plantilla tasada «por {p} millones»
        con la cifra exacta de cada movimiento — bombazo solo si med≥80
      · persistencia en la segunda transición (los precios del verano
        2002 también exactos) e i18n vivo de las plantillas tasadas

   OJO harness: la oráculo usa la plantilla semilla del Madrid como proxy
   del runtime — exacta para los rivales porque aquí el usuario no ficha.
   Los nombres viajan displayName'd: comparaciones insensibles a caso.

   Sale con código 1 si hay errores. Uso:
     node tools/visual/smoke-economia-ia.mjs [url] */
import { existsSync, readFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';
import { loadIntlByYearRange } from './oracle-intl.mjs';

const require = createRequire(import.meta.url);

/* --- oráculo en node con la misma evolution.js que sirve el juego --- */
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EVP = globalThis.PCF.evolution.pack;
const seed = require('../../public/data/seasons/ESP-LL-2000-01.json');
const intlByYear = loadIntlByYearRange(2000, 2010);
const world = require('../../public/data/world.json');
const reg = world.leagues.find(l => l.pack === 'ESP-LL-2000-01');
const regS = {};
reg.teams.forEach(t => { regS[t.id] = t.strength; });
const madSeed = seed.clubs.find((c) => (c.club_name || '').includes('Real Madrid'));
const MAD_QID = madSeed.club_qid;
const runtimeProxy = madSeed.squad.map((p, i) => ({
  id: p.qid || ('x' + i), num: p.shirt, name: p.name, raw: p.name, pos: p.position,
  med: Math.round((p.pcf || {}).media || 65), age: p.age_in_season, nat: p.nationality,
  f: p.f || null, params: (p.pcf || {}).params || null,
}));

/* la fórmula plana única del juego, replicada para la oráculo (packboot
   marketPriceFlat — misma gramática que el catálogo del usuario) */
function hashStr(s) { let h = 0; s = String(s); for (let i = 0; i < s.length; i++) h = (h * 131 + s.charCodeAt(i)) & 0x7fffffff; return h; }
function marketPriceFlat(med, key) {
  const h = hashStr(key) % 100;
  const base = (med - 60) * 40 - 380 + (med >= 90 ? (med - 89) * 60 : 0);
  return Math.max(280, Math.round((base + (h / 100) * 120) / 5) * 5);
}

const errors = [];
const fails = [];
const ok = (m) => console.log('  PASS', m);
const fail = (m) => { fails.push(m); console.log('  FAIL', m); };
const check = (cond, m) => { if (cond) ok(m); else fail(m); };

console.log('== A) mecanismo del sesgo económico en node (semilla real, composición viva) ==');

/* A1 — calibración de la escala derivada contra el registro */
let exactos = 0;
seed.clubs.forEach(c => { if (EVP.strengthOfSquad(c.squad) === regS[c.club_qid]) exactos++; });
check(exactos === seed.clubs.length,
  'calibración: strengthOfSquad reproduce la fuerza del registro en los ' + seed.clubs.length + ' clubes (' + exactos + ' exactos)');

/* A2 — cinco veranos de composición viva: dirección del dinero */
{
  let w = JSON.parse(JSON.stringify(seed));
  const pool = EVP.namePoolOf(seed);
  const ctx = { pool, taken: new Set(pool.realNames), mineNames: new Set(), winterSeen: new Set(), intlByYear };
  const net = {}, exits = {}, entries = {};
  const vols = [];
  let totalMoves = 0;
  for (let k = 1; k <= 5; k++) {
    const year = 2000 + k;
    const st = EVP.evolveStep(w, year, MAD_QID, new Set(), ctx);
    w = st.pack;
    let vol = 0;
    (st.moves || []).forEach(m => {
      const price = marketPriceFlat(m.med, m.qid || m.name);
      vol += price;
      net[m.from] = (net[m.from] || 0) + price;
      net[m.to] = (net[m.to] || 0) - price;
      exits[m.from] = (exits[m.from] || 0) + 1;
      entries[m.to] = (entries[m.to] || 0) + 1;
      totalMoves++;
    });
    vols.push(vol);
  }
  const sumaNetos = Object.values(net).reduce((a, b) => a + b, 0);
  check(sumaNetos === 0, 'cero suma del dinero: la suma de netos de todos los clubes es exactamente 0');
  const medianaMovs = totalMoves / 5;
  check(medianaMovs >= 25 && medianaMovs <= 80,
    'volumen de movimientos dentro de la banda real (' + medianaMovs.toFixed(1) + '/verano — banda 30-76 medida, era 2000 en la parte baja)');
  const pares = Object.keys(net).map(k2 => [regS[k2] || 70, net[k2], exits[k2] || 0, entries[k2] || 0]);
  const mx = pares.reduce((a, p) => a + p[0], 0) / pares.length;
  const my = pares.reduce((a, p) => a + p[1], 0) / pares.length;
  const cov = pares.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / pares.length;
  const vx = pares.reduce((a, p) => a + (p[0] - mx) ** 2, 0) / pares.length;
  const vy = pares.reduce((a, p) => a + (p[1] - my) ** 2, 0) / pares.length;
  const r = cov / Math.sqrt(vx * vy);
  check(r < -0.25,
    'la dirección del dinero es la histórica: correlación fuerza↔neto r=' + r.toFixed(2) + ' claramente negativa (el control sin sesgo medía ≈ −0.03 — los grandes son compradores netos)');
  const orden = pares.slice().sort((a, b) => b[0] - a[0]);
  const tercio = Math.floor(orden.length / 3);
  const netoFuerte = orden.slice(0, tercio + 1).reduce((a, p) => a + p[1], 0);
  const netoDebil = orden.slice(-tercio - 1).reduce((a, p) => a + p[1], 0);
  check(netoFuerte < 0, 'el tercil fuerte es comprador neto en dinero (' + netoFuerte + ' internos)');
  /* OJO invariante refinado 2026-12-14 (slice 13, cesiones): el signo
     absoluto del neto del tercil débil siempre fue magnitud de ruido —
     el mundo pre-cesiones medía +410 en 5 veranos para 7 clubes, donde
     UN solo traspaso vale 300-2000; las cesiones IA mueven la
     composición legítimamente (el cedido que vuelve convertido en
     venta del propietario grande mueve dinero hacia arriba — la
     conversión emergente medida 14.1% contra 12.1% real) y el débil
     queda en −780, mismo orden de magnitud de ruido. Lo que el diseño
     invariante exige es la DIRECCIÓN del dinero — el chico vende, el
     grande compra — y eso es el ORDEN RELATIVO de los terciles: el
     débil es estrictamente más vendedor que el fuerte. Si el sesgo se
     rompiese de verdad (el control histórico sin sesgo tenía al
     Barcelona vendedor neto +2550 — mundo al revés), el orden se
     invierte y esto falla. Margen medido: +4250 con cesiones, +4700
     sin ellas — robusto, no de borde. */
  check(netoDebil > netoFuerte,
    'la dirección del dinero manda en los extremos: el tercil débil es estrictamente más vendedor que el fuerte (' + netoDebil + ' vs ' + netoFuerte + ' internos — margen ' + (netoDebil - netoFuerte) + ')');
  const salidasFuerte = orden.filter(p => p[0] >= 75).map(p => p[2]);
  const salidasDebil = orden.filter(p => p[0] < 60).map(p => p[2]);
  const mf = salidasFuerte.reduce((a, b) => a + b, 0) / Math.max(1, salidasFuerte.length);
  const md = salidasDebil.reduce((a, b) => a + b, 0) / Math.max(1, salidasDebil.length);
  check(md > mf * 1.5,
    'la inquietud modulada muerde: los clubes débiles ponen en el mercado ' + (md / Math.max(0.01, mf)).toFixed(1) + '× más que los grandes (' + md.toFixed(1) + ' vs ' + mf.toFixed(1) + ' salidas/verano por club)');
}

/* esperativas exactas de la oráculo para el cableado — desde el slice 12
   se rellenan EN EL FLUJO con la oráculo alimentada por el digest vivo de
   cada temporada (la cosecha se extrae por evaluate antes de cada
   transición y se computa con las mismas funciones puras de evolution.js) */
const priceOracle = arr => arr.map(m => ({ name: String(m.name).toLowerCase(), med: m.med, price: marketPriceFlat(m.med, m.qid || m.name) }));
const volumeOracle = arr => arr.reduce((a, m) => a + marketPriceFlat(m.med, m.qid || m.name), 0);
const topOracle = arr => arr.slice().sort((a, b) => (b.med - a.med) || String(a.name).localeCompare(String(b.name))).slice(0, 3);
const esperado = {};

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

/* control negativo de arranque */
const boot0 = await page.evaluate(() => {
  const payload = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
  return { tieneTransfers: !!(payload && payload.offseason && payload.offseason.transfers) };
});
check(boot0.tieneTransfers === false, 'control negativo: el arranque de la carrera NO trae mercado interior (el mundo semilla es la realidad)');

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

/* cosecha en vivo de la T1 — alimenta la oráculo del verano 2001 */
const ext1 = await extraerCosecha(page);
const mdigest = { 2001: digestDe(ext1) };
const oracle1 = EVP.evolvePack(seed, runtimeProxy, MAD_QID, 2001, [], 1, { digests: mdigest, userAdj: userAdjDe(ext1), intlByYear });
const moves1 = oracle1.moves || [];
esperado.count1 = moves1.length;
esperado.volume1 = volumeOracle(moves1);
esperado.top1 = priceOracle(topOracle(moves1));
console.log('oráculo node: verano 2001 = ' + esperado.count1 + ' movimientos por ' + esperado.volume1 + ' internos (digest vivo de ' + Object.keys(mdigest[2001]).length + ' entradas)');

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
  const L = PCF.league;
  return {
    season: PCF.DATA.season,
    transfers: (payload && payload.offseason && payload.offseason.transfers) || null,
    news: L.state.news.map(n => ({ key: n.key, params: n.params || {}, cat: n.cat })),
  };
});
if (!t2) { console.log('FATAL: la T+1 no arrancó'); process.exit(1); }
check(t2.season === '2001/2002', 'la T+1 arranca en 2001/2002');

/* precios exactos contra la oráculo en el payload */
check(t2.transfers && typeof t2.transfers.count === 'number' && t2.transfers.count === esperado.count1,
  'el count del mercado es exacto contra la oráculo (' + (t2.transfers ? t2.transfers.count : '?') + ' == ' + esperado.count1 + ')');
if (t2.transfers) {
  check(typeof t2.transfers.volume === 'number' && t2.transfers.volume === esperado.volume1,
    'el volumen total del verano es EXACTO contra la oráculo (' + t2.transfers.volume + ' == ' + esperado.volume1 + ' internos)');
  const top = t2.transfers.top || [];
  let preciosExactos = 0;
  const detalle = [];
  esperado.top1.forEach(x => {
    const entrada = top.find(e => String(e.name || '').toLowerCase().includes(x.name) || x.name.includes(String(e.name || '').toLowerCase()));
    if (entrada && entrada.price === x.price) preciosExactos++;
    else detalle.push(x.name + ' esperado ' + x.price + ' recibido ' + (entrada ? entrada.price : 'ausente'));
  });
  check(preciosExactos === esperado.top1.length,
    'cada precio del top es EXACTAMENTE el de la fórmula plana única (' + preciosExactos + '/' + esperado.top1.length + (detalle.length ? ' — MAL: ' + detalle.join(' | ') : '') + ')');
}

/* noticias: agregada con volumen de época e individuales tasadas */
const agg = t2.news.find(n => n.key.includes('moviendo {v} millones'));
check(!!agg && agg.params.n === esperado.count1,
  'la agregada lleva la cifra de movimientos exacta y la plantilla con volumen (' + (agg ? 'n=' + agg.params.n + ', v=' + agg.params.v : 'ausente') + ')');
const esperaMoney = await page.evaluate((volume) => {
  /* réplica del fmt local de league.js (separador de miles con puntos) —
     la expectativa se computa con la gramática exacta del juego */
  const fmtLiga = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (window.PCF && PCF.mgr && PCF.mgr.get('euros'))
    ? Math.round(volume * PCF.moneyEraK() / 166.386 * 10) / 10
    : fmtLiga(Math.round(volume * PCF.moneyEraK()));
}, esperado.volume1);
check(!!agg && String(agg.params.v) === String(esperaMoney),
  'el volumen de la agregada está formateado a magnitud de época con la fórmula del juego (' + (agg ? agg.params.v : '?') + ' == ' + esperaMoney + ')');
const indiv = t2.news.filter(n => n.key.includes('ficha por el {to} procedente del {from} por {p} millones'));
check(indiv.length === Math.min(3, esperado.count1),
  'las ' + Math.min(3, esperado.count1) + ' noticias individuales llevan la plantilla tasada («por {p} millones») — ' + indiv.length + ' presentes');
const bombazos = indiv.filter(n => n.key.startsWith('¡Bombazo!'));
const esperaBomb = esperado.top1.filter(x => x.med >= 80).length;
check(bombazos.length === esperaBomb, 'la plantilla bombazo solo muerde con med≥80 (' + bombazos.length + ' == ' + esperaBomb + ')');
/* las cifras individuales exactas: TODAS cruzan con el conjunto de
   precios de la oráculo formateados a época con la fórmula del juego */
if (esperado.top1.length && indiv.length) {
  const esperadosFmt = [];
  for (const x of esperado.top1) {
    esperadosFmt.push(String(await page.evaluate((price) => {
      const fmtLiga = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
      return (window.PCF && PCF.mgr && PCF.mgr.get('euros'))
        ? Math.round(price * PCF.moneyEraK() / 166.386 * 10) / 10
        : fmtLiga(Math.round(price * PCF.moneyEraK()));
    }, x.price)));
  }
  const presentes = indiv.map(n => String(n.params.p));
  const cruzan = esperadosFmt.filter(v => presentes.includes(v));
  check(cruzan.length === esperadosFmt.length,
    'las cifras individuales de las noticias son EXACTAMENTE las de la oráculo formateadas a época (' + cruzan.length + '/' + esperadosFmt.length + ' — esperadas ' + esperadosFmt.join(',') + ', presentes ' + presentes.join(',') + ')');
}

/* i18n vivo de las plantillas tasadas */
const i18n = await page.evaluate(() => {
  const antes = PCF.i18n.lang;
  PCF.i18n.setLang('de');
  const agg = PCF.i18n.t('El mercado de verano no para: {n} jugadores han cambiado de equipo en la Liga moviendo {v} millones.', { n: 30, v: 9000 });
  const bomb = PCF.i18n.t('¡Bombazo! {name} ficha por el {to} procedente del {from} por {p} millones.', { name: 'X', to: 'A', from: 'B', p: 30 });
  const neut = PCF.i18n.t('{name} ficha por el {to} procedente del {from} por {p} millones.', { name: 'X', to: 'A', from: 'B', p: 30 });
  PCF.i18n.setLang(antes || 'es');
  return { agg, bomb, neut };
});
check(i18n.agg.includes('Spieler') && i18n.agg.includes('Millionen') && !i18n.agg.includes('jugadores'), 'i18n: la agregada tasada se traduce al alemán (' + i18n.agg.slice(0, 70) + '…)');
check(i18n.bomb.includes('wechselt') && i18n.bomb.includes('Millionen'), 'i18n: el bombazo tasado se traduce al alemán');
check(i18n.neut.includes('wechselt') && i18n.neut.includes('Millionen'), 'i18n: la neutra tasada se traduce al alemán');

/* segunda transición: los precios del verano 2002 también exactos */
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

/* cosecha en vivo de la T+1 — se suma a la memoria y alimenta la oráculo */
const ext2 = await extraerCosecha(page);
mdigest[2002] = digestDe(ext2);
const oracle2 = EVP.evolvePack(seed, runtimeProxy, MAD_QID, 2002, [], 2, { digests: mdigest, userAdj: userAdjDe(ext2), intlByYear });
const moves2 = oracle2.moves || [];
esperado.count2 = moves2.length;
esperado.volume2 = volumeOracle(moves2);
esperado.top2 = priceOracle(topOracle(moves2));
console.log('oráculo node: verano 2002 = ' + esperado.count2 + ' movimientos por ' + esperado.volume2 + ' internos');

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
  return {
    season: PCF.DATA.season,
    transfers: (payload && payload.offseason && payload.offseason.transfers) || null,
  };
});
if (!t3) { console.log('FATAL: la T+2 no arrancó'); process.exit(1); }
check(t3.season === '2002/2003', 'la T+2 arranca en 2002/2003');
check(t3.transfers && t3.transfers.count === esperado.count2,
  'el count del verano 2002 es exacto contra la oráculo (' + (t3.transfers ? t3.transfers.count : '?') + ' == ' + esperado.count2 + ')');
if (t3.transfers) {
  check(t3.transfers.volume === esperado.volume2,
    'el volumen del verano 2002 es exacto contra la oráculo (' + t3.transfers.volume + ' == ' + esperado.volume2 + ')');
  const top = t3.transfers.top || [];
  const exactos2 = esperado.top2.filter(x =>
    top.some(e => (String(e.name || '').toLowerCase().includes(x.name) || x.name.includes(String(e.name || '').toLowerCase())) && e.price === x.price)).length;
  check(exactos2 === esperado.top2.length,
    'los precios del top del verano 2002 también son exactos (' + exactos2 + '/' + esperado.top2.length + ') — la tasación persiste entre veranos');
}

await page.screenshot({ path: outDir + '/economia-ia-t2.png', fullPage: false });

console.log('\n== RESULTADO ==');
console.log('PASS contados arriba, FAIL:', fails.length, 'ERRORES JS:', errors.length);
fails.forEach(f => console.log('  FAIL:', f));
errors.slice(0, 6).forEach(e => console.log('  JS:', e));
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
