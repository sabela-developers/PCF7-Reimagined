/* Verificación end-to-end de EMPLEADOS F3.4 — scouting internacional y
   mercado extranjero real (2026-12-10): la federación de packs en juego.
     · estructura del mercado: 12 de agenda base + bolsa doméstica de 12 +
       tanda internacional de 8 (scout intl_<region>) con marcas geográficas
       verdaderas (leagueCountry extranjero, league propia, region europa en
       2000/01), topes de posición y sin solape de qids con lo doméstico;
     · DECISIÓN DURA: la red broad de F1.5 (red_eficiente) cubre SOLO el
       mercado doméstico — ni una entrada internacional se asoma sin el
       especialista, por fuerte que sea la red generalista;
     · el ojeador internacional es puesto sin crear con mercado de 3
       candidatos y contratación con coste real;
     · beat europa: revela la especie intl_europa por cuota propia
       (round(8 × fx)) y cierra la horquilla SOLO de los internacionales —
       la pareja analista combina en complementaria como en el nacional;
     · las especialidades de regiones sin ligas documentadas en la temporada
       (sudamérica/áfrica/asia en 2000/01) no revelan nada: honestidad de
       cobertura, no decoración;
     · UI del mercado con la liga de procedencia (Serie A…) y el pie de
       «sin rastrear» contando la bolsa entera;
     · fichar una estrella internacional: entra en la PLANTILLA (no en el
       filial) con coste exacto, noticia Bombazo y ficha que no rompe sin
       entrada biográfica en la base de datos;
     · despedir apaga el fx pero la estrella fichada se queda; partido sin
       roturas y persistencia tras recarga;
     · federación multi-temporada: La Liga 2024/25 trae las cuatro regiones
       en la tanda (europa/sudamérica/áfrica/asia) sumando 8.
   REPARADO 2026-12-17 (línea empleados-árbol): la cirugía del harness se
   hace sobre KNOWLEDGE, no sobre spec — desde F1.2 el árbol gobierna los
   efectos y spec solo vive como dato de migración. El nodo compat
   `legacy.<rol>.<spec>` reproduce bit a bit el efecto anterior (magnitud
   1.0, scaling legacyAttr attr.v/100): expectativas numéricas intactas.
   Uso: node tools/visual/smoke-staff-f34.mjs [url] */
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

async function arrancar(year, clubNombre) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => window.PCF && PCF.league, { timeout: 20000 });
  await page.waitForTimeout(1000);
  await page.locator('[data-lmod="manager"]').first().click();
  await page.waitForTimeout(900);
  await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
  await page.waitForTimeout(2000);
  const ypanel = page.locator('[data-ts="ypanel"]').first();
  if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
  const yr = page.locator(`[data-ts="year:${year}"]`).first();
  if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
  let club = page.locator('.ts-club', { hasText: clubNombre }).first();
  if (!(await club.count())) club = page.locator('.ts-club').first();
  await club.click();
  await page.waitForTimeout(500);
  await page.locator('[data-ts="go"]').first().click();
  await page.waitForTimeout(7000);
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1200);
}

/* flujo al despacho con Real Madrid 2000/01 */
await arrancar('2000/2001', 'Real Madrid');

/* 1) estructura del mercado: 32 entradas (12+12+8) con la tanda
   internacional bien marcada; broad anulados para medir solo al especialista */
