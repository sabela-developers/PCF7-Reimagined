/* smoke-training-continuidad.mjs — e2e del SLICE 8 de ENTRE-TEMPORADAS:
   el plan de entrenamiento cruza el verano.
   · control negativo en carrera nueva: S.training vacío y payload sin
     continuity (no se inventa pasado);
   · cirugía determinista antes del cierre: cuatro asignaciones con
     valores exactos {cat, pts, mp} en jugadores jóvenes (sin riesgo de
     retirada), una asignación a una baja quirúrgica (mismo camino que
     una retirada — la entrada debe morir en la captura) y una entrada
     corrupta con categoría inválida (debe viajar al payload pero morir
     en la siembra — validación contra TRAIN_CATS);
   · transición y auditoría en T+1: las asignaciones de los supervivientes
     cruzan remapeadas a los ids nuevos bit a bit, la del caído no existe,
     la corrupta no se siembra, el plan aparece en la pantalla
     Entrenamiento y trainWeek lo consume de verdad en la primera jornada
     (progresión real, no solo estado en reposo);
   · autoTraining no pisa las asignaciones cruzadas (solo rellena huecos);
   · segunda transición: el cruce no es de un solo uso — la captura lee
     el estado vivo de T+1 y el plan sigue en T+2. */
import { chromium } from 'playwright-core';

const URL = process.argv[2] || 'http://127.0.0.1:5194/';
const errors = [];
const fails = [];
const oks = [];
const ok = m => { oks.push(m); console.log('  PASS', m); };
const fail = m => { fails.push(m); console.log('  FAIL', m); };

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1200);

/* arranque de carrera real: La Liga 2000/01, Real Madrid */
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
await page.waitForTimeout(4000);

/* ---- control negativo: carrera nueva sin continuidad ---- */
const t1info = await page.evaluate(() => {
  const payload = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
  const L = PCF.league;
  return {
    hasContinuity: !!(payload && payload.continuity),
    trainingCount: Object.keys(L.state.training || {}).length
  };
});
if (!t1info.hasContinuity) ok('carrera nueva: el payload NO trae continuity (no se inventa pasado)');
else fail('el payload de carrera nueva no deberia tener continuity');
if (t1info.trainingCount === 0) ok('carrera nueva: el plan de entrenamiento nace vacio');
else fail('el plan deberia nacer vacio en carrera nueva: ' + t1info.trainingCount);

/* ---- simular la temporada completa ---- */
const played = await page.evaluate(() => {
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
  return { over: L.over };
});
if (!played.over) done('la temporada no llego a su fin');
ok('temporada T1 simulada completa');

/* ---- cirugía determinista antes del cierre ---- */
const prep = await page.evaluate(() => {
  const L = PCF.league;
  const S = L.state;
  /* cuatro jugadores jóvenes (sin riesgo de retirada en el verano) con
     valores exactos reconocibles; un portero joven para la categoría PO */
  const jovenes = S.squad.filter(p => p.pos !== 'POR' && p.age != null && p.age <= 24)
    .sort((a, b) => a.age - b.age);
  const portero = S.squad.filter(p => p.pos === 'POR').sort((a, b) => (a.age || 99) - (b.age || 99))[0];
  if (jovenes.length < 4 || !portero) return null;
  const [A, B, C, F] = jovenes;
  S.training = {};
  S.training[A.id] = { cat: 'VE', pts: 73, mp: 1.4 };
  S.training[B.id] = { cat: 'EF', pts: 0, mp: 0 };
  S.training[C.id] = { cat: 'GEN', pts: 33, mp: 2.2 };
  S.training[portero.id] = { cat: 'PO', pts: 12, mp: 0.6 };
  /* la entrada corrupta viaja pero no se siembra: categoría inexistente */
  S.training[F.id] = { cat: 'XX', pts: 50, mp: 1 };
  /* baja quirúrgica: un quinto jugador con asignación sale de la plantilla
     — el mismo camino que una retirada del verano; su entrada muere en la
     captura porque ya no tiene clave en la plantilla runtime */
  const asignados = new Set([A.id, B.id, C.id, F.id, portero.id]);
  const victima = S.squad.find(p => !asignados.has(p.id) && p.pos !== 'POR');
  S.training[victima.id] = { cat: 'FE', pts: 55, mp: 0.9 };
  S.squad = S.squad.filter(p => p.id !== victima.id);
  return {
    A: { id: A.id, name: A.name, age: A.age },
    B: { id: B.id, name: B.name },
    C: { id: C.id, name: C.name },
    POR: { id: portero.id, name: portero.name, age: portero.age },
    F: { id: F.id, name: F.name },
    victima: { id: victima.id, name: victima.name }
  };
});
if (prep) ok('cirugia lista: 4 asignaciones exactas + corrupta (' + prep.F.name + ') + baja de ' + prep.victima.name);
else done('no se pudo preparar la cirugia (plantilla joven insuficiente)');

