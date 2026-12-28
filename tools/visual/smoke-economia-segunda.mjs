/* smoke-economia-segunda.mjs — e2e del SLICE 7 de ENTRE-TEMPORADAS:
   economía degradada en Segunda. Antes toda la economía escalaba por la
   fuerza del club y era ciega a la división: un grande descendido cobraba
   la misma televisión, la misma bolsa de fichajes y llenaba igual la
   grada. Ahora el payload es la verdad de la temporada: en Segunda la TV
   cae a ×0.25, el presupuesto a ×0.5 y la demanda de taquilla a ×0.65 —
   mientras el aforo NO encoge (el estadio es físico) y las nóminas NO
   bajan (esa presión es la honestidad del descenso).

   Verifica:
   A) CONTROL EN PRIMERA (no-regresión): campeón forzado, la T+1 en la
      élite conserva la economía de siempre — tvIncome intacto por la
      fórmula de fuerza, gateDemand 1, presupuesto base × mérito 1.5.
   B) DESCENSO: el Madrid farolillo juega T+1 en Segunda —
      · payload.economy.tvIncome exactamente ×0.25 de la fórmula (24→6)
      · startBudget exactamente la mitad del base (832→416, mérito 1.0
        de farolillo) y la noticia del presupuesto anuncia la cifra
        degradada
      · stadiumCapacity bit a bit intacto — el estadio no encoge
      · gateDemand 0.65 en payload y en D, y gateEstimate mide la demanda
        degradada exacta (misma entrada, asistencia ×0.65)
      · el flujo de caja real lo refleja: los derechos de TV del ledger
        son la cifra degradada y la taquilla de un partido en casa
        también cae frente a la de Primera
      · las nóminas NO se degradan: la masa salarial semanal se mantiene
        en la misma magnitud (la presión honesta: ingresos a la cuarta
        parte, estructura intacta)
   C) ASCENSO DE VUELTA: campeón de Segunda, la T+2 restaura la economía
      de la élite — tvIncome completo, gateDemand 1 y presupuesto base
      ×1.5 de campeón. La degradación no es pegajosa.

   Las tablas se fuerzan con evaluate (la misma gramática que el harness
   de ascensos). Sale con código 1 si hay errores. Uso:
     node tools/visual/smoke-economia-segunda.mjs [url] */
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

/* expectativas deterministas para el Madrid 2000/01 (fuerza 79) */
const FUERZA = 79;
const TV_PRIMERA = Math.round(8 + FUERZA * 0.2);                                  // 24
const TV_SEGUNDA = Math.max(1, Math.round((8 + FUERZA * 0.2) * 0.25));              // 6
const BUDGET_BASE = Math.round(200 + FUERZA * 8);                                   // 832
const BUDGET_SEGUNDA = Math.round(BUDGET_BASE * 0.5);                               // 416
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

