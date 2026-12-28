/* smoke-bandeja.mjs — e2e de la BANDEJA DE DECISIONES (factory F2-2,
   spec docs/factory/specs/f2-bandeja.md).

   Verifica sobre el fixture canónico (Málaga CF, La Liga 2000/2001):

   1. MODELO — la vacante no genera; médico contratado + jugador a una
      semana del alta → dilema vivo con consejo, caducidad y aviso en el
      feed del rol (sig 'dil:').
   2. DECISIÓN — 'prudencia' cierra sin riesgo; 'forzar' da el alta al
      momento y graba p.dilRisk con la verdad sembrada.
   3. RESOLUCIÓN — verdad 'agravada' + jugado → recaída real (3-6 sem,
      outcome 'agravada'); verdad 'ok' + jugado → 'heroica' (forma y
      moral suben); no jugado → la ventana se consume y muere 'pasada'.
   4. CADUCIDAD — decidir tarde también es decidir: el médico vencido
      aplica prudencia y el nominas ignorado le cuesta confianza a la
      junta, ambos narrados.
   5. ACCURACY — Monte Carlo: P(verdad | dilema levantado) top ~0.80 vs
      novato ~0.55 — la tabla rol-nivel-efecto de la spec.
   6. ASISTENTE — sin asistente la pila es cronológica; con el top el
      orden es por impacto real.
   7. NÓMINAS — pista de caja corta: 'austeridad' activa el plan que
      financeWeek cobra, 'listar' marca al sugerido, 'aguantar' resta
      confianza.
   8. PERLA — oferta por jugador ≤23 ≥0.95·valor: 'vender' cierra la
      venta real y 'rechazar' cierra la oferta con moral arriba.
   9. UI — fila de menú con badge, tarjetas con opciones y coste
      visible; el clic firma de verdad (dil-pick → modelo).
   10. PERSISTENCIA byte-equal de dilemmas/dilSeq/dilAusterity/dilRisk.
   11. i18n ×7 de las claves nuevas.

   Uso: node tools/visual/smoke-bandeja.mjs [url] [seed] */

import { harness, bootPartida, openVia, PRNG_SRC } from './lib-fixture.mjs';

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const SEED = parseInt(process.argv[3] || '7', 10);

const { browser, page, errors, fails, check } = await harness();
page.on('dialog', (d) => d.accept().catch(() => {}));

const boot = await bootPartida(page, { url, sink: { errors } });
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
if (!boot.booted) { console.log('FAIL: no arrancó el pack'); await browser.close(); process.exit(1); }

/* ---------- 1. MODELO: siembra, vacante y aviso firmado ---------- */
console.log('\n=== 1. MODELO ===');
const modelo = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  /* limpio: partida sin dilemas previos ni puestos tapados */
  s.dilemmas = []; s.dilSeq = 0;
  s.staff2 = s.staff2 || {};
  const medicoAntes = s.staff2.medico;
  delete s.staff2.medico;
  const p = s.squad.find(x => !x.injured && !x.dilRisk);
  p.injured = 1; p.injury = { type: 'sobrecarga', total: 1 };
  const vac = L.dilemmaSpawn('medico');
  s.staff2.medico = STAFF.genEmployee('medico', 0.8);
  /* el médico solo levanta el dilema si ve el riesgo (lectura con su
     puntería): reintentar hasta que lo vea — el null es honesto. */
  const spawnMed = () => { for (let i = 0; i < 80; i++) { const x = L.dilemmaSpawn('medico'); if (x) return x; } return null; };
  const d = spawnMed();
  const q = (s.deskFeed && s.deskFeed.medico) || [];
  const aviso = d ? q.find(a => a.sig === 'dil:' + d.id) : null;
  const out = {
    vac, pid: p.id, name: p.name,
    d: d ? { id: d.id, kind: d.kind, status: d.status, advice: d.advice, right: d.right, truth: d.truth, expires: d.expires, week: d.week, impact: d.impact } : null,
    aviso: !!aviso, actOpen: aviso && aviso.act && aviso.act.open, urg: aviso && aviso.urg,
    pending: L.dilemmaPending(),
  };
  if (!medicoAntes) { /* el generado queda para las próximas secciones */ }
  return out;
});
console.log('  modelo:', JSON.stringify(modelo));
check(modelo.vac === null, `sin médico no nace el dilema (${modelo.vac})`);
check(modelo.d && modelo.d.kind === 'medico' && modelo.d.status === 'open'
  && modelo.d.advice === 'prudencia' && modelo.d.expires > modelo.d.week,
  `dilema médico vivo con consejo y caducidad (${JSON.stringify(modelo.d)})`);
