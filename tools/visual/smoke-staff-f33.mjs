/* Verificación end-to-end de EMPLEADOS F3.3 — scouting nacional (2026-12-10):
   la pieza mínima jugable de la gramática de cobertura regional.
     · estructura del mercado: 12 de agenda base + bolsa de ojeo de 12 con
       cuotas por especie (extra/joven/raro/veterano/inferior) y marcas
       geográficas de competición (leagueCountry/leagueTier);
     · el ojeador nacional es puesto sin crear con mercado de 3 candidatos y
       contratación con coste real;
     · beats: cada especialidad revela SU especie por cuota propia (primera→
       extra, inferiores→inferior, promesas→joven+inferior, veteranos→
       veterano) y cierra la horquilla de fiabilidad SOLO en su territorio
       (combinación complementaria con la pareja analista de F1.5);
     · el juvenil inferior fichado entra en el FILIAL (no en el once), con
       noticia propia, y permanece como activo aunque el ojeador se marche;
     · despedir apaga el fx (la bolsa vuelve a ocultarse) y todo persiste
       tras recargar; partido jugado sin roturas.
   ACTUALIZADO F3.4 (2026-12-10): la bolsa de ojeo crece de 12 a 20 con la
   tanda internacional (intl_europa 8 en 2000/01, que no tiene otras
   regiones documentadas). Las especies domésticas y los beats del nacional
   no cambian: el nacional sigue sin revelar internacionales — esa es la
   ventana del especialista, verificada en smoke-staff-f34.
   REPARADO 2026-12-17 (línea empleados-árbol): la cirugía del harness se
   hace sobre KNOWLEDGE, no sobre spec — desde F1.2 el árbol gobierna los
   efectos y spec solo vive como dato de migración. El nodo compat
   `legacy.oj_nacional.<spec>` reproduce bit a bit el efecto del sistema
   anterior (magnitud 1.0, scaling legacyAttr attr.v/100), así que las
   expectativas numéricas originales se mantienen exactas.
   Uso: node tools/visual/smoke-staff-f33.mjs [url] */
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

/* 1) estructura del mercado: 24 entradas (12+12) con cuotas por especie y
   marcas geográficas de competición; los efectos broad de F1.5 se anulan
   durante el harness para medir solo al ojeador nacional */
const mercado = await page.evaluate(() => {
  const D = PCF.DATA, s = PCF.league.state;
  /* los efectos broad de F1.5 se anulan durante el harness para medir solo
     al ojeador nacional: desde F1.2 la cirugía se hace sobre knowledge
     (el árbol gobierna; vaciar knowledge equivale al neutro de antes) */
  for (const rol of ['ojeador', 'secretario']) {
    if (s.staff2[rol]) s.staff2[rol].knowledge = [];
  }
  const pool = (D.transfers || []).filter(t => t.scout);
  const species = {};
  for (const t of pool) species[t.scout] = (species[t.scout] || 0) + 1;
  return {
    total: (D.transfers || []).length,
    base: (D.transfers || []).filter(t => !t.scout).length,
    pool: pool.length,
    species,
    country: D.country,
    geoOk: pool.filter(t => t.scout.indexOf('intl_') !== 0)
      .every(t => t.leagueCountry === 'ES' && (t.leagueTier === 'primera' || t.leagueTier === 'inferiores')),
    intlOk: pool.filter(t => t.scout.indexOf('intl_') === 0)
      .every(t => t.leagueCountry !== 'ES' && t.region === 'europa'),
    inferiorTierOk: pool.filter(t => t.scout === 'inferior').every(t => t.leagueTier === 'inferiores' && t.potential != null && t.youthId),
    sinRastrearAntes: PCF.league.visibleTransfers().filter(t => t.scout).length,
  };
});
check(mercado.total === 32 && mercado.base === 12 && mercado.pool === 20,
  `mercado 12+12+8: total ${mercado.total} (base ${mercado.base}, bolsa ${mercado.pool})`);
check(mercado.species.extra === 3 && mercado.species.joven === 3 && mercado.species.raro === 2
  && mercado.species.veterano === 2 && mercado.species.inferior === 2 && mercado.species.intl_europa === 8,
  `cuotas por especie 3/3/2/2/2 + intl_europa 8: ${JSON.stringify(mercado.species)}`);
