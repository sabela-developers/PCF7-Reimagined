/* Verificación end-to-end del SISTEMA DE EMPLEADOS (F1, 2026-12-10):
   las ocho profesiones+nueve roles son personas con talento, especialidad y
   fecha de jubilación; la pantalla-rejilla muestra las fichas con acciones,
   despedir/fichar exigen confirmación armada que explica antes de consumir
   y la bolsa de 3 candidatos vive en el submodal de la vacante; los fx
   vivos reaccionan a la plantilla.
   REPARADO F1.4 (2026-12-16): la cirugía de cobertura de ojeo se hace sobre
   knowledge (el árbol gobierna los efectos desde F1.2 — spec solo vive como
   ancla de migración) y las tarjetas de entrenamiento/enfermería se leen en
   el iframe alipro de la familia unificada (trasplante ajeno 35c16ac).
   ADAPTADO F2 (2026-12-16): empleados es pantalla-rejilla en SCREEN_VIEWS
   (la ficha completa con barras de atributos y especialidad vive en el
   submodal individual), el despido/fichaje se arma en el primer clic y se
   ejecuta en el segundo, y el mercado de la vacante se abre con CONTRATAR.
   Uso: node tools/visual/smoke-staff.mjs [url] */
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

/* 1) los 9 empleados existen con talento, spec y jubilación */
const staff = await page.evaluate(() => {
  const L = PCF.league;
  const s = L.state;
  if (!s || !s.staff2) return { n: 0 };
  const list = Object.entries(s.staff2).map(([rol, e]) => e && ({
    rol, name: e.name, age: e.age, level: e.level, spec: e.spec,
    salary: e.salary, retireAt: e.retireAt,
    attrs: Object.keys(e.attrs).length,
  })).filter(Boolean);
  return { n: list.length, list, fx: STAFF.fxOf(s.staff2) };
});
check(staff.n === 9, `empleados generados: esperados 9, hay ${staff.n}`);
if (staff.n) {
  const prep = staff.list.find(x => x.rol === 'preparador');
  check(prep && prep.level >= 1 && prep.level <= 10, `nivel preparador en rango: ${prep && prep.level}`);
  check(prep && prep.spec && prep.attrs >= 4, `preparador con especialidad y atributos (spec=${prep && prep.spec})`);
  check(prep && prep.retireAt > prep.age, `jubilación futura: ${prep && prep.retireAt} > ${prep && prep.age}`);
  check(Object.keys(staff.fx).length >= 3, `fx vivos activos: ${Object.keys(staff.fx).join(',')}`);
  console.log('empleados:', staff.list.map(x => `${x.rol}=${x.name.split(' ')[0]}(${x.level})`).join(' '));
}

/* 2) pantalla EMPLEADOS: departamentos, fichas, botones */
const navEmp = page.locator('[data-nav="empleados"], .row', { hasText: /Empleados|empleados/ }).first();
if (await navEmp.count()) await navEmp.click(); else errors.push('no se encontró la navegación a empleados');
await page.waitForTimeout(900);
const pantalla = await page.evaluate(() => ({
  esPantalla: !document.querySelector('#screen').hidden && !!document.querySelector('#scr-body .empg'),
  emps: document.querySelectorAll('.empcard:not(.empcard--vacant)').length,
  despidos: document.querySelectorAll('#scr-body [data-action="fire-staff"]').length,
  fichas: document.querySelectorAll('#scr-body [data-open="empleado"]').length,
}));
check(pantalla.esPantalla, 'empleados es pantalla-rejilla en SCREEN_VIEWS');
check(pantalla.emps >= 9, `fichas ocupadas en la rejilla: ${pantalla.emps}`);
check(pantalla.despidos >= 9, `botones de despido: ${pantalla.despidos}`);
check(pantalla.fichas >= 9, `accesos a la ficha individual: ${pantalla.fichas}`);
/* la ficha completa (barras de atributos, especialidad) vive en el submodal
   individual trasplantado de F1.3 — se verifica abriéndola de verdad */