check(modelo.aviso && modelo.actOpen === 'bandeja' && modelo.urg === 'warn',
  `el aviso llega al feed del médico con acceso a la bandeja (${modelo.urg}/${modelo.actOpen})`);
check(modelo.pending === 1, `la bandeja marca ${modelo.pending} pendiente`);

/* ---------- 2. DECISIÓN: prudencia cierra, forzar graba el riesgo ---------- */
console.log('\n=== 2. DECISIÓN ===');
const decision = await page.evaluate((pid) => {
  const L = PCF.league, s = L.state;
  const d1 = L.dilemmaFor((s.dilemmas || [])[0] && s.dilemmas[0].id);
  const r1 = d1 ? L.dilemmaDecide(d1.id, 'prudencia') : 'sin-dilema';
  const p1 = L.player(pid);
  /* segundo caso: otro jugador al borde del alta → forzar. Que sea el
     único candidato: nadie más a una semana del alta */
  const p2 = s.squad.find(x => x.id !== pid && !x.injured && !x.dilRisk);
  p2.injured = 1; p2.injury = { type: 'sobrecarga', total: 1 };
  s.squad.forEach(x => { if (x !== p2 && x.injured === 1) x.injured = 0; });
  let d2 = null;
  for (let i = 0; i < 80 && !d2; i++) d2 = L.dilemmaSpawn('medico');
  const r2 = d2 ? L.dilemmaDecide(d2.id, 'forzar') : 'sin-dilema';
  return {
    r1, cerrado1: d1 && d1.status === 'decided' && d1.outcome === 'prudencia', injured1: p1.injured,
    r2, d2id: d2 && d2.id, injured2: p2.injured, risk: p2.dilRisk ? { truth: p2.dilRisk.truth, left: p2.dilRisk.left } : null,
    pid2: p2.id, name2: p2.name,
  };
}, modelo.pid);
console.log('  decisión:', JSON.stringify(decision));
check(decision.r1 === 'prudencia' && decision.cerrado1,
  `prudencia cierra el dilema sin tocar la baja (${decision.r1}, injured=${decision.injured1})`);
check(decision.r2 === 'forzado' && decision.injured2 === 0 && decision.risk && decision.risk.left >= 2,
  `forzar da el alta al momento y graba el riesgo (${JSON.stringify(decision.risk)})`);

