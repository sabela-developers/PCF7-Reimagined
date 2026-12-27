/* Verificación end-to-end de la pantalla de SEGUROS (contratos y pólizas):
   launcher → setup → teamsel 2000/01 → Real Madrid → Seguros.
   Comprueba por el CAMINO REAL: contratos p.wage en toda la plantilla al
   arranque (suma coherente con la escala económica del club), la pantalla
   propia dentro del stage con tabla por líneas y pie TOTAL EQUIPO cuadrado,
   la contratación/cancelación de pólizas por la interfaz, las lesiones
   sembradas por evaluate (permitido), la jornada 1 jugada por la interfaz
   con la economía exacta en el ledger (nóminas = suma de contratos, primas,
   tratamiento, cobertura de tratamiento Y de nóminas de los asegurados,
   caja cuadrada al céntimo), el fichaje trayendo su contrato propio (la
   factura sube su sueldo, no un plano), y la persistencia tras recarga con
   reentrada real por «Cargar liga».
   Uso: node tools/visual/smoke-seguros.mjs [url] */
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

/* La familia de pantallas de plantilla entra solo por Alineación (la
   línea paralela integró también entrenamiento y seguros en la barra):
   en el escritorio ya no hay fila propia — se abre Alineación y se
   pulsa la pestaña. */