await page.locator('.empcard[data-role="preparador"] [data-open="empleado"]').first().click();
await page.waitForTimeout(800);
const fichaInd = await page.evaluate(() => ({
  modal: !document.querySelector('#modal').hidden,
  attrs: document.querySelectorAll('#modal-body .emp__attrbar').length,
  specs: document.querySelectorAll('#modal-body .emp__spec').length,
}));
check(fichaInd.modal, 'la ficha individual se abre como submodal');
check(fichaInd.attrs >= 2, `barras de atributos pintadas en la ficha: ${fichaInd.attrs}`);
check(fichaInd.specs >= 1, `especialidad mostrada en la ficha: ${fichaInd.specs}`);
await page.keyboard.press('Escape');
await page.waitForTimeout(600);
await page.screenshot({ path: outDir + '/staff-pantalla.png' });

/* 3) despedir: fx caen, indemnización se cobra, aparece el mercado.
   F3.7: el preparador produce alguna de sus cinco claves cableadas según
   su oficio de nacimiento — la medida es su máximo real, jamás la clave
   inexistente `form` que dejaba este control vacío */
const PREP_FX_KEYS = ['resistencia_plus', 'fuerza_plus', 'velocidad_plus', 'forma_recupera', 'fisico_equilibrado'];
const prepFxMax = fx => Math.max.apply(null, PREP_FX_KEYS.map(k => fx[k] || 0));
const antes = await page.evaluate(() => {
  const s = PCF.league.state;
  return { money: s.money, fx: STAFF.fxOf(s.staff2), n: Object.keys(s.staff2).length };
});
antes.fxPrep = prepFxMax(antes.fx);
const btnFire = page.locator('.empcard[data-role="preparador"] [data-action="fire-staff"]').first();
if (await btnFire.count()) {
  /* confirmación por modal: el clic abre el diálogo con la verdad del
     despido y su botón de confirmación consume la operación */
  await btnFire.click();
  await page.waitForTimeout(500);
  const armado = await page.evaluate(() => ({
    modal: !!document.querySelector('.appcf'),
    vivo: !!PCF.league.state.staff2.preparador,
  }));
  check(armado.modal && armado.vivo, 'el despido abre el modal de confirmación sin consumirse');
  await page.locator('.appcf [data-appcf="yes"]').click();
  await page.waitForTimeout(800);
} else errors.push('botón despedir preparador no encontrado');
const despues = await page.evaluate(() => {
  const s = PCF.league.state;
  return {
    money: s.money, fx: STAFF.fxOf(s.staff2),
    prepVivo: !!s.staff2.preparador,
    vacante: !!document.querySelector('.empcard--vacant[data-role="preparador"]'),
  };
});
despues.fxPrep = prepFxMax(despues.fx);
check(!despues.prepVivo, 'preparador despedido ya no está en la plantilla');
check(antes.fxPrep > 0, `el preparador inicial debería rendir alguna clave cableada de su oficio: ${JSON.stringify(antes.fx)}`);
check(despues.fxPrep === 0, `fx del preparador cae a 0 sin preparador: ${despues.fxPrep} (antes ${antes.fxPrep})`);
check(despues.money < antes.money, `indemnización cobrada: ${antes.money} -> ${despues.money}`);
check(despues.vacante, 'la ficha del preparador pasa a vacante en la rejilla');
/* F2: la bolsa de la vacante se abre con CONTRATAR (submodal de 3 candidatos) */
await page.locator('.empcard--vacant[data-role="preparador"] [data-open="contratar"]').first().click();
await page.waitForTimeout(800);
const bolsa = await page.evaluate(() => ({
  cands: document.querySelectorAll('#modal-body [data-action="hire-staff"][data-arg^="preparador:"]').length,
  modal: !document.querySelector('#modal').hidden,
}));
check(bolsa.modal && bolsa.cands === 3, `mercado con 3 candidatos en la bolsa: ${bolsa.cands}`);
await page.screenshot({ path: outDir + '/staff-mercado.png' });

/* 4) fichar al primer candidato devuelve al preparador vivo (armado doble) */
const btnHire = page.locator('#modal-body [data-action="hire-staff"][data-arg="preparador:0"]').first();
if (await btnHire.count()) {
  await btnHire.click();
  await page.waitForTimeout(400);
  await btnHire.click();
  await page.waitForTimeout(800);
} else errors.push('botón fichar no encontrado');
const recontratado = await page.evaluate(() => {
  const s = PCF.league.state;
  const fx = STAFF.fxOf(s.staff2);
  return {
    vivo: !!s.staff2.preparador,
    spec: s.staff2.preparador && s.staff2.preparador.spec,
    fxKeys: Object.keys(fx),
    fx,
  };
});
recontratado.fxPrep = prepFxMax(recontratado.fx);
check(recontratado.vivo, 'preparador recontratado');
check(recontratado.fxPrep > 0, `el preparador recontratado rinde la clave de su oficio (spec ${recontratado.spec}): ${recontratado.fxPrep}`);

