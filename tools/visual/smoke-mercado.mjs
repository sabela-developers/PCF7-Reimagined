/* Verificación end-to-end del BALANCE DEL MERCADO (ladrillo 2026-12-09,
   tarde V): la curva de precios rescaldada a la escala interna del motor
   (intercepto de fábrica -380, prima de galáctico 90+, suelo 280).
   Prueba por el CAMINO REAL, dos arranques independientes:
   · Real Madrid 2000/01: catálogo abierto (las 12 fichas en banda 635-790
     vs presupuesto 832) — abrir Fichar, contar habilitadas contra el
     estado, FICHAR de verdad por la interfaz y comprobar la economía
     exacta (presupuesto y caja bajan el precio justo, asiento en ledger,
     bombazo en el diario, contrato propio del fichaje, botón a «Fichado»
     y control negativo: el resto del catálogo se cierra al gastarse la
     bolsa), persistencia tras recarga con reentrada real por «Cargar
     liga».
   · C.D. Numancia 2000/01 (contexto limpio): la horquilla del club pobre
     — al menos 1 ficha asequible (Morientes ~580 < 616) y la mayoría del
     catálogo fuera de alcance en el arranque, contado en vivo contra el
     estado. Es la prueba de que el mercado no se murió para los humildes
     ni se regaló para los ricos.
   OJO: el selector de temporada de teamsel es un panel plegable: hay que
   pulsar [data-ts="ypanel"] antes de elegir año. El overlay .pb-busy de
   packboot puede sobrevivir unos instantes al arranque: esperar a que
   desaparezca. Los clubes van aliaseados ('Real Madridejos', 'Numanlia')
   — se elige por prefijo estable ('Real Mad', 'Numa').
   Uso: node tools/visual/smoke-mercado.mjs [url] */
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
const errors = [];
const fails = [];
const check = (cond, msg) => { if (!cond) fails.push(msg); };

async function nuevoContexto() {
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 180)); });
  return { ctx, page };
}

/* Flujo real hasta el despacho: launcher → manager → setup → teamsel
   (panel de temporada plegable) → club por prefijo → SEGUIR → boot. */
async function arrancar(page, clubPrefix) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => window.PCF && PCF.league, { timeout: 20000 });
  await page.waitForTimeout(1000);
  await page.locator('[data-lmod="manager"]').first().click();
  await page.waitForTimeout(900);
  await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
  await page.waitForTimeout(2000);
  const ypanel = page.locator('[data-ts="ypanel"]').first();
  if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
  const yr = page.locator('[data-ts="year:2000/2001"]').first();
  if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
  else errors.push('no existe el botón de temporada 2000/2001');
  const club = page.locator('.ts-club', { hasText: clubPrefix }).first();
  check(await club.count() > 0, `no aparece el club «${clubPrefix}» en la rejilla`);
  await club.click();
  await page.waitForTimeout(500);
  await page.locator('[data-ts="go"]').first().click();
  await page.waitForTimeout(7000);
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  await page.waitForFunction(() => !document.querySelector('.pb-busy'), { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1200);
}

async function abrirFichar(page) {
  for (let intento = 0; intento < 3; intento++) {
    try {
      await page.locator('.row[data-open="fichar"]:visible').first().click({ timeout: 6000 });
    } catch (e) { await page.waitForTimeout(700); continue; }
    await page.waitForTimeout(800);
    const ok = await page.evaluate(() => {
      const md = document.querySelector('#modal');
      return md && !md.hidden && md.querySelector('[data-action="sign"]');
    });
    if (ok) return;
  }
  throw new Error('no se pudo abrir el modal de fichar');
}

