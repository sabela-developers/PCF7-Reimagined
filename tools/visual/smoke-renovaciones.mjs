/* smoke-renovaciones.mjs — e2e del SLICE 14 de ENTRE-TEMPORADAS:
   la renovación de contratos como decisión del jugador.
   · control negativo fuera del último año (no hay superficie);
   · vista previa exacta de duración + coste contra la gramática;
   · firma EN VIVO: contractEnd/wage nuevos y nómina movida al instante;
   · aceptación/rechazo reproducibles por semilla, con rechazo persistente;
   · el rechazo FUERZA salida libre en la transición aunque el veredicto
     pasivo hubiera renovado (jugador med 95: exitPct 0);
   · no-ofertado con el cauce pasivo intacto (renovación automática);
   · empleados: renovación manual con revalúo, «no renovar» reversible,
     salida libre sin indemnización y automática determinista revaluada;
   · save/load bit a bit del estado nuevo y noticias i18n vivas.
   OJO: opera con cirugía de contractEnd/contractYears como smoke-contratos;
   el verano 1 natural no produce volumen suficiente. */
import { chromium } from 'playwright-core';

const URL = process.argv[2] || 'http://127.0.0.1:5194/';
const errors = [];
const fails = [];
let passes = 0;
const ok = m => { passes++; console.log('  PASS', m); };
const fail = m => { fails.push(m); console.log('  FAIL', m); };
const check = (cond, m) => { if (cond) ok(m); else fail(m); };
function finish(fatal) {
  if (fatal) fail(fatal);
  console.log('\n== RESULTADO ==');
  console.log('PASS:', passes, 'FAIL:', fails.length, 'ERRORES JS:', errors.length);
  fails.forEach(f => console.log('  FAIL:', f));
  errors.slice(0, 8).forEach(e => console.log('  JS:', e));
  browser.close();
  process.exit(fails.length || errors.length ? 1 : 0);
}

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

async function closeLayers() {
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Escape').catch(() => {});
    await page.waitForTimeout(120);
    const cs = page.locator('[data-action="close-screen"]:visible');
    if (await cs.count()) await cs.first().click().catch(() => {});
    await page.waitForTimeout(120);
  }
}
async function openPlantilla() {
  await closeLayers();
  await page.locator('[data-open="plantilla"]:visible').first().click();
  await page.waitForSelector('.tbl', { timeout: 8000 });
  await page.waitForTimeout(250);
}
async function openEmpleados() {
  await closeLayers();
  await page.locator('[data-open="empleados"]:visible').first().click();
  await page.waitForSelector('.empcard', { timeout: 8000 });
  await page.waitForTimeout(250);
}
async function openFicha(id) {
  await openPlantilla();
  const row = page.locator(`tr[data-action="open-ficha"][data-arg="${id}"]`).first();
  await row.click();
  await page.waitForSelector('.ficha', { timeout: 8000 });
  await page.waitForTimeout(200);
}
const norm = s => String(s || '').replace(/\s+/g, ' ');

console.log('== arranque de carrera: La Liga 2000/01, Real Madrid ==');
await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1200);
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(600);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(1500);
const ypanel = page.locator('[data-ts="ypanel"]');
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
await page.locator('.ts-club').first().waitFor({ timeout: 20000 });
await page.locator('.ts-club', { hasText: /madrid/i }).first().click();
await page.waitForTimeout(300);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(5000);

