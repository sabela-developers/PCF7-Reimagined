/* Medición end-to-end de TÁCTICA: el efecto REAL del dibujo en el
   partido, sin amplificar nada. Mismo prepartido medido por cirugía
   save/load en dos escenarios (T7, docs/TACTICA-OBSERVABILIDAD.md —
   spec SEGUNDO-ENTRENADOR §03.11: equipos equilibrados Y desiguales):
   A) el banco histórico — Málaga 2000/01, J1 en casa contra el Real
      Zaragoza (el usuario es favorito moderado);
   B) el partido más desigual del calendario — el Málaga visita al rival
      más fuerte del año, localizado por sondeo determinista de EVENTOS.
   N partidos por brazo con las mismas series de semillas — Monte Carlo
   de distribuciones (el pareado es aproximado: el consumo de azar
   diverge entre brazos, documentado en TACTICA-PARIDAD.md §6).
   Falla SOLO si la medición es incoherente; que el efecto sea pequeño
   es el dato buscado, nunca un fallo.
   TRASPLANTE 3c slice 2 (2026-12-11 tarde XII): los brazos se operan por
   cirugía DIRECTA sobre tactics.pro — la vía de verdad que el informe
   lee. Desde el paso 4 (retirada) el control es el dibujo migrado de
   fábrica, exactamente neutro — ya no hay modelo viejo que ejercer de
   fallback. La referencia de equilibrio es
   la tabla c3 de TACTICA-PARIDAD §8: la comparación es de ORDEN DE
   MAGNITUD por canal, no de valores exactos — el modelo rico cambia la
   superficie expresiva (una flecha por jugador, sliders convertidos en
   geometría) con coeficientes y clamps intactos.
   T7 (2026-12-15): brazos nuevos para las instrucciones de fase 2-3 que
   la medición no había ejercido — repliegue aislado, marcaje individual
   con objetivo, duty y support por jugador, ajustes de equipo — más la
   auditoría determinista de los canales sin consumidor diferencial en
   el partido real (el objetivo del marcaje, la trampa sin línea alta,
   los roles forzados). El informe (atkMul/concedeMul/wear/cohesión) es
   independiente del rival: los chequeos deterministas se hacen en el
   escenario A; las tablas Monte Carlo se miden en los dos.
   Uso: node tools/visual/mide-tactica-real.mjs [url] [N] */
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((c) => existsSync(c));
if (!executablePath) throw new Error('No Chrome/Edge');

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const N = Number(process.argv[3] || 4000);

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

/* Los brazos, trasplantados al modelo rico (3c slice 2): la cirugía
   escribe tactics.pro directamente — la vía de verdad que el informe lee.
   El control mide el dibujo migrado de fábrica — exactamente neutro por
   la propiedad verificada de la migración (paso 4, §9.8.1).
   En el modelo rico hay UNA flecha por jugador: el desmarque, el repliegue
   y el marcaje compiten por la misma instrucción — los brazos son la
   traducción honesta de la intención de los viejos, no su copia literal:
   - moderado: medios y delanteros desmarcan corto, defensas repliegan,
     presión media-alta, bandas y amplitud moderada dibujada;
   - extremo: salida total de medios/delanteros, repliegue de defensas,
     presión máxima, amplitud y bloque alto (el c1 del modelo rico);
   - muro: bloque hundido y líneas comprimidas de verdad, repliegue total
     de defensas y medios, delanteros al marcaje individual, por dentro.
   La comparabilidad con la tabla c3 es de ORDEN DE MAGNITUD por canal —
   los coeficientes y clamps no se han tocado; lo que cambia es la
   superficie expresiva (documentado en TACTICA-TRASPLANTE-3C.md §5).
   T7 — los canales de fase 2-3 medidos AISLADOS (geometría de fábrica y
   solo la instrucción del brazo encima, así la atribución es limpia):
   - repliegue: arrow_back de defensas y medios sin nada más — el canal
     defenseRuns desnudo;
   - marcaje: arrow_mark con objetivo en defensas y medios — el canal
     marking individual desnudo;
   - duty-ataque / duty-atras: responsabilidad por demarcación sin tocar
     el dibujo — el canal instr de comportamiento;
   - apoyo-espalda: support de desmarque a la espalda en medios y
     delanteros — el canal de apoyo, dependiente del pace real de los
     delanteros (paceFactor);
   - equipo-directa: tempo 4 + salida directa + balón al espacio — los
     ajustes de equipo de fase 2 en su combinación ofensiva coherente. */
