/* smoke-invierno.mjs — e2e del MERCADO DE INVIERNO (brazo C del diseño
   cerrado en docs/ENTRE-TEMPORADAS.md §6).

   Verificación pre-registrada, en tres secciones:

   A) CABLEADO DEL ARRANQUE:
      · winterPass node y payload.winter del arranque son el mismo paquete
        bit a bit (tipo/qid/origen/destino en orden)
      · volumen en banda, externas reales, cuarentena del usuario y control
        de que el arranque no aplica todavía nada al índice ligero
      · payload.offseason sin noticias de invierno (la ventana no es verano)

   B) APLICACIÓN VIVA MID-SEASON (Madrid 2000/01):
      · antes de la jornada ceil(ROUNDS/2), rosters intactos; al cruzarla,
        llegadas externas insertadas e intra movidos sin duplicados
      · el movido intra-liga parte el Pichichi en dos claves club|short
        (cirugía determinista de atribución, conservando la forma noteGoal)
      · noticias factuales agregada + individuales, categoría Liga
      · save/load: cargar una grabación anterior desaplica limpio; cargar
        la posterior reaplicada bit a bit sin estado nuevo ni noticias
        duplicadas
      · dedupe vivo si el usuario ya posee el ancla internacional y agenda
        de fichajes sin ofrecer al externo una vez dentro de la liga
      · i18n vivo de las tres plantillas en alemán

   C) CIERRE Y COMPOSICIÓN ANUAL:
      · digest vivo cosechado con las dos claves del movido intra-liga
      · evolvePack con los mismos inputs reproduce la composición cableada
        de la T+1 (multiset pos:med por club) y su winterMoves es el mismo
        paquete que la temporada viva aplicó en enero
      · la T+1 arranca con su propia ventana pre-derivada del digest de
        2001/02, y offseason sigue siendo solo verano

   OJO harness: el usuario NO ficha. La cirugía de atribución usa
   Math.random=()=>0 durante una sola jornada con el jugador objetivo al
   frente del roster ligero de su club; no toca el motor ni la forma de
   pstats. Sale con código 1 si hay errores. Uso:
     node tools/visual/smoke-invierno.mjs [url] */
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
const madSeed = seed.clubs.find((c) => (c.club_name || '').includes('Real Madrid'));
const MAD_QID = madSeed.club_qid;
const runtimeProxy = madSeed.squad.map((p, i) => ({
  id: p.qid || ('x' + i), num: p.shirt, name: p.name, raw: p.name, pos: p.position,
  med: Math.round((p.pcf || {}).media || 65), age: p.age_in_season, nat: p.nationality,
  f: p.f || null, params: (p.pcf || {}).params || null,
}));
const keyOf = c => c.club_qid || c.club_wikipedia_title;
const medOf = p => Math.round((p.pcf || {}).media || 60);
const intlByYear = loadIntlByYearRange(2000, 2001);
const cloneClubs = clubs => JSON.parse(JSON.stringify(clubs || []));
const sigMoves = arr => (arr || []).map(m => [m.type, m.qid || m.s || m.name, (m.type === 'transfer' || m.type === 'loan') ? (m.from || null) : null, m.to]);
const sigRosters = (lp, ids) => JSON.stringify(ids.map(id => [id, (lp[id] || []).map(x => [x.s, x.pos, x.med, x.q || null, x._w || null])]));

const oracleMoves = EVP.winterPass(cloneClubs(seed.clubs), 2000, MAD_QID, {
  intl: intlByYear[2000], competition: seed.competition, country: seed.country,
});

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