const boot = await page.evaluate(() => ({
  booted: PCF.packboot.booted(), season: PCF.DATA.season,
  squad: PCF.league.state.squad.length,
  staff: Object.keys(PCF.league.state.staff2 || {}).length,
  target: PCF.league.contractTargetYear(),
  finalCount: PCF.league.state.squad.filter(p => p.contractEnd === PCF.league.contractTargetYear()).length,
  newsKeys: PCF.league.state.news.map(n => n.key),
}));
check(boot.booted && String(boot.booted.team || '') === 'Q8682' || /real-madrid/.test(String(boot.booted.team || '')), 'arranque Real Madrid 2000/01 por el camino real');
check(boot.squad >= 18 && boot.staff >= 8, 'plantilla y cuerpo técnico vivos tras el arranque');
const newsUltimo = boot.newsKeys.find(k => k.includes('entra en su último año de contrato') || k.includes('entran en su último año de contrato'));
if (boot.finalCount > 0) {
  check(!!newsUltimo, 'noticia factual de pretemporada: ' + boot.finalCount + ' jugadores entran en último año');
  check(boot.finalCount === 1 ? newsUltimo.startsWith('1 jugador') : newsUltimo.startsWith('{n} jugadores'),
    'la gramática singular/plural de la noticia es la correcta');
} else {
  check(!newsUltimo, 'sin expiraciones naturales no se inventa la noticia de pretemporada (control honesto)');
}

/* ---- transporte exacto del potencial en un fichaje joven ----
   Puyol 2000/01 es el control perfecto: 22 años, med 83 y pot 88. Si el
   mercado recortara el dato, su contrato y la vista previa usarían pot=med
   mientras el verano lee la curva real del pack — mentira invisible. */
const potAudit = await page.evaluate(() => {
  const L = PCF.league, D = PCF.DATA, CTR = PCF.evolution.contracts;
  const cand = (D.transfers || []).find(t => t.scout !== 'inferior' && t.age <= 23 &&
    typeof t.potential === 'number' && t.potential >= (t.med || 0) + 3);
  if (!cand) return { missing: true };
  L.state.budget += 10000;
  L.state.money += 10000;
  const rid = 'f' + cand.id;
  const signed = L.sign(cand.id);
  const p = L.player(rid);
  if (!signed || !p) return { missing: false, signed: false, name: cand.name };
  const oldEnd = p.contractEnd;
  p.contractEnd = L.contractTargetYear();
  const info = L.renewalInfo(rid);
  const expectedYears = info && info.seed
    ? CTR.yearsFor(p.med, p.age, p.potential, info.seed + '|rnw|' + info.targetYear)
    : null;
  p.contractEnd = oldEnd;
  return {
    missing: false, signed: true, name: cand.name, age: cand.age, med: cand.med,
    marketPot: cand.potential, carriedPot: p.potential || null,
    seed: info && info.seed, years: info && info.years, expectedYears,
    renewable: !!(info && info.renewable),
  };
});
check(potAudit.missing === false, 'el mercado transporta el potencial real de un protegido de 22-23 años');
check(potAudit.signed && potAudit.carriedPot === potAudit.marketPot,
  'el fichaje lleva ese techo a la plantilla viva (' + (potAudit.name || 'sin nombre') + ': pot ' + (potAudit.carriedPot || '∅') + ')');
check(potAudit.renewable && potAudit.years === potAudit.expectedYears,
  'la vista previa de un fichaje joven usa exactamente la gramática del verano (' + potAudit.years + ' == ' + potAudit.expectedYears + ')');