const arms = [
  { id: 'control', label: 'Control neutro (migrado de fábrica)', spec: null },
  {
    id: 'moderado', label: 'Moderado realista pro',
    spec: {
      pressureLineX: 0.58, lanes: [true, false, true], widen: 0.15, blockUp: 0.02,
      attackRun: { MED: 0.08, DEL: 0.14 }, defenseRun: { DEF: 0.08 },
    },
  },
  {
    id: 'extremo', label: 'Extremo de estrés pro',
    spec: {
      pressureLineX: 0.72, lanes: [true, false, true], widen: 0.6, blockUp: 0.06,
      attackRun: { MED: 0.24, DEL: 0.24 }, defenseRun: { DEF: 0.24 },
    },
  },
  {
    id: 'muro', label: 'Muro defensivo pro',
    spec: {
      pressureLineX: 0.34, lanes: [false, true, false], narrow: 0.5, blockDown: 0.10, compress: 0.5,
      defenseRun: { DEF: 0.24, MED: 0.24 }, markDel: true,
    },
  },
  {
    id: 'desacople', label: 'Exploit presión/bloque (cohesión geométrica)',
    spec: {
      pressureLineX: 0.72, blockDown: 0.12,
    },
  },
  /* Patrones de jugada (T1, docs/TACTICA-PATRONES.md §7): la medida del
     canal nuevo. patron = fábrica + jugada ensayada completa por dentro
     (desmarque del nueve + pase con receptor + remate); sinremate = las
     MISMAS flechas sin receptor ni remate — el mundo anterior a T1, así la
     diferencia aísla el automatismo de la preferencia direccional;
     patron-geo = el patrón con el desacople geométrico encima — la erosión
     debe bajar el efecto sin apagarlo. */
  {
    id: 'patron', label: 'Jugada ensayada completa (T1)',
    spec: { pattern: true },
  },
  {
    id: 'sinremate', label: 'Mismas flechas sin receptor/remate (pre-T1)',
    spec: { patternBare: true },
  },
  {
    id: 'patron-geo', label: 'Jugada ensayada + desacople geométrico',
    spec: { pattern: true, pressureLineX: 0.72, blockDown: 0.12 },
  },
  /* T7 — instrucciones de fase 2-3 aisladas (docs/TACTICA-OBSERVABILIDAD.md). */
  {
    id: 'repliegue', label: 'Repliegue aislado DEF+MED (T7)',
    spec: { defenseRun: { DEF: 0.20, MED: 0.12 } },
  },
  {
    id: 'marcaje', label: 'Marcaje individual con objetivo DEF+MED (T7)',
    spec: { markDefMed: true },
  },
  {
    id: 'duty-ataque', label: 'Duty Subir al Ataque MED+DEL (T7)',
    spec: { dutyByPos: { MED: 'Subir al Ataque', DEL: 'Subir al Ataque' } },
  },
  {
    id: 'duty-atras', label: 'Duty Quedarse Atrás DEF+MED (T7)',
    spec: { dutyByPos: { DEF: 'Quedarse Atrás', MED: 'Quedarse Atrás' } },
  },
  {
    id: 'apoyo-espalda', label: 'Support Desmarque Espalda MED+DEL (T7)',
    spec: { supportByPos: { MED: 'Desmarque Espalda', DEL: 'Desmarque Espalda' } },
  },
  {
    id: 'equipo-directa', label: 'Equipo: ritmo alto + salida directa + espacio (T7)',
    spec: { team: { tempo: 4, build: 3, transition: 'Balón al Espacio' } },
  },
];

/* Constructor del blob pro de cada brazo: parte de la misma síntesis de
   siembra que usa la pizarra (vertical porcentual → horizontal normalizado
   con repliegue proporcional) y aplica los modificadores semánticos. Vive
   fuera del evaluate para que los tres brazos y las aserciones lean la
   misma fuente. T7: el constructor aprende boardSlots — ajustes de equipo
   (team*) y comportamiento/apoyo por slot (playerPrefs) — y el marcaje
   individual por demarcación con objetivo explícito. */
const buildProSrc = `function buildPro(L, opts) {
  const v2h = (vx, vy) => ({ x: 1 - vy / 100, y: vx / 100 });
  const cx = v => Math.max(0.03, Math.min(0.97, v));
  const cy = v => Math.max(0.05, Math.min(0.95, v));
  const fslots = PCF.DATA.formations[L.state.formation] || [];
  const atk = fslots.slice(0, 11).map(sl => { const h = v2h(sl.x, sl.y); return { x: cx(h.x), y: cy(h.y) }; });
  const def = atk.map((p, i) => i === 0 ? { x: 0.05, y: 0.5 } : { x: cx(Math.max(0.14, p.x * 0.63)), y: p.y });
  if (opts.widen) for (let i = 1; i < 11; i++) atk[i].y = cy(0.5 + (atk[i].y - 0.5) * (1 + opts.widen));
  if (opts.narrow) for (let i = 1; i < 11; i++) atk[i].y = cy(0.5 + (atk[i].y - 0.5) * (1 - opts.narrow));
  if (opts.blockUp) for (let i = 1; i < 11; i++) def[i].x = cx(def[i].x + opts.blockUp);
  if (opts.blockDown) for (let i = 1; i < 11; i++) def[i].x = cx(Math.max(0.14, def[i].x - opts.blockDown));
  if (opts.compress) {
    const xs = def.slice(1).map(p => p.x);
    const mx = xs.reduce((s, v) => s + v, 0) / xs.length;
    for (let i = 1; i < 11; i++) def[i].x = cx(mx + (def[i].x - mx) * (1 - opts.compress));
  }
  const arrows = [];
  fslots.forEach((sl, i) => {
    if (i === 0) return;
    const runLen = opts.attackRun && opts.attackRun[sl.pos];
    const backLen = opts.defenseRun && opts.defenseRun[sl.pos];
    if (runLen) arrows.push({ slot: i, type: 'arrow_run', toX: cx(atk[i].x + runLen), toY: atk[i].y });
    else if (backLen) arrows.push({ slot: i, type: 'arrow_back', toX: cx(def[i].x - backLen), toY: def[i].y });
    else if (opts.markDel && sl.pos === 'DEL') arrows.push({ slot: i, type: 'arrow_mark', opp: 5 });
    else if (opts.markDefMed && (sl.pos === 'DEF' || sl.pos === 'MED')) arrows.push({ slot: i, type: 'arrow_mark', opp: opts.markOpp != null ? opts.markOpp : Math.min(10, i) });
  });
  if (opts.pattern || opts.patternBare) {
    const xiPos = L.state.xi.map((id, i) => { const p = L.player(id); return p ? { i, pos: p.pos } : null; });
    const medI = xiPos.findIndex(x => x && x.pos === 'MED');
    const delI = xiPos.findIndex(x => x && x.pos === 'DEL');
    const delP = atk[delI];
    const zone = { x: cx(delP.x + 0.18), y: 0.5 };
    arrows.push({ slot: delI, type: 'arrow_run', toX: zone.x, toY: zone.y });
    const pass = { slot: medI, type: 'arrow_cut', toX: zone.x, toY: zone.y };
    if (opts.pattern) { pass.toSlot = delI; pass.shotX = 0.96; pass.shotY = 0.5; }
    arrows.push(pass);
  }
  const mkSlot = () => ({
    formation: L.state.formation,
    attackPos: atk.map(p => ({ ...p })), defensePos: def.map(p => ({ ...p })),
    pressureLineX: opts.pressureLineX != null ? opts.pressureLineX : 0.48,
    attackLanes: opts.lanes ? opts.lanes.slice() : [true, true, true],
    arrows: arrows.map(a => ({ ...a })),
  });
  const s0 = mkSlot();
  const pro = { v: 1, activeSlot: 0, roles: {}, slots: [s0, mkSlot(), mkSlot()], formSig: L.state.formation };
  /* T7: ajustes de equipo y comportamiento/apoyo por slot viajan en
     boardSlots (la casilla del plan activo) — la misma vía por la que la
     pizarra los persiste en la partida real. Solo se escribe cuando el
     brazo la ejerce: sin ella el informe lee los neutros de fábrica. */
  if (opts.team || opts.dutyByPos || opts.supportByPos) {
    const t = opts.team || {};
    const prefs = [];
    for (let i = 0; i < 11; i++) {
      const pos = fslots[i] ? fslots[i].pos : null;
      prefs.push({
        duty: (opts.dutyByPos && pos && opts.dutyByPos[pos]) || 'Equilibrado',
        support: (opts.supportByPos && pos && opts.supportByPos[pos]) || 'Relevo Natural',
      });
    }
    const bs = {
      teamTempo: t.tempo || 3, teamPressInt: t.pressInt || 3, teamBuild: t.build || 1,
      teamMarking: t.marking || 'Zonal Mixto', teamBlock: t.block || 'Medio Compacto',
      teamTransition: t.transition || 'Contra Directa',
      playerPrefs: prefs,
    };
    pro.boardSlots = [
      JSON.parse(JSON.stringify(bs)), JSON.parse(JSON.stringify(bs)), JSON.parse(JSON.stringify(bs)),
    ];
  }
  return pro;
}`;