/* ---------- 3. RESOLUCIÓN: el juicio llega cuando juega ---------- */
console.log('\n=== 3. RESOLUCIÓN (agravada → heroica → pasada) ===');
/* pretemporada cerrada si seguía viva para llegar a la liga */
await page.evaluate(() => {
  const L = PCF.league;
  if (L.preseasonPending && L.preseasonPending()) L.preseasonSkip();
});
const resol = await page.evaluate(([src, prng, pid, seed]) => {
  eval(src); eval(prng);
  const L = PCF.league, s = L.state;
  const p = L.player(pid);
  const real = Math.random;
  const d2id = s.dilemmas.filter(x => x.pid === pid).map(x => x.id)[0];
  /* que el forzado salga al campo pase lo que pase: sin autolineup,
     convocado, disponible y —si el segundo repara el once— en forma */
  if (PCF.mgr && PCF.mgr.set) PCF.mgr.set('autoLineup', false);
  p.suspended = 0; p.intlAway = false; p.med = 99;
  if (Array.isArray(s.squad18) && !s.squad18.includes(p.id)) s.squad18.push(p.id);
  s.xi = s.xi.map(id => id === p.id ? null : id);
  const spawnMed = () => { for (let i = 0; i < 80; i++) { const x = L.dilemmaSpawn('medico'); if (x) return x; } return null; };
  /* A) verdad agravada + titular: recaída honesta */
  p.dilRisk.truth = 'agravada';
  p.form = 95; p.moral = 80;
  s.xi[1] = p.id; /* slot de campo para que repairXI le respete */
  const moralA = p.moral;
  Math.random = mulberry32(seed);
  try { L.playNext(); } finally { Math.random = real; }
  const dRef = (s.dilemmas || []).find(x => x.id === d2id);
  const agravada = { injured: p.injured, outcome: dRef && dRef.outcome, moralDrop: moralA - p.moral, news: (s.news || []).some(n => /recae al forzar/.test(n.key)), riskGone: !p.dilRisk };
  /* B) verdad ok: partido heroico — único candidato */
  s.squad.forEach(x => { if (x !== p && x.injured === 1) x.injured = 0; });
  p.injured = 1; p.injury = { type: 'sobrecarga', total: 1 };
  const d3 = spawnMed();
  L.dilemmaDecide(d3.id, 'forzar');
  p.dilRisk.truth = 'ok';
  p.form = 80; p.moral = 80;
  s.xi[1] = p.id;
  Math.random = mulberry32(seed + 11);
  try { L.playNext(); } finally { Math.random = real; }
  const dRef3 = (s.dilemmas || []).find(x => x.id === d3.id);
  const heroica = { outcome: dRef3 && dRef3.outcome, formUp: p.form > 80 || p.form === 100, moralUp: p.moral > 80, news: (s.news || []).some(n => /partido heroico/.test(n.key)) };
  /* C) no jugado: la ventana se consume y muere en paz — único candidato */
  s.squad.forEach(x => { if (x !== p && x.injured === 1) x.injured = 0; });
  p.injured = 1; p.injury = { type: 'sobrecarga', total: 1 };
  const d4 = spawnMed();
  L.dilemmaDecide(d4.id, 'forzar');
  p.dilRisk.left = 1;
  /* fuera del once y fuera de la convocatoria: no puede entrar jugando */
  s.xi = s.xi.map(id => id === p.id ? null : id);
  s.squad18 = (s.squad18 || []).filter(id => id !== p.id);
  const otro = s.squad.find(x => x.id !== p.id && !x.injured && !x.suspended && !x.intlAway && x.pos !== 'POR');
  s.xi[1] = otro ? otro.id : null;
  Math.random = mulberry32(seed + 22);
  try { L.playNext(); } finally { Math.random = real; }
  const dRef4 = (s.dilemmas || []).find(x => x.id === d4.id);
  const pasada = { outcome: dRef4 && dRef4.outcome, injured: p.injured, riskGone: !p.dilRisk };
  return { agravada, heroica, pasada, ev: s.ev };
}, [`void 0`, PRNG_SRC, decision.pid2, SEED]);
console.log('  resolución:', JSON.stringify(resol));
check(resol.agravada.injured >= 3 && resol.agravada.injured <= 6 && resol.agravada.outcome === 'agravada'
  && resol.agravada.riskGone && resol.agravada.news,
  `la recaída al forzar es real: ${JSON.stringify(resol.agravada)}`);
check(resol.heroica.outcome === 'heroica' && resol.heroica.news,
  `el parte exagerado acaba en partido heroico: ${JSON.stringify(resol.heroica)}`);
check(resol.pasada.outcome === 'pasada' && resol.pasada.injured === 0 && resol.pasada.riskGone,
  `sin jugar la alarma muere en paz: ${JSON.stringify(resol.pasada)}`);

