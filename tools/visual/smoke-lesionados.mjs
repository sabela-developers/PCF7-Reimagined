/* Verificación end-to-end de la pantalla de LESIONADOS (enfermería):
   launcher → setup → teamsel 2000/01 → Real Madrid → Lesionados.
   Comprueba: la pantalla propia dentro del stage, la tabla por líneas con
   el estado de cada jugador, el panel del médico con nivel y efectos; las
   lesiones con tipo/semanas/coste sembradas por evaluate (permitido para
   la prueba estructural) y todo lo demás por el CAMINO REAL: el coste del
   fisio descontado de la caja al pasar la jornada con playNext, las primas
   de los seguros, la cobertura íntegra del tratamiento para el asegurado
   (la cobertura de nóminas llegó con la tanda de seguros y se verifica en
   smoke-seguros; aquí el filtro mira solo la de tratamientos),
   el descuento semanal de las bajas hasta el alta (con la posible
   aceleración del médico), el alta devolviendo al jugador a la
   disponibilidad (convocable otra vez), la imposibilidad de asegurar a un
   lesionado, la contratación por la interfaz y la persistencia tras recarga.
   Uso: node tools/visual/smoke-lesionados.mjs [url] */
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

/* La familia de pantallas de plantilla (cambio de navegación de la
   línea paralela, 5517482) entra solo por Alineación: en el escritorio
   ya no hay fila propia — se abre Alineación y se pulsa la pestaña. */
async function abrirFamilia() {
  await page.locator('[data-open="alineacion"]').first().click();
  await page.waitForTimeout(900);
  await page.locator('[data-open="lesionados"]').first().click();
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
  menuRow: !!document.querySelector('[data-open="alineacion"]'),
  insurance: typeof PCF.league.state.insurance === 'object' && PCF.league.state.insurance !== null,
}));
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
check(boot.booted, 'packboot no arrancó');
check(boot.menuRow, 'no existe la fila de menú de Alineación (entrada de la familia de plantilla)');
check(boot.insurance, 'state.insurance no existe en el arranque');

/* --- abrir LESIONADOS: pantalla propia dentro del stage, plantilla sana --- */
await abrirFamilia();
const frame = await page.evaluate(() => {
  const scr = document.querySelector('#screen');
  const les = document.querySelector('.les');
  return {
    screenVisible: scr && !scr.hidden,
    modalHidden: document.querySelector('#modal').hidden,
    les: !!les, dentro: les ? !!les.closest('#screen') : false,
    stage: les ? !!les.closest('#stage') : false,
    title: (document.querySelector('#scr-title') || {}).textContent || '',
    seps: document.querySelectorAll('.les__table .ent__sep').length,
    sepTxt: [...document.querySelectorAll('.les__table .ent__sep')].map((r) => r.textContent.trim()),
    filas: document.querySelectorAll('.les__table tbody td.les__inscell').length,
    chips: [...document.querySelectorAll('.les__chip')].map((c) => c.textContent.trim()),
    coach: (document.querySelector('.ent__coachname') || {}).textContent || '',
    effs: [...document.querySelectorAll('.ent__coacheff')].map((e) => e.textContent.trim()),
    lvlOn: document.querySelectorAll('.ent__coach .level i.on').length,
    sanos: document.querySelectorAll('.les__table .status--ok').length,
    squad: PCF.league.state.squad.length,
  };
});
console.log('=== MARCO DE LA PANTALLA (plantilla sana) ===');
console.log(JSON.stringify(frame, null, 1));
check(frame.screenVisible && frame.modalHidden, 'la pantalla no abrió como pantalla propia');
check(frame.les && frame.dentro && frame.stage, 'la pantalla no vive dentro de #screen/#stage');
check(/Lesionados/.test(frame.title), `título inesperado: ${frame.title}`);
check(frame.seps === 4, `líneas de la tabla ${frame.seps} != 4 (POR/DEF/MED/DEL)`);
check(/Porteros/i.test(frame.sepTxt[0] || ''), 'la primera línea no es PORTEROS');
check(frame.filas === frame.squad, `filas ${frame.filas} != plantilla ${frame.squad}`);
check(frame.sanos === frame.squad, `sanos ${frame.sanos} != plantilla ${frame.squad}`);
check(frame.chips.some((c) => /Plantilla sana/.test(c)), `no se ve la chip de plantilla sana (${frame.chips})`);
check(/Villalón/.test(frame.coach) || frame.coach.length > 2, 'no se ve el médico');
check(frame.effs.some((e) => /12%/.test(e)), `riesgo del médico inesperado: ${frame.effs}`);
check(frame.effs.some((e) => /50%/.test(e)), `recuperación del médico inesperada: ${frame.effs}`);
check(frame.lvlOn === 5, `nivel del médico ${frame.lvlOn} != 5`);
await page.screenshot({ path: `${outDir}/lesionados-inicial.png` });