/* ---------- utilidades de flujo (misma gramática que ascensos) ---------- */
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
async function forzarTabla(posUser, farolillos) {
  return page.evaluate(({ posUser, farolillos }) => {
    const L = PCF.league;
    const D = PCF.DATA;
    const ids = D.teams.map((t) => t.id);
    const user = D.userTeam;
    const resto = ids.filter((id) => id !== user && !farolillos.includes(id));
    let pts = 90;
    ids.forEach((id) => { L.state.table[id].pts = 50; });
    L.state.table[user].pts = posUser === 1 ? 99 : 3;
    resto.forEach((id) => { L.state.table[id].pts = pts--; });
    farolillos.forEach((id, i) => { L.state.table[id].pts = i; });
    return L.standings().map((r) => r.team.id);
  }, { posUser, farolillos });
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

/* auditoría económica: payload + D + medición determinista de la demanda
   con las entradas de fábrica (sin partidos jugados, posición neutra 8,
   precio base — la comparación entre divisiones es exacta) */
function auditoriaEconomica() {
  return page.evaluate(() => {
    const D = PCF.DATA, L = PCF.league;
    const payload = JSON.parse(localStorage.getItem('pcf7-boot') || '{}') || {};
    const eco = payload.economy || {};
    /* demanda en las entradas de fábrica: sin resultados la posición es
       la neutra 8, sin obras el appeal es 0, precio base 3500 → el
       priceFactor es exactamente 1 y la asistencia es capacidad·demanda */
    const g = L.gateEstimate(3500, 1);
    return {
      season: D.season,
      div: D.div || 1,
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
      /* consistencia de la noticia del presupuesto: la cifra anunciada es
         la del payload escalada por la época monetaria, computada con la
         misma fórmula del juego (euros/pesetas según personalización) */
      budgetNews: (() => {
        const news = L.state.news.find((n) => (n.key || '').includes('presupuesto de'));
        if (!news || !news.params) return { found: false };
        const eu = !!(window.PCF && PCF.mgr && PCF.mgr.get('euros'));
        const k = PCF.moneyEraK();
        const n = news.params.n;
        if (eu) {
          return { found: true, consistent: n === Math.round(D.startBudget * k / 166.386 * 10) / 10, raw: n };
        }
        const digits = String(n).replace(/[^\d]/g, '');
        return { found: true, consistent: parseInt(digits, 10) === Math.round(D.startBudget * k), raw: n };
      })(),
      tvLedger: L.state.ledger.filter((e) => (e.key || '').includes('televisión')).slice(0, 3).map((e) => e.amount),
      taquillaLedger: L.state.ledger.filter((e) => (e.key || '').includes('Taquilla')).slice(0, 2).map((e) => e.amount),
    };
  });
}

/* ================= A) CONTROL EN PRIMERA — no-regresión ================= */
await arranqueCarrera('2000/2001', /madrid/i);
const ecoT1 = await auditoriaEconomica();
if (ecoT1.payloadEco.tvIncome === TV_PRIMERA) ok('T1 Primera: tvIncome por la fórmula de fuerza (' + TV_PRIMERA + ')');
else fail('T1 tvIncome inesperado: ' + ecoT1.payloadEco.tvIncome + ' vs ' + TV_PRIMERA);
if (ecoT1.payloadEco.gateDemand === 1) ok('T1 Primera: gateDemand 1 en el payload');
else fail('T1 gateDemand en payload: ' + ecoT1.payloadEco.gateDemand);
if (ecoT1.gate.attendance === Math.round(CAPACIDAD * 0.8)) ok('T1 demanda de fábrica exacta: ' + ecoT1.gate.attendance + ' espectadores al precio base');
else fail('T1 demanda inesperada: ' + ecoT1.gate.attendance + ' vs ' + Math.round(CAPACIDAD * 0.8));
const nominaT1 = ecoT1.weeklyWages;

const simA = await simularTemporada();
if (!simA.over) { fail('la temporada A no terminó'); await browser.close(); process.exit(1); }
const farolillosA = await page.evaluate(() => {
  const ids = PCF.DATA.teams.map((t) => t.id).filter((id) => id !== PCF.DATA.userTeam);
  return ids.slice(-3);
});
await forzarTabla(1, farolillosA);
if (!await hacerTransicion()) { fail('no apareció next-season en A'); await browser.close(); process.exit(1); }
const ctrl = await auditoriaEconomica();
if (ctrl.div !== 1) { fail('el control no quedó en Primera: div ' + ctrl.div); await browser.close(); process.exit(1); }
if (ctrl.payloadEco.tvIncome === TV_PRIMERA) ok('CONTROL no-regresión: en Primera la TV sigue intacta (' + ctrl.payloadEco.tvIncome + ')');
else fail('CONTROL tvIncome degradado en Primera: ' + ctrl.payloadEco.tvIncome + ' vs ' + TV_PRIMERA);
if (ctrl.payloadEco.gateDemand === 1 && ctrl.d.gateDemand === 1) ok('CONTROL: gateDemand 1 en payload y en D');
else fail('CONTROL gateDemand incorrecto: ' + JSON.stringify({ payload: ctrl.payloadEco.gateDemand, d: ctrl.d.gateDemand }));
if (ctrl.payloadEco.startBudget === Math.round(BUDGET_BASE * 1.5)) ok('CONTROL: presupuesto de campeón de siempre (base×1.5 = ' + Math.round(BUDGET_BASE * 1.5) + ')');
else fail('CONTROL presupuesto inesperado: ' + ctrl.payloadEco.startBudget + ' vs ' + Math.round(BUDGET_BASE * 1.5));
if (ctrl.payloadEco.stadiumCapacity === CAPACIDAD && ctrl.stateCapacity === CAPACIDAD) ok('CONTROL: capacidad intacta (' + CAPACIDAD + ')');
else fail('CONTROL capacidad inesperada: ' + JSON.stringify({ payload: ctrl.payloadEco.stadiumCapacity, state: ctrl.stateCapacity }));

/* ================= B) DESCENSO — la economía se degrada en Segunda ================= */
await page.evaluate(() => localStorage.clear());
await arranqueCarrera('2000/2001', /madrid/i);
const antesB = await auditoriaEconomica();
const gatePrimera = antesB.gate;
const simB = await simularTemporada();
if (!simB.over) { fail('la temporada B no terminó'); await browser.close(); process.exit(1); }
ok('temporada B simulada: ' + simB.ev + ' eventos');
const victimasB = await page.evaluate(() => {
  const ids = PCF.DATA.teams.map((t) => t.id).filter((id) => id !== PCF.DATA.userTeam);
  return ids.slice(-2);
});
await forzarTabla(20, victimasB);
if (!await hacerTransicion()) { fail('no apareció next-season en B'); await browser.close(); process.exit(1); }
const b = await auditoriaEconomica();
if (b.div !== 2) { fail('el usuario no bajó: div ' + b.div); await browser.close(); process.exit(1); }
ok('el Madrid juega T+1 en Segunda (div 2)');

/* televisión: exactamente ×0.25 de la fórmula */
if (b.payloadEco.tvIncome === TV_SEGUNDA) ok('TV degradada exacta: ' + TV_PRIMERA + ' → ' + b.payloadEco.tvIncome + ' (×0.25)');
else fail('TV en Segunda inesperada: ' + b.payloadEco.tvIncome + ' vs ' + TV_SEGUNDA);
if (b.d.tvIncome === TV_SEGUNDA) ok('la TV degradada está inyectada en D (la consume playLiga)');
else fail('D.tvIncome no degradado: ' + b.d.tvIncome);

/* presupuesto: exactamente la mitad del base (mérito 1.0 de farolillo) */
if (b.payloadEco.startBudget === BUDGET_SEGUNDA) ok('presupuesto degradado exacto: ' + BUDGET_BASE + ' → ' + b.payloadEco.startBudget + ' (×0.5, mérito 1.0)');
else fail('presupuesto en Segunda inesperado: ' + b.payloadEco.startBudget + ' vs ' + BUDGET_SEGUNDA);
if (b.budgetNews && b.budgetNews.found && b.budgetNews.consistent) {
  ok('la noticia del presupuesto anuncia la cifra degradada (' + b.budgetNews.raw + ') — el número habla solo');
} else fail('noticia de presupuesto ausente o inconsistente con la bolsa degradada: ' + JSON.stringify(b.budgetNews));

/* aforo: NO encoge — invariancia física exacta */
if (b.payloadEco.stadiumCapacity === CAPACIDAD && b.stateCapacity === CAPACIDAD) {
  ok('INVARIANTE FÍSICA: el aforo no encoge en Segunda (' + b.stateCapacity + ' plazas, bit a bit)');
} else fail('el aforo cambió en Segunda: ' + JSON.stringify({ payload: b.payloadEco.stadiumCapacity, state: b.stateCapacity }) + ' vs ' + CAPACIDAD);

/* demanda de taquilla: ×0.65 exacto con las mismas entradas */
if (b.payloadEco.gateDemand === 0.65 && b.d.gateDemand === 0.65) ok('gateDemand 0.65 en payload y en D');
else fail('gateDemand incorrecto: ' + JSON.stringify({ payload: b.payloadEco.gateDemand, d: b.d.gateDemand }));
const esperadaSegunda = Math.round(CAPACIDAD * 0.8 * 0.65);
if (b.gate.attendance === esperadaSegunda) {
  ok('demanda degradada exacta: ' + gatePrimera.attendance + ' → ' + b.gate.attendance + ' espectadores al mismo precio (×0.65)');
} else fail('demanda en Segunda inesperada: ' + b.gate.attendance + ' vs ' + esperadaSegunda);
if (Math.abs(b.gate.attendance / gatePrimera.attendance - 0.65) < 0.01) ok('la ratio de asistencia Primera/Segunda es exactamente 0.65');
else fail('ratio de asistencia: ' + (b.gate.attendance / gatePrimera.attendance).toFixed(3));

/* nóminas: NO se degradan — la presión honesta del descenso */
const ratioNomina = b.weeklyWages / nominaT1;
if (ratioNomina > 0.75 && ratioNomina < 1.35) {
  ok('las nóminas NO se degradan: ' + nominaT1 + ' → ' + b.weeklyWages + ' M/jornada (ratio ' + ratioNomina.toFixed(2) + ', la estructura pesa igual)');
} else fail('la masa salarial se movió fuera de banda: ' + ratioNomina.toFixed(2));

/* flujo de caja real en Segunda: jugar jornadas y mirar el ledger */
const flujo = await page.evaluate(() => {
  const L = PCF.league;
  /* El ledger sobrevive al cambio de temporada (unshift sobre el mismo
     array): filtrar solo los asientos creados por estos playNext, por
     identidad de objeto contra la foto previa. */
  const prev = new Set(L.state.ledger);
  let n = 0;
  for (let i = 0; i < 10 && !L.over; i++) {
    const b = L.board && L.board();
    if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
    L.playNext(); n++;
  }
  const nuevos = L.state.ledger.filter((e) => !prev.has(e));
  /* el contrafactual honesto: qué cobraría la MISMA grada (mismo ánimo,
     misma posición, mismo atractivo) con demanda de Primera — el fans-
     multiplier queda dentro de las dos cuentas y se cancela en la razón */
  const gEst = L.gateEstimate().income;
  const gd0 = PCF.DATA.gateDemand;
  PCF.DATA.gateDemand = 1;
  const gEstGD1 = L.gateEstimate().income;
  PCF.DATA.gateDemand = gd0;
  return {
    n,
    fans: L.pressFans ? L.pressFans() : null,
    gd: PCF.DATA.gateDemand,
    gEst, gEstGD1,
    tv: nuevos.filter((e) => (e.key || '').includes('televisión')).map((e) => e.amount),
    /* solo taquillas de LIGA (tag 'J{n}'): la copa apila un factor ×1.1
       sobre la demanda y contaminaría la comparación entre divisiones */
    taq: nuevos.filter((e) => (e.key || '').includes('Taquilla') && e.params && e.params.tag && String(e.params.tag.key || '').indexOf('J') === 0).map((e) => e.amount),
  };
});
if (flujo.tv.length >= 2 && flujo.tv.every((a) => a === TV_SEGUNDA)) {
  ok('el flujo real cobra la TV degradada: ' + flujo.tv.length + ' jornadas a ' + TV_SEGUNDA + ' M (no a ' + TV_PRIMERA + ')');
} else fail('derechos de TV del ledger incorrectos: ' + JSON.stringify(flujo.tv));
if (flujo.taq.length >= 1) {
  const taqPrimeraRef = Math.round(Math.round(CAPACIDAD * 0.8) * 3500 / 1e6);
  /* la caída se mide contra el contrafactual de Primera a ánimo idéntico:
     gateDemand 0.65 mueve el ingreso a ~0.65× — un equipo que gana reanima
     la grada (pressFans hasta 1.28) y puede igualar la cifra nominal de
     Primera; lo contractual es quedar por debajo de lo que ESA misma
     grada pagaría con demanda 1 */
  if (flujo.taq[0] < flujo.gEstGD1 - 2) {
    ok('la taquilla real en casa también cae: ' + flujo.taq[0] + ' M — el contrafactual de Primera a igual ánimo (' + flujo.fans + ') sería ' + Math.round(flujo.gEstGD1) + ' M (ref nominal ~' + taqPrimeraRef + ' M)');
  } else fail('la taquilla real no cae en Segunda: ' + flujo.taq[0] + ' vs contrafactual ' + Math.round(flujo.gEstGD1) + ' y ref ' + taqPrimeraRef + ' (fans ' + flujo.fans + ', gateDemand ' + flujo.gd + ', taqs ' + JSON.stringify(flujo.taq) + ')');
} else fail('no hubo ningún partido en casa en ' + flujo.n + ' eventos — no se pudo medir la taquilla real');
await page.screenshot({ path: outDir + '/economia-segunda.png' });

/* ================= C) ASCENSO DE VUELTA — la degradación no es pegajosa ================= */
const simC = await simularTemporada();
if (!simC.over) { fail('la temporada en Segunda no terminó'); await browser.close(); process.exit(1); }
await page.evaluate(() => {
  const L = PCF.league;
  const D = PCF.DATA;
  const ids = D.teams.map((t) => t.id);
  let pts = 90;
  ids.forEach((id) => { L.state.table[id].pts = pts--; });
  L.state.table[D.userTeam].pts = 99;
});
if (!await hacerTransicion()) { fail('no apareció next-season tras Segunda'); await browser.close(); process.exit(1); }
const c = await auditoriaEconomica();
if (c.div !== 1) { fail('el ascenso no devolvió a Primera: div ' + c.div); await browser.close(); process.exit(1); }
ok('campeón de Segunda: la T+2 vuelve a la élite');
if (c.payloadEco.tvIncome === TV_PRIMERA) ok('la TV se restaura completa al ascender (' + c.payloadEco.tvIncome + ')');
else fail('TV restaurada incorrecta: ' + c.payloadEco.tvIncome + ' vs ' + TV_PRIMERA);
if (c.payloadEco.gateDemand === 1 && c.d.gateDemand === 1) ok('la demanda se restaura: gateDemand 1 en payload y D — la degradación no es pegajosa');
else fail('gateDemand tras ascender: ' + JSON.stringify({ payload: c.payloadEco.gateDemand, d: c.d.gateDemand }));
if (c.payloadEco.startBudget === Math.round(BUDGET_BASE * 1.5)) {
  ok('el presupuesto de vuelta es el de la élite con mérito de campeón (' + Math.round(BUDGET_BASE * 1.5) + ' = base×1.5)');
} else fail('presupuesto tras ascender inesperado: ' + c.payloadEco.startBudget + ' vs ' + Math.round(BUDGET_BASE * 1.5));
if (c.gate.attendance === Math.round(CAPACIDAD * 0.8)) ok('la grada vuelve a llenarse como antes: ' + c.gate.attendance + ' espectadores al precio base');
else fail('demanda restaurada inesperada: ' + c.gate.attendance + ' vs ' + Math.round(CAPACIDAD * 0.8));

/* ---------- resumen ---------- */
console.log('');
console.log('== RESULTADO: ' + oks.length + ' PASS, ' + fails.length + ' FAIL, ' + errors.length + ' errores JS ==');
if (fails.length) console.log('FALLOS:\n - ' + fails.join('\n - '));
if (errors.length) console.log('ERRORES JS:\n - ' + errors.slice(0, 8).join('\n - '));
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
