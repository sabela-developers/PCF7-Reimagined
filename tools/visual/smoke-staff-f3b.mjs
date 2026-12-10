/* Verificación end-to-end de EMPLEADOS F3.2 — segunda hornada de profesiones
   nuevas (2026-12-10): el cuerpo médico completo (fisioterapeuta y
   especialista en rehabilitación, dept E) como puestos sin crear con mercado
   de 3 candidatos, y su efecto medible real: la aceleración semanal de las
   recuperaciones por FAMILIA de lesión, aditiva acotada:
     · fisio muscular/articular — su familia ×0.40; rapida — todas ×0.20;
     · fisio avanzada y rehab graves — la familia grave; rehab articular_plus
       — la articular (solapes honestos: menisco/ligamentos son ambas);
     · combinación aditiva con tope scoped 0.5 y total 0.85; el médico sigue
       con su aceleración general por nivel intacta (no se pisa);
     · medición exacta en el ciclo REAL (playNext) con el azar clavado, con
       control negativo por familia equivocada y prueba del tope en ciclo;
     · despedir apaga el fx; persistencia tras save + recarga.
   Uso: node tools/visual/smoke-staff-f3b.mjs [url] */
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

/* 1) arranque: los dos roles del cuerpo médico marcados open, ninguno
   contratado, y el catálogo sin la especie podada sin_recaidas */
const arranque = await page.evaluate(() => {
  const s = PCF.league.state;
  return {
    n: Object.keys(s.staff2).length,
    fisioVivo: !!s.staff2.fisioterapeuta,
    rehabVivo: !!s.staff2.rehabilitador,
    openFisio: !!STAFFDEF.ROLES.fisioterapeuta.open,
    openRehab: !!STAFFDEF.ROLES.rehabilitador.open,
    sinRecaidas: JSON.stringify(STAFFDEF.ROLES.rehabilitador.specs).includes('sin_recaidas'),
    specsRehab: Object.keys(STAFFDEF.ROLES.rehabilitador.specs).sort().join(','),
  };
});
check(arranque.n === 9, `arranque con los 9 empleados base: ${arranque.n}`);
check(!arranque.fisioVivo && !arranque.rehabVivo, 'el cuerpo médico no arranca contratado');
check(arranque.openFisio && arranque.openRehab, 'fisioterapeuta y rehabilitador marcados open');
check(!arranque.sinRecaidas, 'sin_recaidas podada del catálogo (recaídas no existen como mecánica)');
check(arranque.specsRehab === 'articular,graves', `specs del rehabilitador tras la poda: ${arranque.specsRehab}`);

/* 2) bolsa de empleo: el dept E muestra 3 tarjetas (médico + 2 sin crear)
   con su mercado de tres candidatos (dinero alto de laboratorio) */
await page.evaluate(() => { PCF.league.state.money = 6000; });
await page.locator('[data-open="empleados"]').first().click();
await page.waitForTimeout(900);
const pantalla = await page.evaluate(() => {
  const depts = {};
  document.querySelectorAll('.empdept').forEach(d => {
    const name = (d.querySelector('.empdept__name') || {}).textContent || '?';
    depts[name] = d.querySelectorAll('.emp').length;
  });
  return {
    depts,
    ficharFisio: document.querySelectorAll('[data-action="hire-staff"][data-arg^="fisioterapeuta:"]').length,
    ficharRehab: document.querySelectorAll('[data-action="hire-staff"][data-arg^="rehabilitador:"]').length,
  };
});
const deptE = Object.entries(pantalla.depts).find(([k]) => /Servicios médicos/i.test(k));
check(deptE && deptE[1] === 3, `dept servicios médicos con 3 puestos (médico+fisio+rehab): ${deptE && deptE[1]}`);
check(pantalla.ficharFisio === 3 && pantalla.ficharRehab === 3,
  `3 candidatos por puesto del cuerpo médico: ${pantalla.ficharFisio}/${pantalla.ficharRehab}`);
await page.screenshot({ path: outDir + '/staff-f3b-bolsa.png' });

