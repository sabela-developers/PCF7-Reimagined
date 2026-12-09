/* Verificación end-to-end de la pantalla de ENTRENAMIENTO:
   launcher → setup → teamsel 2000/01 → Real Madrid → Entrenamiento.
   Comprueba: la pantalla propia dentro del stage, la tabla por líneas con
   estrellas EF/ME y un desplegable de trabajo por jugador, la asignación
   manual por categoría, el contador n/30, el botón AUTO (porteros→PORTERO,
   veteranos→E.FORMA, resto→atributo clave más flojo), el panel del
   preparador con su nivel y multiplicador, la progresión REAL semanal por
   el camino de verdad (playLiga/trainWeek): puntos de progreso, +1 de
   atributo, subida de media con la convención CA≥med−1, el efecto de
   E.FORMA en la recuperación semanal comparado con un control, el tope de
   30 entrenables y la persistencia tras recarga.
   Uso: node tools/visual/smoke-entrenamiento.mjs [url] */
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((c) => existsSync(c));
if (!executablePath) throw new Error('No Chrome/Edge');

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const outDir = 'artifacts/visual';
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
const fails = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 180)); });
const check = (cond, msg) => { if (!cond) fails.push(msg); };

/* La familia de pantallas de plantilla entra solo por Alineación (la
   línea paralela integró también entrenamiento y seguros en la barra):
   en el escritorio ya no hay fila propia — se abre Alineación y se
   pulsa la pestaña. */
async function abrirFamilia() {
  await page.locator('[data-open="alineacion"]').first().click();
  await page.waitForTimeout(900);
  await page.locator('[data-open="entrenamiento"]').first().click();
  await page.waitForTimeout(1000);
}

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.PCF && PCF.league, { timeout: 20000 });
await page.waitForTimeout(1000);

/* --- flujo hasta el despacho con Real Madrid 2000/01 --- */
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(2000);
const ypanel = page.locator('[data-ts="ypanel"]').first();
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
else errors.push('no existe el botón de temporada 2000/2001');
let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
if (!(await club.count())) club = page.locator('.ts-club').first();
await club.click();
await page.waitForTimeout(500);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(7000);
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1200);

const boot = await page.evaluate(() => ({
  booted: PCF.packboot.booted(), season: PCF.DATA.season,
  squad: PCF.league.state.squad.length,
  training: PCF.league.trainingCount(),
  menuRow: !!document.querySelector('[data-open="alineacion"]'),
}));
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
check(boot.booted, 'packboot no arrancó');
check(boot.menuRow, 'no existe la fila de menú de Alineación (entrada de la familia de plantilla)');
check(boot.training === 0, `el entrenamiento no arranca vacío (${boot.training})`);

