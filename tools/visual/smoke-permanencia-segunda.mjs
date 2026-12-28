/* smoke-permanencia-segunda.mjs — e2e de la RAMA DE PERMANENCIA en
   Segunda (deuda de verificación del §7 de ENTRE-TEMPORADAS.md). Hasta
   ahora smoke-economia-segunda verificaba el descenso y la vuelta
   inmediata, pero nadie ejercitaba la rama en la que el usuario SE
   QUEDA en Segunda varias temporadas. La economía de división se
   deriva fresca en cada arranque (xray.div), así que el invariante es:
   la degradación se SOSTIENE exacta año a año — ni se acumula (no hay
   ×0.25²) ni se restaura espuria — mientras el mundo sigue vivo con
   el usuario fuera de Primera: la composición rota sin él, el mercado
   interior y las cesiones giran en la élite, los contratos y la
   cantera cruzan los veranos y la digest-memory se acumula por año.

   Arcada de UNA carrera (Madrid 2000/01, farolillo forzado):
   · T+1: llegada a Segunda (baseline ligero — lo profundo lo cubre
     smoke-economia-segunda).
   · T+2: PRIMER verano de permanencia (posición 10 forzada) — la
     economía degradada se sostiene exacta, noticia de permanencia,
     composición rotada consistente, mundo vivo.
   · T+3: SEGUNDO verano de permanencia — los mismos invariantes (la
     doble permanencia es la prueba de la no-acumulación).
   · T+4: campeón de Segunda — vuelta limpia a la élite tras la
     permanencia: economía restaurada completa, sin pegajosidad.

   Los conteos del mundo vivo (traspasos, cesiones, debuts) son
   deterministas pero dependientes del contenido: el invariante de
   diseño honesto es que el mundo SIGUE girando con el usuario fuera
   — se verifican agregados del arco con reporte por verano para
   diagnóstico. Sale con código 1 si hay errores. Uso:
     node tools/visual/smoke-permanencia-segunda.mjs [url] */
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((c) => existsSync(c));

const URL = process.argv[2] || 'http://127.0.0.1:5194/';
const outDir = 'artifacts/visual';
await mkdir(outDir, { recursive: true });

/* expectativas deterministas para el Madrid 2000/01 (fuerza 79) —
   la misma gramática que smoke-economia-segunda */
const FUERZA = 79;
const TV_PRIMERA = Math.round(8 + FUERZA * 0.2);                                  // 24
const TV_SEGUNDA = Math.max(1, Math.round((8 + FUERZA * 0.2) * 0.25));              // 6
const BUDGET_BASE = Math.round(200 + FUERZA * 8);                                   // 832
const BUDGET_SEGUNDA = Math.round(BUDGET_BASE * 0.5);                               // 416 (mérito 1.0 de mitad de tabla)
const CAPACIDAD = Math.round((15000 + FUERZA * 450) / 100) * 100;                   // 50600

const launch = executablePath ? { executablePath, headless: true } : { channel: 'msedge', headless: true };
const browser = await chromium.launch(launch);
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
const fails = [];
const oks = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push('console: ' + m.text().slice(0, 160)); });
const ok = (m) => { oks.push(m); console.log('  PASS', m); };
const fail = (m) => { fails.push(m); console.log('  FAIL', m); };
const info = (m) => console.log('  ····', m);

/* ---------- utilidades de flujo (misma gramática que economia-segunda) ---------- */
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
async function simularTemporada() {
  return page.evaluate(() => {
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
    return { over: L.over, ev: L.state.ev };
  });
}
/* Coloca al usuario EXACTAMENTE en la posición posUser de su liga:
   posUser-1 equipos por encima con puntos altos descendentes, el resto
   por debajo con puntos bajos — todos distintos para no depender de
   desempates. Devuelve la tabla real resultante (ids, 1º primero). */
async function forzarTablaPos(posUser) {
  return page.evaluate(({ posUser }) => {
    const L = PCF.league;
    const D = PCF.DATA;
    const ids = D.teams.map((t) => t.id);
    const user = D.userTeam;
    const resto = ids.filter((id) => id !== user);
    resto.forEach((id, i) => {
      L.state.table[id].pts = i < posUser - 1 ? 90 - i : 30 - i;
    });
    L.state.table[user].pts = 50;
    return L.standings().map((r) => r.team.id);
  }, { posUser });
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
  await page.evaluate(() => { PCF.app && PCF.app.open ? PCF.app.open('partido') : null; });
  await page.waitForTimeout(600);
  await page.locator('[data-open="partido"], [data-nav="partido"], button:has-text("Partido")').first().click().catch(() => {});
  await page.waitForTimeout(800);
  const hayBoton = await page.evaluate(() => !!document.querySelector('[data-action="next-season"]'));
  if (!hayBoton) return false;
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
  await page.waitForTimeout(6000);
  return true;
}

