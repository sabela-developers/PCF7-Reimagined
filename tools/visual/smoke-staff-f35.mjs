/* Verificación end-to-end de EMPLEADOS F3.5 — ojeador juvenil y lectura fina
   del potencial (2026-12-10): la dimensión FUTURO que nadie más lee.
     · transporte honesto: las entradas de mercado de profesionales ≤21 y la
       especie inferior llevan el potencial REAL del pack (pcf.potencial_max);
       los internacionales del digest no lo llevan nunca;
     · sin especialista no hay lectura en ningún sitio (el número no existe
       en la interfaz: ni mercado ni filial — las estrellas gratis quedan);
     · el ojeador juvenil es puesto sin crear con mercado de 3 candidatos y
       contratación con coste real;
     · beat precoz (deteccion): revela inferior+joven por cuota propia
       ordenados por potencial real — el crack primero — y nada más;
     · territorios disjuntos de lectura: potencial (evaluacion_potencial)
       abre la lectura SOLO en el filial; tecnica/proyeccion SOLO en el
       mercado doméstico joven — uno no contamina al otro;
     · horquilla 6×(1−fx) con exactitud de élite, ruido determinista tras
       recarga, suelo en la media real y CERO lectura de internacionales;
     · UI: «Potencial ≈/exacto» visible en mercado y filial solo con su beat;
     · despedir apaga la lectura; persistencia; partido sin roturas.
   Uso: node tools/visual/smoke-staff-f35.mjs [url] */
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

/* flujo al despacho con Real Madrid 2000/01 */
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
let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
if (!(await club.count())) club = page.locator('.ts-club').first();
await club.click();
await page.waitForTimeout(500);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(7000);
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1200);

/* 1) transporte honesto del dato: profesionales ≤21 e inferiores llevan
   potencial real en el payload; internacionales no lo llevan nunca */
const datos = await page.evaluate(() => {
  const D = PCF.DATA;
  const todos = D.transfers || [];
  const jovenes = todos.filter(t => t.scout === 'joven');
  const inferiores = todos.filter(t => t.scout === 'inferior');
  const intl = todos.filter(t => t.scout && t.scout.indexOf('intl_') === 0);
  const baseJoven = todos.filter(t => !t.scout && t.age != null && t.age <= 21);
  return {
    jovenes: jovenes.length,
    jovenConPot: jovenes.filter(t => t.potential != null).length,
    jovenPotOk: jovenes.every(t => t.potential == null || t.potential >= t.med),
    inferiores: inferiores.length,
    infConPot: inferiores.filter(t => t.potential != null).length,
    intlSinPot: intl.every(t => t.potential == null),
    baseJoven: baseJoven.length,
    baseJovenConPot: baseJoven.filter(t => t.potential != null).length,
    perlas: PCF.league.youthPool().length,
    perlasConPot: PCF.league.youthPool().filter(y => y.potential != null).length,
  };
});
check(datos.jovenes > 0 && datos.jovenConPot === datos.jovenes,
  `transporte: las ${datos.jovenes} entradas joven llevan potencial real (${datos.jovenConPot})`);
check(datos.jovenPotOk, 'transporte: el potencial nunca baja de la media en los jóvenes');
check(datos.infConPot === datos.inferiores && datos.inferiores > 0,
  `transporte: los ${datos.inferiores} inferiores llevan potencial (ya lo traían)`);
check(datos.intlSinPot, 'transporte: los internacionales no llevan potencial en esta pieza');
check(datos.perlas > 0 && datos.perlasConPot === datos.perlas,
  `filial: ${datos.perlas} perlas con potencial real`);
console.log('transporte:', JSON.stringify(datos));

/* 2) sin especialista no hay lectura en ningún sitio */
const ciego = await page.evaluate(() => {
  const L = PCF.league, D = PCF.DATA;
  for (const rol of ['ojeador', 'secretario']) {
    if (L.state.staff2[rol]) { const e = L.state.staff2[rol]; e.spec = null; e.spec2 = null; e.knowledge = []; }
  }
  const joven = (D.transfers || []).find(t => t.scout === 'joven' && t.potential != null);
  const perla = L.youthPool()[0];
  return {
    mercado: joven ? L.potReadEntry(joven) : 'sin-joven',
    filial: perla ? L.potReadYouth(perla) : 'sin-perla',
  };
});
check(ciego.mercado === null, `sin especialista no hay lectura de mercado: ${JSON.stringify(ciego.mercado)}`);
check(ciego.filial === null, `sin especialista no hay lectura de filial: ${JSON.stringify(ciego.filial)}`);
console.log('sin empleado: mercado y filial ciegos al potencial');