/* 5) la tira del escritorio muestra a las personas reales */
await page.evaluate(() => window.dispatchEvent(new Event('resize')));
const strip = await page.evaluate(() =>
  Array.from(document.querySelectorAll('.staff-card__name')).slice(0, 4).map(x => x.textContent));
check(strip.length >= 3, `tira del escritorio con nombres: ${strip.join(' | ')}`);
console.log('tira:', strip.join(' | '));

/* 6) las tarjetas de preparador/médico en entrenamiento y enfermería muestran
   a la PERSONA REAL (deuda F1 cerrada 2026-12-10): antes enseñaban los
   nombres de ficción de data.js (Carlos Menéndez / Dr. Villalón) y el nivel
   plano obsoleto de staffLevels.
   ADAPTADO F1.4 (2026-12-16): desde el trasplante de la familia unificada
   (commit ajeno 35c16ac, línea táctica) estas pantallas son la página
   alipro.html montada en iframe same-origin — las tarjetas viven DENTRO del
   iframe: entrenamiento muestra .coach-card con el preparador real y el
   ritmo ×(0.7+0.15·nivel) alimentado por DYN.prepNivel; la enfermería
   muestra .clinic__subtitle con el médico real. La verificación es la misma
   de siempre (persona real, multiplicadora employee-driven) leída en el
   documento del iframe, que es donde el usuario la ve.
   ADAPTADO F3.7: el «nivel» de la tarjeta murió con el puente. La página
   muestra la metodología investigada derivada de fisico_equilibrado en
   escala 0-5 y la multiplicadora ×(0.7+0.15×metodología), que compone
   exactamente la gramática nueva del ritmo ×(0.7+fx×0.75) porque
   0.15×5=0.75. La cirugía fija el oficio integral para hacer el positivo
   determinista — el spec de mercado es aleatorio y solo el integral
   conoce cargas de nacimiento. */
/* F2: empleados es pantalla — el cierre antes de navegar tiene que soltar
   tanto el modal como la pantalla, o el desk queda tapado */
for (let i = 0; i < 4; i++) {
  const cerrado = await page.evaluate(() => {
    const md = document.querySelector('#modal');
    const sc = document.querySelector('#screen');
    return (!md || md.hidden) && (!sc || sc.hidden);
  });
  if (cerrado) break;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
}
/* la cirugía del positivo tiene que existir ANTES de sembrar el iframe:
   alipro captura DYN al abrirse y no relee el staff al evaluar la tarjeta */
await page.evaluate(() => {
  const pre = PCF.league.state.staff2.preparador;
  if (pre) pre.knowledge = ['legacy.preparador.integral'];
});
await page.locator('[data-open="alineacion"]:visible').first().click();
await page.waitForTimeout(1500);
/* el trasplante vive ahora en un shadow DOM dentro del documento del
   manager — Playwright lo atraviesa con CSS normal desde el host */
const aliFrame = page.locator('[data-alipro]');
await page.locator('#screen [data-open="entrenamiento"]').first().click();
await page.waitForTimeout(1200);
const coachB = aliFrame.locator('.coach-card .coach-info b').first();
await coachB.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});
const cardEnt = await page.evaluate(() => {
  const s = PCF.league.state;
  const pre = s.staff2.preparador;
  /* positivo determinista sembrado antes de abrir el iframe: el fx vivo
     manda en la expectativa, nunca el nivel muerto */
  const fx = STAFF.fxOf(s.staff2).fisico_equilibrado || 0;
  const metodologia = Math.round(Math.min(fx, 1) * 5 * 10) / 10;
  return {
    esperado: pre ? pre.name : null,
    fx, metodologia,
    mulEsperada: '×' + (0.7 + 0.15 * metodologia).toFixed(2),
  };
});
check(cardEnt.fx > 0 && cardEnt.metodologia > 0,
  `entrenamiento: la cirugía integral debería producir fisico_equilibrado vivo (fx ${cardEnt.fx})`);