/* --- abrir ENTRENAMIENTO: pantalla propia dentro del stage --- */
await abrirFamilia();
const frame = await page.evaluate(() => {
  const scr = document.querySelector('#screen');
  const ent = document.querySelector('.ent');
  return {
    screenVisible: scr && !scr.hidden,
    modalHidden: document.querySelector('#modal').hidden,
    ent: !!ent, dentro: ent ? !!ent.closest('#screen') : false,
    stage: ent ? !!ent.closest('#stage') : false,
    title: (document.querySelector('#scr-title') || {}).textContent || '',
    seps: document.querySelectorAll('.ent__sep').length,
    sepTxt: [...document.querySelectorAll('.ent__sep')].map((r) => r.textContent.trim()),
    filas: document.querySelectorAll('.ent__table tbody tr td select[data-train]').length,
    count: (document.querySelector('.ent__bar .ali__count b') || {}).textContent || '',
    coach: (document.querySelector('.ent__coachname') || {}).textContent || '',
    eff: (document.querySelector('.ent__coacheff b') || {}).textContent || '',
    lvlOn: document.querySelectorAll('.ent__coach .level i.on').length,
    squad: PCF.league.state.squad.length,
  };
});
console.log('=== MARCO DE LA PANTALLA ===');
console.log(JSON.stringify(frame, null, 1));
check(frame.screenVisible && frame.modalHidden, 'la pantalla no abrió como pantalla propia');
check(frame.ent && frame.dentro && frame.stage, 'la pantalla no vive dentro de #screen/#stage');
check(frame.seps === 4, `líneas de la tabla ${frame.seps} != 4 (POR/DEF/MED/DEL)`);
check(/Porteros/i.test(frame.sepTxt[0] || ''), 'la primera línea no es PORTEROS');
check(frame.filas === frame.squad, `selects ${frame.filas} != plantilla ${frame.squad}`);
check(frame.count === '0/30', `contador inicial ${frame.count} != 0/30`);
check(/Menéndez|Preparador/i.test(frame.coach) || frame.coach.length > 2, 'no se ve el preparador');
check(frame.eff === '×1.45', `multiplicador del preparador ${frame.eff} != ×1.45 (nivel 5)`);
check(frame.lvlOn === 5, `nivel del preparador ${frame.lvlOn} != 5 estrellas`);
/* estrellas EF/ME presentes en las filas */
const stars = await page.evaluate(() => document.querySelectorAll('.ent__table .ent__stars').length);
check(stars === frame.squad * 2, `estrellas EF/ME ${stars} != ${frame.squad * 2} (dos por jugador)`);
await page.screenshot({ path: `${outDir}/entrenamiento-inicial.png` });

/* --- asignación manual: un joven de campo a PASE y un suplente a E.FORMA --- */
const objetivos = await page.evaluate(() => {
  const s = PCF.league.state;
  const xi = new Set(s.xi);
  const campo = s.squad.filter((p) => p.pos !== 'POR' && p.age != null);
  const joven = campo.filter((p) => p.age <= 24).sort((a, b) => a.age - b.age || b.med - a.med)[0];
  const banquillo = s.squad.filter((p) => !xi.has(p.id) && p.pos !== 'POR' && !p.injured);
  return {
    joven: joven ? { id: joven.id, name: joven.short, age: joven.age, pos: joven.pos } : null,
    b1: banquillo[0] ? { id: banquillo[0].id, name: banquillo[0].short } : null,
    b2: banquillo[1] ? { id: banquillo[1].id, name: banquillo[1].short } : null,
  };
});
console.log('=== JUGADORES DE PRUEBA ===');
console.log(JSON.stringify(objetivos, null, 1));
check(!!objetivos.joven, 'no hay jugador joven de campo para la prueba');
check(!!objetivos.b1 && !!objetivos.b2, 'no hay dos suplentes de campo para el experimento E.FORMA');

await page.locator(`select[data-train="${objetivos.joven.id}"]`).selectOption('PA');
await page.waitForTimeout(700);
const manual = await page.evaluate((id) => ({
  tr: PCF.league.state.training[id] || null,
  target: PCF.league.trainTargetOf(PCF.league.player(id)),
  count: PCF.league.trainingCount(),
  rowGold: !!document.querySelector(`select[data-train="${id}"]`)?.closest('tr')?.className.includes('ent__row--on'),
}), objetivos.joven.id);
console.log('=== ASIGNACIÓN MANUAL ===');
console.log(JSON.stringify(manual, null, 1));
check(manual.tr && manual.tr.cat === 'PA', 'la asignación manual no se guardó en el modelo');
check(manual.target === 'PA', `el objetivo debería ser PA y es ${manual.target}`);
check(manual.count === 1, `contador de entrenando ${manual.count} != 1`);
check(manual.rowGold, 'la fila con trabajo no lleva el borde oro');

/* cambiar de categoría reinicia pts pero mantiene la ficha (modelo) */
await page.locator(`select[data-train="${objetivos.b1.id}"]`).selectOption('EF');
await page.waitForTimeout(600);
const efTr = await page.evaluate((id) => (PCF.league.state.training[id] || {}).cat, objetivos.b1.id);
check(efTr === 'EF', `la asignación E.FORMA no se guardó (${efTr})`);

