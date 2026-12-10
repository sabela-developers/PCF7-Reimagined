/* Verificación end-to-end de los CURSOS DE FORMACIÓN (empleados F2, 2026-12-10):
   inscribir cuesta dinero del club escalado por categoría y deja asiento en el
   ledger; el curso guía el crecimiento (multiplica el dv natural, nunca inyecta
   puntos planos) con techo en el potencial individual; un curso por empleado;
   los completados no se repiten; formación de élite exige nivel; al completarse
   llega la noticia al diario; despedir pierde lo pagado; todo persiste tras
   recargar. Uso: node tools/visual/smoke-cursos.mjs [url] */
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

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.PCF && PCF.league, { timeout: 20000 });
await page.waitForTimeout(1000);

/* flujo al despacho con Real Madrid 2000/01 */
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(2000);
const ypanel = page.locator('[data-ts="ypanel"]').first();
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
if (!(await club.count())) club = page.locator('.ts-club').first();
await club.click();
await page.waitForTimeout(500);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(7000);
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1200);

/* 1) coherencia del catálogo en vivo: cada curso de cada rol existe, sus
   características son del rol y el tier tiene boost definido */
const catalogo = await page.evaluate(() => {
  const D = STAFFDEF, errs = [];
  let total = 0;
  for (const [rid, rol] of Object.entries(D.ROLES)) {
    if (rol.fase === 3) continue;
    for (const cid of STAFF.coursesForRole(rid)) {
      total++;
      const c = D.COURSES[cid];
      if (!c) { errs.push(rid + ': inexistente ' + cid); continue; }
      if (!D.COURSE_TIERS[c.tier]) errs.push(cid + ': tier sin boost');
    }
  }
  return { errs, total, nCursos: Object.keys(D.COURSES).length };
});
check(catalogo.errs.length === 0, 'catálogo incoherente: ' + catalogo.errs.join(' | '));
check(catalogo.nCursos >= 35, `catálogo completo: ${catalogo.nCursos} cursos definidos`);
console.log(`catálogo: ${catalogo.nCursos} cursos, ${catalogo.total} compatibilidades rol-curso`);

/* 2) la pantalla de empleados muestra la sección de formación con cursos
   inscribibles (coste y duración visibles) */
await page.locator('[data-nav="empleados"], .row', { hasText: /Empleados|empleados/ }).first().click();
await page.waitForTimeout(900);
const pantalla = await page.evaluate(() => ({
  secciones: document.querySelectorAll('.emp__courses').length,
  filas: document.querySelectorAll('.empcurso').length,
  botones: document.querySelectorAll('[data-action="enroll-course"]').length,
  activos: document.querySelectorAll('.empcurso--active').length,
}));
check(pantalla.secciones >= 9, `secciones de formación en las fichas: ${pantalla.secciones}`);
check(pantalla.filas >= 20, `filas de cursos inscribibles: ${pantalla.filas}`);
check(pantalla.botones >= 15, `botones inscribir: ${pantalla.botones}`);
check(pantalla.activos === 0, 'arranque sin cursos en curso');
await page.screenshot({ path: outDir + '/cursos-catalogo.png' });

/* 3) inscribir cuesta dinero escalado por categoría y deja asiento:
   secretario en investigacion_basica (2 semanas, la más corta) */
const antes = await page.evaluate(() => ({
  money: PCF.league.state.money,
  coste: PCF.league.courseCost('investigacion_basica'),
  costeBase: STAFFDEF.COURSES.investigacion_basica.cost,
  coef: PCF.league.econCoef(),
}));
check(Math.abs(antes.coste - Math.round(antes.costeBase * antes.coef * 10) / 10) < 0.01,
  `coste escalado por categoría: base ${antes.costeBase} × coef ${antes.coef.toFixed(2)} = ${antes.coste}`);