console.log('=== ARRANQUE MÁLAGA 2000/01 (banco de medición c2/T7) ===');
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

const boot = await page.evaluate(() => {
  const L = PCF.league;
  const fx = L.fixtureAt(L.state.ev);
  const rep = L.tacticalReport();
  const xiForms = L.state.xi.map(id => { const p = L.player(id); return p ? { id, form: p.form } : null; }).filter(Boolean);
  return {
    booted: PCF.packboot.booted(), season: PCF.DATA.season, team: PCF.DATA.userTeam,
    formation: L.state.formation,
    fixture: fx ? { h: fx.h, a: fx.a, comp: fx.comp, label: fx.label } : null,
    rival: fx ? (L.TEAM[fx.h === L.U ? fx.a : fx.h] || {}).name : null,
    userHome: fx ? fx.h === L.U : null,
    neutral: { atkMul: rep.atkMul, concedeMul: rep.concedeMul, wear: rep.wear, cohesion: rep.cohesion },
    xiForms,
  };
});
console.log(JSON.stringify({ ...boot, xiForms: boot.xiForms.length + ' titulares' }, null, 1));
check(boot.booted, 'packboot no arrancó');
check(boot.season === '2000/2001', `temporada inesperada: ${boot.season}`);
check(boot.team === 'Q8857', `no se eligió el Málaga (${boot.team})`);
check(Math.abs(boot.neutral.atkMul - 1) < 1e-9 && Math.abs(boot.neutral.concedeMul - 1) < 1e-9, 'la táctica no arranca neutra');
check(boot.xiForms.length === 11, `el once base no tiene 11 titulares (${boot.xiForms.length})`);

/* Escenario B (spec §03.11: equipos desiguales): sondeo determinista del
   calendario — el partido de liga en el que el usuario visita al rival de
   mayor strength del pack. Desempate: el más temprano. Se documenta en la
   salida para que la tabla sea reproducible. */
const scanB = await page.evaluate(() => {
  const L = PCF.league;
  let best = null;
  for (let i = 0; i < L.EVENTS.length; i++) {
    const e = L.EVENTS[i];
    if (!e || e.comp !== 'liga') continue;
    const fx = L.fixtureAt(i);
    if (!fx || fx.a !== L.U) continue; // solo desplazamientos: la desigualdad máxima
    const t = L.TEAM[fx.h] || {}; // el anfitrión es el rival: el usuario visita
    const str = Number(t.strength) || 0;
    if (!best || str > best.strength) best = { ev: i, round: e.round, opp: fx.h, name: t.name, strength: str, label: fx.label };
  }
  const home = L.TEAM[L.U] || {};
  return { best, userName: home.name, userStrength: Number(home.strength) || 0 };
});
check(scanB.best && scanB.best.ev > 0, 'no se encontró un desplazamiento desigual en el calendario');
console.log('=== ESCENARIO B (desigual): ' + (scanB.best ? `${scanB.best.label} — ${scanB.best.name} (strength ${scanB.best.strength}) vs ${scanB.userName} (${scanB.userStrength}), ev=${scanB.best.ev}` : 'NO ENCONTRADO') + ' ===');

const scenarios = [
  { id: 'equilibrado', label: 'A — Málaga-Zaragoza J1 en casa (favorito moderado)', ev: null },
  { id: 'desigual', label: 'B — desplazamiento al rival más fuerte (desigual)', ev: scanB.best ? scanB.best.ev : null },
].filter(sc => sc.ev !== null || sc.id === 'equilibrado');

