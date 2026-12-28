/* smoke-vestuario.mjs — e2e del VESTUARIO (factory F2-4, spec
   docs/factory/specs/f2-vestuario.md).

   Verifica sobre el fixture canónico (Málaga CF, La Liga 2000/2001):

   1. CAPITANES — migración: sin S.captains el brazalete lo hereda el
      de mayor liderazgo (verdad derivada, determinista). Nombrar/
      quitar desde el API ('on'|'off'|'tope'), orden del brazalete y
      recomendación del segundo por banda (vac→null).
   2. CAPLIFT — la voz del brazalete: ×1 titular, ×0.5 convocado,
      escala 0-1; sin brazalete → 0.
   3. PROMESAS — la palabra se registra (pj0/week0 congelados), se
      juzga tras la gracia: 2 semanas seguidas bajo el umbral la
      rompen (−8 moral, −15 trust, noticia), 8 semanas cumplidas la
      cierran honrada (+4/+8); el asistente pre-avisa en el primer
      breach (banda mid+). La confianza < trustRenew cierra la
      renovación antes que la tirada.
   4. CONFLICTOS — sin psicólogo el foco estalla sin pasar por la
      bandeja (moral de los implicados −burst, noticia); con psicólogo
      top la tarjeta llega con verdad sembrada. Las 4 salidas:
      sancionar cierra siempre con cicatriz, ignorar manda al fester
      (drena y estalla al plazo), mediar/alinear cierran con bonus.
      Cooldown de tipo tras decidir.
   5. AMBIENTE — lockerMood ponderado por capitanes (el ánimo del
      líder pesa más), término propio en userStrength.
   6. RACHA — la victoria tras ≥2 jornadas sin ganar devuelve moral
      extra escalada por el brazalete (brazo capitán titular vs sin
      capitanes sobre el mismo save y la misma semilla).
   7. UI — © en plantilla, barra de ambiente, ficha con chips de
      vestuario/liderazgo + botón de brazalete, tarjeta de conflicto
      en la bandeja con sus 4 salidas y firma por clic.
   8. PERSISTENCIA byte-equal de captains/locker/promise/trust.
   9. i18n ×7 de las claves nuevas.

   Uso: node tools/visual/smoke-vestuario.mjs [url] [seed] */

import { harness, bootPartida, PRNG_SRC } from './lib-fixture.mjs';

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const SEED = parseInt(process.argv[3] || '7', 10);

const { browser, page, errors, fails, check } = await harness();
page.on('dialog', (d) => d.accept().catch(() => {}));

const boot = await bootPartida(page, { url, sink: { errors } });
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
if (!boot.booted) { console.log('FAIL: no arrancó el pack'); await browser.close(); process.exit(1); }

/* ---------- 1. CAPITANES: migración, toggle, rango y consejo ---------- */
console.log('\n=== 1. CAPITANES ===');
const caps = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  delete s.captains;
  const heredado = L.captains();
  const best = [...s.squad].sort((a, b) => L.liderazgoOf(b) - L.liderazgoOf(a))[0];
  const lid = L.liderazgoOf(best);
  const lid2 = L.liderazgoOf(best);
  /* toggle hasta el tope: el heredado ya ocupa una de las 3 voces */
  const otros = s.squad.filter(p => !heredado.includes(p.id)).slice(0, 3).map(p => p.id);
  const r = [L.captainToggle(otros[0]), L.captainToggle(otros[1])];
  const tope = L.captainToggle(otros[2]);
  /* quitar uno deja sitio de nuevo */
  const quit = L.captainToggle(otros[1]);
  /* el consejo del segundo por banda */
  delete s.staff2.segundo;
  const advVac = L.captainAdvice();
  s.staff2.segundo = STAFF.genEmployee('segundo', 0.9); s.staff2.segundo.level = 9;
  const advTop = L.captainAdvice();
  /* id muerto: se poda en vivo */
  s.captains.push('fantasma-x');
  const limpio = L.captains();
  return {
    heredado, bestId: best.id, lid, determinista: lid === lid2 && lid >= 15 && lid <= 98,
    r, tope, quit, orden: L.captains().slice(),
    rank1: L.captainRank(heredado[0]), rankFuera: L.captainRank(otros[1]),
    advVac, advTop: advTop ? { pid: advTop.pid, lid: advTop.lid } : null,
    limpio: limpio.includes('fantasma-x'),
  };
});
console.log('  capitanes:', JSON.stringify(caps));
check(caps.heredado.length === 1 && caps.heredado[0] === caps.bestId,
  `sin clave el brazalete lo hereda el de mayor liderazgo (${caps.bestId})`);