console.log('== A) arranque y cableado de la ventana (La Liga 2000/01, Real Madrid) ==');
check(oracleMoves.length >= 3 && oracleMoves.length <= 8, 'oráculo node: volumen de la era casa dentro de [3,8] (' + oracleMoves.length + ')');
check(oracleMoves.some(m => m.type === 'xtransfer' || m.type === 'xloan'), 'oráculo node: hay llegadas externas reales del digest internacional');
check(oracleMoves.some(m => m.type === 'transfer') || oracleMoves.some(m => m.type === 'loan'), 'oráculo node: hay movimiento intra-liga/cesión para la cirugía viva');
check(oracleMoves.every(m => m.from !== MAD_QID && m.to !== MAD_QID), 'oráculo node: cuarentena total del club del usuario');
check(JSON.stringify(sigMoves(oracleMoves)) === JSON.stringify(sigMoves(EVP.winterPass(cloneClubs(seed.clubs), 2000, MAD_QID, {
  intl: intlByYear[2000], competition: seed.competition, country: seed.country,
}))), 'oráculo node: la misma composición de arranque reproduce la ventana bit a bit');

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push('console: ' + m.text().slice(0, 180)); });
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

const boot = await page.evaluate(() => {
  const payload = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
  return {
    season: PCF.DATA.season,
    saveKey: PCF.DATA.saveKey,
    winter: (PCF.DATA.winter && PCF.DATA.winter.moves) || [],
    seasonYear: PCF.DATA.winter && PCF.DATA.winter.seasonYear,
    offseasonKeys: payload && payload.offseason ? Object.keys(payload.offseason) : [],
    rounds: PCF.league.state.results.length,
    wr: PCF.league.WINTER_ROUND,
    lp: PCF.DATA.leaguePlayers,
  };
});
check(boot.season === '2000/2001', 'la carrera arranca en La Liga 2000/01');
check(boot.seasonYear === 2000 && boot.winter.length === oracleMoves.length, 'payload.winter existe con la ventana completa (' + boot.winter.length + ' movimientos, seasonYear ' + boot.seasonYear + ')');
check(JSON.stringify(sigMoves(boot.winter)) === JSON.stringify(sigMoves(oracleMoves)), 'payload.winter reproduce la oráculo node bit a bit (tipo/qid/origen/destino en orden)');
check(!boot.offseasonKeys.includes('winter'), 'control de verano: payload.offseason no tiene noticias ni paquete de invierno');
check(boot.rounds === 0 && boot.wr === Math.ceil(38 / 2), 'la ventana está armada antes de jugar y el cruce es la jornada ' + boot.wr);

const pre = await page.evaluate(() => {
  const out = {};
  (PCF.DATA.winter.moves || []).forEach(m => {
    out[m.id] = {
      src: m.from && PCF.DATA.leaguePlayers[m.from] ? PCF.DATA.leaguePlayers[m.from].some(x => x.s === m.s) : null,
      dst: PCF.DATA.leaguePlayers[m.to] ? PCF.DATA.leaguePlayers[m.to].some(x => x.s === m.s) : null,
    };
  });
  return out;
});
const preIntra = boot.winter.filter(m => m.type === 'transfer' || m.type === 'loan');
const preExt = boot.winter.filter(m => m.type === 'xtransfer' || m.type === 'xloan');
check(preExt.every(m => pre[m.id] && pre[m.id].dst === false), 'control previo: las llegadas externas aún NO están en la liga (la primera vuelta se juega sin ellas)');
check(preIntra.every(m => pre[m.id] && pre[m.id].src === true && pre[m.id].dst === false), 'control previo: los movidos intra-liga están solo en su club de origen antes del cruce');

/* Grabación anterior a la ventana: la prueba de desaplicación limpia. */
const savePre = await page.evaluate(() => {
  PCF.league.save();
  return { key: PCF.DATA.saveKey, raw: localStorage.getItem(PCF.DATA.saveKey) };
});
check(!!savePre.raw, 'grabación pre-ventana creada para la prueba save/load');

/* Sujeto de la cirugía Pichichi/digest: preferentemente el traspaso intra
   (su colocación sí cambia en verano); si la ventana solo tuviera cesión,
   el mecanismo de claves partidas es el mismo. */
const intra = preIntra.find(m => m.type === 'transfer') || preIntra[0];
check(!!intra, 'hay movido intra-liga para la cirugía de Pichichi partido (' + (intra ? intra.name + ' ' + intra.from + '→' + intra.to : 'ninguno') + ')');

