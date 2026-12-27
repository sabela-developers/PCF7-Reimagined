/* Verificación end-to-end de la letra c1 de TÁCTICA: las flechas y la
   presión dejan firma causal en el PARTIDO REAL. Flujo: Málaga 2000/01,
   control negativo con táctica neutra, dibujo extremo coherente de estrés
   (desmarque de puntas + repliegue total + presión alta: cohesión baja y
   desgaste máximo), búsqueda de semilla por cirugía save/load y partido
   real por la vía UI.
   TRASPLANTE 3c slice 2 (2026-12-11 tarde XII): el dibujo se opera por
   cirugía DIRECTA sobre tactics.pro — la vía de verdad que el informe lee.
   PASO 4 (tarde XIV): la retirada deja pro como único modelo — la sección
   de fallback/precedencia es ahora la verificación permanente de la
   MIGRACIÓN forzosa de saves legados. El dibujo de estrés es coherente
   dentro del modelo de una
   flecha por jugador: no puede sumar desmarque + repliegue + marcaje en
   la misma casilla como hacía el viejo c1 — elige, que es exactamente
   la tensión que el modelo rico impone.
   COHESIÓN GEOMÉTRICA (2026-12-11 noche IV, TACTICA-COHESION §6): la
   sección final verifica el desacople presión máxima + bloque hundido —
   cohesión 70 sin flechas, ejecución 80%, ruptura narrada por un actor
   con presión pautada y línea factual en el DOM.
   Uso: node tools/visual/smoke-tactica-real.mjs [url] */
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { cargarLiga } from './lib-saveflow.mjs';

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

/* Paso 4 — verificación permanente de la MIGRACIÓN forzosa (la decisión
   central de la retirada, docs/TACTICA-TRASPLANTE-3C.md §9.2): cirugía de
   un save legado exótico en memoria — advanced movido en todos los canales
   y sin pro, el mundo pre-retirada — y save+load por la vía real del
   usuario. Aserciones: pro válido construido, campos legados borrados del
   estado, pressure raíz intacto (canal vivo de tarjetas/desgaste/fuerza) e
   informe no neutro del signo correcto. */
const migracion = await page.evaluate(() => {
  const L = PCF.league;
  const tc = L.state.tactics;
  delete tc.pro;
  tc.pressure = 3;
  tc.style = 2; tc.mentality = 1;
  tc.advanced = {
    width: 2, line: 1, compact: 0, focus: 2, lanes: [true, false, true],
    ball: { POR: 0, DEF: 2, MED: 2, DEL: 2 },
    runs: { attack: { '5': { dx: 0, dy: -14 } }, defense: {} },
    marking: {},
  };
  L.save();
  const loadOk = L.load();
  const tc2 = L.state.tactics;
  const r = L.tacticalReport();
  const view = L.proAdvancedView ? L.proAdvancedView() : null;
  return {
    loadOk,
    proValido: !!(tc2.pro && tc2.pro.v === 1 && Array.isArray(tc2.pro.slots) && tc2.pro.slots.length === 3),
    camposLegado: ['advanced', 'plans', 'activePlan', 'style', 'mentality'].filter(k => k in tc2),
    pressureRaiz: tc2.pressure,
    naceConPro: true,
    atkMul: r.atkMul, concedeMul: r.concedeMul,
    widthMigrado: view ? Math.round(view.width * 100) / 100 : null,
    runMigrado: view && view.runs.attack ? JSON.stringify(view.runs.attack) : null,
  };
});
console.log('=== MIGRACIÓN FORZOSA DE SAVE LEGADO EXÓTICO (paso 4) ===');
console.log(JSON.stringify(migracion, null, 1));
check(migracion.loadOk, 'el save/load de la migración falló');
check(migracion.proValido, 'la migración no construyó un tactics.pro válido');
check(migracion.camposLegado.length === 0, `quedan campos legados tras migrar: ${migracion.camposLegado}`);
check(migracion.pressureRaiz === 3, `la migración tocó pressure raíz (${migracion.pressureRaiz}) — canal vivo que no es suyo`);
check(migracion.atkMul > 1.01, `el dibujo legado exótico no produce informe no neutro del signo correcto (${migracion.atkMul})`);
check(migracion.widthMigrado != null && migracion.widthMigrado >= 1.5, `el width legado 2 no se traduce a geometría (migrado: ${migracion.widthMigrado}, pinzado documentado en §9.8.1)`);
check(migracion.runMigrado === JSON.stringify({ '5': { dx: 0, dy: -14 } }), `el desmarque legado no cruzó verbatim (${migracion.runMigrado})`);