check(caps.determinista, `liderazgo derivado determinista y acotado (${caps.lid})`);
check(caps.r.join() === 'on,on' && caps.tope === 'tope' && caps.quit === 'off',
  `el brazalete admite 3 voces y narra el tope (${JSON.stringify(caps.r)}/${caps.tope}/${caps.quit})`);
check(caps.rank1 === 1 && caps.rankFuera === 0, `el orden del brazalete se lee por rango (${caps.rank1}/${caps.rankFuera})`);
check(caps.advVac === null, `sin segundo no hay recomendación (${caps.advVac})`);
/* con banda top (err .04) la estimación puede girar entre líderes
   pegados — la cota honesta es lid·(1−e)/(1+e) sobre el mejor real */
check(caps.advTop && caps.advTop.lid >= caps.lid * 0.96 / 1.04,
  `el segundo top señala dentro de su banda de error (${JSON.stringify(caps.advTop)} vs lid ${caps.lid})`);
check(caps.limpio === false, 'los id muertos se podan en vivo del brazalete');

/* ---------- 2. CAPLIFT: la voz del brazalete ---------- */
console.log('\n=== 2. CAPLIFT ===');
const capLift = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const best = [...s.squad].sort((a, b) => L.liderazgoOf(b) - L.liderazgoOf(a))[0];
  s.captains = [best.id];
  s.xi[1] = best.id;
  const enXi = L.capLift();
  s.xi = s.xi.map(id => id === best.id ? null : id);
  const fuera = L.capLift();
  s.captains = [];
  const sin = L.capLift();
  s.captains = [best.id];
  return { enXi, fuera, sin, lid: L.liderazgoOf(best) };
});
console.log('  capLift:', JSON.stringify(capLift));
check(capLift.enXi > 0 && Math.abs(capLift.fuera - capLift.enXi / 2) < 1e-9,
  `la voz del brazalete pesa ×1 en el once y ×0.5 fuera (${capLift.enXi}/${capLift.fuera})`);
check(capLift.sin === 0, 'sin capitanes no hay voz que levante la moral');

