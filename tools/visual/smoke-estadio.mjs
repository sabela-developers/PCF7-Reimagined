/* smoke-estadio.mjs — e2e del RECINTO VIVO (factory F-14,
   spec docs/factory/specs/estadio.md).

   Verifica obras con duración, merma de aforo, césped degradable y
   techos estructurales end-to-end sobre el fixture canónico (Málaga CF,
   La Liga 2000/2001 — La Rosaleda documentada en el pack):

   1. API: S.stadium {works, debts, pitch, seq, capMax, pitchWarned},
      exports stadium/stadiumState/stadiumCatalog/buyUpgrade/
      effectiveCapacity, STAFFDEF.STADIUM y los consumidores de
      stafftree (estadio_mejor → gateEstimate, mantenimiento_barato →
      stadiumCatalog; las especies huérfanas del instalaciones ya con
      ancla compat).
   2. TECHO: capMax = recinto real del pack (stadiumReal) con el margen
      capMul cuando lo hay; los tramos del catálogo respetan el
      margen — nunca se ofrece lo que la estructura no admite.
   3. OBRA CON DURACIÓN: adjudicar no aplica nada al instante, la
      cuenta atrás corre cada jornada de liga y al cerrarse sube el
      aforo / entra la mejora / el césped vuelve.
   4. MERMA: mientras la obra de grada está en curso el aforo efectivo
      pierde el 10% (menos con buen encargado) y la taquilla lo siente.
   5. CÉSPED: los partidos en casa lo desgastan, el terreno castigado
      sube el riesgo de lesión solo en casa, y la renovación lo
      devuelve a su estado.
   6. TOPE: una obra simultánea (dos con encargado de nivel alto) y la
      vacante solo deja la mejora básica de aforo.
   7. PLAZOS: el financiero medio/alto habilita pagar a cuotas — sin
      cargo al contado, cuota semanal en el ledger.
   8. PERSISTENCIA: grabarFixture → cargarFixture conserva el recinto
      byte a byte.
   9. UI: la pantalla muestra aforo con su techo, el césped con su
      lectura, las obras en curso con su cuenta atrás y el catálogo
      con plazos.

   Uso: node tools/visual/smoke-estadio.mjs [url] [seed] */

import { harness, bootPartida, grabarFixture, cargarFixture, PRNG_SRC } from './lib-fixture.mjs';
import { rm } from 'node:fs/promises';

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const SEED = parseInt(process.argv[3] || '7', 10);
const FIXTURE_FILE = 'artifacts/fixtures/estadio.json';

const { browser, page, errors, fails, check } = await harness();
page.on('dialog', (d) => d.accept().catch(() => {}));

const boot = await bootPartida(page, { url, sink: { errors } });
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
if (!boot.booted) { console.log('FAIL: no arrancó el pack'); await browser.close(); process.exit(1); }

/* Juega eventos hasta que pase la próxima jornada de liga (el tick del
   recinto corre en playLiga — las copas no cuentan). */
const LIGA_WEEK_SRC = `function ligaWeek(L, maxEv) {
  const r0 = (L.state.results || []).length;
  let n = 0;
  while (n < (maxEv || 15) && (L.state.results || []).length === r0) {
    if (!L.playNext()) break;
    n++;
  }
  return { ev: n, round: (L.state.results || []).length };
}`;