/* --- contratación de seguro POR LA INTERFAZ: clic en la fila de un sano --- */
const asegurable = await page.evaluate(() => {
  const s = PCF.league.state;
  const xi = new Set(s.xi);
  /* dos sanos: una estrella asegurada (luego se lesionará — orden real) y
     un jugador corriente también asegurado para probar primas agregadas */
  const estrella = s.squad.filter((p) => p.pos === 'DEL').sort((a, b) => b.med - a.med)[0];
  const corriente = s.squad.filter((p) => p.pos === 'DEF' && !xi.has(p.id))[0] || s.squad.find((p) => p.pos === 'DEF');
  const victima = s.squad.filter((p) => p.pos === 'MED').sort((a, b) => b.med - a.med)[0];
  return {
    estrella: { id: estrella.id, name: estrella.short, med: estrella.med },
    corriente: { id: corriente.id, name: corriente.short, med: corriente.med },
    victima: { id: victima.id, name: victima.short, med: victima.med },
  };
});
console.log('=== JUGADORES DE PRUEBA ===');
console.log(JSON.stringify(asegurable, null, 1));

await page.locator(`button[data-action="ins-toggle"][data-arg="${asegurable.estrella.id}"]`).first().click();
await page.waitForTimeout(700);
await page.locator(`button[data-action="ins-toggle"][data-arg="${asegurable.corriente.id}"]`).first().click();
await page.waitForTimeout(700);
const trasContratar = await page.evaluate((ids) => {
  const s = PCF.league.state;
  return {
    insEstrella: !!s.insurance[ids[0]], insCorriente: !!s.insurance[ids[1]],
    filasOro: document.querySelectorAll('.les__row--ins').length,
    chipOn: document.querySelectorAll('.les__ins--on').length,
    chips: [...document.querySelectorAll('.les__chip')].map((c) => c.textContent.trim()),
    primaEstrella: PCF.league.insurePremium(PCF.league.player(ids[0])),
    primaCorriente: PCF.league.insurePremium(PCF.league.player(ids[1])),
  };
}, [asegurable.estrella.id, asegurable.corriente.id]);
console.log('=== TRAS CONTRATAR DOS PÓLIZAS POR LA INTERFAZ ===');
console.log(JSON.stringify(trasContratar, null, 1));
check(trasContratar.insEstrella && trasContratar.insCorriente, 'las pólizas no se contrataron por la interfaz');
check(trasContratar.filasOro === 2, `filas aseguradas en oro ${trasContratar.filasOro} != 2`);
check(trasContratar.chipOn === 2, `botones de póliza activa ${trasContratar.chipOn} != 2`);
check(trasContratar.chips.some((c) => /Asegurados/.test(c) && /2/.test(c)), `la chip de asegurados no marca 2 (${trasContratar.chips})`);

/* --- sembrar las lesiones (prueba estructural permitida): la estrella
       asegurada se lesiona DESPUÉS de contratar (orden de la vida real) y
       la víctima sin asegurar cae con una rotura de ligamentos larga --- */
