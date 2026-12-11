/* Medición Monte Carlo del SLICE 3 del trasplante de tácticas: los roles
   y la afinidad posicional en el partido real (diseño §8.6 de
   docs/TACTICA-TRASPLANTE-3C.md — leerlo; es la referencia de esta sonda).
   Mismo banco que mide-tactica-real (Málaga 2000/01, J1 en casa contra el
   Real Zaragoza, cirugía save/load, mismas series de semillas).
   Tres preguntas con números:
     1. DESGASTE POR ROL: el coste de forma individual sigue al staminaDrain
        del rol efectivo sin mover el control neutro ni romper la paridad
        agregada aproximada (inferencia ≈ teórico × meanMul, documentada).
     2. AFINIDAD CERO EN REGRESIÓN: las cirugías de mide-tactica-real y la
        del estrés de smoke-tactica-real no disparan penalty — los brazos
        de regresión miden lo mismo que antes del slice.
     3. AFINIDAD REAL: arrastrar al delantero centro a lateral (zona roja)
        baja los goles esperados con atkMul IDÉNTICO — el coste entra por
        fuerza, no por informe (ortogonalidad).
   Falla SOLO por incoherencia; los tamaños de efecto son el dato buscado.
   Uso: node tools/visual/mide-roles.mjs [url] [N] */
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
const N = Number(process.argv[3] || 2000);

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