/* Snapshot único por escenario con la táctica neutra. Cada iteración
   restaura y aplica el dibujo del brazo en memoria; playNext nunca graba,
   el snapshot vive en la clave del save durante toda la medición. Al
   terminar cada brazo se restaura el estado prístino (L.load()), así que
   la cirugía de ev del escenario B parte del mismo estado base — el único
   cambio controlado es el rival y la sede. */
const porEscenario = [];
for (const scen of scenarios) {
  if (scen.ev != null) {
    await page.evaluate((ev) => {
      const L = PCF.league;
      L.load();
      L.state.ev = ev;
      L.state.view = ev;
    }, scen.ev);
  }
  const resultados = [];
  for (const arm of arms) {
    const t0 = Date.now();
    const r = await page.evaluate(([spec, n, prng, xiBase, builderSrc]) => {
      eval(prng);
      eval(builderSrc);
      const L = PCF.league;
      const realRandom = Math.random;
      const applyArm = () => {
        if (!spec) return; // control: el dibujo migrado de fábrica, exactamente neutro
        L.state.tactics.pro = buildPro(L, spec);
      };
      /* El informe del brazo es determinista: una lectura tras aplicar el
         dibujo sobre el estado base recién restaurado. */
      L.save();
      L.load();
      applyArm();
      const rep0 = L.tacticalReport();
      const informe = {
        atkMul: rep0.atkMul, concedeMul: rep0.concedeMul, wear: rep0.wear, cohesion: rep0.cohesion,
        exec: rep0.exec, pressBlock: rep0.pressBlock, geomPenalty: rep0.geomPenalty,
        erosAtk: rep0.erosAtk, erosDef: rep0.erosDef,
        patterns: rep0.instr ? rep0.instr.patterns : 0, patternAtk: rep0.instr ? rep0.instr.patternAtk : 0,
        instrAtk: rep0.instr ? rep0.instr.atk : 0, instrDef: rep0.instr ? rep0.instr.def : 0,
        rolesChanged: rep0.instr ? rep0.instr.rolesChanged : 0,
      };
      const baseForm = {};
      xiBase.forEach(x => { baseForm[x.id] = x.form; });
      const acc = {
        n, loadFails: 0,
        sumUG: 0, sumRG: 0, sumsqUG: 0, sumsqRG: 0,
        histUG: [0, 0, 0, 0, 0, 0, 0], histRG: [0, 0, 0, 0, 0, 0, 0],
        firmaOf: 0, firmaDef: 0, ambas: 0, golesTacticos: 0, paradas: 0, golesPatron: 0,
        victorias: 0, empates: 0, derrotas: 0,
        sumFormDelta: 0, partidosConLesion: 0, semanasLesion: 0,
      };
      for (let seed = 1; seed <= n; seed++) {
        if (!L.load()) acc.loadFails++;
        applyArm();
        Math.random = mulberry32(seed);
        const m = L.playNext();
        Math.random = realRandom;
        if (!m) { acc.loadFails++; continue; }
        const userHome = m.h === L.U;
        const ug = userHome ? m.hg : m.ag;
        const rg = userHome ? m.ag : m.hg;
        acc.sumUG += ug; acc.sumRG += rg;
        acc.sumsqUG += ug * ug; acc.sumsqRG += rg * rg;
        acc.histUG[Math.min(ug, 6)]++; acc.histRG[Math.min(rg, 6)]++;
        if (ug > rg) acc.victorias++; else if (ug < rg) acc.derrotas++; else acc.empates++;
        const ev = m.events || [];
        const tg = ev.filter(e => e.type === 'goal' && e.tactical);
        const st = ev.filter(e => e.type === 'tactic' && e.tactical);
        if (tg.length) acc.firmaOf++;
        if (st.length) acc.firmaDef++;
        if (tg.length && st.length) acc.ambas++;
        acc.golesTacticos += tg.length;
        acc.paradas += st.length;
        acc.golesPatron += ev.filter(e => e.type === 'goal' && e.pattern).length;
        /* Coste en forma: delta neto medio de los titulares del snapshot
           (negativo = pérdida). Lesiones: algún titular de baja tras el
           partido y semanas acumuladas. */
        let fd = 0, cnt = 0;
        Object.keys(baseForm).forEach(id => {
          const p = L.player(id);
          if (p) { fd += p.form - baseForm[id]; cnt++; }
        });
        if (cnt) acc.sumFormDelta += fd / cnt;
        const lesionados = Object.keys(baseForm).map(id => L.player(id)).filter(p => p && p.injured > 0);
        if (lesionados.length) {
          acc.partidosConLesion++;
          acc.semanasLesion += lesionados.reduce((s, p) => s + p.injured, 0);
        }
      }
      L.load();
      Math.random = realRandom;
      return { informe, ...acc };
    }, [arm.spec, N, prngSrc, boot.xiForms, buildProSrc]);
    const ms = Date.now() - t0;
    resultados.push({ arm: arm.id, label: arm.label, ...r, ms });
    console.log(`--- [${scen.id}] brazo ${arm.id} medido (${N} partidos, ${ms} ms de cómputo)`);
  }
  porEscenario.push({ scen, resultados });
}

const stat = (r) => {
  const meanUG = r.sumUG / r.n, meanRG = r.sumRG / r.n;
  const varUG = r.sumsqUG / r.n - meanUG * meanUG, varRG = r.sumsqRG / r.n - meanRG * meanRG;
  return {
    meanUG, meanRG,
    seUG: Math.sqrt(Math.max(varUG, 0) / r.n), seRG: Math.sqrt(Math.max(varRG, 0) / r.n),
    dif: meanUG - meanRG,
    fOf: r.firmaOf / r.n, fDef: r.firmaDef / r.n, fAmbas: r.ambas / r.n,
    formDelta: r.sumFormDelta / r.n,
    pLesion: r.partidosConLesion / r.n,
    v: r.victorias / r.n, e: r.empates / r.n, d: r.derrotas / r.n,
    pts: (3 * r.victorias + r.empates) / r.n,
  };
};

