/* smoke-carrera-empleados.mjs — e2e de la CARRERA DE EMPLEADOS (factory
   F2-3, spec docs/factory/specs/f2-carrera-empleados.md).

   Verifica sobre el fixture canónico (Málaga CF, La Liga 2000/2001):

   1. MODELO subida — sin candidato elegible no nace; con profesional en
      último año, nivel ≥6 y sueldo por debajo de su valor → dilema vivo
      con raiseAsk grabado y aviso warn en el feed del puesto.
   2. NEGOCIAR — 'subir' honra la cifra pedida y alarga el contrato;
      'mantener' deja hablar a la verdad sembrada (acepta → renovación
      estándar; marcha → refusedRenew); la ficha (renewStaff) honra la
      demanda igual que la bandeja.
   3. PROMESA — 'promesa' graba el plazo; al vencer sin firma la
      decepción habla según la verdad (marcha → no renovará / acepta →
      lealtad resentida) y queda en el historial.
   4. PESCA — el top con contrato corto recibe la oferta: 'dejar' cobra
      la rescisión y vacía el puesto; 'rechazar' con verdad se-queda lo
      retiene con lealtad arriba; 'contraofertar' con se-queda lo retiene
      a la prima; con se-va abre la ventana de retención que careerWeek
      consume — la marcha anunciada termina en vacante + rescisión.
   5. LEALTAD — Monte Carlo de la verdad sembrada: el profesional fiel
      (lealtad 90) se va mucho menos que el mercenario (lealtad 20).
   6. RETENER — staffRetain en la ventana iguala la oferta (seed que
      garantiza la estancia) y untouchable corta la pesca.
   7. XP — seasonPass suma expSeason de experiencia universal.
   8. PERSISTENCIA byte-equal de los campos nuevos + historial.
   9. UI — tarjeta de bandeja con 3 opciones; ficha con trayectoria,
      botón intocable y «Igualar oferta» en la ventana de marcha.
   10. i18n ×7 de las claves nuevas.

   Uso: node tools/visual/smoke-carrera-empleados.mjs [url] [seed] */

import { harness, bootPartida, openVia, PRNG_SRC } from './lib-fixture.mjs';

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const SEED = parseInt(process.argv[3] || '7', 10);

const { browser, page, errors, fails, check } = await harness();
page.on('dialog', (d) => d.accept().catch(() => {}));

const boot = await bootPartida(page, { url, sink: { errors } });
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
if (!boot.booted) { console.log('FAIL: no arrancó el pack'); await browser.close(); process.exit(1); }

/* ---------- 1. MODELO subida: elegibilidad y siembra ---------- */
console.log('\n=== 1. MODELO (subida) ===');
const modelo = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  s.dilemmas = []; s.dilSeq = 0;
  s.staff2 = s.staff2 || {};
  /* limpio: nadie elegible → null honesto */
  Object.values(s.staff2).forEach(e => { e.contractYears = 3; e.level = 5; });
  const vac = L.dilemmaSpawn('subida');
  /* un profesional que creció por dentro del contrato: último año,
     nivel alto, sueldo viejo (por debajo de su valor presente) */
  const emp = s.staff2.medico = s.staff2.medico || STAFF.genEmployee('medico', 0.8);
  emp.contractYears = 1;
  emp.level = 8;
  emp.salary = Math.round(STAFF.salaryOf(emp) * 0.6 * 10) / 10;
  delete emp.raiseAsk; delete emp.demandAsked; delete emp.promise; delete emp.exitPending;
  const d = L.dilemmaSpawn('subida');
  const q = (s.deskFeed && s.deskFeed.medico) || [];
  const aviso = d ? q.find(a => a.sig === 'dil:' + d.id) : null;
  return {
    vac,
    d: d ? { id: d.id, kind: d.kind, status: d.status, empRole: d.empRole, truth: d.truth, demand: d.demand, expires: d.expires, week: d.week } : null,
    raiseAsk: emp.raiseAsk || null,
    aviso: !!aviso, urg: aviso && aviso.urg, actOpen: aviso && aviso.act && aviso.act.open,
    salary: emp.salary, valor: STAFF.salaryOf(emp),
  };
});
console.log('  modelo:', JSON.stringify(modelo));
check(modelo.vac === null, `sin elegible no nace la demanda (${modelo.vac})`);
check(modelo.d && modelo.d.kind === 'subida' && modelo.d.status === 'open' && modelo.d.empRole === 'medico',
  `dilema de subida vivo (${JSON.stringify(modelo.d)})`);
