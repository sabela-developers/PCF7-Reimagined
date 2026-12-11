/* Inventario quirúrgico del marcaje individual sin presión (TACTICA-COHESION §8.2).
   No propone ni implementa penalizaciones: mide en vivo el informe de dibujos
   puros de marcaje, su coste, sus actores y su interacción —si existe— con
   presión y bloque. La pregunta es si hay evidencia robusta de contradicción;
   si no la hay, el término se descarta documentado.
   Uso: node tools/_probe-marking-inventory.mjs [url] */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((c) => existsSync(c));
if (!executablePath) throw new Error('No Chrome/Edge');
const url = process.argv[2] || 'http://127.0.0.1:5194/';

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
const fails = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 180)); });
const check = (cond, msg) => { if (!cond) fails.push(msg); };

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
let club = page.locator('[data-ts="club:Q8857"]').first();
if (!(await club.count())) club = page.locator('.ts-club').first();
await club.click();
await page.waitForTimeout(450);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(7000);
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});

const raw = await page.evaluate(() => {
  const v2h = (vx, vy) => ({ x: 1 - vy / 100, y: vx / 100 });
  const cx = v => Math.max(0.03, Math.min(0.97, v));
  const cy = v => Math.max(0.05, Math.min(0.95, v));
  function buildPro(L, opts) {
    const fslots = PCF.DATA.formations[L.state.formation] || [];
    const atk = fslots.slice(0, 11).map(sl => { const h = v2h(sl.x, sl.y); return { x: cx(h.x), y: cy(h.y) }; });
    const def = atk.map((p, i) => i === 0 ? { x: 0.05, y: 0.5 } : { x: cx(Math.max(0.14, p.x * 0.63)), y: p.y });
    if (opts.blockUp) for (let i = 1; i < 11; i++) def[i].x = cx(def[i].x + opts.blockUp);
    if (opts.blockDown) for (let i = 1; i < 11; i++) def[i].x = cx(Math.max(0.14, def[i].x - opts.blockDown));
    const arrows = [];
    const groups = opts.markGroups || [];
    fslots.forEach((sl, i) => {
      if (i === 0) return;
      if (groups.includes(sl.pos) || groups.includes('ALL')) arrows.push({ slot: i, type: 'arrow_mark', opp: Math.max(0, Math.min(10, i)) });
    });
    const mkSlot = () => ({
      formation: L.state.formation,
      attackPos: atk.map(p => ({ ...p })), defensePos: def.map(p => ({ ...p })),
      pressureLineX: opts.pressureLineX != null ? opts.pressureLineX : 0.48,
      attackLanes: [true, true, true],
      arrows: arrows.map(a => ({ ...a })),
    });
    const s0 = mkSlot();
    return { v: 1, activeSlot: 0, roles: {}, slots: [s0, mkSlot(), mkSlot()], formSig: L.state.formation };
  }

  const coverage = [
    { id: 'sin_marcaje', groups: [] },
    { id: 'marca_DEF', groups: ['DEF'] },
    { id: 'marca_MED', groups: ['MED'] },
    { id: 'marca_DEFMED', groups: ['DEF', 'MED'] },
    { id: 'marca_TODO', groups: ['ALL'] },
  ];
  const scenarios = coverage.map(c => ({ id: 'cobertura_' + c.id, spec: { markGroups: c.groups }, coverage: c.id }));
  const press = [
    ['baja', 0.24],
    ['neutra', 0.48],
    ['alta', 0.72],
  ];
  const block = [
    ['bajo', { blockDown: 0.12 }],
    ['neutro', {}],
    ['alto', { blockUp: 0.12 }],
  ];
  press.forEach(([pn, px]) => block.forEach(([bn, bs]) => {
    const base = { pressureLineX: px, ...bs };
    scenarios.push({ id: `grid_${pn}_${bn}_sin`, spec: { ...base, markGroups: [] }, grid: `${pn}/${bn}`, marked: false });
    scenarios.push({ id: `grid_${pn}_${bn}_marcaDM`, spec: { ...base, markGroups: ['DEF', 'MED'] }, grid: `${pn}/${bn}`, marked: true });
  }));

  const L = PCF.league;
  const rows = {};
  scenarios.forEach(({ id, spec, coverage, grid, marked }) => {
    L.save(); L.load();
    L.state.tactics.pro = buildPro(L, spec);
    const r = L.tacticalReport();
    const av = L.proAdvancedView();
    /* markLoad no viaja en el informe público; se reconstruye aquí con la
       misma fórmula de tacticalReport para no tocar el motor por una sonda. */
    const slots = PCF.DATA.formations[L.state.formation] || [];
    let sumW = 0, load = 0;
    slots.slice(0, 11).forEach((sl, i) => {
      if (!sl || sl.pos === 'POR') return;
      const w = sl.pos === 'DEL' ? 1.05 : sl.pos === 'MED' ? 1 : 0.85;
      sumW += w;
      const autoMk = sl.pos === 'DEL' ? 0 : 1;
      const mk = av.marking[i] != null ? Number(av.marking[i]) : autoMk;
      const markValue = [0, 0.5, 1][mk] ?? 0.5;
      const markNeutral = autoMk === 0 ? 0 : 0.5;
      load += Math.max(0, markValue - markNeutral) * w;
    });
    const markLoad = load / (sumW || 1);
    const actors = (((r._influence || {}).defenseActors || {}).marking || []).map(a => {
      const p = L.player(a.id);
      return { slot: a.slot, id: a.id, name: p ? p.short : a.id, weight: a.weight };
    });
    rows[id] = {
      coverage, grid, marked,
      cohesion: r.cohesion, exec: r.exec, atkMul: r.atkMul, concedeMul: r.concedeMul,
      wear: r.wear, chaos: r.chaos, runLoad: r.runLoad,
      marking: r.marking, markLoad, pressing: r.pressing,
      pressBlock: r.pressBlock, geomPenalty: r.geomPenalty,
      pressNorm: av.pressNorm, blockDev: av.blockDev,
      actorCount: actors.length, actorSlots: actors.map(a => a.slot), actors,
    };
  });
  L.load();
  return { formation: L.state.formation, rows };
});