/* ---------- 1. API, configuración y consumidores ---------- */
const api = await page.evaluate(() => {
  const L = PCF.league, s = L.state, T = window.STAFFTREE;
  const dId = T && T.legacyMap ? T.legacyMap['instalaciones.deportivas'] : null;
  const rId = T && T.legacyMap ? T.legacyMap['instalaciones.recursos'] : null;
  const st = L.stadium ? L.stadium() : null;
  const info = L.stadiumState ? L.stadiumState() : null;
  return {
    stadium: !!(st && Array.isArray(st.works) && Array.isArray(st.debts)
      && typeof st.pitch === 'number' && typeof st.capMax === 'number'),
    fns: ['stadium', 'stadiumState', 'stadiumCatalog', 'buyUpgrade', 'effectiveCapacity']
      .every(k => typeof L[k] === 'function'),
    stadCfg: !!(window.STAFFDEF && STAFFDEF.STADIUM && STAFFDEF.STADIUM.weeks && STAFFDEF.STADIUM.weeks.aforo),
    consumerMejor: T && T.CONSUMER_OF_FX && T.CONSUMER_OF_FX.estadio_mejor,
    consumerBarato: T && T.CONSUMER_OF_FX && T.CONSUMER_OF_FX.mantenimiento_barato,
    nodoDeportivas: dId ? { id: dId, fx: (T.nodes[dId].effects[0] || {}).key } : null,
    nodoRecursos: rId ? { id: rId, fx: (T.nodes[rId].effects[0] || {}).key } : null,
    stadiumReal: PCF.DATA.stadiumReal || 0,
    capacity: s.capacity, capMax: info && info.capMax, pitch: info && info.pitch,
    hayInstalaciones: !!(s.staff2 && s.staff2.instalaciones),
    nivelInstalaciones: s.staff2 && s.staff2.instalaciones ? s.staff2.instalaciones.level : null,
    hayFinanciero: !!(s.staff2 && s.staff2.financiero),
    money: s.money,
  };
});
console.log('  api:', JSON.stringify(api));
check(api.stadium === true, 'S.stadium no existe o malformed');
check(api.fns, 'exports del recinto incompletos');
check(api.stadCfg, 'STAFFDEF.STADIUM ausente o sin weeks.aforo');
check(api.consumerMejor === 'gateEstimate', `estadio_mejor sin consumidor gateEstimate (${api.consumerMejor})`);
check(api.consumerBarato === 'stadiumCatalog', `mantenimiento_barato sin consumidor stadiumCatalog (${api.consumerBarato})`);
check(api.nodoDeportivas && api.nodoDeportivas.fx === 'estadio_mejor', 'la especie deportivas no generó su nodo compat');
check(api.nodoRecursos && api.nodoRecursos.fx === 'mantenimiento_barato', 'la especie recursos no generó su nodo compat');
check(api.stadiumReal >= 5000, `el pack no documentó el recinto real (stadiumReal=${api.stadiumReal})`);
check(api.capMax > api.capacity, `el techo estructural no supera el aforo actual (${api.capMax} ≤ ${api.capacity})`);
check(api.pitch >= 0 && api.pitch <= 100, `el césped arranca fuera de rango (${api.pitch})`);

/* ---------- 2. Catálogo: tramos por techo y familias ---------- */
const catalogo = await page.evaluate(() => {
  const L = PCF.league, s = L.state, cfg = STAFFDEF.STADIUM;
  if (!s.staff2.instalaciones) s.staff2.instalaciones = STAFF.genEmployee('instalaciones', 0.7);
  const cat = L.stadiumCatalog();
  const info = L.stadiumState();
  return {
    ids: cat.map(x => x.id),
    head: Math.max(0, info.capMax - s.capacity),
    tramo1k: cat.find(x => x.id === 'aforo1k'),
    tramo5k: cat.find(x => x.id === 'aforo5k'),
    pitch: cat.find(x => x.id === 'pitch'),
    gradasAusente: !cat.some(x => x.id === 'gradas'),
    oneShots: cat.filter(x => x.upId).map(x => ({ id: x.id, kind: x.kind, done: !!x.done })),
    weeksCfg: cfg.weeks,
    worksMax: info.worksMax, vacant: info.vacant,
    rangos: cat.map(x => ({ id: x.id, lo: x.weeks[0], hi: x.weeks[1] })),
  };
});
console.log('  catálogo:', JSON.stringify(catalogo, null, 1));
check(catalogo.tramo1k && catalogo.tramo1k.kind === 'aforo' && catalogo.tramo1k.seats === 1000,
  'el catálogo no ofrece el tramo básico de grada');
check(catalogo.tramo1k && catalogo.tramo1k.merma > 0, 'el tramo de grada no declara su merma');
check(catalogo.head >= 5000 ? !!catalogo.tramo5k : !catalogo.tramo5k,
  `el tramo grande se ofrece fuera de margen (head=${catalogo.head})`);
check(catalogo.pitch && catalogo.pitch.renova === true && catalogo.pitch.kind === 'cesped',
  'la renovación de césped no está en el catálogo');
check(catalogo.gradasAusente === true, 'la ampliación clásica «gradas» sigue en el catálogo');
check(catalogo.rangos.every(r => r.lo >= 1 && r.hi >= r.lo),
  `rangos de plazo malformed (${JSON.stringify(catalogo.rangos)})`);
