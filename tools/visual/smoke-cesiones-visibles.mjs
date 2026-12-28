/* smoke-cesiones-visibles.mjs — harness e2e del slice 22 del tronco
   mundo-vivo: LAS CESIONES INTRA-LIGA VISIBLES (la v2 documentada del
   slice 13 — el cedido del usuario comparece en la plantilla del destino
   dentro de la liga jugada). La arcada: Real Madrid 2000/01 farolillo
   forzado → la temporada de plata del GRANDE DESCENDIDO con el cedido
   VIVO en el índice del destino — el Atlético de los años de plata de
   la medición (str 82-84: la bolsa intra-división entera; el club
   comprimido a la fuerza sintética no tiene destinos honestos — textura
   medida del slice 20, no se fuerza).

   Verificación pre-registrada en docs/ENTRE-TEMPORADAS.md §6 (slice 22):
   · UNICO PACIENTE, DOBLE TEXTO — aceptación al cerrar T0 en Primera
     (destinos de la bolsa de copa) y verificación exacta CONDICIONAL en
     la T+1 de plata: para cada cedido desviado, si su loanTo es clave
     del índice de la liga nueva comparece con la forma ligera exacta
     (s/pos/med/q contra la entrada userLoans) y si no, no comparece en
     ningún sitio — el oráculo adaptativo con dientes de la casa,
     recomputado sobre el payload vivo sin asumir la rotación.
   · unicidad: exactamente una comparecencia en todo el índice y nunca
     en la entrada del propio usuario durante la cesión.
   · no fichable: ausente del mercado D.transfers entero.
   · la temporada de plata alimenta la segunda verificación: la ventana
     saliente intra-división pura (los destinos son de D.teams por
     construcción del slice 20) con la tabla forzada dejando al destino
     fuera del ascenso — presencia garantizada en T+2.
   · LA VUELTA en la misma arcada: los cedidos de T0 regresan en la
     transición a T+2 y desaparecen del índice del destino — de vuelta
     en la plantilla del usuario, que alimenta su propia entrada del
     índice por la vía de siempre (Pichichi de la casa).
   · save/load bit a bit en la temporada de la cesión visible.
   · cruce del invierno: syncWinterRoster no pierde al inyectado.
   · cero errores JS.

   OJO harness: el selector de temporada es un panel plegable
   ([data-ts="ypanel"]). La simulación de temporada usa el azar vivo del
   motor — las aserciones son de forma exacta o condicionales, nunca de
   azar. Sale con código 1 si hay fallos. Uso:
     node tools/visual/smoke-cesiones-visibles.mjs [url] */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';

const require = createRequire(import.meta.url);

globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));

const URL = process.argv[2] || 'http://127.0.0.1:5194/';
const errors = [];
const fails = [];
let passes = 0;
const ok = m => { passes++; console.log('  PASS', m); };
const fail = m => { fails.push(m); console.log('  FAIL', m); };
const check = (c, m) => { if (c) ok(m); else fail(m); };
const finish = m => { console.log('FIN: ' + m); try { browser.close(); } catch (e) {} process.exit(1); };

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push('console: ' + m.text().slice(0, 160)); });