/* auditoría completa del arranque: economía (payload+D), composición
   divergente, memoria de rendimiento, mundo vivo del verano y estado
   contractual de la plantilla — todo lo que la permanencia debe
   sostener coherente */
function auditoria() {
  return page.evaluate(() => {
    const D = PCF.DATA, L = PCF.league;
    const payload = JSON.parse(localStorage.getItem('pcf7-boot') || '{}') || {};
    const eco = payload.economy || {};
    const comp = payload.comp || {};
    const off = payload.offseason || {};
    const g = L.gateEstimate(3500, 1);
    const teamsD = (D.teams || []).map((t) => t.id).sort();
    /* contratos de la plantilla runtime: ninguno expirado — el verano
       renueva o deja salir, nunca arrastra un contrato caducado */
    const yearNow = parseInt(D.season, 10) || 0;
    const contratos = (L.state.squad || []).map((p) => ({ name: p.name, end: p.contractEnd }));
    const expirados = contratos.filter((c) => !(typeof c.end === 'number' && c.end > yearNow));
    /* noticias del arranque: las plantillas sembradas en el diario */
    const newsKeys = (L.state.news || []).map((n) => n.key || '');
    return {
      season: D.season,
      div: D.div || 1,
      leagueName: D.leagueName || '',
      payloadEco: {
        startBudget: eco.startBudget, tvIncome: eco.tvIncome,
        stadiumCapacity: eco.stadiumCapacity, gateDemand: eco.gateDemand,
      },
      d: {
        startBudget: D.startBudget, tvIncome: D.tvIncome,
        capacity: D.stadiumCapacity, gateDemand: D.gateDemand,
      },
      stateCapacity: L.state.capacity,
      gate: g,
      weeklyWages: L.weeklyWages(),
      comp: {
        primera: (comp.primera || []).slice(),
        segunda: (comp.segunda || []).slice(),
        div: comp.div,
        synClubs: Object.keys(comp.syn || {}).length,
      },
      teamsD,
      userTeam: D.userTeam,
      offseason: {
        transfers: off.transfers ? off.transfers.count : null,
        transfersTop: off.transfers ? (off.transfers.top || []).length : null,
        loans: off.loans ? off.loans.count : null,
        debuts: off.debuts ? off.debuts.count : null,
        debutsMine: off.debuts ? (off.debuts.mine || []).length : null,
        contracts: off.contracts ? { renewed: (off.contracts.renewed || []).length, exits: (off.contracts.exits || []).length } : null,
        moves: off.moves ? {
          up: (off.moves.up || []).length, down: (off.moves.down || []).length,
          userRelegated: !!off.moves.userRelegated, userPromoted: !!off.moves.userPromoted,
          userStaysDown: !!off.moves.userStaysDown,
        } : null,
      },
      mdigestYears: Object.keys(payload.mdigest || {}).sort(),
      news: {
        permanencia: newsKeys.some((k) => k.indexOf('no logra el ascenso') >= 0),
        ascenso: newsKeys.some((k) => k.indexOf('es equipo de') >= 0),
        descensoPropio: newsKeys.some((k) => k.indexOf('consuma el descenso') >= 0),
        rotacionUp: newsKeys.some((k) => k.indexOf('ascienden a') >= 0),
        mercado: newsKeys.some((k) => k.indexOf('mercado de verano no para') >= 0),
        cesiones: newsKeys.some((k) => k.indexOf('salen cedidos en busca') >= 0),
        cantera: newsKeys.some((k) => k.indexOf('cantera de la Liga también se mueve') >= 0),
      },
      expirados,
      nSquad: (L.state.squad || []).length,
      careerSeasons: payload.career && Array.isArray(payload.career.history) ? payload.career.history.length : null,
    };
  });
}

/* invariantes de la economía degradada SOSTENIDA — el corazón de la
   rama: ni acumulación ni restauración espuria, año tras año */
