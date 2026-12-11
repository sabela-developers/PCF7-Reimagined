/* Sonda de inventario y verificación de la COHESIÓN GEOMÉTRICA
   (TACTICA-COHESION §5-§6): mide en vivo pressNorm, blockDev, width/focus
   y cruces de flechas sobre el banco y sobre dibujos quirúrgicos aislados.
   Tras la implementación valida las predicciones exactas del diseño §6.3:
   los cuatro brazos históricos no pagan nada y el desacople presión/bloque
   baja la cohesión sin tocar los coeficientes del informe. */
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';
const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((c) => existsSync(c));
const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
await page.goto('http://127.0.0.1:5194/', { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(900);
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(800);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(1800);
const ypanel = page.locator('[data-ts="ypanel"]').first();
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(500); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(800); }
let club = page.locator('[data-ts="club:Q8857"]').first();
if (!(await club.count())) club = page.locator('.ts-club').first();
await club.click();
await page.waitForTimeout(450);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(7000);
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});

const scenarios = [
  { id: 'control', spec: null },
  { id: 'moderado', spec: { pressureLineX: 0.58, lanes: [true, false, true], widen: 0.15, blockUp: 0.02, attackRun: { MED: 0.08, DEL: 0.14 }, defenseRun: { DEF: 0.08 } } },
  { id: 'extremo', spec: { pressureLineX: 0.72, lanes: [true, false, true], widen: 0.6, blockUp: 0.06, attackRun: { MED: 0.24, DEL: 0.24 }, defenseRun: { DEF: 0.24 } } },
  { id: 'muro', spec: { pressureLineX: 0.34, lanes: [false, true, false], narrow: 0.5, blockDown: 0.10, compress: 0.5, defenseRun: { DEF: 0.24, MED: 0.24 }, markDel: true } },
  { id: 'pb_exploit_fuerte', spec: { pressureLineX: 0.72, blockDown: 0.12 } },
  { id: 'pb_exploit_moderado', spec: { pressureLineX: 0.60, blockDown: 0.04 } },
  { id: 'pb_coherente_alto', spec: { pressureLineX: 0.72, blockUp: 0.12 } },
  { id: 'pb_inverso_bajo_alto', spec: { pressureLineX: 0.24, blockUp: 0.12 } },
  { id: 'presion_sola_alta', spec: { pressureLineX: 0.72 } },
  { id: 'bloque_solo_hundido', spec: { blockDown: 0.12 } },
  { id: 'bandas_estrecho', spec: { lanes: [true, false, true], narrow: 0.5 } },
  { id: 'bandas_abierto', spec: { lanes: [true, false, true], widen: 0.5 } },
  { id: 'centro_amplio', spec: { lanes: [false, true, false], widen: 0.5 } },
  { id: 'centro_estrecho', spec: { lanes: [false, true, false], narrow: 0.5 } },
  { id: 'mixto_estrecho', spec: { lanes: [true, true, true], narrow: 0.5 } },
  { id: 'mixto_amplio', spec: { lanes: [true, true, true], widen: 0.5 } },
  { id: 'rotacion_canonica', spec: { rotation442: true } },
];