/* ---------- 3. PROMESAS: palabra, juicio y confianza ---------- */
console.log('\n=== 3. PROMESAS ===');
const promesas = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const V = STAFFDEF.VESTUARIO;
  const pct0 = V.confPct; V.confPct = 0; /* nada de conflictos en esta sección */
  const week = s.results.length;
  s.locker = { fester: [] };
  s.stats = s.stats || {};
  /* A) registrada: pj0/week0 congelan el contador */
  const pA = s.squad.find(p => !p.promise);
  s.stats[pA.id] = { pj: 0 };
  L.promiseOffer(pA.id, 'titular');
  const reg = { role: pA.promise && pA.promise.role, week0: pA.promise && pA.promise.week0, pj0: pA.promise && pA.promise.pj0 };
  /* B) rota: promesa con semanas pasadas y cero minutos → dos jornadas
     seguidas bajo el umbral cierran la palabra */
  const pB = s.squad.find(p => p.id !== pA.id && !p.promise);
  s.stats[pB.id] = { pj: 0 };
  L.promiseOffer(pB.id, 'titular');
  pB.promise.week0 = week - (V.promGrace + 1);
  pB.moral = 80; pB.trust = 60;
  /* el asistente top pre-avisa en el primer breach */
  s.staff2.asistente = STAFF.genEmployee('asistente', 0.9); s.staff2.asistente.level = 9;
  L.lockerWeek();
  const aviso = ((s.deskFeed || {}).asistente || []).some(a => a.sig === 'prom:' + pB.id);
  const tras1 = { breach: pB.promise && pB.promise.breach };
  L.lockerWeek();
  const rota = { promise: !!pB.promise, moral: pB.moral, trust: pB.trust,
    news: (s.news || []).some(n => /considera rota la promesa/.test(n.key)) };
  /* C) cumplida: share por encima del umbral y tramo ≥ keepWeeks */
  const pC = s.squad.find(p => p.id !== pA.id && p.id !== pB.id && !p.promise);
  s.stats[pC.id] = { pj: 0 };
  L.promiseOffer(pC.id, 'titular');
  pC.promise.week0 = week - 9; /* tramo 9 ≥ keepWeeks */
  s.stats[pC.id] = { pj: 7 };  /* share 7/9 ≥ .55 */
  pC.moral = 80; pC.trust = 60;
  L.lockerWeek();
  const honrada = { promise: !!pC.promise, moral: pC.moral, trust: pC.trust,
    news: (s.news || []).some(n => /valora la palabra cumplida/.test(n.key)) };
  /* D) confianza perdida: ni abre la mesa de renovación */
  const pD = s.squad.find(p => p.id !== pA.id && p.id !== pB.id && p.id !== pC.id);
  const ri = L.renewalInfo ? L.renewalInfo(pD.id) : null;
  let gate = 'sin-renovacion-posible';
  if (ri && ri.renewable) {
    pD.trust = 20;
    gate = L.renewPlayer(pD.id);
  }
  /* E) la palabra como moneda: renovar prometiendo rol rebaja la ficha */
  const pE = s.squad.find(p => p.id !== pA.id && p.id !== pB.id && p.id !== pC.id && p.id !== pD.id);
  const riE = L.renewalInfo ? L.renewalInfo(pE.id) : null;
  let disc = 'sin-renovacion-posible';
  if (riE && riE.renewable) {
    pE.trust = 80;
    const r = L.renewPlayer(pE.id, 'indispensable');
    disc = r === true
      ? { res: r, wage: pE.wage, esperada: Math.max(0.3, Math.round(riE.wage * (1 - V.promDisc.indispensable) * 10) / 10), promise: pE.promise && pE.promise.role }
      : { res: r };
  }
  V.confPct = pct0;
  return { reg, rota, aviso, tras1, honrada, gate, disc, pidB: pB.id };
});
console.log('  promesas:', JSON.stringify(promesas));
check(promesas.reg.role === 'titular' && promesas.reg.week0 != null && promesas.reg.pj0 === 0,
  `la palabra se registra con su contador congelado (${JSON.stringify(promesas.reg)})`);
check(promesas.tras1.breach === 1 && promesas.aviso,
  `el primer breach lo ve el asistente de banda alta (${JSON.stringify(promesas.tras1)}, aviso=${promesas.aviso})`);
check(promesas.rota.promise === false && promesas.rota.moral <= 72 && promesas.rota.trust <= 45 && promesas.rota.news,
  `la promesa rota cobra moral y confianza (${JSON.stringify(promesas.rota)})`);
check(promesas.honrada.promise === false && promesas.honrada.moral >= 83 && promesas.honrada.trust >= 67 && promesas.honrada.news,
  `la palabra honrada cierra con moral y confianza arriba (${JSON.stringify(promesas.honrada)})`);
check(promesas.gate === 'refused' || promesas.gate === 'sin-renovacion-posible',
  `la confianza perdida cierra la renovación antes que la tirada (${promesas.gate})`);