async function barridoGol(teamId, short, rawSave, maxSeeds = 900) {
  /* Barrido de semillas contra una grabación fija, patrón de
     smoke-tactica-real: el gol lo produce el motor real (simMatch +
     attributeGoals + noteGoal), no una escritura directa en pstats. Cada
     intento reparte la misma temporada desde el mismo save con una LCG
     distinta hasta que el jugador marca una vez en la clave del club que
     se está verificando. */
  return await page.evaluate(({ teamId, short, rawSave, maxSeeds }) => {
    const key = PCF.DATA.saveKey;
    const rng = seed => {
      let x = seed >>> 0 || 1;
      return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296);
    };
    for (let seed = 1; seed <= maxSeeds; seed++) {
      localStorage.setItem(key, rawSave);
      if (!PCF.league.load()) continue;
      const oldRandom = Math.random;
      Math.random = rng(seed);
      let guard = 100;
      while (guard-- > 0 && !PCF.league.over) {
        const i = PCF.league.nextPlayable(PCF.league.state.ev);
        const ev = PCF.league.EVENTS[i];
        if (ev && ev.comp === 'liga') break;
        PCF.league.playNext();
      }
      PCF.league.playNext();
      Math.random = oldRandom;
      const st = (PCF.league.state.pstats || {})[teamId + '|' + short];
      if (st && st.g > 0) return { seed, g: st.g, round: PCF.league.state.results.length };
    }
    return null;
  }, { teamId, short, rawSave, maxSeeds });
}

console.log('== B) aplicación viva al cruzar la jornada ' + boot.wr + ' ==');
if (intra) {
  const gol0 = await barridoGol(intra.from, intra.s, savePre.raw);
  check(!!(gol0 && gol0.g > 0), 'atribución real primera vuelta: ' + intra.s + ' marca con la clave origen ' + intra.from + '|' + intra.s + (gol0 ? ' (semilla ' + gol0.seed + ', ' + gol0.g + ' gol)' : ' — sin gol en 900 semillas'));
}

await page.evaluate(() => {
  const L = PCF.league;
  let guard = 220;
  while (!L.over && L.state.results.length < L.WINTER_ROUND && guard-- > 0) L.playNext();
});
const cruce = await page.evaluate(() => {
  const out = { rounds: PCF.league.state.results.length, moves: {}, news: PCF.league.state.news.map(n => ({ key: n.key, params: n.params || {}, cat: n.cat })) };
  (PCF.DATA.winter.moves || []).forEach(m => {
    const src = m.from ? (PCF.DATA.leaguePlayers[m.from] || []) : [];
    const dst = PCF.DATA.leaguePlayers[m.to] || [];
    out.moves[m.id] = {
      type: m.type,
      srcCount: src.filter(x => x.s === m.s).length,
      dstCount: dst.filter(x => x.s === m.s).length,
      dstMarked: dst.filter(x => x._w === m.id).length,
    };
  });
  return out;
});
check(cruce.rounds === boot.wr, 'la simulación cruzó exactamente la jornada mitad (' + cruce.rounds + ')');
check(preExt.every(m => cruce.moves[m.id] && cruce.moves[m.id].dstCount === 1 && cruce.moves[m.id].dstMarked === 1), 'al cruzar la ventana las externas entran una sola vez en su destino');
check(preIntra.every(m => cruce.moves[m.id] && cruce.moves[m.id].srcCount === 0 && cruce.moves[m.id].dstCount === 1), 'al cruzar la ventana los intra salen del origen y aparecen en el destino sin duplicados');