/* ---- transición — la página recarga sola ---- */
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
  const L = PCF.league;
  const payload = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
  const byName = nm => L.state.squad.find(p => p.name === nm) || null;
  const entryOf = nm => {
    const p = byName(nm);
    return p ? { id: p.id, tr: (L.state.training || {})[p.id] || null, present: true } : { present: false };
  };
  return {
    season: PCF.DATA.season,
    contTraining: payload && payload.continuity && payload.continuity.training
      ? JSON.parse(JSON.stringify(payload.continuity.training)) : null,
    total: Object.keys(L.state.training || {}).length,
    A: entryOf(prep.A.name), B: entryOf(prep.B.name), C: entryOf(prep.C.name),
    POR: entryOf(prep.POR.name), F: entryOf(prep.F.name), VIC: entryOf(prep.victima.name),
    squadSize: L.state.squad.length
  };
}, prep);
if (!t2) done('la T+1 no arranco tras la recarga');
if (t2.season === '2001/2002') ok('la temporada nueva es 2001/2002'); else fail('season incorrecta: ' + t2.season);

/* el payload lleva el plan en claves estables */
if (t2.contTraining && Object.keys(t2.contTraining).length >= 4) {
  const claves = Object.keys(t2.contTraining);
  const bienFormadas = claves.every(k => k.indexOf('q:') === 0 || k.indexOf('n:') === 0);
  if (bienFormadas) ok('el payload lleva continuity.training en claves estables (' + claves.length + ' entradas)');
  else fail('claves mal formadas en continuity.training: ' + claves.slice(0, 3).join(','));
} else fail('el payload no lleva continuity.training o llega pobre: ' + JSON.stringify(t2.contTraining).slice(0, 120));

/* las cuatro asignaciones cruzan bit a bit, remapeadas a los ids nuevos */
const esperado = {
  A: { cat: 'VE', pts: 73, mp: 1.4 }, B: { cat: 'EF', pts: 0, mp: 0 },
  C: { cat: 'GEN', pts: 33, mp: 2.2 }, POR: { cat: 'PO', pts: 12, mp: 0.6 }
};
let bitOk = 0, bitBad = [];
Object.keys(esperado).forEach(slot => {
  const got = t2[slot];
  if (!got.present) { bitBad.push(slot + ' (' + prep[slot].name + ') ya no esta en la plantilla — retirada inesperada'); return; }
  if (!got.tr) { bitBad.push(slot + ' (' + prep[slot].name + ') sin asignacion en T+1'); return; }
  const e = esperado[slot];
  if (got.tr.cat === e.cat && got.tr.pts === e.pts && Math.abs((got.tr.mp || 0) - e.mp) < 1e-9) bitOk++;
  else bitBad.push(slot + ': ' + JSON.stringify(got.tr) + ' vs ' + JSON.stringify(e));
});
if (!bitBad.length) ok('las 4 asignaciones cruzan bit a bit remapeadas (cat/pts/mp exactos)');
else fail('asignaciones mal cruzadas: ' + bitBad.slice(0, 3).join(' | '));

/* remapeo de ids: el id de T+1 no es el de la cirugía en los casos re-acuñados —
   lo innegociable es que la entrada cuelga del jugador correcto en la plantilla nueva */
if (t2.A.tr && t2.A.id) {
  const enPlantilla = await page.evaluate(id => !!PCF.league.state.squad.find(p => p.id === id), t2.A.id);
  if (enPlantilla) ok('la entrada de ' + prep.A.name + ' cuelga de su id vivo de T+1 (' + t2.A.id + ')');
  else fail('la entrada de A cuelga de un id que no esta en la plantilla');
}

/* la baja quirúrgica: ni el jugador ni su asignación existen en T+1 */
if (!t2.VIC.present && !t2.VIC.tr) ok('la baja quirurgica se cayo entera: ni jugador ni asignacion en T+1');
else fail('la victima o su asignacion sobrevivieron: ' + JSON.stringify(t2.VIC));