function checkEconomiaDegradada(a, etiqueta) {
  if (a.payloadEco.tvIncome === TV_SEGUNDA && a.d.tvIncome === TV_SEGUNDA) {
    ok(etiqueta + ': TV degradada SOSTENIDA exacta (' + a.payloadEco.tvIncome + ' = ×0.25 — ni doble degradación ni restauración)');
  } else fail(etiqueta + ': TV incorrecta en permanencia: ' + JSON.stringify({ payload: a.payloadEco.tvIncome, d: a.d.tvIncome }) + ' vs ' + TV_SEGUNDA);
  if (a.payloadEco.gateDemand === 0.65 && a.d.gateDemand === 0.65) {
    ok(etiqueta + ': demanda degradada sostenida (0.65 en payload y D)');
  } else fail(etiqueta + ': gateDemand incorrecto: ' + JSON.stringify({ payload: a.payloadEco.gateDemand, d: a.d.gateDemand }));
  if (a.payloadEco.startBudget === BUDGET_SEGUNDA) {
    ok(etiqueta + ': presupuesto degradado sostenido exacto (' + BUDGET_SEGUNDA + ' = base×0.5, mérito 1.0 de mitad de tabla)');
  } else fail(etiqueta + ': presupuesto inesperado: ' + a.payloadEco.startBudget + ' vs ' + BUDGET_SEGUNDA);
  if (a.payloadEco.stadiumCapacity === CAPACIDAD && a.stateCapacity === CAPACIDAD) {
    ok(etiqueta + ': el aforo sigue intacto en permanencia (' + CAPACIDAD + ' plazas)');
  } else fail(etiqueta + ': el aforo se movió: ' + JSON.stringify({ payload: a.payloadEco.stadiumCapacity, state: a.stateCapacity }));
  const esperada = Math.round(CAPACIDAD * 0.8 * 0.65);
  if (a.gate.attendance === esperada) {
    ok(etiqueta + ': taquilla de fábrica degradada exacta (' + a.gate.attendance + ' espectadores)');
  } else fail(etiqueta + ': asistencia inesperada: ' + a.gate.attendance + ' vs ' + esperada);
}

/* invariantes de la composición divergente con el usuario en Segunda */
function checkComposicionSegunda(a, etiqueta, tablaForzada) {
  const enPrimera = a.comp.primera.indexOf(a.userTeam) >= 0;
  const enSegunda = a.comp.segunda.indexOf(a.userTeam) >= 0;
  if (!enPrimera && enSegunda) {
    ok(etiqueta + ': el usuario vive en la composición de Segunda (fuera de Primera, dentro de Segunda)');
  } else fail(etiqueta + ': usuario mal ubicado — primera:' + enPrimera + ' segunda:' + enSegunda);
  const todas = a.comp.primera.concat(a.comp.segunda);
  const unicas = new Set(todas);
  if (unicas.size === todas.length) ok(etiqueta + ': composición disjunta sin duplicados (' + todas.length + ' clubes)');
  else fail(etiqueta + ': clubes duplicados entre divisiones: ' + todas.length + ' entradas, ' + unicas.size + ' únicas');
  if (a.comp.primera.length === 20 && a.comp.segunda.length === 16) {
    ok(etiqueta + ': tamaños exactos de la rotación (20 Primera / 16 Segunda)');
  } else fail(etiqueta + ': tamaños inesperados: ' + a.comp.primera.length + '/' + a.comp.segunda.length);
  /* la liga que se juega es exactamente la composición de Segunda */
  const segundaOrd = a.comp.segunda.slice().sort();
  if (JSON.stringify(a.teamsD) === JSON.stringify(segundaOrd)) {
    ok(etiqueta + ': la liga jugada (D.teams) ES la composición de Segunda, bit a bit');
  } else fail(etiqueta + ': D.teams no coincide con comp.segunda');
  /* la rotación de IA ocurrió sin el usuario: los tres primeros de la
     tabla forzada de Segunda están ahora en Primera */
  if (tablaForzada && tablaForzada.length) {
    const suben = tablaForzada.slice(0, 3);
    const todosEnPrimera = suben.every((id) => a.comp.primera.indexOf(id) >= 0 && a.comp.segunda.indexOf(id) < 0);
    if (todosEnPrimera) {
      ok(etiqueta + ': los 3 primeros de la tabla de Segunda suben a Primera sin el usuario (rotación IA fiel a la tabla)');
    } else fail(etiqueta + ': los ascendidos no están en Primera: ' + suben.join(','));
    const movimientos = a.offseason.moves;
    if (movimientos && movimientos.up === 3 && movimientos.down === 3 && !movimientos.userPromoted && !movimientos.userRelegated && movimientos.userStaysDown) {
      ok(etiqueta + ': el verano cuenta la permanencia — 3 suben y 3 bajan sin el usuario (userStaysDown)');
    } else fail(etiqueta + ': moves del verano incoherentes: ' + JSON.stringify(movimientos));
  }
}