await page.evaluate((ids) => {
  const s = PCF.league.state;
  const p1 = s.squad.find((p) => p.id === ids[0]);
  p1.injured = 5; p1.injury = { type: 'menisco', total: 5 };   // asegurado: coste 3/sem cubierto
  const p2 = s.squad.find((p) => p.id === ids[1]);
  p2.injured = 8; p2.injury = { type: 'ligamentos', total: 8 }; // sin seguro: coste 4/sem
}, [asegurable.estrella.id, asegurable.victima.id]);
/* refrescar reabriendo la pantalla */
await page.keyboard.press('Escape');
await page.waitForTimeout(700);
await abrirFamilia();
const conBajas = await page.evaluate((ids) => {
  const celdaLesionado = document.querySelector(`[data-action="ins-toggle"][data-arg="${ids[1]}"]`);
  return {
    injRows: document.querySelectorAll('.les__row--inj').length,
    tipos: [...document.querySelectorAll('.les__inj')].map((x) => x.textContent.trim()),
    semanas: [...document.querySelectorAll('.les__weeks')].map((x) => x.textContent.trim()),
    costes: [...document.querySelectorAll('.les__row--inj .les__cost')].map((x) => x.textContent.trim()),
    chips: [...document.querySelectorAll('.les__chip')].map((c) => c.textContent.trim()),
    lesionadoSinBoton: !celdaLesionado,
    infoV: PCF.league.injuryInfo(PCF.league.player(ids[1])),
    infoE: PCF.league.injuryInfo(PCF.league.player(ids[0])),
  };
}, [asegurable.estrella.id, asegurable.victima.id]);
console.log('=== PANTALLA CON BAJAS ===');
console.log(JSON.stringify(conBajas, null, 1));
check(conBajas.injRows === 2, `filas lesionadas ${conBajas.injRows} != 2`);
check(conBajas.tipos.some((t) => /menisco/i.test(t)), `no se ve la lesión de menisco (${conBajas.tipos})`);
check(conBajas.tipos.some((t) => /ligamentos/i.test(t)), `no se ve la rotura de ligamentos (${conBajas.tipos})`);
check(conBajas.semanas.includes('5/5') && conBajas.semanas.includes('8/8'), `semanas pintadas incorrectas (${conBajas.semanas})`);
check(conBajas.infoE && conBajas.infoE.cost === 3 && conBajas.infoE.restante === 15, `coste del menisco incorrecto: ${JSON.stringify(conBajas.infoE)}`);
check(conBajas.infoV && conBajas.infoV.cost === 4 && conBajas.infoV.restante === 32, `coste de ligamentos incorrecto: ${JSON.stringify(conBajas.infoV)}`);
check(conBajas.lesionadoSinBoton, 'el lesionado sin asegurar ofrece botón de póliza (no debería)');
check(conBajas.chips.some((c) => /lesionad/.test(c) && !/sana/i.test(c)), 'la chip de bajas no se actualizó');
await page.screenshot({ path: `${outDir}/lesionados-con-bajas.png` });

/* --- el lesionado no puede asegurarse (modelo) --- */
const rechazo = await page.evaluate((id) => PCF.league.toggleInsurance(id), asegurable.victima.id);
check(rechazo === 'lesionado', `asegurar a un lesionado no se rechaza como tal (${rechazo})`);

/* --- durante la baja no se puede convocar: sacamos a la estrella de la
       convocatoria (los lesionados sí se pueden sacar) y la readmisión debe
       rechazarse como 'lesionado' mientras dure la lesión --- */
const convTest = await page.evaluate((id) => {
  const L = PCF.league;
  const estaba = L.isConvocado(id);
  const salida = estaba ? L.toggleConvocado(id) : 'no-estaba';
  const reingreso = L.toggleConvocado(id);
  return { estaba, salida, reingreso, convocadoAhora: L.isConvocado(id) };
}, asegurable.estrella.id);
console.log('=== CONVOCATORIA DURANTE LA BAJA ===');
console.log(JSON.stringify(convTest, null, 1));
check(convTest.salida === true || convTest.salida === 'no-estaba', `no se pudo sacar al lesionado de la convocatoria (${convTest.salida})`);
check(convTest.reingreso === 'lesionado', `readmitir a un lesionado no devuelve 'lesionado' (${convTest.reingreso})`);
check(!convTest.convocadoAhora, 'el lesionado no debería quedar convocado');

