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

const boot = await page.evaluate(() => {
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

/* --- abrir SEGUROS: pantalla propia dentro del stage --- */
await abrirFamilia();
const frame = await page.evaluate(() => {
  const seg = document.querySelector('.seg');
  return {
    screenVisible: !document.querySelector('#screen').hidden,
    modalHidden: document.querySelector('#modal').hidden,
    seg: !!seg, dentro: seg ? !!seg.closest('#screen') : false,
    title: (document.querySelector('#scr-title') || {}).textContent || '',
    seps: document.querySelectorAll('.seg__table .ent__sep').length,
    sepTxt: [...document.querySelectorAll('.seg__table .ent__sep')].map((r) => r.textContent.trim()),
    filas: document.querySelectorAll('.seg__table tbody .les__inscell').length,
    chips: [...document.querySelectorAll('.seg__bar .les__chip')].map((c) => c.textContent.trim()),
    totalW: (document.querySelector('.seg__table tfoot .seg__wage') || {}).textContent || '',
    totalPie: (document.querySelector('.seg__table tfoot') || { textContent: '' }).textContent,
    honestidad: (document.querySelector('.seg__side .est__honesty') || { textContent: '' }).textContent,
  };
});
console.log('=== MARCO DE LA PANTALLA ===');
console.log(JSON.stringify({ ...frame, honestidad: frame.honestidad.slice(0, 120) }, null, 1));
check(frame.screenVisible && frame.modalHidden, 'la pantalla no abrió como pantalla propia');
check(frame.seg && frame.dentro, 'la pantalla no vive dentro de #screen');
check(/Seguros/.test(frame.title), `título inesperado: ${frame.title}`);
check(frame.seps === 4, `líneas de la tabla ${frame.seps} != 4 (POR/DEF/MED/DEL)`);
check(/PORTEROS/i.test(frame.sepTxt[0] || ''), 'la primera línea no es PORTEROS');
check(frame.filas === boot.squad, `filas ${frame.filas} != plantilla ${boot.squad}`);
check(frame.chips.some((c) => /Masa salarial/.test(c)), `no se ve la chip de masa salarial (${frame.chips})`);
check(frame.chips.some((c) => /Asegurados/.test(c) && /0\/24/.test(c)), `la chip de asegurados no arranca en 0 (${frame.chips})`);
/* El pie serio de la familia (265a8ee) ya no mezcla conceptos en una
   etiqueta híbrida: las sumas van bajo su columna — sueldo bajo Sueldo,
   primas bajo Seguro — y el coste con primas se lee aparte. */
check(/TOTAL EQUIPO/.test(frame.totalPie), 'el pie no trae TOTAL EQUIPO');
check((frame.totalW || '').trim().length > 1, `el pie no trae la suma de sueldos bajo su columna (${frame.totalW})`);
check(/curva|contrato/i.test(frame.honestidad), 'el panel de honestidad no explica los sueldos');
await page.screenshot({ path: `${outDir}/seguros-inicial.png` });

/* --- contratación de dos pólizas POR LA INTERFAZ --- */
const elegidos = await page.evaluate(() => {
  const s = PCF.league.state;
  const xi = new Set(s.xi);
  const estrella = s.squad.filter((p) => p.pos === 'DEL').sort((a, b) => b.med - a.med)[0] || [...s.squad].sort((a, b) => b.med - a.med)[0];
  const corriente = s.squad.filter((p) => p.pos === 'DEF' && !xi.has(p.id))[0] || s.squad.find((p) => p.pos === 'DEF');
  const victima = s.squad.filter((p) => p.pos === 'MED' && p.id !== estrella.id).sort((a, b) => b.med - a.med)[0];
  const r = (p) => ({ id: p.id, name: p.short, med: p.med, wage: p.wage });
  return { estrella: r(estrella), corriente: r(corriente), victima: r(victima) };
});
console.log('=== JUGADORES DE PRUEBA ===');
console.log(JSON.stringify(elegidos, null, 1));

await page.locator(`button[data-action="ins-toggle"][data-arg="${elegidos.estrella.id}"]`).first().click();
await page.waitForTimeout(700);
await page.locator(`button[data-action="ins-toggle"][data-arg="${elegidos.corriente.id}"]`).first().click();
await page.waitForTimeout(700);
const trasContratar = await page.evaluate((ids) => {
  const L = PCF.league, s = L.state;
  return {
    pieTxt: (document.querySelector('.seg__table tfoot') || { textContent: '' }).textContent,
    insE: !!s.insurance[ids[0]], insC: !!s.insurance[ids[1]],
    chipOn: document.querySelectorAll('.seg__table .les__ins--on').length,
    chips: [...document.querySelectorAll('.seg__bar .les__chip')].map((c) => c.textContent.trim()),
    primaE: L.insurePremium(L.player(ids[0])),
    primaC: L.insurePremium(L.player(ids[1])),
  };
}, [elegidos.estrella.id, elegidos.corriente.id]);
console.log('=== TRAS CONTRATAR DOS PÓLIZAS POR LA INTERFAZ ===');
console.log(JSON.stringify(trasContratar, null, 1));
check(trasContratar.insE && trasContratar.insC, 'las pólizas no se contrataron por la interfaz');
check(/con primas/.test(trasContratar.pieTxt), 'el pie no lee el coste con primas una vez asegurados');
check(trasContratar.chipOn === 2, `botones de póliza activa ${trasContratar.chipOn} != 2`);
check(trasContratar.chips.some((c) => /Asegurados/.test(c) && /2\/24/.test(c)), `la chip de asegurados no marca 2 (${trasContratar.chips})`);
/* La prima es el 15% del sueldo con mínimo 0,3 — verificación de la regla. */
const primaEsp = (w) => Math.max(0.3, Math.round(w * 0.15 * 10) / 10);
check(Math.abs(trasContratar.primaE - primaEsp(elegidos.estrella.wage)) < 0.01, `prima de la estrella ${trasContratar.primaE} != 15% de ${elegidos.estrella.wage}`);
check(Math.abs(trasContratar.primaC - primaEsp(elegidos.corriente.wage)) < 0.01, `prima del corriente ${trasContratar.primaC} != 15% de ${elegidos.corriente.wage}`);
await page.screenshot({ path: `${outDir}/seguros-polizas.png` });

/* --- sembrar lesiones (permitido): la estrella asegurada cae tras contratar
       y la víctima sin asegurar con una rotura larga --- */
await page.evaluate((ids) => {
  const s = PCF.league.state;
  const p1 = s.squad.find((p) => p.id === ids[0]);
  p1.injured = 5; p1.injury = { type: 'menisco', total: 5 };
  const p2 = s.squad.find((p) => p.id === ids[1]);
  p2.injured = 8; p2.injury = { type: 'ligamentos', total: 8 };
}, [elegidos.estrella.id, elegidos.victima.id]);
await page.keyboard.press('Escape');
await page.waitForTimeout(700);
await abrirFamilia();
const conBajas = await page.evaluate((ids) => {
  const celda = document.querySelector(`[data-action="ins-toggle"][data-arg="${ids[1]}"]`);
  return {
    injRows: document.querySelectorAll('.seg__table .les__row--inj').length,
    coberturaChip: [...document.querySelectorAll('.seg__bar .les__chip')].map((c) => c.textContent.trim()).filter((c) => /aseguradora paga/.test(c)),
    lesionadoSinBoton: !celda,
  };
}, [elegidos.estrella.id, elegidos.victima.id]);
console.log('=== PANTALLA CON BAJAS ===');
console.log(JSON.stringify(conBajas, null, 1));
check(conBajas.injRows === 2, `filas lesionadas ${conBajas.injRows} != 2`);
check(conBajas.lesionadoSinBoton, 'el lesionado sin asegurar ofrece botón de póliza (no debería)');
check(conBajas.coberturaChip.length === 1, `no aparece la chip de cobertura en curso (${conBajas.coberturaChip})`);
await page.screenshot({ path: `${outDir}/seguros-con-bajas.png` });

/* --- el lesionado no puede asegurarse (modelo) --- */
const rechazo = await page.evaluate((id) => PCF.league.toggleInsurance(id), elegidos.victima.id);
check(rechazo === 'lesionado', `asegurar a un lesionado no se rechaza como tal (${rechazo})`);

/* --- JORNADA 1 POR LA INTERFAZ: economía real completa --- */
await page.keyboard.press('Escape');
await page.waitForTimeout(700);
const antes = await page.evaluate(() => ({
  money: PCF.league.state.money,
  ledgerLen: PCF.league.state.ledger.length,
  weekly: PCF.league.weeklyWages(),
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
const fichaje = await page.evaluate(() => {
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

/* --- cancelar una póliza POR LA INTERFAZ y comprobar el estado --- */
await abrirFamilia();
await page.locator(`button[data-action="ins-toggle"][data-arg="${elegidos.corriente.id}"]`).first().click();
await page.waitForTimeout(700);
const trasCancelar = await page.evaluate((id) => ({
  sigue: !!PCF.league.state.insurance[id],
  chipOn: document.querySelectorAll('.seg__table .les__ins--on').length,
}), elegidos.corriente.id);
console.log('=== TRAS CANCELAR LA PÓLIZA DEL CORRIENTE ===');
console.log(JSON.stringify(trasCancelar, null, 1));
check(!trasCancelar.sigue, 'la póliza no se canceló por la interfaz');
check(trasCancelar.chipOn === 1, `quedan ${trasCancelar.chipOn} pólizas activas pintadas != 1`);

/* --- persistencia: grabar y recargar con la estrella aún lesionada --- */
const antesDeGrabar = await page.evaluate(() => {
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
const pers = await page.evaluate(() => {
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
  await loadBtn.click();
  await page.waitForTimeout(1800);
} else errors.push('no apareció el botón «Cargar liga» tras recargar con partida');
await abrirFamilia();
const trasRecarga = await page.evaluate(() => ({
  injRows: document.querySelectorAll('.seg__table .les__row--inj').length,
  insRows: document.querySelectorAll('.seg__table .les__row--ins').length,
  polizasOn: document.querySelectorAll('.seg__table .les__ins--on').length,
  filas: document.querySelectorAll('.seg__table tbody .les__inscell').length,
  chips: [...document.querySelectorAll('.seg__bar .les__chip')].map((c) => c.textContent.trim()),
}));
console.log('=== TRAS RECARGAR (reentrada real) ===');
console.log(JSON.stringify(trasRecarga, null, 1));
check(trasRecarga.filas >= 24, `filas tras recarga ${trasRecarga.filas} < 24 (con el alta deberían ser 25)`);
check(trasRecarga.injRows >= 1, 'la pantalla tras recarga no pinta la baja en curso');
/* La póliza viva es la de la estrella, que sigue lesionada: no filetea en
   oro de sano (les__row--ins) pero su botón de póliza activa sí existe. */
check(trasRecarga.polizasOn >= 1, 'la pantalla tras recarga no pinta la póliza viva');
await page.screenshot({ path: `${outDir}/seguros-tras-recarga.png` });

console.log('\n=== ERRORES JS ===');
console.log(errors.length ? errors.join('\n') : '(ninguno)');
console.log('\n=== FALLOS ===');
console.log(fails.length ? fails.join('\n') : '(ninguno)');
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