/* ================= LA ARCADA — una sola carrera en el abismo ================= */
console.log('== smoke-permanencia-segunda: la rama en la que el usuario SE QUEDA ==');
await arranqueCarrera('2000/2001', /madrid/i);

/* ---------- T: temporada del descenso en Primera ---------- */
const antesT = await auditoria();
const nominaPrimera = antesT.weeklyWages;
const simT = await simularTemporada();
if (!simT.over) { fail('la temporada T no terminó'); await browser.close(); process.exit(1); }
ok('temporada T simulada en Primera: ' + simT.ev + ' eventos');
await forzarTablaPos(20);
if (!await hacerTransicion()) { fail('no apareció next-season en T'); await browser.close(); process.exit(1); }

/* ---------- T+1: llegada a Segunda (baseline ligero) ---------- */
const t1 = await auditoria();
if (t1.div !== 2) { fail('el usuario no bajó: div ' + t1.div); await browser.close(); process.exit(1); }
ok('T+1 (' + t1.season + '): el Madrid juega en Segunda — ' + t1.leagueName);
if (t1.payloadEco.tvIncome === TV_SEGUNDA && t1.news.descensoPropio) {
  ok('T+1: economía degradada y noticia del descenso propio en primera persona');
} else fail('T+1 baseline incorrecto: tv ' + t1.payloadEco.tvIncome + ', noticia descenso ' + t1.news.descensoPropio);
info('T+1 mundo vivo: traspasos=' + t1.offseason.transfers + ' cesiones=' + t1.offseason.loans + ' debuts=' + t1.offseason.debuts + ' contratos=' + JSON.stringify(t1.offseason.contracts));
const vivoT1 = t1.offseason;

/* la temporada en Segunda se juega entera y el usuario NO asciende */
const simT1 = await simularTemporada();
if (!simT1.over) { fail('la temporada T+1 en Segunda no terminó'); await browser.close(); process.exit(1); }
ok('T+1 en Segunda simulada entera: ' + simT1.ev + ' eventos (la división es jugable de principio a fin)');
const tablaT1 = await forzarTablaPos(10);
const posT1 = await page.evaluate(() => PCF.league.positionOf(PCF.DATA.userTeam));
if (posT1 === 10) ok('tabla forzada: el Madrid queda 10º en Segunda — ni ascenso ni descenso, la nada del medio');
else fail('la posición forzada no cuajó: ' + posT1 + ' vs 10');
if (!await hacerTransicion()) { fail('no apareció next-season en T+1'); await browser.close(); process.exit(1); }

/* ---------- T+2: PRIMER VERANO DE PERMANENCIA ---------- */
console.log('== T+2: primera permanencia — la degradación se sostiene, el mundo gira sin él ==');
const t2 = await auditoria();
if (t2.div !== 2) { fail('T+2 no está en Segunda: div ' + t2.div); await browser.close(); process.exit(1); }
ok('T+2 (' + t2.season + '): el Madrid sigue en Segunda — la permanencia es real');
checkEconomiaDegradada(t2, 'T+2');
checkComposicionSegunda(t2, 'T+2', tablaT1);
/* la noticia de la permanencia en primera persona */
if (t2.news.permanencia) ok('T+2: el diario cuenta la permanencia — «no logra el ascenso» en primera persona');
else fail('T+2: falta la noticia de permanencia en el diario');
if (t2.news.rotacionUp) ok('T+2: el diario cuenta los ascensos de la élite que giran sin el usuario');
else fail('T+2: falta la noticia de ascensos ajenos');
/* las nóminas no se degradan aunque el club se pudra en Segunda */
const ratioT2 = t2.weeklyWages / nominaPrimera;
if (ratioT2 > 0.75 && ratioT2 < 1.35) {
  ok('T+2: las nóminas NO se degradan en permanencia (ratio ' + ratioT2.toFixed(2) + ' vs Primera — la presión sigue)');
} else fail('T+2: masa salarial fuera de banda: ' + ratioT2.toFixed(2));
/* memoria de rendimiento: dos veranos cosechados, uno por año */
if (t2.mdigestYears.length >= 2) ok('T+2: la digest-memory acumula los dos veranos (' + t2.mdigestYears.join(', ') + ')');
else fail('T+2: digest-memory corta: ' + JSON.stringify(t2.mdigestYears));
/* contratos: ninguno expirado arrastrado */
if (!t2.expirados.length) ok('T+2: los contratos cruzan el verano en Segunda — nadie arrastra un contrato caducado (' + t2.nSquad + ' fichas)');
else fail('T+2: contratos caducados en la plantilla: ' + JSON.stringify(t2.expirados.slice(0, 3)));
info('T+2 mundo vivo: traspasos=' + t2.offseason.transfers + ' cesiones=' + t2.offseason.loans + ' debuts=' + t2.offseason.debuts + ' (propios ' + t2.offseason.debutsMine + ') contratos=' + JSON.stringify(t2.offseason.contracts) + ' syn=' + t2.comp.synClubs);
const vivoT2 = t2.offseason;