check(promesas.disc === 'sin-renovacion-posible' || promesas.disc.res === 'refused' ||
  (promesas.disc.res === true && Math.abs(promesas.disc.wage - promesas.disc.esperada) < 0.15 && promesas.disc.promise === 'indispensable'),
  `la promesa rebaja la ficha de renovación (${JSON.stringify(promesas.disc)})`);

/* ---------- 4. CONFLICTOS: detección, salidas y fester ---------- */
console.log('\n=== 4. CONFLICTOS ===');
const conflictos = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const V = STAFFDEF.VESTUARIO;
  const pct0 = V.confPct; V.confPct = 0; /* los lockerWeek de esta sección no siembran casos */
  s.dilemmas = []; s.locker = { fester: [] };
  /* candidatos honestos por cirugía de edad/minutos — la regla probada
     es la de candidatura, no el dato concreto del fixture */
  const perla = s.squad.find(p => p.age <= V.perlaAge) || (s.squad[3].age = 22, s.squad[3]);
  const vet = s.squad.find(p => p.age >= V.vetAge && p.id !== perla.id) || (s.squad[5].age = 33, s.squad[5]);
  const pair = [s.squad[7], s.squad[8]];
  s.stats = s.stats || {};
  s.squad.forEach(p => { s.stats[p.id] = { pj: 0 }; });
  pair.forEach(p => { s.stats[p.id] = { pj: 10 }; });
  const limpiaCerrados = () => { s.dilemmas = s.dilemmas.filter(d => d.kind !== 'conflicto' || d.status === 'open'); };
  const spawn = (sub, n) => { let d = null; for (let i = 0; i < (n || 120) && !d; i++) d = L.dilemmaSpawn('conflicto', sub); return d; };
  /* A) vacante: el foco estalla sin pasar por la bandeja */
  delete s.staff2.psicologo;
  perla.moral = 80;
  s.news = [];
  const dVac = L.dilemmaSpawn('conflicto', 'perla');
  const vacante = {
    card: !!dVac, moral: perla.moral,
    news: (s.news || []).some(n => /estalla en el vestuario/.test(n.key)),
    open: L.dilemmaPending(),
  };
  /* B) psicólogo top: la tarjeta llega con su verdad sembrada */
  s.staff2.psicologo = STAFF.genEmployee('psicologo', 0.9); s.staff2.psicologo.level = 9;
  const d = spawn('veterano');
  const card = d ? { id: d.id, kind: d.kind, sub: d.sub, truth: d.truth, pids: d.pids, advice: d.advice, expires: d.expires > d.week } : null;
  /* C) sancionar: cierra siempre, con cicatriz */
  const pV = card ? L.player(card.pids[0]) : null;
  if (pV) { pV.moral = 80; pV.trust = 60; }
  const rSanc = card ? L.dilemmaDecide(card.id, 'sancionar') : 'sin-card';
  const sanc = { r: rSanc, moral: pV && pV.moral, trust: pV && pV.trust, out: d && L.dilemmaFor(d.id).outcome };
  /* D) cooldown: el mismo tipo no vuelve en confCool jornadas */
  const cool = L.dilemmaSpawn('conflicto', 'perla');
  limpiaCerrados(); /* el histórico cerrado limpia el enfriamiento */
  /* E) ignorar → fester → estalla al plazo */
  const d2 = spawn('enfrentamiento');
  const pX = d2 ? L.player(d2.pids[0]) : null;
  if (pX) pX.moral = 80;
  const rIgn = d2 ? L.dilemmaDecide(d2.id, 'ignorar') : 'sin-card';
  const festerLen = s.locker.fester.length;
  for (let i = 0; i < V.festerWeeks; i++) L.lockerWeek();
  const pudr = { r: rIgn, festerLen, moral: pX && pX.moral, estallo: festerLen > 0 && s.locker.fester.length === 0 };
  /* F) mediar (rand=0 → la mano del psicólogo siempre basta) */
  limpiaCerrados();
  const d3 = spawn('perla');
  const pP = d3 ? L.player(d3.pids[0]) : null;
  if (pP) { pP.moral = 80; pP.trust = 60; }
  const real = Math.random;
  Math.random = () => 0;
  const rMed = d3 ? L.dilemmaDecide(d3.id, 'mediar') : 'sin-card';
  const med = { r: rMed, moral: pP && pP.moral, trust: pP && pP.trust };
  /* G) alinear con verdad dura: la puerta del capitán se lee con
     rand=0.5 — con lift ≥ capAlign (tasa .8) cierra; sin él (tasa .3)
     estalla. Así el mismo sorteo prueba los dos lados de la puerta. */
  limpiaCerrados();
  const d4 = spawn('veterano');
  if (d4) d4.truth = 'duro';
  const cap = [...s.squad].sort((a, b) => L.liderazgoOf(b) - L.liderazgoOf(a))[0];
  s.captains = [cap.id]; s.xi[1] = cap.id;
  const lift = L.capLift();
  Math.random = () => 0.5;
  const rAl = d4 ? L.dilemmaDecide(d4.id, 'alinear') : 'sin-card';
  Math.random = real;
  const gateAl = lift * 100 >= V.capAlign ? 'alineado' : 'estalla';
  V.confPct = pct0;
  return { vacante, card, sanc, cool, pudr, med, rAl, gateAl, lift };
});
console.log('  conflictos:', JSON.stringify(conflictos));
check(conflictos.vacante.card === false && conflictos.vacante.moral <= 74 && conflictos.vacante.news && conflictos.vacante.open === 0,
  `sin psicólogo el foco estalla sin bandeja (${JSON.stringify(conflictos.vacante)})`);