/* ---- cirugía determinista: jugadores y empleados en último año ---- */
const prep = await page.evaluate(() => {
  const L = PCF.league, S = L.state, CTR = PCF.evolution.contracts, H = PCF.evolution.hash;
  const target = L.contractTargetYear();
  const age = 27;
  const decision = name => {
    const roll = H(name + '|rnw-dec|' + target) % 100;
    const pct = CTR.refusalPct(age);
    return { roll, pct, rejects: roll < pct };
  };
  const findName = (prefix, wantReject) => {
    for (let i = 0; i < 500; i++) {
      const name = prefix + ' ' + i;
      const d = decision(name);
      if (d.rejects === wantReject) return { name, roll: d.roll, pct: d.pct };
    }
    return null;
  };
  const acc = findName('Renovador Acepta', false);
  const rej = findName('Renovador Rechaza', true);
  if (!acc || !rej) return { broken: 'sin nombres de aceptación/rechazo' };
  const used = new Set(S.squad.map(p => p.num));
  let num = 81;
  const dorsal = () => { while (used.has(num)) num++; const out = num; num++; return out; };
  const mk = (id, name, med, wage) => ({
    id, num: dorsal(), name, short: name, raw: name,
    pos: 'MED', med, age, nat: 'ESP', moral: 86, form: 95, injured: 0,
    potential: med, wage, contractEnd: target,
  });
  const accId = 'xx-rnw-accept', rejId = 'xx-rnw-reject', pasId = 'xx-rnw-passive';
  S.squad.push(mk(accId, acc.name, 75, 1.0));
  /* med 95: aunque la media de plantilla suba con los sintéticos, el pct
     pasivo queda en 0 — si se marcha, fue por el rechazo persistido. */
  S.squad.push(mk(rejId, rej.name, 95, 1.0));
  const pasName = 'Pasivo Renovacion 0';
  S.squad.push(mk(pasId, pasName, 95, 1.0));
  const ctrl = S.squad.find(p => !String(p.id).startsWith('xx-rnw') && p.pos !== 'POR' && (p.age || 30) < 30);
  if (ctrl) ctrl.contractEnd = target + 2;

  const prepEmp = role => {
    const emp = S.staff2[role];
    emp.contractYears = 1;
    /* Retirada fuera del experimento: un retiro aleatorio en verano puede
       preceder legítimamente a la renovación y convertir el control en
       flaky — la pieza medida aquí es contractual, no demográfica. */
    emp.age = 40;
    emp.retireAt = 65;
    /* Nivel intacto y coherente con sus attrs: solo el cobro queda
       artificialmente viejo — si el nivel no cambia, trainWeek no lo corrige
       y la renovación es la única vía de revalúo, exactamente el agujero
       económico que este slice cierra. */
    emp.salary = 0.5;                 // coste viejo deliberadamente subvencionado
    delete emp.noRenew;
    return { role, name: emp.name, id: emp.id };
  };
  ['secretario', 'medico', 'financiero'].forEach(prepEmp);
  const manualInfo = L.staffRenewalInfo('secretario');
  const autoEmp = S.staff2.medico;
  return {
    target,
    accId, rejId, pasId,
    acc, rej, pasName,
    ctrlId: ctrl ? ctrl.id : null,
    accInfo: L.renewalInfo(accId),
    rejInfo: L.renewalInfo(rejId),
    pasInfo: L.renewalInfo(pasId),
    manualInfo,
    auto: {
      years: STAFF.renewalYears(autoEmp, target),
      salaryBefore: STAFF.salaryOf(autoEmp),
      stale: 0.5,
    },
    ctrlPassive: {
      exitPct: CTR.exitPct(95, age + 1, 82),
      exitRej: CTR.shouldExit(rej.name, target, 95, age + 1, 82),
    },
  };
});
if (prep.broken) finish('cirugía rota: ' + prep.broken);
check(!!prep.ctrlId, 'control negativo elegido fuera de último año');
check(prep.accInfo && prep.accInfo.renewable && prep.rejInfo && prep.rejInfo.renewable && prep.pasInfo && prep.pasInfo.renewable,
  'los tres casos quirúrgicos son renovables en último año');
check(prep.accInfo.seed === prep.acc.name && prep.rejInfo.seed === prep.rej.name,
  'la semilla contractual del runtime es el nombre CRUDO del sin-qid (identidad exacta del verano)');
check(prep.accInfo.years >= 2 && prep.accInfo.years <= 5,
  'duración de la vista previa dentro de las bandas de contrato (' + prep.accInfo.years + ' años)');
check(prep.ctrlPassive.exitRej === false,
  'control de la pieza delicada: el veredicto pasivo del rechazado renueva (tirada ctrx por encima del 2% irreducible, exitPct ' + prep.ctrlPassive.exitPct + ')');