/* 3) contratar al fisioterapeuta: cuesta la firma exacta, con asiento y noticia */
const firma = await page.evaluate(() => {
  const s = PCF.league.state;
  const cand = PCF.league.staffMarket('fisioterapeuta')[0];
  return { money: s.money, coste: Math.round(cand.salary * 0.5 * 10) / 10, nombre: cand.name };
});
await page.locator('[data-action="hire-staff"][data-arg="fisioterapeuta:0"]').first().click();
await page.waitForTimeout(800);
const contratado = await page.evaluate(() => {
  const s = PCF.league.state;
  return {
    money: s.money, vivo: !!s.staff2.fisioterapeuta,
    nombre: s.staff2.fisioterapeuta && s.staff2.fisioterapeuta.name,
    ledger: s.ledger.slice(0, 2).map(l => l.key),
    noticia: s.news.some(n => n.key.includes('es el nuevo {role} del club')),
  };
});
check(contratado.vivo, 'fisioterapeuta contratado presente en staff2');
check(Math.abs(firma.money - contratado.money - firma.coste) < 0.01,
  `crear el puesto cuesta la firma exacta: ${firma.money} -> ${contratado.money} (firma ${firma.coste})`);
check(contratado.ledger.some(k => k === 'Fichaje de empleado: {role}'), 'asiento de fichaje en ledger');
check(contratado.noticia, 'noticia del nuevo empleado en el diario');
console.log(`contratado fisioterapeuta: ${contratado.nombre} (firma ${firma.coste}M)`);

/* 4) MATEMÁTICA exacta de scopedRecovery (pura, sin azar): familia correcta,
   familia equivocada = 0, generalista flojo, solapes y el tope 0.5 */
const mates = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const fisio = s.staff2.fisioterapeuta;
  const medir = () => ({
    fibrilar: L.scopedRecovery('fibrilar'), sobrecarga: L.scopedRecovery('sobrecarga'),
    esguince: L.scopedRecovery('esguince'), menisco: L.scopedRecovery('menisco'),
    ligamentos: L.scopedRecovery('ligamentos'),
  });
  const out = {};
  /* fisio muscular 95: familia muscular 0.38, el resto 0 */
  fisio.spec = 'muscular'; fisio.attrs.tratamiento.v = 95;
  out.muscular = medir();
  /* fisio rapida 100: generalista — TODAS las familias a 0.20 */
  fisio.spec = 'rapida'; fisio.attrs.recuperacion.v = 100; fisio.attrs.tratamiento.v = 0;
  out.rapida = medir();
  fisio.attrs.recuperacion.v = 0;
  return out;
});
check(Math.abs(mates.muscular.fibrilar - 0.38) < 0.001 && Math.abs(mates.muscular.sobrecarga - 0.38) < 0.001,
  `fisio muscular 95: familias musculares a 0.38 (fibrilar ${mates.muscular.fibrilar}, sobrecarga ${mates.muscular.sobrecarga})`);
check(mates.muscular.esguince === 0 && mates.muscular.menisco === 0 && mates.muscular.ligamentos === 0,
  `fisio muscular NO acelera articulares ni graves: ${mates.muscular.esguince}/${mates.muscular.menisco}/${mates.muscular.ligamentos}`);
check(Math.abs(mates.rapida.fibrilar - 0.2) < 0.001 && Math.abs(mates.rapida.esguince - 0.2) < 0.001 && Math.abs(mates.rapida.ligamentos - 0.2) < 0.001,
  `fisio rapida 100: generalista — todas las familias a 0.20 (${mates.rapida.fibrilar}/${mates.rapida.esguince}/${mates.rapida.ligamentos})`);