const raw = await page.evaluate((lista) => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const v2h = (vx, vy) => ({ x: 1 - vy / 100, y: vx / 100 });
  const cx = v => Math.max(0.03, Math.min(0.97, v));
  const cy = v => Math.max(0.05, Math.min(0.95, v));
  const mean = a => a.reduce((s, v) => s + v, 0) / (a.length || 1);
  function buildPro(L, opts) {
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
    });
    if (opts.rotation442) {
      /* Rotación canónica de manual en el 4-4-2 Rombo: el mediapunta se
         suma a la espalda del nueve y el delantero cae a recibir. Es fútbol
         coherente y aun así sus trayectorias literales se cruzan — prueba de
         que un detector de cruces no basta para juzgar la cohesión. */
      arrows.length = 0;
      arrows.push({ slot: 8, type: 'arrow_run', toX: 0.82, toY: 0.30 });
      arrows.push({ slot: 9, type: 'arrow_run', toX: 0.58, toY: 0.48 });
    }
    const mkSlot = () => ({
      formation: L.state.formation,
      attackPos: atk.map(p => ({ ...p })), defensePos: def.map(p => ({ ...p })),
      pressureLineX: opts.pressureLineX != null ? opts.pressureLineX : 0.48,
      attackLanes: opts.lanes ? opts.lanes.slice() : [true, true, true],
      arrows: arrows.map(a => ({ ...a })),
    });
    const s0 = mkSlot();
    return { v: 1, activeSlot: 0, roles: {}, slots: [s0, mkSlot(), mkSlot()], formSig: L.state.formation };
  }

  function independentGeom(L, ps) {
    const formName = (typeof ps.formation === 'string' && PCF.DATA.formations[ps.formation]) ? ps.formation : L.state.formation;
    const fslots = PCF.DATA.formations[formName] || [];
    const refAtk = fslots.slice(0, 11).map(sl => { const h = v2h(sl.x, sl.y); return { x: cx(h.x), y: cy(h.y) }; });
    const refDef = refAtk.map((p, i) => i === 0 ? { x: 0.05, y: 0.5 } : { x: cx(Math.max(0.14, p.x * 0.63)), y: p.y });
    const outDef = ps.defensePos.slice(1, 11);
    const outDefRef = refDef.slice(1, 11);
    const px = clamp(Number(ps.pressureLineX) || 0.48, 0.24, 0.72);
    const pressNorm = clamp((px - 0.48) / 0.24, -1, 1);
    const blockDev = (mean(outDef.map(p => p.x)) - mean(outDefRef.map(p => p.x))) / 0.08;
    return { pressNorm, blockDev, lineRaw: blockDev + pressNorm };
  }

  function segCross(a, b, c, d) {
    const orient = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
    const o1 = orient(a, b, c), o2 = orient(a, b, d), o3 = orient(c, d, a), o4 = orient(c, d, b);
    return (o1 * o2 < 0) && (o3 * o4 < 0);
  }
  function crosses(ps) {
    const seg = [];
    (ps.arrows || []).forEach(a => {
      if (!a || a.type === 'arrow_mark' || typeof a.slot !== 'number') return;
      const src = a.type === 'arrow_back' ? ps.defensePos[a.slot] : ps.attackPos[a.slot];
      if (!src) return;
      seg.push({ slot: a.slot, a: { x: src.x, y: src.y }, b: { x: Number(a.toX) || 0, y: Number(a.toY) || 0 } });
    });
    const pairs = [];
    for (let i = 0; i < seg.length; i++) for (let j = i + 1; j < seg.length; j++) {
      if (seg[i].slot === seg[j].slot) continue;
      if (segCross(seg[i].a, seg[i].b, seg[j].a, seg[j].b)) pairs.push([seg[i].slot, seg[j].slot]);
    }
    return pairs;
  }

  const L = PCF.league;
  const res = { formation: L.state.formation, rows: {} };
  lista.forEach(({ id, spec }) => {
    L.save(); L.load();
    if (spec) L.state.tactics.pro = buildPro(L, spec);
    const ps = L.state.tactics.pro.slots[L.state.tactics.pro.activeSlot || 0];
    const av = L.proAdvancedView();
    const r = L.tacticalReport();
    const geom = independentGeom(L, ps);
    const crossPairs = crosses(ps);
    res.rows[id] = {
      cohesion: r.cohesion, exec: r.exec, atkMul: r.atkMul, concedeMul: r.concedeMul,
      pressBlock: r.pressBlock, geomPenalty: r.geomPenalty,
      chaos: r.chaos, runLoad: r.runLoad, wear: r.wear,
      geom: {
        pressNorm: geom.pressNorm, blockDev: geom.blockDev, lineRaw: geom.lineRaw,
        avPressNorm: av.pressNorm, avBlockDev: av.blockDev,
        diffPress: Math.abs(geom.pressNorm - av.pressNorm), diffBlock: Math.abs(geom.blockDev - av.blockDev),
        lineView: av.line, width: av.width, focus: av.focus,
      },
      crossCount: crossPairs.length, crossPairs,
    };
  });
  L.load();
  return res;
}, scenarios);

