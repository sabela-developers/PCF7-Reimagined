/* smoke-campeon.mjs — e2e de la ESCENA DE CAMPEÓN (factory F-16,
   spec docs/factory/specs/premios-ceremonias.md regla 3).

   Verifica sobre el fixture canónico (Málaga CF, La Liga 2000/2001):

   1. API: S.titles, exports (championOn, championTitles,
      championPending, championSeen) y la opción `champion` ya `live`.
   2. LIGA: alirón matemático (renta inalcanzable por cirugía de tabla)
      → título registrado con jornadas restantes, noticia, palmarés
      vivo (S.career.palmares) y la escena abriéndose sola por la vía
      UI real (SEGUIR → partido → Continuar → pantalla sobre el modal).
   3. OPCIÓN OFF: `champion` apagado no abre la escena (championPending
      null) aunque el título siga registrado — la celebración es
      preferencia, el hecho y el palmarés no.
   4. COPA: final ganada por barrido de semillas con restauración —
      título con rival/sede, copa marcada champion, palmarés vivo y
      escena pendiente que se abre al terminar el partido siguiente.
   5. PALMARÉS: closeSeason deduplica lo que el palmarés vivo ya tiene
      (el título se apunta al ganarlo, no al cruzar el verano).
   6. PERSISTENCIA: grabarFixture → cargarFixture conserva S.titles
      byte a byte (marcas `seen` incluidas).

   Uso: node tools/visual/smoke-campeon.mjs [url] [seed] */

import { harness, bootPartida, avanzarJornadas, grabarFixture, cargarFixture, PRNG_SRC } from './lib-fixture.mjs';

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const SEED = parseInt(process.argv[3] || '7', 10);
const FIXTURE_FILE = 'artifacts/fixtures/campeon.json';

const { browser, page, errors, fails, check } = await harness();
page.on('dialog', (d) => d.accept().catch(() => {}));
page.on('pageerror', (e) => console.log('  [pageerror]', e.stack || e.message));

const boot = await bootPartida(page, { url, sink: { errors } });
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
if (!boot.booted) { console.log('FAIL: no arrancó el pack'); await browser.close(); process.exit(1); }

/* ---------- 1. API, config y opción ---------- */
console.log('\n=== 1. API ===');
const api = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const opt = (PCF.mgr.OPTIONS || []).find(o => o.id === 'champion');
  return {
    titles: Array.isArray(s.titles),
    fns: ['championOn', 'championTitles', 'championPending', 'championSeen']
      .every(k => typeof L[k] === 'function'),
    optLive: !!(opt && opt.live === true),
    on: L.championOn() === true,
    pendingNull: L.championPending() === null,
  };
});
console.log('  api:', JSON.stringify(api));
check(api.titles, 'API: S.titles es un array');
check(api.fns, 'API: exports champion*');
check(api.optLive, 'API: la opción champion es live');
check(api.on && api.pendingNull, 'API: opción encendida y sin pendiente al arranque');

/* ---------- 2. LIGA: alirón matemático + escena por la vía UI ---------- */
console.log('\n=== 2. LIGA — alirón y escena real ===');
await avanzarJornadas(page, 5, { seed: SEED });
const pre = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  /* Carrera con memoria para medir el push vivo del palmarés y una renta
     inalcanzable: la próxima jornada de liga es alirón matemático. */
  s.career = { seasons: 0, palmares: [], history: [] };
  s.table[L.U].pts = 160;
  /* El próximo evento jugable debe ser de liga: las copas intercaladas
     se saltan headless hasta que toque jornada. */
  let g = 0;
  while (g++ < 12 && L.eventAt(L.state.ev).comp !== 'liga') L.playNext();
  return { nextComp: L.eventAt(L.state.ev).comp, round: s.results.length };
});
console.log('  pre:', JSON.stringify(pre));
check(pre.nextComp === 'liga', 'liga: el próximo partido es de liga');

await page.click('#btn-play');
await page.waitForSelector('#modal-body [data-action="quick"]', { timeout: 8000 });
await page.click('#modal-body [data-action="quick"]');
/* La escena se abre sola al terminar el partido (renderAll): cubre el
   modal de la crónica y devuelve a él al cerrar. */
await page.waitForSelector('#scr-body .champ', { timeout: 8000 });

