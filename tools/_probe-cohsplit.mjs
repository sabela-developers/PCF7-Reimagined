/* Sonda de inventario/verificación para la COHESIÓN REAL: descomposición
   exacta término a término de atkMul/concedeMul en los cuatro brazos del
   banco (misma cirugía pro que mide-tactica-real), sin tocar el motor.
   Usa proAdvancedView + tacticalReport exportados y reproduce la aritmética
   final de agregación —beneficio escalado por exec(cohesion), coste intacto—
   para separar beneficio/coste por término. Sale en error si la
   reconstrucción no reproduce los multiplicadores del informe. */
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
page.on('pageerror', (err) => console.log('PAGEERROR: ' + err.message));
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
  });
  const mkSlot = () => ({
    formation: L.state.formation,
    attackPos: atk.map(p => ({ ...p })), defensePos: def.map(p => ({ ...p })),
    pressureLineX: opts.pressureLineX != null ? opts.pressureLineX : 0.48,
    attackLanes: opts.lanes ? opts.lanes.slice() : [true, true, true],
    arrows: arrows.map(a => ({ ...a })),
  });
  const s0 = mkSlot();
  return { v: 1, activeSlot: 0, roles: {}, slots: [s0, mkSlot(), mkSlot()], formSig: L.state.formation };
}`;

const arms = [
  { id: 'control', spec: null },
  { id: 'moderado', spec: { pressureLineX: 0.58, lanes: [true, false, true], widen: 0.15, blockUp: 0.02, attackRun: { MED: 0.08, DEL: 0.14 }, defenseRun: { DEF: 0.08 } } },
  { id: 'extremo', spec: { pressureLineX: 0.72, lanes: [true, false, true], widen: 0.6, blockUp: 0.06, attackRun: { MED: 0.24, DEL: 0.24 }, defenseRun: { DEF: 0.24 } } },
  { id: 'muro', spec: { pressureLineX: 0.34, lanes: [false, true, false], narrow: 0.5, blockDown: 0.10, compress: 0.5, defenseRun: { DEF: 0.24, MED: 0.24 }, markDel: true } },
];

const out = await page.evaluate(([brazos, builderSrc]) => {
  eval(builderSrc);
  const L = PCF.league;
  const res = {};
  brazos.forEach(({ id, spec }) => {
    L.save(); L.load();
    if (spec) L.state.tactics.pro = buildPro(L, spec);
    const av = L.proAdvancedView();
    const r = L.tacticalReport();
    const widthFocus = av.focus === 2 ? av.width * 0.018 : av.focus === 1 ? av.width * 0.008 : -av.width * 0.008;
    const atkTerms = {
      line: av.line * 0.017,
      compact: av.compact * 0.010,
      widthFocus,
      attackRuns: r.attackRuns * 0.110,
      pressing: r.pressing * 0.018,
      defenseRuns: -r.defenseRuns * 0.018,
      marking: -r.marking * 0.025,
      chaos: -r.chaos * 0.050,
    };
    const conTerms = {
      line: av.line * 0.018,
      compact: av.compact * 0.015,
      width: av.width * 0.006,
      attackRuns: r.attackRuns * 0.032,
      defenseRuns: -r.defenseRuns * 0.085,
      pressing: -r.pressing * 0.065,
      marking: -r.marking * 0.060,
      chaos: r.chaos * 0.045,
    };
    const split = terms => {
      let pos = 0, neg = 0;
      Object.entries(terms).forEach(([k, v]) => { if (v > 0) pos += v; else neg += v; });
      return { pos, neg, sum: pos + neg };
    };
    /* En atkMul el beneficio del usuario son los términos positivos; en
       concedeMul el beneficio son los NEGATIVOS (encajar menos). */
    const atkS = split(atkTerms);
    const atkPos = atkS.pos, atkNeg = atkS.neg;
    let conPos = 0, conNeg = 0;
    Object.values(conTerms).forEach(v => { if (v < 0) conPos += v; else conNeg += v; });
    const exec = r.exec != null ? r.exec : 1;
    const recon1 = 1 + atkPos * exec + atkNeg;
    const recon2 = 1 + conPos * exec + conNeg;
    res[id] = {
      cohesion: r.cohesion, exec, chaos: r.chaos, runLoad: r.runLoad,
      atkMul: r.atkMul, concedeMul: r.concedeMul,
      reconAtk: recon1, reconCon: recon2,
      clampAtk: Math.max(0.86, Math.min(1.15, recon1)),
      clampCon: Math.max(0.84, Math.min(1.18, recon2)),
      atkTerms, conTerms,
      atkPos, atkNeg, conPos, conNeg,
      av: { width: av.width, line: av.line, compact: av.compact, focus: av.focus },
      /* Contraste contrafactual a varios pisos: la implementación real es
         floor 0.70; el resto es solo lectura de sensibilidad del diseño. */
      sim: [0.55, 0.60, 0.65, 0.70, 0.75, 0.80].map(floor => {
        const ex = floor + (1 - floor) * (r.cohesion - 55) / 45;
        const atkN = 1 + atkPos * ex + atkNeg;
        const conN = 1 + conPos * ex + conNeg;
        return {
          floor, exec: +ex.toFixed(4),
          atkMul: +Math.max(0.86, Math.min(1.15, atkN)).toFixed(4),
          concedeMul: +Math.max(0.84, Math.min(1.18, conN)).toFixed(4),
          atkRaw: +atkN.toFixed(4), conRaw: +conN.toFixed(4),
        };
      }),
    };
  });
  L.load();
  return res;
}, [arms, buildProSrc]);
console.log(JSON.stringify(out, null, 1));
const bad = [];
Object.entries(out).forEach(([id, r]) => {
  const ca = Math.max(0.86, Math.min(1.15, r.reconAtk));
  const cc = Math.max(0.84, Math.min(1.18, r.reconCon));
  if (Math.abs(ca - r.atkMul) > 1e-9) bad.push(`${id}: atkMul ${r.atkMul} vs reconstrucción ${ca}`);
  if (Math.abs(cc - r.concedeMul) > 1e-9) bad.push(`${id}: concedeMul ${r.concedeMul} vs reconstrucción ${cc}`);
});
if (bad.length) {
  console.error('FALLOS DE RECONSTRUCCIÓN:\n' + bad.join('\n'));
  process.exitCode = 1;
}
await browser.close();
