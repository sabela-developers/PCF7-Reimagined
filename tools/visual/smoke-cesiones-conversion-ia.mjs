/* smoke-cesiones-conversion-ia.mjs — harness e2e del slice 25 del tronco
   mundo-vivo: LA CONVERSIÓN DE LAS CESIONES IA-IA DE LA COMPOSICIÓN.
   Arco principal: Real Madrid 2000/01 (cuarentena del grande), dos
   temporadas jugadas y dos transiciones. La medición y el diseño cerrado
   están en docs/ENTRE-TEMPORADAS.md §6 (slice 25).

   Verificación pre-registrada:
   · exploración node de la cohorte 2001: las cesiones cuya puerta
     |cnvia| pasa quedan fijadas antes de jugar; Aldo Duscher es el sujeto
     robusto de la arcada y hay controles negativos naturales.
   · en la transición a T+1 la cesión existe y NO hay loanConversions.
   · en la transición a T+2 el convertido está exactamente una vez en el
     mundo y en la plantilla/índice del club de cesión, nunca en el
     propietario; dorsal no duplicado; no revendido ni re-cedido ese verano.
   · payload.offseason.loanConversions exacto contra la oráculo viva:
     count, top hasta dos, nombres, clubes, medias y price marketPriceFlat;
     transfers.count/volume las incluye y transfers.top no las duplica.
   · el diario lleva agregada e individuales con precio, categoría Liga.
   · control negativo: una cesión sin puerta no tiene movimiento conversion.
   · save/load bit a bit en la temporada de la cesión y tras la conversión.
   · unicidad del mundo compuesto y determinismo node.
   · i18n vivo de las dos cadenas en los 7 idiomas.

   OJO harness: la simulación de temporada usa el azar vivo del motor, pero
   la oráculo se recomputa con el digest extraído en vivo después de cada
   temporada — la exactitud es por corrida, nunca contra una tabla de
   resultados cacheada. El selector de temporada es un panel plegable
   ([data-ts="ypanel"]). Sale con código 1 si hay fallos. Uso:
     node tools/visual/smoke-cesiones-conversion-ia.mjs [url] */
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
const intlByYear = loadIntlByYearRange(2000, 2002);

const madSeed = seed.clubs.find(c => (c.club_name || '').includes('Real Madrid'));
const MAD_QID = madSeed.club_qid;
const DUP_QID = 'Q10547163';   // duplicado preexistente de la semilla, documentado en la familia
const runtimeProxy = madSeed.squad.map((p, i) => ({
  id: p.qid || ('x' + i), num: p.shirt, name: p.name, raw: p.name, pos: p.position,
  med: Math.round((p.pcf || {}).media || 65), age: p.age_in_season, nat: p.nationality,
  f: p.f || null, params: (p.pcf || {}).params || null,
}));
const keyOf = c => c.club_qid || c.club_wikipedia_title;
const medOf = p => Math.round((p.pcf || {}).media || 60);
const idOf = p => p.qid || p.name;
const canon = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const sameName = (a, b) => {
  const x = canon(a), y = canon(b);
  return !!x && !!y && (x === y || x.includes(y) || y.includes(x));
};
function hashStr(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 131 + s.charCodeAt(i)) & 0x7fffffff;
  return h;
}
function marketPriceFlat(med, key) {
  const h = hashStr(String(key)) % 100;
  const base = (med - 60) * 40 - 380 + (med >= 90 ? (med - 89) * 60 : 0);
  return Math.max(280, Math.round((base + (h / 100) * 120) / 5) * 5);
}
const gateConv = (m, loanYear) => EV.hash((m.qid || m.name) + '|cnvia|' + m.to + '|' + loanYear) % 100;
const sortMoves = arr => arr.slice().sort((a, b) => (b.med - a.med) || String(a.name).localeCompare(String(b.name)));

const errors = [];
const fails = [];
let passes = 0;
const ok = m => { passes++; console.log('  PASS', m); };
const fail = m => { fails.push(m); console.log('  FAIL', m); };
const check = (c, m) => { if (c) ok(m); else fail(m); };

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find(c => existsSync(c));
const URL = process.argv[2] || 'http://127.0.0.1:5194/';
const outDir = 'artifacts/visual';
await mkdir(outDir, { recursive: true });

console.log('== smoke-cesiones-conversion-ia: la cesión IA-IA convierte al destino ==');