const mercado = await page.evaluate(() => {
  const D = PCF.DATA, s = PCF.league.state;
  /* broad anulados sobre knowledge (desde F1.2 el árbol gobierna los
     efectos; vaciar knowledge equivale al neutro de antes) */
  for (const rol of ['ojeador', 'secretario']) {
    if (s.staff2[rol]) s.staff2[rol].knowledge = [];
  }
  const pool = (D.transfers || []).filter(t => t.scout);
  const intl = pool.filter(t => t.scout.indexOf('intl_') === 0);
  const domQids = new Set(pool.filter(t => t.scout.indexOf('intl_') !== 0).map(t => t.id));
  const species = {};
  for (const t of pool) species[t.scout] = (species[t.scout] || 0) + 1;
  const posCaps = {};
  for (const t of intl) posCaps[t.pos] = (posCaps[t.pos] || 0) + 1;
  return {
    total: (D.transfers || []).length,
    base: (D.transfers || []).filter(t => !t.scout).length,
    pool: pool.length,
    species,
    posCaps,
    intlGeoOk: intl.every(t => t.leagueCountry !== 'ES' && t.leagueCountry !== D.country
      && t.region === 'europa' && t.leagueTier === 'primera' && typeof t.league === 'string' && t.league.length > 2),
    sinSolape: intl.every(t => !domQids.has(t.id)),
    sinYouthId: intl.every(t => !t.youthId && t.potential == null),
    preciosOk: intl.every(t => t.price >= 280),
    ligas: [...new Set(intl.map(t => t.league))],
    visiblesSinEmpleado: PCF.league.visibleTransfers().filter(t => t.scout).length,
  };
});
check(mercado.total === 32 && mercado.base === 12 && mercado.pool === 20,
  `mercado 12+12+8: total ${mercado.total} (base ${mercado.base}, bolsa ${mercado.pool})`);
check(mercado.species.extra === 3 && mercado.species.joven === 3 && mercado.species.raro === 2
  && mercado.species.veterano === 2 && mercado.species.inferior === 2 && mercado.species.intl_europa === 8,
  `cuotas por especie 3/3/2/2/2 + intl_europa 8: ${JSON.stringify(mercado.species)}`);
check(mercado.intlGeoOk, 'los internacionales llevan país extranjero, región europa, liga propia y tier primera');
check(mercado.sinSolape, 'sin solape de qids entre la tanda internacional y el mercado doméstico');
check(mercado.sinYouthId, 'los internacionales son profesionales (sin youthId ni potencial de cantera)');
check(mercado.preciosOk, 'precios por encima del suelo de mercado');
check((mercado.posCaps.POR || 0) <= 2 && ['DEF', 'MED', 'DEL'].every(p => (mercado.posCaps[p] || 0) <= 4),
  `topes de posición en la tanda: ${JSON.stringify(mercado.posCaps)}`);
check(mercado.visiblesSinEmpleado === 0, `sin especialista la bolsa entera queda oculta: ${mercado.visiblesSinEmpleado} visibles`);
console.log('mercado:', JSON.stringify(mercado.species), '— ligas presentes:', mercado.ligas.join(' / '));

/* 2) DECISIÓN DURA: la red broad de F1.5 (red_eficiente a tope) cubre SOLO
   el mercado doméstico — ni una entrada internacional se asoma */
const broad = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const oj = s.staff2.ojeador;
  if (!oj) return { sinOjeador: true };
  oj.knowledge = [STAFFTREE.legacyMap['ojeador.coordinador']];
  oj.attrs.organizacion.v = 99; // fx red_eficiente 0.99 -> toda la bolsa doméstica
  const vis = L.visibleTransfers().filter(t => t.scout);
  const dom = vis.filter(t => t.scout.indexOf('intl_') !== 0).length;
  const intl = vis.filter(t => t.scout.indexOf('intl_') === 0).length;
  const fx = STAFF.fxOf(s.staff2).red_eficiente || 0;
  oj.knowledge = [];
  for (const a of Object.values(oj.attrs)) a.v = 0;
  return { dom, intl, fx };
});
check(broad.fx >= 0.9 && broad.dom === 12,
  `red broad a ${broad.fx}: revela las 12 domésticas (reveladas ${broad.dom})`);
check(broad.intl === 0, `red broad a tope: CERO internacionales asomados (la ventana es el especialista): ${broad.intl}`);
console.log(`broad a ${broad.fx}: domésticas ${broad.dom}/12, internacionales ${broad.intl}/8 — la red generalista es nacional`);

/* 3) contratación del ojeador internacional: coste exacto, empleado vivo,
   mercado de tres candidatos */