/* --- AUTO: rellena solo huecos, porteros a PO, veteranos a EF --- */
await page.locator('[data-action="train-auto"]').first().click();
await page.waitForTimeout(800);
const auto = await page.evaluate(() => {
  const s = PCF.league.state;
  const porters = s.squad.filter((p) => p.pos === 'POR').map((p) => (s.training[p.id] || {}).cat);
  const vets = s.squad.filter((p) => p.age != null && p.age >= 30 && p.pos !== 'POR').map((p) => (s.training[p.id] || {}).cat);
  return {
    n: PCF.league.trainingCount(),
    count: (document.querySelector('.ent__bar .ali__count b') || {}).textContent || '',
    porters, vets,
    resumen: document.querySelectorAll('.ent__cat').length,
    squad: s.squad.length,
  };
});
console.log('=== TRAS AUTO ===');
console.log(JSON.stringify(auto, null, 1));
check(auto.n === auto.squad, `AUTO entrena a ${auto.n} != plantilla ${auto.squad}`);
check(auto.count === `${auto.squad}/30`, `contador tras AUTO ${auto.count}`);
check(auto.porters.every((c) => c === 'PO'), `los porteros no van todos a PORTERO (${auto.porters})`);
check(auto.vets.every((c) => c === 'EF'), `los veteranos no van todos a E.FORMA (${auto.vets})`);
check(auto.resumen >= 3, 'el reparto de trabajo no se muestra en el panel');
await page.screenshot({ path: `${outDir}/entrenamiento-auto.png` });

/* --- experimento controlado de E.FORMA: dos suplentes con forma 70, uno EF
       y otro de control, misma semana real por la interfaz (quick) --- */
await page.locator('[data-action="close-screen"]').first().click();
await page.waitForTimeout(900);
await page.evaluate(({ b1, b2 }) => {
  const s = PCF.league.state;
  const p1 = s.squad.find((p) => p.id === b1);
  const p2 = s.squad.find((p) => p.id === b2);
  p1.form = 70; p2.form = 70;
  /* titulares frescos y sanos: repairXI no debe tocar el once esta semana */
  s.xi.forEach((id) => { const q = s.squad.find((p) => p.id === id); if (q) { q.form = 99; q.injured = 0; } });
}, { b1: objetivos.b1.id, b2: objetivos.b2.id });
await page.locator('#btn-play').first().click();
await page.waitForTimeout(1500);
const quick = page.locator('button:has-text("Resultado rápido")').first();
if (await quick.count()) await quick.click();
await page.waitForTimeout(4500);
const efExp = await page.evaluate(({ b1, b2 }) => {
  const s = PCF.league.state;
  const p1 = s.squad.find((p) => p.id === b1);
  const p2 = s.squad.find((p) => p.id === b2);
  const xi = new Set(s.xi);
  return {
    efForm: Math.round(p1.form), ctrlForm: Math.round(p2.form),
    efEnXi: xi.has(b1), ctrlEnXi: xi.has(b2),
    jugados: (s.results || []).length,
    training1: s.training[b1] ? { ...s.training[b1] } : null,
  };
}, { b1: objetivos.b1.id, b2: objetivos.b2.id });
console.log('=== EXPERIMENTO E.FORMA (partido real por la interfaz) ===');
console.log(JSON.stringify(efExp, null, 1));
check(efExp.jugados === 1, `no se jugó la primera jornada (${efExp.jugados})`);
if (!efExp.efEnXi && !efExp.ctrlEnXi) {
  /* Suplente EF: +4 semanal de trainWeek + recuperación de banquillo; el
     control solo la recuperación. Determinista, sin azar en la recuperación. */
  check(efExp.efForm === efExp.ctrlForm + 4,
    `E.FORMA no sumó su recuperación extra (EF ${efExp.efForm} vs control ${efExp.ctrlForm})`);
} else {
  console.log('aviso: alguno de los controles entró en el once, comparación saltada');
}
/* E.FORMA no acumula pts de atributo: su beneficio es la recuperación */
check(efExp.training1 && efExp.training1.cat === 'EF' && !(efExp.training1.pts > 0),
  'E.FORMA no debería acumular pts de atributo');