const launch = executablePath ? { executablePath, headless: true } : { channel: 'msedge', headless: true };
const browser = await chromium.launch(launch);
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push('console: ' + m.text().slice(0, 180)); });
const finish = async m => {
  console.log('FIN TEMPRANO: ' + m);
  try { await browser.close(); } catch (e) {}
  process.exit(1);
};

async function arranqueCarrera() {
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
}
async function simularTemporada() {
  return page.evaluate(() => {
    const L = PCF.league;
    let guard = 500;
    while (!L.over && guard-- > 0) {
      /* indulto del palco (spec directiva): en una simulación sin gestión
         la junta puede cesar al mánager y la temporada se congela — el
         harness mide otra cosa, reseteo del cese y a seguir */
      const b = L.board && L.board();
      if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
      if (!L.playNext()) break;
    }
    return { over: L.over, jornadas: L.state.results.length };
  });
}
async function hacerTransicion() {
  /* una pantalla auto-abierta (pretemporada del arranque, cese…) tapa el
     escritorio: capas cerradas antes de buscar el botón del cierre */
  for (let i = 0; i < 4; i++) {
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
  const hayBoton = await page.evaluate(() => !!document.querySelector('[data-action="next-season"]'));
  if (!hayBoton) {
    const diag = await page.evaluate(() => {
      const sc = document.querySelector('#screen'), md = document.querySelector('#modal');
      const L = PCF.league;
      return {
        over: L.over, fired: L.boardFired && L.boardFired(),
        pend: L.boardPending ? L.boardPending() : null,
        scr: sc && !sc.hidden ? sc.innerText.slice(0, 90) : '',
        mod: md && !md.hidden ? md.innerText.slice(0, 90) : '',
      };
    });
    console.log('  DIAG transición sin botón:', JSON.stringify(diag));
    return false;
  }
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
  await page.waitForTimeout(8000);
  return true;
}
async function forzarTabla(posUser, proteger) {
  /* El usuario queda en posUser; los clubes protegidos ocupan puestos de
     mitad de tabla inmediatamente por debajo, lejos del descenso. El resto
     rellena. Así la rotación no expulsa a los destinos que hay que auditar
     sin tocar la composición real (que es división-agnóstica). */
  return page.evaluate(({ posUser, proteger }) => {
    const L = PCF.league, D = PCF.DATA;
    const ids = (D.teams || []).map(t => t.id);
    const user = D.userTeam;
    const prot = [...new Set((proteger || []).filter(id => id && id !== user))];
    const resto = ids.filter(id => id !== user && !prot.includes(id));
    const fija = new Map([[posUser, user]]);
    let slot = posUser + 1;
    prot.forEach(id => {
      while (fija.has(slot)) slot++;
      if (slot <= ids.length - 3) fija.set(slot, id);   // nunca en la bolsa de descenso
      slot++;
    });
    const orden = [];
    let ri = 0;
    for (let pos = 1; pos <= ids.length; pos++) {
      if (fija.has(pos)) { orden.push(fija.get(pos)); continue; }
      while (ri < resto.length && orden.includes(resto[ri])) ri++;
      orden.push(resto[ri++]);
    }
    ids.forEach(id => { if (L.state.table[id]) L.state.table[id].pts = 0; });
    orden.forEach((id, i) => { if (L.state.table[id]) L.state.table[id].pts = 200 - i; });
    return L.standings().map(r => r.team.id);
  }, { posUser, proteger });
}

/* extracción de la cosecha viva — las mismas entradas que packboot consume */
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

async function estadoVivo() {
  return page.evaluate(() => {
    const payload = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
    const idx = {};
    Object.keys(PCF.DATA.leaguePlayers || {}).forEach(k => {
      idx[k] = (PCF.DATA.leaguePlayers[k] || []).map(x => ({ s: x.s, pos: x.pos, med: x.med, q: x.q || null }));
    });
    return {
      season: PCF.DATA.season,
      userTeam: PCF.DATA.userTeam,
      teams: (PCF.DATA.teams || []).map(t => t.id),
      offseason: payload && payload.offseason ? payload.offseason : null,
      news: (PCF.league.state.news || []).map(n => ({ key: n.key, params: n.params || {}, cat: n.cat })),
      idx,
    };
  });
}
async function saveLoadBit(etiqueta) {
  const r = await page.evaluate(() => {
    const firma = () => JSON.stringify({
      season: PCF.DATA.season,
      squad: (PCF.league.state.squad || []).map(p => [p.id, p.med, p.age, p.num]),
      lp: PCF.DATA.leaguePlayers,
      news: PCF.league.state.news.length,
      results: PCF.league.state.results.length,
      budget: PCF.league.state.budget,
      money: PCF.league.state.money,
    });
    const payload0 = localStorage.getItem('pcf7-boot');
    const before = firma();
    const saved = PCF.league.save();
    const loaded = saved ? PCF.league.load() : false;
    const after = firma();
    return { saved, loaded, same: before === after, payloadSame: payload0 === localStorage.getItem('pcf7-boot') };
  });
  check(r.saved && r.loaded && r.same && r.payloadSame, 'save/load bit a bit ' + etiqueta + ': estado y payload cruzan exactos');
}

/* ---------- arranque y control negativo inicial ---------- */
await arranqueCarrera();
const boot0 = await page.evaluate(() => {
  const payload = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
  return { loans: !!(payload && payload.offseason && payload.offseason.loans), conv: !!(payload && payload.offseason && payload.offseason.loanConversions) };
});
check(boot0.loans === false && boot0.conv === false, 'control negativo de arranque: el mundo semilla no trae cesiones IA ni conversiones');

/* ---------- T0: temporada jugada, oráculo del verano 2001 ---------- */
console.log('\n-- T0 2000/01: la cohorte de cesiones que se auditará al volver --');
const sim0 = await simularTemporada();
if (!sim0.over) await finish('la temporada 2000/01 no llegó a su fin');
ok('temporada 2000/01 cerrada (' + sim0.jornadas + ' jornadas)');
const ext1 = await extraerCosecha(page);
const mdigest = { 2001: digestDe(ext1) };
const oracle1 = EVP.evolvePack(JSON.parse(JSON.stringify(seed)), runtimeProxy, MAD_QID, 2001, [], 1, {
  digests: mdigest, userAdj: userAdjDe(ext1), intlByYear,
});
const loans1 = oracle1.loans || [];
check(loans1.length >= 4, 'la oráculo viva produce censo de cesiones IA-IA en el verano 2001 (' + loans1.length + ')');
check(loans1.every(m => m.from !== MAD_QID && m.to !== MAD_QID), 'cuarentena del usuario en la cohorte 2001: ni origen ni destino');
const escaneo1 = loans1.map(m => ({ ...m, gate: gateConv(m, 2001) }));
const convCand1 = escaneo1.filter(m => m.gate < 12);
const negCand1 = escaneo1.filter(m => m.gate >= 12);
console.log('  escaneo de puertas |cnvia| 2001: ' + escaneo1.map(m => m.name + ' ' + m.gate + (m.gate < 12 ? '✓' : '·')).join(' · '));
check(convCand1.length > 0, 'hay al menos una cesión con la puerta de conversión abierta en la cohorte (' + convCand1.map(m => m.name).join(' · ') + ')');
check(negCand1.length > 0, 'hay controles negativos naturales sin puerta en la misma cohorte (' + negCand1.length + ')');
check(convCand1.some(m => sameName(m.name, 'Aldo Duscher')), 'el sujeto robusto de la arcada comparece: Aldo Duscher (la exploración de semillas lo fija en el 100% del estrés de digest)');
const sujeto = convCand1.find(m => sameName(m.name, 'Aldo Duscher')) || convCand1[0];
const controlNeg = negCand1[0];

/* proteger los destinos con puerta para que la T+1 los observe en la liga
   viva — control de rotación del harness, no alteración de la pieza */
const destinosPuerta = [...new Set(convCand1.map(m => m.to))];
const orden0 = await forzarTabla(8, destinosPuerta);
check(orden0.includes(sujeto.to), 'tabla controlada de T0: el destino del sujeto se queda en la liga viva de la T+1 (' + sujeto.toName + ')');
if (!await hacerTransicion()) await finish('no apareció next-season en el cierre de 2000/01');

/* ---------- T+1: la cesión en curso, sin conversión todavía ---------- */
console.log('\n-- T+1 2001/02: la cesión existe; la conversión aún no puede ocurrir --');
const t1 = await estadoVivo();
check(t1.season === '2001/2002', 'la T+1 arranca en 2001/2002');
check(!!(t1.offseason && t1.offseason.loans), 'payload.offseason.loans existe en la T+1');
if (t1.offseason && t1.offseason.loans) {
  check(t1.offseason.loans.count === loans1.length, 'el count de cesiones de la T+1 es exacto contra la oráculo viva (' + (t1.offseason.loans.count) + ' == ' + loans1.length + ')');
}
check(!(t1.offseason && t1.offseason.loanConversions), 'todavía NO hay loanConversions en la T+1: la opción se ejerce en el verano del fin del préstamo');
const ligaTieneSujeto = t1.teams.includes(sujeto.to);
check(ligaTieneSujeto, 'el destino del sujeto está en la liga viva de la T+1 por la tabla controlada');
if (ligaTieneSujeto) {
  const hits = [];
  Object.keys(t1.idx).forEach(tid => (t1.idx[tid] || []).forEach(x => {
    if ((sujeto.qid && x.q === sujeto.qid) || (!sujeto.qid && x.s === EV.shortName(sujeto.name) && x.pos === sujeto.pos)) hits.push({ tid, x });
  }));
  check(hits.length === 1 && hits[0].tid === sujeto.to, 'la cesión IA-IA está físicamente visible: ' + sujeto.name + ' comparece una sola vez y en ' + sujeto.toName);
}
await saveLoadBit('en la temporada de la cesión');

/* ---------- T+1 cerrada: oráculo del verano 2002 con las dos cosechas ---------- */
console.log('\n-- cierre de la T+1: la oráculo del verano del fin del préstamo --');
const sim1 = await simularTemporada();
if (!sim1.over) await finish('la temporada 2001/02 no llegó a su fin');
ok('temporada 2001/02 cerrada (' + sim1.jornadas + ' jornadas)');
const ext2 = await extraerCosecha(page);
mdigest[2002] = digestDe(ext2);
const oracle2 = EVP.evolvePack(JSON.parse(JSON.stringify(seed)), runtimeProxy, MAD_QID, 2002, [], 2, {
  digests: mdigest, userAdj: userAdjDe(ext2), intlByYear,
});
const moves2 = oracle2.moves || [];
const conversions2 = moves2.filter(m => m.conversion);
console.log('  oráculo viva del verano 2002: ' + moves2.length + ' traspasos, ' + conversions2.length + ' conversiones — '
  + conversions2.map(m => m.name + ' ' + m.fromName + '→' + m.toName).join(' · '));
check(conversions2.length > 0, 'la conversión IA-IA ocurre en la oráculo viva del verano del fin del préstamo (' + conversions2.length + ')');
const convSujeto = conversions2.find(m => (m.qid || m.name) === (sujeto.qid || sujeto.name));
check(!!convSujeto, 'el sujeto escaneado ejerce: ' + sujeto.name + ' se queda en ' + sujeto.toName + ' (puerta ' + sujeto.gate + ')');
const negMove = moves2.find(m => (m.qid || m.name) === (controlNeg.qid || controlNeg.name) && m.conversion);
check(!negMove, 'control negativo: ' + controlNeg.name + ' sin puerta (' + controlNeg.gate + ') no tiene movimiento conversion en el verano');

/* higiene del mundo compuesto en la propia oráculo */
const vistos = {};
let repetidos = 0;
(oracle2.pack.clubs || []).forEach(c => (c.squad || []).forEach(p => {
  const id = idOf(p);
  if (id === DUP_QID) return;
  if (vistos[id]) repetidos++; else vistos[id] = keyOf(c);
}));
check(repetidos === 0, 'unicidad intacta en la oráculo compuesta de la T+2 (' + repetidos + ' repetidos, excluido el duplicado preexistente de la semilla)');

/* protección exacta del convertido: ni reventa ni re-cesión en el mismo verano */
conversions2.forEach(cv => {
  const id = cv.qid || cv.name;
  const enMoves = moves2.filter(m => (m.qid || m.name) === id);
  const reloan = (oracle2.loans || []).filter(m => (m.qid || m.name) === id);
  check(enMoves.length === 1 && enMoves[0].conversion === 1, 'protección de reventa: ' + cv.name + ' tiene exactamente un movimiento y es la conversión');
  check(reloan.length === 0, 'protección de re-cesión: ' + cv.name + ' no vuelve a salir cedido en el mismo verano');
});

/* tabla controlada para que el destino quede visible en la T+2 */
const orden1 = await forzarTabla(8, conversions2.map(m => m.to));
check(conversions2.every(m => orden1.includes(m.to)), 'tabla controlada de T1: todos los destinos de conversión quedan dentro de la liga viva de la T+2');
if (!await hacerTransicion()) await finish('no apareció next-season en el cierre de 2001/02');

/* ---------- T+2: conversión consumada y superficie factual ---------- */
console.log('\n-- T+2 2002/03: la conversión en el mundo y en el diario --');
const t2 = await estadoVivo();
check(t2.season === '2002/2003', 'la T+2 arranca en 2002/2003');

/* payload exacto de conversiones */
const lcv = t2.offseason && t2.offseason.loanConversions;
check(!!lcv, 'payload.offseason.loanConversions existe en la T+2');
if (lcv) {
  check(lcv.count === conversions2.length, 'loanConversions.count exacto contra la oráculo (' + lcv.count + ' == ' + conversions2.length + ')');
  const expTop = sortMoves(conversions2).slice(0, 2);
  check((lcv.top || []).length === expTop.length, 'loanConversions.top lleva hasta dos individuales (' + (lcv.top || []).length + ' == ' + expTop.length + ')');
  expTop.forEach((x, i) => {
    const got = (lcv.top || [])[i] || {};
    check(sameName(got.name, x.name), 'conversión top ' + (i + 1) + ': nombre exacto contra la oráculo (' + x.name + ')');
    check(got.med === x.med, 'conversión top ' + (i + 1) + ': media exacta (' + got.med + ' == ' + x.med + ')');
    check(got.price === marketPriceFlat(x.med, x.qid || x.name), 'conversión top ' + (i + 1) + ': price exacto marketPriceFlat (' + got.price + ' == ' + marketPriceFlat(x.med, x.qid || x.name) + ')');
    check(!!got.from && !!got.to && got.from !== got.to, 'conversión top ' + (i + 1) + ': clubes origen/destino transportados y distintos');
  });
}

/* el mercado agregado las cuenta como ventas reales, sin duplicarlas en el top ordinario */
const trf = t2.offseason && t2.offseason.transfers;
check(!!trf, 'payload.offseason.transfers existe en la T+2');
if (trf) {
  const volEsp = moves2.reduce((a, m) => a + marketPriceFlat(m.med, m.qid || m.name), 0);
  check(trf.count === moves2.length, 'transfers.count incluye las conversiones como ventas reales (' + trf.count + ' == ' + moves2.length + ')');
  check(trf.volume === volEsp, 'transfers.volume exacto contra la tasación plana de todos los movimientos (' + trf.volume + ' == ' + volEsp + ')');
  const topConv = (trf.top || []).filter(x => conversions2.some(cv => sameName(x.name, cv.name)));
  check(topConv.length === 0, 'transfers.top no duplica ninguna conversión con la redacción ordinaria');
}

/* presencia física y unicidad en la liga viva */
conversions2.forEach(cv => {
  const id = cv.qid || cv.name;
  const corto = EV.shortName(cv.name);
  const hits = [];
  Object.keys(t2.idx).forEach(tid => (t2.idx[tid] || []).forEach(x => {
    if ((cv.qid && x.q === cv.qid) || (!cv.qid && x.s === corto && x.pos === cv.pos)) hits.push({ tid, x });
  }));
  check(hits.length === 1, 'unicidad en el índice vivo: ' + cv.name + ' comparece exactamente una vez (' + hits.length + ')');
  check(hits.length === 1 && hits[0].tid === cv.to, 'PRESENCIA DE LA CONVERSIÓN: ' + cv.name + ' está en la plantilla ligera de ' + cv.toName + ', no en la del propietario');
  if (hits.length === 1) {
    check(hits[0].x.med === cv.med && hits[0].x.pos === cv.pos, 'forma ligera exacta de ' + cv.name + ': pos/med contra la oráculo (' + cv.pos + '/' + cv.med + ')');
  }
  check(t2.teams.includes(cv.to), 'el destino de ' + cv.name + ' quedó dentro de la liga viva por la tabla controlada');
});

/* dorsal no duplicado en la plantilla real compuesta de la oráculo */
conversions2.forEach(cv => {
  const club = (oracle2.pack.clubs || []).find(c => keyOf(c) === cv.to);
  const pl = club && (club.squad || []).find(p => idOf(p) === (cv.qid || cv.name));
  const dup = club ? (club.squad || []).filter(p => p.shirt === (pl && pl.shirt)).length : 0;
  check(!!pl && dup === 1, 'dorsal honesto en la conversión de ' + cv.name + ': sin duplicado en la plantilla real del destino');
});

/* noticias del diario */
const agg = t2.news.find(n => n.key === '{n} cedidos se quedan en propiedad en los clubes donde jugaban.');
check(!!agg && agg.params.n === conversions2.length && agg.cat === 'Liga', 'noticia agregada de conversiones con count exacto y categoría Liga');
const indiv = t2.news.filter(n => n.key === '{name} se queda en propiedad en el {to} tras cuajar cedido: el club paga {p} millones al {from}.');
check(indiv.length === Math.min(2, conversions2.length), 'noticias individuales de conversión en el diario (' + indiv.length + ' == ' + Math.min(2, conversions2.length) + ')');
check(indiv.every(n => n.cat === 'Liga' && n.params && typeof n.params.p !== 'undefined'), 'las individuales llevan precio en presentación de época y categoría Liga');
const indSujeto = indiv.find(n => sameName(n.params.name, sujeto.name));
if (convSujeto && sortMoves(conversions2).slice(0, 2).some(m => (m.qid || m.name) === (sujeto.qid || sujeto.name))) {
  check(!!indSujeto, 'el sujeto escaneado comparece en la noticia individual de su conversión');
}

/* superficie real del diario: no basta el estado — la línea tiene que
   pintarse para el usuario con su count y su protagonista. «noticias» es
   pantalla (F-27a): capas cerradas antes y lectura de la capa activa */
for (let i = 0; i < 4; i++) {
  const limpio = await page.evaluate(() => {
    const sc = document.querySelector('#screen'), md = document.querySelector('#modal');
    return (!sc || sc.hidden) && (!md || md.hidden);
  });
  if (limpio) break;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(450);
}
await page.locator('[data-open="noticias"]:visible').first().click().catch(() => {});
await page.waitForTimeout(700);
const superficie = await page.evaluate(() => {
  const md = document.querySelector('#modal');
  if (md && !md.hidden) return md.innerText || '';
  const sc = document.querySelector('#screen');
  return (sc && !sc.hidden) ? (sc.innerText || '') : '';
});
check(superficie.includes(String(conversions2.length) + ' cedidos se quedan en propiedad'), 'la agregada de conversiones está pintada en la superficie del diario');
if (lcv && lcv.top && lcv.top.length) {
  const protagonista = String(lcv.top[0].name || '').toLowerCase();
  check(protagonista && superficie.toLowerCase().includes(protagonista), 'la individual de la conversión está pintada en la superficie del diario (' + lcv.top[0].name + ')');
}

await saveLoadBit('tras la conversión');

/* determinismo node de la misma oráculo con la cosecha de esta corrida */
const oracle2b = EVP.evolvePack(JSON.parse(JSON.stringify(seed)), runtimeProxy, MAD_QID, 2002, [], 2, {
  digests: mdigest, userAdj: userAdjDe(ext2), intlByYear,
});
const firmaOracle = o => JSON.stringify({
  moves: (o.moves || []).map(m => [m.qid || m.name, m.from, m.to, m.conversion || 0]),
  loans: (o.loans || []).map(m => [m.qid || m.name, m.from, m.to]),
});
check(firmaOracle(oracle2) === firmaOracle(oracle2b), 'determinismo bit a bit en node: la recomposición reproduce mercado, conversiones y cesiones');

/* i18n vivo en los 7 idiomas */
const i18nAudit = await page.evaluate(() => {
  const keys = [
    '{n} cedidos se quedan en propiedad en los clubes donde jugaban.',
    '{name} se queda en propiedad en el {to} tras cuajar cedido: el club paga {p} millones al {from}.',
  ];
  const antes = PCF.i18n.lang;
  const out = [];
  ['it', 'fr', 'de', 'pl', 'ru', 'ja', 'zh'].forEach(lang => {
    PCF.i18n.setLang(lang);
    out.push({
      lang,
      agg: PCF.i18n.t(keys[0], { n: 2 }),
      ind: PCF.i18n.t(keys[1], { name: 'X', to: 'A', from: 'B', p: 10 }),
    });
  });
  PCF.i18n.setLang(antes || 'es');
  return out;
});
check(i18nAudit.length === 7 && i18nAudit.every(x => x.agg && x.ind && !x.agg.includes('cedidos se quedan') && !x.ind.includes('tras cuajar cedido')),
  'i18n vivo: las dos cadenas de la conversión se traducen en los 7 idiomas');

await page.screenshot({ path: outDir + '/cesiones-conversion-ia-t2.png', fullPage: false });

console.log('\n== RESULTADO ==');
console.log('PASS: ' + passes + ' FAIL: ' + fails.length + ' ERRORES JS: ' + errors.length);
if (fails.length) { console.log('fallos:'); fails.forEach(f => console.log('  - ' + f)); }
if (errors.length) { console.log('errores JS:'); errors.slice(0, 8).forEach(e => console.log('  - ' + e)); }
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