ok('cirugía lista: acepta «' + prep.acc.name + '» (tirada ' + prep.acc.roll + '), rechaza «' + prep.rej.name + '» (tirada ' + prep.rej.roll + '/' + prep.rej.pct + ')');

/* ---- visibilidad pasiva en Plantilla + control negativo ---- */
await openPlantilla();
/* PV-10: la columna de contrato es la pareja AÑOS (quedan/total) del
   calco PCF5 — el rótulo «Años» abarca las dos celdas del cromo. */
check(await page.locator('.p5plant__h--y', { hasText: 'Años' }).count() >= 1, 'columna «Años» (contrato) visible en Plantilla');
check(await page.locator('.tbl .p5plant__yv').count() >= 3, 'las celdas de años del contrato se pintan en la tabla');
check(await page.locator('.tbl .ctr__tag').count() >= 3, 'los contratos en último año quedan marcados en la tabla');

await openFicha(prep.ctrlId);
check(await page.locator('[data-action="renew-preview"]').count() === 0,
  'control negativo: fuera de último año no hay botón de renovación');

/* ---- aceptación: vista previa exacta y firma en vivo ---- */
const expectedMoney = await page.evaluate(info => {
  const eraK = PCF.moneyEraK ? PCF.moneyEraK() : 1;
  const euros = !!(PCF.mgr && PCF.mgr.get('euros'));
  const lang = PCF.i18n.LANGS.find(l => l.code === PCF.i18n.lang) || PCF.i18n.LANGS[0];
  const num = n => new Intl.NumberFormat(lang.locale, { minimumFractionDigits: 0, maximumFractionDigits: 1, useGrouping: 'always' }).format(n);
  const money = n => {
    const v = n * eraK;
    const x = euros ? v / 166.386 : v;
    return num(x) + ' ' + (euros ? 'M €' : 'M pts');
  };
  return {
    wage: money(info.wage) + '/semana',
    delta: (info.delta >= 0 ? '+' : '-') + money(Math.abs(info.delta)) + '/semana',
  };
}, prep.accInfo);

await openFicha(prep.accId);
check(await page.locator('[data-action="renew-preview"]').count() === 1, 'botón «Renovar contrato» presente en último año');
await page.locator('[data-action="renew-preview"]').first().click();
await page.waitForTimeout(250);
check(await page.locator('[data-renewbox]:visible').count() === 1, 'la confirmación muestra la vista previa antes de firmar');
const pvTxt = norm(await page.locator('[data-renewbox]').first().textContent());
check(pvTxt.includes(String(prep.accInfo.years)) && pvTxt.includes(String(prep.accInfo.contractEndNew)),
  'vista previa exacta de duración: ' + prep.accInfo.years + ' años, hasta ' + prep.accInfo.contractEndNew);
check(pvTxt.includes(expectedMoney.wage), 'vista previa exacta del sueldo nuevo (' + expectedMoney.wage + ')');
check(pvTxt.includes(expectedMoney.delta), 'vista previa exacta del delta semanal (' + expectedMoney.delta + ')');

const preAcc = await page.evaluate(id => ({ weekly: PCF.league.weeklyWages(), p: { ...PCF.league.player(id) } }), prep.accId);
await page.locator('[data-action="renew-confirm"]').first().click();
await page.waitForTimeout(700);
const postAcc = await page.evaluate(id => {
  const p = PCF.league.player(id);
  return {
    p: p ? { contractEnd: p.contractEnd, wage: p.wage, refusal: p.contractRefusal || null } : null,
    weekly: PCF.league.weeklyWages(),
    news: PCF.league.state.news.map(n => n.key + '|' + JSON.stringify(n.vars || n.params || {})).join('\n'),
    button: !!document.querySelector('[data-action="renew-preview"]'),
  };
}, prep.accId);
check(postAcc.p && postAcc.p.contractEnd === prep.accInfo.contractEndNew,
  'firma en vivo: contractEnd nuevo exacto (' + (postAcc.p && postAcc.p.contractEnd) + ')');