check(modelo.raiseAsk && modelo.d.demand > modelo.salary,
  `raiseAsk grabado con la cifra pedida (${JSON.stringify(modelo.raiseAsk)} > ${modelo.salary})`);
check(modelo.aviso && modelo.urg === 'warn' && modelo.actOpen === 'bandeja',
  `el aviso llega al feed del puesto (${modelo.urg}/${modelo.actOpen})`);

/* ---------- 2. NEGOCIAR: subir / mantener × verdad / firma en ficha ---------- */
console.log('\n=== 2. NEGOCIAR ===');
const negocia = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const out = {};
  /* A) subir: honra la demanda en el acto */
  const emp = s.staff2.medico;
  const d = s.dilemmas[0];
  const cyAntes = emp.contractYears;
  const rA = L.dilemmaDecide(d.id, 'subir');
  out.subir = {
    r: rA, salary: emp.salary, demand: d.demand, years: emp.contractYears, cyAntes,
    hist: (emp.history || []).map(h => h.type),
    sinAsk: !emp.raiseAsk,
  };
  /* B) mantener con verdad acepta → renovación estándar; marcha → no renueva.
     Otro profesional, misma fabricación, un caso por verdad — la verdad
     ya nació sembrada, aquí solo se lee y se fuerza por cirugía. */
  const probar = (roleId, truthForzada) => {
    const e = s.staff2[roleId] = s.staff2[roleId] || STAFF.genEmployee(roleId, 0.8);
    e.contractYears = 1; e.level = 8;
    e.salary = Math.round(STAFF.salaryOf(e) * 0.6 * 10) / 10;
    delete e.raiseAsk; delete e.demandAsked; delete e.promise; delete e.exitPending; delete e.refusedRenew;
    s.dilemmas = s.dilemmas.filter(x => x.kind !== 'subida');
    const dd = L.dilemmaSpawn('subida');
    if (!dd) return { err: 'no-spawn' };
    dd.truth = truthForzada; /* cirugía del fixture: el caso que se quiere probar */
    const r = L.dilemmaDecide(dd.id, 'mantener');
    return { r, outcome: dd.outcome, salary: e.salary, years: e.contractYears, refused: !!e.refusedRenew, hist: (e.history || []).map(h => h.type).slice(-1)[0] };
  };
  out.acepta = probar('financiero', 'acepta');
  out.marcha = probar('ojeador', 'marcha');
  /* C) la firma por la ficha honra la misma demanda (staffRenewalInfo
     mezcla la cifra — renovar desde la ficha paga lo pedido) */
  const e2 = s.staff2.preparador = s.staff2.preparador || STAFF.genEmployee('preparador', 0.8);
  e2.contractYears = 1; e2.level = 8;
  e2.salary = Math.round(STAFF.salaryOf(e2) * 0.6 * 10) / 10;
  delete e2.raiseAsk; delete e2.demandAsked; delete e2.promise; delete e2.exitPending;
  s.dilemmas = s.dilemmas.filter(x => x.kind !== 'subida');
  const d2 = L.dilemmaSpawn('subida');
  const info = L.staffRenewalInfo('preparador');
  const okRen = L.renewStaff('preparador');
  out.ficha = {
    spawned: !!d2, demandFlag: info && info.demand, renOk: okRen,
    salary: e2.salary, demand: e2.raiseAsk, esperada: d2 && d2.demand,
    promHist: (e2.history || []).some(h => h.type === 'renovacion'),
  };
  return out;
});
console.log('  negocia:', JSON.stringify(negocia));
check(negocia.subir.r === 'subida' && negocia.subir.salary === negocia.subir.demand
  && negocia.subir.years > negocia.subir.cyAntes && negocia.subir.sinAsk
  && negocia.subir.hist.includes('subida'),
  `subir honra la demanda (${JSON.stringify(negocia.subir)})`);