/* --- JORNADA 1 POR LA INTERFAZ: economía real de la enfermería --- */
await page.keyboard.press('Escape');
await page.waitForTimeout(700);
const antes = await page.evaluate(() => ({
  money: PCF.league.state.money,
  ledgerLen: PCF.league.state.ledger.length,
  xi: PCF.league.state.xi.filter(Boolean).slice(),
}));
await page.locator('#btn-play').first().click();
await page.waitForTimeout(1500);
const quick = page.locator('button:has-text("Resultado rápido")').first();
if (await quick.count()) await quick.click();
await page.waitForTimeout(4500);
const j1 = await page.evaluate((ctx) => {
  const s = PCF.league.state;
  const nuevos = s.ledger.slice(0, s.ledger.length - ctx.ledgerLen);
  const suma = nuevos.reduce((acc, l) => acc + l.amount, 0);
  const p1 = s.squad.find((p) => p.id === ctx.e);
  const p2 = s.squad.find((p) => p.id === ctx.v);
  const enXi = new Set(s.xi);
  return {
    jugadas: (s.results || []).length,
    moneyDelta: Math.round((s.money - ctx.money) * 100) / 100,
    sumaAsientos: Math.round(suma * 100) / 100,
    tratamiento: nuevos.filter((l) => /Tratamiento de lesionados/.test(l.key)).map((l) => l.amount),
    aseguradora: nuevos.filter((l) => /aseguradora cubre tratamientos/.test(l.key)).map((l) => l.amount),
    primas: nuevos.filter((l) => /Primas de seguros/.test(l.key)).map((l) => l.amount),
    semanasE: p1.injured, semanasV: p2.injured,
    estrellaEnXi: enXi.has(ctx.e), victimaEnXi: enXi.has(ctx.v),
    asientos: nuevos.map((l) => `${l.key} → ${l.amount}`),
  };
}, { e: asegurable.estrella.id, v: asegurable.victima.id, money: antes.money, ledgerLen: antes.ledgerLen });
console.log('=== JORNADA 1 REAL POR LA INTERFAZ ===');
console.log(JSON.stringify(j1, null, 1));
check(j1.jugadas === 1, `no se jugó la primera jornada (${j1.jugadas})`);
check(j1.tratamiento.length === 1 && j1.tratamiento[0] === -7, `el fisio no cobró 7 (3+4) en la jornada (${JSON.stringify(j1.tratamiento)})`);
check(j1.aseguradora.length === 1 && j1.aseguradora[0] === 3, `la aseguradora no cubrió los 3 del asegurado (${JSON.stringify(j1.aseguradora)})`);
check(j1.primas.length === 1 && j1.primas[0] < 0, `no se cargaron las primas (${JSON.stringify(j1.primas)})`);
const primasEsperadas = trasContratar.primaEstrella + trasContratar.primaCorriente;
check(Math.abs(Math.abs(j1.primas[0] || 0) - primasEsperadas) < 0.05, `las primas ${j1.primas[0]} no cuadran con ${primasEsperadas}`);
check(Math.abs(j1.moneyDelta - j1.sumaAsientos) < 0.05, `la caja no cuadra con los asientos (${j1.moneyDelta} vs ${j1.sumaAsientos})`);
check(j1.semanasE >= 3 && j1.semanasE <= 4, `la baja del menisco no descontó 1-2 semanas (${j1.semanasE})`);
check(j1.semanasV >= 6 && j1.semanasV <= 7, `la baja de ligamentos no descontó 1-2 semanas (${j1.semanasV})`);
check(!j1.estrellaEnXi && !j1.victimaEnXi, 'un lesionado se quedó en el once tras el repairXI');
await page.locator('[data-action="close"]').first().click().catch(() => {});
await page.waitForTimeout(700);

/* --- acelerar hasta el alta de la estrella por el camino real --- */
const alta = await page.evaluate((ctx) => {
  const L = PCF.league;
  let iter = 0;
  let altaVista = false;
  const altasAntes = L.state.news.filter((n) => /alta médica/.test(n.key)).length;
  while (iter < 12 && !L.over) {
    const p = L.state.squad.find((q) => q.id === ctx.e);
    if (!p.injured) { altaVista = true; break; }
    L.playNext(); iter++;
  }
  const altasDespues = L.state.news.filter((n) => /alta médica/.test(n.key)).length;
  const p1 = L.state.squad.find((q) => q.id === ctx.e);
  const p2 = L.state.squad.find((q) => q.id === ctx.v);
  return {
    altaVista, iter, lesionE: p1.injured, metaE: p1.injury || null,
    lesionV: p2.injured,
    jornadas: L.state.results.length, newsAlta: altasDespues - altasAntes,
    costeAcumulado: L.state.ledger.filter((l) => /Tratamiento de lesionados/.test(l.key)).length,
  };
}, { e: asegurable.estrella.id, v: asegurable.victima.id });
console.log('=== HASTA EL ALTA DE LA ESTRELLA ===');
console.log(JSON.stringify(alta, null, 1));
check(alta.altaVista, 'la estrella no recibió el alta tras agotar su baja');
check(alta.lesionE === 0 && !alta.metaE, `el alta no limpió el diagnóstico (${alta.lesionE}, ${JSON.stringify(alta.metaE)})`);
check(alta.newsAlta >= 1, 'no hubo noticia de alta médica');
check(alta.lesionV > 0, 'la rotura de ligamentos debería seguir de baja');