/* 3) contratación del ojeador juvenil: mercado de 3 candidatos, coste exacto */
await page.evaluate(() => { PCF.league.state.money = 6000; });
const cands = await page.evaluate(() => PCF.league.staffMarket('oj_juvenil').length);
check(cands === 3, `mercado de 3 candidatos del puesto: ${cands}`);
const firma = await page.evaluate(() => {
  const cand = PCF.league.staffMarket('oj_juvenil')[0];
  return { money: PCF.league.state.money, coste: Math.round(cand.salary * 0.5 * 10) / 10 };
});
const abierto = await page.evaluate(() => {
  const ok = PCF.league.hireStaff('oj_juvenil', 0);
  const s = PCF.league.state;
  const emp = s.staff2.oj_juvenil;
  return { ok, money: s.money, nombre: emp && emp.name, attrs: emp ? Object.keys(emp.attrs).sort().join(',') : '' };
});
check(abierto.ok && abierto.nombre, 'ojeador juvenil contratado');
check(Math.abs(firma.money - abierto.money - firma.coste) < 0.01,
  `crear el puesto cuesta la firma exacta: ${firma.money} -> ${abierto.money}`);
check(abierto.attrs === 'deteccion,evaluacion_potencial,habilidades,proyeccion',
  `características del rol: ${abierto.attrs}`);
console.log(`contratado ${abierto.nombre}`);

/* 4) beat precoz (deteccion): revela inferior+joven por cuota propia,
   ordenados por potencial real — el crack primero — y nada más */
const precoz = await page.evaluate(() => {
  const L = PCF.league, D = PCF.DATA, emp = L.state.staff2.oj_juvenil;
  const pool = (D.transfers || []).filter(t => t.scout);
  const nInf = pool.filter(t => t.scout === 'inferior').length;
  const nJov = pool.filter(t => t.scout === 'joven').length;
  const medir = (val) => {
    emp.spec = 'precoz'; emp.spec2 = null;
    emp.knowledge = [STAFFTREE.legacyMap['oj_juvenil.precoz']];
    for (const a of Object.values(emp.attrs)) a.v = 0;
    emp.attrs.deteccion.v = val;
    const fx = val / 100;
    const vis = L.visibleTransfers().filter(t => t.scout);
    const counts = {};
    for (const t of vis) counts[t.scout] = (counts[t.scout] || 0) + 1;
    /* los revelados de cada especie son exactamente los N mejores por
       potencial real (la visibilidad es un conjunto: hay que comparar ids) */
    const top = (species) => pool.filter(t => t.scout === species)
      .slice().sort((a, b) => ((b.potential || b.med) - (a.potential || a.med)) || ((a.age == null ? 99 : a.age) - (b.age == null ? 99 : b.age)))
      .slice(0, Math.round(pool.filter(t => t.scout === species).length * fx))
      .map(t => t.id).sort().join('|');
    const visIds = (species) => vis.filter(t => t.scout === species).map(t => t.id).sort().join('|');
    return {
      counts,
      crackInf: visIds('inferior') === top('inferior'),
      crackJov: visIds('joven') === top('joven'),
    };
  };
  return { cero: medir(0), mitad: medir(50), fuerte: medir(90), nInf, nJov };
});
check(Object.keys(precoz.cero.counts).length === 0,
  `precoz sin fuerza no revela nada: ${JSON.stringify(precoz.cero.counts)}`);
check(precoz.mitad.counts.inferior === Math.round(precoz.nInf * 0.5) && precoz.mitad.counts.joven === Math.round(precoz.nJov * 0.5),
  `precoz 0.5 revela inferior (${precoz.mitad.counts.inferior}/${precoz.nInf}) y joven (${precoz.mitad.counts.joven}/${precoz.nJov}) por cuota propia`);
check(precoz.mitad.crackInf && precoz.mitad.crackJov,
  'precoz: los revelados son exactamente los de más potencial real de cada especie (el crack primero)');
check(precoz.fuerte.counts.inferior === Math.round(precoz.nInf * 0.9) && precoz.fuerte.counts.joven === Math.round(precoz.nJov * 0.9),
  `precoz 0.9 revela inferior (${precoz.fuerte.counts.inferior}/${precoz.nInf}) y joven (${precoz.fuerte.counts.joven}/${precoz.nJov}) por cuota propia`);
check(Object.keys(precoz.fuerte.counts).every(k => k === 'inferior' || k === 'joven'),
  `precoz no revela otras especies: ${JSON.stringify(precoz.fuerte.counts)}`);