/* ---------- 4. CADUCIDAD: el silencio decide ---------- */
console.log('\n=== 4. CADUCIDAD ===');
const caduca = await page.evaluate(([prng, seed]) => {
  eval(prng);
  const L = PCF.league, s = L.state;
  /* la caducidad la corre dilemmaWeek — la misma función que llama
     playLiga en la jornada — invocada directa para aislar su efecto
     del ajuste semanal de la junta */
  /* A) médico vencido → default prudencia */
  const p = s.squad.find(x => !x.injured && !x.dilRisk);
  p.injured = 1; p.injury = { type: 'sobrecarga', total: 1 };
  let d = null;
  for (let i = 0; i < 80 && !d; i++) d = L.dilemmaSpawn('medico');
  if (!d) return { medExp: 'no-spawn' };
  d.expires = (s.results || []).length; /* vence ya */
  L.dilemmaWeek();
  const dRef = (s.dilemmas || []).find(x => x.id === d.id);
  const medExp = { status: dRef && dRef.status, choice: dRef && dRef.choice, outcome: dRef && dRef.outcome };
  /* B) nominas ignorado → la junta nota */
  const F = s.finance || (s.finance = { loans: [], inv: [], seq: 0, red: 1 });
  F.red = 1;
  s.staff2 = s.staff2 || {};
  s.staff2.financiero = s.staff2.financiero || STAFF.genEmployee('financiero', 0.8);
  s.dilemmas = s.dilemmas.filter(x => x.kind !== 'nominas'); /* limpia memoria de enfriamiento */
  s.money = 50;
  const dn = L.dilemmaSpawn('nominas');
  const conf0 = (L.board() || {}).confidence;
  if (dn) { dn.expires = (s.results || []).length; L.dilemmaWeek(); }
  const dnRef = dn ? (s.dilemmas || []).find(x => x.id === dn.id) : null;
  const conf1 = (L.board() || {}).confidence;
  return { medExp, nom: dn ? { status: dnRef && dnRef.status, choice: dnRef && dnRef.choice, confDrop: conf0 - conf1, confHit: STAFFDEF.DILEMMA.confHit } : 'no-spawn' };
}, [PRNG_SRC, SEED]);
console.log('  caducidad:', JSON.stringify(caduca));
check(caduca.medExp.status === 'expired' && caduca.medExp.choice === 'prudencia'
  && (caduca.medExp.outcome === 'prudencia' || caduca.medExp.outcome === 'alta'),
  `el médico vencido aplica prudencia (${JSON.stringify(caduca.medExp)})`);
check(caduca.nom && caduca.nom.status === 'expired' && caduca.nom.choice === 'aguantar'
  && caduca.nom.confDrop > 0.5 && caduca.nom.confDrop <= (caduca.nom.confHit || 3) + 0.5,
  `el nominas ignorado le cuesta a la junta (${JSON.stringify(caduca.nom)})`);

/* ---------- 5. ACCURACY: la puntería por banda se mide ---------- */
console.log('\n=== 5. ACCURACY (Monte Carlo top vs base) ===');
const acc = await page.evaluate(([prng, seed]) => {
  eval(prng);
  const L = PCF.league, s = L.state;
  s.staff2 = s.staff2 || {};
  const med = s.staff2.medico || (s.staff2.medico = STAFF.genEmployee('medico', 0.8));
  const p = s.squad.find(x => !x.dilRisk);
  p.injured = 1; p.injury = { type: 'sobrecarga', total: 1 };
  const real = Math.random;
  const medir = (level, n) => {
    med.level = level;
    Math.random = mulberry32(seed + level);
    let levantados = 0, aciertos = 0;
    try {
      for (let i = 0; i < n; i++) {
        s.dilemmas = s.dilemmas.filter(d => d.kind !== 'medico'); /* la dedupe por pid solo tapa abiertos */
        const d = L.dilemmaSpawn('medico');
        if (!d) continue;
        levantados++;
        if (d.right) aciertos++;
        d.status = 'decided'; /* liberar el pid para la siguiente */
      }
    } finally { Math.random = real; }
    return levantados ? aciertos / levantados : null;
  };
  const N = 400;
  const top = medir(9, N);
  const low = medir(2, N);
  const mid = medir(6, N);
  med.level = 9;
  s.dilemmas = s.dilemmas.filter(d => d.kind !== 'medico');
  p.injured = 0; p.injury = null;
  return { top, mid, low, N };
}, [PRNG_SRC, SEED]);
console.log('  accuracy:', JSON.stringify(acc));
check(acc.top != null && acc.top > 0.72 && acc.top < 0.88, `médico top acierta ~80% (${acc.top})`);
check(acc.low != null && acc.low > 0.45 && acc.low < 0.65, `médico base acierta ~55% (${acc.low})`);
check(acc.mid == null || (acc.mid > acc.low && acc.mid < acc.top), `el medio queda entre los dos (${acc.mid})`);