cardEnt.nombre = (await coachB.textContent().catch(() => '')) || '';
cardEnt.efecto = (await aliFrame.locator('.coach-card .coach-info small').first().textContent().catch(() => '')) || '';
check(cardEnt.esperado && cardEnt.nombre === cardEnt.esperado,
  `entrenamiento: la tarjeta muestra al preparador real «${cardEnt.esperado}» (se lee «${cardEnt.nombre}»)`);
check(cardEnt.nombre !== 'Carlos Menéndez', 'entrenamiento: sigue el nombre de ficción de data.js');
check(cardEnt.efecto.includes(cardEnt.mulEsperada),
  `entrenamiento: ritmo mostrado «${cardEnt.efecto}» sin la multiplicadora employee-driven ${cardEnt.mulEsperada} (metodología ${cardEnt.metodologia}, fx ${cardEnt.fx})`);
check(cardEnt.efecto.toLowerCase().includes('metodología'),
  `entrenamiento: la tarjeta debería nombrar la metodología investigada, no el nivel muerto: «${cardEnt.efecto}»`);
await page.locator('#screen [data-open="lesionados"]').first().click();
await page.waitForTimeout(1200);
const clinicSub = aliFrame.locator('.clinic__subtitle').first();
await clinicSub.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});
const cardLes = await page.evaluate(() => {
  const s = PCF.league.state;
  return { esperado: s.staff2.medico ? s.staff2.medico.name : null };
});
cardLes.nombre = (await clinicSub.textContent().catch(() => '')) || '';
check(cardLes.esperado && cardLes.nombre.includes(cardLes.esperado),
  `enfermería: la tarjeta muestra al médico real «${cardLes.esperado}» (se lee «${cardLes.nombre}»)`);
check(!cardLes.nombre.includes('Dr. Villalón'), 'enfermería: sigue el nombre de ficción de data.js');
console.log('tarjetas reales: entrenamiento=' + cardEnt.nombre + ' enfermería=' + cardLes.nombre);
await page.keyboard.press('Escape');
await page.waitForTimeout(600);

/* 6b) OJEO DEL MERCADO (empleados F1.5): la bolsa scout del payload solo se
   asoma con fx vivo, escala con la fuerza de la característica que la
   alimenta, muere al despedir y vuelve al fichar; la precisión de las medias
   la cierran los analistas y la acelera el investigador. */
await page.locator('[data-open="fichar"]:visible').first().click();
await page.waitForTimeout(900);

const mercadoInfo = await page.evaluate(() => {
  const D = PCF.DATA;
  const pool = (D.transfers || []).filter(t => t.scout);
  /* F3.4: la bolsa suma las entradas internacionales (species intl_*), pero
     el broad de F1.5 cubre SOLO la doméstica — las expectativas de cobertura
     se calculan sobre poolDom, igual que league.js con isDomesticEntry. */
  const poolDom = pool.filter(t => String(t.scout).indexOf('intl_') !== 0);
  return {
    total: (D.transfers || []).length,
    pool: pool.length,
    poolDom: poolDom.length,
    raros: pool.filter(t => t.scout === 'raro').length,
    base: (D.transfers || []).length - pool.length,
  };
});
check(mercadoInfo.pool >= 5, `bolsa de ojeo en el payload del pack: ${mercadoInfo.pool} entradas scout de ${mercadoInfo.total}`);
console.log('mercado: base=' + mercadoInfo.base + ' bolsa=' + mercadoInfo.pool + ' (raros ' + mercadoInfo.raros + ')');

const reclickFichar = async () => {
  /* fichar es pantalla (F-27b): abierta tapa la fila del menú — hay que
     cerrarla y volver a entrar para que re-renderice con el estado pinchado. */
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  await page.locator('[data-open="fichar"]:visible').first().click();
  await page.waitForTimeout(700);
};
const medirMercado = () => page.evaluate(() => {
  const L = PCF.league;
  return {
    domItems: document.querySelectorAll('.item').length,
    domScouted: document.querySelectorAll('.item--scouted').length,
    domRaros: document.querySelectorAll('.item--scouted[data-scout="raro"]').length,
    /* F2-1a: la media incierta se ve como RANGO «lo-hi», no como «≈n». */
    domRangos: Array.from(document.querySelectorAll('.item__media')).filter(x => /\d+-\d+/.test(x.textContent)).length,
    insignias: Array.from(document.querySelectorAll('.item__scouttag')).length,
    pie: (document.querySelector('.list__foot') || {}).textContent || '',
    visibles: L.visibleTransfers().length,
    spread: L.scoutSpread(),
  };
});