/* 5) contratar al rehabilitador y verificar solapes y el tope 0.5 */
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
await page.locator('[data-open="empleados"]:visible').first().click();
await page.waitForTimeout(900);
await page.locator('[data-action="hire-staff"][data-arg="rehabilitador:0"]').first().click();
await page.waitForTimeout(800);
const solapes = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const fisio = s.staff2.fisioterapeuta, rehab = s.staff2.rehabilitador;
  if (!rehab) return { error: 'rehabilitador no contratado' };
  const out = {};
  /* rehabilitador de graves solo: ligamentos/menisco 0.38; fibrilar 0 */
  fisio.spec = 'rapida'; fisio.attrs.recuperacion.v = 0;
  rehab.spec = 'graves'; rehab.attrs.rehabilitacion.v = 95;
  out.gravesSolo = { ligamentos: L.scopedRecovery('ligamentos'), menisco: L.scopedRecovery('menisco'), fibrilar: L.scopedRecovery('fibrilar'), esguince: L.scopedRecovery('esguince') };
  /* solape aditivo con tope: fisio avanzada 95 + rehab graves 95 en
     ligamentos — 0.38+0.38=0.76 se acota a 0.5 */
  fisio.spec = 'avanzada'; fisio.attrs.rehabilitacion.v = 95;
  out.topeGrave = L.scopedRecovery('ligamentos');
  /* solape articular: fisio articular 95 + rehab articular (seguimiento 95)
     en menisco y esguince — también acotado a 0.5 */
  fisio.spec = 'articular';
  rehab.spec = 'articular'; rehab.attrs.seguimiento.v = 95; rehab.attrs.rehabilitacion.v = 0;
  out.topeArticular = { menisco: L.scopedRecovery('menisco'), esguince: L.scopedRecovery('esguince') };
  /* el menisco suma las dos familias: articular 0.5 acotado + grave de la
     pareja anterior — aquí rehab está en articular, así que solo articular */
  out.rehabSolo = { rehabilitacion: rehab.attrs.rehabilitacion.v, seguimiento: rehab.attrs.seguimiento.v };
  return out;
});
check(!solapes.error, `rehabilitador contratado: ${solapes.error || 'OK'}`);
check(Math.abs(solapes.gravesSolo.ligamentos - 0.38) < 0.001 && Math.abs(solapes.gravesSolo.menisco - 0.38) < 0.001,
  `rehab graves 95: ligamentos y menisco a 0.38 (${solapes.gravesSolo.ligamentos}/${solapes.gravesSolo.menisco})`);
check(solapes.gravesSolo.fibrilar === 0 && solapes.gravesSolo.esguince === 0,
  `rehab graves NO acelera musculares ni articulares leves: ${solapes.gravesSolo.fibrilar}/${solapes.gravesSolo.esguince}`);
check(Math.abs(solapes.topeGrave - 0.5) < 0.001,
  `TOPE aditivo: fisio avanzada 95 + rehab graves 95 en ligamentos = 0.5 acotado (no 0.76): ${solapes.topeGrave}`);
check(Math.abs(solapes.topeArticular.menisco - 0.5) < 0.001 && Math.abs(solapes.topeArticular.esguince - 0.5) < 0.001,
  `TOPE articular con la pareja solapada: menisco/esguince 0.5 (${solapes.topeArticular.menisco}/${solapes.topeArticular.esguince})`);
console.log(`scopedRecovery: muscular ${mates.muscular.fibrilar} · rapida ${mates.rapida.ligamentos} · graves ${solapes.gravesSolo.ligamentos} · tope ${solapes.topeGrave}`);

/* 6) MECÁNICA en el ciclo real: recuperación medida con playNext y el azar
   clavado, médico aislado fuera para medir el término del cuerpo médico puro.
   Dos jugadores lesionados a la vez (A fibrilar muscular, B esguince
   articular): control sin fx, experimento con fisio muscular 95 — A se cura
   al doble y B NO se acelera (control negativo de familia). */
const prepCiclo = await page.evaluate(() => {
  const s = PCF.league.state;
  const fisio = s.staff2.fisioterapeuta, rehab = s.staff2.rehabilitador;
  /* apaga los fx del cuerpo médico para el control y aísla al médico */
  fisio.spec = 'muscular'; fisio.attrs.tratamiento.v = 0; fisio.attrs.rehabilitacion.v = 0;
  rehab.spec = 'graves'; rehab.attrs.rehabilitacion.v = 0; rehab.attrs.seguimiento.v = 0;
  window.__f3b = { medico: s.staff2.medico };
  delete s.staff2.medico;
  const libres = s.squad.filter(x => !x.injured && x.pos !== 'POR');
  const [a, b, c] = libres;
  window.__f3b.a = a.id; window.__f3b.b = b.id; window.__f3b.c = c.id;
  return { a: a.name, b: b.name, c: c.name };
});
console.log(`ciclo real con A=${prepCiclo.a} (fibrilar) B=${prepCiclo.b} (esguince) C=${prepCiclo.c} (ligamentos)`);