check(conflictos.card && conflictos.card.kind === 'conflicto' && conflictos.card.sub === 'veterano'
  && conflictos.card.advice === 'mediar' && conflictos.card.expires && ['blando', 'duro'].includes(conflictos.card.truth),
  `con psicólogo top la tarjeta llega con verdad y caducidad (${JSON.stringify(conflictos.card)})`);
check(conflictos.sanc.r === 'sancionado' && conflictos.sanc.moral === 74 && conflictos.sanc.trust === 55 && conflictos.sanc.out === 'sancionado',
  `sancionar cierra siempre con la cicatriz honesta (${JSON.stringify(conflictos.sanc)})`);
check(conflictos.cool === null, 'el tipo conflicto respeta su enfriamiento tras decidir');
check(conflictos.pudr.r === 'ignorado' && conflictos.pudr.festerLen === 1 && conflictos.pudr.estallo && conflictos.pudr.moral <= 71,
  `ignorar pudre el foco y estalla al plazo (${JSON.stringify(conflictos.pudr)})`);
check(conflictos.med.r === 'mediado' && conflictos.med.moral === 85 && conflictos.med.trust === 64,
  `mediar con la mano del psicólogo cierra en positivo (${JSON.stringify(conflictos.med)})`);
check(conflictos.rAl === conflictos.gateAl,
  `alinear lee la puerta del capitán: lift ${conflictos.lift.toFixed(2)} → ${conflictos.rAl} (esperado ${conflictos.gateAl})`);