const aggKey = 'El mercado de invierno se cierra con {n} movimientos en la Liga.';
const aggNews = cruce.news.filter(n => n.key === aggKey);
check(aggNews.length === 1 && aggNews[0].params.n === boot.winter.length && aggNews[0].cat === 'Liga', 'noticia agregada factual con la cifra exacta (' + (aggNews[0] && aggNews[0].params.n) + ' == ' + boot.winter.length + ', categoría Liga)');
const indNews = cruce.news.filter(n => n.key.includes('mercado de invierno') && n.key !== aggKey);
const esperadasInd = boot.winter.filter(m => m.med >= 70).sort((a, b) => (b.med - a.med) || String(a.name).localeCompare(String(b.name))).slice(0, 2).length;
check(indNews.length === esperadasInd && indNews.every(n => n.cat === 'Liga'), 'noticias individuales de las llegadas top med≥70 (' + indNews.length + ' == ' + esperadasInd + ')');
check(indNews.some(n => n.key.includes('llega cedido')), 'la textura de cesión corta aparece en las noticias de la ventana');

const mercadoInvierno = await page.evaluate((ext) => {
  const id = 't-' + ext.qid;
  const yaEstaba = (PCF.DATA.transfers || []).some(tr => tr.id === id);
  if (!yaEstaba) {
    (PCF.DATA.transfers || []).push({ id, name: ext.name, short: ext.s, pos: ext.pos, med: ext.med, price: 1, club: ext.fromName || 'Exterior' });
  }
  const visible = PCF.league.visibleTransfers().some(tr => tr.id === id);
  if (!yaEstaba) PCF.DATA.transfers.pop();
  return { visible, inyectado: !yaEstaba };
}, preExt[0]);
check(mercadoInvierno.visible === false, 'la agenda viva deja de ofrecer al externo una vez cruzada la ventana (' + preExt[0].name + (mercadoInvierno.inyectado ? ', control inyectado' : ', entrada real') + ')');

const cruceSave = await page.evaluate(() => {
  const ids = [...new Set((PCF.DATA.winter.moves || []).flatMap(m => [m.from, m.to]).filter(Boolean))];
  PCF.league.save();
  return {
    raw: localStorage.getItem(PCF.DATA.saveKey),
    firma: ids.map(id => [id, (PCF.DATA.leaguePlayers[id] || []).map(x => [x.s, x.pos, x.med, x.q || null, x._w || null])]),
  };
});
check(!!cruceSave.raw, 'grabación canónica del cruce creada antes de la cirugía de segunda vuelta');

if (intra) {
  await barridoGol(intra.to, intra.s, cruceSave.raw);
  const split = await page.evaluate((sj) => {
    const ps = PCF.league.state.pstats || {};
    return {
      a: ps[sj.from + '|' + sj.s] || null,
      b: ps[sj.to + '|' + sj.s] || null,
    };
  }, intra);
  check(!!(split.a && split.a.g > 0 && split.b && split.b.g > 0),
    'Pichichi partido en dos clubes: existen ' + intra.from + '|' + intra.s + ' (' + (split.a && split.a.g) + ') y ' + intra.to + '|' + intra.s + ' (' + (split.b && split.b.g) + ')');
  check(!!(split.a && split.a.team && split.a.name && split.a.pos && typeof split.a.g === 'number' && split.b && split.b.team && split.b.name && split.b.pos && typeof split.b.g === 'number'),
    'las dos entradas conservan la forma completa de noteGoal {team,name,pos,g}');
}

/* Firma posterior canónica, grabación y prueba de ida y vuelta save/load.
   El save no serializa D: recargarlo aquí mismo limpia cualquier cicatriz
   de la cirugía y deja los rosters re-derivados en su orden canónico. */
const post = await page.evaluate(() => {
  const ids = [...new Set((PCF.DATA.winter.moves || []).flatMap(m => [m.from, m.to]).filter(Boolean))];
  PCF.league.save();
  const raw = localStorage.getItem(PCF.DATA.saveKey);
  localStorage.setItem(PCF.DATA.saveKey, raw);
  PCF.league.load();
  return {
    raw,
    firma: ids.map(id => [id, (PCF.DATA.leaguePlayers[id] || []).map(x => [x.s, x.pos, x.med, x.q || null, x._w || null])]),
    newsCount: PCF.league.state.news.filter(n => n.key === 'El mercado de invierno se cierra con {n} movimientos en la Liga.').length,
  };
});
check(!!post.raw, 'grabación post-ventana creada tras la aplicación viva');
check(JSON.stringify(post.firma) === JSON.stringify(cruceSave.firma), 'la re-derivación canónica no depende de la cirugía del harness: misma firma de rosters que en el cruce');