/* — neutro: sin conocimiento en ojeador/secretario, la agenda es solo la
     base y las medias salen estimadas con horquilla —
     (F1.4: la cirugía se hace sobre knowledge, no sobre spec — desde F1.2
     el efecto lo gobierna el árbol de aprendizajes y spec es solo el ancla
     de migración; vaciar knowledge equivale al neutro de antes) */
await page.evaluate(() => {
  const s = PCF.league.state;
  for (const rol of ['ojeador', 'secretario']) {
    if (s.staff2[rol]) s.staff2[rol].knowledge = [];
  }
});
await reclickFichar();
const neutro = await medirMercado();
check(neutro.domScouted === 0, `ojeo neutro: sin knowledge no se asoma la bolsa (scouted=${neutro.domScouted})`);
check(neutro.domItems === mercadoInfo.base, `ojeo neutro: la agenda es la base (${neutro.domItems} vs ${mercadoInfo.base})`);
check(neutro.domRangos > 0, `precisión neutra: medias como rango en pantalla (${neutro.domRangos})`);
check(neutro.pie.includes('sin rastrear'), `aviso de bolsa sin rastrear visible: «${neutro.pie.slice(0, 50)}»`);

/* — cobertura employee-driven: coordinador con organizacion 90 revela
     round(bolsa × 0.9); al bajar a 45 la cobertura encoge — */
const esperado90 = Math.round(mercadoInfo.poolDom * 0.9);
const esperado45 = Math.round(mercadoInfo.poolDom * 0.45);
await page.evaluate(() => {
  const o = PCF.league.state.staff2.ojeador;
  o.knowledge = [STAFFTREE.legacyMap['ojeador.coordinador']];
  o.attrs.organizacion.v = 90;
});
await reclickFichar();
const cob90 = await medirMercado();
check(cob90.domScouted === esperado90, `cobertura al 90%: ${cob90.domScouted} revelados, esperados ${esperado90}`);
check(cob90.insignias === esperado90, `insignias «informe de ojeadores»: ${cob90.insignias}`);
check(cob90.domItems === mercadoInfo.base + esperado90, `agenda ampliada: ${cob90.domItems} = ${mercadoInfo.base}+${esperado90}`);
await page.evaluate(() => { PCF.league.state.staff2.ojeador.attrs.organizacion.v = 45; });
await reclickFichar();
const cob45 = await medirMercado();
check(cob45.domScouted === esperado45, `cobertura escala con la fuerza: al 45% hay ${cob45.domScouted}, esperados ${esperado45}`);
await page.evaluate(() => {
  const mb = document.querySelector('#modal-body');
  if (mb) mb.scrollTop = mb.scrollHeight;
});
await page.waitForTimeout(400);
await page.screenshot({ path: outDir + '/staff-ojeo-mercado.png' });

/* — precisión: el secretario analista cierra la horquilla; el investigador
     la afina con las semanas (informes_rapidos) — */
await page.evaluate(() => {
  const s = PCF.league.state.staff2.secretario;
  s.knowledge = [STAFFTREE.legacyMap['secretario.analista']];
  s.attrs.analisis.v = 95;
});
await reclickFichar();
const preciso = await medirMercado();
/* F2-1a: con el modelo de rango, la pareja analista de élite ya no borra la
   horquilla de golpe — la ESTRECHA (w0) y la investigación semanal la cierra. */
check(preciso.domRangos > 0 && preciso.spread < neutro.spread,
  `analista de élite: la horquilla se estrecha (${neutro.spread.toFixed(2)} -> ${preciso.spread.toFixed(2)})`);