check(mercado.country === 'ES' && mercado.geoOk, `marcas geográficas domésticas de competición: country=${mercado.country}`);
check(mercado.intlOk, 'la tanda internacional es extranjera y europea (2000/01 no documenta otras regiones)');
check(mercado.inferiorTierOk, 'los inferiores llevan tier inferiores, potencial y youthId');
check(mercado.sinRastrearAntes === 0, `sin ojeador nacional la bolsa queda oculta: ${mercado.sinRastrearAntes} visibles`);
console.log('mercado:', JSON.stringify(mercado.species), '— bolsa oculta sin empleado');

/* 2) contratación: coste exacto de la firma, empleado vivo y vacante cerrada */
await page.evaluate(() => { PCF.league.state.money = 6000; });
const firma = await page.evaluate(() => {
  const cand = PCF.league.staffMarket('oj_nacional')[0];
  return { money: PCF.league.state.money, coste: Math.round(cand.salary * 0.5 * 10) / 10, nombre: cand.name };
});
const abierto = await page.evaluate(() => {
  const antes = PCF.league.hireStaff('oj_nacional', 0);
  const s = PCF.league.state;
  const emp = s.staff2.oj_nacional;
  return {
    ok: antes, money: s.money, nombre: emp && emp.name, level: emp && emp.level,
    spec: emp && emp.spec,
    noticia: s.news.some(n => n.key.includes('es el nuevo {role} del club')),
  };
});
check(abierto.ok && abierto.nombre, 'ojeador nacional contratado');
check(Math.abs(firma.money - abierto.money - firma.coste) < 0.01,
  `crear el puesto cuesta la firma exacta: ${firma.money} -> ${abierto.money} (firma ${firma.coste})`);
check(abierto.noticia, 'noticia del fichaje del empleado en el diario');
console.log(`contratado ${abierto.nombre} (nivel ${abierto.level}, spec aleatoria «${abierto.spec}»)`);

/* 3) beats: cada especialidad revela su especie por cuota propia y cierra la
   horquilla solo en su territorio. Medición exhaustiva de las cuatro. */
const beats = await page.evaluate(() => {
  const L = PCF.league, D = PCF.DATA, emp = L.state.staff2.oj_nacional;
  const pool = (D.transfers || []).filter(t => t.scout);
  const primera = pool.find(t => t.scout === 'extra');
  const inferior = pool.find(t => t.scout === 'inferior');
  const veterano = pool.find(t => t.scout === 'veterano');
  const medir = (spec, attr, val) => {
    /* el nodo compat de la especialidad reproduce bit a bit el fx anterior:
       magnitud 1.0 escalando por legacyAttr (attr.v/100) — attr 90 = fx 0.9 */
    emp.knowledge = [STAFFTREE.legacyMap['oj_nacional.' + spec]];
    for (const a of Object.values(emp.attrs)) a.v = 0;
    emp.attrs[attr].v = val;
    const vis = L.visibleTransfers().filter(t => t.scout);
    const counts = {};
    for (const t of vis) counts[t.scout] = (counts[t.scout] || 0) + 1;
    return {
      counts,
      spreadPrimera: L.scoutSpread(primera),
      spreadInferior: L.scoutSpread(inferior),
      spreadVeterano: L.scoutSpread(veterano),
      /* F2-1a: «informe completo» = investigación acumulada — se simula
         el punto de llegada subiendo S.know, no la cobertura. */
      exactInferior: (() => {
        const k = L.state.know || (L.state.know = {});
        k[inferior.id] = 99;
        const ex = L.scoutRange(inferior).exact;
        delete k[inferior.id];
        return ex;
      })(),
    };
  };
  return {
    cero: medir('primera', 'conocimiento', 0),
    primera: medir('primera', 'conocimiento', 90),
    inferiores: medir('inferiores', 'deteccion', 90),
    promesas: medir('promesas', 'evaluacion_potencial', 90),
    veteranos: medir('veteranos', 'evaluacion_tecnica', 90),
    inferiorReal: inferior.med,
  };
});
check(Object.keys(beats.cero.counts).length === 0, `sin fuerza no se revela nada: ${JSON.stringify(beats.cero.counts)}`);
check(beats.primera.counts.extra === 3 && Object.keys(beats.primera.counts).length === 1,
  `beat primera revela solo los 3 extra: ${JSON.stringify(beats.primera.counts)}`);
check(beats.inferiores.counts.inferior === 2 && Object.keys(beats.inferiores.counts).length === 1,
  `beat inferiores revela solo los 2 inferior: ${JSON.stringify(beats.inferiores.counts)}`);
