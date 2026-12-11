/* Medición end-to-end c2 de TÁCTICA: el efecto REAL del dibujo en el
   partido, sin amplificar nada. Mismo prepartido (Málaga 2000/01, J1 en
   casa contra el Real Zaragoza) medido por cirugía save/load en tres
   brazos: control neutro, moderado realista y extremo de estrés.
   N partidos por brazo con las mismas series de semillas — Monte Carlo
   de distribuciones (el pareado es aproximado: el consumo de azar
   diverge entre brazos, documentado en TACTICA-PARIDAD.md §6).
   Falla SOLO si la medición es incoherente; que el efecto sea pequeño
   es el dato buscado, nunca un fallo.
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

/* Los tres brazos. El moderado es un dibujo de sentido común (no
   optimizado): bandas con amplitud moderada, presión selectiva, solo
   medios y delanteros desmarcan, defensas y medios repliegan, marcaje
   zonal sin tocar. El extremo es el de c1 para comparabilidad. */
const arms = [
  { id: 'control', label: 'Control neutro', spec: null },
  {
    id: 'moderado', label: 'Moderado realista',
    spec: {
      adv: { width: 1, line: 1, compact: 0, focus: 2, lanes: [true, false, true], ball: { POR: 0, DEF: 1, MED: 2, DEL: 2 } },
      attackDy: { DEF: 0, MED: -8, DEL: -14 },
      defenseDy: { DEF: 8, MED: 8, DEL: 0 },
      marking: null,
    },
  },
  {
    id: 'extremo', label: 'Extremo de estrés (c1)',
    spec: {
      adv: { width: 2, line: 1, compact: 1, focus: 2, lanes: [true, false, true], ball: { POR: 0, DEF: 3, MED: 3, DEL: 3 } },
      attackDy: { DEF: -24, MED: -24, DEL: -24 },
      defenseDy: { DEF: 24, MED: 24, DEL: 0 },
      marking: 2,
    },
  },
  {
    id: 'muro', label: 'Muro defensivo total',
    spec: {
      adv: { width: -2, line: -2, compact: -2, focus: 0, lanes: [false, true, false], ball: { POR: 0, DEF: 3, MED: 3, DEL: 3 } },
      attackDy: { DEF: 0, MED: 0, DEL: 0 },
      defenseDy: { DEF: 24, MED: 24, DEL: 24 },
      marking: 2,
    },
  },
];

console.log('=== ARRANQUE MÁLAGA 2000/01 (banco de medición c2) ===');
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

/* Snapshot único con la táctica neutra. Cada iteración restaura y aplica
   el dibujo del brazo en memoria; playNext nunca graba, el snapshot vive
   en la clave del save durante toda la medición. */