check(postAcc.p && Math.abs(postAcc.p.wage - prep.accInfo.wage) < 0.001,
  'firma en vivo: wage revaluado exacto (' + (postAcc.p && postAcc.p.wage) + ' == ' + prep.accInfo.wage + ')');
check(Math.abs((postAcc.weekly - preAcc.weekly) - prep.accInfo.delta) < 0.001,
  'la nómina semanal se mueve en el acto por el delta firmado (+' + (postAcc.weekly - preAcc.weekly).toFixed(1) + ')');
check(postAcc.news.includes('renueva su contrato con el club hasta'), 'noticia de renovación manual del jugador en el diario');
check(postAcc.button === false, 'tras firmar ya no se ofrece otra renovación en la misma temporada');

/* ---- rechazo: persistencia y superficie honesta ---- */
const preRejWeekly = await page.evaluate(() => PCF.league.weeklyWages());
await openFicha(prep.rejId);
await page.locator('[data-action="renew-preview"]').first().click();
await page.waitForTimeout(150);
await page.locator('[data-action="renew-confirm"]').first().click();
await page.waitForTimeout(700);
const postRej = await page.evaluate(id => {
  const p = PCF.league.player(id);
  return {
    p: p ? { contractEnd: p.contractEnd, wage: p.wage, refusal: p.contractRefusal || null } : null,
    weekly: PCF.league.weeklyWages(),
    refusedBox: !!document.querySelector('.renew--refused'),
    previewButton: !!document.querySelector('[data-action="renew-preview"]'),
    news: PCF.league.state.news.map(n => n.key + '|' + JSON.stringify(n.vars || n.params || {})).join('\n'),
  };
}, prep.rejId);
check(postRej.p && postRej.p.refusal === prep.target, 'rechazo persistido sparse como contractRefusal=' + prep.target);
check(postRej.p && postRej.p.contractEnd === prep.rejInfo.contractEnd && Math.abs(postRej.p.wage - 1.0) < 0.001,
  'el contrato viejo sigue vivo tras el rechazo (no firma encubierta)');
check(Math.abs(postRej.weekly - preRejWeekly) < 0.001, 'la nómina no se mueve cuando el jugador rechaza');
check(postRej.refusedBox && !postRej.previewButton, 'la ficha muestra «no quiere renovar» y retira la oferta');
check(postRej.news.includes('no quiere renovar: se marchará libre al terminar contrato'), 'noticia del rechazo en el diario');

/* ---- empleados: vista previa, manual, toggle reversible ----
   Las acciones de renovación manual viven en la FICHA del empleado
   (modal por pestañas), no en la tarjeta de la rejilla. */
await openEmpleados();
await page.locator('.empcard[data-role="financiero"] [data-open="empleado"]').first().click();
await page.waitForSelector('#modal .emp', { timeout: 8000 });
check(await page.locator('#modal [data-action="toggle-norenew-staff"][data-arg="financiero"]').count() === 1,
  'empleado en último año: acción «No renovar» presente');

await page.locator('#modal [data-action="toggle-norenew-staff"][data-arg="financiero"]').first().click();
await page.waitForTimeout(450);
let nr = await page.evaluate(() => !!(PCF.league.state.staff2.financiero || {}).noRenew);
check(nr === true, '«No renovar» queda marcado tras el primer clic');
await page.locator('#modal [data-action="toggle-norenew-staff"][data-arg="financiero"]').first().click();
await page.waitForTimeout(450);
nr = await page.evaluate(() => !!(PCF.league.state.staff2.financiero || {}).noRenew);
check(nr === false, '«No renovar» es reversible: segundo clic lo desmarca');
await page.locator('#modal [data-action="toggle-norenew-staff"][data-arg="financiero"]').first().click();
await page.waitForTimeout(450);
nr = await page.evaluate(() => !!(PCF.league.state.staff2.financiero || {}).noRenew);
check(nr === true, '«No renovar» vuelve a quedar activo para el verano');
await page.keyboard.press('Escape');
await page.waitForTimeout(400);