const tramoAforo = catalogo.rangos.find(r => r.id === 'aforo1k');
check(tramoAforo && tramoAforo.lo >= Math.round(catalogo.weeksCfg.aforo[0] * 0.7)
  && tramoAforo.hi <= catalogo.weeksCfg.aforo[1],
  `la duración del tramo de grada sale de su horquilla (${tramoAforo && tramoAforo.lo}-${tramoAforo && tramoAforo.hi})`);

/* ---------- 3. Obra con duración + merma ---------- */
console.log('=== OBRA CON DURACIÓN ===');
const obra = await page.evaluate(([src, seed, ligaSrc]) => {
  eval(src); eval(ligaSrc);
  const L = PCF.league, s = L.state;
  const out = {};
  s.money = Math.max(s.money, 2000);
  const cap0 = s.capacity;
  const item = L.stadiumCatalog().find(x => x.id === 'aforo1k');
  out.coste = item.cost;
  out.firmada = L.buyUpgrade('aforo1k') === true;
  const w = (s.stadium.works || [])[0];
  out.ficha = w ? { id: w.id, left: w.weeksLeft, total: w.weeksTotal, merma: w.merma } : null;
  out.instantaneo = s.capacity !== cap0; // NO debe subir al firmar
  out.efectivo = L.effectiveCapacity();
  out.mermaAplicada = out.efectivo < cap0;
  out.gateUsa = L.gateEstimate().attendance <= out.efectivo;
  out.newsFirma = (s.news || []).some(n => String(n.key).indexOf('Comienzan las obras') === 0);
  /* la cuenta atrás corre en la jornada de liga */
  const real = Math.random;
  Math.random = mulberry32(seed);
  try {
    const antes = w.weeksLeft;
    ligaWeek(L, 15);
    out.tick = w.weeksLeft === antes - 1 || (w.weeksLeft === 0 && antes === 1);
    /* la obra sigue en curso — aforo intacto hasta que cierra */
    out.durante = { cap: s.capacity, works: s.stadium.works.length };
    /* cirugía del plazo: cerrarla ya y comprobar el efecto */
    w.weeksLeft = 1;
    ligaWeek(L, 15);
    out.terminada = s.stadium.works.length === out.durante.works - 1 || s.stadium.works.length === 0;
    out.aforoSubio = s.capacity === cap0 + 1000;
    out.efectivoTras = L.effectiveCapacity();
    out.newsFin = (s.news || []).some(n => String(n.key).indexOf('Terminadas las obras') === 0);
    out.feedFin = L.deskFeed('instalaciones').some(a => String(a.key).indexOf('Terminadas las obras') === 0);
  } finally { Math.random = real; }
  return out;
}, [PRNG_SRC, SEED, LIGA_WEEK_SRC]);
console.log('  obra:', JSON.stringify(obra, null, 1));
check(obra.firmada === true, 'buyUpgrade no adjudicó el tramo de grada');
check(obra.ficha && obra.ficha.left >= 1 && obra.ficha.left === obra.ficha.total,
  `la ficha de obra nació malformed (${JSON.stringify(obra.ficha)})`);
check(obra.instantaneo === false, 'la ampliación subió el aforo al instante — la obra debe durar sus semanas');
check(obra.mermaAplicada === true, 'la merma de la obra no recorta el aforo efectivo');
check(obra.gateUsa === true, 'la taquilla estimada ignora la merma de la grada en obras');
check(obra.newsFirma === true, 'sin noticia de inicio de obras');
check(obra.tick === true, 'la cuenta atrás de la obra no corrió en la jornada');
check(obra.terminada === true && obra.aforoSubio === true,
  `la obra cerrada no subió el aforo (+1000): ${JSON.stringify(obra.durante)} → ${JSON.stringify(obra.efectivoTras)}`);
check(obra.efectivoTras >= obra.efectivo, 'el aforo efectivo no se recuperó al cerrar la obra');
check(obra.newsFin === true && obra.feedFin === true, 'sin crónica ni aviso del panel al terminar la obra');