const decay = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  s.staff2.secretario.knowledge = [STAFFTREE.legacyMap['secretario.analista'], STAFFTREE.legacyMap['secretario.investigador']];
  s.staff2.secretario.attrs.investigacion.v = 90;
  const tr = (PCF.DATA.transfers || [])[0];
  const fx = () => STAFF.fxOf(s.staff2);
  const con = L.scoutRate(tr, fx());
  s.staff2.secretario.knowledge = [STAFFTREE.legacyMap['secretario.analista']];
  const sin = L.scoutRate(tr, fx());
  s.staff2.secretario.knowledge = [];
  return { con, sin };
});
check(decay.con > decay.sin, `informes_rapidos: la red investiga más rápido (${decay.sin.toFixed(2)} -> ${decay.con.toFixed(2)} pts/sem)`);

/* — hallazgos del secretario descubridor: rastrea desconocidos aunque el
     ojeador no haga nada (efecto propio del secretario en el mercado) y lo
     hace con su ordenación de especie — los raros primero, no los de más
     media: la prueba de fuego es que a cobertura parcial los raros entran
     todos aunque sean los peores de la bolsa — */
const esperadoHz = Math.round(mercadoInfo.poolDom * 0.45);
await page.evaluate(() => {
  const s = PCF.league.state;
  s.staff2.ojeador.knowledge = [];
  s.staff2.secretario.knowledge = [STAFFTREE.legacyMap['secretario.descubridor']];
  s.staff2.secretario.attrs.descubrimiento.v = 45;
});
await reclickFichar();
const hz = await medirMercado();
check(hz.domScouted === esperadoHz, `hallazgos del secretario: ${hz.domScouted} rastreados, esperados ${esperadoHz} (bolsa=${mercadoInfo.pool})`);
check(hz.domRaros === Math.min(mercadoInfo.raros, esperadoHz),
  `hallazgos prioriza desconocidos: ${hz.domRaros} raros visibles de ${mercadoInfo.raros} en bolsa`);

/* — muerte y resurrección de la cobertura: despedir al ojeador coordinador
     apaga su rastreo; fichar candidato lo devuelve — */
await page.evaluate(() => {
  const s = PCF.league.state;
  s.staff2.secretario.knowledge = [];
  s.staff2.ojeador.knowledge = [STAFFTREE.legacyMap['ojeador.coordinador']];
  s.staff2.ojeador.attrs.organizacion.v = 90;
});
/* F2: empleados es pantalla y la ficha un submodal apilado — antes de
   navegar hay que soltar las dos capas o el acceso del desk no es visible */
const cerrarCapas = async () => {
  for (let i = 0; i < 4; i++) {
    const limpio = await page.evaluate(() => {
      const sc = document.querySelector('#screen');
      const md = document.querySelector('#modal');
      return (!sc || sc.hidden) && (!md || md.hidden);
    });
    if (limpio) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(450);
  }
};
const abrirEmpleados = async () => {
  await cerrarCapas();
  await page.locator('[data-nav="empleados"], .row', { hasText: /Empleados|empleados/ }).first().click();
  await page.waitForTimeout(900);
};
await abrirEmpleados();
const btnFireOj = page.locator('.empcard[data-role="ojeador"] [data-action="fire-staff"]').first();
if (await btnFireOj.count()) {
  await btnFireOj.click(); await page.waitForTimeout(350);
  await page.locator('.appcf [data-appcf="yes"]').click(); await page.waitForTimeout(800);
}
else errors.push('botón despedir ojeador no encontrado');
await reclickFichar();
const sinOjeador = await medirMercado();
check(sinOjeador.domScouted === 0, `ojeador despedido: la cobertura muere (scouted=${sinOjeador.domScouted})`);
check(sinOjeador.domItems === mercadoInfo.base, `ojeador despedido: la agenda vuelve a la base (${sinOjeador.domItems})`);
await abrirEmpleados();
await page.locator('.empcard--vacant[data-role="ojeador"] [data-open="contratar"]').first().click();
await page.waitForTimeout(700);
const btnHireOj = page.locator('#modal-body [data-action="hire-staff"][data-arg="ojeador:0"]').first();
if (await btnHireOj.count()) {
  await btnHireOj.click(); await page.waitForTimeout(350);
  await btnHireOj.click(); await page.waitForTimeout(800);
}
else errors.push('botón fichar ojeador no encontrado');
await page.evaluate(() => {
  const o = PCF.league.state.staff2.ojeador;
  if (o) { o.knowledge = [STAFFTREE.legacyMap['ojeador.coordinador']]; o.attrs.organizacion.v = 90; }
});
await reclickFichar();
const recontratadoOj = await medirMercado();
check(recontratadoOj.domScouted === esperado90, `ojeador recontratado: la cobertura vuelve (${recontratadoOj.domScouted} vs ${esperado90})`);
console.log(`ojeo: neutro ${neutro.domItems} items | coord90 ${cob90.domItems} | coord45 ${cob45.domItems} | despedido ${sinOjeador.domItems} | recontratado ${recontratadoOj.domItems}`);