check(raw.formation === '4-4-2 Rombo', `formación inesperada del banco (${raw.formation})`);
check(raw.rows.cobertura_sin_marcaje && Math.abs(raw.rows.cobertura_sin_marcaje.atkMul - 1) < 1e-9
  && Math.abs(raw.rows.cobertura_sin_marcaje.concedeMul - 1) < 1e-9,
  'el control del inventario de marcaje no es neutro bit a bit');
Object.entries(raw.rows).filter(([id]) => id.startsWith('cobertura_')).forEach(([id, r]) => {
  check(Math.abs(r.wear - r.markLoad * 0.45) < 1e-9,
    `${id}: la reconstrucción de markLoad no cuadra con wear (${r.markLoad} vs ${r.wear})`);
  check(Math.abs(r.chaos) < 1e-9 && Math.abs(r.runLoad) < 1e-9,
    `${id}: el marcaje puro genera caos/carga de carrera imposible`);
});

console.log('=== INVENTARIO DE marcaje INDIVIDUAL — cobertura en geometría neutra ===');
console.log('formación base:', raw.formation);
console.log('dibujo           | actores | slots      | marking | markLoad | chaos | atkMul | concede | wear | coh/ejec');
['sin_marcaje', 'marca_DEF', 'marca_MED', 'marca_DEFMED', 'marca_TODO'].forEach(cid => {
  const r = raw.rows['cobertura_' + cid];
  console.log(
    cid.padEnd(16) + ' | ' + String(r.actorCount).padStart(7) + ' | ' +
    JSON.stringify(r.actorSlots).padEnd(10) + ' | ' +
    r.marking.toFixed(4).padStart(7) + ' | ' + r.markLoad.toFixed(4).padStart(8) + ' | ' +
    r.chaos.toFixed(4) + ' | ' + r.atkMul.toFixed(4) + ' | ' + r.concedeMul.toFixed(4) + ' | ' +
    r.wear.toFixed(2) + ' | ' + r.cohesion + '/' + r.exec.toFixed(2)
  );
});

console.log('\n=== CRUCE presión × bloque — pareado sin/con marcaje DEF+MED ===');
console.log('presión/bloque    | sin marca: atk/con/wear/coh | marca DM: marking/mload atk/con/wear/coh | Δatk | Δconcede | Δwear | lectura geométrica');
const gridIds = Object.keys(raw.rows).filter(k => k.startsWith('grid_') && k.endsWith('_sin')).map(k => k.slice(5, -4));
gridIds.sort();
gridIds.forEach(g => {
  const a = raw.rows[`grid_${g}_sin`];
  const b = raw.rows[`grid_${g}_marcaDM`];
  const pair = (r) => `${r.atkMul.toFixed(4)}/${r.concedeMul.toFixed(4)}/${r.wear.toFixed(2)}/${r.cohesion}`;
  console.log(
    g.padEnd(17) + ' | ' + pair(a).padEnd(27) + ' | ' +
    `${b.marking.toFixed(3)}/${b.markLoad.toFixed(3)} `.padEnd(17) + pair(b).padEnd(27) + ' | ' +
    (b.atkMul - a.atkMul).toFixed(4) + ' | ' + (b.concedeMul - a.concedeMul).toFixed(4) + ' | ' +
    (b.wear - a.wear).toFixed(2) + ' | ' +
    `pn ${a.pressNorm.toFixed(2)} bd ${a.blockDev.toFixed(2)} pb ${a.pressBlock.toFixed(2)} pen ${a.geomPenalty.toFixed(1)}`
  );
});

const pairs = {};
gridIds.forEach(g => {
  const a = raw.rows[`grid_${g}_sin`];
  const b = raw.rows[`grid_${g}_marcaDM`];
  pairs[g] = {
    sin: a, marcaDEFMED: b,
    delta: {
      atkMul: b.atkMul - a.atkMul,
      concedeMul: b.concedeMul - a.concedeMul,
      wear: b.wear - a.wear,
      cohesion: b.cohesion - a.cohesion,
    },
  };
});
mkdirSync('artifacts/tactica', { recursive: true });
const outPath = 'artifacts/tactica/marking-inventory.json';
writeFileSync(outPath, JSON.stringify({ generatedAt: new Date().toISOString(), url, formation: raw.formation, rows: raw.rows, pairs }, null, 2));
console.log('\nartefacto JSON:', outPath);

console.log('\n=== ERRORES JS (' + errors.length + ') ===');
errors.slice(0, 10).forEach((e) => console.log(' ·', e));
console.log('=== FALLOS DE SANIDAD (' + fails.length + ') ===');
fails.forEach((f) => console.log(' ·', f));
await browser.close();
process.exit(errors.length + fails.length ? 1 : 0);