await page.locator('.empcard[data-role="secretario"] [data-open="empleado"]').first().click();
await page.waitForSelector('#modal .emp', { timeout: 8000 });
check(await page.locator('#modal [data-action="renew-staff"][data-arg="secretario"]').count() === 1,
  'empleado en último año: acción «Renovar» presente');
const empPv = await page.evaluate(() => {
  const btn = document.querySelector('#modal [data-action="renew-staff"][data-arg="secretario"]');
  const box = btn && btn.closest('.emp__renew');
  return box ? box.textContent.replace(/\s+/g, ' ') : '';
});
const empMoney = await page.evaluate(n => {
  const eraK = PCF.moneyEraK ? PCF.moneyEraK() : 1;
  const euros = !!(PCF.mgr && PCF.mgr.get('euros'));
  const lang = PCF.i18n.LANGS.find(l => l.code === PCF.i18n.lang) || PCF.i18n.LANGS[0];
  const x = (n * eraK) / (euros ? 166.386 : 1);
  const num = new Intl.NumberFormat(lang.locale, { minimumFractionDigits: 0, maximumFractionDigits: 1, useGrouping: 'always' }).format(x);
  return num + ' ' + (euros ? 'M €' : 'M pts') + '/año';
}, prep.manualInfo.salary);
check(empPv.includes(prep.manualInfo.years + ' años') && empPv.includes(empMoney),
  'la tarjeta del empleado muestra duración y coste exactos antes de firmar (' + prep.manualInfo.years + ' años, ' + empMoney + ')');

await page.locator('#modal [data-action="renew-staff"][data-arg="secretario"]').first().click();
await page.waitForTimeout(400);
await page.locator('#modal [data-action="renew-staff"][data-arg="secretario"]').first().click();
await page.waitForTimeout(550);
const postEmp = await page.evaluate(() => {
  const emp = PCF.league.state.staff2.secretario;
  return {
    contractYears: emp.contractYears, salary: emp.salary, noRenew: !!emp.noRenew,
    news: PCF.league.state.news.map(n => n.key).join('\n'),
  };
});
check(postEmp.contractYears === prep.manualInfo.years + 1,
  'renovación manual de empleado: la extensión de ' + prep.manualInfo.years + ' años empieza tras el año en curso (contractYears=' + postEmp.contractYears + ')');
check(Math.abs(postEmp.salary - prep.manualInfo.salary) < 0.001,
  'renovación manual de empleado: sueldo revaluado exacto al nivel presente (' + postEmp.salary + ' == ' + prep.manualInfo.salary + ')');
check(postEmp.noRenew === false, 'la renovación manual limpia cualquier marca de no renovar');
check(postEmp.news.includes('{name} ({role}) renueva su contrato con el club por {y} temporadas más.'), 'noticia de renovación manual del empleado');

/* ---- save/load bit a bit del estado nuevo ---- */
const saveload = await page.evaluate((prep) => {
  const pick = () => {
    const L = PCF.league, S = L.state;
    const acc = L.player(prep.accId), rej = L.player(prep.rejId);
    return {
      acc: acc ? { end: acc.contractEnd, wage: acc.wage } : null,
      rej: rej ? { end: rej.contractEnd, wage: rej.wage, refusal: rej.contractRefusal || null } : null,
      sec: S.staff2.secretario ? { years: S.staff2.secretario.contractYears, salary: S.staff2.secretario.salary } : null,
      finNoRenew: !!(S.staff2.financiero || {}).noRenew,
    };
  };
  const before = pick();
  const saved = PCF.league.save();
  const loaded = saved ? PCF.league.load() : false;
  const after = pick();
  return { saved, loaded, before, after };
}, prep);
check(saveload.saved && saveload.loaded, 'save/load real ejecutado con el estado nuevo');
check(JSON.stringify(saveload.before) === JSON.stringify(saveload.after),
  'save/load bit a bit: contractRefusal, noRenew, firmas y revalúos cruzan exactos');