const jugarRondas = async (n, pin) => {
  await page.evaluate(({ n, pin }) => {
    const L = PCF.league, s = L.state;
    window.__rnd = window.__rnd || Math.random;
    Math.random = () => pin;
    const antes = s.results.length;
    let guard = 0;
    while (s.results.length < antes + n && guard++ < n + 3) L.playNext();
    Math.random = window.__rnd;
  }, { n, pin });
};
/* fase control: sin fx (attrs 0), azar 0.3 — nadie acelera */
await page.evaluate(() => {
  const L = PCF.league;
  const pa = L.player(window.__f3b.a), pb = L.player(window.__f3b.b);
  pa.injured = 4; pa.injury = { type: 'fibrilar', total: 4 };
  pb.injured = 3; pb.injury = { type: 'esguince', total: 3 };
});
await jugarRondas(2, 0.3);
const trasControl = await page.evaluate(() => {
  const L = PCF.league;
  return { a: L.player(window.__f3b.a).injured, b: L.player(window.__f3b.b).injured };
});
check(trasControl.a === 2 && trasControl.b === 1,
  `control sin fx: fibrilar 4→${trasControl.a} (esperado 2), esguince 3→${trasControl.b} (esperado 1) en 2 jornadas`);

/* fase experimento: fisio muscular 95 (scoped 0.38 > 0.3 — siempre semana
   extra). A se cura al doble; B, articular, sigue sin acelerar */
await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  s.staff2.fisioterapeuta.attrs.tratamiento.v = 95;
  const pa = L.player(window.__f3b.a), pb = L.player(window.__f3b.b);
  pa.injured = 4; pa.injury = { type: 'fibrilar', total: 4 };
  pb.injured = 3; pb.injury = { type: 'esguince', total: 3 };
});
await jugarRondas(2, 0.3);
const trasExper = await page.evaluate(() => {
  const L = PCF.league;
  return { a: L.player(window.__f3b.a).injured, b: L.player(window.__f3b.b).injured };
});
check(trasExper.a === 0,
  `experimento: fibrilar muscular con fisio 95 se cura en 2 jornadas (queda ${trasExper.a}, esperado 0)`);
check(trasExper.b === 1,
  `control negativo: esguince articular NO se acelera con el fisio muscular (3→${trasExper.b}, esperado 1)`);
console.log(`ciclo: control A=2 B=1 · experimento A=${trasExper.a} B=${trasExper.b}`);

/* fase tope en ciclo real: fisio avanzada 95 + rehab graves 95 — acotado a
   0.5. Con azar 0.3 acelera siempre (0.5>0.3); con azar 0.6 NUNCA (0.5<0.6 —
   sin el tope, 0.76>0.6 sí aceleraría: es la prueba del tope en ciclo) */
await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const fisio = s.staff2.fisioterapeuta, rehab = s.staff2.rehabilitador;
  fisio.spec = 'avanzada'; fisio.attrs.rehabilitacion.v = 95; fisio.attrs.tratamiento.v = 0;
  rehab.spec = 'graves'; rehab.attrs.rehabilitacion.v = 95;
  const pc = L.player(window.__f3b.c);
  pc.injured = 8; pc.injury = { type: 'ligamentos', total: 8 };
});
await jugarRondas(2, 0.3);
const trasTopeOn = await page.evaluate(() => PCF.league.player(window.__f3b.c).injured);
check(trasTopeOn === 4, `tope activo: ligamentos 8→${trasTopeOn} en 2 jornadas con aceleración 0.5 (esperado 4)`);
await page.evaluate(() => {
  const pc = PCF.league.player(window.__f3b.c);
  pc.injured = 8; pc.injury = { type: 'ligamentos', total: 8 };
});
await jugarRondas(2, 0.6);
const trasTopeOff = await page.evaluate(() => PCF.league.player(window.__f3b.c).injured);
check(trasTopeOff === 6,
  `PRUEBA DEL TOPE en ciclo: con azar 0.6 no hay aceleración (8→${trasTopeOff}, esperado 6) — sin tope sería 4`);
console.log(`tope en ciclo real: azar 0.3 → ${trasTopeOn} · azar 0.6 → ${trasTopeOff} (0.5 capped, no 0.76)`);

/* restaurar: médico vuelve, jugadores sanos, fx del cuerpo médico a valores
   razonables para las pruebas de UI/persistencia */
await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  s.staff2.medico = window.__f3b.medico;
  for (const id of [window.__f3b.a, window.__f3b.b, window.__f3b.c]) {
    const p = L.player(id);
    if (p) { p.injured = 0; p.injury = null; }
  }
  const fisio = s.staff2.fisioterapeuta;
  fisio.spec = 'muscular'; fisio.attrs.tratamiento.v = 80;
});

