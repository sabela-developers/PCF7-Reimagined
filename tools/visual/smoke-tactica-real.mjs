/* Verificación end-to-end de la letra c1 de TÁCTICA: las flechas y la
   presión dejan firma causal en el PARTIDO REAL. Flujo: Málaga 2000/01,
   control negativo con táctica neutra, dibujo extremo coherente de estrés
   (salida total + repliegue + presión: cohesión baja y desgaste máximo),
   búsqueda de semilla por cirugía save/load y partido real por la vía UI.
   Uso: node tools/visual/smoke-tactica-real.mjs [url] */
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((c) => existsSync(c));
if (!executablePath) throw new Error('No Chrome/Edge');

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const outDir = 'artifacts/visual';
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
const fails = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 180)); });
const check = (cond, msg) => { if (!cond) fails.push(msg); };
const prngSrc = `var mulberry32 = a => function () {
  a |= 0; a = a + 0x6D2B79F5 | 0;
  let t = Math.imul(a ^ a >>> 15, 1 | a);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};`;

await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(900);
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(800);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(1800);
const ypanel = page.locator('[data-ts="ypanel"]').first();
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(500); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(800); }
else errors.push('no existe el botón de temporada 2000/2001');
let club = page.locator('[data-ts="club:Q8857"]').first();
if (!(await club.count())) club = page.locator('.ts-club').first();
await club.click();
await page.waitForTimeout(450);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(7000);
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1000);

const boot = await page.evaluate(() => ({
  booted: PCF.packboot.booted(), season: PCF.DATA.season, team: PCF.DATA.userTeam,
  fixture: (() => { const fx = PCF.league.fixtureAt(PCF.league.state.ev); return fx ? { h: fx.h, a: fx.a, comp: fx.comp } : null; })(),
  neutral: PCF.league.tacticalReport(),
}));
console.log('=== ARRANQUE MÁLAGA 2000/01 ===');
console.log(JSON.stringify({ ...boot, neutral: { atkMul: boot.neutral.atkMul, concedeMul: boot.neutral.concedeMul, wear: boot.neutral.wear } }, null, 1));
check(boot.booted, 'packboot no arrancó');
check(boot.season === '2000/2001', `temporada inesperada: ${boot.season}`);
check(boot.team === 'Q8857', `no se eligió el Málaga (${boot.team})`);
check(Math.abs(boot.neutral.atkMul - 1) < 1e-9 && Math.abs(boot.neutral.concedeMul - 1) < 1e-9, 'la táctica no arranca neutra');

const negativo = await page.evaluate((prng) => {
  eval(prng);
  const L = PCF.league;
  L.save();
  const realRandom = Math.random;
  const out = { seeds: 30, tacticalEvents: 0, tacticalGoals: 0, reports: 0 };
  for (let seed = 1; seed <= out.seeds; seed++) {
    L.load();
    Math.random = mulberry32(seed);
    const m = L.playNext();
    const ev = m ? m.events : [];
    out.tacticalGoals += ev.filter(e => e.type === 'goal' && e.tactical).length;
    out.tacticalEvents += ev.filter(e => e.type === 'tactic').length;
    out.reports += ev.filter(e => e.key && String(e.key).startsWith('Informe táctico:')).length;
  }
  L.load();
  Math.random = realRandom;
  return out;
}, prngSrc);
console.log('=== CONTROL NEGATIVO: TÁCTICA NEUTRA ===');
console.log(JSON.stringify(negativo, null, 1));
check(negativo.tacticalGoals === 0 && negativo.tacticalEvents === 0 && negativo.reports === 0,
  `la táctica neutra produce teatro (${JSON.stringify(negativo)})`);

const configuracion = await page.evaluate(() => {
  const L = PCF.league;
  const av = L.advanced();
  Object.assign(av, { width: 2, line: 1, compact: 1, focus: 2, lanes: [true, false, true] });
  av.ball = { POR: 0, DEF: 3, MED: 3, DEL: 3 };
  const slots = PCF.DATA.formations[L.state.formation] || [];
  slots.forEach((sl, i) => {
    if (sl.pos === 'POR') return;
    L.setAdvRun('attack', i, sl.x, sl.y - 24);
    if (sl.pos !== 'DEL') L.setAdvRun('defense', i, sl.x, sl.y + 24);
    L.setAdvMark(i, 2);
  });
  const r = L.tacticalReport();
  return {
    formation: L.state.formation,
    atkMul: r.atkMul, concedeMul: r.concedeMul, wear: r.wear, cohesion: r.cohesion,
    attackChannels: r._influence.attackChannels,
    defenseChannels: r._influence.defenseChannels,
    attackActors: Object.fromEntries(Object.entries(r._influence.attackActors).map(([k, v]) => [k, v.length])),
    defenseActors: Object.fromEntries(Object.entries(r._influence.defenseActors).map(([k, v]) => [k, v.length])),
  };
});
console.log('=== DIBUJO DE ESTRÉS: INFORME ===');
console.log(JSON.stringify(configuracion, null, 1));
check(configuracion.atkMul > 1.04, `el dibujo extremo no levanta el ataque (${configuracion.atkMul})`);
check(configuracion.concedeMul < 1, `el repliegue extremo no reduce el riesgo (${configuracion.concedeMul})`);
check(configuracion.wear > 1.2 && configuracion.cohesion <= 60, 'el dibujo extremo no paga desgaste/cohesión');
check(configuracion.attackChannels.run > 0 && configuracion.defenseChannels.run > 0, 'los canales de flechas no quedan cargados');
check(configuracion.attackActors.run >= 8 && configuracion.defenseActors.run >= 6, 'los actores de las flechas no quedan cargados');