/* --- el alta devuelve a la disponibilidad: convocable otra vez --- */
const disponible = await page.evaluate((id) => {
  const L = PCF.league;
  const s = L.state;
  const p = s.squad.find((q) => q.id === id);
  let resultado = null;
  if (!L.isConvocado(id)) {
    if ((s.squad18 || []).length >= L.MAX_CONV) {
      const sacable = (s.squad18 || []).find((x) => x !== id && !s.xi.includes(x));
      if (sacable) L.toggleConvocado(sacable);
    }
    resultado = L.toggleConvocado(id);
  }
  return { injured: p.injured, resultado, convocado: L.isConvocado(id) };
}, asegurable.estrella.id);
console.log('=== DISPONIBILIDAD TRAS EL ALTA ===');
console.log(JSON.stringify(disponible, null, 1));
check(disponible.injured === 0, 'la estrella sigue marcada como lesionada');
check(disponible.resultado === true, `el alta no devolvió a la convocatoria (${JSON.stringify(disponible)})`);

/* --- persistencia: grabar y recargar con la víctima aún lesionada --- */
const antesDeGrabar = await page.evaluate(() => {
  PCF.league.save();
  const s = PCF.league.state;
  const v = s.squad.reduce((acc, p) => { if (p.injured) acc[p.id] = { injured: p.injured, injury: p.injury }; return acc; }, {});
  return { lesiones: v, insurance: Object.keys(s.insurance || {}).sort() };
});
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.PCF && PCF.league && PCF.league.state, { timeout: 20000 });
await page.waitForTimeout(1500);
const pers = await page.evaluate(() => {
  const s = PCF.league.state;
  const v = s.squad.reduce((acc, p) => { if (p.injured) acc[p.id] = { injured: p.injured, injury: p.injury }; return acc; }, {});
  return { lesiones: v, insurance: Object.keys(s.insurance || {}).sort() };
});
console.log('=== PERSISTENCIA ===');
console.log(JSON.stringify({ antes: antesDeGrabar, despues: pers }, null, 1));
const mismasLesiones = JSON.stringify(antesDeGrabar.lesiones) === JSON.stringify(pers.lesiones);
check(mismasLesiones, 'las lesiones con tipo no sobrevivieron a la recarga');
check(JSON.stringify(antesDeGrabar.insurance) === JSON.stringify(pers.insurance), 'las pólizas no sobrevivieron a la recarga');

/* --- la pantalla tras la recarga sigue pintando la baja larga: reentrada
       real por la tarjeta de Liga Manager y el botón «Cargar liga» --- */
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
const loadBtn = page.locator('[data-ps="load"]').first();
if (await loadBtn.count()) {
  await loadBtn.click();
  await page.waitForTimeout(1800);
} else errors.push('no apareció el botón «Cargar liga» tras recargar con partida');
await abrirFamilia();
const trasRecarga = await page.evaluate(() => ({
  injRows: document.querySelectorAll('.les__row--inj').length,
  insRows: document.querySelectorAll('.les__row--ins').length,
  tipos: [...document.querySelectorAll('.les__inj')].map((x) => x.textContent.trim()),
}));
console.log('=== PANTALLA TRAS RECARGAR ===');
console.log(JSON.stringify(trasRecarga, null, 1));
check(trasRecarga.injRows >= 1, 'la pantalla no pinta las bajas tras recargar');
check(trasRecarga.insRows >= 2, 'la pantalla no pinta las pólizas tras recargar');
await page.screenshot({ path: `${outDir}/lesionados-tras-jornadas.png` });

console.log('\n=== RESULTADO ===');
if (errors.length) { console.log('ERRORES JS:'); errors.forEach((e) => console.log('  ' + e)); }
if (fails.length) { console.log('FALLOS:'); fails.forEach((f) => console.log('  ' + f)); }
if (!errors.length && !fails.length) console.log('TODO EN VERDE — lesionados correcto');
await browser.close();
process.exit(errors.length || fails.length ? 1 : 0);