const fails = [];
const near = (a, b, tol = 0.0003) => Math.abs(a - b) <= tol;
const expect = {
  control: { cohesion: 100, pressBlock: 0, geomPenalty: 0, atkMul: 1, concedeMul: 1 },
  moderado: { cohesion: 95, pressBlock: 0, geomPenalty: 0, atkMul: 1.0612, concedeMul: 0.9941 },
  extremo: { cohesion: 70, pressBlock: 0, geomPenalty: 0, atkMul: 1.0941, concedeMul: 1.0048 },
  muro: { cohesion: 82, pressBlock: 0, geomPenalty: 0, atkMul: 0.9418, concedeMul: 0.9125 },
  pb_exploit_fuerte: { cohesion: 70, pressBlock: 1, geomPenalty: 30, atkMul: 1.0013, concedeMul: 0.9387 },
  pb_exploit_moderado: { cohesion: 90, pressBlock: 0.346, geomPenalty: 10.38, atkMul: 1.0070, concedeMul: 0.9711 },
  pb_coherente_alto: { cohesion: 100, pressBlock: 0, geomPenalty: 0, atkMul: 1.0504, concedeMul: 0.9766 },
  pb_inverso_bajo_alto: { cohesion: 70, pressBlock: 1, geomPenalty: 30, atkMul: 0.9986, concedeMul: 1.0387 },
  presion_sola_alta: { cohesion: 100, pressBlock: 0, geomPenalty: 0, atkMul: 1.0334, concedeMul: 0.9586 },
  bloque_solo_hundido: { cohesion: 100, pressBlock: 0, geomPenalty: 0, atkMul: 0.9712, concedeMul: 0.9647 },
};

console.log('formación base:', raw.formation);
console.log('id | coh | pressBlock/pen | atk/concede | pressNorm | blockDev | lineRaw/view | width/focus | cruces');
Object.entries(raw.rows).forEach(([id, r]) => {
  console.log([
    id.padEnd(22),
    String(r.cohesion).padStart(3),
    `${(+r.pressBlock).toFixed(3)}/${(+r.geomPenalty).toFixed(2)}`.padEnd(13),
    `${r.atkMul.toFixed(4)}/${r.concedeMul.toFixed(4)}`.padEnd(15),
    r.geom.pressNorm.toFixed(3).padStart(6),
    r.geom.blockDev.toFixed(3).padStart(6),
    `${r.geom.lineRaw.toFixed(3)}/${r.geom.lineView.toFixed(3)}`.padEnd(13),
    `${r.geom.width.toFixed(3)}/${r.geom.focus}`.padEnd(12),
    `${r.crossCount}${r.crossCount ? ' ' + JSON.stringify(r.crossPairs) : ''}`,
  ].join(' | '));
});

Object.entries(expect).forEach(([id, x]) => {
  const r = raw.rows[id];
  if (!r) { fails.push(`falta el escenario ${id}`); return; }
  if (r.cohesion !== x.cohesion) fails.push(`${id}: cohesión ${r.cohesion}, esperada ${x.cohesion}`);
  if (!near(r.pressBlock, x.pressBlock, x.pressBlock === 0 ? 1e-9 : 0.001)) fails.push(`${id}: pressBlock ${r.pressBlock}, esperado ${x.pressBlock}`);
  if (!near(r.geomPenalty, x.geomPenalty, x.geomPenalty === 0 ? 1e-9 : 0.02)) fails.push(`${id}: geomPenalty ${r.geomPenalty}, esperada ${x.geomPenalty}`);
  if (!near(r.atkMul, x.atkMul)) fails.push(`${id}: atkMul ${r.atkMul}, esperado ${x.atkMul}`);
  if (!near(r.concedeMul, x.concedeMul)) fails.push(`${id}: concedeMul ${r.concedeMul}, esperado ${x.concedeMul}`);
});
Object.entries(raw.rows).forEach(([id, r]) => {
  if (r.geom.diffPress > 1e-9 || r.geom.diffBlock > 1e-9) {
    fails.push(`${id}: la vista pro difiere de la geometría independiente (${r.geom.diffPress}/${r.geom.diffBlock})`);
  }
});
if (!raw.rows.rotacion_canonica || raw.rows.rotacion_canonica.crossCount !== 1) {
  fails.push('la rotación canónica ya no produce el cruce literal documentado');
}
if (!raw.rows.bandas_estrecho || !(raw.rows.bandas_estrecho.geom.width < 0 && raw.rows.bandas_estrecho.geom.focus === 2)) {
  fails.push('el inventario bandas/estrecho no reproduce la contradicción documentada');
}

console.log('\n=== ERRORES JS (' + errors.length + ') ===');
errors.slice(0, 10).forEach((e) => console.log(' ·', e));
console.log('=== FALLOS DE VERIFICACIÓN GEOMÉTRICA (' + fails.length + ') ===');
fails.forEach((f) => console.log(' ·', f));
await browser.close();
process.exit(errors.length + fails.length ? 1 : 0);