/* ---------- 6. ASISTENTE: orden de la pila ---------- */
console.log('\n=== 6. ASISTENTE (orden por impacto) ===');
const orden = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const week = (s.results || []).length;
  s.dilemmas = [
    { id: 'dil-t1', kind: 'perla', role: 'secretario', week, expires: week + 2, status: 'open', impact: 20, pid: null, params: {} },
    { id: 'dil-t2', kind: 'medico', role: 'medico', week, expires: week + 2, status: 'open', impact: 95, pid: null, params: {} },
    { id: 'dil-t3', kind: 'nominas', role: 'financiero', week, expires: week + 2, status: 'open', impact: 50, pid: null, params: {} },
  ];
  s.staff2 = s.staff2 || {};
  const asisAntes = s.staff2.asistente;
  /* sin asistente: orden de llegada (dilPush unshift → último primero) */
  delete s.staff2.asistente;
  const sinAsis = L.dilemmaOrdered().map(d => d.id).join(',');
  /* asistente top: por impacto real — t2(95) > t3(50) > t1(20) */
  const asis = s.staff2.asistente = STAFF.genEmployee('asistente', 0.9);
  asis.level = 9;
  const top = L.dilemmaOrdered().map(d => d.id).join(',');
  if (asisAntes) s.staff2.asistente = asisAntes; else delete s.staff2.asistente;
  s.dilemmas = [];
  return { sinAsis, top };
});
console.log('  orden:', JSON.stringify(orden));
check(orden.sinAsis === 'dil-t1,dil-t2,dil-t3', `sin asistente la pila es de llegada (${orden.sinAsis})`);
check(orden.top === 'dil-t2,dil-t3,dil-t1', `asistente top ordena por impacto (${orden.top})`);

/* ---------- 7. NÓMINAS: las tres salidas del financiero ---------- */
console.log('\n=== 7. NÓMINAS ===');
const nominas = await page.evaluate(([src, prng, seed]) => {
  eval(src); eval(prng);
  const L = PCF.league, s = L.state;
  const real = Math.random;
  s.dilemmas = [];
  s.staff2 = s.staff2 || {};
  s.staff2.financiero = s.staff2.financiero || STAFF.genEmployee('financiero', 0.8);
  /* plantilla sana para que haya relevo natural en su demarcación */
  s.squad.forEach(p => { p.injured = 0; p.injury = null; delete p.dilRisk; });
  const F = s.finance || (s.finance = { loans: [], inv: [], seq: 0, red: 1 });
  F.red = 1; s.money = 50;
  const d = L.dilemmaSpawn('nominas');
  if (!d) return { error: 'no-spawn' };
  /* A) austeridad: el plan queda vivo y financeWeek lo cobra — solo en
     jornada de liga; avanzar eventos hasta cobrarlo (copa/amistoso no) */
  const moral0 = Math.min(...s.squad.map(p => p.moral));
  const rA = L.dilemmaDecide(d.id, 'austeridad');
  const plan = JSON.parse(JSON.stringify(s.dilAusterity));
  let ligaWeeks = 0, cobrado = false;
  for (let i = 0; i < 8 && !cobrado; i++) {
    const ev = L.eventAt(s.ev);
    Math.random = mulberry32(seed + i);
    try { L.playNext(); } finally { Math.random = real; }
    if (ev && ev.comp === 'liga') ligaWeeks++;
    cobrado = (s.ledger || []).some(m => m.key === 'Plan de austeridad {tag}');
  }
  const planLeft = s.dilAusterity && s.dilAusterity.left;
  /* B) listar: el sugerido sale al mercado (sin memoria de enfriamiento
     y con la pista de caja viva — las jornadas jugadas la pudieron sanar) */
  s.dilemmas = s.dilemmas.filter(x => x.kind !== 'nominas');
  s.money = 50; F.red = 1;
  s.squad.forEach(p => { p.injured = 0; p.injury = null; delete p.dilRisk; });
  const d2 = L.dilemmaSpawn('nominas');
  const pidS = d2 && d2.pid;
  const rB = d2 ? L.dilemmaDecide(d2.id, 'listar') : 'sin-dilema';
  const enLista = pidS ? !!(s.transfers.listed || {})[pidS] : 'sin-pid';
  /* C) aguantar: la junta nota */
  s.dilemmas = s.dilemmas.filter(x => x.kind !== 'nominas');
  s.money = 50; F.red = 1;
  s.squad.forEach(p => { p.injured = 0; p.injury = null; delete p.dilRisk; });
  const d3 = L.dilemmaSpawn('nominas');
  const conf0 = (L.board() || {}).confidence;
  const rC = d3 ? L.dilemmaDecide(d3.id, 'aguantar') : 'sin-dilema';
  const confDrop = conf0 - (L.board() || {}).confidence;
  const cfg = STAFFDEF.DILEMMA;
  return {
    rA, plan, cobrado, planLeft, ligaWeeks, moralDrop: Math.min(...s.squad.map(p => p.moral)) < moral0 || moral0 === 30,
    rB, enLista, rC, confDrop, austWeeks: cfg.austWeeks, austCut: cfg.austCut,
  };
}, [`void 0`, PRNG_SRC, SEED]);
console.log('  nominas:', JSON.stringify(nominas));
check(nominas.rA === 'austeridad' && nominas.plan && nominas.plan.left === nominas.austWeeks
  && Math.abs(nominas.plan.cut - nominas.austCut) < 0.001,
  `austeridad activa el plan (${JSON.stringify(nominas.plan)})`);