/* ---------- 4. Tope de simultáneas + nivel alto ---------- */
const tope = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const out = { max1: L.stadiumState().worksMax };
  s.money = Math.max(s.money, 2000);
  /* llenar el cupo y rechazar la extra */
  const libre = L.stadiumCatalog().find(x => !x.done && x.id !== 'aforo1k' || x.id === 'aforo1k');
  out.primera = L.buyUpgrade('pitch') === true || L.buyUpgrade('aforo1k') === true;
  out.segunda = L.buyUpgrade('parking') === false;
  /* con el encargado de nivel alto el cupo crece a dos */
  if (s.staff2 && s.staff2.instalaciones) {
    const emp = s.staff2.instalaciones, bak = emp.level;
    emp.level = Math.max(emp.level, 8);
    out.maxTop = L.stadiumState().worksMax;
    out.segundaTop = L.buyUpgrade('parking') === true || L.buyUpgrade('aforo1k') === true;
    emp.level = bak;
    /* limpiar para lo que viene: fuera las dos */
    s.stadium.works = [];
    out.restauradoMax = L.stadiumState().worksMax;
  }
  return out;
});
console.log('  tope:', JSON.stringify(tope));
check(tope.max1 === 1, `el tope base de obras simultáneas no es 1 (${tope.max1})`);
check(tope.primera === true, 'la primera obra no se adjudicó para el test de tope');
check(tope.segunda === true, 'se adjudicó una segunda obra por encima del tope');
check(tope.maxTop === 2 && tope.segundaTop === true,
  `el encargado de nivel alto no amplió el cupo a dos (${tope.maxTop}, segunda=${tope.segundaTop})`);

/* ---------- 5. Césped: desgaste, efecto y renovación ---------- */
console.log('=== CÉSPED ===');
const cesped = await page.evaluate(([src, seed, ligaSrc]) => {
  eval(src); eval(ligaSrc);
  const L = PCF.league, s = L.state, st = L.stadium(), cfg = STAFFDEF.STADIUM;
  const out = { pitch0: st.pitch, p0cfg: cfg.pitch0 };
  /* el riesgo de lesión solo responde al césped propio (partidos en casa) */
  st.pitch = 10;
  out.injBajaCasa = L.injuryChance(0, true);
  out.injBajaFuera = L.injuryChance(0, false);
  st.pitch = 90;
  out.injBuenaCasa = L.injuryChance(0, true);
  out.injBuenaFuera = L.injuryChance(0, false);
  /* el desgaste corre en los partidos en casa — forzar terreno nuevo y
     jornadas hasta que el club juegue en casa */
  st.pitch = 100;
  const real = Math.random;
  Math.random = mulberry32(seed);
  try {
    let jugoCasa = false;
    for (let i = 0; i < 8 && !jugoCasa; i++) {
      const sched = L.round((s.results || []).length);
      jugoCasa = !!(sched && sched.some(m => m.h === L.U));
      ligaWeek(L, 15);
      if (jugoCasa) out.pitchTrasCasa = st.pitch;
    }
    out.jugoCasa = jugoCasa;
    /* la renovación devuelve el terreno a su estado al terminar */
    s.money = Math.max(s.money, 2000);
    st.pitch = 30;
    out.renovada = L.buyUpgrade('pitch') === true;
    const w = s.stadium.works[s.stadium.works.length - 1];
    if (w) { w.weeksLeft = 1; ligaWeek(L, 15); }
    out.pitchRenovado = st.pitch;
    /* el aviso del panel salta al deteriorarse (semáforo propio) */
    st.pitch = cfg.pitchBad ? cfg.pitchBad - 5 : 35;
    st.pitchWarned = '';
    /* corre la semana sin partido en casa — basta el tick del recinto */
    const sched2 = L.round((s.results || []).length);
    const eraCasa = sched2 && sched2.some(m => m.h === L.U);
    ligaWeek(L, 15);
    out.eraCasa = eraCasa;
    out.avisoBad = L.deskFeed('instalaciones').some(a => String(a.key).indexOf('muy deteriorado') >= 0);
  } finally { Math.random = real; }
  return out;
}, [PRNG_SRC, SEED + 31, LIGA_WEEK_SRC]);
console.log('  césped:', JSON.stringify(cesped, null, 1));
check(cesped.injBajaCasa > cesped.injBuenaCasa,
  `el césped castigado no sube el riesgo de lesión en casa (${cesped.injBajaCasa} vs ${cesped.injBuenaCasa})`);
check(Math.abs(cesped.injBajaFuera - cesped.injBuenaFuera) < 1e-9,
  'el césped propio afecta fuera de casa — debe ser solo en casa');
check(cesped.jugoCasa === true && cesped.pitchTrasCasa < 100,
  `el partido en casa no desgastó el terreno (${cesped.pitchTrasCasa})`);