/* segunda temporada entera en Segunda, otra vez mitad de tabla */
const simT2 = await simularTemporada();
if (!simT2.over) { fail('la temporada T+2 en Segunda no terminó'); await browser.close(); process.exit(1); }
ok('T+2 en Segunda simulada entera: ' + simT2.ev + ' eventos');
const tablaT2 = await forzarTablaPos(10);
if (!await hacerTransicion()) { fail('no apareció next-season en T+2'); await browser.close(); process.exit(1); }

/* ---------- T+3: SEGUNDO VERANO DE PERMANENCIA — la prueba de la no-acumulación ---------- */
console.log('== T+3: segunda permanencia — el invariante doble: ni empeora ni se restaura ==');
const t3 = await auditoria();
if (t3.div !== 2) { fail('T+3 no está en Segunda: div ' + t3.div); await browser.close(); process.exit(1); }
ok('T+3 (' + t3.season + '): tercera temporada consecutiva en el abismo');
checkEconomiaDegradada(t3, 'T+3');
checkComposicionSegunda(t3, 'T+3', tablaT2);
if (t3.news.permanencia) ok('T+3: la segunda permanencia también se cuenta en el diario');
else fail('T+3: falta la noticia de permanencia');
if (t3.mdigestYears.length >= 3) ok('T+3: la digest-memory sigue acumulando (' + t3.mdigestYears.join(', ') + ')');
else fail('T+3: digest-memory corta: ' + JSON.stringify(t3.mdigestYears));
if (!t3.expirados.length) ok('T+3: contratos coherentes tras tres veranos en Segunda');
else fail('T+3: contratos caducados: ' + JSON.stringify(t3.expirados.slice(0, 3)));
if (t3.careerSeasons >= 3) ok('T+3: el estado de carrera acumula las tres temporadas cerradas (historia viva)');
else fail('T+3: career corto: ' + t3.careerSeasons);
info('T+3 mundo vivo: traspasos=' + t3.offseason.transfers + ' cesiones=' + t3.offseason.loans + ' debuts=' + t3.offseason.debuts + ' (propios ' + t3.offseason.debutsMine + ') contratos=' + JSON.stringify(t3.offseason.contracts) + ' syn=' + t3.comp.synClubs);
const vivoT3 = t3.offseason;

/* EL MUNDO VIVO AGREGADO DEL ARCO — el invariante de diseño honesto:
   con el usuario pudriéndose en Segunda, la élite sigue girando */
console.log('== el mundo vivo con el usuario fuera ==');
const traspasosArco = [vivoT1, vivoT2, vivoT3].reduce((s, v) => s + (v.transfers || 0), 0);
const cesionesArco = [vivoT1, vivoT2, vivoT3].reduce((s, v) => s + (v.loans || 0), 0);
const debutsArco = [vivoT1, vivoT2, vivoT3].reduce((s, v) => s + (v.debuts || 0), 0);
const renovacionesArco = [vivoT1, vivoT2, vivoT3].reduce((s, v) => s + ((v.contracts && v.contracts.renewed) || 0), 0);
const salidasArco = [vivoT1, vivoT2, vivoT3].reduce((s, v) => s + ((v.contracts && v.contracts.exits) || 0), 0);
if (traspasosArco > 0) ok('el mercado interior gira con el usuario en Segunda: ' + traspasosArco + ' traspasos IA en los tres veranos del arco');
else fail('el mercado interior no se movió en todo el arco de Segunda');
if (cesionesArco > 0) ok('las cesiones giran con el usuario en Segunda: ' + cesionesArco + ' en los tres veranos del arco');
else fail('ninguna cesión en todo el arco de Segunda');
if (debutsArco > 0) ok('la cantera sigue pariendo con el usuario en Segunda: ' + debutsArco + ' debuts en los tres veranos');
else fail('ningún debut en todo el arco de Segunda');
if (renovacionesArco + salidasArco > 0) {
  ok('el verano contractual cruza Segunda: ' + renovacionesArco + ' renovaciones y ' + salidasArco + ' salidas libres en el arco');
} else fail('ningún evento contractual en todo el arco de Segunda');
if (t3.news.mercado) ok('el diario del arranque cuenta el mercado de la élite aunque el usuario no la juegue');
else fail('falta la noticia agregada del mercado en T+3');