const loadPre = await page.evaluate((pre) => {
  localStorage.setItem(PCF.DATA.saveKey, pre.raw);
  const okLoad = PCF.league.load();
  const out = { okLoad, moves: {}, news: PCF.league.state.news.filter(n => n.key.includes('mercado de invierno')).length };
  (PCF.DATA.winter.moves || []).forEach(m => {
    const src = m.from ? (PCF.DATA.leaguePlayers[m.from] || []) : [];
    const dst = PCF.DATA.leaguePlayers[m.to] || [];
    out.moves[m.id] = { src: src.filter(x => x.s === m.s).length, dst: dst.filter(x => x.s === m.s).length };
  });
  return out;
}, { raw: savePre.raw });
check(loadPre.okLoad === true, 'load() acepta la grabación anterior a la ventana');
check(preExt.every(m => loadPre.moves[m.id] && loadPre.moves[m.id].dst === 0) && preIntra.every(m => loadPre.moves[m.id] && loadPre.moves[m.id].src === 1 && loadPre.moves[m.id].dst === 0),
  'cargar una grabación anterior DESAPLICA limpio: no queda cicatriz de la ventana en los rosters');
check(loadPre.news === 0, 'la grabación anterior no contiene noticias de invierno espurias');

const loadPost = await page.evaluate((raw) => {
  localStorage.setItem(PCF.DATA.saveKey, raw);
  const okLoad = PCF.league.load();
  const ids = [...new Set((PCF.DATA.winter.moves || []).flatMap(m => [m.from, m.to]).filter(Boolean))];
  return {
    okLoad,
    firma: ids.map(id => [id, (PCF.DATA.leaguePlayers[id] || []).map(x => [x.s, x.pos, x.med, x.q || null, x._w || null])]),
    agg: PCF.league.state.news.filter(n => n.key === 'El mercado de invierno se cierra con {n} movimientos en la Liga.').length,
    ind: PCF.league.state.news.filter(n => n.key.includes('mercado de invierno') && n.key !== 'El mercado de invierno se cierra con {n} movimientos en la Liga.').length,
  };
}, post.raw);
check(loadPost.okLoad === true, 'load() acepta la grabación posterior a la ventana');
check(JSON.stringify(loadPost.firma) === JSON.stringify(cruceSave.firma), 'save/load post-ventana re-deriva los rosters exactamente, bit a bit, sin estado nuevo');
check(loadPost.agg === 1 && loadPost.ind === indNews.length, 'las noticias de invierno no se duplican tras re-derivar en load (' + loadPost.agg + ' agregada, ' + loadPost.ind + ' individuales)');

const dedupeVivo = await page.evaluate(({ ext, rawCanon }) => {
  const s = JSON.parse(rawCanon);
  const base = s.squad[0];
  s.squad.push({ ...base, id: ext.qid, name: ext.name, raw: ext.name, short: ext.s, pos: ext.pos, med: ext.med });
  localStorage.setItem(PCF.DATA.saveKey, JSON.stringify(s));
  const okDup = PCF.league.load();
  const trasDup = (PCF.DATA.leaguePlayers[ext.to] || []).filter(x => x.q === ext.qid || x._w === ext.id).length;
  localStorage.setItem(PCF.DATA.saveKey, rawCanon);
  const okCanon = PCF.league.load();
  const trasCanon = (PCF.DATA.leaguePlayers[ext.to] || []).filter(x => x.q === ext.qid || x._w === ext.id).length;
  return { okDup, trasDup, okCanon, trasCanon };
}, { ext: preExt[0], rawCanon: post.raw });
check(dedupeVivo.okDup === true && dedupeVivo.trasDup === 0, 'dedupe vivo: si el usuario fichó al ancla antes de enero, la llegada externa no se duplica al re-derivar (' + preExt[0].name + ')');
check(dedupeVivo.okCanon === true && dedupeVivo.trasCanon === 1, 'restauración canónica tras la cirugía de dedupe: la ventana vuelve bit a bit');