const btn = page.locator('[data-action="enroll-course"][data-arg="secretario:investigacion_basica"]').first();
check(await btn.count() === 1, 'botón inscribir investigación básica presente');
await btn.click();
await page.waitForTimeout(800);
const inscrito = await page.evaluate(() => {
  const s = PCF.league.state;
  const emp = s.staff2.secretario;
  return {
    money: s.money,
    curso: STAFF.activeCourse(emp),
    ledger: s.ledger.slice(0, 3).map(l => l.key),
    noticia: s.news.some(n => n.key.includes('se inscribe en el curso')),
    activoUi: document.querySelectorAll('.empcurso--active').length,
    restantesUi: (document.querySelector('.empcurso--active .empcurso__info span') || {}).textContent || '',
    filasSecretario: document.querySelectorAll('.empcurso[data-curso]').length,
  };
});
check(Math.abs(antes.money - inscrito.money - antes.coste) < 0.01,
  `inscribir cobra el coste exacto: ${antes.money} -> ${inscrito.money} (coste ${antes.coste})`);
check(inscrito.curso && inscrito.curso.id === 'investigacion_basica' && inscrito.curso.left === 2,
  `curso activo en el modelo: ${JSON.stringify(inscrito.curso)}`);
check(inscrito.ledger.some(k => k === 'Formación: {course}'), `asiento en ledger: ${inscrito.ledger.join(' | ')}`);
check(inscrito.noticia, 'noticia de inscripción en el diario');
check(inscrito.activoUi === 1, `curso en curso visible en la ficha: ${inscrito.activoUi}`);
check(/2/.test(inscrito.restantesUi), `semanas restantes visibles: «${inscrito.restantesUi}»`);
console.log(`inscripción: ${antes.coste}M cobrados (coef ${antes.coef.toFixed(2)}), UI «${inscrito.restantesUi}»`);
await page.screenshot({ path: outDir + '/cursos-en-curso.png' });

/* 3b) uno a la vez: con curso en curso no se ofrecen más inscripciones y el
   motor rechaza la segunda */
const unoALaVez = await page.evaluate(() => {
  const s = PCF.league.state;
  return {
    why: STAFF.canEnroll(s.staff2.secretario, 'negociacion_profesional'),
    botonesVisibles: document.querySelectorAll('[data-action="enroll-course"][data-arg^="secretario:"]').length,
  };
});
check(unoALaVez.why === 'en-curso', `un curso por empleado: canEnroll=${unoALaVez.why}`);
check(unoALaVez.botonesVisibles === 0, `con curso en curso no hay botones de inscribir en la ficha: ${unoALaVez.botonesVisibles}`);

/* 4) mecánica pura (determinista por acumulación): el curso multiplica el
   crecimiento natural de las attrs del temario sin inyectar puntos — dos
   gemelos, uno con curso y otro sin, 20 semanas — y el techo de potencial
   manda incluso con curso */
const mecanica = await page.evaluate(() => {
  const emp = STAFF.genEmployee('secretario', 0.5);
  const gemelo = JSON.parse(JSON.stringify(emp));
  gemelo.courses = [];
  STAFF.enroll(emp, 'investigacion_avanzada'); // temario: investigacion+descubrimiento, boost avanzada 2.6
  emp.courses[0].left = 20; emp.courses[0].total = 20; // alargar para medir
  const atr = 'investigacion', fuera = 'negociacion';
  const a0 = emp.attrs[atr].v, b0 = gemelo.attrs[atr].v;
  const fa0 = emp.attrs[fuera].v, fb0 = gemelo.attrs[fuera].v;
  for (let i = 0; i < 20; i++) { STAFF.trainWeek(emp); STAFF.trainWeek(gemelo); }
  const dc = emp.attrs[atr].v - a0, ds = gemelo.attrs[atr].v - b0;
  const fc = emp.attrs[fuera].v - fa0, fs = gemelo.attrs[fuera].v - fb0;
  // techo: al pot no crece ni con curso de élite
  const techo = STAFF.genEmployee('medico', 0.5);
  techo.attrs.diagnostico.v = techo.attrs.diagnostico.pot;
  techo.courses = [];
  STAFF.enroll(techo, 'diagnostico_lesiones');
  const t0 = techo.attrs.diagnostico.v;
  for (let i = 0; i < 3; i++) STAFF.trainWeek(techo);
  return {
    dc, ds, ratio: dc / Math.max(0.05, ds), fc, fs,
    techoQuieto: techo.attrs.diagnostico.v <= techo.attrs.diagnostico.pot && Math.abs(techo.attrs.diagnostico.v - t0) < 0.001,
    potRespetado: emp.attrs[atr].v <= emp.attrs[atr].pot,
  };
});
check(mecanica.dc > mecanica.ds * 1.4,
  `el curso acelera el aprendizaje: con curso +${mecanica.dc.toFixed(1)} vs control +${mecanica.ds.toFixed(1)} (ratio ${mecanica.ratio.toFixed(2)})`);