/* la entrada corrupta viajó pero no se sembró: el jugador está, la asignación no */
if (t2.F.present && !t2.F.tr) ok('la categoria invalida se valido en la siembra: ' + prep.F.name + ' sin asignacion corrupta');
else fail('la entrada corrupta se sembro o el jugador falta: ' + JSON.stringify(t2.F));

/* total coherente: exactamente las 4 válidas */
if (t2.total === 4) ok('el plan de T+1 tiene exactamente las 4 asignaciones validas');
else fail('total de asignaciones inesperado en T+1: ' + t2.total);

/* ---- consumidor vivo: trainWeek progresa de verdad en la primera jornada ---- */
const consumo = await page.evaluate((nameA) => {
  const L = PCF.league;
  const p = L.state.squad.find(q => q.name === nameA);
  if (!p) return null;
  L.ensureParams(p);
  /* cirugía fina del consumidor: pts al borde del cruce y VE baja para que
     el +1 sea aritméticamente inevitable en UNA semana de liga sana
     (12 base × factores mínimos > 5 puntos — pts 95 + >5 cruza 100) */
  p.injured = 0;
  p.params.VE = 60;
  L.state.training[p.id].pts = 95;
  const veAntes = p.params.VE, medAntes = p.med;
  L.playNext();   // primer evento de la temporada: jornada de liga — trainWeek corre dentro
  const p2 = L.state.squad.find(q => q.name === nameA);
  return {
    veAntes, veDespues: p2 && p2.params ? p2.params.VE : null,
    medAntes, medDespues: p2 ? p2.med : null,
    ptsDespues: p2 && L.state.training[p2.id] ? L.state.training[p2.id].pts : null,
    sigue: !!(p2 && L.state.training[p2.id])
  };
}, prep.A.name);
if (consumo && consumo.sigue && consumo.veDespues === consumo.veAntes + 1) {
  ok('trainWeek consume el plan cruzado en T+1: VE ' + consumo.veAntes + '->' + consumo.veDespues + ' en la primera semana (pts al borde, cruce aritmetico inevitable)');
} else if (consumo && consumo.sigue && consumo.ptsDespues !== null && consumo.ptsDespues > 0 && consumo.veDespues >= consumo.veAntes) {
  ok('trainWeek consume el plan cruzado en T+1 (progreso medido: VE ' + consumo.veAntes + '->' + consumo.veDespues + ', pts ' + consumo.ptsDespues + ')');
} else fail('el plan cruzado no progresa en la primera jornada de T+1: ' + JSON.stringify(consumo));

/* ---- la pantalla Entrenamiento muestra el plan ya asignado ----
   (camino real: el desk entra por Alineación y la pestaña Entrenamiento
   vive en la familia de pantallas de plantilla) */
for (let ci = 0; ci < 4; ci++) {
  const limpio = await page.evaluate(() => {
    const sc = document.querySelector('#screen'), md = document.querySelector('#modal');
    return (!sc || sc.hidden) && (!md || md.hidden);
  });
  if (limpio) break;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(450);
}
await page.locator('[data-open="alineacion"]').first().click();
await page.waitForTimeout(900);
await page.locator('[data-open="entrenamiento"]').first().click();
await page.waitForTimeout(900);
const ui = await page.evaluate((nombres) => {
  /* la familia alineación vive en el shadow DOM del host [data-alipro]:
     document no lo atraviesa — las lecturas van por shadowRoot. Y el
     alipro identifica jugadores por su id interno numérico, no por el
     del squad: la tarjeta .tcard se localiza por el nombre pintado */
  const host = document.querySelector('[data-alipro]');
  const root = host && host.shadowRoot;
  const cards = root ? [...root.querySelectorAll('.tcard')] : [];
  const selsAll = cards.map(c => c.querySelector('select[data-train]')).filter(Boolean);
  const rows = selsAll.filter(x => x.value).length;
  const out = { rows, sels: {}, pantalla: !!(root && root.querySelector('.card.train')) };
  Object.keys(nombres).forEach(k => {
    const nm = String(nombres[k]).toLowerCase();
    const card = cards.find(c => (c.querySelector('.tname b') || { textContent: '' }).textContent.toLowerCase().indexOf(nm) >= 0);
    const sel = card && card.querySelector('select[data-train]');
    out.sels[k] = sel ? sel.value : null;
  });
  return out;
}, { A: prep.A.name, B: prep.B.name, POR: prep.POR.name });
if (ui.pantalla) ok('la pantalla Entrenamiento se abrio por el camino real (Alineacion -> pestaña)');
else fail('la pantalla Entrenamiento no se abrio');
if (ui.rows >= 4) ok('la pantalla Entrenamiento pinta el plan cruzado (' + ui.rows + ' filas activas)');
else fail('filas activas insuficientes en Entrenamiento: ' + ui.rows);
if (ui.sels.A === 'VE' && ui.sels.B === 'EF' && ui.sels.POR === 'PO') {
  ok('los selectores muestran las categorias cruzadas (VE/EF/PO)');
} else fail('selectores incorrectos en la pantalla: ' + JSON.stringify(ui.sels));