const i18n = await page.evaluate(() => {
  const antes = PCF.i18n.lang;
  PCF.i18n.setLang('de');
  const agg = PCF.i18n.t('El mercado de invierno se cierra con {n} movimientos en la Liga.', { n: 7 });
  const tra = PCF.i18n.t('{name} ficha por el {to} en el mercado de invierno procedente del {from}.', { name: 'X', to: 'A', from: 'B' });
  const ces = PCF.i18n.t('{name} llega cedido al {to} hasta final de temporada en el mercado de invierno.', { name: 'X', to: 'A' });
  PCF.i18n.setLang(antes || 'es');
  return { agg, tra, ces };
});
check(i18n.agg.includes('Wintermarkt') && !i18n.agg.includes('invierno'), 'i18n: la agregada de la ventana se traduce al alemán');
check(i18n.tra.includes('Wintermarkt') && !i18n.tra.includes('mercado de invierno'), 'i18n: la llegada permanente se traduce al alemán');
check(i18n.ces.includes('Leihe') && !i18n.ces.includes('cedido'), 'i18n: la cesión corta se traduce al alemán');

console.log('== C) cierre de temporada y composición anual con el mismo paquete ==');
await page.evaluate(() => {
  const L = PCF.league;
  let guard = 420;
  while (!L.over && guard-- > 0) {
      /* indulto del palco (spec directiva): en una simulación sin gestión
         la junta puede cesar al mánager y la temporada se congela — el
         harness mide otra cosa, reseteo del cese y a seguir */
      const b = L.board && L.board();
      if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
      if (!L.playNext()) break;
    }
});
ok('temporada completa simulada sin fichajes del usuario');

/* Cirugía de digest partido: el movido intra recibe el mínimo alto de su
   demarcación en CADA club. No se inventan entradas planas: se conserva la
   forma completa noteGoal y la cosecha real decide el ajuste. */
if (intra) {
  await page.evaluate((sj) => {
    const minHi = { DEF: 3, MED: 4, DEL: 7 };
    const g = minHi[sj.pos] || 4;
    const S = PCF.league.state;
    [sj.from, sj.to].forEach(team => {
      const k = team + '|' + sj.s;
      const cur = S.pstats[k] || { team, name: sj.s, pos: sj.pos, g: 0 };
      cur.team = team; cur.name = sj.s; cur.pos = sj.pos; cur.g = g;
      S.pstats[k] = cur;
    });
  }, intra);
  ok('cirugía de digest partido aplicada a ' + intra.s + ' en las dos claves club|short');
}