const liga = await page.evaluate(() => {
  const L = PCF.league, s = L.state, D = PCF.DATA;
  const tit = (s.titles || []).find(x => x.comp === 'liga');
  const palm = (s.career && s.career.palmares) || [];
  return {
    tit, seen: !!(tit && tit.seen === true),
    restan: tit ? tit.restan : -1,
    palmLiga: palm.find(p => p.comp === 'liga' && p.season === D.season),
    aliron: s.news.some(n => (n.key || '').includes('Alirón')),
    pending: L.championPending(),
    champDom: !!document.querySelector('#scr-body .champ[data-champ="liga"]'),
    copaSrc: (document.querySelector('#scr-body .champ__copa') || {}).src || '',
    headlines: document.querySelectorAll('#scr-body .champ__headline').length,
    nuevo: !!document.querySelector('#scr-body .champ__palm .is-new'),
    gold: !!document.querySelector('#scr-body .fin__hero--user'),
    ctaDesk: !!document.querySelector('#scr-body .champ [data-action="close-screen"]'),
    ctaFin: !!document.querySelector('#scr-body .champ [data-open="partido"]'),
  };
});
console.log('  liga:', JSON.stringify(liga));
check(!!liga.tit, 'liga: título registrado en S.titles');
check(liga.restan > 0, 'liga: alirón matemático con jornadas restantes');
check(liga.seen, 'liga: la escena marcó el título visto al abrirse');
check(!!liga.palmLiga, 'liga: el palmarés vivo de la carrera lo apunta ya');
check(liga.aliron, 'liga: noticia de alirón en el diario');
check(!liga.pending, 'liga: no quedan escenas pendientes');
check(liga.champDom && liga.gold, 'liga: escena montada con héroe dorado');
check(liga.copaSrc.includes('trofeo'), 'liga: trofeo real en la escena');
check(liga.headlines >= 2 && liga.nuevo, 'liga: titulares y palmarés con entrada nueva');
check(liga.ctaDesk && !liga.ctaFin, 'liga: CTA a seguir la temporada (aún no hay cierre)');

/* Cerrar la escena por su CTA: con el modal del partido debajo se
   vuelve a él (screenReturn) — re-renderizado a la previa siguiente,
   la crónica congelada era DOM efímero. */
await page.click('#scr-body .champ [data-action="close-screen"]');
await page.waitForSelector('#screen[hidden]', { state: 'attached', timeout: 8000 });
const retorno = await page.evaluate(() => ({
  modal: !document.getElementById('modal').hidden,
  screen: !document.getElementById('screen').hidden,
  previa: !!document.querySelector('#modal-body [data-action="quick"]'),
}));
console.log('  retorno:', JSON.stringify(retorno));
check(retorno.modal && !retorno.screen && retorno.previa, 'liga: cerrar la escena devuelve al partido abierto debajo');
/* Salir al desk: jugar la previa restaurada y cerrar la crónica. */
await page.click('#modal-body [data-action="quick"]');
await page.waitForSelector('#modal-body [data-action="close"]', { timeout: 8000 });
await page.click('#modal-body [data-action="close"]');
await page.waitForTimeout(400);

/* ---------- 3. OPCIÓN OFF ---------- */
console.log('\n=== 3. OPCIÓN OFF ===');
const off = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  PCF.mgr.set('champion', false);
  s.titles[0].seen = false;
  const offPend = L.championPending();
  PCF.mgr.set('champion', true);
  const onPend = L.championPending();
  s.titles[0].seen = true; /* la escena ya se celebró por la vía real */
  return { offPend: !!offPend, onPend: !!(onPend && onPend.comp === 'liga') };
});
console.log('  off:', JSON.stringify(off));
check(!off.offPend, 'opción OFF: ninguna escena pendiente aunque el título exista');
check(off.onPend, 'opción ON: la escena vuelve a ofrecerse si no se vio');

/* ---------- 4. COPA: final ganada (barrido con restauración) ---------- */
console.log('\n=== 4. COPA — final ganada ===');
const copaInfo = await page.evaluate(() => {
  const L = PCF.league, C = L.COMPS.copa;
  const finRound = C.rounds.length - 1;
  const evIdx = L.EVENTS.findIndex(e => e.comp === 'copa' && e.round === finRound);
  return { finRound, evIdx, venue: C.finalVenue, name: C.name };
});
console.log('  copaInfo:', JSON.stringify(copaInfo));
check(copaInfo.evIdx >= 0, 'copa: el calendario tiene evento de final');