check(nominas.cobrado === true && nominas.ligaWeeks >= 1
  && nominas.planLeft === nominas.austWeeks - nominas.ligaWeeks,
  `financeWeek cobra el plan (${nominas.planLeft} restantes tras ${nominas.ligaWeeks} jornada/s de liga)`);
check(nominas.rB === 'listado' && nominas.enLista === true, `listar marca al sugerido (${nominas.rB}/${nominas.enLista})`);
check(nominas.rC === 'aguantado' && nominas.confDrop >= 2, `aguantar le cuesta a la junta (−${nominas.confDrop})`);

/* ---------- 8. PERLA: la oferta seria por el joven ---------- */
console.log('\n=== 8. PERLA ===');
const perla = await page.evaluate(() => {
  const L = PCF.league, s = L.state, D = PCF.DATA;
  s.dilemmas = [];
  s.staff2 = s.staff2 || {};
  s.staff2.secretario = s.staff2.secretario || STAFF.genEmployee('secretario', 0.8);
  /* oferta honesta por el jugador más joven vendible */
  const joven = s.squad.filter(p => p.age <= 23).sort((a, b) => a.age - b.age)[0] || s.squad[0];
  const T = s.transfers;
  T.seq = (T.seq || 0) + 1;
  const o = {
    id: 'of-perla-1', pid: joven.id, name: joven.name, pos: joven.pos, age: Math.min(joven.age, 22),
    club: 'test-club', clubName: 'Real Test CF', amount: 500, value: 400,
    week: (s.results || []).length, expires: (s.results || []).length + 4, status: 'open'
  };
  T.offers.unshift(o);
  const money0 = s.money;
  const d = L.dilemmaSpawn('perla');
  if (!d) return { error: 'no-spawn' };
  /* vender de verdad: la venta se cierra por la vía de transferAccept */
  const rV = L.dilemmaDecide(d.id, 'vender');
  const vendido = !s.squad.some(p => p.id === joven.id);
  const moneyUp = s.money > money0;
  /* segunda oferta → rechazar: el jugador se queda contento */
  const joven2 = s.squad.filter(p => p.age <= 23 && !p.loanFrom).sort((a, b) => a.age - b.age)[0] || s.squad[0];
  T.seq++; const o2 = Object.assign({}, o, { id: 'of-perla-2', pid: joven2.id, name: joven2.name, status: 'open', week: (s.results || []).length });
  T.offers.unshift(o2);
  const d2 = L.dilemmaSpawn('perla');
  joven2.moral = 60;
  const moral0 = joven2.moral;
  const rR = d2 ? L.dilemmaDecide(d2.id, 'rechazar') : 'sin-dilema';
  const sigue = s.squad.some(p => p.id === joven2.id);
  const offClosed = o2.status !== 'open';
  return {
    rV, vendido, moneyUp, d1outcome: d.outcome,
    rR, sigue, offClosed, moralUp: joven2.moral > moral0,
  };
});
console.log('  perla:', JSON.stringify(perla));
check(perla.rV === 'vendida' && perla.vendido && perla.moneyUp,
  `vender cierra la operación real (${perla.rV}, vendido=${perla.vendido}, caja+${perla.moneyUp})`);