await page.locator('[data-action="close"]').first().click().catch(() => {});
await page.waitForTimeout(700);

/* --- acelerar media temporada por el camino real (playNext es la misma
       función que pulsa el botón Seguir; solo se salta la animación) --- */
const base = await page.evaluate(() => {
  const s = PCF.league.state;
  const snap = {};
  s.squad.forEach((p) => { snap[p.id] = { med: p.med, params: p.params ? { ...p.params } : null }; });
  return snap;
});
const sim = await page.evaluate((obj) => {
  const L = PCF.league;
  let iter = 0;
  while (L.state.results.length < obj.semanas && iter < 100 && !L.over) { L.playNext(); iter++; }
  return { semanas: L.state.results.length, iter, over: L.over };
}, { semanas: 24 });
console.log('=== SIMULACIÓN ACELERADA ===');
console.log(JSON.stringify(sim, null, 1));
check(sim.semanas >= 15, `no se alcanzaron las semanas de liga necesarias (${sim.semanas})`);

const prog = await page.evaluate((snap) => {
  const s = PCF.league.state;
  let attrUps = 0, medUps = 0, conPts = 0, caRoto = [];
  const detalle = [];
  Object.keys(s.training || {}).forEach((id) => {
    const p = s.squad.find((q) => q.id === id);
    const tr = s.training[id];
    if (!p || !tr) return;
    const antes = snap[id];
    if (!antes) return;
    if (tr.cat === 'EF') return;
    let ups = 0;
    if (p.params && antes.params) {
      Object.keys(p.params).forEach((k) => { if (p.params[k] > (antes.params[k] || 0)) ups += p.params[k] - antes.params[k]; });
    }
    attrUps += ups;
    if (p.med > antes.med) medUps += p.med - antes.med;
    if ((tr.pts || 0) > 0) conPts++;
    if (ups > 0 || (tr.pts || 0) > 1) detalle.push(`${p.short} ${tr.cat} +${ups} (pts ${Math.round(tr.pts || 0)}, med ${antes.med}→${p.med})`);
    if (p.params && p.med > antes.med && p.params.CA < p.med - 1) caRoto.push(p.short);
  });
  return { attrUps, medUps, conPts, caRoto, detalle: detalle.slice(0, 10), entrenando: Object.keys(s.training || {}).length };
}, base);
console.log('=== PROGRESIÓN TRAS ' + sim.semanas + ' JORNADAS ===');
console.log(JSON.stringify(prog, null, 1));
check(prog.attrUps >= 5, `progresión de atributos insuficiente: ${prog.attrUps} puntos totales`);
check(prog.medUps >= 1, `ninguna media subió con el entrenamiento (medUps=${prog.medUps})`);
check(prog.conPts >= 5, `pocos jugadores acumulan progreso semanal (${prog.conPts})`);
check(prog.caRoto.length === 0, `CA por debajo de med−1 tras subir media: ${prog.caRoto}`);

/* --- volver a la pantalla y comprobar que el progreso se pinta --- */
await abrirFamilia();
const pintado = await page.evaluate(() => {
  const barras = [...document.querySelectorAll('.ent__progwrap b')].map((b) => parseInt(b.textContent, 10) || 0);
  const works = [...document.querySelectorAll('.ent__work b')].map((b) => b.textContent);
  return {
    barras: barras.length,
    conProgreso: barras.filter((v) => v > 0).length,
    targets: works.slice(0, 8),
    resumen: [...document.querySelectorAll('.ent__cat')].map((c) => c.textContent.trim()).slice(0, 6),
  };
});
console.log('=== PROGRESO PINTADO EN LA PANTALLA ===');
console.log(JSON.stringify(pintado, null, 1));
check(pintado.conProgreso >= 3, `el progreso no se pinta en las filas (${pintado.conProgreso} con avance)`);
await page.screenshot({ path: `${outDir}/entrenamiento-progreso.png` });