const configuracion = await page.evaluate(() => {
  const L = PCF.league;
  /* Constructor de cirugía pro: misma síntesis que la siembra de la
     pizarra (vertical porcentual → horizontal normalizado, repliegue
     proporcional) y modificadores semánticos encima. El dibujo de estrés
     es el equivalente honesto del viejo c1 en el modelo de una flecha por
     jugador: desmarques máximos de medios y delanteros, repliegue total
     de defensas, presión alta, bandas, amplitud y bloque adelantado. */
  const v2h = (vx, vy) => ({ x: 1 - vy / 100, y: vx / 100 });
  const cx = v => Math.max(0.03, Math.min(0.97, v));
  const cy = v => Math.max(0.05, Math.min(0.95, v));
  const fslots = PCF.DATA.formations[L.state.formation] || [];
  const atk = fslots.slice(0, 11).map(sl => { const h = v2h(sl.x, sl.y); return { x: cx(h.x), y: cy(h.y) }; });
  const def = atk.map((p, i) => i === 0 ? { x: 0.05, y: 0.5 } : { x: cx(Math.max(0.14, p.x * 0.63)), y: p.y });
  for (let i = 1; i < 11; i++) atk[i].y = cy(0.5 + (atk[i].y - 0.5) * 1.6);  // amplitud clara
  /* Dibujo coherente en los dos canales dentro del modelo de una flecha
     por jugador: los delanteros desmarcan al máximo (firma ofensiva con
     actores) y TODO el resto repliega al máximo (firma defensiva) — un
     bloque alto encima sería incoherente con replegar y solo regalaría
     exposición sin protección, como mide el propio informe. */
  const arrows = [];
  fslots.forEach((sl, i) => {
    if (i === 0) return;
    if (sl.pos === 'DEL') arrows.push({ slot: i, type: 'arrow_run', toX: cx(atk[i].x + 0.24), toY: atk[i].y });
    else arrows.push({ slot: i, type: 'arrow_back', toX: cx(def[i].x - 0.24), toY: def[i].y });
  });
  const mkSlot = () => ({
    formation: L.state.formation,
    attackPos: atk.map(p => ({ ...p })), defensePos: def.map(p => ({ ...p })),
    pressureLineX: 0.72, attackLanes: [true, false, true],
    arrows: arrows.map(a => ({ ...a })),
  });
  const s0 = mkSlot();
  L.state.tactics.pro = { v: 1, activeSlot: 0, roles: {}, slots: [s0, mkSlot(), mkSlot()], formSig: L.state.formation };
  /* Desde el paso 4 pro es el ÚNICO modelo que existe — la firma de abajo
     viene entera del dibujo por construcción, no por precedencia. */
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
console.log('=== DIBUJO DE ESTRÉS PRO: INFORME ===');
console.log(JSON.stringify(configuracion, null, 1));
check(configuracion.atkMul > 1.04, `el dibujo extremo no levanta el ataque (${configuracion.atkMul})`);
check(configuracion.concedeMul < 1, `el repliegue extremo no reduce el riesgo (${configuracion.concedeMul})`);
/* El modelo rico permite UNA flecha por jugador (el marcaje convive con el
   desmarque como elección, no como suma): el caos total baja respecto al
   viejo doble vector y la cohesión no llega al 55% del c1 clásico. El
   desgaste máximo y la pérdida clara de cohesión siguen siendo la firma
   del dibujo salvaje — criterio recalibrado y documentado en el trasplante
   3c slice 2. */
check(configuracion.wear > 1.2 && configuracion.cohesion < 80, 'el dibujo extremo no paga desgaste/cohesión');
check(configuracion.attackChannels.run > 0 && configuracion.defenseChannels.run > 0, 'los canales de flechas no quedan cargados');
/* Actores del dibujo coherente: 2 delanteros desmarcan, 8 entre defensas
   y medios repliegan — la firma ofensiva apura a sus dos únicos actores
   honestos y la defensiva cubre al equipo entero menos la punta. */
check(configuracion.attackActors.run >= 2 && configuracion.defenseActors.run >= 6, 'los actores de las flechas no quedan cargados');

const scan = await page.evaluate((prng) => {
  eval(prng);
  const L = PCF.league;
  L.save();
  const realRandom = Math.random;
  /* Barrido amplio: la firma defensiva es rareza estadística honesta en
     este partido (el Zaragoza espera medio gol — el exceso defendible es
     pequeño aunque el dibujo proteja bien) y se busca una semilla con las
     DOS firmas a la vez. A ~1 ms la iteración, 1500 semillas cuestan
     segundos y cubren frecuencias de ambas del orden del medio punto. */
  const out = { seeds: 1500, attack: 0, defense: 0, both: 0, firstAttack: null, firstDefense: null, firstBoth: null, sample: null };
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
    await cargarLiga(page);
    await page.waitForTimeout(400);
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

/* ---------- RUPTURA POR FALTA DE COHESIÓN (línea de cohesión real,
   docs/TACTICA-COHESION.md §2.4): las jugadas pautadas se rompen con la
   frecuencia contrafactual exacta del lambda erosionado. Verificación
   end-to-end apéndice del flujo principal: el dibujo de estrés sigue
   activo tras la persistencia (cohesión 77 → ejecución ~85%), así que la
   erosión está viva en el siguiente prepartido. Barrido de semillas por
   cirugía save/load y partido real por la vía UI con la primera semilla
   con ruptura. El control negativo de la táctica neutra ya quedó
   cubierto arriba: cero eventos tipo tactic en 30 semillas — sin erosión
   no hay teatro. ---------- */
const erosionInfo = await page.evaluate(() => {
  const r = PCF.league.tacticalReport();
  return {
    exec: r.exec, erosAtk: r.erosAtk, cohesion: r.cohesion,
    runActors: (r._influence.attackActors.run || []).map(a => a.id),
    pressActors: (r._influence.attackActors.pressure || []).map(a => a.id),
    fx: (() => { const f = PCF.league.fixtureAt(PCF.league.state.ev); return f ? { h: f.h, a: f.a, comp: f.comp } : null; })(),
  };
});
console.log('=== RUPTURA POR COHESIÓN — EROSION ACTIVA ===');
console.log(JSON.stringify({ ...erosionInfo, runActors: erosionInfo.runActors.length + ' actores' }, null, 1));
check(erosionInfo.exec != null && erosionInfo.exec < 1, `el dibujo de estrés no erosiona (exec ${erosionInfo.exec}) — el canal no está vivo`);
check(erosionInfo.erosAtk > 0, `erosión de ataque nula con cohesión ${erosionInfo.cohesion} (${erosionInfo.erosAtk})`);
check(erosionInfo.fx != null, 'no hay siguiente partido para la verificación de ruptura');

const rupturaScan = await page.evaluate((prng) => {
  eval(prng);
  const L = PCF.league;
  const keyRx = 'no se entiende';
  L.save();
  const realRandom = Math.random;
  const out = { seeds: 1500, matches: 0, events: 0, firstSeed: null, sample: null, actorOkCount: 0, actorBadCount: 0 };
  const rep = L.tacticalReport();
  const runIds = (rep._influence.attackActors.run || []).map(a => a.id);
  for (let seed = 1; seed <= out.seeds; seed++) {
    L.load();
    Math.random = mulberry32(seed);
    const m = L.playNext();
    const ev = m ? m.events : [];
    const br = ev.filter(e => e.type === 'tactic' && !e.tactical && e.key && String(e.key).includes(keyRx));
    if (br.length) {
      out.matches++;
      out.events += br.length;
      br.forEach(e => { if (runIds.includes(e.pid)) out.actorOkCount++; else out.actorBadCount++; });
      if (out.firstSeed == null) {
        out.firstSeed = seed;
        out.sample = { score: `${m.hg}-${m.ag}`, events: br.map(e => ({ min: e.min, pid: e.pid, key: e.key })) };
      }
    }
  }
  L.load();
  Math.random = realRandom;
  return out;
}, prngSrc);
console.log('=== RUPTURA — BARRIDO DE SEMILLAS ===');
console.log(JSON.stringify(rupturaScan, null, 1));
check(rupturaScan.firstSeed != null, `ninguna semilla de ${rupturaScan.seeds} produce ruptura con erosión activa — la frecuencia honesta no se sostiene`);
check(rupturaScan.events > 0 && rupturaScan.matches / rupturaScan.seeds < 0.5,
  `la ruptura es o inexistente o machacona (${rupturaScan.matches}/${rupturaScan.seeds} partidos)`);
check(rupturaScan.actorBadCount === 0, `una ruptura la firma un jugador SIN flecha de ataque dibujada (${rupturaScan.actorBadCount}/${rupturaScan.events})`);

if (rupturaScan.firstSeed != null) {
  await page.locator('#btn-play').first().click();
  await page.waitForTimeout(900);
  check(await page.locator('[data-action="quick"]').count() > 0, 'no se abrió la previa del partido de ruptura');
  await page.evaluate(([seed, prng]) => {
    eval(prng);
    const realRandom = Math.random;
    Math.random = mulberry32(seed);
    document.querySelector('[data-action="quick"]').click();
    Math.random = realRandom;
  }, [rupturaScan.firstSeed, prngSrc]);
  await page.waitForTimeout(1000);

  const rupturaMatch = await page.evaluate(() => {
    const L = PCF.league;
    const m = L.state.lastMatch;
    const ev = m ? m.events : [];
    const rep = L.tacticalReport();
    const runIds = (rep._influence.attackActors.run || []).map(a => a.id);
    const br = ev.filter(e => e.type === 'tactic' && !e.tactical && e.key && String(e.key).includes('no se entiende'));
    const logText = document.querySelector('#match-log') ? document.querySelector('#match-log').innerText : '';
    const textos = br.map(e => PCF.i18n.t(e.key, e.params));
    const informe = ev.find(e => e.key && String(e.key).startsWith('Informe táctico:'));
    return {
      score: m ? `${m.hg}-${m.ag}` : null,
      rupturas: br.map(e => ({ min: e.min, pid: e.pid, actorOk: runIds.includes(e.pid), text: PCF.i18n.t(e.key, e.params) })),
      missingDom: textos.filter(x => x && !logText.includes(x)),
      domTactic: document.querySelectorAll('#match-log .ev--tactic').length,
      informeText: informe ? PCF.i18n.t(informe.key, informe.params) : null,
      execInforme: rep.exec,
    };
  });
  console.log('=== PARTIDO REAL CON RUPTURA ===');
  console.log(JSON.stringify(rupturaMatch, null, 1));
  check(rupturaMatch.rupturas.length >= 1, 'el partido sembrado con ruptura no la narra');
  check(rupturaMatch.rupturas.every(e => e.actorOk), 'una ruptura del partido real la firma quien no tiene la instrucción');
  check(rupturaMatch.missingDom.length === 0, `la ruptura no llega al DOM: ${rupturaMatch.missingDom.slice(0, 1).join(' | ')}`);
  check(rupturaMatch.informeText && /ejecución \d+%/.test(rupturaMatch.informeText),
    `la línea factual no enseña la ejecución (${rupturaMatch.informeText})`);
  await page.screenshot({ path: `${outDir}/tactica-real-ruptura.png` });
}

/* ---------- DESACOPLE PRESIÓN/BLOQUE (cohesión geométrica,
   docs/TACTICA-COHESION.md §6): presión máxima con el bloque hundido ya no
   sale gratis aunque no haya una sola flecha dibujada. La ruptura llega por
   el canal de ejecución y sus actores honestos son los jugadores con presión
   pautada. Verificación aislada al final del harness: se cierra el partido
   anterior, se opera tactics.pro a fábrica + desacople y se busca semilla
   por cirugía save/load antes de jugar por la vía UI. ---------- */
const continuarRuptura = page.locator('#match-actions [data-action="close"]').first();
if (await continuarRuptura.count()) {
  await continuarRuptura.click();
  await page.waitForTimeout(650);
}

const geoSetup = await page.evaluate(() => {
  const L = PCF.league;
  const pos = L.proFactoryPositions ? L.proFactoryPositions(L.state.formation) : null;
  if (!pos) return { factory: false };
  const cx = v => Math.max(0.03, Math.min(0.97, v));
  const def = pos.defensePos.map((p, i) => i === 0
    ? { x: p.x, y: p.y }
    : { x: cx(Math.max(0.14, p.x - 0.12)), y: p.y });
  const mkSlot = () => ({
    formation: L.state.formation,
    attackPos: pos.attackPos.map(p => ({ x: p.x, y: p.y })),
    defensePos: def.map(p => ({ x: p.x, y: p.y })),
    pressureLineX: 0.72,
    attackLanes: [true, true, true],
    arrows: [],
  });
  const s0 = mkSlot();
  L.state.tactics.pro = { v: 1, activeSlot: 0, roles: {}, slots: [s0, mkSlot(), mkSlot()], formSig: L.state.formation };
  const r = L.tacticalReport();
  const fx = L.fixtureAt(L.state.ev);
  return {
    factory: true,
    cohesion: r.cohesion, pressBlock: r.pressBlock, geomPenalty: r.geomPenalty,
    exec: r.exec, erosAtk: r.erosAtk, atkMul: r.atkMul, concedeMul: r.concedeMul,
    configuredAttack: r.configured.attack,
    runActors: (r._influence.attackActors.run || []).length,
    pressActors: (r._influence.attackActors.pressure || []).length,
    fx: fx ? { h: fx.h, a: fx.a, comp: fx.comp } : null,
  };
});
console.log('=== DESACOPLE PRESIÓN/BLOQUE — INFORME ===');
console.log(JSON.stringify(geoSetup, null, 1));
check(geoSetup.factory, 'proFactoryPositions no devolvió la geometría de fábrica para el desacople');
check(geoSetup.fx != null, 'no hay partido para la verificación del desacople geométrico');
check(geoSetup.cohesion === 70, `el desacople terminal no baja a cohesión 70 (${geoSetup.cohesion})`);
check(Math.abs((geoSetup.pressBlock || 0) - 1) < 1e-9 && Math.abs((geoSetup.geomPenalty || 0) - 30) < 1e-9,
  `el desacople no produce pressBlock 1 y penalización 30 (${geoSetup.pressBlock}/${geoSetup.geomPenalty})`);
check(Math.abs((geoSetup.exec || 0) - 0.8) < 1e-9, `el desacople no ejecuta al 80% (${geoSetup.exec})`);
check(geoSetup.erosAtk > 0, `el desacople no erosiona beneficio de ataque (${geoSetup.erosAtk})`);
check(geoSetup.configuredAttack === 0 && geoSetup.runActors === 0,
  `el desacople de la prueba no está aislado de flechas (configured ${geoSetup.configuredAttack}, runActors ${geoSetup.runActors})`);
check(geoSetup.pressActors > 0, 'el desacople no tiene actores honestos de presión');

const geoScan = await page.evaluate((prng) => {
  eval(prng);
  const L = PCF.league;
  L.save();
  const realRandom = Math.random;
  const rep = L.tacticalReport();
  const pressIds = (rep._influence.attackActors.pressure || []).map(a => a.id);
  const out = { seeds: 2500, matches: 0, events: 0, firstSeed: null, sample: null, actorOkCount: 0, actorBadCount: 0 };
  for (let seed = 1; seed <= out.seeds; seed++) {
    L.load();
    Math.random = mulberry32(seed);
    const m = L.playNext();
    const ev = m ? m.events : [];
    const br = ev.filter(e => e.type === 'tactic' && !e.tactical && e.key && String(e.key).includes('no se entiende'));
    if (br.length) {
      out.matches++;
      out.events += br.length;
      br.forEach(e => { if (pressIds.includes(e.pid)) out.actorOkCount++; else out.actorBadCount++; });
      if (out.firstSeed == null) {
        out.firstSeed = seed;
        out.sample = { score: `${m.hg}-${m.ag}`, events: br.map(e => ({ min: e.min, pid: e.pid, key: e.key })) };
      }
    }
  }
  L.load();
  Math.random = realRandom;
  return out;
}, prngSrc);
console.log('=== DESACOPLE — BARRIDO DE SEMILLAS ===');
console.log(JSON.stringify(geoScan, null, 1));
check(geoScan.firstSeed != null, `ninguna semilla de ${geoScan.seeds} produce ruptura geométrica — la frecuencia honesta no se sostiene`);
check(geoScan.events > 0 && geoScan.matches / geoScan.seeds < 0.5,
  `la ruptura geométrica es o inexistente o machacona (${geoScan.matches}/${geoScan.seeds} partidos)`);
check(geoScan.actorBadCount === 0, `una ruptura geométrica la firma un jugador SIN presión pautada (${geoScan.actorBadCount}/${geoScan.events})`);

if (geoScan.firstSeed != null) {
  await page.locator('#btn-play').first().click();
  await page.waitForTimeout(900);
  check(await page.locator('[data-action="quick"]').count() > 0, 'no se abrió la previa del partido del desacople');
  await page.evaluate(([seed, prng]) => {
    eval(prng);
    const realRandom = Math.random;
    Math.random = mulberry32(seed);
    document.querySelector('[data-action="quick"]').click();
    Math.random = realRandom;
  }, [geoScan.firstSeed, prngSrc]);
  await page.waitForTimeout(1000);

  const geoMatch = await page.evaluate(() => {
    const L = PCF.league;
    const m = L.state.lastMatch;
    const ev = m ? m.events : [];
    const rep = L.tacticalReport();
    const pressIds = (rep._influence.attackActors.pressure || []).map(a => a.id);
    const br = ev.filter(e => e.type === 'tactic' && !e.tactical && e.key && String(e.key).includes('no se entiende'));
    const logText = document.querySelector('#match-log') ? document.querySelector('#match-log').innerText : '';
    const textos = br.map(e => PCF.i18n.t(e.key, e.params));
    const informe = ev.find(e => e.key && String(e.key).startsWith('Informe táctico:'));
    return {
      score: m ? `${m.hg}-${m.ag}` : null,
      rupturas: br.map(e => ({ min: e.min, pid: e.pid, actorOk: pressIds.includes(e.pid), text: PCF.i18n.t(e.key, e.params) })),
      missingDom: textos.filter(x => x && !logText.includes(x)),
      informeText: informe ? PCF.i18n.t(informe.key, informe.params) : null,
      cohesion: rep.cohesion,
      exec: rep.exec,
      configuredAttack: rep.configured.attack,
    };
  });
  console.log('=== PARTIDO REAL CON RUPTURA GEOMÉTRICA ===');
  console.log(JSON.stringify(geoMatch, null, 1));
  check(geoMatch.rupturas.length >= 1, 'el partido sembrado del desacople no narra la ruptura');
  check(geoMatch.rupturas.every(e => e.actorOk), 'una ruptura geométrica del partido real la firma quien no tiene presión pautada');
  check(geoMatch.configuredAttack === 0, 'la ruptura geométrica dejó de estar aislada: hay flechas de ataque configuradas');
  check(geoMatch.missingDom.length === 0, `la ruptura geométrica no llega al DOM: ${geoMatch.missingDom.slice(0, 1).join(' | ')}`);
  check(geoMatch.informeText && geoMatch.informeText.includes('cohesión 70%') && geoMatch.informeText.includes('ejecución 80%'),
    `la línea factual no enseña cohesión 70/ejecución 80 (${geoMatch.informeText})`);
  await page.screenshot({ path: `${outDir}/tactica-real-desacople.png` });
}

/* ---------- PATRONES DE JUGADA (T1, docs/TACTICA-PATRONES.md): el paso
   encadenado run→pass→shot con receptor cobra como automatismo ensayado.
   Verificación aislada al final del harness: se cierra el partido anterior,
   se opera tactics.pro a fábrica + una jugada ensayada completa por dentro
   (desmarque del nueve temporizado + pase con receptor + remate) y se mide
   el informe, la erosión por desacople, el barrido de semillas y el partido
   real por la vía UI. Control negativo ya cubierto arriba: la táctica
   neutra produce cero sucesos de canal — cualquier firma de patrón es
   estrictamente más que el control. ---------- */
const continuarGeo = page.locator('#match-actions [data-action="close"]').first();
if (await continuarGeo.count()) {
  await continuarGeo.click();
  await page.waitForTimeout(650);
}

const patronSetup = await page.evaluate(() => {
  const L = PCF.league;
  const pos = L.proFactoryPositions ? L.proFactoryPositions(L.state.formation) : null;
  if (!pos) return { factory: false };
  const cx = v => Math.max(0.03, Math.min(0.97, v));
  const xiPos = L.state.xi.map((id, i) => { const p = L.player(id); return p ? { i, pos: p.pos } : null; });
  const medI = xiPos.findIndex(x => x && x.pos === 'MED');
  const delI = xiPos.findIndex(x => x && x.pos === 'DEL');
  if (medI < 0 || delI < 0) return { factory: true, slots: false };
  const delP = pos.attackPos[delI];
  const zone = { x: cx(delP.x + 0.18), y: 0.5 };
  const arrows = [
    { slot: delI, type: 'arrow_run', toX: zone.x, toY: zone.y },
    { slot: medI, type: 'arrow_cut', toX: zone.x, toY: zone.y, toSlot: delI, shotX: 0.96, shotY: 0.5 },
  ];
  const mkSlot = () => ({
    formation: L.state.formation,
    attackPos: pos.attackPos.map(p => ({ x: p.x, y: p.y })),
    defensePos: pos.defensePos.map(p => ({ x: p.x, y: p.y })),
    pressureLineX: 0.48,
    attackLanes: [true, true, true],
    arrows: arrows.map(a => ({ ...a })),
  });
  const s0 = mkSlot();
  L.state.tactics.pro = { v: 1, activeSlot: 0, roles: {}, slots: [s0, mkSlot(), mkSlot()], formSig: L.state.formation };
  const r = L.tacticalReport();
  const finisher = L.player(L.state.xi[delI]);
  const passer = L.player(L.state.xi[medI]);
  return {
    factory: true, slots: true, medI, delI,
    finisher: finisher ? { id: finisher.id, short: finisher.short } : null,
    passer: passer ? { id: passer.id, short: passer.short } : null,
    atkMul: r.atkMul, concedeMul: r.concedeMul, cohesion: r.cohesion, exec: r.exec,
    patterns: r._influence.patterns,
    patternInstr: { n: r.instr.patterns, atk: r.instr.patternAtk },
    channelRun: r._influence.attackChannels.run,
    runActors: (r._influence.attackActors.run || []).map(a => a.id),
  };
});
console.log('=== PATRÓN ENSAYADO — INFORME ===');
console.log(JSON.stringify(patronSetup, null, 1));
check(patronSetup.factory && patronSetup.slots, 'no se pudo construir el dibujo del patrón (fábrica o slots)');
check(patronSetup.patterns && patronSetup.patterns.length === 1 && patronSetup.patterns[0].chained,
  `el patrón encadenado no se detecta (${JSON.stringify(patronSetup.patterns)})`);
check(patronSetup.patterns && patronSetup.patterns[0].channel === 'run', 'el patrón por dentro no cae al canal run');
check(patronSetup.atkMul > 1.005, `el patrón ensayado no levanta el ataque (${patronSetup.atkMul})`);
check(patronSetup.atkMul < 1.10, `el patrón ensayado se sale de los topes documentados (${patronSetup.atkMul})`);
check(patronSetup.channelRun > 0, 'el canal run no queda cargado por el patrón');
check(patronSetup.finisher && patronSetup.runActors.includes(patronSetup.finisher.id),
  'el finalizador no es actor del canal del patrón');

/* Erosión honesta (§4 del diseño): el mismo dibujo con el desacople
   geométrico encima baja la ejecución y el peso del canal del patrón cae en
   la proporción exacta del exec — sin desaparecer. */
const patronErosion = await page.evaluate(() => {
  const L = PCF.league;
  const r1 = L.tacticalReport();
  const ch = r1._influence.patterns[0].channel;
  const w1 = r1._influence.attackChannels[ch];
  const cx = v => Math.max(0.03, Math.min(0.97, v));
  L.state.tactics.pro.slots.forEach(s0 => {
    s0.pressureLineX = 0.72;
    for (let i = 1; i < 11; i++) s0.defensePos[i] = { x: cx(Math.max(0.14, s0.defensePos[i].x - 0.12)), y: s0.defensePos[i].y };
  });
  const r2 = L.tacticalReport();
  const w2 = r2._influence.attackChannels[ch];
  return {
    ch, w1, w2, exec1: r1.exec, exec2: r2.exec, cohesion1: r1.cohesion, cohesion2: r2.cohesion,
    ratio: w1 > 0 ? w2 / w1 : null, execRatio: r1.exec > 0 ? r2.exec / r1.exec : null,
    patterns2: r2._influence.patterns.length,
  };
});
console.log('=== PATRÓN — EROSIÓN POR DESACOPLE ===');
console.log(JSON.stringify(patronErosion, null, 1));
check(patronErosion.exec2 < patronErosion.exec1, 'el desacople no erosiona la ejecución del dibujo con patrón');
check(patronErosion.w2 < patronErosion.w1 && patronErosion.w2 > 0,
  `el canal del patrón no se erosiona honestamente (w ${patronErosion.w1} → ${patronErosion.w2}) — o no baja o desaparece`);
check(patronErosion.patterns2 === 1, 'el patrón desaparece del informe con el desacople — debe erosionarse, no borrarse');
check(Math.abs(patronErosion.ratio - patronErosion.execRatio) < 0.02,
  `la erosión del canal no sigue la proporción del exec (${patronErosion.ratio} vs ${patronErosion.execRatio})`);

/* Restaurar el dibujo limpio del patrón (sin el desacople) para el barrido
   y el partido real. */
const patronScan = await page.evaluate((prng) => {
  eval(prng);
  const L = PCF.league;
  const pos = L.proFactoryPositions(L.state.formation);
  const cx = v => Math.max(0.03, Math.min(0.97, v));
  const xiPos = L.state.xi.map((id, i) => { const p = L.player(id); return p ? { i, pos: p.pos } : null; });
  const medI = xiPos.findIndex(x => x && x.pos === 'MED');
  const delI = xiPos.findIndex(x => x && x.pos === 'DEL');
  const delP = pos.attackPos[delI];
  const zone = { x: cx(delP.x + 0.18), y: 0.5 };
  const arrows = [
    { slot: delI, type: 'arrow_run', toX: zone.x, toY: zone.y },
    { slot: medI, type: 'arrow_cut', toX: zone.x, toY: zone.y, toSlot: delI, shotX: 0.96, shotY: 0.5 },
  ];
  const mkSlot = () => ({
    formation: L.state.formation,
    attackPos: pos.attackPos.map(p => ({ x: p.x, y: p.y })),
    defensePos: pos.defensePos.map(p => ({ x: p.x, y: p.y })),
    pressureLineX: 0.48,
    attackLanes: [true, true, true],
    arrows: arrows.map(a => ({ ...a })),
  });
  const s0 = mkSlot();
  L.state.tactics.pro = { v: 1, activeSlot: 0, roles: {}, slots: [s0, mkSlot(), mkSlot()], formSig: L.state.formation };
  L.save();
  const realRandom = Math.random;
  const finisherId = L.player(L.state.xi[delI]).id;
  const out = { seeds: 1500, matches: 0, events: 0, firstSeed: null, sample: null, actorOkCount: 0, actorBadCount: 0, canalEvents: 0 };
  for (let seed = 1; seed <= out.seeds; seed++) {
    L.load();
    Math.random = mulberry32(seed);
    const m = L.playNext();
    const ev = m ? m.events : [];
    const canal = ev.filter(e => e.type === 'goal' && (e.tactical === 'run' || e.tactical === 'lane'));
    const pat = ev.filter(e => e.type === 'goal' && e.pattern);
    out.canalEvents += canal.length;
    if (pat.length) {
      out.matches++;
      out.events += pat.length;
      pat.forEach(e => { if (e.pid === finisherId) out.actorOkCount++; else out.actorBadCount++; });
      if (out.firstSeed == null) {
        out.firstSeed = seed;
        out.sample = {
          score: `${m.hg}-${m.ag}`,
          events: pat.map(e => ({ min: e.min, pid: e.pid, channel: e.tactical, key: e.key, q: e.params && e.params.q })),
        };
      }
    }
  }
  L.load();
  Math.random = realRandom;
  return out;
}, prngSrc);
console.log('=== PATRÓN — BARRIDO DE SEMILLAS ===');
console.log(JSON.stringify(patronScan, null, 1));
check(patronScan.canalEvents > 0, 'el barrido del patrón no produce sucesos del canal asociado (el control neutro produce exactamente cero)');
check(patronScan.firstSeed != null, `ninguna semilla de ${patronScan.seeds} produce gol de jugada ensayada — la frecuencia honesta no se sostiene`);
check(patronScan.actorBadCount === 0, `un gol de jugada ensayada no lo firma el finalizador (${patronScan.actorBadCount}/${patronScan.events})`);
check(patronScan.events > 0 && patronScan.matches / patronScan.seeds < 0.5,
  `el gol de jugada ensayada es o inexistente o machacón (${patronScan.matches}/${patronScan.seeds} partidos)`);

if (patronScan.firstSeed != null) {
  await page.locator('#btn-play').first().click();
  await page.waitForTimeout(900);
  check(await page.locator('[data-action="quick"]').count() > 0, 'no se abrió la previa del partido del patrón');
  /* El Pichichi acumula los partidos de la sesión del harness — el contrato
     es el DELTA del partido, no el total. */
  const pichichiBase = await page.evaluate(([seed, prng]) => {
    eval(prng);
    const base = Object.values(PCF.league.state.pstats || {}).filter(p => p.team === PCF.league.U).reduce((a, p) => a + p.g, 0);
    const realRandom = Math.random;
    Math.random = mulberry32(seed);
    document.querySelector('[data-action="quick"]').click();
    Math.random = realRandom;
    return base;
  }, [patronScan.firstSeed, prngSrc]);
  await page.waitForTimeout(1000);

  const patronMatch = await page.evaluate(() => {
    const L = PCF.league;
    const m = L.state.lastMatch;
    const ev = m ? m.events : [];
    const pat = ev.filter(e => e.type === 'goal' && e.pattern);
    const rep = L.tacticalReport();
    const logText = document.querySelector('#match-log') ? document.querySelector('#match-log').innerText : '';
    const textos = pat.map(e => PCF.i18n.t(e.key, e.params));
    const userHome = m && m.h === L.U;
    const ug = m ? (userHome ? m.hg : m.ag) : -1;
    const pstatsU = Object.values(L.state.pstats || {}).filter(p => p.team === L.U).reduce((a, p) => a + p.g, 0);
    return {
      score: m ? `${m.hg}-${m.ag}` : null, ug, pstatsU,
      patrones: rep._influence.patterns.map(r => ({ finisherId: r.finisherId, passerId: r.passerId, channel: r.channel })),
      goles: pat.map(e => ({
        min: e.min, pid: e.pid, channel: e.tactical, pattern: !!e.pattern,
        text: PCF.i18n.t(e.key, e.params),
      })),
      missingDom: textos.filter(x => x && !logText.includes(x)),
      domTactic: document.querySelectorAll('#match-log .ev--tactic').length,
    };
  });
  console.log('=== PARTIDO REAL CON JUGADA ENSAYADA ===');
  console.log(JSON.stringify(patronMatch, null, 1));
  check(patronMatch.goles.length >= 1, 'el partido sembrado con jugada ensayada no la narra');
  check(patronMatch.goles.every(e => patronMatch.patrones.some(r => r.finisherId === e.pid)),
    'un gol de jugada ensayada del partido real no lo firma el finalizador del patrón');
  check(patronMatch.goles.every(e => e.text.includes('jugada ensayada') && !e.text.includes('{q}')),
    'la narración de la jugada ensayada no interpola el pasador');
  check(patronMatch.pstatsU - pichichiBase === patronMatch.ug, `el Pichichi del partido (${patronMatch.pstatsU - pichichiBase}) diverge de los goles narrados (${patronMatch.ug})`);
  check(patronMatch.missingDom.length === 0, `la jugada ensayada no llega al DOM: ${patronMatch.missingDom.slice(0, 1).join(' | ')}`);
  await page.screenshot({ path: `${outDir}/tactica-real-patron.png` });
}

console.log('=== ERRORES JS (' + errors.length + ') ===');
errors.slice(0, 10).forEach((e) => console.log(' ·', e));
console.log('=== FALLOS FUNCIONALES (' + fails.length + ') ===');
fails.forEach((f) => console.log(' ·', f));
await browser.close();
process.exit(errors.length + fails.length ? 1 : 0);