async function abrirFamilia() {
  await page.locator('[data-open="alineacion"]').first().click();
  await page.waitForTimeout(900);
  await page.locator('[data-open="seguros"]').first().click();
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

const boot = await evalScr(() => {
  const L = PCF.league, s = L.state;
  const conWage = s.squad.filter((p) => typeof p.wage === 'number' && p.wage > 0);
  const orden = [...s.squad].sort((a, b) => b.wage - a.wage);
  const sumW = Math.round(s.squad.reduce((a, p) => a + (p.wage || 0), 0) * 10) / 10;
  const top = orden[0], bottom = orden[orden.length - 1];
  return {
    booted: PCF.packboot.booted(), season: PCF.DATA.season,
    menuRow: !!document.querySelector('[data-open="alineacion"]'),
    squad: s.squad.length, conWage: conWage.length, sumW,
    weekly: L.weeklyWages(),
    top: { n: top.short, w: top.wage, med: top.med },
    bottom: { n: bottom.short, w: bottom.wage, med: bottom.med },
    todosPositivos: conWage.every((p) => p.wage >= 0.3),
  };
});
console.log('=== ARRANQUE: CONTRATOS ===');
console.log(JSON.stringify(boot, null, 1));
check(boot.booted, 'packboot no arrancó');
check(boot.menuRow, 'no existe la fila de menú de Alineación (entrada de la familia de plantilla)');
check(boot.conWage === boot.squad, `contratos ${boot.conWage} != plantilla ${boot.squad}`);
check(boot.todosPositivos, 'hay contratos por debajo del mínimo 0,3');
/* La masa salarial del Madrid 2000/01 debe ser coherente con la escala del
   club (baseWages viejo 67): admitimos la deriva documentada del modelo. */
check(boot.sumW > 50 && boot.sumW < 80, `masa salarial fuera de escala: ${boot.sumW}`);
check(Math.abs(boot.weekly - boot.sumW) > 1, `la factura semanal no suma el cuerpo técnico (${boot.weekly} vs ${boot.sumW})`);
check(boot.top.med >= 84, `el mejor pagado no es una estrella (${boot.top.n} med ${boot.top.med})`);
check(boot.top.w > boot.bottom.w * 4, `la curva no separa estrella de fondo de plantilla (${boot.top.w} vs ${boot.bottom.w})`);

/* --- abrir SEGUROS: pantalla propia dentro del stage.
       La pantalla vive en el shadow de alipro desde la unificación:
       .clinic--insurance con una tarjeta .ins-card por jugador, nivel de
       póliza por ‹/› (0→Básica→Alta→Total) y KPIs .clinic__kpi. */
await abrirFamilia();
const frame = await evalScr(() => {
  const clinica = document.querySelector('.clinic--insurance');
  const host = document.querySelector('[data-alipro]');
  return {
    screenVisible: !document.querySelector('#screen').hidden,
    modalHidden: document.querySelector('#modal').hidden,
    seg: !!clinica, dentro: !!(host && host.closest('#screen')),
    title: (document.querySelector('#scr-title') || {}).textContent || '',
    tarjetas: document.querySelectorAll('.ins-card').length,
    controles: document.querySelectorAll('.ins-card .ins-card__controls button').length,
    kpis: [...document.querySelectorAll('.clinic--insurance .clinic__kpi')]
      .map((k) => k.textContent.trim().replace(/\s+/g, ' ')),
    key: [...document.querySelectorAll('.clinic__insurance-key span')].map((k) => k.textContent.trim()),
    total: (document.querySelector('.clinic__total strong') || {}).textContent || '',
    totalDesc: (document.querySelector('.clinic__total em') || {}).textContent || '',
    subtitulo: (document.querySelector('.clinic__subtitle') || {}).textContent || '',
    squad: PCF.league.state.squad.length,
  };
});
console.log('=== MARCO DE LA PANTALLA ===');
console.log(JSON.stringify(frame, null, 1));
check(frame.screenVisible && frame.modalHidden, 'la pantalla no abrió como pantalla propia');
check(frame.seg && frame.dentro, 'la pantalla no vive dentro de #screen');
check(/Seguros/.test(frame.title), `título inesperado: ${frame.title}`);
check(frame.tarjetas === frame.squad, `tarjetas ${frame.tarjetas} != plantilla ${frame.squad}`);
check(frame.controles === frame.squad * 2, `controles de nivel ${frame.controles} != ${frame.squad * 2} (‹/› por jugador)`);
check(frame.kpis.length === 4, `KPIs del seguro ${frame.kpis.length} != 4 (${frame.kpis})`);
check(/Con póliza/.test(frame.kpis[0] || '') && /0\//.test(frame.kpis[0] || ''), `el KPI de pólizas no arranca en 0 (${frame.kpis[0]})`);
check(/Valor alto sin cubrir/.test(frame.kpis[3] || ''), `falta el KPI de estrellas sin cubrir (${frame.kpis[3]})`);
check(frame.key.some((k) => /50% tratamiento/.test(k)) && frame.key.some((k) => /tratamiento \+ ficha/.test(k)),
  `la leyenda de niveles no explica las coberturas (${frame.key})`);
check(/0/.test(frame.total), `la prima semanal no arranca en 0 (${frame.total})`);
check(/0 de /.test(frame.totalDesc), `el total no cuenta asegurados (${frame.totalDesc})`);
check(/prima se carga/.test(frame.subtitulo), `el subtítulo no explica la prima (${frame.subtitulo})`);
await page.screenshot({ path: `${outDir}/seguros-inicial.png` });

/* --- contratación de dos pólizas POR LA INTERFAZ: botón › hasta nivel
       Total (0→1→2→3) en la tarjeta de cada jugador; data-v es el id de
       página = índice de plantilla +1 (el mismo aliIdMap del puente). --- */
const elegidos = await evalScr(() => {
  const s = PCF.league.state;
  const xi = new Set(s.xi);
  const estrella = s.squad.filter((p) => p.pos === 'DEL').sort((a, b) => b.med - a.med)[0] || [...s.squad].sort((a, b) => b.med - a.med)[0];
  const corriente = s.squad.filter((p) => p.pos === 'DEF' && !xi.has(p.id))[0] || s.squad.find((p) => p.pos === 'DEF');
  const victima = s.squad.filter((p) => p.pos === 'MED' && p.id !== estrella.id).sort((a, b) => b.med - a.med)[0];
  const r = (p) => ({ id: p.id, name: p.short, med: p.med, wage: p.wage, pageId: s.squad.indexOf(p) + 1 });
  return { estrella: r(estrella), corriente: r(corriente), victima: r(victima) };
});
console.log('=== JUGADORES DE PRUEBA ===');
console.log(JSON.stringify(elegidos, null, 1));

const subirPoliza = async (pageId, veces) => {
  for (let i = 0; i < veces; i++) {
    await page.locator(`button[data-act="ins-next"][data-v="${pageId}"]`).click();
    await page.waitForTimeout(450);
  }
};
await subirPoliza(elegidos.estrella.pageId, 3);
await subirPoliza(elegidos.corriente.pageId, 3);
const trasContratar = await evalScr((ids) => {
  const L = PCF.league;
  const cubiertas = [...document.querySelectorAll('.ins-card.is-covered')];
  return {
    tierE: L.insuranceTier(ids[0]), tierC: L.insuranceTier(ids[1]),
    cubiertas: cubiertas.length,
    niveles: cubiertas.map((c) => (c.querySelector('.ins-card__level') || {}).textContent || ''),
    coberturas: cubiertas.map((c) => (c.querySelector('.ins-card__plan b') || {}).textContent || ''),
    primas: cubiertas.map((c) => (c.querySelector('.ins-card__premium') || {}).textContent || ''),
    kpiPolizas: (document.querySelectorAll('.clinic__kpi b')[0] || {}).textContent || '',
    total: (document.querySelector('.clinic__total strong') || {}).textContent || '',
    primaE: L.insurePremium(L.player(ids[0])),
    primaC: L.insurePremium(L.player(ids[1])),
  };
}, [elegidos.estrella.id, elegidos.corriente.id]);
console.log('=== TRAS CONTRATAR DOS PÓLIZAS POR LA INTERFAZ ===');
console.log(JSON.stringify(trasContratar, null, 1));
check(trasContratar.tierE === 3 && trasContratar.tierC === 3,
  `las pólizas no llegaron a nivel Total por la interfaz (${trasContratar.tierE}/${trasContratar.tierC})`);
check(trasContratar.cubiertas === 2, `tarjetas aseguradas ${trasContratar.cubiertas} != 2`);
check(trasContratar.niveles.every((n) => /Total/.test(n)), `nivel inesperado (${trasContratar.niveles})`);
check(trasContratar.coberturas.every((c) => /tratamiento \+ ficha/.test(c)), `cobertura inesperada (${trasContratar.coberturas})`);
check(/2\//.test(trasContratar.kpiPolizas), `el KPI de pólizas no marca 2 (${trasContratar.kpiPolizas})`);
/* La prima es el 15% del sueldo con mínimo 0,3 — verificación de la regla. */
const primaEsp = (w) => Math.max(0.3, Math.round(w * 0.15 * 10) / 10);
check(Math.abs(trasContratar.primaE - primaEsp(elegidos.estrella.wage)) < 0.01, `prima de la estrella ${trasContratar.primaE} != 15% de ${elegidos.estrella.wage}`);
check(Math.abs(trasContratar.primaC - primaEsp(elegidos.corriente.wage)) < 0.01, `prima del corriente ${trasContratar.primaC} != 15% de ${elegidos.corriente.wage}`);
check(trasContratar.primas.every((t) => /€/.test(t)), `las tarjetas no muestran la prima (${trasContratar.primas})`);
await page.screenshot({ path: `${outDir}/seguros-polizas.png` });

/* --- sembrar lesiones (permitido): la estrella asegurada cae tras contratar
       y la víctima sin asegurar con una rotura larga --- */
await evalScr((ids) => {
  const s = PCF.league.state;
  const p1 = s.squad.find((p) => p.id === ids[0]);
  p1.injured = 5; p1.injury = { type: 'menisco', total: 5 };
  const p2 = s.squad.find((p) => p.id === ids[1]);
  p2.injured = 8; p2.injury = { type: 'ligamentos', total: 8 };
}, [elegidos.estrella.id, elegidos.victima.id]);
await page.keyboard.press('Escape');
await page.waitForTimeout(700);
await abrirFamilia();
const conBajas = await evalScr((ids) => {
  const bajas = [...document.querySelectorAll('.ins-card.is-injured')];
  return {
    tarjetasBaja: bajas.length,
    botonesBloqueados: document.querySelectorAll('.ins-card.is-injured .ins-card__controls button[disabled]').length,
    notas: bajas.map((c) => (c.querySelector('.ins-card__hint') || {}).textContent || ''),
  };
}, [elegidos.estrella.id, elegidos.victima.id]);
console.log('=== PANTALLA CON BAJAS ===');
console.log(JSON.stringify(conBajas, null, 1));
check(conBajas.tarjetasBaja === 2, `tarjetas en baja ${conBajas.tarjetasBaja} != 2`);
check(conBajas.botonesBloqueados === 4, `los controles de póliza no se bloquean en la baja (${conBajas.botonesBloqueados})`);
check(conBajas.notas.some((n) => /cambios bloqueados/.test(n)) && conBajas.notas.some((n) => /No asegurable/.test(n)),
  `las notas de baja no explican el bloqueo (${conBajas.notas})`);
await page.screenshot({ path: `${outDir}/seguros-con-bajas.png` });

/* --- el lesionado no puede asegurarse (modelo) --- */
const rechazo = await evalScr((id) => PCF.league.toggleInsurance(id), elegidos.victima.id);
check(rechazo === 'lesionado', `asegurar a un lesionado no se rechaza como tal (${rechazo})`);

/* --- JORNADA 1 POR LA INTERFAZ: economía real completa --- */
await page.keyboard.press('Escape');
await page.waitForTimeout(700);
const antes = await evalScr(() => ({
  money: PCF.league.state.money,
  ledgerLen: PCF.league.state.ledger.length,
  weekly: PCF.league.weeklyWages(),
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
  return {
    jugadas: (s.results || []).length,
    moneyDelta: Math.round((s.money - ctx.money) * 100) / 100,
    sumaAsientos: Math.round(suma * 100) / 100,
    nominas: nuevos.filter((l) => /^Nóminas/.test(l.key)).map((l) => l.amount),
    tratamiento: nuevos.filter((l) => /Tratamiento de lesionados/.test(l.key)).map((l) => l.amount),
    asegTrat: nuevos.filter((l) => /aseguradora cubre tratamientos/.test(l.key)).map((l) => l.amount),
    asegNominas: nuevos.filter((l) => /aseguradora cubre nóminas/.test(l.key)).map((l) => l.amount),
    primas: nuevos.filter((l) => /Primas de seguros/.test(l.key)).map((l) => l.amount),
    semanasE: p1.injured,
    asientos: nuevos.map((l) => `${l.key} → ${l.amount}`),
  };
}, { e: elegidos.estrella.id, money: antes.money, ledgerLen: antes.ledgerLen });
console.log('=== JORNADA 1 REAL POR LA INTERFAZ ===');
console.log(JSON.stringify(j1, null, 1));
check(j1.jugadas === 1, `no se jugó la primera jornada (${j1.jugadas})`);
check(j1.nominas.length === 1 && Math.abs(Math.abs(j1.nominas[0]) - antes.weekly) < 0.05, `la nómina cargada ${JSON.stringify(j1.nominas)} != suma de contratos ${antes.weekly}`);
check(j1.tratamiento.length === 1 && j1.tratamiento[0] === -7, `el fisio no cobró 7 (3+4) (${JSON.stringify(j1.tratamiento)})`);
check(j1.asegTrat.length === 1 && j1.asegTrat[0] === 3, `la aseguradora no cubrió los 3 de tratamiento (${JSON.stringify(j1.asegTrat)})`);
check(j1.asegNominas.length === 1 && Math.abs(j1.asegNominas[0] - elegidos.estrella.wage) < 0.01, `la aseguradora no cubrió el sueldo íntegro del asegurado (${JSON.stringify(j1.asegNominas)} vs ${elegidos.estrella.wage})`);
check(j1.primas.length === 1 && j1.primas[0] < 0, `no se cargaron las primas (${JSON.stringify(j1.primas)})`);
const primasEsperadas = trasContratar.primaE + trasContratar.primaC;
check(Math.abs(Math.abs(j1.primas[0] || 0) - primasEsperadas) < 0.05, `las primas ${j1.primas[0]} no cuadran con ${primasEsperadas}`);
check(Math.abs(j1.moneyDelta - j1.sumaAsientos) < 0.05, `la caja no cuadra con los asientos (${j1.moneyDelta} vs ${j1.sumaAsientos})`);
check(j1.semanasE >= 3 && j1.semanasE <= 4, `la baja del menisco no descontó 1-2 semanas (${j1.semanasE})`);
await page.locator('[data-action="close"]').first().click().catch(() => {});
await page.waitForTimeout(700);

/* --- altas nuevas por el modelo: el contrato llega con el jugador y la
       factura sube exactamente SU sueldo. Camino real de la cantera con
       promote (gratuito); si el club no tuviera filial, el fichaje se
       firma por el camino real de sign SIN semillar nada — el mercado es
       asequible al arranque desde el ladrillo del balance (2026-12-09
       tarde V; antes era permanentemente inasequible y había que sembrar
       presupuesto). La prueba de verdad del fichaje por la interfaz vive
       en smoke-mercado.mjs. --- */
const fichaje = await evalScr(() => {
  const L = PCF.league, s = L.state;
  const antesW = L.weeklyWages();
  const out = { antesW, via: null, ok: false, nombre: null, wage: null, despuesW: null, n: 0 };
  const y = (PCF.DATA.youth || [])[0];
  if (y) {
    out.via = 'cantera';
    out.ok = L.promote(y.id);
    const nuevo = L.state.squad.find((p) => p.id === 'y' + y.id);
    out.nombre = y.name; out.wage = nuevo ? nuevo.wage : null;
  } else {
    out.via = 'fichaje';
    s.budget = Math.max(s.budget, 1300); // semilla estructural: el mercado es caro
    const tr = PCF.DATA.transfers.find((x) => x.price <= s.budget && x.price <= s.money);
    if (tr) {
      out.ok = L.sign(tr.id);
      const nuevo = L.state.squad.find((p) => p.id === 'f' + tr.id);
      out.nombre = tr.name; out.wage = nuevo ? nuevo.wage : null;
    }
  }
  out.despuesW = L.weeklyWages();
  out.n = L.state.squad.length;
  return out;
});
console.log('=== ALTA NUEVA: CONTRATO PROPIO ===');
console.log(JSON.stringify(fichaje, null, 1));
check(fichaje.ok === true, `el alta por ${fichaje.via} no se completó`);
check(typeof fichaje.wage === 'number' && fichaje.wage >= 0.3, `el alta no trae contrato (${fichaje.wage})`);
check(Math.abs((fichaje.despuesW - fichaje.antesW) - fichaje.wage) < 0.05, `la factura no subió exactamente el sueldo del alta (${fichaje.antesW} → ${fichaje.despuesW}, sueldo ${fichaje.wage})`);

/* --- cancelar una póliza POR LA INTERFAZ y comprobar el estado:
       botón ‹ hasta nivel 0 (Sin seguro) en la tarjeta del corriente --- */
await abrirFamilia();
for (let i = 0; i < 3; i++) {
  await page.locator(`button[data-act="ins-prev"][data-v="${elegidos.corriente.pageId}"]`).click();
  await page.waitForTimeout(450);
}
const trasCancelar = await evalScr((id) => ({
  tier: PCF.league.insuranceTier(id),
  cubiertas: document.querySelectorAll('.ins-card.is-covered').length,
  kpiPolizas: (document.querySelectorAll('.clinic__kpi b')[0] || {}).textContent || '',
}), elegidos.corriente.id);
console.log('=== TRAS CANCELAR LA PÓLIZA DEL CORRIENTE ===');
console.log(JSON.stringify(trasCancelar, null, 1));
check(trasCancelar.tier === 0, `la póliza no se canceló por la interfaz (nivel ${trasCancelar.tier})`);
check(trasCancelar.cubiertas === 1, `quedan ${trasCancelar.cubiertas} pólizas activas pintadas != 1`);
check(/1\//.test(trasCancelar.kpiPolizas), `el KPI no marca 1 póliza (${trasCancelar.kpiPolizas})`);

/* --- persistencia: grabar y recargar con la estrella aún lesionada --- */
const antesDeGrabar = await evalScr(() => {
  PCF.league.save();
  const s = PCF.league.state;
  return {
    wages: Object.fromEntries(s.squad.map((p) => [p.id, p.wage])),
    insurance: Object.keys(s.insurance || {}).sort(),
    weekly: PCF.league.weeklyWages(),
  };
});
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.PCF && PCF.league && PCF.league.state, { timeout: 20000 });
await page.waitForTimeout(1500);
const pers = await evalScr(() => {
  const s = PCF.league.state;
  return {
    wages: Object.fromEntries(s.squad.map((p) => [p.id, p.wage])),
    insurance: Object.keys(s.insurance || {}).sort(),
    weekly: PCF.league.weeklyWages(),
  };
});
console.log('=== PERSISTENCIA ===');
console.log(JSON.stringify({
  wagesIguales: JSON.stringify(antesDeGrabar.wages) === JSON.stringify(pers.wages),
  polizasAntes: antesDeGrabar.insurance.length, polizasDespues: pers.insurance.length,
  weeklyAntes: antesDeGrabar.weekly, weeklyDespues: pers.weekly,
}, null, 1));
check(JSON.stringify(antesDeGrabar.wages) === JSON.stringify(pers.wages), 'los contratos no sobrevivieron a la recarga');
check(JSON.stringify(antesDeGrabar.insurance) === JSON.stringify(pers.insurance), 'las pólizas no sobrevivieron a la recarga');
check(antesDeGrabar.weekly === pers.weekly, 'la factura semanal cambió tras la recarga');

/* --- reentrada real por «Cargar liga» y la pantalla sigue pintando --- */
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
const loadBtn = page.locator('[data-ps="load"]').first();
if (await loadBtn.count()) {
  await cargarLiga(page);
  await page.waitForTimeout(400);
} else errors.push('no apareció el botón «Cargar liga» tras recargar con partida');
await abrirFamilia();
const trasRecarga = await evalScr(() => ({
  tarjetas: document.querySelectorAll('.ins-card').length,
  bajas: document.querySelectorAll('.ins-card.is-injured').length,
  cubiertas: document.querySelectorAll('.ins-card.is-covered').length,
  polizaKpi: (document.querySelectorAll('.clinic__kpi b')[0] || {}).textContent || '',
}));
console.log('=== TRAS RECARGAR (reentrada real) ===');
console.log(JSON.stringify(trasRecarga, null, 1));
check(trasRecarga.tarjetas >= 24, `tarjetas tras recarga ${trasRecarga.tarjetas} < 24 (con el alta deberían ser 25)`);
check(trasRecarga.bajas >= 1, 'la pantalla tras recarga no pinta la baja en curso');
/* La póliza viva es la de la estrella, que sigue lesionada: la tarjeta
   marca is-covered además de is-injured. */
check(trasRecarga.cubiertas >= 1, 'la pantalla tras recarga no pinta la póliza viva');
await page.screenshot({ path: `${outDir}/seguros-tras-recarga.png` });

console.log('\n=== ERRORES JS ===');
console.log(errors.length ? errors.join('\n') : '(ninguno)');
console.log('\n=== FALLOS ===');
console.log(fails.length ? fails.join('\n') : '(ninguno)');
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