const scan = await page.evaluate((prng) => {
  eval(prng);
  const L = PCF.league;
  L.save();
  const realRandom = Math.random;
  const out = { seeds: 300, attack: 0, defense: 0, both: 0, firstAttack: null, firstDefense: null, firstBoth: null, sample: null };
  for (let seed = 1; seed <= out.seeds; seed++) {
    L.load();
    Math.random = mulberry32(seed);
    const m = L.playNext();
    const ev = m ? m.events : [];
    const tg = ev.filter(e => e.type === 'goal' && e.tactical);
    const st = ev.filter(e => e.type === 'tactic' && e.tactical);
    if (tg.length) { out.attack++; if (out.firstAttack == null) out.firstAttack = seed; }
    if (st.length) { out.defense++; if (out.firstDefense == null) out.firstDefense = seed; }
    if (tg.length && st.length) {
      out.both++;
      if (out.firstBoth == null) {
        out.firstBoth = seed;
        out.sample = {
          score: `${m.hg}-${m.ag}`,
          goals: tg.map(e => ({ channel: e.tactical, player: e.player, key: e.key })),
          stops: st.map(e => ({ channel: e.tactical, key: e.key })),
        };
        break;
      }
    }
  }
  L.load();
  Math.random = realRandom;
  return out;
}, prngSrc);
console.log('=== CIRUGÍA DE SEMILLA (save/load) ===');
console.log(JSON.stringify(scan, null, 1));
check(scan.firstBoth != null, `ninguna semilla de ${scan.seeds} produce gol de pizarra + intervención defensiva`);
check(scan.attack > 0 && scan.defense > 0, 'el barrido no produce ninguna firma táctica');

if (scan.firstBoth != null) {
  await page.locator('#btn-play').first().click();
  await page.waitForTimeout(900);
  check(await page.locator('[data-action="quick"]').count() > 0, 'no se abrió la previa del partido');
  await page.evaluate(([seed, prng]) => {
    eval(prng);
    const realRandom = Math.random;
    Math.random = mulberry32(seed);
    document.querySelector('[data-action="quick"]').click();
    Math.random = realRandom;
  }, [scan.firstBoth, prngSrc]);
  await page.waitForTimeout(1000);
}