const ext = await page.evaluate(() => {
  const L = PCF.league, D = PCF.DATA, S = L.state;
  const lp = PCF.evolution.pack.leaguePlayersForDigest(D.leaguePlayers || {}, D.winter && D.winter.moves);
  return {
    teams: (D.teams || []).map(t => t.id),
    leaguePlayers: lp,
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
const digest1 = EVP.rivalDigest({
  teams: ext.teams, leaguePlayers: ext.leaguePlayers, pstats: ext.pstats,
  userTeam: ext.userTeam, userSquad: ext.userSquadLite,
});
const userAdj1 = EVP.userAdjustments({ squad: ext.userFull, jornadas: ext.jornadas });
if (intra) {
  const ka = intra.from + '|' + intra.s;
  const kb = intra.to + '|' + intra.s;
  check((digest1[ka] || 0) > 0 && (digest1[kb] || 0) > 0,
    'la cosecha viva produce las DOS claves del movido intra-liga (' + ka + '=' + (digest1[ka] || 0) + ', ' + kb + '=' + (digest1[kb] || 0) + ')');
}
const oracle1 = EVP.evolvePack(JSON.parse(JSON.stringify(seed)), runtimeProxy, MAD_QID, 2001, [], 1, {
  digests: { 2001: digest1 }, userAdj: userAdj1, intlByYear,
});
check(JSON.stringify(sigMoves(oracle1.winter)) === JSON.stringify(sigMoves(boot.winter)),
  'la composición anual consume el MISMO paquete de invierno que aplicó la temporada viva');
check((oracle1.winterSeen || []).length >= boot.winter.filter(m => m.type === 'xtransfer' || m.type === 'xloan').length,
  'el registro derivable de externos entrados existe para la monotonía de la ventana siguiente (' + (oracle1.winterSeen || []).length + ')');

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
await page.waitForTimeout(6000);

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
    idx,
    winter: (PCF.DATA.winter && PCF.DATA.winter.moves) || [],
    seasonYear: PCF.DATA.winter && PCF.DATA.winter.seasonYear,
    offseasonKeys: payload && payload.offseason ? Object.keys(payload.offseason) : [],
    mdigest: payload && payload.mdigest ? Object.keys(payload.mdigest) : [],
  };
});
if (!t2) {
  fail('la T+1 no arrancó tras la transición');
} else {
  check(t2.season === '2001/2002', 'la T+1 arranca en 2001/2002');
  check(t2.seasonYear === 2001 && t2.winter.length >= 3 && t2.winter.length <= 8, 'la temporada viva T+1 trae pre-derivada su propia ventana 2001 dentro de banda (' + t2.winter.length + ')');
  const clubsT2 = (oracle1.pack.clubs || [])
    .filter(c => c.club_wikipedia_title)
    .map(c => ({ ...c, squad: (c.squad || []).slice(), youth: (c.youth || []).slice() }));
  const esperadaT2 = EVP.winterPass(clubsT2, 2001, MAD_QID, {
    intl: intlByYear[2001], competition: seed.competition, country: seed.country,
    winterSeen: new Set(oracle1.winterSeen || []),
  });
  check(JSON.stringify(sigMoves(t2.winter)) === JSON.stringify(sigMoves(esperadaT2)),
    'la ventana viva de la T+1 es la oráculo exacta sobre el mundo compuesto y la memoria derivable de externos (' + esperadaT2.length + ' movimientos)');
  check(!t2.offseasonKeys.includes('winter'), 'el offseason de la T+1 sigue siendo solo verano: sin noticias de invierno');
  check(t2.mdigest.includes('2001'), 'la memoria mdigest de la temporada cerrada viaja en el payload');

  const multi1 = {};
  oracle1.pack.clubs.forEach(c => {
    multi1[keyOf(c)] = (c.squad || []).map(p => p.position + ':' + medOf(p)).sort();
  });
  const cmp = [];
  Object.keys(t2.idx).forEach(k => {
    if (k === MAD_QID) return;
    if (!multi1[k]) return;   // ascendidos sintéticos: fuera de la composición real, documentado
    cmp.push({ k, igual: (multi1[k] || []).join(',') === (t2.idx[k] || []).join(',') });
  });
  const mal = cmp.filter(x => !x.igual);
  check(cmp.length >= 15, 'el índice ligero de la T+1 cubre la liga real (' + cmp.length + ' clubes comparados)');
  check(mal.length === 0,
    'COMPOSICIÓN CABLEADA: la T+1 reproduce la oráculo bit a bit con llegadas externas permanentes, traspasos y cesiones de invierno invisibles en la propiedad' + (mal.length ? ' — MAL en ' + mal.length + ' clubes: ' + mal.slice(0, 3).map(x => x.k).join(',') : ''));
}

await page.screenshot({ path: outDir + '/invierno-t2.png', fullPage: false });
console.log('\n== RESULTADO ==');
console.log('PASS:', oks.length, 'FAIL:', fails.length, 'ERRORES JS:', errors.length);
fails.forEach((f) => console.log('  FAIL:', f));
errors.slice(0, 8).forEach((e) => console.log('  JS:', e));
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