async function arranqueCarrera(year, clubRe) {
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  await page.locator('[data-lmod="manager"]').first().click();
  await page.waitForTimeout(600);
  await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
  await page.waitForTimeout(1500);
  const ypanel = page.locator('[data-ts="ypanel"]');
  if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
  const yr = page.locator('[data-ts="year:' + year + '"]').first();
  if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
  await page.locator('.ts-club').first().waitFor({ timeout: 20000 });
  await page.locator('.ts-club', { hasText: clubRe }).first().click();
  await page.waitForTimeout(300);
  await page.locator('[data-ts="go"]').first().click();
  await page.waitForTimeout(5000);
}
async function simularTemporada(hastaJornada) {
  return page.evaluate((hj) => {
    const L = PCF.league;
    let guard = 400;
    while (!L.over && guard-- > 0) {
      if (hj && L.state.results.length >= hj) break;
      L.playNext();
    }
    return { over: L.over, jornadas: L.state.results.length };
  }, hastaJornada || 0);
}
async function forzarTablaPos(posUser, protesger) {
  /* tabla forzada: el usuario en posUser; los ids de proteger quedan en
     mitad de tabla baja (fuera del ascenso — la rotación se lleva a los
     3 primeros de la división jugada); el resto rellena por orden */
  return page.evaluate(({ posUser, protesger }) => {
    const L = PCF.league;
    const D = PCF.DATA;
    const ids = D.teams.map((t) => t.id);
    const user = D.userTeam;
    const prot = new Set(protesger || []);
    const resto = ids.filter((id) => id !== user && !prot.has(id));
    resto.forEach((id, i) => {
      L.state.table[id].pts = i < posUser - 1 ? 90 - i : 30 - i;
    });
    [...prot].forEach((id, i) => {
      if (L.state.table[id]) L.state.table[id].pts = 25 - i;   // mitad baja: ni sube ni hay drama
    });
    L.state.table[user].pts = 50;
    return L.standings().map((r) => r.team.id);
  }, { posUser, protesger });
}
async function hacerTransicion() {
  /* una pantalla auto-abierta (pretemporada del arranque, cese, futuro…)
     tapa el escritorio y el data-open no se alcanza: capas cerradas antes */
  for (let ci = 0; ci < 4; ci++) {
    const limpio = await page.evaluate(() => {
      const sc = document.querySelector('#screen'), md = document.querySelector('#modal');
      return (!sc || sc.hidden) && (!md || md.hidden);
    });
    if (limpio) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(450);
  }
  /* el indulto y la mesa ANTES de abrir el partido: con el mánager cesado
     tras el último evento la vista no ofrece next-season (el cese no
     tiene botón de transición) y la directiva con ofertas pendientes
     (F-13) abre la pantalla del futuro en vez de transicionar — las dos
     decisiones se toman por la vía API, mismas que las del usuario */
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
  await page.evaluate(() => { PCF.app && PCF.app.open ? PCF.app.open('partido') : null; });
  await page.waitForTimeout(600);
  await page.locator('[data-open="partido"], [data-nav="partido"], button:has-text("Partido")').first().click().catch(() => {});
  await page.waitForTimeout(800);
  const hayBoton = await page.evaluate(() => !!document.querySelector('[data-action="next-season"]'));
  if (!hayBoton) return false;
  await Promise.all([
    page.waitForLoadState('domcontentloaded'),
    page.locator('[data-action="next-season"]').first().click(),
  ]).catch(() => {});
  await page.waitForTimeout(8000);
  return true;
}
/* cirugía de elegibilidad del slice 16: perlas jóvenes sin minutos y con
   contrato largo; el resto de jóvenes con minutos altos fuera de la
   ventana. Evita a los ids reservados (los cedidos de la tanda anterior
   no se tocan — no están en la plantilla durante su cesión, pero la
   higiene es gratis). Devuelve los elegidos. */