check(negocia.acepta.r === 'acepta' && negocia.acepta.years > 1 && !negocia.acepta.refused
  && negocia.acepta.hist === 'renovacion',
  `mantener + verdad acepta → renovación estándar (${JSON.stringify(negocia.acepta)})`);
check(negocia.marcha.r === 'marcha-anuncia' && negocia.marcha.refused === true,
  `mantener + verdad marcha → no renovará (${JSON.stringify(negocia.marcha)})`);
check(negocia.ficha.spawned && negocia.ficha.demandFlag === true && negocia.ficha.renOk === true
  && negocia.ficha.salary === negocia.ficha.esperada && negocia.ficha.promHist,
  `la ficha firma la misma cifra pedida (${JSON.stringify(negocia.ficha)})`);

/* ---------- 3. PROMESA: el plazo corre y la decepción habla ---------- */
console.log('\n=== 3. PROMESA ===');
const promesa = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const e = s.staff2.fisioterapeuta = s.staff2.fisioterapeuta || STAFF.genEmployee('fisioterapeuta', 0.8);
  e.contractYears = 1; e.level = 8;
  e.salary = Math.round(STAFF.salaryOf(e) * 0.6 * 10) / 10;
  delete e.raiseAsk; delete e.demandAsked; delete e.promise; delete e.exitPending; delete e.refusedRenew;
  e.univ.lealtad = 99; /* el caso 'acepta' no se resiente: determinismo por lealtad plena */
  s.dilemmas = s.dilemmas.filter(x => x.kind !== 'subida');
  const d = L.dilemmaSpawn('subida');
  if (!d) return { err: 'no-spawn' };
  d.truth = 'acepta';
  const r = L.dilemmaDecide(d.id, 'promesa');
  const pAlive = e.promise ? { until: e.promise.until, week: (s.results || []).length } : null;
  const loy0 = e.univ.lealtad;
  /* el plazo vence sin firma: careerWeek cobra la decepción */
  e.promise.until = (s.results || []).length;
  L.careerWeek();
  return {
    r, pAlive, loy0, loy1: e.univ.lealtad, refused: !!e.refusedRenew,
    promCaida: (e.history || []).map(h => h.type).includes('promesa-incumplida'),
    promGrabada: (e.history || []).map(h => h.type).includes('promesa'),
  };
});
console.log('  promesa:', JSON.stringify(promesa));
check(promesa.r === 'prometida' && promesa.pAlive && promesa.pAlive.until > promesa.pAlive.week,
  `la promesa graba su plazo (${JSON.stringify(promesa.pAlive)})`);
check(promesa.promGrabada && promesa.promCaida && promesa.loy1 < promesa.loy0 && !promesa.refused,
  `vencida sin firma: lealtad resentida e historial honesto (${promesa.loy0}→${promesa.loy1})`);