console.log(`beat precoz: inferior ${precoz.fuerte.counts.inferior}/${precoz.nInf}, joven ${precoz.fuerte.counts.joven}/${precoz.nJov}, crack primero`);

/* 5) territorios disjuntos: tecnica lee SOLO mercado, potencial lee SOLO
   filial — uno no contamina al otro; horquilla y exactitud de élite */
const territorios = await page.evaluate(() => {
  const L = PCF.league, D = PCF.DATA, emp = L.state.staff2.oj_juvenil;
  const joven = (D.transfers || []).find(t => t.scout === 'joven' && t.potential != null);
  const perla = L.youthPool().find(y => y.potential != null);
  const medir = (spec, attr, val) => {
    emp.spec = spec; emp.spec2 = null;
    emp.knowledge = spec ? [STAFFTREE.legacyMap['oj_juvenil.' + spec]] : [];
    for (const a of Object.values(emp.attrs)) a.v = 0;
    if (attr) emp.attrs[attr].v = val;
    return { mercado: L.potReadEntry(joven), filial: L.potReadYouth(perla) };
  };
  const tecnica = medir('tecnica', 'proyeccion', 90);
  const potencial = medir('potencial', 'evaluacion_potencial', 90);
  const tecnicaMedia = medir('tecnica', 'proyeccion', 50);
  const ambosDebil = medir('tecnica', null, 0);
  return {
    tecnica, potencial, tecnicaMedia, ambosDebil,
    realJoven: joven.potential, medJoven: joven.med, realPerla: perla.potential,
  };
});
check(territorios.tecnica.mercado && territorios.tecnica.mercado.exact && territorios.tecnica.mercado.pot === territorios.realJoven,
  `tecnica 0.9: lectura exacta del mercado (${JSON.stringify(territorios.tecnica.mercado)}, real ${territorios.realJoven})`);
check(territorios.tecnica.filial === null, 'tecnica no lee el filial (territorio disjunto)');
check(territorios.potencial.filial && territorios.potencial.filial.exact && territorios.potencial.filial.pot === territorios.realPerla,
  `potencial 0.9: lectura exacta del filial (${JSON.stringify(territorios.potencial.filial)}, real ${territorios.realPerla})`);
check(territorios.potencial.mercado === null, 'potencial no lee el mercado (territorio disjunto)');
check(territorios.tecnicaMedia.mercado && !territorios.tecnicaMedia.mercado.exact
  && Math.abs(territorios.tecnicaMedia.mercado.pot - territorios.realJoven) <= 3,
  `tecnica 0.5: horquilla 3 — estimación difusa dentro de ±3 del real (${JSON.stringify(territorios.tecnicaMedia.mercado)}, real ${territorios.realJoven})`);
check(territorios.tecnicaMedia.mercado.pot >= territorios.medJoven,
  `la estimación nunca baja de la media real (${territorios.tecnicaMedia.mercado.pot} >= ${territorios.medJoven})`);
check(territorios.ambosDebil.mercado === null && territorios.ambosDebil.filial === null,
  'attr a cero apaga la lectura aunque el puesto exista');
console.log(`territorios: tecnica→mercado exacto ${territorios.realJoven}, potencial→filial exacto ${territorios.realPerla}, 0.5 difuso ±3`);

/* 6) determinismo del ruido y cero lectura de internacionales aunque el
   beat de mercado esté a tope */
const determinismo = await page.evaluate(() => {
  const L = PCF.league, D = PCF.DATA, emp = L.state.staff2.oj_juvenil;
  emp.spec = 'tecnica'; emp.spec2 = null;
  emp.knowledge = [STAFFTREE.legacyMap['oj_juvenil.tecnica']];
  for (const a of Object.values(emp.attrs)) a.v = 0;
  emp.attrs.proyeccion.v = 50;
  const joven = (D.transfers || []).find(t => t.scout === 'joven' && t.potential != null);
  const intlJoven = (D.transfers || []).find(t => t.scout && t.scout.indexOf('intl_') === 0 && t.age != null && t.age <= 21);
  const a = L.potReadEntry(joven);
  const b = L.potReadEntry(joven);
  return {
    mismaLectura: a && b && a.pot === b.pot && a.exact === b.exact,
    intlJoven: intlJoven ? { nombre: intlJoven.name, lectura: L.potReadEntry(intlJoven) } : null,
    hayIntlJoven: !!intlJoven,
  };
});
check(determinismo.mismaLectura, 'el ruido es determinista: la misma lectura en llamadas repetidas');
check(!determinismo.hayIntlJoven || determinismo.intlJoven.lectura === null,
  `internacionales ≤21 sin lectura aunque el beat esté a tope${determinismo.intlJoven ? ` (${determinismo.intlJoven.nombre})` : ' (no había en la tanda)'}`);
