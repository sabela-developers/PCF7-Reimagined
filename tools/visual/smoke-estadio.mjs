/* smoke-estadio.mjs — e2e del RECINTO VIVO (factory F-14,
   spec docs/factory/specs/estadio.md) y del CATÁLOGO PCF5 (F-38).

   Verifica obras con duración, merma de aforo, césped degradable,
   techos estructurales y el catálogo completo por zonas e
   instalaciones end-to-end sobre el fixture canónico (Málaga CF,
   La Liga 2000/2001 — La Rosaleda documentada en el pack):

   1. API: S.stadium {works, debts, pitch, seq, capMax, pitchWarned,
      zones, seen}, exports stadium/stadiumState/stadiumCatalog/
      buyUpgrade/effectiveCapacity/stadiumMatchWear/rainAt,
      STAFFDEF.STADIUM y los consumidores de stafftree.
   2. TECHO: capMax = recinto real del pack con el margen capMul; las
      fases de zona respetan el margen — nunca se ofrece lo que la
      estructura no admite.
   3. OBRA CON DURACIÓN: adjudicar no aplica nada al instante, la
      cuenta atrás corre cada jornada y al cerrarse sube el aforo y
      la fase de la zona.
   4. MERMA: mientras la obra de grada/estructura está en curso el
      aforo efectivo pierde el 10% y la taquilla lo siente.
   5. CÉSPED: los partidos en casa lo desgastan (la lluvia más), el
      terreno castigado sube el riesgo de lesión solo en casa, la
      renovación lo devuelve y la CALEFACCIÓN anula el desgaste por
      lluvia (F-38).
   6. TOPE: una obra simultánea (dos con encargado alto); la vacante
      solo deja la ampliación de zona más barata.
   7. PLAZOS: el financiero medio/alto habilita pagar a cuotas.
   8. PERSISTENCIA: grabarFixture → cargarFixture conserva el recinto
      byte a byte.
   9. UI: secciones «Ampliación de aforo» e «Instalaciones», tarjetas
      bloqueadas con su requisito, chips de fase y de ingreso.
  10. CATÁLOGO PCF5 (F-38): requisitos bloqueando (restaurante y
      palcos2 sin palcos, museo sin título), aviso del jefe de estadio
      al desbloquear, tienda y museo ingresando cada jornada, palcos y
      restaurante por partido en casa, cubierta neutralizando la
      lluvia en la taquilla real y parking subiendo la asistencia.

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
      && typeof st.pitch === 'number' && typeof st.capMax === 'number'
      && st.zones && typeof st.zones === 'object'),
    fns: ['stadium', 'stadiumState', 'stadiumCatalog', 'buyUpgrade', 'effectiveCapacity',
      'stadiumMatchWear', 'rainAt']
      .every(k => typeof L[k] === 'function'),
    stadCfg: !!(window.STAFFDEF && STAFFDEF.STADIUM && STAFFDEF.STADIUM.weeks
      && STAFFDEF.STADIUM.weeks.aforo && Array.isArray(STAFFDEF.STADIUM.zones)),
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
check(api.stadium === true, 'S.stadium no existe o malformed (sin zones)');
check(api.fns, 'exports del recinto incompletos');
check(api.stadCfg, 'STAFFDEF.STADIUM ausente, sin weeks.aforo o sin zones');
check(api.consumerMejor === 'gateEstimate', `estadio_mejor sin consumidor gateEstimate (${api.consumerMejor})`);
check(api.consumerBarato === 'stadiumCatalog', `mantenimiento_barato sin consumidor stadiumCatalog (${api.consumerBarato})`);
check(api.nodoDeportivas && api.nodoDeportivas.fx === 'estadio_mejor', 'la especie deportivas no generó su nodo compat');
check(api.nodoRecursos && api.nodoRecursos.fx === 'mantenimiento_barato', 'la especie recursos no generó su nodo compat');
check(api.stadiumReal >= 5000, `el pack no documentó el recinto real (stadiumReal=${api.stadiumReal})`);
check(api.capMax > api.capacity, `el techo estructural no supera el aforo actual (${api.capMax} ≤ ${api.capacity})`);
check(api.pitch >= 0 && api.pitch <= 100, `el césped arranca fuera de rango (${api.pitch})`);

/* ---------- 2. Catálogo: zonas por fases + instalaciones ---------- */
const catalogo = await page.evaluate(() => {
  const L = PCF.league, s = L.state, cfg = STAFFDEF.STADIUM;
  if (!s.staff2.instalaciones) s.staff2.instalaciones = STAFF.genEmployee('instalaciones', 0.7);
  const cat = L.stadiumCatalog();
  const info = L.stadiumState();
  const zonas = cat.filter(x => x.kind === 'aforo' && x.zone);
  return {
    ids: cat.map(x => x.id),
    head: Math.max(0, info.capMax - s.capacity),
    zonas: zonas.map(x => ({ id: x.id, zone: x.zone, seats: x.seats, fase: x.fase, faseMax: x.faseMax, merma: x.merma })),
    zonesCfg: cfg.zones, zoneMax: cfg.zoneMax,
    pitch: cat.find(x => x.id === 'pitch'),
    gradasAusente: !cat.some(x => x.id === 'gradas'),
    oneShots: cat.filter(x => x.upId).map(x => ({ id: x.id, kind: x.kind, done: !!x.done, locked: !!x.locked })),
    tienda: cat.find(x => x.id === 'tienda'),
    palcos: cat.find(x => x.id === 'palcos'),
    rest: cat.find(x => x.id === 'restaurante'),
    palcos2: cat.find(x => x.id === 'palcos2'),
    museo: cat.find(x => x.id === 'museo'),
    marcador: cat.find(x => x.id === 'marcador'),
    cubierta: cat.find(x => x.id === 'cubierta'),
    weeksCfg: cfg.weeks,
    worksMax: info.worksMax, vacant: info.vacant,
    rangos: cat.filter(x => !x.done).map(x => ({ id: x.id, lo: x.weeks[0], hi: x.weeks[1] })),
  };
});
console.log('  catálogo:', JSON.stringify(catalogo, null, 1));
check(catalogo.zonas.length === 4, `no se ofrecen las cuatro zonas (${JSON.stringify(catalogo.zonas)})`);
check(catalogo.zonas.every(z => z.fase === 0 && z.faseMax === catalogo.zoneMax && z.merma > 0),
  'las zonas no arrancan en fase 0 con su merma declarada');