/* ---------- 4. PESCA: las cuatro salidas ---------- */
console.log('\n=== 4. PESCA ===');
const pesca = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const out = {};
  const fabricar = roleId => {
    const e = s.staff2[roleId] = s.staff2[roleId] || STAFF.genEmployee(roleId, 0.8);
    e.level = 9; e.contractYears = 2;
    delete e.untouchable; delete e.exitPending; delete e.retainTried;
    e.poachCool = 0;
    return e;
  };
  const spawn = () => {
    s.dilemmas = s.dilemmas.filter(x => x.kind !== 'pesca');
    return L.dilemmaSpawn('pesca');
  };
  /* solo un candidato elegible por caso (los demás se curan solos:
     contractYears largo los saca del pool) */
  const soloCandidato = keep => Object.keys(s.staff2).forEach(r => {
    if (r !== keep && s.staff2[r]) s.staff2[r].contractYears = 5;
  });

  /* A) dejar: cobra la rescisión y vacía el puesto */
  let e = fabricar('porteros'); soloCandidato('porteros');
  let d = spawn();
  const money0 = s.money;
  const rA = d ? L.dilemmaDecide(d.id, 'dejar') : 'no-spawn';
  out.dejar = {
    r: rA, gone: !s.staff2.porteros, moneyUp: s.money > money0,
    ledger: (s.ledger || []).find(m => /Rescisión/.test(m.key)) || null,
    news: (s.news || []).some(n => /deja el club para ser el nuevo/.test(n.key)),
  };

  /* B) rechazar con verdad se-queda: se queda con lealtad arriba */
  e = fabricar('preparador'); soloCandidato('preparador');
  d = spawn();
  if (d) d.truth = 'se-queda';
  const loy0 = e.univ.lealtad;
  const rB = d ? L.dilemmaDecide(d.id, 'rechazar') : 'no-spawn';
  out.rechazar = {
    r: rB, sigue: !!s.staff2.preparador, loyUp: s.staff2.preparador && s.staff2.preparador.univ.lealtad > loy0,
    hist: s.staff2.preparador && (s.staff2.preparador.history || []).map(h => h.type).includes('oferta-rechazada'),
  };

  /* C) contraofertar con verdad se-queda: retiene a la prima */
  e = fabricar('analista'); soloCandidato('analista');
  d = spawn();
  if (d) d.truth = 'se-queda';
  const rC = d ? L.dilemmaDecide(d.id, 'contraofertar') : 'no-spawn';
  out.contra = {
    r: rC, sigue: !!s.staff2.analista,
    salary: s.staff2.analista && s.staff2.analista.salary, offer: d && d.offer,
    hist: s.staff2.analista && (s.staff2.analista.history || []).map(h => h.type).includes('retenida'),
  };

  /* D) contraofertar con verdad se-va: la ventana de retención corre y
     careerWeek la consume — la marcha termina en vacante + rescisión */
  e = fabricar('oj_nacional'); soloCandidato('oj_nacional');
  d = spawn();
  if (d) d.truth = 'se-va';
  /* dado alto: el bonus de retención del director (retainBonus ≤ .25)
     no rescata la marcha — el caso exige 'se-marcha' determinista */
  const realD = Math.random; Math.random = () => 0.99;
  const rD = d ? L.dilemmaDecide(d.id, 'contraofertar') : 'no-spawn';
  Math.random = realD;
  const window0 = s.staff2.oj_nacional && s.staff2.oj_nacional.exitPending ? { ...s.staff2.oj_nacional.exitPending } : null;
  /* consume la ventana: un until vencido y la semana de la carrera */
  if (s.staff2.oj_nacional && s.staff2.oj_nacional.exitPending)
    s.staff2.oj_nacional.exitPending.until = (s.results || []).length;
  L.careerWeek();
  out.ventana = {
    r: rD, window0, gone: !s.staff2.oj_nacional,
    ledger: (s.ledger || []).find(m => /Rescisión/.test(m.key)) || null,
  };
  return out;
});
console.log('  pesca:', JSON.stringify(pesca));
check(pesca.dejar.r === 'liberado' && pesca.dejar.gone && pesca.dejar.moneyUp && pesca.dejar.news,
  `dejar cobra la rescisión y vacía el puesto (${JSON.stringify(pesca.dejar)})`);
check(pesca.rechazar.r === 'rechazada' && pesca.rechazar.sigue && pesca.rechazar.loyUp && pesca.rechazar.hist,
  `rechazar + se-queda: la lealtad lo retiene (${JSON.stringify(pesca.rechazar)})`);
check(pesca.contra.r === 'retenido' && pesca.contra.sigue && pesca.contra.salary === pesca.contra.offer && pesca.contra.hist,
  `contraofertar + se-queda retiene a la prima (${JSON.stringify(pesca.contra)})`);
check(pesca.ventana.r === 'se-marcha' && pesca.ventana.window0 && pesca.ventana.gone
  && /Rescisión/.test(pesca.ventana.ledger && pesca.ventana.ledger.key || ''),
  `la marcha anunciada consume la ventana (${JSON.stringify(pesca.ventana)})`);