check(beats.promesas.counts.joven === 3 && beats.promesas.counts.inferior === 2,
  `beat promesas revela joven+inferior: ${JSON.stringify(beats.promesas.counts)}`);
check(beats.veteranos.counts.veterano === 2 && Object.keys(beats.veteranos.counts).length === 1,
  `beat veteranos revela solo los 2 veterano: ${JSON.stringify(beats.veteranos.counts)}`);
/* fiabilidad por territorio (F2-1a — rango): con attr 90 el fx es 0.9, la
   base de red 0.2 combina en 0.92 y la anchura inicial es 8-5·0.92=3.4;
   fuera del beat queda la base sola, 8-5·0.2=7 (con los broad anulados).
   La horquilla se cierra a exacta investigando. */
check(Math.abs(beats.primera.spreadPrimera - 3.4) < 0.01 && Math.abs(beats.primera.spreadInferior - 7) < 0.01,
  `beat primera: horquilla primera ${beats.primera.spreadPrimera} / inferior ${beats.primera.spreadInferior}`);
check(Math.abs(beats.inferiores.spreadInferior - 3.4) < 0.01 && Math.abs(beats.inferiores.spreadPrimera - 7) < 0.01,
  `beat inferiores: horquilla inferior ${beats.inferiores.spreadInferior} / primera ${beats.inferiores.spreadPrimera}`);
check(beats.inferiores.exactInferior, 'con la investigación acumulada el informe del inferior es exacto');
/* el veterano es primera por tier Y veterano por edad: los dos beats lo cubren
   (complementarios entre especialidades del mismo empleado, aquí una cada vez) */
check(Math.abs(beats.veteranos.spreadVeterano - 3.4) < 0.01,
  `beat veteranos: horquilla veterano ${beats.veteranos.spreadVeterano}`);
console.log(`beats: primera extra×${beats.primera.counts.extra || 0}, inferiores inferior×${beats.inferiores.counts.inferior || 0}, promesas joven×${beats.promesas.counts.joven || 0}+inferior×${beats.promesas.counts.inferior || 0}, veteranos veterano×${beats.veteranos.counts.veterano || 0}`);

/* 4) combinación complementaria con la pareja analista de F1.5: informes
   precisos del secretario/ojeador suman con el beat reduciendo incertidumbre
   sin pasar de la exactitud total */
const complementaria = await page.evaluate(() => {
  const L = PCF.league, D = PCF.DATA, s = L.state;
  const emp = s.staff2.oj_nacional;
  const inferior = (D.transfers || []).find(t => t.scout === 'inferior');
  emp.knowledge = [STAFFTREE.legacyMap['oj_nacional.inferiores']];
  for (const a of Object.values(emp.attrs)) a.v = 0;
  emp.attrs.deteccion.v = 90; // beat 0.9 con base 0.2 -> 0.92, anchura 3.4
  const soloBeat = L.scoutSpread(inferior);
  /* la vía broad informes_precisos es del secretario (ancla analista, attr
     analisis) con fuerza 0.5: combinación complementaria
     1-(1-0.92)(1-0.5)=0.96 -> anchura 3.2, sin pasar de la exactitud */
  const sec = s.staff2.secretario;
  const knowledgeAntes = sec ? sec.knowledge : null;
  if (sec) {
    sec.knowledge = [STAFFTREE.legacyMap['secretario.analista']];
    sec.attrs.analisis.v = 50;
  }
  const conBroad = L.scoutSpread(inferior);
  if (sec) sec.knowledge = knowledgeAntes;
  return { soloBeat, conBroad, haySec: !!sec };
});
check(Math.abs(complementaria.soloBeat - 3.4) < 0.01, `beat solo: horquilla ${complementaria.soloBeat}`);
check(complementaria.haySec && Math.abs(complementaria.conBroad - 3.2) < 0.01,
  `combinación complementaria con el secretario analista: ${complementaria.soloBeat} -> ${complementaria.conBroad} (esperado 3.2)`);
console.log(`complementaria: beat solo ${complementaria.soloBeat} -> con broad ${complementaria.conBroad}`);

/* 5) la UI del mercado: con el beat de inferiores activo aparecen las
   entradas de cantera con edad y etiqueta, y el pie de «sin rastrear» cuenta
   lo que queda oculto */