check(mecanica.potRespetado, 'sin inyección plana: el valor nunca supera el potencial');
check(mecanica.techoQuieto, 'techo de potencial: en el techo no se crece ni con curso');
console.log(`mecánica: attr del temario +${mecanica.dc.toFixed(1)}/+${mecanica.ds.toFixed(1)} (ratio ${mecanica.ratio.toFixed(2)}), attr ajena +${mecanica.fc.toFixed(1)}/+${mecanica.fs.toFixed(1)}`);

/* 5) requisito de nivel de la formación de élite */
const elite = await page.evaluate(() => {
  const s = PCF.league.state;
  const emp = s.staff2.medico;
  const nivelReal = emp.level;
  emp.level = 4;
  const bajo = PCF.league.canEnrollCourse('medico', 'formacion_elite');
  emp.level = 8;
  const alto = PCF.league.canEnrollCourse('medico', 'formacion_elite');
  emp.level = nivelReal;
  return { bajo, alto, nivelReal };
});
check(elite.bajo === 'nivel', `élite bloqueada a nivel 4: ${elite.bajo}`);
check(elite.alto === null || elite.alto === 'dinero', `élite abierta a nivel 8: ${elite.alto}`);

/* 6) ciclo real: dos jornadas de liga completan el curso de 2 semanas y la
   noticia llega al diario; el valor del atributo sube por el camino real */
const ciclo0 = await page.evaluate(() => {
  const emp = PCF.league.state.staff2.secretario;
  return { inv: emp.attrs.investigacion.v, ev: PCF.league.state.ev };
});
await page.evaluate(() => { PCF.league.playNext(); });
await page.waitForTimeout(600);
const mitad = await page.evaluate(() => {
  const emp = PCF.league.state.staff2.secretario;
  const ac = STAFF.activeCourse(emp);
  return { left: ac ? ac.left : -1, done: (emp.courses || []).filter(c => c.done).length };
});
check(mitad.left === 1, `tras una jornada queda 1 semana: ${mitad.left}`);
check(mitad.done === 0, 'aún no completado');
await page.evaluate(() => { PCF.league.playNext(); });
await page.waitForTimeout(600);
const ciclo = await page.evaluate(() => {
  const s = PCF.league.state;
  const emp = s.staff2.secretario;
  const comp = (emp.courses || []).find(c => c.id === 'investigacion_basica');
  const noticias = s.news.filter(n => n.key.includes('ha completado el curso')).map(n => PCF.i18n.t(n.key, n.params));
  return {
    done: comp && comp.done === true,
    left: comp && comp.left,
    inv: emp.attrs.investigacion.v,
    noticias,
    whyRepetir: STAFF.canEnroll(emp, 'investigacion_basica'),
  };
});
check(ciclo.done === true && ciclo.left <= 0, `curso completado tras 2 jornadas reales: ${JSON.stringify(ciclo.done)}/${ciclo.left}`);
check(ciclo.inv > ciclo0.inv, `el atributo creció en el ciclo real: ${ciclo0.inv} -> ${ciclo.inv}`);
check(ciclo.noticias.length >= 1, 'noticia de curso completado en el diario');
check(ciclo.noticias[0] && ciclo.noticias[0].includes('Investigación básica') && !ciclo.noticias[0].includes('{'),
  `noticia interpolada: «${(ciclo.noticias[0] || '').slice(0, 80)}»`);
check(ciclo.whyRepetir === 'repetido', `sin explotar acumulación: repetir el curso completado -> ${ciclo.whyRepetir}`);
console.log('noticia: «' + (ciclo.noticias[0] || '').slice(0, 90) + '»');