const copa = await page.evaluate(([src, finRound, evIdx]) => {
  eval(src);
  const L = PCF.league, s = L.state;
  const opp0 = (PCF.DATA.teams || []).find(t => t.id !== L.U).id;
  /* El usuario llega a la final: todas las rondas previas ganadas. */
  for (let i = 0; i < finRound; i++)
    s.cups.copa.ties[i] = { opp: opp0, homeFirst: true, legs: [{ h: L.U, a: opp0, hg: 2, ag: 0 }], winner: L.U, pens: null };
  s.cups.copa.alive = true;
  s.ev = evIdx;
  const key = PCF.DATA.saveKey || 'pcf7-temporada-99';
  const snap = JSON.stringify(s);
  for (let seed = 1; seed <= 90; seed++) {
    try { localStorage.removeItem('pcf7-current'); } catch (e) {}
    localStorage.setItem(key, snap);
    L.load();
    Math.random = mulberry32(seed * 7919 + 13);
    L.playNext();
    if (L.state.cups.copa.champion) {
      const t = (L.state.titles || []).find(x => x.comp === 'copa');
      const pend = L.championPending();
      return {
        seed, tit: t, champion: true,
        palm: (L.state.career && L.state.career.palmares) || [],
        pending: pend ? pend.comp : null,
      };
    }
  }
  return null;
}, [PRNG_SRC, copaInfo.finRound, copaInfo.evIdx]);
console.log('  copa:', JSON.stringify(copa));
check(!!copa, 'copa: la final se gana en el barrido de semillas');
check(copa && copa.tit && !!copa.tit.rival && !!copa.tit.venue, 'copa: título con rival y sede de la final');
check(copa && copa.palm.some(p => p.comp === 'copa'), 'copa: el palmarés vivo la apunta ya');
check(copa && copa.pending === 'copa', 'copa: la escena queda pendiente de celebrar');

/* La escena copera se abre sola al terminar el siguiente partido por la
   vía UI real. */
await page.click('#btn-play');
await page.waitForSelector('#modal-body [data-action="quick"]', { timeout: 8000 });
await page.click('#modal-body [data-action="quick"]');
await page.waitForSelector('#scr-body .champ[data-champ="copa"]', { timeout: 8000 });
const copaDom = await page.evaluate(() => ({
  hero: (document.querySelector('#scr-body .champ__comp') || {}).textContent || '',
  meta: (document.querySelector('#scr-body .champ .fin__hero__meta') || {}).textContent || '',
  headlines: document.querySelectorAll('#scr-body .champ__headline').length,
  copas: (document.querySelector('#scr-body .champ__copa') || {}).src || '',
}));
console.log('  copaDom:', JSON.stringify(copaDom));
check(copaDom.meta.includes(copaInfo.venue), 'copa: la escena nombra la sede de la final');
check(copaDom.headlines >= 2, 'copa: titulares de la final');
check(copaDom.copas.includes('trofeo'), 'copa: trofeo real en la escena');
await page.click('#scr-body .champ [data-action="close-screen"], #scr-body .champ [data-open="partido"]');
await page.waitForTimeout(600);

/* ---------- 5. PALMARÉS: closeSeason deduplica lo ya vivo ---------- */
console.log('\n=== 5. PALMARÉS — dedupe del cierre ===');
const dedupe = await page.evaluate(() => {
  const L = PCF.league, s = L.state, D = PCF.DATA;
  const antes = (s.career.palmares || []).length;
  const snap = {
    season: D.season, div: 1, pos: 1, pts: 99, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0,
    leagueChampion: true, leagueName: D.leagueName || 'Liga',
    cupsWon: [{ id: 'copa', name: (L.COMPS.copa || {}).name || 'copa' }],
    awardsWon: [],
  };
  const c = PCF.evolution.career.closeSeason(s.career, snap);
  return { antes, despues: c.palmares.length };
});
console.log('  dedupe:', JSON.stringify(dedupe));
check(dedupe.despues === dedupe.antes, 'palmarés: closeSeason no duplica los títulos ya apuntados en vivo');

/* ---------- 6. PERSISTENCIA ---------- */
console.log('\n=== 6. PERSISTENCIA ===');
await grabarFixture(page, FIXTURE_FILE);
const tAntes = await page.evaluate(() => JSON.stringify(PCF.league.state.titles));
const okLoad = await cargarFixture(page, FIXTURE_FILE);
const tDesp = await page.evaluate(() => JSON.stringify(PCF.league.state.titles));
console.log(`  load: ${okLoad} · byte-equal: ${tAntes === tDesp}`);
check(okLoad === true, 'persistencia: el fixture carga');
check(tAntes === tDesp, 'persistencia: S.titles byte-equal tras save/load');

/* ---------- resumen ---------- */
console.log('\n=== RESUMEN ===');
console.log(`errores JS: ${errors.length}`);
errors.forEach(e => console.log('  ERR:', e));
console.log(`fallos: ${fails.length}`);
fails.forEach(f => console.log('  FAIL:', f));
await browser.close();
if (errors.length || fails.length) process.exit(1);
console.log('OK');