await page.evaluate(() => { PCF.league.state.money = 6000; });
const cands = await page.evaluate(() => PCF.league.staffMarket('oj_internacional').length);
check(cands === 3, `mercado de 3 candidatos del puesto: ${cands}`);
const firma = await page.evaluate(() => {
  const cand = PCF.league.staffMarket('oj_internacional')[0];
  return { money: PCF.league.state.money, coste: Math.round(cand.salary * 0.5 * 10) / 10, nombre: cand.name };
});
const abierto = await page.evaluate(() => {
  const antes = PCF.league.hireStaff('oj_internacional', 0);
  const s = PCF.league.state;
  const emp = s.staff2.oj_internacional;
  return {
    ok: antes, money: s.money, nombre: emp && emp.name, level: emp && emp.level,
    noticia: s.news.some(n => n.key.includes('es el nuevo {role} del club')),
  };
});
check(abierto.ok && abierto.nombre, 'ojeador internacional contratado');
check(Math.abs(firma.money - abierto.money - firma.coste) < 0.01,
  `crear el puesto cuesta la firma exacta: ${firma.money} -> ${abierto.money} (firma ${firma.coste})`);
check(abierto.noticia, 'noticia del fichaje del empleado en el diario');
console.log(`contratado ${abierto.nombre} (nivel ${abierto.level})`);

/* 4) beats: europa revela su especie por cuota propia y cierra la horquilla
   SOLO en los internacionales; las regiones sin ligas en la temporada no
   revelan nada (honestidad de cobertura) */
const beats = await page.evaluate(() => {
  const L = PCF.league, D = PCF.DATA, emp = L.state.staff2.oj_internacional;
  const pool = (D.transfers || []).filter(t => t.scout);
  const intl = pool.filter(t => t.scout === 'intl_europa');
  const extra = pool.find(t => t.scout === 'extra');
  const medir = (spec, attr, val) => {
    /* el nodo compat de la especialidad reproduce bit a bit el fx anterior:
       magnitud 1.0 escalando por legacyAttr (attr.v/100) — attr 90 = fx 0.9 */
    emp.knowledge = [STAFFTREE.legacyMap['oj_internacional.' + spec]];
    for (const a of Object.values(emp.attrs)) a.v = 0;
    emp.attrs[attr].v = val;
    const vis = L.visibleTransfers().filter(t => t.scout);
    const counts = {};
    for (const t of vis) counts[t.scout] = (counts[t.scout] || 0) + 1;
    return {
      counts,
      spreadIntl: L.scoutSpread(intl[0]),
      spreadExtra: L.scoutSpread(extra),
    };
  };
  return {
    cero: medir('europa', 'conocimiento_int', 0),
    europa: medir('europa', 'conocimiento_int', 90),
    sudamerica: medir('sudamerica', 'oportunidades', 90),
    asia: medir('asia', 'evaluacion', 90),
    nIntl: intl.length,
  };
});
check(Object.keys(beats.cero.counts).length === 0, `sin fuerza no se revela nada: ${JSON.stringify(beats.cero.counts)}`);
check(beats.europa.counts.intl_europa === 7 && Object.keys(beats.europa.counts).length === 1,
  `beat europa 0.9 revela round(8×0.9)=7 intl_europa y nada más: ${JSON.stringify(beats.europa.counts)}`);
check(beats.sudamerica.counts.intl_sudamerica === undefined && Object.keys(beats.sudamerica.counts).length === 0,
  `sudamérica no tiene ligas documentadas en 2000/01: el beat no revela nada (${JSON.stringify(beats.sudamerica.counts)})`);
check(Object.keys(beats.asia.counts).length === 0,
  `asia tampoco — honestidad de cobertura: ${JSON.stringify(beats.asia.counts)}`);
check(Math.abs(beats.europa.spreadIntl - 3.4) < 0.01 && Math.abs(beats.europa.spreadExtra - 7) < 0.01,
  `beat europa: horquilla internacional ${beats.europa.spreadIntl} / doméstica ${beats.europa.spreadExtra} (base de red 0.2)`);
console.log(`beat europa: ${beats.europa.counts.intl_europa}/8 revelados, horquilla intl ${beats.europa.spreadIntl} vs doméstica ${beats.europa.spreadExtra}`);

/* 5) combinación complementaria con la pareja analista de F1.5 también en
   territorio internacional */