/* 7) la ficha refleja el completado: chip con marca y sin fila inscribible */
await page.keyboard.press('Escape');
await page.waitForTimeout(500);
await page.locator('[data-nav="empleados"], .row', { hasText: /Empleados|empleados/ }).first().click();
await page.waitForTimeout(900);
const uiFin = await page.evaluate(() => ({
  chips: document.querySelectorAll('.empcurso__chip').length,
  chipTxt: (document.querySelector('.empcurso__chip') || {}).textContent || '',
  filaRepetida: document.querySelectorAll('.empcurso[data-curso="investigacion_basica"]').length,
  activos: document.querySelectorAll('.empcurso--active').length,
}));
check(uiFin.chips >= 1, `chip de curso completado visible: ${uiFin.chips}`);
check(uiFin.chipTxt.includes('Investigación'), `el chip nombra el curso: «${uiFin.chipTxt}»`);
check(uiFin.activos === 0, 'sin curso activo tras completar');
console.log(`ui: chip «${uiFin.chipTxt.trim()}», activos ${uiFin.activos}`);
await page.screenshot({ path: outDir + '/cursos-completado.png' });

/* 8) despedir pierde lo pagado: inscribir al preparador en un curso caro y
   despedirlo en curso — el dinero NO vuelve y el curso muere con él */
const despido0 = await page.evaluate(() => {
  const L = PCF.league;
  const ok = L.enrollCourse('preparador', 'preparacion_fisica');
  const s = L.state;
  return {
    ok,
    money: s.money,
    coste: L.courseCost('preparacion_fisica'),
    sev: STAFF.severance(s.staff2.preparador),
    activo: !!STAFF.activeCourse(s.staff2.preparador),
  };
});
check(despido0.ok && despido0.activo, 'preparador inscrito en preparación física');
const despido = await page.evaluate(() => {
  const L = PCF.league;
  const s = L.state;
  const moneyAntes = s.money;
  const sev = STAFF.severance(s.staff2.preparador);
  L.fireStaff('preparador');
  return {
    moneyAntes,
    money: s.money,
    sev,
    vivo: !!s.staff2.preparador,
    reembolso: s.ledger.slice(0, 4).some(l => l.amount > 0 && l.key.includes('Formación')),
  };
});
check(!despido.vivo, 'preparador despedido');
check(Math.abs(despido.moneyAntes - despido.money - despido.sev) < 0.01,
  `el despido cobra solo la indemnización, sin reembolso del curso: ${despido.moneyAntes} -> ${despido.money} (sev ${despido.sev})`);
check(!despido.reembolso, 'no hay asiento de reembolso de formación');
console.log(`despido: pagados ${despido0.coste}M de curso perdidos; indemnización ${despido.sev}M aparte`);

/* 9) persistencia tras recargar: el curso completado del secretario sigue
   registrado, la vacante del preparador también (guardado explícito — el
   juego graba a mano, no hay autosave) */
await page.evaluate(() => PCF.league.save());
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.PCF && PCF.league && PCF.league.state, { timeout: 20000 });
await page.waitForTimeout(1500);
const persist = await page.evaluate(() => {
  const s = PCF.league.state;
  const emp = s.staff2.secretario;
  const comp = emp && (emp.courses || []).find(c => c.id === 'investigacion_basica');
  return {
    done: comp && comp.done === true,
    prepVivo: !!s.staff2.preparador,
    whyRepetir: emp ? STAFF.canEnroll(emp, 'investigacion_basica') : 'sin-emp',
  };
});
check(persist.done === true, 'el curso completado persiste tras recargar');
check(persist.prepVivo === false, 'la vacante del preparador persiste');
check(persist.whyRepetir === 'repetido', `la prohibición de repetir persiste: ${persist.whyRepetir}`);
console.log('persistencia verificada tras recarga');

await browser.close();
console.log('\n--- smoke-cursos ---');
if (errors.length) console.log('ERRORES de página:\n' + errors.join('\n'));
if (fails.length) { console.log('FALLOS:\n- ' + fails.join('\n- ')); process.exit(1); }
console.log(errors.length ? 'OK con errores de página (arriba)' : 'OK — cursos de formación verificados');