async function cirugiaElegibilidad(n) {
  return page.evaluate((nn) => {
    const L = PCF.league, S = L.state;
    const REP = PCF.evolution.reputation;
    const seasonYear = parseInt(PCF.DATA.season, 10) || 2000;
    const target = L.contractTargetYear();
    const seedOf = p => {
      const ss = String(p.id || '');
      const m = /-[py]\d+$/.test(ss) ? null : /Q\d+/.exec(ss);
      return (m && m[0]) || String(p.raw || p.name || 'x');
    };
    const jov = (S.squad || []).filter(p => p && !p.loanFrom && p.age != null && p.age <= 23)
      .map(p => ({ p, roll: REP.loanRoll(seedOf(p), seasonYear) }));
    /* primero los que aceptan casi seguro (roll < 70: la banda del pct es
       76-94), luego por media — la bolsa filtra med+3 y el diagnóstico de
       la corrida anterior mostró la plata marginal para el club comprimido */
    jov.sort((a, b) => ((a.roll < 70 ? 0 : 1) - (b.roll < 70 ? 0 : 1))
      || (b.p.med - a.p.med) || ((b.p.potential || b.p.med) - (a.p.potential || a.p.med)));
    const elegidos = [];
    jov.slice(0, nn).forEach(({ p, roll }) => {
      if (!S.stats[p.id]) S.stats[p.id] = { pj: 0, g: 0 };
      S.stats[p.id].pj = 0;
      p.contractEnd = target + 3;
      elegidos.push({ id: p.id, name: p.name, med: p.med, pot: p.potential || p.med, roll });
    });
    jov.forEach(({ p }) => {
      if (elegidos.some(e => e.id === p.id)) return;
      if (!S.stats[p.id]) S.stats[p.id] = { pj: 0, g: 0 };
      S.stats[p.id].pj = 99;
    });
    return { target, elegidos };
  }, n || 2);
}
/* escaneo de voluntades de la ventana saliente contra la gramática viva
   y aceptación de todo el que acepte — sin teatro */
async function aceptarSalientes() {
  return page.evaluate(() => {
    const L = PCF.league;
    const REP = PCF.evolution.reputation;
    const seasonYear = parseInt(PCF.DATA.season, 10) || 2000;
    const scan = L.loanOffers().map(o => {
      const p = L.state.squad.find(x => x.id === o.id) || {};
      const ss = String(p.id || '');
      const m = /-[py]\d+$/.test(ss) ? null : /Q\d+/.exec(ss);
      const seedStr = (m && m[0]) || String(p.raw || p.name || 'x');
      const roll = REP.loanRoll(seedStr, seasonYear);
      const pct = REP.loanPct(o.destStr);
      return { id: o.id, key: o.key, name: o.name, med: o.med, pos: o.pos, destId: o.destId, destName: o.destName, destStr: o.destStr, roll, pct, acepta: roll < pct };
    });
    const aceptados = [];
    scan.forEach(s => {
      if (!s.acepta) return;
      const r = L.loanToggle(s.id);
      if (r === true) aceptados.push(s);
    });
    return { scan, aceptados };
  });
}
/* la verificación condicional exacta del índice — el corazón del slice:
   para cada cedido del payload, la presencia en el índice ligero de la
   liga es EXACTAMENTE la condición «su destino está en la liga jugada» */
async function verificarIndice(etiqueta) {
  return page.evaluate((etq) => {
    const D = PCF.DATA;
    const payload = JSON.parse(localStorage.getItem('pcf7-boot') || '{}') || {};
    const lp = D.leaguePlayers || {};
    const ligaKeys = new Set(Object.keys(lp));
    const userTid = D.userTeam;
    const userLoans = (payload.userLoans || []).map(e => ({
      id: e.id, name: e.name, short: e.short, pos: e.pos, med: e.med, loanTo: e.loanTo, loanToName: e.loanToName,
    }));
    const DLoans = Array.isArray(D.userLoans) ? D.userLoans.length : 0;
    /* escaneo del índice entero: para cada entrada ligera, huella exacta */
    const huellas = {};   // 's|pos|med' -> [{ tid, x }]
    const porQ = {};      // q -> [{ tid, x }]
    Object.keys(lp).forEach(tid => {
      (lp[tid] || []).forEach(x => {
        const h = (x.s || '') + '|' + (x.pos || '') + '|' + (x.med || 0);
        (huellas[h] = huellas[h] || []).push({ tid, x });
        if (x.q) (porQ[x.q] = porQ[x.q] || []).push({ tid, x });
      });
    });
    const informe = userLoans.map(ul => {
      const mq = /-[py]\d+$/.test(String(ul.id || '')) ? null : /Q\d+/.exec(String(ul.id || ''));
      const qid = mq ? mq[0] : null;
      const medLig = Math.max(40, Math.min(99, Math.round(ul.med || 60)));
      const h = (ul.short || '') + '|' + (ul.pos || '') + '|' + medLig;
      const hits = (huellas[h] || []).slice();
      const hitsQ = qid ? (porQ[qid] || []).slice() : null;
      const destinoEnLiga = ligaKeys.has(ul.loanTo);
      const enDestino = hits.filter(z => z.tid === ul.loanTo);
      const enUsuario = hits.filter(z => z.tid === userTid);
      return {
        id: ul.id, name: ul.name, short: ul.short, pos: ul.pos, medLig, loanTo: ul.loanTo, loanToName: ul.loanToName, qid,
        destinoEnLiga,
        nHits: hits.length, nHitsQ: hitsQ ? hitsQ.length : null,
        enDestino: enDestino.length, enUsuario: enUsuario.length,
        formaExacta: enDestino.length ? (() => {
          const x = enDestino[0].x;
          return x.s === ul.short && x.pos === ul.pos && x.med === Math.max(40, Math.min(99, Math.round(ul.med || 60)))
            && Object.keys(x).every(k => ['s', 'pos', 'med', 'q'].includes(k))
            && (!qid || x.q === qid);
        })() : null,
      };
    });
    /* control de fichabilidad: el mercado entero no puede tenerlos */
    const enMercado = userLoans.map(ul => {
      const hit = (D.transfers || []).find(t => t.short === ul.short && t.pos === ul.pos);
      return hit ? hit.name : null;
    }).filter(Boolean);
    return { etq, season: D.season, div: D.div || 1, nUserLoans: userLoans.length, DLoans, informe, enMercado, ligaN: ligaKeys.size };
  }, etiqueta);
}