check(catalogo.zonas.every(z => z.seats <= catalogo.head),
  `se ofrece una fase fuera del margen estructural (head=${catalogo.head})`);
check(catalogo.pitch && catalogo.pitch.renova === true && catalogo.pitch.kind === 'cesped',
  'la renovación de césped no está en el catálogo');
check(catalogo.gradasAusente === true, 'la ampliación clásica «gradas» sigue en el catálogo');
check(catalogo.rangos.every(r => r.lo >= 1 && r.hi >= r.lo),
  `rangos de plazo malformed (${JSON.stringify(catalogo.rangos)})`);
const rangoNorte = catalogo.rangos.find(r => r.id === 'aforo:norte');
check(rangoNorte && rangoNorte.lo >= Math.round(catalogo.weeksCfg.aforo[0] * 0.7)
  && rangoNorte.hi <= catalogo.weeksCfg.aforo[1],
  `la duración de la obra de grada sale de su horquilla (${rangoNorte && rangoNorte.lo}-${rangoNorte && rangoNorte.hi})`);
/* F-38 — instalaciones con requisito y con ingreso */
check(catalogo.rest && catalogo.rest.locked === true, 'el restaurante no nace bloqueado sin palcos');
check(catalogo.palcos2 && catalogo.palcos2.locked === true, 'la 2ª fase de palcos no nace bloqueada');
check(catalogo.museo && catalogo.museo.locked === true, 'el museo no nace bloqueado sin título');
check(catalogo.tienda && catalogo.tienda.locked === false && catalogo.tienda.gainWeek > 0,
  'la tienda no ofrece su ingreso semanal desbloqueada');
check(catalogo.palcos && catalogo.palcos.gainHome > 0,
  'los palcos no declaran su ingreso por partido en casa');
check(catalogo.cubierta && catalogo.cubierta.kind === 'estructura' && catalogo.cubierta.merma > 0,
  'la cubierta no es obra estructural con merma');