await page.evaluate(() => {
  const emp = PCF.league.state.staff2.oj_nacional;
  emp.knowledge = [STAFFTREE.legacyMap['oj_nacional.inferiores']];
  for (const a of Object.values(emp.attrs)) a.v = 0;
  emp.attrs.deteccion.v = 90;
});
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
await page.locator('[data-open="fichar"]:visible').first().click();
await page.waitForTimeout(900);
const uiMercado = await page.evaluate(() => {
  const sc = ['#modal', '#screen'].map(q => document.querySelector(q)).find(el => el && !el.hidden);
  const txt = sc ? sc.innerText : '';
  return {
    items: document.querySelectorAll('.item--scouted').length,
    inferiores: document.querySelectorAll('.item--scouted[data-scout="inferior"]').length,
    cantera: (txt.match(/Cantera/g) || []).length,
    pie: /jugadores sin rastrear/.test(txt),
    nPie: (txt.match(/(\d+) jugadores sin rastrear/) || [])[1],
    edades: /\d+ años/.test(txt),
  };
});
check(uiMercado.inferiores === 2, `UI: los 2 inferiores visibles con la insignia: ${uiMercado.inferiores}`);
check(uiMercado.cantera >= 2, `UI: etiqueta Cantera en los inferiores: ${uiMercado.cantera}`);
check(uiMercado.pie && Number(uiMercado.nPie) === 18, `UI: el pie cuenta los 18 que quedan ocultos (20-2): ${uiMercado.nPie}`);
check(uiMercado.edades, 'UI: las edades visibles en el mercado');
await page.screenshot({ path: outDir + '/staff-f33-mercado.png' });
console.log(`UI mercado: ${uiMercado.inferiores} inferiores visibles, pie «${uiMercado.nPie} sin rastrear»`);

/* 6) fichar a un inferior: entra en el FILIAL, no en la plantilla — coste
   exacto, noticia propia y presencia en la ventana del filial */
const fichaje = await page.evaluate(() => {
  const L = PCF.league, D = PCF.DATA, s = L.state;
  /* Desde el slice 15 el juvenil ejerce su voluntad: se barre la bolsa
     por precio ascendente contra la misma gramática determinista que
     consume sign() y se ficha el primero que acepta. */
  const REP = PCF.evolution && PCF.evolution.reputation;
  const seasonYear = parseInt(D.season, 10) || 2000;
  const rep = L.reputationInfo ? L.reputationInfo().rep : 60;
  const acepta = (x) => {
    if (!REP || typeof x.repOrigen !== 'number' || !isFinite(x.repOrigen)) return true;
    return REP.signRoll(x.id, seasonYear) < REP.signPct(rep, x.repOrigen, x.med);
  };
  const inf = (D.transfers || []).filter(t => t.scout === 'inferior')
    .slice().sort((a, b) => a.price - b.price)
    .find(acepta) || (D.transfers || []).filter(t => t.scout === 'inferior')[0];
  const antes = { money: s.money, budget: s.budget, squad: s.squad.length, youth: L.youthPool().length };
  const price = L.transferPrice(inf);
  const ok = L.sign(inf.id);
  const yid = inf.youthId;
  return {
    ok, price, antes, yid, nombre: inf.name,
    despues: {
      money: s.money, budget: s.budget, squad: s.squad.length,
      youth: L.youthPool().length,
      youthPlus: (s.youthPlus || []).length,
      enSquad: s.squad.some(p => p.id === 'f' + inf.id),
      enFilial: L.youthPool().some(y => y.id === yid),
      noticia: s.news.some(n => n.key.includes('ficha para la cantera del {u}')),
      firmado: s.signed.includes(inf.id),
    },
  };
});
check(fichaje.ok, `el inferior se puede fichar: ${fichaje.nombre}`);
check(!fichaje.despues.enSquad, 'el inferior NO entra en la plantilla de primera');
check(fichaje.despues.enFilial && fichaje.despues.youthPlus === 1, 'el inferior entra en el filial (youthPlus)');
check(Math.abs(fichaje.antes.money - fichaje.despues.money - fichaje.price) < 0.01,
  `coste exacto del fichaje: ${fichaje.antes.money} -> ${fichaje.despues.money} (${fichaje.price})`);
check(fichaje.despues.noticia, 'noticia propia de entrada en el filial');
check(fichaje.despues.firmado, 'la entrada queda marcada como fichada');
console.log(`fichado para el filial: ${fichaje.nombre} por ${fichaje.price}M`);