const resultados = [];
for (const arm of arms) {
  const t0 = Date.now();
  const r = await page.evaluate(([spec, n, prng, xiBase]) => {
    eval(prng);
    const L = PCF.league;
    const realRandom = Math.random;
    const applyArm = () => {
      if (!spec) return;
      const av = L.advanced();
      Object.assign(av, { width: spec.adv.width, line: spec.adv.line, compact: spec.adv.compact, focus: spec.adv.focus });
      av.lanes = spec.adv.lanes.slice();
      av.ball = { ...spec.adv.ball };
      const slots = PCF.DATA.formations[L.state.formation] || [];
      slots.forEach((sl, i) => {
        if (sl.pos === 'POR') return;
        const ady = spec.attackDy[sl.pos] || 0;
        if (ady) L.setAdvRun('attack', i, sl.x, sl.y + ady);
        const ddy = spec.defenseDy[sl.pos] || 0;
        if (ddy) L.setAdvRun('defense', i, sl.x, sl.y + ddy);
        if (spec.marking != null) L.setAdvMark(i, spec.marking);
      });
    };
    /* El informe del brazo es determinista: una lectura tras aplicar el
       dibujo sobre el estado base recién restaurado. */
    L.save();
    L.load();
    applyArm();
    const rep0 = L.tacticalReport();
    const informe = { atkMul: rep0.atkMul, concedeMul: rep0.concedeMul, wear: rep0.wear, cohesion: rep0.cohesion };
    const baseForm = {};
    xiBase.forEach(x => { baseForm[x.id] = x.form; });
    const acc = {
      n, loadFails: 0,
      sumUG: 0, sumRG: 0, sumsqUG: 0, sumsqRG: 0,
      histUG: [0, 0, 0, 0, 0, 0, 0], histRG: [0, 0, 0, 0, 0, 0, 0],
      firmaOf: 0, firmaDef: 0, ambas: 0, golesTacticos: 0, paradas: 0,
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
  }, [arm.spec, N, prngSrc, boot.xiForms]);
  const ms = Date.now() - t0;
  resultados.push({ arm: arm.id, label: arm.label, ...r, ms });
  console.log(`--- brazo ${arm.id} medido (${N} partidos, ${ms} ms de cómputo)`);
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
  };
};
const ctl = stat(resultados[0]);
console.log('');
console.log('=== TABLA c2 — EFECTO REAL DEL DIBUJO (Málaga-Zaragoza, J1, N=' + N + ' por brazo) ===');
console.log('brazo      | atkMul | concede | wear | cohes | GF/p ±se    | GC/p ±se    | difG   | firmaOf | firmaDef | forma/p | lesión/p | V-E-D');
resultados.forEach((r) => {
  const s = stat(r);
  const f = (x, d = 3) => x.toFixed(d);
  console.log(
    r.arm.padEnd(10) + ' | ' +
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
console.log('=== DIFERENCIAS CONTRA CONTROL (con error estándar de la diferencia) ===');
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
    firmaOf: (100 * s.fOf).toFixed(1) + '%', firmaDef: (100 * s.fDef).toFixed(1) + '%',
    histUG_control: resultados[0].histUG, histUG_brazo: r.histUG,
  };
  detalles.push({ r, s, dUG, seDifUG, dRG, seDifRG, ratio });
  console.log(`--- ${r.arm} ---`);
  console.log(JSON.stringify(row, null, 1));
}

/* Coherencia — solo lo incoherente es fallo; el efecto pequeño no lo es. */
resultados.forEach((r) => check(r.loadFails === 0, `${r.arm}: L.load() falló ${r.loadFails} veces`));
const ext = resultados.find(r => r.arm === 'extremo');
const mod = resultados.find(r => r.arm === 'moderado');
check(ext.informe.atkMul > 1.04, `extremo con atkMul neutro (${ext.informe.atkMul})`);
check(ext.informe.concedeMul < 1, `extremo con concedeMul neutro (${ext.informe.concedeMul})`);
check(ext.informe.wear > 1.2, `extremo con wear nulo (${ext.informe.wear})`);
check(mod.informe.atkMul > 1.005, `moderado con atkMul neutro (${mod.informe.atkMul})`);
check(mod.informe.wear < ext.informe.wear, 'el moderado desgasta tanto como el extremo: los brazos no discriminan');
const mur = resultados.find(r => r.arm === 'muro');
check(mur.informe.concedeMul < 0.92, `muro sin efecto defensivo claro (${mur.informe.concedeMul})`);
check(mur.informe.atkMul < 1, `muro sin coste ofensivo (${mur.informe.atkMul})`);
detalles.forEach(({ r, dUG, seDifUG, dRG, seDifRG, ratio }) => {
  /* Signo del efecto: solo se exige cuando el multiplicador se separa de
     1 con claridad, y solo falla si el IC95 entero cae al lado contrario. */
  if (r.informe.atkMul > 1.01) check(dUG + 1.96 * seDifUG > 0,
    `${r.arm}: el efecto ofensivo es significativamente NEGATIVO con atkMul ${r.informe.atkMul} (${dUG.toFixed(3)} ±${seDifUG.toFixed(3)})`);
  if (r.informe.atkMul < 0.99) check(dUG - 1.96 * seDifUG < 0,
    `${r.arm}: el efecto ofensivo es significativamente POSITIVO con atkMul ${r.informe.atkMul} (${dUG.toFixed(3)} ±${seDifUG.toFixed(3)})`);
  if (r.informe.concedeMul < 0.99) check(dRG - 1.96 * seDifRG < 0,
    `${r.arm}: el efecto defensivo es significativamente POSITIVO (más goles encajados) con concedeMul ${r.informe.concedeMul}`);
  if (r.informe.concedeMul > 1.01) check(dRG + 1.96 * seDifRG > 0,
    `${r.arm}: el efecto defensivo es significativamente NEGATIVO con concedeMul ${r.informe.concedeMul}`);
  /* Coherencia interna del acoplamiento: la razón empírica de medias debe
     reproducir atkMul. Tolerancia ~3 errores estándar de la razón. */
  if (Math.abs(r.informe.atkMul - 1) > 0.01) check(Math.abs(ratio - r.informe.atkMul) < 0.05,
    `${r.arm}: la razón empírica ${ratio.toFixed(3)} no reproduce atkMul ${r.informe.atkMul.toFixed(3)} — medición sospechosa`);
});
check(ctl.meanUG > 0.3 && ctl.meanUG < 4, `la media de goles del control es absurda (${ctl.meanUG})`);

console.log('');
console.log('=== ERRORES JS (' + errors.length + ') ===');
errors.slice(0, 10).forEach((e) => console.log(' ·', e));
console.log('=== FALLOS DE COHERENCIA (' + fails.length + ') ===');
fails.forEach((f) => console.log(' ·', f));
await browser.close();
process.exit(errors.length + fails.length ? 1 : 0);