check(api.capacity >= 20000 ? catalogo.marcador.locked === false : catalogo.marcador.locked === true,
  `el requisito de aforo del videomarcador no cuadra (cap=${api.capacity})`);

/* ---------- 3. Obra con duración + merma + fase de zona ---------- */
console.log('=== OBRA CON DURACIÓN ===');
const obra = await page.evaluate(([src, seed, ligaSrc]) => {
  eval(src); eval(ligaSrc);
  const L = PCF.league, s = L.state;
  const out = {};
  s.money = Math.max(s.money, 2000);
  const cap0 = s.capacity;
  const item = L.stadiumCatalog().find(x => x.id === 'aforo:norte');
  out.coste = item.cost;
  out.seats = item.seats;
  out.firmada = L.buyUpgrade('aforo:norte') === true;
  const w = (s.stadium.works || [])[0];
  out.ficha = w ? { id: w.id, zone: w.zone, left: w.weeksLeft, total: w.weeksTotal, merma: w.merma } : null;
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
    out.aforoSubio = s.capacity === cap0 + item.seats;
    out.zonaFase = (s.stadium.zones || {}).norte || 0;
    out.faseCat = (L.stadiumCatalog().find(x => x.id === 'aforo:norte') || {}).fase;
    out.efectivoTras = L.effectiveCapacity();
    out.newsFin = (s.news || []).some(n => String(n.key).indexOf('Terminadas las obras') === 0);
    out.feedFin = L.deskFeed('instalaciones').some(a => String(a.key).indexOf('Terminadas las obras') === 0);
  } finally { Math.random = real; }
  return out;
}, [PRNG_SRC, SEED, LIGA_WEEK_SRC]);
console.log('  obra:', JSON.stringify(obra, null, 1));
check(obra.firmada === true, 'buyUpgrade no adjudicó la fase de zona');
check(obra.ficha && obra.ficha.zone === 'norte' && obra.ficha.left >= 1 && obra.ficha.left === obra.ficha.total,
  `la ficha de obra nació malformed (${JSON.stringify(obra.ficha)})`);
check(obra.instantaneo === false, 'la ampliación subió el aforo al instante — la obra debe durar sus semanas');
check(obra.mermaAplicada === true, 'la merma de la obra no recorta el aforo efectivo');
check(obra.gateUsa === true, 'la taquilla estimada ignora la merma de la grada en obras');
check(obra.newsFirma === true, 'sin noticia de inicio de obras');
check(obra.tick === true, 'la cuenta atrás de la obra no corrió en la jornada');
check(obra.terminada === true && obra.aforoSubio === true,
  `la obra cerrada no subió el aforo (+${obra.seats}): ${JSON.stringify(obra.durante)} → ${JSON.stringify(obra.efectivoTras)}`);
check(obra.zonaFase === 1 && obra.faseCat === 1,
  `la fase de la zona no avanzó al terminar (zones=${obra.zonaFase}, cat=${obra.faseCat})`);
check(obra.efectivoTras >= obra.efectivo, 'el aforo efectivo no se recuperó al cerrar la obra');
check(obra.newsFin === true && obra.feedFin === true, 'sin crónica ni aviso del panel al terminar la obra');