console.log(`determinismo OK; internacional joven sin lectura: ${determinismo.hayIntlJoven ? determinismo.intlJoven.nombre : 'n/a en 2000/01'}`);

/* 7) UI del mercado: «Potencial» visible solo en las entradas con lectura.
   La lectura no revela por sí sola — hace falta cobertura: el mismo empleado
   lleva spec2 precoz, la combinación real de la bolsa de candidatos */
await page.evaluate(() => {
  const emp = PCF.league.state.staff2.oj_juvenil;
  emp.spec = 'tecnica'; emp.spec2 = 'precoz';
  emp.knowledge = [STAFFTREE.legacyMap['oj_juvenil.tecnica'], STAFFTREE.legacyMap['oj_juvenil.precoz']];
  for (const a of Object.values(emp.attrs)) a.v = 0;
  emp.attrs.proyeccion.v = 90;
  emp.attrs.deteccion.v = 90;
});
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
await page.locator('[data-open="fichar"]:visible').first().click();
await page.waitForTimeout(900);
const uiMercado = await page.evaluate(() => {
  const sc = ['#modal', '#screen'].map(q => document.querySelector(q)).find(el => el && !el.hidden);
  const txt = (sc || document.body).innerText;
  const nPot = (txt.match(/Potencial/g) || []).length;
  /* control negativo exacto: las menciones deben ser tantas como entradas
     visibles con lectura (jóvenes/inferiores domésticos revelados) — ni una
     más en veteranos, extras ni internacionales */
  const esperado = PCF.league.visibleTransfers().filter(t => PCF.league.potReadEntry(t)).length;
  return { nPot, esperado };
});
check(uiMercado.nPot >= 1, `UI mercado: la lectura de potencial visible en entradas jóvenes (${uiMercado.nPot} menciones)`);
check(uiMercado.nPot === uiMercado.esperado,
  `UI mercado: menciones (${uiMercado.nPot}) = entradas con lectura (${uiMercado.esperado}) — ni una más en quien no la tiene`);
await page.screenshot({ path: outDir + '/staff-f35-mercado.png' });
console.log(`UI mercado: ${uiMercado.nPot} menciones de potencial con tecnica 0.5`);

/* 8) UI del filial: el número junto a las estrellas solo con el beat de
   filial; con el beat de mercado puesto (paso anterior) no sale nada */
async function abrirFilial() {
  /* puede quedar cualquier capa abierta (modal de mercado, pantalla de
     pretemporada…): soltar Escape hasta que ni modal ni pantalla queden */
  for (let i = 0; i < 4; i++) {
    const limpio = await page.evaluate(() => {
      const sc = document.querySelector('#screen'), md = document.querySelector('#modal');
      return (!sc || sc.hidden) && (!md || md.hidden);
    });
    if (limpio) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(450);
  }
  await page.locator('[data-open="plantilla"]:visible').first().click();
  await page.waitForTimeout(900);
  await page.locator('[data-open="filial"]:visible').first().click();
  await page.waitForTimeout(900);
}
const textoFilial = () => page.evaluate(() => {
  const sc = ['#modal', '#screen'].map(q => document.querySelector(q)).find(el => el && !el.hidden);
  return {
    txt: (sc || document.body).innerText,
    estrellas: document.querySelectorAll('.stars--inline').length,
  };
});
await abrirFilial();
const antes8 = await textoFilial();
const nPotAntes = (antes8.txt.match(/Potencial/g) || []).length;
check(nPotAntes === 0, `UI filial: con el beat de mercado puesto no sale lectura en el filial (${nPotAntes})`);
await page.evaluate(() => {
  const emp = PCF.league.state.staff2.oj_juvenil;
  emp.spec = 'potencial'; emp.spec2 = null;
  emp.knowledge = [STAFFTREE.legacyMap['oj_juvenil.potencial']];
  for (const a of Object.values(emp.attrs)) a.v = 0;
  emp.attrs.evaluacion_potencial.v = 90;
});
await abrirFilial();
const filialTxt = await textoFilial();
const uiFilial = {
  nPot: (filialTxt.txt.match(/Potencial/g) || []).length,
  estrellas: filialTxt.estrellas,
  exacto: /Potencial \d/.test(filialTxt.txt),
};
check(uiFilial.nPot >= 1, `UI filial: la lectura visible junto a las estrellas (${uiFilial.nPot} menciones)`);
check(uiFilial.exacto, 'UI filial: con élite la lectura es exacta (sin ≈)');
check(uiFilial.estrellas >= 1, 'UI filial: las estrellas gratis se conservan');
await page.screenshot({ path: outDir + '/staff-f35-filial.png' });
console.log(`UI filial: ${uiFilial.nPot} lecturas exactas junto a ${uiFilial.estrellas} filas de estrellas`);