/* ---------- 5. LEALTAD: la verdad sembrada modula ---------- */
console.log('\n=== 5. LEALTAD (Monte Carlo) ===');
const lealtad = await page.evaluate(([prng, seed]) => {
  eval(prng);
  const L = PCF.league, s = L.state;
  const e = s.staff2.oj_internacional = s.staff2.oj_internacional || STAFF.genEmployee('oj_internacional', 0.8);
  e.level = 9; e.contractYears = 2;
  delete e.untouchable; delete e.exitPending; delete e.retainTried;
  Object.keys(s.staff2).forEach(r => { if (r !== 'oj_internacional' && s.staff2[r]) s.staff2[r].contractYears = 5; });
  const real = Math.random;
  const medir = (loy, n) => {
    e.univ.lealtad = loy;
    Math.random = mulberry32(seed + loy);
    let seVa = 0;
    try {
      for (let i = 0; i < n; i++) {
        e.poachCool = 0; e.exitPending = undefined; delete e.exitPending;
        s.dilemmas = s.dilemmas.filter(x => x.kind !== 'pesca');
        const d = L.dilemmaSpawn('pesca');
        if (!d) continue;
        if (d.truth === 'se-va') seVa++;
        d.status = 'decided'; /* libera el dedupe */
      }
    } finally { Math.random = real; }
    return seVa / n;
  };
  const N = 300;
  const fiel = medir(90, N);
  const mercenario = medir(20, N);
  e.univ.lealtad = 60;
  return { fiel, mercenario, N };
}, [PRNG_SRC, SEED]);
console.log('  lealtad:', JSON.stringify(lealtad));
check(lealtad.fiel < lealtad.mercenario && lealtad.mercenario - lealtad.fiel > 0.15,
  `la lealtad modula la marcha: fiel ${lealtad.fiel} vs mercenario ${lealtad.mercenario}`);

/* ---------- 6. RETENER + INTOCABLE ---------- */
console.log('\n=== 6. RETENER + INTOCABLE ===');
const retener = await page.evaluate(([prng, seed]) => {
  eval(prng);
  const L = PCF.league, s = L.state;
  const e = s.staff2.rehabilitador = s.staff2.rehabilitador || STAFF.genEmployee('rehabilitador', 0.8);
  e.level = 9; e.contractYears = 2; e.univ.lealtad = 95;
  delete e.untouchable; delete e.exitPending; delete e.retainTried;
  Object.keys(s.staff2).forEach(r => { if (r !== 'rehabilitador' && s.staff2[r]) s.staff2[r].contractYears = 5; });
  s.dilemmas = s.dilemmas.filter(x => x.kind !== 'pesca');
  const d = L.dilemmaSpawn('pesca');
  if (!d) return { err: 'no-spawn' };
  d.truth = 'se-va';
  L.dilemmaDecide(d.id, 'rechazar'); /* ventana abierta por la verdad */
  const pend = e.exitPending ? { offer: e.exitPending.offer, club: e.exitPending.club } : null;
  /* staffRetain con semilla que garantiza la estancia (pStay alto) */
  const real = Math.random;
  Math.random = mulberry32(seed); /* primeras extracciones ≈ 0.5x — bajo el pStay ~0.77 */
  let r1;
  try { r1 = L.staffRetain('rehabilitador'); } finally { Math.random = real; }
  const retenido = { r: r1, pend: !e.exitPending, salary: e.salary, offer: pend && pend.offer,
    hist: (e.history || []).map(h => h.type).includes('retenida') };
  /* la segunda vez no procede: retainTried o sin ventana */
  const r2 = L.staffRetain('rehabilitador');
  /* untouchable corta la pesca: único candidato marcado → null */
  const on = L.staffToggleUntouchable('rehabilitador');
  e.poachCool = 0;
  s.dilemmas = s.dilemmas.filter(x => x.kind !== 'pesca');
  const p2 = L.dilemmaSpawn('pesca');
  const off = L.staffToggleUntouchable('rehabilitador');
  return { pend, retenido, r2, on, pescaBloqueada: p2 === null, off };
}, [PRNG_SRC, SEED]);
console.log('  retener:', JSON.stringify(retener));
check(retener.pend && retener.pend.offer > 0, `la ventana de retención quedó abierta (${JSON.stringify(retener.pend)})`);
check(retener.retenido.r === 'retenido' && retener.retenido.pend && retener.retenido.salary === retener.retenido.offer && retener.retenido.hist,
  `staffRetain iguala la oferta y lo retiene (${JSON.stringify(retener.retenido)})`);