const detallesPorEscenario = [];
porEscenario.forEach(({ scen, resultados }) => {
  const ctl = stat(resultados[0]);
  console.log('');
  console.log('=== TABLA T7 · ESCENARIO ' + scen.label + ' (N=' + N + ' por brazo) ===');
  console.log('brazo         | atkMul | concede | wear | cohes | GF/p ±se    | GC/p ±se    | difG   | firmaOf | firmaDef | forma/p | lesión/p | V-E-D');
  resultados.forEach((r) => {
    const s = stat(r);
    const f = (x, d = 3) => x.toFixed(d);
    console.log(
      r.arm.padEnd(13) + ' | ' +
      f(r.informe.atkMul, 4) + ' | ' + f(r.informe.concedeMul, 4) + '  | ' +
      f(r.informe.wear, 2) + ' | ' + r.informe.cohesion + '%   | ' +
      (f(s.meanUG) + ' ±' + f(s.seUG)).padEnd(11) + ' | ' + (f(s.meanRG) + ' ±' + f(s.seRG)).padEnd(11) + ' | ' +
      (s.dif >= 0 ? '+' : '') + f(s.dif, 2) + '   | ' +
      (100 * s.fOf).toFixed(1) + '%   | ' + (100 * s.fDef).toFixed(1) + '%     | ' +
      f(s.formDelta, 2) + '   | ' + (100 * s.pLesion).toFixed(1) + '%     | ' +
      [s.v, s.e, s.d].map(x => (100 * x).toFixed(0) + '%').join('-')
    );
  });
  console.log('');
  console.log('=== DIFERENCIAS CONTRA CONTROL · ' + scen.id.toUpperCase() + ' (con error estándar de la diferencia) ===');
  const detalles = [];
  for (let i = 1; i < resultados.length; i++) {
    const r = resultados[i], s = stat(r);
    const dUG = s.meanUG - ctl.meanUG;
    const seDifUG = Math.sqrt(s.seUG * s.seUG + ctl.seUG * ctl.seUG);
    const dRG = s.meanRG - ctl.meanRG;
    const seDifRG = Math.sqrt(s.seRG * s.seRG + ctl.seRG * ctl.seRG);
    const ratio = ctl.meanUG > 0 ? s.meanUG / ctl.meanUG : NaN;
    const zUG = dUG / seDifUG;
    const row = {
      brazo: r.arm,
      golesFavor_extra: `${dUG >= 0 ? '+' : ''}${dUG.toFixed(3)} ±${seDifUG.toFixed(3)} (z=${zUG.toFixed(1)})`,
      golesContra_extra: `${dRG >= 0 ? '+' : ''}${dRG.toFixed(3)} ±${seDifRG.toFixed(3)}`,
      ratioEmpirico_GF: ratio.toFixed(4),
      atkMul_informe: r.informe.atkMul.toFixed(4),
      desvio_ratio: (ratio - r.informe.atkMul).toFixed(4),
      forma_extra: (s.formDelta - ctl.formDelta).toFixed(2),
      lesion_pp: ((s.pLesion - ctl.pLesion) * 100).toFixed(1),
      puntos_extra: (s.pts - ctl.pts).toFixed(3),
      firmaOf: (100 * s.fOf).toFixed(1) + '%', firmaDef: (100 * s.fDef).toFixed(1) + '%',
      golesPatron_cada1000: (r.golesPatron / r.n * 1000).toFixed(1),
      patronesInforme: r.informe.patterns, patternAtk: r.informe.patternAtk,
      instrAtk: r.informe.instrAtk, instrDef: r.informe.instrDef,
      histUG_control: resultados[0].histUG, histUG_brazo: r.histUG,
    };
    detalles.push({ r, s, dUG, seDifUG, dRG, seDifRG, ratio });
    console.log(`--- [${scen.id}] ${r.arm} ---`);
    console.log(JSON.stringify(row, null, 1));
  }
  detallesPorEscenario.push({ scen, resultados, ctl, detalles });
});

/* Matriz de dominancia cruzada (spec §03.11: comprobar que una táctica no
   domina todas las demás). Puntos esperados por partido y goles por brazo
   en los dos escenarios — la lectura de balance está en el doc. */
console.log('');
console.log('=== MATRIZ DE DOMINANCIA — puntos/partido (3V+E) y diferencia de goles por escenario ===');
console.log('brazo         | pts equilibr | pts desigual | difG equilibr | difG desigual | forma/p extra | lesión pp extra');
const matriz = [];
arms.forEach((arm, ai) => {
  const cells = {};
  porEscenario.forEach(({ scen, resultados }) => {
    const r = resultados[ai];
    const s = stat(r);
    const c = stat(resultados[0]);
    cells[scen.id] = { s, c, ptsX: s.pts - c.pts };
  });
  if (!cells.equilibrado || !cells.desigual) return;
  const eq = cells.equilibrado, des = cells.desigual;
  matriz.push({ arm: arm.id, eq, des });
  console.log(
    arm.id.padEnd(13) + ' | ' +
    eq.s.pts.toFixed(2).padEnd(12) + ' | ' + des.s.pts.toFixed(2).padEnd(12) + ' | ' +
    (eq.s.dif >= 0 ? '+' : '') + eq.s.dif.toFixed(2).padEnd(12) + ' | ' +
    (des.s.dif >= 0 ? '+' : '') + des.s.dif.toFixed(2).padEnd(12) + ' | ' +
    (eq.s.formDelta - eq.c.formDelta).toFixed(2).padEnd(13) + ' | ' +
    ((eq.s.pLesion - eq.c.pLesion) * 100).toFixed(1)
  );
});