await page.keyboard.press('Escape');
await page.waitForTimeout(500);
/* acceso real del juego: plantilla -> botón «Ver filial» dentro del modal */
await page.locator('[data-open="plantilla"]:visible').first().click();
await page.waitForTimeout(900);
await page.locator('[data-open="filial"]:visible').first().click();
await page.waitForTimeout(900);
const uiFilial = await page.evaluate((nombre) => {
  const sc = ['#modal', '#screen'].map(q => document.querySelector(q)).find(el => el && !el.hidden);
  const txt = sc ? sc.innerText : '';
  return { txt, aparece: txt.includes(nombre) };
}, fichaje.nombre);
check(uiFilial.aparece, `el juvenil aparece en la ventana del filial: ${fichaje.nombre}`);
await page.screenshot({ path: outDir + '/staff-f33-filial.png' });

/* 7) despedir al ojeador: el fx muere (bolsa oculta de nuevo) pero el
   juvenil fichado permanece como activo del filial */
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
await page.evaluate(() => { PCF.league.fireStaff('oj_nacional'); });
await page.waitForTimeout(400);
const apagado = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  return {
    vivo: !!s.staff2.oj_nacional,
    visibles: L.visibleTransfers().filter(t => t.scout).length,
    fx: STAFF.fxOf(s.staff2).sc_inferiores || 0,
    sigueEnFilial: L.youthPool().length,
    youthPlus: (s.youthPlus || []).length,
  };
});
check(!apagado.vivo, 'ojeador nacional despedido');
check(apagado.fx === 0 && apagado.visibles === 0, `el fx muere con el empleado: visibles ${apagado.visibles}, fx ${apagado.fx}`);
check(apagado.youthPlus === 1, `el juvenil fichado permanece en el filial tras el despido: ${apagado.youthPlus}`);
console.log(`despedido: bolsa oculta de nuevo (${apagado.visibles} visibles), el filial conserva su activo`);

/* 8) la perla externa usa la vía de promoción normal: sube al primer equipo */
const promocion = await page.evaluate((yid) => {
  const L = PCF.league, s = L.state;
  const antes = s.squad.length;
  const ok = L.promote(yid);
  const pl = s.squad.find(x => x.id === 'y' + yid);
  return { ok, antes, despues: s.squad.length, med: pl && pl.med, nombre: pl && pl.name };
}, fichaje.yid);
check(promocion.ok && promocion.despues === promocion.antes + 1,
  `la perla externa promociona al primer equipo: ${promocion.nombre} (media ${promocion.med})`);
console.log(`promocionada al primer equipo: ${promocion.nombre} con media ${promocion.med}`);

/* 9) partido jugado sin roturas */
const partido = await page.evaluate(() => {
  const antes = PCF.league.state.results.length;
  let guard = 0;
  while (PCF.league.state.results.length < antes + 1 && guard++ < 3) PCF.league.playNext();
  return { rondas: PCF.league.state.results.length - antes };
});
check(partido.rondas === 1, `partido de liga jugado sin roturas (${partido.rondas})`);

/* 10) persistencia tras recargar */
await page.evaluate(() => { PCF.league.save(); });
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.PCF && PCF.league && PCF.league.state, { timeout: 20000 });
await page.waitForTimeout(1500);
const persist = await page.evaluate((yid) => {
  const s = PCF.league.state;
  return {
    ojVivo: !!s.staff2.oj_nacional,
    youthPlus: (s.youthPlus || []).length,
    perlaEnSquad: s.squad.some(p => p.id === 'y' + yid),
    signed: s.signed.length,
  };
}, fichaje.yid);
check(!persist.ojVivo, 'el ojeador despedido no resucita tras recarga');
check(persist.youthPlus === 1, `youthPlus persiste tras recarga: ${persist.youthPlus}`);
check(persist.perlaEnSquad, 'la perla promocionada persiste en plantilla tras recarga');
console.log(`persistencia: youthPlus=${persist.youthPlus} perlaEnSquad=${persist.perlaEnSquad} firmados=${persist.signed}`);

await browser.close();
console.log('\n--- smoke-staff-f33 ---');
if (errors.length) console.log('ERRORES de página:\n' + errors.join('\n'));
if (fails.length) { console.log('FALLOS:\n- ' + fails.join('\n- ')); process.exit(1); }
console.log(errors.length ? 'OK con errores de página (arriba)' : 'OK — scouting nacional F3.3 verificado end-to-end');
