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
import { cargarLiga } from './lib-saveflow.mjs';
import { shadowEval } from './lib-shadow.mjs';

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
/* Las pantallas de la familia viven en el shadow DOM del host
   [data-alipro] desde la unificación — evalScr consulta ese árbol con
   reserva al documento real (ver lib-shadow.mjs). */
const evalScr = shadowEval(page);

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

const boot = await evalScr(() => ({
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

/* --- abrir LESIONADOS: pantalla propia dentro del stage, plantilla sana.
       La pantalla vive en el shadow DOM de alipro desde la unificación:
       el parte médico es .clinic--injuries con tarjetas .inj-card y KPIs
       .clinic__kpi (bajas/semanas/disponibles/revisiones). La gestión de
       pólizas ya no está aquí: vive en la pestaña Seguros (.ins-card con
       niveles ‹/›). */
await abrirFamilia();
const frame = await evalScr(() => {
  const scr = document.querySelector('#screen');
  const clinica = document.querySelector('.clinic--injuries');
  /* closest() no cruza la frontera del shadow: la pertenencia a
     #screen/#stage se mide sobre el host, no sobre el contenido. */
  const host = document.querySelector('[data-alipro]');
  return {
    screenVisible: scr && !scr.hidden,
    modalHidden: document.querySelector('#modal').hidden,
    les: !!clinica, dentro: !!(host && host.closest('#screen')),
    stage: !!(host && host.closest('#stage')),
    title: (document.querySelector('#scr-title') || {}).textContent || '',
    kpis: [...document.querySelectorAll('.clinic--injuries .clinic__kpi')]
      .map((k) => k.textContent.trim().replace(/\s+/g, ' ')),
    empty: (document.querySelector('.clinic__empty') || { textContent: '' }).textContent.trim(),
    coach: (document.querySelector('.clinic__subtitle') || {}).textContent || '',
    total: (document.querySelector('.clinic__total strong') || {}).textContent || '',
    injCards: document.querySelectorAll('.inj-card').length,
    protocol: !!document.querySelector('.clinic__protocol'),
    squad: PCF.league.state.squad.length,
  };
});
console.log('=== MARCO DE LA PANTALLA (plantilla sana) ===');
console.log(JSON.stringify(frame, null, 1));
check(frame.screenVisible && frame.modalHidden, 'la pantalla no abrió como pantalla propia');
check(frame.les && frame.dentro && frame.stage, 'la pantalla no vive dentro de #screen/#stage');
check(/Lesionados/.test(frame.title), `título inesperado: ${frame.title}`);
check(frame.injCards === 0, `tarjetas de lesión con plantilla sana: ${frame.injCards}`);
check(/Plantilla al completo/.test(frame.empty), `no se ve el estado de plantilla sana (${frame.empty})`);
check(frame.kpis.length === 4, `KPIs de la enfermería ${frame.kpis.length} != 4 (${frame.kpis})`);
check(/Bajas activas\s*0/.test(frame.kpis[0] || ''), `KPI de bajas no arranca en 0 (${frame.kpis[0]})`);
check(/Disponibles/.test(frame.kpis[2] || '') && new RegExp(String(frame.squad)).test(frame.kpis[2] || ''),
  `KPI de disponibles no marca la plantilla (${frame.kpis[2]} vs ${frame.squad})`);
check(/Villalón/.test(frame.coach) || /·.*·/.test(frame.coach), `no se ve el médico con su cargo (${frame.coach})`);
check(/0,0 M €/.test(frame.total), `el coste semanal no arranca en 0 (${frame.total})`);
check(frame.protocol, 'no se ve el protocolo de la enfermería');
await page.screenshot({ path: `${outDir}/lesionados-inicial.png` });

/* --- contratación de seguro POR LA INTERFAZ: clic en la fila de un sano --- */
const asegurable = await evalScr(() => {
  const s = PCF.league.state;
  const xi = new Set(s.xi);
  /* dos sanos: una estrella asegurada (luego se lesionará — orden real) y
     un jugador corriente también asegurado para probar primas agregadas */
  const estrella = s.squad.filter((p) => p.pos === 'DEL').sort((a, b) => b.med - a.med)[0];
  const corriente = s.squad.filter((p) => p.pos === 'DEF' && !xi.has(p.id))[0] || s.squad.find((p) => p.pos === 'DEF');
  const victima = s.squad.filter((p) => p.pos === 'MED').sort((a, b) => b.med - a.med)[0];
  return {
    estrella: { id: estrella.id, name: estrella.short, med: estrella.med, pageId: s.squad.indexOf(estrella) + 1 },
    corriente: { id: corriente.id, name: corriente.short, med: corriente.med, pageId: s.squad.indexOf(corriente) + 1 },
    victima: { id: victima.id, name: victima.short, med: victima.med, pageId: s.squad.indexOf(victima) + 1 },
  };
});
console.log('=== JUGADORES DE PRUEBA ===');
console.log(JSON.stringify(asegurable, null, 1));

/* La contratación vive ahora en la pestaña Seguros: tarjetas .ins-card con
   botones ‹/› por nivel (0→Básica→Alta→Total); cada clic resiembra, así
   que hay que esperar al render entre pulsaciones. El flujo histórico del
   viejo toggle es el nivel 3 (Total: 100% tratamiento + ficha). */
await page.locator('[data-open="seguros"]').first().click();
await page.waitForTimeout(1200);
const subirPoliza = async (pageId, veces) => {
  for (let i = 0; i < veces; i++) {
    await page.locator(`button[data-act="ins-next"][data-v="${pageId}"]`).click();
    await page.waitForTimeout(450);
  }
};
await subirPoliza(asegurable.estrella.pageId, 3);
await subirPoliza(asegurable.corriente.pageId, 3);
const trasContratar = await evalScr((ids) => {
  const s = PCF.league.state;
  const cubiertas = [...document.querySelectorAll('.ins-card.is-covered')];
  return {
    tierEstrella: PCF.league.insuranceTier(ids[0]), tierCorriente: PCF.league.insuranceTier(ids[1]),
    cubiertas: cubiertas.length,
    niveles: cubiertas.map((c) => (c.querySelector('.ins-card__level') || {}).textContent || ''),
    coberturas: cubiertas.map((c) => (c.querySelector('.ins-card__plan b') || {}).textContent || ''),
    primaEstrella: PCF.league.insurePremium(PCF.league.player(ids[0])),
    primaCorriente: PCF.league.insurePremium(PCF.league.player(ids[1])),
    primaTotal: (document.querySelector('.clinic__total strong') || {}).textContent || '',
    kpiPolizas: (document.querySelectorAll('.clinic__kpi b')[0] || {}).textContent || '',
  };
}, [asegurable.estrella.id, asegurable.corriente.id]);
console.log('=== TRAS CONTRATAR DOS PÓLIZAS POR LA INTERFAZ ===');
console.log(JSON.stringify(trasContratar, null, 1));
check(trasContratar.tierEstrella === 3 && trasContratar.tierCorriente === 3,
  `las pólizas no llegaron a nivel Total por la interfaz (${trasContratar.tierEstrella}/${trasContratar.tierCorriente})`);
check(trasContratar.cubiertas === 2, `tarjetas aseguradas pintadas ${trasContratar.cubiertas} != 2`);
check(trasContratar.niveles.every((n) => /Total/.test(n)), `nivel de póliza inesperado (${trasContratar.niveles})`);
check(trasContratar.coberturas.every((c) => /tratamiento \+ ficha/.test(c)), `cobertura inesperada (${trasContratar.coberturas})`);
check(/2\//.test(trasContratar.kpiPolizas), `el KPI de pólizas no marca 2 (${trasContratar.kpiPolizas})`);

/* --- sembrar las lesiones (prueba estructural permitida): la estrella
       asegurada se lesiona DESPUÉS de contratar (orden de la vida real) y
       la víctima sin asegurar cae con una rotura de ligamentos larga --- */
await evalScr((ids) => {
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
const conBajas = await evalScr((ids) => {
  return {
    injCards: document.querySelectorAll('.inj-card').length,
    sevs: [...document.querySelectorAll('.inj-card__severity')].map((x) => x.textContent.trim()),
    tipos: [...document.querySelectorAll('.inj-card__diagnosis')].map((x) => x.textContent.trim()),
    semanas: [...document.querySelectorAll('.inj-card__recovery-head b')].map((x) => x.textContent.trim()),
    costes: [...document.querySelectorAll('.inj-card__facts > span:first-child b')].map((x) => x.textContent.trim()),
    coberturas: [...document.querySelectorAll('.inj-card__facts > span:last-child b')].map((x) => x.textContent.trim()),
    kpis: [...document.querySelectorAll('.clinic--injuries .clinic__kpi')].map((k) => k.textContent.trim().replace(/\s+/g, ' ')),
    total: (document.querySelector('.clinic__total strong') || {}).textContent || '',
    infoV: PCF.league.injuryInfo(PCF.league.player(ids[1])),
    infoE: PCF.league.injuryInfo(PCF.league.player(ids[0])),
  };
}, [asegurable.estrella.id, asegurable.victima.id]);
console.log('=== PANTALLA CON BAJAS ===');
console.log(JSON.stringify(conBajas, null, 1));
check(conBajas.injCards === 2, `tarjetas lesionadas ${conBajas.injCards} != 2`);
check(conBajas.tipos.some((t) => /menisco/i.test(t)), `no se ve la lesión de menisco (${conBajas.tipos})`);
check(conBajas.tipos.some((t) => /ligamentos/i.test(t)), `no se ve la rotura de ligamentos (${conBajas.tipos})`);
check(conBajas.semanas.includes('5 sem. restantes') && conBajas.semanas.includes('8 sem. restantes'),
  `semanas pintadas incorrectas (${conBajas.semanas})`);
check(conBajas.costes.some((c) => /3,0/.test(c)) && conBajas.costes.some((c) => /4,0/.test(c)),
  `costes por jornada incorrectos (${conBajas.costes})`);
check(conBajas.coberturas.some((c) => /tratamiento \+ ficha/.test(c)) && conBajas.coberturas.some((c) => /Sin cobertura/.test(c)),
  `coberturas por tarjeta incorrectas (${conBajas.coberturas})`);
check(conBajas.sevs.every((x) => /Grave/.test(x)), `severidades inesperadas (${conBajas.sevs})`);
check(conBajas.kpis[0] && /Bajas activas\s*2/.test(conBajas.kpis[0]), `KPI de bajas no marca 2 (${conBajas.kpis[0]})`);
check(conBajas.infoE && conBajas.infoE.cost === 3 && conBajas.infoE.restante === 15, `coste del menisco incorrecto: ${JSON.stringify(conBajas.infoE)}`);
check(conBajas.infoV && conBajas.infoV.cost === 4 && conBajas.infoV.restante === 32, `coste de ligamentos incorrecto: ${JSON.stringify(conBajas.infoV)}`);

/* el lesionado sin póliza no puede contratar: en Seguros sus botones ‹/›
   salen deshabilitados (y el modelo lo rechaza, comprobado abajo) */
await page.locator('[data-open="seguros"]').first().click();
await page.waitForTimeout(1100);
const segurosBajas = await evalScr(() => ({
  tarjetasBaja: document.querySelectorAll('.ins-card.is-injured').length,
  botonesBloqueados: document.querySelectorAll('.ins-card.is-injured .ins-card__controls button[disabled]').length,
}));
console.log('=== SEGUROS CON BAJAS (bloqueo de póliza) ===');
console.log(JSON.stringify(segurosBajas, null, 1));
check(segurosBajas.tarjetasBaja === 2, `tarjetas en baja en Seguros ${segurosBajas.tarjetasBaja} != 2`);
check(segurosBajas.botonesBloqueados === 4, `los controles de póliza no se bloquean en la baja (${segurosBajas.botonesBloqueados})`);
await page.locator('[data-open="lesionados"]').first().click();
await page.waitForTimeout(900);
await page.screenshot({ path: `${outDir}/lesionados-con-bajas.png` });

/* --- el lesionado no puede asegurarse (modelo) --- */
const rechazo = await evalScr((id) => PCF.league.toggleInsurance(id), asegurable.victima.id);
check(rechazo === 'lesionado', `asegurar a un lesionado no se rechaza como tal (${rechazo})`);

/* --- durante la baja no se puede convocar: sacamos a la estrella de la
       convocatoria (los lesionados sí se pueden sacar) y la readmisión debe
       rechazarse como 'lesionado' mientras dure la lesión --- */
const convTest = await evalScr((id) => {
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
const antes = await evalScr(() => ({
  money: PCF.league.state.money,
  ledgerLen: PCF.league.state.ledger.length,
  xi: PCF.league.state.xi.filter(Boolean).slice(),
}));
await page.locator('#btn-play').first().click();
await page.waitForTimeout(1500);
const quick = page.locator('button:has-text("Resultado rápido")').first();
if (await quick.count()) await quick.click();
await page.waitForTimeout(4500);
const j1 = await evalScr((ctx) => {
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
const alta = await evalScr((ctx) => {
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
const disponible = await evalScr((id) => {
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
const antesDeGrabar = await evalScr(() => {
  PCF.league.save();
  const s = PCF.league.state;
  const v = s.squad.reduce((acc, p) => { if (p.injured) acc[p.id] = { injured: p.injured, injury: p.injury }; return acc; }, {});
  return { lesiones: v, insurance: Object.keys(s.insurance || {}).sort() };
});
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.PCF && PCF.league && PCF.league.state, { timeout: 20000 });
await page.waitForTimeout(1500);
const pers = await evalScr(() => {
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
  await cargarLiga(page);
  await page.waitForTimeout(400);
} else errors.push('no apareció el botón «Cargar liga» tras recargar con partida');
await abrirFamilia();
const trasRecarga = await evalScr(() => ({
  injCards: document.querySelectorAll('.inj-card').length,
  tipos: [...document.querySelectorAll('.inj-card__diagnosis')].map((x) => x.textContent.trim()),
  bajasKpi: (document.querySelector('.clinic--injuries .clinic__kpi b') || {}).textContent || '',
}));
console.log('=== PANTALLA TRAS RECARGAR ===');
console.log(JSON.stringify(trasRecarga, null, 1));
check(trasRecarga.injCards >= 1, 'la pantalla no pinta las bajas tras recargar');
check(Number(trasRecarga.bajasKpi) >= 1, `el KPI de bajas no pinta tras recargar (${trasRecarga.bajasKpi})`);
/* las pólizas activas las pinta la pestaña Seguros, no la enfermería */
await page.locator('[data-open="seguros"]').first().click();
await page.waitForTimeout(1100);
const segurosRecarga = await evalScr(() => ({
  cubiertas: document.querySelectorAll('.ins-card.is-covered').length,
  enBaja: document.querySelectorAll('.ins-card.is-injured').length,
}));
check(segurosRecarga.cubiertas >= 2, `las pólizas no se pintan tras recargar (${segurosRecarga.cubiertas})`);
check(segurosRecarga.enBaja >= 1, `la baja no se pinta en Seguros tras recargar (${segurosRecarga.enBaja})`);
await page.screenshot({ path: `${outDir}/lesionados-tras-jornadas.png` });

console.log('\n=== RESULTADO ===');
if (errors.length) { console.log('ERRORES JS:'); errors.forEach((e) => console.log('  ' + e)); }
if (fails.length) { console.log('FALLOS:'); fails.forEach((f) => console.log('  ' + f)); }
if (!errors.length && !fails.length) console.log('TODO EN VERDE — lesionados correcto');
await browser.close();
process.exit(errors.length || fails.length ? 1 : 0);