check(retener.r2 === false, `una sola retención por marcha (${retener.r2})`);
check(retener.on === true && retener.pescaBloqueada && retener.off === false,
  `intocable corta la pesca y es reversible (${JSON.stringify({ on: retener.on, p2: retener.pescaBloqueada, off: retener.off })})`);

/* ---------- 7. XP por temporada ---------- */
console.log('\n=== 7. XP POR TEMPORADA ===');
const xp = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const rid = 'preparador';
  const emp = s.staff2[rid] = s.staff2[rid] || STAFF.genEmployee(rid, 0.8);
  emp.contractYears = 3; delete emp.noRenew; delete emp.refusedRenew;
  emp.retireAt = emp.age + 10;
  const exp0 = emp.univ.experiencia;
  const res = STAFF.seasonPass(s.staff2, L.contractTargetYear());
  return { exp0, exp1: emp.univ.experiencia, expSeason: STAFFDEF.CAREER.expSeason, sigue: !!s.staff2[rid], exits: res && res.exits };
});
console.log('  xp:', JSON.stringify(xp));
check(Math.abs(xp.exp1 - xp.exp0 - xp.expSeason) < 0.05 && xp.sigue,
  `seasonPass suma la experiencia del cargo (${xp.exp0} → ${xp.exp1})`);

/* ---------- 8. PERSISTENCIA byte-equal ---------- */
console.log('\n=== 8. PERSISTENCIA ===');
const persist = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const emp = s.staff2.medico || (s.staff2.medico = STAFF.genEmployee('medico', 0.8));
  emp.raiseAsk = { pct: 0.2, demand: 99.9, dil: 'dil-x' };
  emp.promise = { until: 5, pct: 0.2, demand: 99.9, truth: 'acepta' };
  emp.untouchable = true; emp.poachCool = 12;
  emp.history = (emp.history || []).concat([{ ev: 3, type: 'oferta', club: 'Sevilla FC', offer: 77 }]);
  const key = PCF.DATA.saveKey || 'pcf7-temporada-99';
  const snap = e => JSON.stringify({ raiseAsk: e.raiseAsk, promise: e.promise, untouchable: e.untouchable, poachCool: e.poachCool, refusedRenew: e.refusedRenew, history: e.history });
  const antes = snap(emp);
  localStorage.setItem(key, JSON.stringify(s));
  const ok = L.load();
  const despues = snap(L.state.staff2.medico);
  return { ok, igual: antes === despues };
});
console.log('  persist:', JSON.stringify(persist));
check(persist.ok === true && persist.igual, 'campos de carrera + historial sobreviven al save/load byte-equal');

/* ---------- 9. UI: bandeja + ficha ---------- */
console.log('\n=== 9. UI ===');
await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  s.dilemmas = [];
  const e = s.staff2.director = s.staff2.director || STAFF.genEmployee('director', 0.8);
  e.contractYears = 1; e.level = 8;
  e.salary = Math.round(STAFF.salaryOf(e) * 0.6 * 10) / 10;
  delete e.raiseAsk; delete e.demandAsked; delete e.promise; delete e.exitPending;
  for (let i = 0; i < 40 && !L.dilemmaPending(); i++) L.dilemmaSpawn('subida');
});
await page.waitForTimeout(300);
await openVia(page, 'bandeja');
await page.waitForSelector('#scr-body .item--dil', { timeout: 8000 });
const uiCard = await page.evaluate(() => {
  const card = document.querySelector('#scr-body .item--dil');
  return {
    titulo: card.querySelector('.item__title').textContent.trim(),
    sub: card.querySelector('.item__sub').textContent.trim(),
    opts: [...card.querySelectorAll('.dil__opt b')].map(b => b.textContent.trim()),
  };
});
console.log('  tarjeta subida:', JSON.stringify(uiCard));
check(uiCard.opts.length === 3 && /mejora de contrato/.test(uiCard.titulo),
  `tarjeta de subida con 3 opciones (${JSON.stringify(uiCard.opts)})`);