console.log('== smoke-cesiones-visibles: el cedido del usuario comparece en la liga jugada ==');

await arranqueCarrera('2000/2001', /real madrid/i);

/* ================= A) T0 EN PRIMERA — la ventana de la bolsa de copa == */
console.log('\n-- A) T0 en Primera: cierre con cesiones aceptadas hacia la bolsa --');
const simT0full = await simularTemporada();
if (!simT0full.over) finish('la temporada T0 no llegó a su fin');
ok('temporada T0 cerrada en Primera (' + simT0full.jornadas + ' jornadas)');

const cir0 = await cirugiaElegibilidad(2);
ok('cirugía de elegibilidad T0: ' + cir0.elegidos.map(e => e.name).join(' · '));
const acept0 = await aceptarSalientes();
console.log('  voluntades T0: ' + acept0.scan.map(x => x.name + ' roll ' + x.roll + ' vs ' + x.pct).join(' · '));
if (!acept0.aceptados.length) finish('ningún cedible acepta en T0 — la arcada no puede arrancar');
ok('aceptados en T0 (' + acept0.aceptados.length + '): ' + acept0.aceptados.map(x => x.name + ' → ' + x.destName).join(' · '));

const tablaT0 = await forzarTablaPos(20);
ok('farolillo forzado en T0 — cola: ' + tablaT0.slice(-3).join(','));
if (!await hacerTransicion()) finish('no apareció next-season en el cierre de T0');

/* ================= B) T+1 — LA CESIÓN VISIBLE EN LA PLATA ================= */
console.log('\n-- B) T+1: la verificación condicional exacta del índice --');
const v1 = await verificarIndice('T+1');
check(v1.div === 2, 'la temporada de plata arranca en Segunda (' + v1.season + ')');
check(v1.nUserLoans === acept0.aceptados.length, 'payload.userLoans transporta los aceptados de T0 (' + v1.nUserLoans + ')');
check(v1.DLoans === v1.nUserLoans, 'D.userLoans inyectado en el arranque');
check(v1.informe.length > 0, 'hay cedidos que verificar en el índice');