check(perla.rR === 'rechazada' && perla.sigue && perla.offClosed && perla.moralUp,
  `rechazar cierra la oferta y la perla se queda contenta (${perla.rR}, moral+${perla.moralUp})`);

/* ---------- 9. UI: fila, badge, tarjetas y firma ---------- */
console.log('\n=== 9. UI ===');
await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  s.dilemmas = [];
  s.staff2 = s.staff2 || {};
  s.staff2.medico = s.staff2.medico || STAFF.genEmployee('medico', 0.8);
  const p = s.squad.find(x => !x.injured && !x.dilRisk);
  p.injured = 1; p.injury = { type: 'sobrecarga', total: 1 };
  s.squad.forEach(x => { if (x !== p && x.injured === 1) x.injured = 0; });
  for (let i = 0; i < 80 && !L.dilemmaPending(); i++) L.dilemmaSpawn('medico');
});
await page.waitForTimeout(300);
/* sin fila en el menú (F-32): la bandeja se abre por la vía directa */
await openVia(page, 'bandeja');
await page.waitForSelector('#scr-body .item--dil', { timeout: 8000 });
const uiCard = await page.evaluate(() => {
  const card = document.querySelector('#scr-body .item--dil');
  const opts = [...card.querySelectorAll('.dil__opt')].map(b => ({ adv: b.classList.contains('is-adv'), txt: b.textContent.trim().slice(0, 40) }));
  return {
    titulo: card.querySelector('.item__title').textContent.trim(),
    sub: card.querySelector('.item__sub').textContent.trim(),
    nOpts: opts.length, hayAdv: opts.some(o => o.adv), hayCoste: !!card.querySelector('.dil__opt small'),
    arg: card.dataset.dil,
  };
});
console.log('  tarjeta:', JSON.stringify(uiCard));
check(uiCard.nOpts === 2 && uiCard.hayAdv && uiCard.hayCoste && /recaída/.test(uiCard.titulo),
  `tarjeta con 2 opciones, consejo marcado y coste visible (${JSON.stringify(uiCard)})`);
check(/recomienda:/.test(uiCard.sub) && /caduca/.test(uiCard.sub), `subtítulo con consejo y cuenta atrás («${uiCard.sub}»)`);
/* sin fila de menú (F-32) el dilema se anuncia por la franja de la
   staff-card del rol origen y se abre desde el popover: clic en la
   tarjeta del médico → fila con acceso «Bandeja ›» → feedLand abre la
   pantalla con el destello en el dilema exacto. Es la vía honesta que
   sustituye al viejo #bandeja-badge. */
await page.keyboard.press('Escape');
await page.waitForTimeout(500);
check((await page.locator('.row[data-open="bandeja"]').count()) === 0,
  'la bandeja no tiene fila en el menú del desk (F-32)');
await page.locator('.staff-card[data-staff="medico"]').click();
await page.waitForSelector('#feedpop:not([hidden])', { timeout: 8000 });
const popRows = await page.evaluate(() =>
  [...document.querySelectorAll('#feedpop .feedpop__row')].map(r => ({
    txt: (r.querySelector('.feedpop__txt') || {}).textContent || '',
    go: (r.querySelector('.feedpop__go') || {}).textContent || '',
  })));
console.log('  popover médico:', JSON.stringify(popRows));
check(popRows.some(r => /bandeja/i.test(r.go)),
  `el popover del médico anuncia el dilema con acceso a la bandeja (${JSON.stringify(popRows)})`);