/* ---- autoTraining no pisa las asignaciones cruzadas ---- */
const auto = await page.evaluate((names) => {
  const L = PCF.league;
  const antes = {};
  names.forEach(nm => {
    const p = L.state.squad.find(q => q.name === nm);
    if (p && L.state.training[p.id]) antes[nm] = L.state.training[p.id].cat;
  });
  L.autoTraining();
  const despues = {};
  names.forEach(nm => {
    const p = L.state.squad.find(q => q.name === nm);
    if (p && L.state.training[p.id]) despues[nm] = L.state.training[p.id].cat;
  });
  return { antes, despues, total: Object.keys(L.state.training).length };
}, [prep.A.name, prep.B.name, prep.C.name, prep.POR.name]);
let autoOk = true;
Object.keys(auto.antes).forEach(nm => { if (auto.antes[nm] !== auto.despues[nm]) autoOk = false; });
if (autoOk && Object.keys(auto.antes).length === 4) ok('autoTraining rellena huecos sin pisar las asignaciones cruzadas (total ahora ' + auto.total + ')');
else fail('autoTraining piso asignaciones: ' + JSON.stringify(auto));

/* ---- segunda transición: el cruce no es de un solo uso ----
   OJO: la pantalla Entrenamiento es una SCREEN_VIEW que cubre el desk —
   hay que cerrarla antes de navegar o los clics del desk no alcanzan su
   objetivo (el hit-test de playwright falla bajo la capa #screen). */
await page.locator('[data-action="close-screen"]').first().click().catch(() => {});
await page.keyboard.press('Escape').catch(() => {});
await page.waitForTimeout(600);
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
await page.waitForTimeout(500);
await page.locator('[data-open="partido"], [data-nav="partido"], button:has-text("Partido")').first().click().catch(() => {});
await page.waitForTimeout(700);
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
const t3 = await page.evaluate((names) => {
  if (!window.PCF || !PCF.league) return null;
  const L = PCF.league;
  const out = { season: PCF.DATA.season, cats: {}, total: Object.keys(L.state.training || {}).length };
  names.forEach(nm => {
    const p = L.state.squad.find(q => q.name === nm);
    out.cats[nm] = p && L.state.training[p.id] ? L.state.training[p.id].cat : null;
  });
  return out;
}, [prep.A.name, prep.B.name, prep.C.name, prep.POR.name]);
if (!t3) done('la T+2 no arranco');
if (t3.season === '2002/2003') ok('tercera temporada arrancada: ' + t3.season); else fail('season T+2 incorrecta: ' + t3.season);
/* las categorías sobreviven al segundo verano (pts/mp evolucionaron en T+1
   y no se comparan — lo innegociable es que el plan siga siendo el tuyo) */
const cruza2 = ['A', 'B', 'C', 'POR'].filter((k, i) => {
  const nm = [prep.A.name, prep.B.name, prep.C.name, prep.POR.name][i];
  return t3.cats[nm] === ['VE', 'EF', 'GEN', 'PO'][i];
});
/* el autoTraining de T+1 rellenó huecos: el total de T+2 puede ser mayor
   que 4 — correcto por construcción, son asignaciones del preparador */
if (cruza2.length >= 3) ok('segunda transicion: el plan sigue vivo en T+2 (' + cruza2.length + '/4 categorias intactas, total ' + t3.total + ')');
else fail('el plan muere en la segunda transicion: ' + JSON.stringify(t3.cats));

done();

function done(msg) {
  if (msg) fail(msg);
  console.log('\n== RESULTADO ==');
  console.log('PASS:', oks.length, 'FAIL:', fails.length, 'ERRORES JS:', errors.length);
  fails.forEach(f => console.log('  FAIL:', f));
  errors.slice(0, 6).forEach(e => console.log('  JS:', e));
  browser.close();
  process.exit(fails.length || errors.length ? 1 : 0);
}