/* 7) persistencia tras recarga */
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.PCF && PCF.league && PCF.league.state, { timeout: 20000 });
await page.waitForTimeout(1500);
const persist = await page.evaluate(() => {
  const s = PCF.league.state;
  return s && s.staff2 ? Object.keys(s.staff2).length : 0;
});
check(persist === 9, `empleados persisten tras recarga: ${persist}`);
/* F1.5: la bolsa de ojeo sobrevive en el payload tras la recarga y la
   cobertura se recalcula del estado vivo guardado (el recontratado sigue
   en activo con su spec pinchada si el save la alcanzó; en cualquier caso
   la agenda nunca puede quedar rota ni vacía de base). */
const persistOjeo = await page.evaluate(() => {
  const L = PCF.league, D = PCF.DATA;
  const pool = (D.transfers || []).filter(t => t.scout).length;
  const vis = L.visibleTransfers();
  return {
    pool,
    visibles: vis.length,
    base: (D.transfers || []).length - pool,
    scoutedVisibles: vis.filter(t => t.scout).length,
    spread: L.scoutSpread(),
  };
});
check(persistOjeo.pool >= 5, `la bolsa persiste en el payload tras recarga: ${persistOjeo.pool}`);
check(persistOjeo.visibles >= persistOjeo.base, `la agenda tras recarga no queda rota (${persistOjeo.visibles} >= ${persistOjeo.base})`);
console.log(`ojeo tras recarga: bolsa=${persistOjeo.pool} visibles=${persistOjeo.visibles} rastreados=${persistOjeo.scoutedVisibles}`);

/* 8) jubilación: staffSeasonEnd en vivo produce las plantillas correctas
   (deuda «retireundefined»: la clave rota no existe en el flujo enviado —
   aquí queda blindado). Un empleado se retira (desaparece y lo cuenta el
   diario) y otro avisa a 1 año con su plantilla de aviso. */
const jubil = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const antes = s.news.length;
  s.staff2.medico.age = s.staff2.medico.retireAt - 1;
  s.staff2.preparador.age = s.staff2.preparador.retireAt - 2;
  L.staffSeasonEnd();
  const nuevas = s.news.slice(0, s.news.length - antes).map(n => ({
    key: n.key, texto: PCF.i18n.t(n.key, n.params),
  }));
  return {
    medicoVivo: !!s.staff2.medico,
    claves: nuevas,
    hayUndefined: nuevas.some(n => n.key.includes('undefined') || n.texto.includes('undefined')),
    hayHuecos: nuevas.some(n => /\{(name|role|y)\}/.test(n.texto)),
  };
});
check(!jubil.medicoVivo, 'jubilación: el médico retirado desaparece de la plantilla');
check(jubil.claves.some(n => n.key === '{name} se retira del fútbol y deja vacante el puesto de {role}. Toca buscar sustituto.'),
  'jubilación: falta la plantilla de retirada (claves: ' + jubil.claves.map(n => n.key.slice(0, 30)).join(' | ') + ')');
check(jubil.claves.some(n => n.key === '{name} ({role}) se jubila al final de la próxima temporada. Hay que planificar la sucesión ya.'),
  'jubilación: falta la plantilla de aviso a 1 año');
check(!jubil.hayUndefined, 'jubilación: «undefined» en clave o texto — retireundefined reapareció');
check(!jubil.hayHuecos, 'jubilación: huecos sin rellenar en las noticias');
console.log('jubilación:', jubil.claves.map(n => n.texto.slice(0, 60)).join(' // '));

await browser.close();
console.log('\n--- smoke-staff ---');
if (errors.length) console.log('ERRORES de página:\n' + errors.join('\n'));
if (fails.length) { console.log('FALLOS:\n- ' + fails.join('\n- ')); process.exit(1); }
console.log(errors.length ? 'OK con errores de página (arriba)' : 'OK — sistema de empleados verificado');