/* 7) UI enfermería: las tarjetas del cuerpo médico contratado con el efecto
   de su especialidad y la nota de la gramática */
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
await page.locator('[data-open="alineacion"]:visible').first().click();
await page.waitForTimeout(700);
await page.locator('#screen [data-open="lesionados"]').first().click();
await page.waitForTimeout(800);
const uiLes = await page.evaluate(() => {
  const txt = document.querySelector('#screen') ? document.querySelector('#screen').innerText : '';
  return {
    tarjetas: document.querySelectorAll('.les__medic').length,
    fisioCard: !!document.querySelector('.les__medic[data-medic="fisioterapeuta"]'),
    rehabCard: !!document.querySelector('.les__medic[data-medic="rehabilitador"]'),
    specVisible: (document.querySelector('.les__medic .les__medicspec') || {}).textContent || '',
    nota: txt.includes('acortan las bajas de su familia'),
  };
});
check(uiLes.tarjetas === 2 && uiLes.fisioCard && uiLes.rehabCard,
  `enfermería con las 2 tarjetas del cuerpo médico: ${uiLes.tarjetas}`);
check(uiLes.specVisible.length > 10, `efecto de la especialidad visible en la tarjeta: «${uiLes.specVisible.slice(0, 60)}»`);
check(uiLes.nota, 'la nota de la gramática del cuerpo médico es visible');
await page.screenshot({ path: outDir + '/staff-f3b-enfermeria.png' });
console.log(`enfermería: ${uiLes.tarjetas} tarjetas médicas, efecto «${uiLes.specVisible.slice(0, 50)}…»`);

/* 8) despedir al fisioterapeuta apaga su fx y el puesto vuelve a sin crear */
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
await page.locator('[data-open="empleados"]:visible').first().click();
await page.waitForTimeout(900);
await page.locator('[data-action="fire-staff"][data-arg="fisioterapeuta"]').first().click();
await page.waitForTimeout(800);
const apagado = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  return {
    vivo: !!s.staff2.fisioterapeuta,
    scopedFibrilar: L.scopedRecovery('fibrilar'),
    scopedLigamentos: L.scopedRecovery('ligamentos'),
    candsFisio: document.querySelectorAll('[data-action="hire-staff"][data-arg^="fisioterapeuta:"]').length,
  };
});
check(!apagado.vivo, 'fisioterapeuta despedido');
check(apagado.scopedFibrilar === 0, `el fx muscular muere con el empleado: fibrilar scoped ${apagado.scopedFibrilar}`);
check(apagado.scopedLigamentos > 0, `el rehabilitador sigue trabajando las graves: ligamentos scoped ${apagado.scopedLigamentos}`);
check(apagado.candsFisio === 3, `el puesto vuelve a sin crear con mercado: ${apagado.candsFisio} candidatos`);

/* 9) persistencia tras recargar (sin autosave: save manual primero) */
await page.evaluate(() => { PCF.league.save(); });
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.PCF && PCF.league && PCF.league.state, { timeout: 20000 });
await page.waitForTimeout(1500);
const persist = await page.evaluate(() => {
  const s = PCF.league.state;
  return {
    rehab: !!s.staff2.rehabilitador,
    fisio: !!s.staff2.fisioterapeuta,
    scopedLigamentos: PCF.league.scopedRecovery('ligamentos'),
  };
});
check(persist.rehab, 'el rehabilitador contratado persiste tras recarga');
check(!persist.fisio, 'el fisioterapeuta despedido no resucita tras recarga');
check(persist.scopedLigamentos > 0, `el efecto del rehabilitador sigue vivo tras recarga: ${persist.scopedLigamentos}`);
console.log(`persistencia: rehab=${persist.rehab} fisio=${persist.fisio} scopedLigamentos=${persist.scopedLigamentos}`);

await browser.close();
console.log('\n--- smoke-staff-f3b ---');
if (errors.length) console.log('ERRORES de página:\n' + errors.join('\n'));
if (fails.length) { console.log('FALLOS:\n- ' + fails.join('\n- ')); process.exit(1); }
console.log(errors.length ? 'OK con errores de página (arriba)' : 'OK — empleados F3.2 (cuerpo médico) verificado end-to-end');