await page.keyboard.press('Escape');
await page.waitForTimeout(400);

/* la ficha: trayectoria + intocable + ventana de retención */
await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  s.staff2.director.exitPending = { cause: 'oferta', club: 'Sevilla FC', offer: 120, until: 99 };
});
await page.locator('.row[data-open="empleados"]:visible').first().click();
await page.waitForTimeout(600);
await page.locator('.empcard[data-role="director"] [data-open="empleado"]').first().click();
await page.waitForSelector('#modal-body .emp', { timeout: 8000 });
const ficha = await page.evaluate(() => {
  const root = document.querySelector('#modal-body .emp');
  const unt = root.querySelector('[data-action="emp-untouchable"]');
  const ret = root.querySelector('[data-action="emp-retain"]');
  return {
    tray: /Trayectoria/.test(root.textContent),
    intocable: !!unt, retener: !!ret,
    retTxt: ret ? ret.textContent.trim() : '',
  };
});
console.log('  ficha:', JSON.stringify(ficha));
check(ficha.tray && ficha.intocable && ficha.retener && /Igualar oferta/.test(ficha.retTxt),
  `ficha con trayectoria, intocable e «Igualar oferta» (${JSON.stringify(ficha)})`);
/* el toggle de intocable por UI */
await page.locator('#modal-body [data-action="emp-untouchable"]').click();
await page.waitForTimeout(400);
const untouch = await page.evaluate(() => !!(PCF.league.state.staff2.director.untouchable));
check(untouch === true, 'el botón marca intocable de verdad');
await page.locator('#modal-body [data-action="emp-untouchable"]').click();
await page.waitForTimeout(400);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
await page.evaluate(() => { delete PCF.league.state.staff2.director.exitPending; });

/* ---------- 10. i18n ---------- */
console.log('\n=== 10. i18n ===');
const i18n = await page.evaluate(() => {
  const claves = [
    '{p}, tu {role}, pide una mejora de contrato para renovar: {n} millones al año (+{pct}%).',
    'El {club} quiere llevarse a {p}, tu {role}: le ofrece {n} millones al año (cobra {w}).',
    '{name} ({role}) ha cerrado su marcha al {club}: te quedan {n} jornadas para intentar retenerlo.',
    'Subir a {n} M/año', 'Mantener la oferta estándar', 'Prometer una revisión',
    'Igualar la oferta', 'Dejarle marchar',
    'Intocable', 'marcha anunciada', 'pide una mejora',
    'Recibió una oferta del {club} · {n} al año', 'Aceptó la contraoferta y se quedó · {n} al año',
    'Estimación del financiero', 'retener {r} vs reemplazar {x}',
    'Declarado intocable: ninguna oferta de fuera le llegará.',
  ];
  const out = {};
  ['it', 'fr', 'de', 'pl', 'ru', 'ja', 'zh'].forEach(l => {
    PCF.i18n.setLang(l);
    claves.forEach(k => { (out[l] = out[l] || {})[k] = PCF.i18n.t(k); });
  });
  PCF.i18n.setLang('es');
  return out;
});
const sinTrad = [];
Object.entries(i18n).forEach(([lang, m]) => {
  Object.entries(m).forEach(([k, v]) => { if (!v || v === k) sinTrad.push(`${lang}:${k}`); });
});
check(sinTrad.length === 0, `i18n: claves sin traducir: ${sinTrad.join(', ')}`);
console.log('  i18n OK:', Object.keys(i18n).length, 'idiomas');

/* ---------- resumen ---------- */
console.log('\n=== RESUMEN ===');
console.log(`errores JS: ${errors.length}`);
errors.forEach(e => console.log('  ERR:', e));
console.log(`fallos: ${fails.length}`);
fails.forEach(f => console.log('  FAIL:', f));
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