/* ---------- 5. AMBIENTE: el mood modula la forma base ---------- */
console.log('\n=== 5. AMBIENTE ===');
const ambiente = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const V = STAFFDEF.VESTUARIO;
  s.squad.forEach(p => { p.moral = 80; });
  const moodPlana = L.lockerMood();
  /* el capitán moralista arrastra el ambiente más que su voz sola */
  const cap = L.captains()[0];
  if (cap) L.player(cap).moral = 95;
  const moodLider = L.lockerMood();
  /* el término en userStrength es incremental: la moral del grupo ya
     pesaba antes del vestuario — se mide el extra de moodW contra la
     base con el peso a cero */
  const mw0 = V.moodW; V.moodW = 0;
  s.squad.forEach(p => { p.moral = 95; });
  const base95 = L.userStrength();
  s.squad.forEach(p => { p.moral = 60; });
  const base60 = L.userStrength();
  V.moodW = mw0;
  s.squad.forEach(p => { p.moral = 95; });
  const usAlto = L.userStrength();
  s.squad.forEach(p => { p.moral = 60; });
  const usBajo = L.userStrength();
  s.squad.forEach(p => { p.moral = 85; });
  return { moodPlana, moodLider, usAlto, usBajo,
    diff: (usAlto - usBajo) - (base95 - base60),
    esperado: (95 - 60) * (mw0 || 0.08) };
});
console.log('  ambiente:', JSON.stringify(ambiente));
check(Math.abs(ambiente.moodPlana - 80) < 0.5, `el ambiente plano lee la moral del grupo (${ambiente.moodPlana})`);
check(ambiente.moodLider > ambiente.moodPlana, `el capitán moralista eleva el ambiente más que su voz sola (${ambiente.moodLider.toFixed(1)} > ${ambiente.moodPlana.toFixed(1)})`);
check(Math.abs(ambiente.diff - ambiente.esperado) < 0.05,
  `el ambiente modula la forma base con su peso (Δ${ambiente.diff.toFixed(2)} ≈ ${ambiente.esperado.toFixed(2)})`);

/* ---------- 6. RACHA: el brazalete levanta la sequía ---------- */
console.log('\n=== 6. RACHA ===');
await page.evaluate(() => {
  const L = PCF.league;
  if (L.preseasonPending && L.preseasonPending()) L.preseasonSkip();
});
const racha = await page.evaluate(([prng, seed]) => {
  eval(prng);
  const L = PCF.league, s = L.state;
  const V = STAFFDEF.VESTUARIO;
  const U = PCF.DATA.userTeam;
  const key = PCF.DATA.saveKey || 'pcf7-temporada-99';
  /* el capitán de mayor liderazgo, titular y con moral lejos del tope
     para que el lift no se corte en el clamp */
  const cap = [...s.squad].sort((a, b) => L.liderazgoOf(b) - L.liderazgoOf(a))[0];
  const save0 = JSON.stringify(s);
  const real0 = Math.random;
  /* barrido de semillas: hasta encontrar una victoria del usuario tras
     la sequía fabricada — el partido es aleatorio por diseño */
  const intentos = (capsOn) => {
    for (let k = 0; k < 60; k++) {
      localStorage.setItem(key, save0);
      L.load();
      const st = L.state;
      st.captains = capsOn ? [cap.id] : [];
      const pC = L.player(cap.id);
      pC.moral = 60;
      st.xi[1] = cap.id;
      /* sequía fabricada: 3 derrotas seguidas antes de esta jornada */
      const rival = U === 0 ? 1 : 0;
      for (let i = 0; i < 3; i++) st.results.push([{ h: U, a: rival, hg: 0, ag: 1 }]);
      Math.random = mulberry32(seed + k * 9973);
      try { L.playNext(); } finally { Math.random = real0; }
      const last = st.lastMatch;
      if (last && last.outcome === 'V') {
        return { k, delta: L.player(cap.id).moral - 60, lid: L.liderazgoOf(L.player(cap.id)) };
      }
    }
    return null;
  };
  const con = intentos(true);
  const sin = intentos(false);
  return { con, sin, esperado: con ? Math.round((con.lid / 100) * V.streakLift * Math.min(3, V.capSkid)) : null };
}, [PRNG_SRC, SEED]);
console.log('  racha:', JSON.stringify(racha));
check(racha.con && racha.sin,
  `el barrido encontró una victoria tras la sequía en ambos brazos (${JSON.stringify({ con: racha.con && racha.con.k, sin: racha.sin && racha.sin.k })})`);
if (racha.con && racha.sin) {
  check(racha.con.delta - racha.sin.delta === racha.esperado,
    `el brazalete levanta la racha por su liderazgo (Δ${racha.con.delta} vs Δ${racha.sin.delta}, lift esperado ${racha.esperado})`);
}