/* ---- temporada completa y transición ---- */
await closeLayers();
await page.evaluate(() => {
  const L = PCF.league;
  let guard = 400;
  while (!L.over && guard-- > 0) {
      /* indulto del palco (spec directiva): en una simulación sin gestión
         la junta puede cesar al mánager y la temporada se congela — el
         harness mide otra cosa, reseteo del cese y a seguir */
      const b = L.board && L.board();
      if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
      if (!L.playNext()) break;
    }
});
ok('temporada T1 simulada completa con las decisiones ya tomadas');
await closeLayers();
for (let ci = 0; ci < 4; ci++) {
  const limpio = await page.evaluate(() => {
    const sc = document.querySelector('#screen'), md = document.querySelector('#modal');
    return (!sc || sc.hidden) && (!md || md.hidden);
  });
  if (limpio) break;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(450);
}

await page.locator('[data-open="partido"]:visible').first().click().catch(() => {});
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
await page.waitForTimeout(5000);

/* ---- auditoría de T+1 ---- */
const t2 = await page.evaluate((prep) => {
  if (!window.PCF || !PCF.league) return null;
  const L = PCF.league, S = L.state;
  const byName = {};
  S.squad.forEach(p => { byName[String(p.raw || p.name).toLowerCase()] = p; });
  const acc = byName[prep.acc.name.toLowerCase()];
  const rej = byName[prep.rej.name.toLowerCase()];
  const pas = byName[prep.pasName.toLowerCase()];
  const payload = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
  const sec = S.staff2.secretario || null;
  const med = S.staff2.medico || null;
  return {
    season: PCF.DATA.season,
    acc: acc ? { end: acc.contractEnd, wage: acc.wage, med: acc.med, age: acc.age } : null,
    rejPresent: !!rej,
    pas: pas ? { end: pas.contractEnd, wage: pas.wage, med: pas.med, age: pas.age, market: L.marketWage(pas.med, pas.age) } : null,
    news: S.news.map(n => n.key + '|' + JSON.stringify(n.vars || n.params || {})).join('\n'),
    ledger: (S.ledger || []).map(x => x.key + '|' + JSON.stringify(x.params || {})).join('\n'),
    contracts: payload && payload.offseason ? payload.offseason.contracts : null,
    staffNews: payload && payload.offseason ? payload.offseason.staff : null,
    sec: sec ? { years: sec.contractYears, salary: sec.salary, noRenew: !!sec.noRenew } : null,
    med: med ? { years: med.contractYears, salary: med.salary, expectedSalary: STAFF.salaryOf(med), name: med.name } : null,
    finPresent: !!S.staff2.financiero,
  };
}, prep);
if (!t2) finish('la T+1 no arrancó tras la recarga');
check(t2.season === '2001/2002', 'la transición llega a 2001/2002');

check(t2.acc && t2.acc.end === prep.accInfo.contractEndNew && Math.abs(t2.acc.wage - prep.accInfo.wage) < 0.001,
  'la firma en vivo cruza congelada bit a bit (año y sueldo exactos)');
check(t2.rejPresent === false, 'PIEZA DELICADA: el rechazo fuerza la salida libre aunque el veredicto pasivo renovaba');
check(t2.contracts && (t2.contracts.exits || []).some(x => String(x.name).toLowerCase() === prep.rej.name.toLowerCase()),
  'el payload documenta al rechazado entre las salidas libres');
check(t2.news.includes('se marcha libre al terminar contrato') && t2.news.toLowerCase().includes(prep.rej.name.toLowerCase().split(' ')[0]),
  'la salida del rechazado tiene noticia en el diario de T+1');

check(t2.pas && t2.pas.end > prep.target, 'no-ofertado: el cauce pasivo renueva automáticamente como antes');
check(t2.pas && Math.abs(t2.pas.wage - t2.pas.market) < 0.001,
  'no-ofertado: la renovación pasiva revalúa exactamente a mercado como en el slice 9');