/* la tercera temporada en Segunda, esta vez campeón para la vuelta */
const simT3 = await simularTemporada();
if (!simT3.over) { fail('la temporada T+3 en Segunda no terminó'); await browser.close(); process.exit(1); }
ok('T+3 en Segunda simulada entera: ' + simT3.ev + ' eventos');
await forzarTablaPos(1);
if (!await hacerTransicion()) { fail('no apareció next-season en T+3'); await browser.close(); process.exit(1); }

/* ---------- T+4: LA VUELTA LIMPIA tras la permanencia ---------- */
console.log('== T+4: campeón de Segunda — la vuelta limpia después de pudrirse ==');
const t4 = await auditoria();
if (t4.div !== 1) { fail('el ascenso no devolvió a Primera tras la permanencia: div ' + t4.div); await browser.close(); process.exit(1); }
ok('T+4 (' + t4.season + '): el Madrid vuelve a la élite tras tres temporadas en Segunda');
if (t4.news.ascenso) ok('el diario celebra el ascenso de vuelta en primera persona');
else fail('falta la noticia del ascenso de vuelta');
if (t4.payloadEco.tvIncome === TV_PRIMERA && t4.d.tvIncome === TV_PRIMERA) {
  ok('la TV se restaura completa tras la permanencia (' + t4.payloadEco.tvIncome + ') — la degradación no deja cicatriz');
} else fail('TV restaurada incorrecta: ' + JSON.stringify({ payload: t4.payloadEco.tvIncome, d: t4.d.tvIncome }) + ' vs ' + TV_PRIMERA);
if (t4.payloadEco.gateDemand === 1 && t4.d.gateDemand === 1) {
  ok('la demanda se restaura entera: la grada vuelve sin memoria del abismo');
} else fail('gateDemand tras la vuelta: ' + JSON.stringify({ payload: t4.payloadEco.gateDemand, d: t4.d.gateDemand }));
if (t4.payloadEco.startBudget === Math.round(BUDGET_BASE * 1.5)) {
  ok('el presupuesto de vuelta es el de la élite con mérito de campeón (' + Math.round(BUDGET_BASE * 1.5) + ')');
} else fail('presupuesto de vuelta inesperado: ' + t4.payloadEco.startBudget + ' vs ' + Math.round(BUDGET_BASE * 1.5));
if (t4.gate.attendance === Math.round(CAPACIDAD * 0.8)) {
  ok('la taquilla de fábrica vuelve exacta a la de Primera (' + t4.gate.attendance + ' espectadores)');
} else fail('asistencia restaurada inesperada: ' + t4.gate.attendance + ' vs ' + Math.round(CAPACIDAD * 0.8));
/* la composición de la élite es la que se juega y el usuario está dentro */
if (t4.comp.primera.indexOf(t4.userTeam) >= 0 && t4.comp.segunda.indexOf(t4.userTeam) < 0) {
  ok('el usuario vuelve a la composición de Primera (y sale de la de Segunda)');
} else fail('composición incoherente en la vuelta');
const primeraOrd = t4.comp.primera.slice().sort();
if (JSON.stringify(t4.teamsD) === JSON.stringify(primeraOrd)) {
  ok('la liga jugada en la vuelta ES la composición de Primera, bit a bit');
} else fail('D.teams no coincide con comp.primera en la vuelta');
if (!t4.expirados.length) ok('contratos coherentes también en la vuelta');
else fail('contratos caducados en la vuelta: ' + JSON.stringify(t4.expirados.slice(0, 3)));
await page.screenshot({ path: outDir + '/permanencia-segunda.png' });

/* ---------- resumen ---------- */
console.log('');
console.log('== RESULTADO: ' + oks.length + ' PASS, ' + fails.length + ' FAIL, ' + errors.length + ' errores JS ==');
if (fails.length) console.log('FALLOS:\n - ' + fails.join('\n - '));
if (errors.length) console.log('ERRORES JS:\n - ' + errors.slice(0, 8).join('\n - '));
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