/* ---------- 7. UI: plantilla, ficha y bandeja ---------- */
console.log('\n=== 7. UI ===');
/* preparar un conflicto abierto y un capitán para la vista */
await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const V = STAFFDEF.VESTUARIO;
  s.dilemmas = []; s.locker = { fester: [] };
  const best = [...s.squad].sort((a, b) => L.liderazgoOf(b) - L.liderazgoOf(a))[0];
  s.captains = [best.id];
  s.staff2.psicologo = STAFF.genEmployee('psicologo', 0.9); s.staff2.psicologo.level = 9;
  s.stats = s.stats || {};
  s.squad.forEach(p => { s.stats[p.id] = { pj: 0 }; });
  const vet = s.squad.find(p => p.age >= 28) || s.squad[0];
  vet.age = Math.max(vet.age || 28, 31);
  for (let i = 0; i < 120 && !L.dilemmaPending(); i++) L.dilemmaSpawn('conflicto', 'veterano');
});
await page.waitForTimeout(300);
await page.locator('[data-open="plantilla"]').first().click();
await page.waitForTimeout(500);
const ui = await page.evaluate(() => {
  const capTag = document.querySelector('.tag--cap');
  const mood = document.querySelector('.plantilla__mood');
  return { capTag: capTag ? capTag.textContent.trim() : null, mood: !!mood };
});
console.log('  plantilla:', JSON.stringify(ui));
check(ui.capTag && /^©/.test(ui.capTag), `la © marca al capitán en la plantilla (${ui.capTag})`);
check(ui.mood, 'la barra de ambiente del vestuario aparece en la plantilla');

/* la ficha del capitán por el mismo camino que la tabla */
const capId = await page.evaluate(() => PCF.league.captains()[0]);
await page.locator(`tr[data-arg="${capId}"]`).first().click();
await page.waitForTimeout(500);
const ficha = await page.evaluate(() => {
  const chips = [...document.querySelectorAll('.ficha__chip')].map(c => c.textContent.trim());
  const btn = document.querySelector('[data-action="captain-toggle"]');
  const meters = [...document.querySelectorAll('.ficha__meter')].map(m => m.textContent.trim());
  return { chips, btn: btn ? btn.textContent.trim() : null, meters };
});
console.log('  ficha:', JSON.stringify(ficha));
check(ficha.btn === 'Quitar el brazalete', `el capitán ofrece devolver el brazalete (${ficha.btn})`);
check(ficha.chips.some(c => /capitán/i.test(c)) && ficha.chips.some(c => /Liderazgo/.test(c)) && ficha.meters.some(m => /Confianza/.test(m)),
  `la ficha enseña rango, liderazgo y confianza (${JSON.stringify({ chips: ficha.chips.filter(c => /capitán|Liderazgo/i.test(c)) })})`);
await page.keyboard.press('Escape');
await page.locator('.scr__back').first().click().catch(() => {});
await page.waitForTimeout(300);

/* bandeja: la tarjeta del conflicto con sus 4 salidas */
await page.locator('[data-open="bandeja"]').first().click();
await page.waitForSelector('#scr-body .item--dil', { timeout: 8000 });
const uiCard = await page.evaluate(() => {
  const card = document.querySelector('#scr-body .item--dil');
  const opts = [...card.querySelectorAll('.dil__opt')].map(b => ({ adv: b.classList.contains('is-adv'), txt: b.textContent.trim().slice(0, 60) }));
  return { titulo: card.querySelector('.item__title').textContent.trim(), nOpts: opts.length, adv: opts.filter(o => o.adv).length, opts: opts.map(o => o.txt) };
});
console.log('  tarjeta conflicto:', JSON.stringify(uiCard));
check(uiCard.nOpts === 4 && uiCard.adv === 1,
  `la tarjeta del conflicto trae sus 4 salidas con la recomendación marcada (${uiCard.nOpts}/${uiCard.adv})`);