const complementaria = await page.evaluate(() => {
  const L = PCF.league, D = PCF.DATA, s = L.state;
  const emp = s.staff2.oj_internacional;
  const intl = (D.transfers || []).find(t => t.scout === 'intl_europa');
  emp.knowledge = [STAFFTREE.legacyMap['oj_internacional.europa']];
  for (const a of Object.values(emp.attrs)) a.v = 0;
  emp.attrs.conocimiento_int.v = 90; // beat 0.9 con base 0.2 -> 0.92, anchura 3.4
  const soloBeat = L.scoutSpread(intl);
  const sec = s.staff2.secretario;
  const knowledgeAntes = sec ? sec.knowledge : null;
  if (sec) {
    sec.knowledge = [STAFFTREE.legacyMap['secretario.analista']];
    sec.attrs.analisis.v = 50;
  }
  const conBroad = L.scoutSpread(intl);
  if (sec) sec.knowledge = knowledgeAntes;
  return { soloBeat, conBroad, haySec: !!sec };
});
check(Math.abs(complementaria.soloBeat - 3.4) < 0.01, `beat solo: horquilla ${complementaria.soloBeat}`);
check(complementaria.haySec && Math.abs(complementaria.conBroad - 3.2) < 0.01,
  `combinación complementaria con el secretario analista: ${complementaria.soloBeat} -> ${complementaria.conBroad} (esperado 3.2)`);
console.log(`complementaria: beat solo ${complementaria.soloBeat} -> con broad ${complementaria.conBroad}`);

/* 6) UI del mercado: con el beat europa activo las entradas internacionales
   muestran su liga de procedencia y el pie cuenta lo que queda oculto */
await page.evaluate(() => {
  const emp = PCF.league.state.staff2.oj_internacional;
  emp.knowledge = [STAFFTREE.legacyMap['oj_internacional.europa']];
  for (const a of Object.values(emp.attrs)) a.v = 0;
  emp.attrs.conocimiento_int.v = 90;
});
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
await page.locator('[data-open="fichar"]:visible').first().click();
await page.waitForTimeout(900);
const uiMercado = await page.evaluate(() => {
  const sc = ['#modal', '#screen'].map(q => document.querySelector(q)).find(el => el && !el.hidden);
  const txt = sc ? sc.innerText : '';
  return {
    items: document.querySelectorAll('.item--scouted[data-scout^="intl_"]').length,
    serieA: txt.includes('Serie A'),
    pie: /jugadores sin rastrear/.test(txt),
    nPie: (txt.match(/(\d+) jugadores sin rastrear/) || [])[1],
    /* la interfaz muestra el nombre oficial completo (sin mayúsculas en el
       mercado — la línea de nombres propios 2026-12-13): comparación
       insensible a caso, mismo patrón que smoke-entrenador */
    zidane: /zidane/i.test(txt),
  };
});
check(uiMercado.items === 7, `UI: las 7 entradas internacionales visibles con la insignia: ${uiMercado.items}`);
check(uiMercado.serieA, 'UI: la liga de procedencia visible (Serie A)');
check(uiMercado.pie && Number(uiMercado.nPie) === 13, `UI: el pie cuenta los 13 que quedan ocultos (20-7): ${uiMercado.nPie}`);
check(uiMercado.zidane, 'UI: la estrella internacional visible por nombre');
await page.screenshot({ path: outDir + '/staff-f34-mercado.png' });
console.log(`UI mercado: ${uiMercado.items} internacionales visibles, liga de procedencia, pie «${uiMercado.nPie} sin rastrear»`);

/* 7) fichar a la estrella internacional. Primero la honestidad económica:
   la prima de galáctico deja a la estrella fuera del presupuesto inicial
   de fichajes — sign() la rechaza aunque haya caja (el patrón Mendieta del
   catálogo de fábrica, ahora en el mercado exterior). Después el laboratorio
   eleva el presupuesto y el fichaje entra en la PLANTILLA (no en el filial)
   con coste exacto y noticia Bombazo. */