/* Auditoría determinista de canales (T7, spec §03.11 — qué instrucciones
   se leyeron y cuáles no tienen consumidor diferencial en el partido
   real). Tres comprobaciones de una lectura, sin Monte Carlo:
   1. el OBJETIVO del marcaje individual no cambia nada en el informe —
      el motor real solo lee el modo (individual/zonal); el objetivo
      concreto solo vive en la simulación 2D de la pizarra;
   2. la trampa de fuera de juego sin línea alta PAGA de verdad (su coste
      condicional entra en concedeMul) y con línea alta potencia el
      marcaje — el condicional de diseño existe y se observa;
   3. forzar roles contrarios a la naturaleza del jugador erosiona la
      cohesión mediblemente (canal de caos de la fase 3). */
const auditoria = await page.evaluate(([builderSrc]) => {
  eval(builderSrc);
  const L = PCF.league;
  L.load();
  const mk = (spec) => {
    L.load();
    L.state.tactics.pro = buildPro(L, spec);
    const rep = L.tacticalReport();
    return {
      atkMul: rep.atkMul, concedeMul: rep.concedeMul, wear: rep.wear, cohesion: rep.cohesion,
      chaos: rep.chaos, marking: rep.marking, exec: rep.exec,
      instrAtk: rep.instr ? rep.instr.atk : 0, instrDef: rep.instr ? rep.instr.def : 0,
      rolesChanged: rep.instr ? rep.instr.rolesChanged : 0,
      raw: rep,
    };
  };
  /* Marcaje con objetivos plausibles vs absurdos: defensas y medios
     marcando cada uno a un rival distinto frente a TODOS marcando al
     portero (opp 0) — si el objetivo pesara, el informe cambiaría. */
  const markPlausible = mk({ markDefMed: true });
  const markAbsurdo = mk({ markDefMed: true, markOpp: 0 });
  const strip = (o) => { const c = { ...o }; delete c.raw; return c; };
  const markIguales = JSON.stringify(strip(markPlausible)) === JSON.stringify(strip(markAbsurdo));
  /* Trampa condicional: mismo equipo con Fuera de Juego y línea alta vs
     línea baja — el diseño exige potenciación del marcaje arriba y coste
     de espalda gratis abajo. */
  const trampaAlta = mk({ team: { marking: 'Fuera de Juego' }, pressureLineX: 0.66 });
  const trampaBaja = mk({ team: { marking: 'Fuera de Juego' }, pressureLineX: 0.30 });
  /* Roles forzados: todos los de campo con un rol cruzado grosero —
     delanteros de marcadores centrales y defensas de cazagoles. */
  L.load();
  const proRoles = buildPro(L, {});
  L.state.xi.forEach((id, i) => {
    if (i === 0) return;
    const p = L.player(id);
    if (!p) return;
    proRoles.roles[id] = p.pos === 'DEL' ? 'MAR' : p.pos === 'DEF' ? 'CAZ' : 'OBJ';
  });
  L.state.tactics.pro = proRoles;
  const repRoles = L.tacticalReport();
  L.load();
  return {
    markPlausible: strip(markPlausible), markAbsurdo: strip(markAbsurdo), markIguales,
    trampaAlta: { concedeMul: trampaAlta.concedeMul, marking: trampaAlta.marking, cohesion: trampaAlta.cohesion },
    trampaBaja: { concedeMul: trampaBaja.concedeMul, marking: trampaBaja.marking, cohesion: trampaBaja.cohesion },
    roles: {
      rolesChanged: repRoles.instr ? repRoles.instr.rolesChanged : 0,
      cohesion: repRoles.cohesion, chaos: repRoles.chaos, instrAtk: repRoles.instr ? repRoles.instr.atk : 0,
    },
  };
}, [buildProSrc]);
console.log('');
console.log('=== AUDITORÍA DETERMINISTA DE CANALES (T7) ===');
console.log(JSON.stringify(auditoria, null, 1));

/* Coherencia — solo lo incoherente es fallo; el efecto pequeño no lo es. */
const escA = detallesPorEscenario.find(x => x.scen.id === 'equilibrado');
const escB = detallesPorEscenario.find(x => x.scen.id === 'desigual');
detallesPorEscenario.forEach(({ resultados }) => {
  resultados.forEach((r) => check(r.loadFails === 0, `${r.arm}: L.load() falló ${r.loadFails} veces`));
});
const resA = escA.resultados;
const ext = resA.find(r => r.arm === 'extremo');
const mod = resA.find(r => r.arm === 'moderado');
check(ext.informe.atkMul > 1.04, `extremo con atkMul neutro (${ext.informe.atkMul})`);
/* Cohesión real (TACTICA-COHESION §2.2): la ejecución erosiona el beneficio
   defensivo de la barbaridad y su concedeMul cruza al lado malo del neutro
   (0.988 antes del canal → 1.005 después — medido y decidido en el diseño:
   la chapucilla atacante se expone de verdad). La invariante de coherencia
   es exactamente esa: el extremo ya no encaja menos que el neutro. */
check(ext.informe.concedeMul > 1, `extremo sin la exposición que la cohesión erosionada exige (${ext.informe.concedeMul})`);
check(ext.informe.wear > 1.2, `extremo con wear nulo (${ext.informe.wear})`);
check(mod.informe.atkMul > 1.005, `moderado con atkMul neutro (${mod.informe.atkMul})`);
check(mod.informe.wear < ext.informe.wear, 'el moderado desgasta tanto como el extremo: los brazos no discriminan');
const mur = resA.find(r => r.arm === 'muro');
check(mur.informe.concedeMul < 0.92, `muro sin efecto defensivo claro (${mur.informe.concedeMul})`);
check(mur.informe.atkMul < 1, `muro sin coste ofensivo (${mur.informe.atkMul})`);
/* Cohesión geométrica (TACTICA-COHESION §6): los cuatro brazos históricos
   son coherentes en presión/bloque y no pueden pagar nada — invariante de
   no-regresión bit a bit del slice. El brazo de desacople es la medida
   permanente del exploit: presión máxima con el bloque hundido. */