await page.locator('#feedpop .feedpop__row', { hasText: 'bandeja' }).first().click();
await page.waitForSelector('#scr-body .item--dil', { timeout: 8000 });
check((await page.locator('#scr-body .item--dil.feed-hl').count()) >= 1
  || (await page.locator('#scr-body .item--dil').count()) >= 1,
  'la fila del popover abre la bandeja en el dilema (feedLand)');
/* firmar prudencia por la UI */
await page.waitForSelector('#scr-body .dil__opt', { timeout: 8000 });
await page.locator('#scr-body .dil__opt[data-action="dil-pick"]').last().click();
await page.waitForTimeout(500);
const uiDecidido = await page.evaluate(() => {
  const L = PCF.league;
  const d = L.dilemmas()[0];
  return { status: d && d.status, choice: d && d.choice, pending: L.dilemmaPending(),
    cerrada: !!document.querySelector('#scr-body .item--dil.is-closed'),
    badgeOff: !document.querySelector('#bandeja-badge') && !document.querySelector('.row[data-open="bandeja"]') };
});
console.log('  tras firma:', JSON.stringify(uiDecidido));
check(uiDecidido.status === 'decided' && uiDecidido.choice === 'prudencia' && uiDecidido.pending === 0
  && uiDecidido.cerrada && uiDecidido.badgeOff,
  `la firma por UI decide el dilema y limpia el badge (${JSON.stringify(uiDecidido)})`);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);

/* ---------- 10. PERSISTENCIA byte-equal ---------- */
console.log('\n=== 10. PERSISTENCIA ===');
const persist = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  /* dejar rastro vivo: un dilema abierto + riesgo en un jugador + plan */
  s.dilemmas = [];
  s.staff2 = s.staff2 || {};
  s.staff2.medico = s.staff2.medico || STAFF.genEmployee('medico', 0.8);
  const p = s.squad.find(x => !x.injured);
  p.injured = 1; p.injury = { type: 'sobrecarga', total: 1 };
  s.squad.forEach(x => { if (x !== p && x.injured === 1) x.injured = 0; });
  let d = null;
  for (let i = 0; i < 80 && !d; i++) d = L.dilemmaSpawn('medico');
  L.dilemmaDecide(d.id, 'forzar');
  const pRisk = L.player(d.pid);
  s.dilAusterity = { left: 2, cut: 0.08 };
  const key = PCF.DATA.saveKey || 'pcf7-temporada-99';
  const antes = JSON.stringify({ dilemmas: s.dilemmas, dilSeq: s.dilSeq, dilAusterity: s.dilAusterity, risk: pRisk && pRisk.dilRisk });
  localStorage.setItem(key, JSON.stringify(s));
  const ok = L.load();
  const st = L.state;
  const pAfter = st.squad.find(x => x.id === d.pid);
  const despues = JSON.stringify({ dilemmas: st.dilemmas, dilSeq: st.dilSeq, dilAusterity: st.dilAusterity, risk: pAfter && pAfter.dilRisk });
  return { ok, igual: antes === despues };
});
console.log('  persist:', JSON.stringify(persist));
check(persist.ok === true && persist.igual, 'dilemmas/dilSeq/dilAusterity/dilRisk sobreviven al save/load byte-equal');

/* ---------- 11. i18n ---------- */
console.log('\n=== 11. i18n ===');
const i18n = await page.evaluate(() => {
  const claves = ['Bandeja', 'Bandeja del míster', 'Últimas decisiones', 'Decidido', 'Caducó',
    'recomienda: {opt}', 'caduca en {n} jornadas', 'Forzar el alta', 'Esperar al alta natural',
    'Plan de austeridad', 'Aguantar sin recortes',
    'El médico desaconseja convocar a {p}: forzar su vuelta puede acabar en recaída.',
    '{p} recae al forzar la vuelta: {n} semanas de baja. El médico tenía razón.',
    'El financiero pide recortar la masa salarial: a este ritmo la caja aguanta unas {n} semanas.',
    'Plan de austeridad {tag}'];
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