/* 9) despedir apaga la lectura en los dos territorios (principio 4) */
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
await page.evaluate(() => { PCF.league.fireStaff('oj_juvenil'); });
await page.waitForTimeout(400);
const apagado = await page.evaluate(() => {
  const L = PCF.league, D = PCF.DATA;
  const joven = (D.transfers || []).find(t => t.scout === 'joven' && t.potential != null);
  const perla = L.youthPool()[0];
  const fx = STAFF.fxOf(L.state.staff2);
  return {
    vivo: !!L.state.staff2.oj_juvenil,
    fxMercado: fx.potencial_mercado || 0, fxFilial: fx.potencial_preciso || 0,
    mercado: joven ? L.potReadEntry(joven) : 'x', filial: perla ? L.potReadYouth(perla) : 'x',
  };
});
check(!apagado.vivo, 'ojeador juvenil despedido');
check(apagado.fxMercado === 0 && apagado.fxFilial === 0, `los fx mueren con el empleado: ${apagado.fxMercado}/${apagado.fxFilial}`);
check(apagado.mercado === null && apagado.filial === null, 'la lectura se apaga en mercado y filial tras el despido');
console.log('despedido: la dimensión futuro vuelve a la ceguera');

/* 10) partido jugado sin roturas */
const partido = await page.evaluate(() => {
  const antes = PCF.league.state.results.length;
  let guard = 0;
  while (PCF.league.state.results.length < antes + 1 && guard++ < 3) PCF.league.playNext();
  return { rondas: PCF.league.state.results.length - antes };
});
check(partido.rondas === 1, `partido de liga jugado sin roturas (${partido.rondas})`);

/* 11) persistencia: recontratar con élite de mercado, medir la lectura,
   guardar, recargar y comprobar que el número es el mismo (determinista) */
await page.evaluate(() => {
  PCF.league.state.money = 6000;
  PCF.league.hireStaff('oj_juvenil', 0);
  const emp = PCF.league.state.staff2.oj_juvenil;
  emp.spec = 'tecnica'; emp.spec2 = null;
  emp.knowledge = [STAFFTREE.legacyMap['oj_juvenil.tecnica']];
  for (const a of Object.values(emp.attrs)) a.v = 0;
  emp.attrs.proyeccion.v = 50;
});
const antesRecarga = await page.evaluate(() => {
  const L = PCF.league, D = PCF.DATA;
  const joven = (D.transfers || []).find(t => t.scout === 'joven' && t.potential != null);
  const r = L.potReadEntry(joven);
  return { id: joven.id, pot: r && r.pot };
});
await page.evaluate(() => { PCF.league.save(); });
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.PCF && PCF.league && PCF.league.state, { timeout: 20000 });
await page.waitForTimeout(1500);
const persist = await page.evaluate((id) => {
  const L = PCF.league, D = PCF.DATA;
  const emp = L.state.staff2.oj_juvenil;
  const joven = (D.transfers || []).find(t => t.id === id);
  return {
    vivo: !!emp,
    spec: emp && emp.spec,
    lectura: joven ? L.potReadEntry(joven) : null,
  };
}, antesRecarga.id);
check(persist.vivo && persist.spec === 'tecnica', 'el ojeador juvenil persiste tras recarga');
check(persist.lectura && persist.lectura.pot === antesRecarga.pot,
  `la lectura es la misma tras recargar (${persist.lectura && persist.lectura.pot} = ${antesRecarga.pot}, ruido determinista)`);
console.log(`persistencia: lectura estable tras recarga (${antesRecarga.pot})`);

await browser.close();
console.log('\n--- smoke-staff-f35 ---');
if (errors.length) console.log('ERRORES de página:\n' + errors.join('\n'));
if (fails.length) { console.log('FALLOS:\n- ' + fails.join('\n- ')); process.exit(1); }
console.log(errors.length ? 'OK con errores de página (arriba)' : 'OK — scouting juvenil F3.5 verificado end-to-end');