['control', 'moderado', 'extremo', 'muro', 'patron', 'sinremate', 'repliegue', 'marcaje', 'duty-ataque', 'duty-atras', 'apoyo-espalda', 'equipo-directa'].forEach(id => {
  const r = resA.find(x => x.arm === id);
  check(Math.abs((r.informe.pressBlock || 0)) < 1e-9 && Math.abs((r.informe.geomPenalty || 0)) < 1e-9,
    `${id}: paga cohesión geométrica pese a ser coherente (pressBlock ${r.informe.pressBlock}, penalty ${r.informe.geomPenalty})`);
});
/* Patrones de jugada (T1): coherencia del canal. patron detecta el
   automatismo y produce goles de jugada ensayada con frecuencia honesta;
   sinremate —las mismas flechas sin receptor ni remate— no produce NI
   detecta nada (el mundo pre-T1 intacto) y su ataque queda por debajo del
   patrón; patron-geo erosiona sin apagar. */
const pat = resA.find(r => r.arm === 'patron');
const bare = resA.find(r => r.arm === 'sinremate');
const patgeo = resA.find(r => r.arm === 'patron-geo');
check(pat.informe.patterns === 1 && pat.informe.patternAtk > 0.005,
  `patron sin automatismo detectado en el informe (${pat.informe.patterns}/${pat.informe.patternAtk})`);
check(pat.golesPatron > 0, 'patron no produce ningún gol de jugada ensayada en el Monte Carlo');
check(pat.golesPatron / pat.n < 0.5, `el gol de jugada ensayada es machacón (${pat.golesPatron}/${pat.n})`);
check(bare.informe.patterns === 0 && bare.golesPatron === 0,
  `sinremate produce patrones fantasma (${bare.informe.patterns}/${bare.golesPatron}) — el mundo pre-T1 no está intacto`);
check(bare.informe.atkMul < pat.informe.atkMul,
  `las flechas sin remate atacan tanto como la jugada ensayada (${bare.informe.atkMul} vs ${pat.informe.atkMul}) — el automatismo no aporta`);
check(patgeo.informe.patterns === 1, 'el desacople borra el patrón del informe — debe erosionarlo, no borrarlo');
check(patgeo.informe.atkMul < pat.informe.atkMul && patgeo.informe.exec < pat.informe.exec,
  `la erosión no baja el efecto del patrón (${patgeo.informe.atkMul} vs ${pat.informe.atkMul})`);
const des = resA.find(r => r.arm === 'desacople');
check(des.informe.cohesion === 70, `desacople sin la cohesión terminal predicha (${des.informe.cohesion})`);
check(Math.abs(des.informe.pressBlock - 1) < 1e-9, `desacople sin pressBlock terminal (${des.informe.pressBlock})`);
check(Math.abs(des.informe.geomPenalty - 30) < 1e-9, `desacople con penalización geométrica distinta de 30 (${des.informe.geomPenalty})`);
check(Math.abs(des.informe.exec - 0.8) < 1e-9, `desacople con ejecución distinta del 80% (${des.informe.exec})`);
check(des.informe.concedeMul > 0.93 && des.informe.concedeMul < 0.945,
  `desacople fuera del concedeMul predicho por el diseño (${des.informe.concedeMul})`);
/* T7 — coherencia de los canales nuevos medidos en aislamiento. El
   repliegue aislado defiende (concedeMul < 1) y cuesta ataque por el canal
   cruzado; el marcaje individual defiende y desgasta; duty de ataque sube
   el instr ofensivo y expone atrás; duty de atrás hace lo contrario sin
   coste físico; el apoyo a la espalda cobra su coste defensivo siempre y
   su beneficio depende del pace real; el equipo directo gana ataque y
   paga defensa — el trueque es el diseño. */
const rep7 = resA.find(r => r.arm === 'repliegue');
check(rep7.informe.concedeMul < 1, `repliegue aislado sin beneficio defensivo (${rep7.informe.concedeMul})`);
check(rep7.informe.atkMul <= 1, `repliegue aislado sin coste ofensivo cruzado (${rep7.informe.atkMul})`);
check(rep7.informe.wear > 0, `repliegue aislado sin desgaste (${rep7.informe.wear})`);
const mk7 = resA.find(r => r.arm === 'marcaje');
check(mk7.informe.concedeMul < 1, `marcaje individual sin beneficio defensivo (${mk7.informe.concedeMul})`);
check(mk7.informe.wear > 0, `marcaje individual sin desgaste (${mk7.informe.wear})`);
const da7 = resA.find(r => r.arm === 'duty-ataque');
check(da7.informe.instrAtk > 0, `duty-ataque sin instr ofensivo (${da7.informe.instrAtk})`);
check(da7.informe.instrDef < 0, `duty-ataque sin exposición defensiva (${da7.informe.instrDef})`);
check(da7.informe.concedeMul > 1, `duty-ataque no paga atrás en el informe (${da7.informe.concedeMul})`);
const dq7 = resA.find(r => r.arm === 'duty-atras');
check(dq7.informe.instrDef > 0, `duty-atras sin instr defensivo (${dq7.informe.instrDef})`);
check(dq7.informe.concedeMul < 1, `duty-atras sin beneficio defensivo (${dq7.informe.concedeMul})`);
check(Math.abs(dq7.informe.wear) < 1e-9, `duty-atras con desgaste inesperado (${dq7.informe.wear})`);
const ae7 = resA.find(r => r.arm === 'apoyo-espalda');
check(ae7.informe.instrDef < 0, `apoyo-espalda sin su coste defensivo constitutivo (${ae7.informe.instrDef})`);
check(ae7.informe.concedeMul > 1, `apoyo-espalda no paga atrás en el informe (${ae7.informe.concedeMul})`);
const ed7 = resA.find(r => r.arm === 'equipo-directa');
check(ed7.informe.atkMul > 1, `equipo-directa sin beneficio ofensivo (${ed7.informe.atkMul})`);
check(ed7.informe.concedeMul > 1, `equipo-directa sin coste defensivo (${ed7.informe.concedeMul}) — el trueque no existe`);
check(ed7.informe.wear > 0, `equipo-directa sin desgaste de ritmo (${ed7.informe.wear})`);
/* Auditoría determinista: el objetivo del marcaje no se consume en el
   partido real (caracterización honesta — si algún día se implementa,
   este harness obliga a actualizar el documento); la trampa condicional
   ordena sus dos caras; los roles forzados erosionan cohesión. */