const fichaje = await page.evaluate(() => {
  const L = PCF.league, D = PCF.DATA, s = L.state;
  const revelados = L.visibleTransfers().filter(t => t.scout === 'intl_europa');
  /* Desde el slice 15 la estrella puede no querer venir (voluntad del
     jugador, determinista por identidad+temporada): el flujo que aquí se
     mide es el del fichaje internacional ACEPTADO, así que se barre la
     tanda por media descendente contra la misma gramática que consume
     sign() y se elige la mejor estrella que dice que sí. */
  const REP = PCF.evolution && PCF.evolution.reputation;
  const seasonYear = parseInt(D.season, 10) || 2000;
  const rep = L.reputationInfo ? L.reputationInfo().rep : 60;
  const acepta = x => {
    if (!REP || typeof x.repOrigen !== 'number' || !isFinite(x.repOrigen)) return true;
    return REP.signRoll(x.id, seasonYear) < REP.signPct(rep, x.repOrigen, x.med);
  };
  const estrella = revelados.slice().sort((a, b) => b.med - a.med).find(acepta)
    || revelados.slice().sort((a, b) => b.med - a.med)[0];
  const price = L.transferPrice(estrella);
  const intentoSinPresupuesto = L.sign(estrella.id);
  const budgetInicial = s.budget;
  s.budget = 4000; // laboratorio: el punto es el flujo del fichaje, no la affordability
  const antes = { money: s.money, budget: s.budget, squad: s.squad.length, youth: (s.youthPlus || []).length };
  const ok = L.sign(estrella.id);
  return {
    ok, price, antes, nombre: estrella.name, med: estrella.med, club: estrella.club, id: estrella.id,
    intentoSinPresupuesto, budgetInicial,
    despues: {
      money: s.money, budget: s.budget, squad: s.squad.length,
      youthPlus: (s.youthPlus || []).length,
      enSquad: s.squad.some(p => p.id === 'f' + estrella.id),
      noticia: s.news.some(n => n.key.includes('Bombazo')),
      firmado: s.signed.includes(estrella.id),
    },
  };
});
check(!fichaje.intentoSinPresupuesto && fichaje.price > fichaje.budgetInicial,
  `honestidad económica: la estrella (${fichaje.price}M) supera el presupuesto inicial (${fichaje.budgetInicial}M) y el club la rechaza`);
check(fichaje.ok, `la estrella internacional se puede fichar: ${fichaje.nombre} (${fichaje.med}) del ${fichaje.club}`);
check(fichaje.despues.enSquad && fichaje.despues.squad === fichaje.antes.squad + 1,
  'la estrella entra en la PLANTILLA de primera (no en el filial)');
check(fichaje.despues.youthPlus === fichaje.antes.youth, 'el filial no recibe profesionales');
check(Math.abs(fichaje.antes.money - fichaje.despues.money - fichaje.price) < 0.01,
  `coste exacto del fichaje: ${fichaje.antes.money} -> ${fichaje.despues.money} (${fichaje.price})`);
check(fichaje.despues.noticia, 'noticia Bombazo del fichaje internacional');
console.log(`fichado: ${fichaje.nombre} (${fichaje.med}) por ${fichaje.price}M procedente del ${fichaje.club}`);

/* 8) la ficha del internacional fichado no rompe aunque no tenga entrada
   biográfica en la base de datos de la liga */
await page.keyboard.press('Escape');
await page.waitForTimeout(500);
await page.locator('[data-open="plantilla"]:visible').first().click();
await page.waitForTimeout(900);
const antesError = errors.length;
await page.locator(`#scr-body tr[data-action="open-ficha"][data-arg="f${fichaje.id}"]`).first().click().catch(() => {});
await page.waitForTimeout(900);
const fichaIntl = await page.evaluate((nombre) => {
  const sc = ['#modal', '#screen'].map(q => document.querySelector(q)).find(el => el && !el.hidden);
  const txt = sc ? sc.innerText : '';
  /* la cabecera de la ficha pinta el nombre en mayúsculas (comparación
     insensible a caso, mismo patrón que smoke-entrenador) */
  return { abierto: txt.toLowerCase().includes(String(nombre).toLowerCase()), txt: txt.slice(0, 200) };
}, fichaje.nombre.split(' ').pop());
check(fichaIntl.abierto, `la ficha del internacional abre sin romperse: ${fichaje.nombre}`);
check(errors.length === antesError, 'sin errores de página al abrir la ficha internacional');
await page.screenshot({ path: outDir + '/staff-f34-ficha.png' });