check(cesped.renovada === true, 'la renovación del césped no se adjudicó');
/* el césped vuelve a su mejor estado al terminar la obra — si la jornada
   del cierre jugó en casa, el propio partido ya le come su desgaste:
   honesto comprobarlo dentro del desgaste máximo de una fecha */
check(cesped.pitchRenovado >= cesped.p0cfg - 5,
  `la renovación no devolvió el césped a su estado (${cesped.pitchRenovado} ≪ ${cesped.p0cfg})`);
check(cesped.avisoBad === true, 'el panel no avisó del césped muy deteriorado');

/* ---------- 6. Vacante: solo la mejora básica ---------- */
const vacante = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const emp = s.staff2 && s.staff2.instalaciones;
  const out = { idsCon: L.stadiumCatalog().map(x => x.id), vacantCon: L.stadiumState().vacant };
  delete s.staff2.instalaciones;
  const cat = L.stadiumCatalog();
  out.idsSin = cat.map(x => x.id);
  out.vacant = L.stadiumState().vacant;
  /* la obra básica sigue adjudicable sin nadie al cargo */
  s.money = Math.max(s.money, 2000);
  out.obraBasica = cat.length === 1 ? L.buyUpgrade(cat[0].id) === true : 'catálogo no básico';
  s.stadium.works = [];
  if (emp) s.staff2.instalaciones = emp;
  out.restaurado = L.stadiumCatalog().length === out.idsCon.length;
  return out;
});
console.log('  vacante:', JSON.stringify(vacante));
check(vacante.vacant === true, 'la vacante de instalaciones no se detecta');
check(vacante.idsSin.length === 1 && vacante.idsSin[0] === 'aforo1k',
  `la vacante no dejó solo la mejora básica (${JSON.stringify(vacante.idsSin)})`);
check(vacante.obraBasica === true, 'la mejora básica no se adjudicó en vacante');
check(vacante.restaurado === true, 'la cirugía de vacante no se restauró');

/* ---------- 7. Plazos del financiero ---------- */
const plazos = await page.evaluate(([src, seed, ligaSrc]) => {
  eval(src); eval(ligaSrc);
  const L = PCF.league, s = L.state;
  const out = {};
  const emp = s.staff2 && s.staff2.financiero;
  if (emp) emp.level = Math.max(emp.level, 6); // banda media/alta segura
  out.termsFlag = L.stadiumState().terms;
  s.money = Math.max(s.money, 2000);
  const item = L.stadiumCatalog().find(x => x.id === 'aforo1k');
  /* sin el flag de plazos el cargo es al contado */
  const m0 = s.money;
  out.contado = L.buyUpgrade('aforo1k') === true;
  out.deltaContado = Math.round((s.money - m0) * 10) / 10;
  s.stadium.works = []; s.stadium.debts = [];
  /* a plazos: nada sale de caja al firmar — nace la póliza de cuotas */
  const m1 = s.money;
  out.plazos = L.buyUpgrade('aforo1k', { terms: true }) === true;
  out.deltaPlazos = Math.round((s.money - m1) * 10) / 10;
  const d = (s.stadium.debts || [])[0];
  out.deuda = d ? { weekly: d.weekly, left: d.left } : null;
  /* la cuota golpea el ledger cada jornada */
  const real = Math.random;
  Math.random = mulberry32(seed);
  try {
    const cuotas = () => (s.ledger || []).filter(l => String(l.key).indexOf('Cuota de obra') === 0).length;
    const antes = cuotas();
    ligaWeek(L, 15);
    out.cuotaSemanal = cuotas() - antes === 1;
    out.leftTras = d ? d.left : null;
  } finally { Math.random = real; }
  /* sin financiero medio/alto los plazos se ignoran aunque se pidan */
  if (emp) emp.level = 1;
  s.stadium.works = []; s.stadium.debts = [];
  const m2 = s.money;
  out.termsNivel1 = L.stadiumState().terms;
  out.plazosBajo = L.buyUpgrade('aforo1k', { terms: true }) === true;
  out.deltaBajo = Math.round((s.money - m2) * 10) / 10;
  out.sinDeuda = s.stadium.debts.length === 0;
  if (emp) emp.level = 6;
  s.stadium.works = []; s.stadium.debts = [];
  return out;
}, [PRNG_SRC, SEED + 47, LIGA_WEEK_SRC]);
console.log('  plazos:', JSON.stringify(plazos));
check(plazos.termsFlag === true, 'el financiero medio/alto no habilitó los plazos');
check(plazos.contado === true && Math.abs(plazos.deltaContado + 0) > 0.01,
  'la obra al contado no cobró al firmar');