check(auditoria.markIguales, 'el objetivo del marcaje individual cambia el informe — la caracterización documentada queda obsoleta');
check(auditoria.trampaAlta.concedeMul < auditoria.trampaBaja.concedeMul,
  `la trampa no ordena sus caras (alta ${auditoria.trampaAlta.concedeMul} vs baja ${auditoria.trampaBaja.concedeMul})`);
check(auditoria.trampaBaja.concedeMul > 1,
  `la trampa sin línea alta no paga su coste de espalda gratis (${auditoria.trampaBaja.concedeMul})`);
check(auditoria.roles.rolesChanged > 0 && auditoria.roles.cohesion < 100,
  `los roles forzados no erosionan la cohesión (${auditoria.roles.rolesChanged}/${auditoria.roles.cohesion})`);
/* Chequeos estadísticos de signo y de acoplamiento — solo en el escenario
   A, donde fueron calibrados (el λ alto del usuario hace los efectos
   ofensivos significativos; en el desigual la precisión baja por diseño
   y exigirlos sería un fallo espurio del instrumento). La razón
   empírica≈atkMul es invariante de escala y se exige en los dos. */
escA.detalles.forEach(({ r, dUG, seDifUG, dRG, seDifRG, ratio }) => {
  /* Signo del efecto: solo se exige cuando el multiplicador se separa de
     1 con claridad, y solo falla si el IC95 entero cae al lado contrario.
     El desacople queda fuera de esta exigencia estadística: su efecto
     esperado sobre un rival de λ≈0.6 es pequeño por construcción y el
     diseño lo mide como dato, no como umbral binario (TACTICA-COHESION §6).
     patron-geo comparte la misma naturaleza (efecto erosionado pequeño por
     construcción) y sinremate es un brazo de aislamiento — su atkMul puede
     quedar por debajo del umbral de exigencia; lo que se mide en él es la
     diferencia contra patron, no el signo contra control. Los brazos T7
     de instrucción aislada tienen magnitudes pequeñas por diseño (el canal
     instr es fino): se exige solo el signo defensivo cuando el informe lo
     separa con claridad, igual que al resto. */
  const exigirSigno = r.arm !== 'desacople' && r.arm !== 'patron-geo' && r.arm !== 'sinremate';
  if (exigirSigno && r.informe.atkMul > 1.01) check(dUG + 1.96 * seDifUG > 0,
    `${r.arm}: el efecto ofensivo es significativamente NEGATIVO con atkMul ${r.informe.atkMul} (${dUG.toFixed(3)} ±${seDifUG.toFixed(3)})`);
  if (exigirSigno && r.informe.atkMul < 0.99) check(dUG - 1.96 * seDifUG < 0,
    `${r.arm}: el efecto ofensivo es significativamente POSITIVO con atkMul ${r.informe.atkMul} (${dUG.toFixed(3)} ±${seDifUG.toFixed(3)})`);
  if (exigirSigno && r.informe.concedeMul < 0.99) check(dRG - 1.96 * seDifRG < 0,
    `${r.arm}: el efecto defensivo es significativamente POSITIVO (más goles encajados) con concedeMul ${r.informe.concedeMul}`);
  if (exigirSigno && r.informe.concedeMul > 1.01) check(dRG + 1.96 * seDifRG > 0,
    `${r.arm}: el efecto defensivo es significativamente NEGATIVO con concedeMul ${r.informe.concedeMul}`);
});
detallesPorEscenario.forEach(({ scen, detalles }) => {
  detalles.forEach(({ r, ratio }) => {
    /* Coherencia interna del acoplamiento: la razón empírica de medias debe
       reproducir atkMul. Tolerancia ~3 errores estándar de la razón. */
    if (Math.abs(r.informe.atkMul - 1) > 0.01) check(Math.abs(ratio - r.informe.atkMul) < 0.05,
      `[${scen.id}] ${r.arm}: la razón empírica ${ratio.toFixed(3)} no reproduce atkMul ${r.informe.atkMul.toFixed(3)} — medición sospechosa`);
  });
});
detallesPorEscenario.forEach(({ scen, ctl }) => {
  check(ctl.meanUG > 0.3 && ctl.meanUG < 4, `[${scen.id}] la media de goles del control es absurda (${ctl.meanUG})`);
});

console.log('');
console.log('=== ERRORES JS (' + errors.length + ') ===');
errors.slice(0, 10).forEach((e) => console.log(' ·', e));
console.log('=== FALLOS DE COHERENCIA (' + fails.length + ') ===');
fails.forEach((f) => console.log(' ·', f));
await browser.close();
process.exit(errors.length + fails.length ? 1 : 0);