/* Cuentas cruzadas estado/DOM del mercado: asequibles y cerradas. */
const cuentasMercado = () => {
  const s = PCF.league.state;
  const trs = PCF.DATA.transfers || [];
  const fich = trs.filter((t) => s.signed.includes(t.id));
  const viable = (t) => !s.signed.includes(t.id) && t.price <= s.budget && t.price <= s.money;
  return {
    total: trs.length,
    precios: trs.map((t) => t.price),
    min: Math.min(...trs.map((t) => t.price)),
    max: Math.max(...trs.map((t) => t.price)),
    budget: s.budget, money: s.money,
    asequibles: trs.filter(viable).length,
    cerradas: trs.filter((t) => !viable(t) && !s.signed.includes(t.id)).length,
    firmadas: fich.length,
    domItems: document.querySelectorAll('#modal [data-action="sign"]').length,
    domHabilitados: document.querySelectorAll('#modal [data-action="sign"]:not([disabled])').length,
    domCerrados: document.querySelectorAll('#modal [data-action="sign"][disabled]').length,
  };
};

/* ============ ARRANQUE 1: REAL MADRID — CATÁLOGO ABIERTO Y FICHAJE REAL ============ */
{
  const { ctx, page } = await nuevoContexto();
  await arrancar(page, 'Real Mad');

  const boot = await page.evaluate(() => ({
    booted: PCF.packboot.booted(), season: PCF.DATA.season,
    budget: PCF.league.state.budget, money: PCF.league.state.money,
    total: (PCF.DATA.transfers || []).length,
  }));
  console.log('=== ARRANQUE MADRID 2000/01 ===');
  console.log(JSON.stringify(boot, null, 1));
  check(boot.booted, 'packboot no arrancó');
  check(boot.season === '2000/2001', `temporada inesperada: ${boot.season}`);
  check(boot.total === 12, `mercado con ${boot.total} fichas != 12`);

  /* --- estado del mercado antes de abrir: banda de fábrica y catálogo abierto --- */
  const pre = await page.evaluate(cuentasMercado);
  console.log('=== MERCADO EN ESTADO (MADRID) ===');
  console.log(JSON.stringify(pre, null, 1));
  check(pre.min >= 400 && pre.min <= 700, `precio mínimo fuera de la banda de fábrica: ${pre.min}`);
  check(pre.max >= 700 && pre.max <= 1100, `precio máximo fuera de la banda de fábrica: ${pre.max}`);
  check(pre.asequibles >= 6, `solo ${pre.asequibles} fichas asequibles para el Madrid — el mercado sigue muerto`);
  check(pre.cerradas + pre.asequibles === pre.total, 'las cuentas de viables no suman el catálogo');

  /* --- abrir Fichar por la interfaz: el DOM refleja el estado --- */
  await abrirFichar(page);
  const dom = await page.evaluate(cuentasMercado);
  console.log('=== MODAL FICHAR (MADRID) ===');
  console.log(JSON.stringify(dom, null, 1));
  check(dom.domItems === 12, `el modal pinta ${dom.domItems} fichas != 12`);
  check(dom.domHabilitados === dom.asequibles, `habilitadas en DOM ${dom.domHabilitados} != asequibles en estado ${dom.asequibles}`);
  check(dom.domCerrados === dom.cerradas + dom.firmadas, `cerradas en DOM ${dom.domCerrados} != cerradas+firmadas en estado`);
  await page.screenshot({ path: outDir + '/mercado-madrid-antes.png' });

  /* --- FICHAJE REAL por la interfaz: el primer botón habilitado --- */
  const objetivo = await page.evaluate(() => {
    const btn = document.querySelector('#modal [data-action="sign"]:not([disabled])');
    if (!btn) return null;
    const t = PCF.DATA.transfers.find((x) => x.id === btn.dataset.arg);
    const s = PCF.league.state;
    return t ? { id: t.id, name: t.name, price: t.price, med: t.med, budget: s.budget, money: s.money, plantilla: s.squad.length } : null;
  });
  console.log('=== OBJETIVO DE FICHAJE ===');
  console.log(JSON.stringify(objetivo, null, 1));
  check(objetivo, 'no hay ningún botón habilitado en el mercado del Madrid');
  await page.locator(`#modal [data-action="sign"][data-arg="${objetivo.id}"]`).first().click();
  await page.waitForTimeout(1100);

  const tras = await page.evaluate((id) => {
    const L = PCF.league, s = L.state;
    const t = PCF.DATA.transfers.find((x) => x.id === id);
    const nuevo = s.squad.find((p) => p.id === 'f' + id);
    const asiento = s.ledger.find((l) => l.key === 'Fichaje de {name}' && l.params && l.params.name === t.name);
    const bombazo = s.news.find((n) => n.key && n.key.includes('Bombazo'));
    const btn = document.querySelector(`#modal [data-action="sign"][data-arg="${id}"]`);
    const viable = (x) => !s.signed.includes(x.id) && x.price <= s.budget && x.price <= s.money;
    return {
      firmado: s.signed.includes(id),
      enPlantilla: !!nuevo, wage: nuevo ? nuevo.wage : null, medNuevo: nuevo ? nuevo.med : null,
      budget: s.budget, money: s.money,
      asiento: asiento ? asiento.amount : null,
      bombazo: !!bombazo,
      btnTxt: btn ? btn.textContent.trim() : '', btnOff: btn ? btn.disabled : null,
      cerradasEstado: PCF.DATA.transfers.filter((x) => !viable(x) && !s.signed.includes(x.id)).length + s.signed.length,
      cerradasDom: document.querySelectorAll('#modal [data-action="sign"][disabled]').length,
      habilitadosDom: document.querySelectorAll('#modal [data-action="sign"]:not([disabled])').length,
      asequiblesEstado: PCF.DATA.transfers.filter(viable).length,
    };
  }, objetivo.id);
  console.log('=== TRAS FICHAR POR LA INTERFAZ ===');
  console.log(JSON.stringify(tras, null, 1));
  check(tras.firmado, 'el fichaje no quedó registrado en signed');
  check(tras.enPlantilla, 'el fichaje no entró en la plantilla');
  check(typeof tras.wage === 'number' && tras.wage >= 0.3, `el fichaje no trae contrato propio (${tras.wage})`);
  check(Math.abs(tras.budget - (objetivo.budget - objetivo.price)) < 0.01, `el presupuesto no bajó exactamente el precio (${objetivo.budget} → ${tras.budget}, precio ${objetivo.price})`);
  check(Math.abs(tras.money - (objetivo.money - objetivo.price)) < 0.01, `la caja no bajó exactamente el precio (${objetivo.money} → ${tras.money})`);
  check(tras.asiento === -objetivo.price, `el asiento del ledger no es -precio (${tras.asiento})`);
  check(tras.bombazo, 'no se publicó el bombazo en el diario');
  check(tras.btnOff === true && /fichado/i.test(tras.btnTxt), `el botón no pasó a «Fichado» deshabilitado («${tras.btnTxt}»)`);
  /* control negativo fino: la bolsa del Madrid queda por debajo de todo el
     catálogo tras el fichaje estrella — el resto se cierra en vivo. */
  check(tras.habilitadosDom === tras.asequiblesEstado, `habilitadas en DOM ${tras.habilitadosDom} != asequibles en estado ${tras.asequiblesEstado} tras el fichaje`);
  check(tras.cerradasDom === tras.cerradasEstado, `cerradas en DOM ${tras.cerradasDom} != cerradas en estado ${tras.cerradasEstado} tras el fichaje`);
  check(tras.cerradasEstado >= 10, `el catálogo no se cerró tras gastarse la bolsa (${tras.cerradasEstado} cerradas de 12)`);
  await page.screenshot({ path: outDir + '/mercado-madrid-fichado.png' });

  /* --- persistencia: grabar, recargar y reentrar por «Cargar liga» --- */
  const antesDeGrabar = await page.evaluate(() => {
    PCF.league.save();
    const s = PCF.league.state;
    return { signed: [...s.signed].sort(), budget: s.budget, money: s.money, plantilla: s.squad.length };
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.PCF && PCF.league && PCF.league.state, { timeout: 20000 });
  await page.waitForTimeout(1500);
  await page.locator('[data-lmod="manager"]').first().click();
  await page.waitForTimeout(900);
  const loadBtn = page.locator('[data-ps="load"]').first();
  if (await loadBtn.count()) {
    await loadBtn.click();
    await page.waitForTimeout(1800);
  } else errors.push('no apareció el botón «Cargar liga» tras recargar con partida');
  const pers = await page.evaluate((id) => {
    const s = PCF.league.state;
    return {
      signed: [...s.signed].sort(), budget: s.budget, money: s.money,
      plantilla: s.squad.length, enPlantilla: !!s.squad.find((p) => p.id === 'f' + id),
    };
  }, objetivo.id);
  console.log('=== PERSISTENCIA ===');
  console.log(JSON.stringify({ antes: antesDeGrabar, despues: pers }, null, 1));
  check(JSON.stringify(pers.signed) === JSON.stringify(antesDeGrabar.signed), 'la lista de fichados no sobrevivió a la recarga');
  check(pers.budget === antesDeGrabar.budget && pers.money === antesDeGrabar.money, 'la economía cambió tras la recarga');
  check(pers.plantilla === antesDeGrabar.plantilla && pers.enPlantilla, 'el fichaje no sigue en la plantilla tras la recarga');
  await abrirFichar(page);
  const persDom = await page.evaluate((id) => {
    const btn = document.querySelector(`#modal [data-action="sign"][data-arg="${id}"]`);
    return { txt: btn ? btn.textContent.trim() : '', off: btn ? btn.disabled : null };
  }, objetivo.id);
  check(persDom.off === true && /fichado/i.test(persDom.txt), 'el botón «Fichado» no sobrevive a la reentrada');
  await page.screenshot({ path: outDir + '/mercado-madrid-recargado.png' });
  await ctx.close();
}

/* ============ ARRANQUE 2: NUMANCIA — HORQUILLA DEL CLUB POBRE ============ */
{
  const { ctx, page } = await nuevoContexto();
  await arrancar(page, 'Numa');
  const poor = await page.evaluate(cuentasMercado);
  console.log('=== MERCADO EN ESTADO (NUMANCIA) ===');
  console.log(JSON.stringify(poor, null, 1));
  check(poor.budget < 700, `el Numancia no es pobre en este pack (budget ${poor.budget}) — el control de horquilla no prueba nada`);
  check(poor.asequibles >= 1, `el Numancia no tiene NINGUNA ficha asequible — el mercado sigue muerto para los humildes`);
  check(poor.cerradas >= 4, `el Numancia tiene demasiado catálogo abierto (${poor.cerradas} cerradas de ${poor.total}) — las estrellas no pesan`);
  await abrirFichar(page);
  const poorDom = await page.evaluate(cuentasMercado);
  console.log('=== MODAL FICHAR (NUMANCIA) ===');
  console.log(JSON.stringify(poorDom, null, 1));
  check(poorDom.domHabilitados === poorDom.asequibles, `habilitadas en DOM ${poorDom.domHabilitados} != asequibles en estado ${poorDom.asequibles}`);
  check(poorDom.domCerrados === poorDom.cerradas, `cerradas en DOM ${poorDom.domCerrados} != cerradas en estado ${poorDom.cerradas}`);
  await page.screenshot({ path: outDir + '/mercado-numancia.png' });
  await ctx.close();
}

await browser.close();
console.log('\n=== RESUMEN ===');
console.log(`errores JS: ${errors.length}`);
errors.slice(0, 12).forEach((e) => console.log('  -', e));
console.log(`fallos: ${fails.length}`);
fails.forEach((f) => console.log('  -', f));
if (errors.length || fails.length) process.exit(1);
console.log('SMOKE-MERCADO VERDE');