check(t2.contracts && (t2.contracts.renewed || []).some(x => String(x.name).toLowerCase() === prep.pasName.toLowerCase()),
  'el payload documenta la renovación pasiva del no-ofertado');

check(t2.sec && t2.sec.years === prep.manualInfo.years,
  'empleado manual: tras descontar el año en curso quedan exactamente los ' + prep.manualInfo.years + ' años de extensión');
check(t2.sec && t2.sec.salary >= prep.manualInfo.salary,
  'empleado manual: el revalúo nunca vuelve al sueldo subvencionado viejo');
check(t2.med && t2.med.years === prep.auto.years,
  'automática de empleado: duración determinista hash(emp.id+|ernw|+año) = ' + prep.auto.years);
check(t2.med && Math.abs(t2.med.salary - t2.med.expectedSalary) < 0.001 && t2.med.salary > prep.auto.stale,
  'automática de empleado: revaluada al nivel presente igual que la manual (' + (t2.med && t2.med.salary) + ')');
check(t2.staffNews && (t2.staffNews.renewed || []).some(x => x.role === 'medico' && x.years === prep.auto.years),
  'la renovación automática queda en offseason.staff con su duración');

check(t2.finPresent === false, '«no renovar» deja vacante el puesto al expirar');
check(t2.staffNews && (t2.staffNews.exits || []).some(x => x.role === 'financiero'),
  'la salida libre del empleado queda en offseason.staff.exits');
check(t2.news.includes('no renueva su contrato y deja el club. El puesto queda vacante.'),
  'noticia de salida libre del empleado en el diario');
check(!t2.ledger.includes('Indemnización:'), 'salida por «no renovar»: cero indemnización en el ledger');

/* la vacante responde con mercado de candidatos en la superficie */
await openEmpleados();
const vacantes = await page.evaluate(() => document.querySelectorAll('.empcard--vacant').length);
check(vacantes >= 1, 'la vacante del empleado se muestra con su mercado de candidatos');

/* ---- i18n vivo de todas las cadenas nuevas ---- */
const i18nAudit = await page.evaluate(() => {
  const keys = [
    'Contrato', 'Último año', 'No renueva', 'Renovar contrato', 'Oferta de renovación',
    '{n} años más, hasta {y}', 'Nuevo sueldo', 'Diferencia salarial', 'semana',
    'Confirmar renovación', 'No se pudo renovar el contrato', 'No quiere renovar',
    'se marchará libre al terminar contrato',
    '{name} no quiere renovar: se marchará libre al terminar contrato.',
    '1 jugador entra en su último año de contrato: la renovación se decide desde su ficha.',
    '{n} jugadores entran en su último año de contrato: la renovación se decide desde sus fichas.',
    'Renovar', 'No renovar',
    '{name} ({role}) no renueva su contrato y deja el club. El puesto queda vacante.'
  ];
  const I = PCF.i18n;
  const langs = I.LANGS.map(l => l.code).filter(c => c !== 'es');
  const bad = [];
  const samples = {};
  langs.forEach(lang => {
    I.setLang(lang);
    keys.forEach(k => {
      const out = I.t(k, { name: 'X', role: 'Y', n: 2, y: 2004 });
      if (!out || out === k) bad.push(lang + ':' + k);
    });
    samples[lang] = I.t('Renovar contrato');
  });
  const missing = [...I.missing].filter(x => keys.includes(x));
  I.setLang('es');
  return { bad, missing, samples };
});
check(i18nAudit.bad.length === 0 && i18nAudit.missing.length === 0,
  'i18n vivo: las 19 cadenas nuevas resuelven en los 7 idiomas sin fallback');
ok('muestras i18n «Renovar contrato»: ' + Object.entries(i18nAudit.samples).map(([k, v]) => k + '=' + v).join(' · '));

await page.screenshot({ path: 'artifacts/visual/renovaciones-t2.png', fullPage: false });
finish();