let positivos1 = 0, negativos1 = 0;
v1.informe.forEach(inf => {
  if (inf.destinoEnLiga) {
    positivos1++;
    check(inf.enDestino === 1, 'PRESENCIA: «' + inf.name + '» comparece en el índice de su destino «' + inf.loanToName + '» — visible en la liga jugada');
    check(inf.formaExacta === true, 'la forma ligera es EXACTA: s/pos/med/q contra la entrada userLoans, sin campos extra');
    check(inf.nHits === 1, 'unicidad: exactamente una comparecencia en todo el índice (huella s|pos|med — ' + inf.nHits + ')');
    check(inf.enUsuario === 0, 'nunca en la entrada del propio usuario durante la cesión');
  } else {
    negativos1++;
    check(inf.nHits === 0, 'CONTROL NEGATIVO: «' + inf.name + '» con destino fuera de la liga no comparece en ningún índice (' + inf.loanToName + ' rotó fuera)');
  }
});
ok('veredicto condicional T+1: ' + positivos1 + ' visibles / ' + negativos1 + ' fuera por rotación');
check(positivos1 + negativos1 === v1.informe.length, 'el condicional cubre a todos los cedidos — oráculo adaptativo con dientes');
if (!positivos1) {
  console.log('  OJO: la rotación de la corrida se llevó a todos los destinos fuera — la presencia positiva queda');
  console.log('       garantizada en la rama intra-división de T+2 (tabla controlada), documentado aquí.');
}
check(v1.enMercado.length === 0, 'no fichable: ningún cedido comparece en el mercado D.transfers');

/* save/load bit a bit en la temporada de la cesión visible */
const slv = await page.evaluate(() => {
  const firma = () => JSON.stringify(PCF.DATA.leaguePlayers, Object.keys(PCF.DATA.leaguePlayers).sort());
  PCF.league.save(); PCF.league.load(); PCF.league.save();
  const a = firma();
  PCF.league.load();
  const b = firma();
  return { iguales: a === b };
});
check(slv.iguales, 'save/load bit a bit: el índice horneado sobrevive la carga en la temporada de la cesión');

/* el cruce del invierno no pierde al inyectado */
console.log('\n-- el cruce del invierno en la temporada de la cesión --');
const simInv = await simularTemporada(16);
check(simInv.jornadas >= 16, 'se pasó la barrera del invierno (jornada ' + simInv.jornadas + ' — WINTER_ROUND cruzado)');
const vInv = await verificarIndice('post-invierno');
let inviernoOk = 0, inviernoTotal = 0;
vInv.informe.forEach(inf => {
  if (!inf.destinoEnLiga) return;
  inviernoTotal++;
  if (inf.enDestino === 1) inviernoOk++;
});
check(inviernoOk === inviernoTotal && inviernoTotal >= 0,
  'syncWinterRoster preserva al inyectado: ' + inviernoOk + '/' + inviernoTotal + ' visibles siguen en el índice del destino tras el invierno');

/* cierre de la plata: ventana saliente intra-división pura */
console.log('\n-- cierre de la plata: la ventana intra-división (la textura Cuéllar) --');
const simT1 = await simularTemporada();
if (!simT1.over) finish('la temporada de plata no llegó a su fin');
ok('temporada de plata cerrada (' + simT1.jornadas + ' jornadas)');

const cir1 = await cirugiaElegibilidad(2);
ok('cirugía de elegibilidad en la plata: ' + cir1.elegidos.map(e => e.name + ' (med ' + e.med + ', roll ' + e.roll + ')').join(' · '));
/* diagnóstico de la bolsa de la plata — impreso siempre: si la ventana
   queda vacía, la causa queda aquí (la textura medida del slice 20: el
   club comprimido a la fuerza sintética no tiene destinos honestos) */