/* 9) despedir al ojeador: el fx muere (la tanda internacional se oculta) pero
   la estrella fichada permanece como activo de la plantilla */
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
await page.evaluate(() => { PCF.league.fireStaff('oj_internacional'); });
await page.waitForTimeout(400);
const apagado = await page.evaluate((fid) => {
  const L = PCF.league, s = L.state;
  return {
    vivo: !!s.staff2.oj_internacional,
    visiblesIntl: L.visibleTransfers().filter(t => t.scout && t.scout.indexOf('intl_') === 0).length,
    fx: STAFF.fxOf(s.staff2).sc_europa || 0,
    sigueEnSquad: s.squad.some(p => p.id === fid),
  };
}, 'f' + fichaje.id);
check(!apagado.vivo, 'ojeador internacional despedido');
check(apagado.fx === 0 && apagado.visiblesIntl === 0, `el fx muere con el empleado: intl visibles ${apagado.visiblesIntl}, fx ${apagado.fx}`);
check(apagado.sigueEnSquad, 'la estrella fichada permanece en plantilla tras el despido');
console.log(`despedido: tanda internacional oculta de nuevo (${apagado.visiblesIntl} visibles), la estrella se queda`);

/* 10) partido jugado sin roturas */
const partido = await page.evaluate(() => {
  const antes = PCF.league.state.results.length;
  let guard = 0;
  while (PCF.league.state.results.length < antes + 1 && guard++ < 3) PCF.league.playNext();
  return { rondas: PCF.league.state.results.length - antes };
});
check(partido.rondas === 1, `partido de liga jugado sin roturas (${partido.rondas})`);

/* 11) persistencia tras recargar */
await page.evaluate(() => { PCF.league.save(); });
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.PCF && PCF.league && PCF.league.state, { timeout: 20000 });
await page.waitForTimeout(1500);
const persist = await page.evaluate((fid) => {
  const s = PCF.league.state;
  return {
    ojVivo: !!s.staff2.oj_internacional,
    estrellaEnSquad: s.squad.some(p => p.id === fid),
    signed: s.signed.length,
    intlEnMercado: (PCF.DATA.transfers || []).filter(t => t.scout && t.scout.indexOf('intl_') === 0).length,
  };
}, 'f' + fichaje.id);
check(!persist.ojVivo, 'el ojeador despedido no resucita tras recarga');
check(persist.estrellaEnSquad, 'la estrella fichada persiste en plantilla tras recarga');
check(persist.intlEnMercado === 8, `la tanda internacional sigue en el mercado tras recarga: ${persist.intlEnMercado}`);
console.log(`persistencia: estrellaEnSquad=${persist.estrellaEnSquad} intl=${persist.intlEnMercado} firmados=${persist.signed}`);

/* 12) federación multi-temporada: La Liga 2024/25 documenta ligas de los
   cuatro bloques — la tanda internacional reparte por regiones sumando 8 */
await arrancar('2024/2025', 'Real Madrid');
const fed = await page.evaluate(() => {
  const D = PCF.DATA;
  const intl = (D.transfers || []).filter(t => t.scout && t.scout.indexOf('intl_') === 0);
  const species = {};
  const regiones = {};
  for (const t of intl) {
    species[t.scout] = (species[t.scout] || 0) + 1;
    regiones[t.region] = (regiones[t.region] || 0) + 1;
  }
  return {
    total: intl.length,
    species,
    regiones,
    ligas: [...new Set(intl.map(t => t.league))].length,
    paises: [...new Set(intl.map(t => t.leagueCountry))],
  };
});
check(fed.total === 8, `2024/25: la tanda internacional suma 8: ${fed.total}`);
check((fed.regiones.sudamerica || 0) >= 1 && (fed.regiones.europa || 0) >= 3,
  `2024/25: sudamérica y europa presentes en la tanda: ${JSON.stringify(fed.regiones)}`);
check(fed.ligas >= 4, `2024/25: diversidad de ligas de origen: ${fed.ligas} ligas (${fed.paises.join(',')})`);
console.log(`2024/25: regiones ${JSON.stringify(fed.regiones)} — ${fed.ligas} ligas de origen`);

await browser.close();
console.log('\n--- smoke-staff-f34 ---');
if (errors.length) console.log('ERRORES de página:\n' + errors.join('\n'));
if (fails.length) { console.log('FALLOS:\n- ' + fails.join('\n- ')); process.exit(1); }
console.log(errors.length ? 'OK con errores de página (arriba)' : 'OK — scouting internacional F3.4 verificado end-to-end');