const match = await page.evaluate(() => {
  const L = PCF.league;
  const m = L.state.lastMatch;
  const userHome = m && m.h === L.U;
  const ug = m ? (userHome ? m.hg : m.ag) : -1;
  const ev = m ? m.events : [];
  const tacticalGoals = ev.filter(e => e.type === 'goal' && e.tactical);
  const stops = ev.filter(e => e.type === 'tactic' && e.tactical);
  const reportEvents = ev.filter(e => e.key && String(e.key).startsWith('Informe táctico:'));
  const logText = document.querySelector('#match-log') ? document.querySelector('#match-log').innerText : '';
  const expected = tacticalGoals.concat(stops, reportEvents).map(e => PCF.i18n.t(e.key, e.params));
  const rep = L.tacticalReport();
  const actorsFor = e => {
    const bag = e.type === 'goal' ? rep._influence.attackActors[e.tactical] : rep._influence.defenseActors[e.tactical];
    return (bag || []).map(a => a.id);
  };
  const pstatsU = Object.values(L.state.pstats || {}).filter(p => p.team === L.U).reduce((a, p) => a + p.g, 0);
  return {
    comp: m && m.comp, score: m ? `${m.hg}-${m.ag}` : null, ug,
    userGoalEvents: ev.filter(e => e.type === 'goal' && e.user).length,
    tacticalGoals: tacticalGoals.map(e => ({ min: e.min, channel: e.tactical, player: e.player, pid: e.pid, key: e.key, actorOk: actorsFor(e).includes(e.pid) })),
    stops: stops.map(e => ({ min: e.min, channel: e.tactical, pid: e.pid, key: e.key, actorOk: actorsFor(e).includes(e.pid) })),
    reportEvents: reportEvents.map(e => ({ key: e.key, text: PCF.i18n.t(e.key, e.params) })),
    domTactic: document.querySelectorAll('#match-log .ev--tactic').length,
    missingDom: expected.filter(x => x && !logText.includes(x)),
    logTail: logText.split('\n').slice(-8),
    pstatsU,
    played: Object.keys(L.state.played).length,
  };
});
console.log('=== PARTIDO REAL CON FIRMA TÁCTICA ===');
console.log(JSON.stringify(match, null, 1));
check(match.played >= 1, 'no se disputó el partido real');
check(match.comp === 'liga', `el partido no es de liga (${match.comp})`);
check(match.tacticalGoals.length >= 1, 'no aparece ningún gol de excedente táctico en el partido real');
check(match.stops.length >= 1, 'no aparece ninguna intervención defensiva táctica en el partido real');
check(match.reportEvents.length === 1, `la línea factual de informe no aparece exactamente una vez (${match.reportEvents.length})`);
check(match.tacticalGoals.every(e => e.channel === 'lane' || e.channel === 'shape' || e.actorOk), 'un gol de flecha/presión no lo firma un jugador con esa instrucción');
check(match.stops.every(e => e.actorOk), 'una intervención defensiva no la firma un jugador con esa instrucción');
check(match.userGoalEvents === match.ug, `los goles narrados (${match.userGoalEvents}) no cuadran con el marcador (${match.ug})`);
check(match.pstatsU === match.ug, `el Pichichi (${match.pstatsU}) diverge de los goles narrados (${match.ug})`);
check(match.missingDom.length === 0, `líneas tácticas ausentes del DOM: ${match.missingDom.slice(0, 2).join(' | ')}`);
check(match.domTactic >= match.stops.length + 1, 'las líneas tácticas no llevan la clase visual ev--tactic');
await page.screenshot({ path: `${outDir}/tactica-real-firma.png` });

/* Persistencia real: grabación manual, recarga completa y reentrada por la
   vía «manager → Cargar liga». La firma narrada debe sobrevivir; el metadato
   de cálculo (attackExtra/defenseStops) no puede colarse en el save. */
if (match.tacticalGoals.length) {
  const saveOk = await page.evaluate(() => PCF.league.save());
  check(saveOk, 'la grabación manual devolvió false');
  const leakBeforeReload = await page.evaluate(() => Object.keys(localStorage)
    .map(k => localStorage.getItem(k) || '')
    .some(raw => raw.includes('attackExtra') || raw.includes('defenseStops')));
  check(!leakBeforeReload, 'el save contiene metadatos transitorios de cálculo táctico');
  await page.reload({ waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(1000);
  await page.locator('[data-lmod="manager"]').first().click();
  await page.waitForTimeout(800);
  const loadBtn = page.locator('[data-ps="load"]').first();
  check(await loadBtn.count() > 0, 'la vía real de reentrada no ofrece «Cargar liga»');
  if (await loadBtn.count()) {
    await loadBtn.click();
    await page.waitForTimeout(1200);
  }
  const persisted = await page.evaluate(() => {
    const m = PCF.league.state.lastMatch;
    const ev = m ? m.events : [];
    return {
      score: m ? `${m.hg}-${m.ag}` : null,
      tacticalGoals: ev.filter(e => e.type === 'goal' && e.tactical).length,
      stops: ev.filter(e => e.type === 'tactic' && e.tactical).length,
      reports: ev.filter(e => e.key && String(e.key).startsWith('Informe táctico:')).length,
      played: Object.keys(PCF.league.state.played).length,
    };
  });
  console.log('=== PERSISTENCIA TRAS RECARGA REAL ===');
  console.log(JSON.stringify(persisted, null, 1));
  check(persisted.score === match.score, `el marcador no sobrevive a la recarga (${persisted.score} vs ${match.score})`);
  check(persisted.tacticalGoals === match.tacticalGoals.length && persisted.stops === match.stops.length && persisted.reports === 1,
    'la firma táctica narrada no sobrevive a grabar/recargar');
  check(persisted.played === match.played, 'la jornada jugada no sobrevive a la recarga');
}

console.log('=== ERRORES JS (' + errors.length + ') ===');
errors.slice(0, 10).forEach((e) => console.log(' ·', e));
console.log('=== FALLOS FUNCIONALES (' + fails.length + ') ===');
fails.forEach((f) => console.log(' ·', f));
await browser.close();
process.exit(errors.length + fails.length ? 1 : 0);