/* --- persistencia: grabar y recargar --- */
const antesDeGrabar = await page.evaluate(() => {
  PCF.league.save();
  return JSON.parse(JSON.stringify(PCF.league.state.training));
});
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.PCF && PCF.league && PCF.league.state, { timeout: 20000 });
await page.waitForTimeout(1500);
const pers = await page.evaluate(() => ({
  training: PCF.league.state.training,
  n: PCF.league.trainingCount(),
  sampleMed: PCF.league.state.squad.slice(0, 4).map((p) => p.med),
}));
const mismasKeys = JSON.stringify(Object.keys(pers.training || {}).sort()) === JSON.stringify(Object.keys(antesDeGrabar).sort());
console.log('=== PERSISTENCIA ===');
console.log(JSON.stringify({ antes: Object.keys(antesDeGrabar).length, despues: pers.n, mismasKeys }, null, 1));
check(mismasKeys && pers.n === Object.keys(antesDeGrabar).length, 'la asignación de entrenamiento no persistió tras recargar');
const ptsPersisten = Object.keys(antesDeGrabar).every((id) => {
  const a = antesDeGrabar[id], b = (pers.training || {})[id];
  return b && b.cat === a.cat && Math.abs((b.pts || 0) - (a.pts || 0)) < 0.01;
});
check(ptsPersisten, 'los puntos de progreso no sobrevivieron a la recarga');

/* --- tope de 30: con la plantilla real de 24 no se alcanza jugando, así que
       el límite se ejerce a nivel de modelo con fichas sintéticas temporales
       (no se graban: la recarga posterior las descarta) --- */
const tope = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const antes = L.trainingCount();
  /* rellenar la plantilla con copias ficticias hasta superar 30 */
  let i = 0;
  while (s.squad.length < 33) {
    i++;
    s.squad.push({ id: 'x-test-' + i, num: 90 + i, name: 'Prueba ' + i, short: 'Prueba ' + i, pos: 'MED', med: 60, age: 22, moral: 80, form: 90, injured: 0 });
  }
  let admitidos = 0;
  for (let k = 1; k <= i; k++) if (L.setTraining('x-test-' + k, 'PA') === true) admitidos++;
  const rechazo = L.setTraining('x-test-1', 'VE'); // ya estaba: cambio de cat no cuenta como nuevo
  const extra = { id: 'x-test-extra', num: 99, name: 'Extra', short: 'Extra', pos: 'DEL', med: 60, age: 22, moral: 80, form: 90, injured: 0 };
  s.squad.push(extra);
  const rExtra = L.setTraining('x-test-extra', 'FE');
  return {
    antes, admitidos, total: L.trainingCount(), rExtra,
    maxTrain: L.MAX_TRAIN,
  };
});
console.log('=== TOPE 30 (límite de modelo) ===');
console.log(JSON.stringify(tope, null, 1));
check(tope.total === tope.maxTrain, `el total entrenando ${tope.total} != ${tope.maxTrain} tras saturar`);
check(tope.rExtra === 'tope', `el jugador 31 no fue rechazado por el tope (${tope.rExtra})`);
/* la recarga descarta las fichas sintéticas (no se grabó nada después) */
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.PCF && PCF.league && PCF.league.state, { timeout: 20000 });
await page.waitForTimeout(1400);
const limpio = await page.evaluate(() => ({
  n: PCF.league.trainingCount(),
  squad: PCF.league.state.squad.length,
  hayFakes: PCF.league.state.squad.some((p) => String(p.id).startsWith('x-test')),
}));
check(!limpio.hayFakes && limpio.squad <= 30, 'las fichas sintéticas del test del tope contaminaron la partida');

console.log('\n=== RESULTADO ===');
if (errors.length) { console.log('ERRORES JS:'); errors.forEach((e) => console.log('  ' + e)); }
if (fails.length) { console.log('FALLOS:'); fails.forEach((f) => console.log('  ' + f)); }
if (!errors.length && !fails.length) console.log('TODO EN VERDE — entrenamiento correcto');
await browser.close();
process.exit(errors.length || fails.length ? 1 : 0);