const diagPlata = await page.evaluate(() => {
  const L = PCF.league, D = PCF.DATA, S = L.state;
  const userStr = PCF.evolution.pack.strengthOfSquad(L.state.squad);
  const bag = (D.teams || []).filter(t => t && t.id !== D.userTeam && typeof t.strength === 'number');
  const strs = bag.map(t => t.strength).sort((a, b) => a - b);
  /* descomposición de la gramática por candidato joven — el porqué exacto
     de cada exclusión si la ventana queda vacía */
  const target = L.contractTargetYear();
  const jornadas = Math.max(1, (S.results || []).length);
  const cand = (S.squad || []).filter(p => p && !p.loanFrom && p.age != null && p.age <= 23).map(p => {
    const share = (((S.stats || {})[p.id] || {}).pj || 0) / jornadas;
    const pool = bag.filter(tm => tm.strength < userStr && tm.strength <= (p.med || 65) + 3);
    return {
      name: p.name, age: p.age, med: p.med, pj: ((S.stats || {})[p.id] || {}).pj || 0, share: Math.round(share * 100) / 100,
      ce: p.contractEnd, ceOk: typeof p.contractEnd === 'number' && p.contractEnd >= target + 2,
      poolN: pool.length,
    };
  });
  return { userStr, min: strs[0], max: strs[strs.length - 1], bajoUser: strs.filter(x => x < userStr).length, n: strs.length,
    ev: S.ev, evLen: (PCF.league.state.results || []).length, over: L.over, target,
    cand,
    ofertas: L.loanOffers().map(o => o.name + '→' + o.destName) };
});
console.log('  bolsa plata — userStr ' + diagPlata.userStr + ' · división str ' + diagPlata.min + '..' + diagPlata.max + ' · más débiles que el usuario: ' + diagPlata.bajoUser + '/' + diagPlata.n + ' · ofertas: ' + (diagPlata.ofertas.join(' · ') || '(ninguna)'));
diagPlata.cand.forEach(c => console.log('    candidato ' + c.name + ' med ' + c.med + ' · share ' + c.share + ' · ce ' + c.ce + ' (ok ' + c.ceOk + ') · pool ' + c.poolN));
const acept1 = await aceptarSalientes();
console.log('  voluntades de la plata: ' + acept1.scan.map(x => x.name + ' roll ' + x.roll + ' vs ' + x.pct).join(' · '));
if (!acept1.aceptados.length) finish('ningún cedible acepta en la plata — no hay rama intra-división que verificar');
ok('aceptados intra-división (' + acept1.aceptados.length + '): ' + acept1.aceptados.map(x => x.name + ' → ' + x.destName).join(' · '));
const destinosT1 = acept1.aceptados.map(x => x.destId);
const equiposLigaT1 = await page.evaluate(() => (PCF.DATA.teams || []).map(t => t.id));
check(destinosT1.every(d => equiposLigaT1.includes(d)), 'los destinos son de la PROPIA división por construcción del slice 20 (D.teams)');

/* tabla forzada: el usuario mediatabla y los destinos fuera del ascenso —
   presencia garantizada por construcción controlada de la rotación */
const tablaT1 = await forzarTablaPos(9, destinosT1);
ok('mediatabla forzada en la plata con los destinos protegidos del ascenso — cabeza: ' + tablaT1.slice(0, 3).join(','));
if (!await hacerTransicion()) finish('no apareció next-season en el cierre de la plata');

/* ================= C) T+2 — LA PRESENCIA INTRA-DIVISIÓN Y LA VUELTA ===== */
console.log('\n-- C) T+2: la cesión intra-división visible y la vuelta de los de T0 --');
const v2 = await verificarIndice('T+2');
check(v2.div === 2, 'la segunda temporada de plata arranca en Segunda (' + v2.season + ')');
check(v2.nUserLoans === acept1.aceptados.length, 'payload.userLoans transporta los cedidos intra-división (' + v2.nUserLoans + ')');

let positivos2 = 0;
v2.informe.forEach(inf => {
  if (inf.destinoEnLiga) {
    positivos2++;
    check(inf.enDestino === 1, 'PRESENCIA INTRA-DIVISIÓN: «' + inf.name + '» comparece en el índice de «' + inf.loanToName + '» — el Cuéllar en el Atlético de la plata');
    check(inf.formaExacta === true, 'la forma ligera intra-división es EXACTA (s/pos/med/q)');
    check(inf.nHits === 1, 'unicidad intra-división: una sola comparecencia en todo el índice');
    check(inf.enUsuario === 0, 'nunca en la entrada del usuario durante la cesión intra-división');
  } else {
    check(inf.nHits === 0, 'control negativo intra-división: destino rotado fuera — sin comparecencia');
  }
});
check(positivos2 === v2.informe.length && positivos2 > 0,
  'TODOS los cedidos intra-división son visibles en T+2 (' + positivos2 + '/' + v2.informe.length + ') — la tabla controlada garantizaba la presencia');