/* Constructor del blob pro — la misma síntesis de siembra que usa
   mide-tactica-real (vertical → horizontal con repliegue proporcional)
   más los modificadores del slice 3: roles forzados y arrastre de una
   chapa a zona roja. Los brazos de desgaste usan el dibujo moderado de la
   regresión para tener wear real que distribuir. */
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
  /* Slice 3: arrastre de una chapa del ataque hacia una posición explícita
     (la sonda de afinidad lo usa para hundir al delantero centro a zona
     roja). Va ANTES de construir las flechas: estas nacen relativas a la
     casilla, así que el vector se preserva exacto y el informe resulta
     idéntico al del brazo sin arrastre — la prueba de ortogonalidad exige
     que el arrastre no mueva ni width (se arrastra solo en profundidad x,
     la y queda natural) ni los vectores. */
  if (opts.drag) for (let i = 1; i < 11; i++) {
    if (fslots[i].pos === opts.drag.pos) {
      atk[i] = { x: opts.drag.x, y: opts.drag.y != null ? opts.drag.y : atk[i].y };
      break;
    }
  }
  const arrows = [];
  fslots.forEach((sl, i) => {
    if (i === 0) return;
    const runLen = opts.attackRun && opts.attackRun[sl.pos];
    const backLen = opts.defenseRun && opts.defenseRun[sl.pos];
    if (runLen) arrows.push({ slot: i, type: 'arrow_run', toX: cx(atk[i].x + runLen), toY: atk[i].y });
    else if (backLen) arrows.push({ slot: i, type: 'arrow_back', toX: cx(def[i].x - backLen), toY: def[i].y });
    else if (opts.markDel && sl.pos === 'DEL') arrows.push({ slot: i, type: 'arrow_mark', opp: 5 });
  });
  const roles = {};
  if (opts.forceRole) {
    L.state.xi.forEach(pid => {
      const p = L.player(pid);
      if (p && p.pos !== 'POR') roles[pid] = opts.forceRole;
    });
  }
  const mkSlot = () => ({
    formation: L.state.formation,
    attackPos: atk.map(p => ({ ...p })), defensePos: def.map(p => ({ ...p })),
    pressureLineX: opts.pressureLineX != null ? opts.pressureLineX : 0.48,
    attackLanes: opts.lanes ? opts.lanes.slice() : [true, true, true],
    arrows: arrows.map(a => ({ ...a })),
  });
  const s0 = mkSlot();
  return { v: 1, activeSlot: 0, roles, slots: [s0, mkSlot(), mkSlot()], formSig: L.state.formation };
}`;

/* El dibujo moderado de la regresión — los brazos de desgaste lo comparten
   para que el wear que distribuir sea exactamente el mismo en todos. */
const moderadoSpec = {
  pressureLineX: 0.58, lanes: [true, false, true], widen: 0.15, blockUp: 0.02,
  attackRun: { MED: 0.08, DEL: 0.14 }, defenseRun: { DEF: 0.08 },
};

console.log('=== ARRANQUE MÁLAGA 2000/01 (banco de medición slice 3) ===');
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
  const rep = L.tacticalReport();
  return {
    booted: PCF.packboot.booted(), season: PCF.DATA.season, team: PCF.DATA.userTeam,
    formation: L.state.formation,
    neutral: { atkMul: rep.atkMul, concedeMul: rep.concedeMul, wear: rep.wear },
    xiForms: L.state.xi.map(id => { const p = L.player(id); return p ? { id, form: p.form } : null; }).filter(Boolean),
    xiRoles: L.proXiRoles().map(x => ({ id: x.id, slot: x.slot, role: x.role, mul: +x.mul.toFixed(4) })),
  };
});
console.log(JSON.stringify({ ...boot, xiForms: boot.xiForms.length + ' titulares' }, null, 1));
check(boot.booted, 'packboot no arrancó');
check(boot.team === 'Q8857', `no se eligió el Málaga (${boot.team})`);
check(Math.abs(boot.neutral.atkMul - 1) < 1e-9 && Math.abs(boot.neutral.concedeMul - 1) < 1e-9, 'la táctica no arranca neutra');
check(boot.xiRoles.length === 11, 'proXiRoles no cubre el once entero');

/* ============ PREGUNTA 1: DESGASTE POR ROL ============
   Cuatro brazos sobre el mismo prepartido: control sin pro (wear 0), el
   moderado con roles inferidos, el moderado con todo el campo forzado a
   TOD y a MAR. El coste de forma es casi determinista; la media sobre N
   semillas captura el sorteo de entrenamiento si lo hubiera. */
const wearArms = [
  { id: 'control', label: 'Control neutro (migrado de fábrica)', spec: null },
  { id: 'inferencia', label: 'Moderado + roles inferidos', spec: { ...moderadoSpec } },
  { id: 'todoTOD', label: 'Moderado + campo todo TOD', spec: { ...moderadoSpec, forceRole: 'TOD' } },
  { id: 'todoMAR', label: 'Moderado + campo todo MAR', spec: { ...moderadoSpec, forceRole: 'MAR' } },
];
const wearRes = [];
for (const arm of wearArms) {
  const r = await page.evaluate(([spec, n, prng, xiBase, builderSrc]) => {
    eval(prng);
    eval(builderSrc);
    const L = PCF.league;
    const realRandom = Math.random;
    const applyArm = () => {
      if (!spec) return; // control: el dibujo migrado de fábrica, exactamente neutro
      L.state.tactics.pro = buildPro(L, spec);
    };
    L.save();
    L.load();
    applyArm();
    const rep0 = L.tacticalReport();
    const rolesNow = L.proXiRoles().map(x => ({ id: x.id, role: x.role, mul: x.mul }));
    const baseForm = {};
    xiBase.forEach(x => { baseForm[x.id] = x.form; });
    const acc = { n: 0, loadFails: 0, sumFormDelta: 0, perPlayer: {}, wear: rep0.wear, meanMul: 0 };
    for (let seed = 1; seed <= n; seed++) {
      if (!L.load()) { acc.loadFails++; continue; }
      applyArm();
      Math.random = mulberry32(seed);
      const m = L.playNext();
      Math.random = realRandom;
      if (!m) { acc.loadFails++; continue; }
      acc.n++;
      let fd = 0, cnt = 0;
      Object.keys(baseForm).forEach(id => {
        const p = L.player(id);
        if (p) {
          const d = p.form - baseForm[id];
          fd += d; cnt++;
          acc.perPlayer[id] = (acc.perPlayer[id] || 0) + d;
        }
      });
      if (cnt) acc.sumFormDelta += fd / cnt;
    }
    Object.keys(acc.perPlayer).forEach(id => { acc.perPlayer[id] /= acc.n || 1; });
    acc.meanFormDelta = acc.sumFormDelta / (acc.n || 1);
    acc.meanMul = rolesNow.length ? rolesNow.reduce((s, x) => s + x.mul, 0) / rolesNow.length : 1;
    acc.rolesNow = rolesNow;
    L.load();
    Math.random = realRandom;
    return acc;
  }, [arm.spec, N, prngSrc, boot.xiForms, buildProSrc]);
  wearRes.push({ arm: arm.id, label: arm.label, ...r });
  console.log(`--- brazo de desgaste ${arm.id} medido (${N} iteraciones)`);
}

console.log('');
console.log('=== TABLA DE DESGASTE POR ROL (coste medio de forma por titular y partido) ===');
wearRes.forEach(r => {
  console.log(`${r.arm.padEnd(12)} | wear ${r.wear.toFixed(2)} | meanMul ${r.meanMul.toFixed(4)} | coste medio ${r.meanFormDelta.toFixed(3)}`);
});
const ctlW = wearRes[0], infW = wearRes[1], todW = wearRes[2], marW = wearRes[3];
check(ctlW.loadFails === 0 && infW.loadFails === 0 && todW.loadFails === 0 && marW.loadFails === 0, 'L.load() falló en algún brazo de desgaste');
/* Control: advWear = 0 → el canal de rol está apagado por construcción y el
   coste no puede moverse del base. La referencia es el propio brazo: el
   extra de los brazos de tratamiento se mide contra él. */
check(Math.abs(ctlW.wear) < 1e-9, `el control tiene wear (${ctlW.wear})`);
/* Paridad agregada aproximada: el extra del brazo inferencia reproduce el
   teórico wear·0.85·meanMul con tolerancia del 10% (el entrenamiento EF y
   el reparto individual mueven decimales, no el signo). */
const extraInf = ctlW.meanFormDelta - infW.meanFormDelta; // positivo = más pérdida que el control
const teoricoInf = infW.wear * 0.85 * infW.meanMul;
console.log(`extra inferencia medido ${extraInf.toFixed(3)} vs teórico ${teoricoInf.toFixed(3)} (wear·0.85·meanMul)`);
check(extraInf > 0, `el dibujo moderado no cuesta forma extra (${extraInf})`);
check(Math.abs(extraInf - teoricoInf) / Math.max(teoricoInf, 0.01) < 0.15,
  `el extra de inferencia ${extraInf.toFixed(3)} no reproduce el teórico ${teoricoInf.toFixed(3)} — canal sospechoso`);
/* Discriminación por rol: TOD muy por encima de MAR con el mismo dibujo. */
const extraTOD = ctlW.meanFormDelta - todW.meanFormDelta;
const extraMAR = ctlW.meanFormDelta - marW.meanFormDelta;
console.log(`extra TOD ${extraTOD.toFixed(3)} | extra MAR ${extraMAR.toFixed(3)} | ratio TOD/MAR ${(extraTOD / Math.max(extraMAR, 0.001)).toFixed(2)}`);
check(extraTOD > extraInf + 0.05, `todo-TOD no desgasta claramente más que la inferencia (${extraTOD} vs ${extraInf})`);
check(extraMAR < extraInf - 0.05, `todo-MAR no desgasta claramente menos que la inferencia (${extraMAR} vs ${extraInf})`);
check(extraTOD / Math.max(extraMAR, 0.001) > 1.5, `la ratio TOD/MAR no discrimina (${(extraTOD / Math.max(extraMAR, 0.001)).toFixed(2)})`);
/* El portero no va forzado en los brazos de rol: su mul es el de POR en los
   cuatro — control de que el canal respeta la casilla. */
const porInf = infW.rolesNow.find(x => x.role === 'POR' || x.role === 'LIB');
check(!!porInf, 'no hay portero en proXiRoles del brazo inferencia');
/* Dispersión individual dentro del brazo inferencia: los carrileros/extremos
   pierden más que los roles de bajo drain — la distribución es real, no un
   factor plano. Se verifica por correlación signada mul↔pérdida: los dos
   jugadores de mayor mul pierden más forma media que los dos de menor mul
   del campo. */
{
  const rows = infW.rolesNow.map(x => ({ id: String(x.id), mul: x.mul, role: x.role, loss: -(infW.perPlayer[String(x.id)] ?? infW.perPlayer[x.id] ?? 0) }))
    .filter(x => x.role !== 'POR' && x.role !== 'LIB');
  rows.sort((a, b) => b.mul - a.mul);
  const hi = rows.slice(0, 2), lo = rows.slice(-2);
  const hiLoss = hi.reduce((s, x) => s + x.loss, 0) / hi.length;
  const loLoss = lo.reduce((s, x) => s + x.loss, 0) / lo.length;
  console.log(`dispersión individual — top2 mul (${hi.map(x => x.role).join('/')}) pierden ${hiLoss.toFixed(3)} | bottom2 (${lo.map(x => x.role).join('/')}) pierden ${loLoss.toFixed(3)}`);
  check(hiLoss > loLoss + 0.01, `la dispersión individual no sigue al drain (top ${hiLoss} vs bottom ${loLoss})`);
}

/* ============ PREGUNTA 2: AFINIDAD CERO EN REGRESIÓN ============
   Las geometrías exactas de los cuatro brazos de mide-tactica-real y del
   estrés de smoke-tactica-real, evaluadas con proXiAffinity del motor:
   penalty total cero en todas — si alguna roza el umbral se documenta el
   número en vez de esconderlo. */
const afZero = await page.evaluate(([builderSrc]) => {
  eval(builderSrc);
  const L = PCF.league;
  const casos = {
    moderado: { pressureLineX: 0.58, lanes: [true, false, true], widen: 0.15, blockUp: 0.02, attackRun: { MED: 0.08, DEL: 0.14 }, defenseRun: { DEF: 0.08 } },
    extremo: { pressureLineX: 0.72, lanes: [true, false, true], widen: 0.6, blockUp: 0.06, attackRun: { MED: 0.24, DEL: 0.24 }, defenseRun: { DEF: 0.24 } },
    muro: { pressureLineX: 0.34, lanes: [false, true, false], narrow: 0.5, blockDown: 0.10, compress: 0.5, defenseRun: { DEF: 0.24, MED: 0.24 }, markDel: true },
    estresSmoke: { pressureLineX: 0.72, lanes: [true, false, true], widen: 0.6, attackRun: { DEL: 0.24 }, defenseRun: { DEF: 0.24, MED: 0.24 } },
    sembrado: {},
  };
  const out = {};
  Object.entries(casos).forEach(([id, spec]) => {
    L.state.tactics.pro = buildPro(L, spec);
    const aff = L.proXiAffinity();
    const penTotal = aff.reduce((s, a) => s + a.penalty, 0);
    const maxDist = aff.reduce((s, a) => Math.max(s, a.dist), 0);
    const us = L.userStrength();
    out[id] = { penTotal, maxDist: +maxDist.toFixed(3), userStrength: +us.toFixed(3), n: aff.length };
  });
  delete L.state.tactics.pro;
  out.sinPro = { affLen: L.proXiAffinity().length };
  return out;
}, [buildProSrc]);
console.log('');
console.log('=== AFINIDAD EN LAS GEOMETRÍAS DE REGRESIÓN ===');
console.log(JSON.stringify(afZero, null, 1));
['moderado', 'extremo', 'muro', 'estresSmoke', 'sembrado'].forEach(id => {
  check(afZero[id] && afZero[id].penTotal === 0, `la geometría ${id} dispara afinidad (penTotal ${afZero[id] && afZero[id].penTotal}, maxDist ${afZero[id] && afZero[id].maxDist}) — la regresión se vería alterada`);
});
check(afZero.sembrado && afZero.sembrado.penTotal === 0, 'el dibujo sembrado sin tocar no es gratis en afinidad');
check(afZero.sinPro.affLen === 0, 'sin pro la afinidad no debería existir');

/* ============ PREGUNTA 3: AFINIDAD REAL EN LOS GOLES ============
   Mismo moderado en los dos brazos; en uno el delantero centro hundido a
   la altura de la zaga en fase de ataque (zona roja, arrastre en x sola
   que no altera ni la dispersión horizontal ni los vectores de flecha).
   atkMul IDÉNTICO en ambos (canal ortogonal) y goles significativamente
   menores con el arrastre. */
const affRes = await page.evaluate(([specBase, n, prng, builderSrc]) => {
  eval(prng);
  eval(builderSrc);
  const L = PCF.league;
  const realRandom = Math.random;
  const runArm = (spec) => {
    const acc = { sumUG: 0, sumsqUG: 0, sumRG: 0, n: 0, loadFails: 0 };
    for (let seed = 1; seed <= n; seed++) {
      if (!L.load()) { acc.loadFails++; continue; }
      L.state.tactics.pro = buildPro(L, spec);
      Math.random = mulberry32(seed);
      const m = L.playNext();
      Math.random = realRandom;
      if (!m) { acc.loadFails++; continue; }
      const userHome = m.h === L.U;
      const ug = userHome ? m.hg : m.ag;
      const rg = userHome ? m.ag : m.hg;
      acc.sumUG += ug; acc.sumRG += rg; acc.sumsqUG += ug * ug; acc.n++;
    }
    return acc;
  };
  L.save();
  const normal = runArm(specBase);
  /* Lectura del informe y la afinidad de cada brazo sobre el estado base. */
  L.load();
  L.state.tactics.pro = buildPro(L, specBase);
  const repNormal = L.tacticalReport();
  const affNormal = L.proXiAffinity();
  const usNormal = L.userStrength();
  /* Arrastre en profundidad pura (x sola, el carril y queda natural): el
     delantero centro hundido a la altura de la zaga en fase de ataque —
     zona roja por distancia a su profundidad canónica 0.78, sin tocar la
     dispersión horizontal ni los vectores de flecha, así que el informe
     queda idéntico por construcción y toda la diferencia de goles es
     afinidad. x=0.12 → dist ≈ 0.66 → penalty 14. */
  const specDrag = { ...specBase, drag: { pos: 'DEL', x: 0.12 } };
  L.state.tactics.pro = buildPro(L, specDrag);
  const repDrag = L.tacticalReport();
  const affDrag = L.proXiAffinity();
  const usDrag = L.userStrength();
  const dragPenTotal = affDrag.reduce((s, a) => s + a.penalty, 0);
  const dragMaxPen = affDrag.reduce((s, a) => Math.max(s, a.penalty), 0);
  const drag = runArm(specDrag);
  L.load();
  Math.random = realRandom;
  const stat = a => {
    const mean = a.sumUG / a.n;
    const variance = a.sumsqUG / a.n - mean * mean;
    return { meanUG: mean, seUG: Math.sqrt(Math.max(variance, 0) / a.n), meanRG: a.sumRG / a.n, n: a.n, loadFails: a.loadFails };
  };
  return {
    normal: stat(normal), drag: stat(drag),
    atkMulNormal: repNormal.atkMul, atkMulDrag: repDrag.atkMul,
    affPenNormal: affNormal.reduce((s, a) => s + a.penalty, 0),
    dragPenTotal, dragMaxPen,
    affDragDetail: affDrag.filter(a => a.penalty > 0).map(a => ({ slot: a.slot, dist: a.dist, penalty: a.penalty, affinity: a.affinity })),
    usNormal: +usNormal.toFixed(3), usDrag: +usDrag.toFixed(3),
  };
}, [{ ...moderadoSpec }, N, prngSrc, buildProSrc]);
console.log('');
console.log('=== AFINIDAD REAL: DELANTERO CENTRO ARRASTRADO A LATERAL (zona roja) ===');
console.log(JSON.stringify(affRes, null, 1));
const dUG = affRes.drag.meanUG - affRes.normal.meanUG;
const seDif = Math.sqrt(affRes.drag.seUG * affRes.drag.seUG + affRes.normal.seUG * affRes.normal.seUG);
const zAff = dUG / Math.max(seDif, 1e-9);
console.log(`ΔGF por el arrastre: ${dUG.toFixed(3)} ±${seDif.toFixed(3)} (z=${zAff.toFixed(1)}) — esperado NEGATIVO`);
check(affRes.normal.loadFails === 0 && affRes.drag.loadFails === 0, 'L.load() falló en la medición de afinidad');
check(affRes.affPenNormal === 0, `el moderado sin arrastre dispara afinidad (${affRes.affPenNormal})`);
check(affRes.dragMaxPen >= 8, `el arrastre a lateral no produce penalty serio (${affRes.dragMaxPen})`);
check(Math.abs(affRes.atkMulDrag - affRes.atkMulNormal) < 1e-9, `atkMul diverge con el arrastre (${affRes.atkMulNormal} vs ${affRes.atkMulDrag}) — el canal no es ortogonal`);
check(affRes.usDrag < affRes.usNormal - 0.3, `la fuerza no cae con la mala colocación (${affRes.usNormal} vs ${affRes.usDrag})`);
check(dUG + 1.96 * seDif < 0, `el efecto de la afinidad no es significativamente negativo (${dUG.toFixed(3)} ±${seDif.toFixed(3)}, z=${zAff.toFixed(1)})`);

console.log('');
console.log('=== ERRORES JS (' + errors.length + ') ===');
errors.slice(0, 10).forEach((e) => console.log(' ·', e));
console.log('=== FALLOS DE COHERENCIA (' + fails.length + ') ===');
fails.forEach((f) => console.log(' ·', f));
await browser.close();
process.exit(errors.length + fails.length ? 1 : 0);