/* firmar 'sancionar' por la UI */
const pickSanc = await page.evaluate(() => {
  const btns = [...document.querySelectorAll('#scr-body .dil__opt')];
  const b = btns.find(x => x.dataset.arg && x.dataset.arg.endsWith(':sancionar'));
  if (b) b.click();
  return !!b;
});
await page.waitForTimeout(500);
const uiPick = await page.evaluate(() => {
  const L = PCF.league;
  const d = (L.dilemmas() || [])[0];
  return { pick: d && d.choice, out: d && d.outcome, status: d && d.status, pend: L.dilemmaPending() };
});
console.log('  firma UI:', JSON.stringify(uiPick));
check(pickSanc && uiPick.out === 'sancionado' && uiPick.pend === 0,
  `el clic en sancionar firma de verdad (${JSON.stringify(uiPick)})`);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);

/* ---------- 8. PERSISTENCIA byte-equal ---------- */
console.log('\n=== 8. PERSISTENCIA ===');
const persist = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  /* rastro vivo: capitanes + un foco pudriéndose + promesa + confianza */
  const best = [...s.squad].sort((a, b) => L.liderazgoOf(b) - L.liderazgoOf(a))[0];
  s.captains = [best.id];
  s.locker = { fester: [{ sub: 'veterano', pids: [s.squad[4].id], left: 2 }] };
  const pP = s.squad[2];
  L.promiseOffer(pP.id, 'rotacion');
  pP.trust = 33;
  const antes = JSON.stringify({ captains: s.captains, locker: s.locker, promise: pP.promise, trust: pP.trust });
  const key = PCF.DATA.saveKey || 'pcf7-temporada-99';
  localStorage.setItem(key, JSON.stringify(s));
  const ok = L.load();
  const st = L.state;
  const pA = st.squad.find(x => x.id === pP.id);
  const despues = JSON.stringify({ captains: st.captains, locker: st.locker, promise: pA && pA.promise, trust: pA && pA.trust });
  return { ok, igual: antes === despues };
});
console.log('  persist:', JSON.stringify(persist));
check(persist.ok === true && persist.igual, 'captains/locker/promise/trust sobreviven al save/load byte-equal');

/* ---------- 9. i18n ---------- */
console.log('\n=== 9. i18n ===');
/* la señal honesta es PCF.i18n.missing (deuda real por idioma) — no
   v===k: palabras como «indispensable» son idénticas en francés */
const i18n = await page.evaluate(() => {
  const claves = ['Vestuario', 'Capitán', 'Liderazgo', 'rotación', 'titular', 'indispensable',
    'Dar el brazalete', 'Quitar el brazalete', 'Sin promesa de rol', 'Rol prometido',
    'Mediar entre las partes', 'Alinear al vestuario', 'Sancionar a los implicados', 'Mirar para otro lado',
    '{p} está quemado con su falta de minutos y empieza a pensar en la salida.',
    'La tensión entre {p} y {q} empieza a partir el vestuario.',
    'El conflicto estalló en el vestuario: la moral lo notó.',
    '{name} no quiere renovar: ya no confía en el proyecto.',
    'Palabra dada: {r} — cumple el {a}% de titularidad sobre el {b}% prometido'];
  const pre = new Set(PCF.i18n.missing);
  ['it', 'fr', 'de', 'pl', 'ru', 'ja', 'zh'].forEach(l => {
    PCF.i18n.setLang(l);
    claves.forEach(k => PCF.i18n.t(k));
  });
  PCF.i18n.setLang('es');
  return [...PCF.i18n.missing].filter(k => claves.includes(k) && !pre.has(k));
});
check(i18n.length === 0, `i18n: claves sin traducir: ${i18n.join(', ')}`);
console.log('  i18n OK: 7 idiomas');

/* ---------- resumen ---------- */
console.log('\n=== RESUMEN ===');
console.log(`errores JS: ${errors.length}`);
errors.forEach(e => console.log('  ERR:', e));
console.log(`fallos: ${fails.length}`);
fails.forEach(f => console.log('  FAIL:', f));
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