check(v2.enMercado.length === 0, 'no fichable en la rama intra-división tampoco');

/* LA VUELTA de los cedidos de T0: de regreso en la plantilla del usuario
   y fuera del índice del destino. Las huellas EXACTAS (short/pos/med de
   la temporada de la cesión) se capturaron en T+1 — el retornante ya no
   puede comparecer con ellas en el destino porque el índice se rederivó
   entero y la cesión acabó (su media de vuelta además es otra: evolucionó
   una temporada más). */
console.log('\n-- la vuelta de los cedidos de T0 --');
const vuelta = await page.evaluate((huellasT0) => {
  const D = PCF.DATA, L = PCF.league;
  const lp = D.leaguePlayers || {};
  return huellasT0.map(h0 => {
    const enPlantilla = (L.state.squad || []).find(p => p.id === h0.pid) || (L.state.squad || []).find(p => p.name === h0.name);
    /* al volver a la plantilla comparece bajo el club del usuario en el
       índice — la textura de siempre (Pichichi de la casa) */
    const enIdxUsuario = enPlantilla
      ? (lp[D.userTeam] || []).some(x => x.s === enPlantilla.short && x.pos === enPlantilla.pos)
      : false;
    /* fuera del destino: ni con la huella exacta de la cesión ni con la
       forma corta actual — la rederivación natural limpia la cesión */
    const entradasDst = lp[h0.loanTo] || [];
    const sigueCesion = entradasDst.some(x => x.s === h0.short && x.pos === h0.pos);
    const sigueHoy = enPlantilla
      ? entradasDst.some(x => x.s === enPlantilla.short && x.pos === enPlantilla.pos)
      : false;
    return { name: h0.name, enPlantilla: !!enPlantilla, enIdxUsuario, sigueCesion, sigueHoy, loanToName: h0.loanToName };
  });
}, v1.informe.map(i => ({ pid: i.id, name: i.name, short: i.short, pos: i.pos, medLig: i.medLig, loanTo: i.loanTo, loanToName: i.loanToName })));
vuelta.forEach(vl => {
  check(vl.enPlantilla, 'LA VUELTA: «' + vl.name + '» está de regreso en la plantilla del usuario tras la temporada de la cesión');
  if (vl.enPlantilla) {
    check(vl.enIdxUsuario, 'al volver comparece bajo el club del usuario en el índice — la textura de la casa (Pichichi propio)');
    check(!vl.sigueCesion && !vl.sigueHoy, 'el retornante «' + vl.name + '» ya NO comparece en el índice de «' + vl.loanToName + '» — la rederivación natural limpia la cesión');
  }
});

/* save/load final */
const slf = await page.evaluate(() => {
  const firma = () => JSON.stringify(PCF.DATA.leaguePlayers, Object.keys(PCF.DATA.leaguePlayers).sort());
  PCF.league.save(); PCF.league.load(); PCF.league.save();
  const a = firma();
  PCF.league.load();
  const b = firma();
  return { iguales: a === b };
});
check(slf.iguales, 'save/load bit a bit tras la vuelta — punto fijo del índice horneado');

/* ================= RESULTADO ================= */
console.log('\n== RESULTADO ==');
console.log('PASS: ' + passes + ' FAIL: ' + fails.length + ' ERRORES JS: ' + errors.length);
if (fails.length) { console.log('fallos:'); fails.forEach(f => console.log('  - ' + f)); }
if (errors.length) { console.log('errores JS:'); errors.slice(0, 8).forEach(e => console.log('  - ' + e)); }
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