check(plazos.plazos === true && plazos.deuda && plazos.deuda.weekly > 0,
  'el pago a plazos no creó su póliza de cuotas');
check(Math.abs(plazos.deltaPlazos) < 0.01,
  `el pago a plazos cobró ${plazos.deltaPlazos} al firmar — no debe salir nada de caja`);
check(plazos.cuotaSemanal === true, 'la cuota de obra no corrió en la jornada');
check(plazos.leftTras < plazos.deuda.left, 'la cuota no restó saldo pendiente');
check(plazos.termsNivel1 === false && plazos.plazosBajo === true && plazos.sinDeuda === true,
  `con financiero bajo los plazos se aplicaron (terms=${plazos.termsNivel1}, delta=${plazos.deltaBajo})`);

/* ---------- 8. Persistencia ---------- */
await grabarFixture(page, FIXTURE_FILE);
const persist = await page.evaluate(() => JSON.stringify(PCF.league.state.stadium));
const okLoad = await cargarFixture(page, FIXTURE_FILE);
const persist2 = await page.evaluate(() => JSON.stringify(PCF.league.state.stadium));
check(okLoad === true, 'cargarFixture devolvió false');
check(persist === persist2, 'stadium no sobrevivió al save/load');
console.log('  persistencia byte-equal:', persist === persist2);
await rm(FIXTURE_FILE, { force: true });

/* ---------- 9. UI ---------- */
console.log('=== UI ===');
await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  s.money = Math.max(s.money, 2000);
  if (!s.stadium.works.length) L.buyUpgrade('aforo1k');
});
await page.click('[data-open="estadio"]');
await page.waitForSelector('#modal-body .stadium-hero', { timeout: 10000 });
await page.waitForTimeout(400);
const ui = await page.evaluate(() => ({
  aforo: [...document.querySelectorAll('#modal-body .card__k')].some(x => /Aforo actual/.test(x.textContent)),
  cesped: [...document.querySelectorAll('#modal-body .card__k')].some(x => /Estado del césped/.test(x.textContent)),
  enCurso: [...document.querySelectorAll('#modal-body .field__label')].some(x => /Obras en curso/.test(x.textContent)),
  botones: [...document.querySelectorAll('#modal-body [data-action="build"]')].length,
  plazos: [...document.querySelectorAll('#modal-body [data-action="build-terms"]')].length,
  hechos: [...document.querySelectorAll('#modal-body .status')].length,
  textos: document.querySelector('#modal-body').innerText,
}));
console.log('  ui:', JSON.stringify({ ...ui, textos: ui.textos.length }));
check(ui.aforo === true, 'la tarjeta «Aforo actual» no está en la pantalla');
check(ui.cesped === true, 'la tarjeta «Estado del césped» no está en la pantalla');
check(ui.enCurso === true, 'las obras en curso no se listan en la pantalla');
check(ui.botones > 0, 'el catálogo no muestra botones de obra');
check(/construir|hecho/i.test(ui.textos), 'los botones de obra no dicen Construir/Hecho');
check(/semanas/.test(ui.textos), 'la pantalla no muestra los plazos en semanas');

/* clic real en una obra asequible por la vía UI */
const buildId = await page.evaluate(() => {
  const b = [...document.querySelectorAll('#modal-body [data-action="build"]')]
    .find(x => !x.disabled);
  return b ? b.dataset.arg : null;
});
if (buildId) {
  const antes = await page.evaluate(() => PCF.league.stadium().works.length);
  await page.click(`#modal-body [data-action="build"][data-arg="${buildId}"]`);
  await page.waitForTimeout(500);
  const despues = await page.evaluate(() => PCF.league.stadium().works.length);
  check(despues === antes + 1, `el botón Construir no adjudicó la obra (${antes} → ${despues})`);
  console.log(`  build ui: ${buildId} (${antes} → ${despues})`);
}

console.log('\n=== RESUMEN ===');
console.log('errores consola:', errors.length);
if (errors.length) errors.slice(0, 8).forEach(e => console.log('  -', e));
console.log('fails:', fails.length);
if (fails.length) fails.forEach(f => console.log('  FAIL:', f));
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