/* ---------- 4. Tope de simultáneas + nivel alto ---------- */
const tope = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const out = { max1: L.stadiumState().worksMax };
  s.money = Math.max(s.money, 2000);
  /* llenar el cupo y rechazar la extra */
  out.primera = L.buyUpgrade('pitch') === true || L.buyUpgrade('aforo:sur') === true;
  out.segunda = L.buyUpgrade('parking') === false;
  /* con el encargado de nivel alto el cupo crece a dos */
  if (s.staff2 && s.staff2.instalaciones) {
    const emp = s.staff2.instalaciones, bak = emp.level;
    emp.level = Math.max(emp.level, 8);
    out.maxTop = L.stadiumState().worksMax;
    out.segundaTop = L.buyUpgrade('parking') === true || L.buyUpgrade('aforo:sur') === true;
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

/* ---------- 5. Césped: desgaste, efecto, renovación y calefacción ---------- */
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
    /* F-38 — la calefacción anula el desgaste extra de la lluvia:
       busca un índice de evento con lluvia y mide el desgaste con y
       sin la instalación sobre el mismo estado */
    const ev0 = s.ev;
    let rainy = -1;
    for (let e = 0; e < 3000 && rainy < 0; e++) { s.ev = e; if (L.rainAt()) rainy = e; }
    if (rainy >= 0) {
      s.ev = rainy;
      const p0 = st.pitch = 80;
      L.stadiumMatchWear({ userHome: true, neutral: false });
      const dSin = p0 - st.pitch;
      st.pitch = p0;
      s.upgrades.push('calefaccion');
      L.stadiumMatchWear({ userHome: true, neutral: false });
      const dCon = p0 - st.pitch;
      s.upgrades.pop();
      out.rainEv = rainy; out.wearSin = dSin; out.wearCon = dCon;
      st.pitch = p0;
    }
    s.ev = ev0;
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
check(cesped.rainEv >= 0 && cesped.wearCon < cesped.wearSin,
  `la calefacción no anuló el desgaste por lluvia (ev=${cesped.rainEv}: ${cesped.wearSin} → ${cesped.wearCon})`);

/* ---------- 6. Vacante: solo la zona más barata ---------- */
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
check(vacante.idsSin.length === 1 && /^aforo:/.test(vacante.idsSin[0]),
  `la vacante no dejó solo la ampliación de zona más barata (${JSON.stringify(vacante.idsSin)})`);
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
  const item = L.stadiumCatalog().find(x => x.id === 'aforo:tribuna') || L.stadiumCatalog().find(x => x.kind === 'aforo' && !x.done);
  /* sin el flag de plazos el cargo es al contado */
  const m0 = s.money;
  out.contado = L.buyUpgrade(item.id) === true;
  out.deltaContado = Math.round((s.money - m0) * 10) / 10;
  s.stadium.works = []; s.stadium.debts = [];
  /* a plazos: nada sale de caja al firmar — nace la póliza de cuotas */
  const m1 = s.money;
  out.plazos = L.buyUpgrade(item.id, { terms: true }) === true;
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
  out.plazosBajo = L.buyUpgrade(item.id, { terms: true }) === true;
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

/* ---------- 8. Catálogo PCF5: requisitos, avisos e ingresos ---------- */
console.log('=== CATÁLOGO PCF5 ===');
const cat5 = await page.evaluate(([src, seed, ligaSrc]) => {
  eval(src); eval(ligaSrc);
  const L = PCF.league, s = L.state;
  const out = {};
  const ledgers = () => (s.ledger || []).map(l => String(l.key));
  s.money = Math.max(s.money, 5000);
  const real = Math.random;
  Math.random = mulberry32(seed);
  try {
    /* los requisitos bloquean la compra, no solo la tarjeta */
    out.buyRestBloqueado = L.buyUpgrade('restaurante') === false;
    out.buyPalcos2Bloqueado = L.buyUpgrade('palcos2') === false;
    out.buyMuseoBloqueado = L.buyUpgrade('museo') === false;
    /* los palcos se construyen de verdad y al terminar desbloquean
       su cadena — el jefe de estadio lo anuncia por su panel */
    out.buyPalcos = L.buyUpgrade('palcos') === true;
    const w = s.stadium.works[s.stadium.works.length - 1];
    if (w) w.weeksLeft = 1;
    ligaWeek(L, 15);
    out.palcosDone = s.upgrades.includes('palcos');
    const cat = L.stadiumCatalog();
    out.restDesbloqueado = cat.find(x => x.id === 'restaurante').locked === false;
    out.palcos2Desbloqueado = cat.find(x => x.id === 'palcos2').locked === false;
    out.museoSigueBloqueado = cat.find(x => x.id === 'museo').locked === true;
    out.feedDesbloqueo = L.deskFeed('instalaciones')
      .some(a => String(a.key).indexOf('Ya podemos construir') === 0);
    /* el museo exige un título en el palmarés */
    if (!Array.isArray(s.titles)) s.titles = [];
    s.titles.push({ comp: 'copa', name: 'Copa del Rey', season: '2000/2001' });
    out.museoDesbloqueado = L.stadiumCatalog().find(x => x.id === 'museo').locked === false;
    /* la tienda ingresa cada jornada por su línea propia */
    if (!s.upgrades.includes('tienda')) s.upgrades.push('tienda');
    if (!s.upgrades.includes('museo')) s.upgrades.push('museo');
    const l0 = ledgers();
    ligaWeek(L, 15);
    const l1 = ledgers();
    /* el ledger tiene tope de 40 entradas: comparar longitudes no vale —
       la prueba es que la línea no existía antes de esta jornada */
    out.tiendaCobra = !l0.some(k => k.indexOf('Tienda del club') === 0)
      && l1.some(k => k.indexOf('Tienda del club') === 0);
    out.museoCobra = !l0.some(k => k.indexOf('Museo del club') === 0)
      && l1.some(k => k.indexOf('Museo del club') === 0);
    /* palcos + restaurante rinden en cada partido en casa */
    if (!s.upgrades.includes('restaurante')) s.upgrades.push('restaurante');
    let n = 0, casa = false;
    while (n++ < 12 && !casa) {
      const sch = L.round((s.results || []).length);
      casa = !!(sch && sch.some(m => m.h === L.U));
      ligaWeek(L, 15);
    }
    out.jugoEnCasa = casa;
    out.vipCobra = ledgers().some(k => k.indexOf('Palcos y VIP') === 0);
    /* la cubierta neutraliza la lluvia en la taquilla real:
       busca un índice con lluvia y mide la asistencia con y sin */
    const ev0 = s.ev;
    let rainy = -1;
    for (let e = 0; e < 3000 && rainy < 0; e++) { s.ev = e; if (L.rainAt()) rainy = e; }
    if (rainy >= 0) {
      s.ev = rainy;
      out.rainEv = rainy;
      out.attDescubierto = L.gateEstimate(s.ticket, 1, true).attendance;
      s.upgrades.push('cubierta');
      out.attCubierto = L.gateEstimate(s.ticket, 1, true).attendance;
      /* la cubierta tiene appeal propio (sube demanda aunque no llueva):
         la neutralización se mide contra el día seco CON cubierta */
      out.attSecoCubierto = L.gateEstimate(s.ticket, 1, false).attendance;
      s.upgrades.pop();
      out.attSinClima = L.gateEstimate(s.ticket, 1, false).attendance;
      /* y el parking sube la demanda de asistencia */
      out.attSinParking = L.gateEstimate(s.ticket, 1, false).attendance;
      s.upgrades.push('parking');
      out.attConParking = L.gateEstimate(s.ticket, 1, false).attendance;
      s.upgrades.pop();
    }
    s.ev = ev0;
  } finally { Math.random = real; }
  return out;
}, [PRNG_SRC, SEED + 73, LIGA_WEEK_SRC]);
console.log('  catálogo PCF5:', JSON.stringify(cat5, null, 1));
check(cat5.buyRestBloqueado === true, 'el restaurante se compró sin palcos — el requisito no bloquea');
check(cat5.buyPalcos2Bloqueado === true, 'la 2ª fase de palcos se compró sin la 1ª');
check(cat5.buyMuseoBloqueado === true, 'el museo se compró sin título');
check(cat5.buyPalcos === true && cat5.palcosDone === true, 'los palcos no se construyeron y cerraron');
check(cat5.restDesbloqueado === true && cat5.palcos2Desbloqueado === true,
  'terminar los palcos no desbloqueó su cadena');
check(cat5.museoSigueBloqueado === true && cat5.museoDesbloqueado === true,
  'el museo no respondió al requisito del título');
check(cat5.feedDesbloqueo === true, 'el jefe de estadio no avisó del desbloqueo por el panel');
check(cat5.tiendaCobra === true, 'la tienda no ingresó su línea semanal');
check(cat5.museoCobra === true, 'el museo no ingresó su línea semanal');
check(cat5.jugoEnCasa === true && cat5.vipCobra === true,
  `los palcos/VIP no rindieron en el partido en casa (casa=${cat5.jugoEnCasa})`);
check(cat5.rainEv >= 0 && cat5.attCubierto > cat5.attDescubierto && cat5.attCubierto === cat5.attSecoCubierto,
  `la cubierta no neutralizó la lluvia (${cat5.attDescubierto} → ${cat5.attCubierto}, seco=${cat5.attSecoCubierto})`);
check(cat5.attConParking > cat5.attSinParking,
  `el parking no subió la asistencia (${cat5.attSinParking} → ${cat5.attConParking})`);

/* ---------- 9. Persistencia ---------- */
await grabarFixture(page, FIXTURE_FILE);
const persist = await page.evaluate(() => JSON.stringify(PCF.league.state.stadium));
const okLoad = await cargarFixture(page, FIXTURE_FILE);
const persist2 = await page.evaluate(() => JSON.stringify(PCF.league.state.stadium));
check(okLoad === true, 'cargarFixture devolvió false');
check(persist === persist2, 'stadium no sobrevivió al save/load');
console.log('  persistencia byte-equal:', persist === persist2);
await rm(FIXTURE_FILE, { force: true });

/* ---------- 10. UI ---------- */
console.log('=== UI ===');
await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  s.money = Math.max(s.money, 2000);
  if (!s.stadium.works.length) L.buyUpgrade('aforo:sur');
});
await page.click('[data-open="estadio"]');
await page.waitForSelector('#scr-body .stadium-hero', { timeout: 10000 });
await page.waitForTimeout(400);
const ui = await page.evaluate(() => ({
  aforo: [...document.querySelectorAll('#scr-body .card__k')].some(x => /Aforo actual/.test(x.textContent)),
  cesped: [...document.querySelectorAll('#scr-body .card__k')].some(x => /Estado del césped/.test(x.textContent)),
  enCurso: [...document.querySelectorAll('#scr-body .field__label')].some(x => /Obras en curso/.test(x.textContent)),
  secAforo: [...document.querySelectorAll('#scr-body .field__label')].some(x => /Ampliación de aforo/.test(x.textContent)),
  secInstal: [...document.querySelectorAll('#scr-body .field__label')].some(x => /Instalaciones/.test(x.textContent)),
  fases: [...document.querySelectorAll('#scr-body .stcard__chip')].some(x => /fase \d+ de \d+/i.test(x.textContent)),
  bloqueadas: document.querySelectorAll('#scr-body .stcard.is-locked').length,
  requisitos: [...document.querySelectorAll('#scr-body .stcard__chip--lock')].some(x => /Requiere/.test(x.textContent)),
  ingresos: [...document.querySelectorAll('#scr-body .stcard__chip--cash')].length,
  botones: [...document.querySelectorAll('#scr-body [data-action="build"]')].length,
  plazos: [...document.querySelectorAll('#scr-body [data-action="build-terms"]')].length,
  hechos: [...document.querySelectorAll('#scr-body .status')].length,
  textos: document.querySelector('#scr-body').innerText,
}));
console.log('  ui:', JSON.stringify({ ...ui, textos: ui.textos.length }));
check(ui.aforo === true, 'la tarjeta «Aforo actual» no está en la pantalla');
check(ui.cesped === true, 'la tarjeta «Estado del césped» no está en la pantalla');
check(ui.enCurso === true, 'las obras en curso no se listan en la pantalla');
check(ui.secAforo === true && ui.secInstal === true, 'el catálogo no se reparte en sus dos secciones');
check(ui.fases === true, 'las tarjetas de zona no muestran su fase');
check(ui.bloqueadas > 0 && ui.requisitos === true, 'las instalaciones bloqueadas no muestran su requisito');
check(ui.ingresos > 0, 'ninguna tarjeta declara el ingreso que rinde');
check(ui.botones > 0, 'el catálogo no muestra botones de obra');
check(/construir|hecho/i.test(ui.textos), 'los botones de obra no dicen Construir/Hecho');
check(/semanas/.test(ui.textos), 'la pantalla no muestra los plazos en semanas');

/* clic real en una obra asequible por la vía UI */
const buildId = await page.evaluate(() => {
  const b = [...document.querySelectorAll('#scr-body [data-action="build"]')]
    .find(x => !x.disabled);
  return b ? b.dataset.arg : null;
});
if (buildId) {
  const antes = await page.evaluate(() => PCF.league.stadium().works.length);
  await page.click(`#scr-body [data-action="build"][data-arg="${buildId}"]`);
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
