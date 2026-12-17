/* Verificación end-to-end permanente de la PANTALLA-REJILLA DE EMPLEADOS
   (F2, línea del árbol de aprendizajes, 2026-12-16; contrato en
   docs/sistema empleados/10-INTERFAZ-Y-EXPERIENCIA.md y la referencia
   visual analizada en docs/PENDIENTE-EMPLEADOS §B8):
   · empleados entra en SCREEN_VIEWS: el acceso real del desk abre la
     pantalla (#screen visible, NO el modal) sin tocar los emisores.
   · la rejilla muestra todos los puestos del club (núcleo GAME_ROLES +
     open por departamento) con la geometría trasplantada: banda-pestaña
     con el rótulo, avatar circular solapado, cuerpo oscuro translúcido.
   · ficha ocupada con datos verdaderos: nombre, sueldo, estrellas
     derivadas del árbol (visualización documentada, nunca mecánica),
     aprendizajes, investigación activa con progreso real y alertas.
   · vacante atenuada con CONTRATAR que abre la bolsa del puesto.
   · barra inferior VOLVER / EMPLEADOS / CONTRATAR con la navegación
     nativa de las pantallas (close-screen).
   · cero colores sueltos: el bloque de la rejilla no tiene hex y los
     colores computados nacen de las variables de tema.
   · la confirmación previa salda la deuda de la prueba 13: el despido se
     arma en el primer clic (NO despide) explicando indemnización,
     efectos que dejan de rendir e investigación que muere; el segundo
     ejecuta. La contratación se arma igual con coste total y especialidad.
   · capturas a 1920×1080 y 1440×900 en artifacts/visual/ para que el
     usuario la compare visualmente con la referencia (la semejanza la
     juzga el usuario — prohibido medir diff de píxeles contra el PCF
     original como criterio de aceptación, regla del proyecto).
   EXTENDIDO F4.1 (2026-12-17): la ficha individual es ahora el modal por
   pestañas del doc 10 (SIETE — la matriz abreviaba seis). La sección 9b
   verifica el esqueleto real: roles ARIA tablist/tab/tabpanel con sus
   ids emparejados, las cinco pestañas sin implementar deshabilitadas
   (aria-disabled) con tooltip honesto y SIN panel, navegación por
   teclado con activación automática (las flechas saltan las
   deshabilitadas, Home/End a los extremos, el foco sobrevive al
   repintado), la cabecera KPI con estrellas por aprendizaje y sin el
   «Nivel X/10» legado, el strip de la investigación siempre visible en
   ambas pestañas, el contenido correcto en cada una y la cancelación
   armada operativa end-to-end por el strip con reinicio real por UI.
   EXTENDIDO F4.2 (2026-12-19): la pestaña Árboles cobra vida con el visor
   de diagrama del árbol de aprendizajes. La 9b se adapta a la verdad
   nueva — TRES pestañas vivas (Resumen/Árboles/Investigación), cuatro
   deshabilitadas, el recorrido de teclado pasa por Árboles — y la 9c
   permanente verifica el visor end-to-end: el diagrama monta TODOS los
   nodos del catálogo del rol (conteo contra STAFFTREE, jamás cifra
   mágica), un carril por rama, aristas continuas=all y discontinuas=any
   contadas contra el catálogo (la puerta multi-rama incluida), estados
   distinguibles (en curso con barra real, disponible, bloqueado con
   tooltip de requisito, aprendido dorado por cirugía de knowledge), el
   detalle con la verdad antes de invertir (presupuesto real, acción con
   el MISMO data-action e invariante deshabilitada nombrando la activa y
   lo invertido, bloqueado con requisitos desglosados y puerta any
   explícita, toggle de deselección), los filtros como resaltado que
   atenúa SIN recortar jamás la cuenta (doc 10), el zoom por botones con
   fit automático y el ctrl+rueda estándar, y el scroll interno operativo.
   La 12b cierra el ciclo con el clic REAL de Investigar desde el diagrama
   sobre el secretario recién contratado (sin activa: el botón llega
   habilitado y sin advertencia, arranca la investigación de verdad, el
   visor repinta en curso y el strip recoge la misma verdad). Detalle doc
   10 completo: la línea de efecto real computa el porcentaje que rinde
   con ESTE profesional (STAFF.scaleOf, jamás la magnitud cruda).
   Uso: node tools/visual/smoke-empleados-grid.mjs [url] */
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
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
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

/* ========== 1) acceso real del desk: pantalla, no modal ========== */
await page.locator('.row[data-open="empleados"]:visible').first().click();
await page.waitForTimeout(1200);
const capas = await page.evaluate(() => ({
  screenVisible: !document.querySelector('#screen').hidden,
  modalVisible: !document.querySelector('#modal').hidden,
  grid: document.querySelectorAll('.empg__grid .empcard').length,
  bodyEnPantalla: !!document.querySelector('#scr-body .empg'),
  bodyEnModal: !!document.querySelector('#modal-body .empg'),
}));
check(capas.screenVisible, '1) la pantalla #screen debería estar visible tras el acceso del desk');
check(!capas.modalVisible, '1) el modal NO debería abrirse: empleados es pantalla, no modal');
check(capas.bodyEnPantalla && !capas.bodyEnModal, '1) la rejilla vive en #scr-body, no en el modal');

/* ========== 2) fichas = puestos esperados (núcleo + open) ========== */
const conteo = await page.evaluate(() => {
  const nucleo = (window.STAFFDEF && STAFFDEF.GAME_ROLES) || [];
  const open = Object.entries(STAFFDEF.ROLES).filter(([, d]) => d.open).map(([id]) => id);
  const esperados = nucleo.length + open.length;
  const ordenDom = Array.from(document.querySelectorAll('.empg__grid .empcard')).map(c => c.dataset.role);
  return {
    esperados,
    enDom: ordenDom.length,
    ordenDom,
    ordenEsperadoNucleo: nucleo.slice(0, 3),
    staffVivo: Object.keys(PCF.league.state.staff2).length,
  };
});
check(conteo.enDom === conteo.esperados,
  `2) fichas en rejilla: esperadas ${conteo.esperados} (núcleo+open), hay ${conteo.enDom}`);
check(conteo.ordenDom.slice(0, 3).join(',') === conteo.ordenEsperadoNucleo.join(','),
  `2) orden determinista: el núcleo abre la rejilla (${conteo.ordenDom.slice(0, 3).join(',')} vs ${conteo.ordenEsperadoNucleo.join(',')})`);
console.log(`2) rejilla: ${conteo.enDom} fichas, orden empieza ${conteo.ordenDom.slice(0, 5).join(' → ')}`);

/* ========== 3) geometría trasplantada en cada ficha ========== */
const geometria = await page.evaluate(() => ({
  tabs: document.querySelectorAll('.empcard__tab').length,
  avatares: document.querySelectorAll('.empcard__avatar').length,
  cuerpos: document.querySelectorAll('.empcard__body').length,
  ocupadas: document.querySelectorAll('.empcard:not(.empcard--vacant)').length,
  vacantes: document.querySelectorAll('.empcard--vacant').length,
}));
check(geometria.tabs === conteo.enDom && geometria.avatares === conteo.enDom,
  `3) geometría: bandas ${geometria.tabs}/${conteo.enDom}, avatares ${geometria.avatares}/${conteo.enDom}`);
check(geometria.ocupadas === geometria.ocupadas && geometria.ocupadas + geometria.vacantes === conteo.enDom,
  `3) ocupadas+vacantes=${geometria.ocupadas + geometria.vacantes} debería ser ${conteo.enDom}`);
console.log(`3) geometría: ${geometria.ocupadas} ocupadas, ${geometria.vacantes} vacantes`);

/* ========== 4) cirugía: investigación real en curso en el secretario ========== */
const cirugia = await page.evaluate(() => {
  const L = PCF.league;
  const ok = L.startResearch('secretario', 'sec.mercado.fundamentos');
  const emp = L.state.staff2.secretario;
  if (!emp.research) return { ok, research: null };
  /* dos semanas consumidas honestas de contrato económico */
  emp.research.leftWeeks = Math.max(1, emp.research.totalWeeks - 2);
  emp.research.paid = Math.round(emp.research.weeklyCost * 2 * 10) / 10;
  return { ok, research: { ...emp.research }, name: emp.name, salary: emp.salary };
});
check(cirugia.research && cirugia.research.paid > 0, '4) la cirugía de investigación no cuajó');

/* reabrir la pantalla para pintar con la investigación viva */
await page.keyboard.press('Escape');
await page.waitForTimeout(600);
await page.locator('.row[data-open="empleados"]:visible').first().click();
await page.waitForTimeout(1100);

/* ========== 5) ficha ocupada del secretario con datos verdaderos ========== */
const fichaSec = await page.evaluate((esp) => {
  const card = document.querySelector('.empcard[data-role="secretario"]');
  if (!card) return { existe: false };
  const txt = sel => { const el = card.querySelector(sel); return el ? el.textContent.trim() : null; };
  return {
    existe: true,
    tab: txt('.empcard__tab'),
    nombre: txt('.empcard__name'),
    sueldo: txt('.empcard__wage'),
    estrellas: txt('.empcard__stars'),
    rama: txt('.empcard__branch'),
    count: txt('.empcard__count'),
    research: card.querySelector('.empcard__research') ? {
      texto: txt('.empcard__restext'),
      barra: (card.querySelector('.empcard__resbar i') || {}).style ? card.querySelector('.empcard__resbar i').style.width : null,
      node: card.querySelector('.empcard__research').dataset.node,
    } : null,
    acciones: Array.from(card.querySelectorAll('.empcard__actions button')).map(b => b.dataset.open || b.dataset.action),
    esperadoNombre: esp.name,
  };
}, cirugia);
check(fichaSec.existe, '5) no existe la ficha del secretario');
check(fichaSec.nombre === fichaSec.esperadoNombre, `5) nombre verdadero: «${fichaSec.nombre}» vs «${fichaSec.esperadoNombre}»`);
check(fichaSec.tab && fichaSec.tab.length > 3, `5) banda-rótulo del puesto: «${fichaSec.tab}»`);
check(fichaSec.sueldo && /\d/.test(fichaSec.sueldo), `5) sueldo visible: «${fichaSec.sueldo}»`);
check(fichaSec.estrellas && /[★☆]/.test(fichaSec.estrellas) && fichaSec.estrellas.replace(/\s/g, '').length === 5,
  `5) estrellas 0-5 de un vistazo: «${fichaSec.estrellas}»`);
check(fichaSec.count && fichaSec.count.replace(/\D+/g, '').length >= 1, `5) contador de aprendizajes: «${fichaSec.count}»`);
check(fichaSec.research && fichaSec.research.node === 'sec.mercado.fundamentos',
  `5) investigación activa en la tarjeta: ${JSON.stringify(fichaSec.research)}`);
check(fichaSec.research && /semana \d+ de \d+/.test(fichaSec.research.texto),
  `5) progreso «semana X de Y» real: «${fichaSec.research && fichaSec.research.texto}»`);
check(fichaSec.research && fichaSec.research.barra && fichaSec.research.barra !== '0%',
  `5) barra de progreso pintada: ${fichaSec.research && fichaSec.research.barra}`);
check(fichaSec.acciones.join(',') === 'empleado,renew-staff,fire-staff',
  `5) acciones en píldoras FICHA/RENOVAR/DESPEDIR: ${fichaSec.acciones.join(',')}`);
console.log(`5) secretario «${fichaSec.nombre}» estrellas=${fichaSec.estrellas} rama=«${fichaSec.rama}» research=${fichaSec.research && fichaSec.research.barra}`);

/* ========== 6) vacante atenuada con CONTRATAR ========== */
const vacante = await page.evaluate(() => {
  const v = document.querySelector('.empcard--vacant');
  if (!v) return { existe: false };
  const btn = v.querySelector('[data-open="contratar"]');
  return {
    existe: true,
    role: v.dataset.role,
    tab: (v.querySelector('.empcard__tab') || {}).textContent || '',
    texto: (v.querySelector('.empcard__vacantxt') || {}).textContent || '',
    btnContratar: !!btn,
    arg: btn ? btn.dataset.arg : null,
    opacity: getComputedStyle(v).opacity,
    borderStyle: getComputedStyle(v).borderStyle,
  };
});
check(vacante.existe, '6) debería haber vacantes (los puestos open nunca contratados)');
check(vacante.btnContratar && vacante.arg === vacante.role,
  `6) la vacante ofrece CONTRATAR hacia su propia bolsa: ${vacante.arg} vs ${vacante.role}`);
check(parseFloat(vacante.opacity) < 1, `6) la vacante está atenuada (opacity ${vacante.opacity})`);
check(vacante.borderStyle.includes('dashed'), `6) la vacante lleva borde discontinuo: ${vacante.borderStyle}`);
console.log(`6) vacante ejemplo: ${vacante.role} («${vacante.tab.trim()}») atenuada con CONTRATAR`);

/* ========== 7) barra inferior tripartita ========== */
const barra = await page.evaluate(() => {
  const b = document.querySelector('.empg-bottom');
  if (!b) return { existe: false };
  const back = b.querySelector('[data-action="close-screen"]');
  const titulo = b.querySelector('.empg-bottom__title');
  const hire = b.querySelector('[data-action="emp-firstvacancy"]');
  return {
    existe: true,
    back: !!back, backTxt: back ? back.textContent.trim() : '',
    titulo: titulo ? titulo.textContent.trim() : '',
    hire: !!hire, hireDisabled: hire ? hire.disabled : null,
    enPantalla: !!b.closest('#scr-body'),
  };
});
check(barra.existe && barra.enPantalla, '7) la barra inferior vive en la pantalla');
check(barra.back, '7) píldora VOLVER con la acción nativa close-screen');
check(barra.titulo.length >= 3, `7) título centrado: «${barra.titulo}»`);
check(barra.hire && barra.hireDisabled === false, '7) píldora CONTRATAR activa (hay vacantes)');
console.log(`7) barra: «${barra.backTxt}» | ${barra.titulo} | CONTRATAR`);

/* ========== 8) cero colores sueltos: sonda estática + computed style ========== */
const colores = await page.evaluate(async () => {
  const cssTxt = await fetch('css/styles.css').then(r => r.text());
  const i = cssTxt.indexOf('EMPLEADOS · pantalla-rejilla');
  const j = cssTxt.indexOf('EMPLEADOS (sistema de personas');
  const bloque = cssTxt.slice(i, j).replace(/\/\*.*?\*\//gs, '');
  const hexSueltos = (bloque.match(/#[0-9a-fA-F]{3,8}\b/g) || []).length;
  const fuentesDuras = /Chakra Petch|JetBrains Mono/.test(bloque);
  /* computed style: la banda toma el acento del tema --th4-rgb */
  const th4 = getComputedStyle(document.documentElement).getPropertyValue('--th4-rgb').trim();
  const tab = document.querySelector('.empcard__tab');
  const cs = tab ? getComputedStyle(tab) : null;
  return {
    hexSueltos, fuentesDuras, th4,
    tabBg: cs ? cs.backgroundImage : null,
    tabColor: cs ? cs.color : null,
    tabFont: cs ? cs.fontFamily : null,
    bodyBg: getComputedStyle(document.querySelector('.empcard')).backgroundImage.slice(0, 60),
  };
});
check(colores.hexSueltos === 0, `8) colores hex sueltos en el bloque de la rejilla: ${colores.hexSueltos}`);
check(!colores.fuentesDuras, '8) fuentes duras Chakra/JetBrains en el bloque de la rejilla');
/* la banda clara nace del acento del tema: su gradiente computado lleva el
   canal --th4-rgb (147 197 253 en el tema azul) — el texto encima es el
   oscuro del tema (th3), exactamente la lógica de la referencia */
const canalTh4 = colores.th4.split(/\s+/).join(', ');
check(colores.th4.length > 0 && colores.tabBg && colores.tabBg.includes(colores.th4.split(' ')[0] + ', ' + colores.th4.split(' ')[1]),
  `8) la banda computa el acento claro del tema en su fondo: bg=${(colores.tabBg || '').slice(0, 90)}… th4=${colores.th4}`);
check(/Rajdhani/.test(colores.tabFont), `8) la banda usa la fuente deportiva registrada: ${colores.tabFont}`);
console.log(`8) tema: th4=${colores.th4}, banda color=${colores.tabColor}, hex sueltos=${colores.hexSueltos}`);

/* ========== capturas de la rejilla completa (el usuario la compara con
   la referencia — la semejanza visual la juzga él, regla del proyecto) ========== */
await page.screenshot({ path: outDir + '/empleados-grid-1920.png' });
await page.setViewportSize({ width: 1440, height: 900 });
await page.waitForTimeout(700);
await page.screenshot({ path: outDir + '/empleados-grid-1440.png' });
const columnas1440 = await page.evaluate(() => {
  const cards = Array.from(document.querySelectorAll('.empg__grid .empcard')).slice(0, 4);
  const xs = new Set(cards.map(c => Math.round(c.getBoundingClientRect().left)));
  return { distintasX: xs.size, ancho: document.querySelector('.empg__grid').clientWidth };
});
check(columnas1440.distintasX === 3,
  `capturas) la lectura de tres columnas se mantiene a 1440×900: ${columnas1440.distintasX} posiciones X distintas en las 4 primeras fichas`);
await page.setViewportSize({ width: 1920, height: 1080 });
await page.waitForTimeout(500);
console.log('capturas: empleados-grid-1920.png / empleados-grid-1440.png');

/* ========== 9) el submodal FICHA conserva la superficie viva de F1.3,
   ahora dentro del modal por pestañas de F4.1: la investigación activa
   vive en el strip siempre visible y las barras en la pestaña Resumen ========== */
await page.locator('.empcard[data-role="secretario"] [data-open="empleado"]').first().click();
await page.waitForTimeout(900);
const fichaModal = await page.evaluate(() => ({
  modalVisible: !document.querySelector('#modal').hidden,
  activo: document.querySelectorAll('#modal-body .empinv--active[data-node="sec.mercado.fundamentos"]').length,
  attrs: document.querySelectorAll('#modal-body .emp__attrbar').length,
  cancelar: document.querySelectorAll('#modal-body [data-action="cancel-research"][data-arg="secretario"]').length,
  investigar: document.querySelectorAll('#modal-body [data-action^="start-research"], #modal-body [data-action="start-research"]').length,
}));
check(fichaModal.modalVisible, '9) el submodal de ficha individual se abre sobre la pantalla');
check(fichaModal.activo === 1, `9) la investigación viva sigue en la ficha trasplantada: ${fichaModal.activo}`);
check(fichaModal.attrs >= 3, `9) barras valor/potencial en la ficha: ${fichaModal.attrs}`);
check(fichaModal.cancelar === 1, '9) cancelación armada disponible en la ficha');
console.log('9) submodal ficha: investigación viva en el strip, attrs y cancelación trasplantados');

/* ========== 9b) EL MODAL POR PESTAÑAS (F4.1) — esqueleto ARIA, teclado,
   contenido por pestaña y cancelación armada end-to-end por el strip ========== */
const esqueleto = await page.evaluate(() => {
  const tabs = Array.from(document.querySelectorAll('#modal-body .emp__tab'));
  const vivos = tabs.filter(b => b.getAttribute('aria-disabled') !== 'true');
  const apagados = tabs.filter(b => b.getAttribute('aria-disabled') === 'true');
  return {
    tablist: !!document.querySelector('#modal-body [role="tablist"][aria-label]'),
    total: tabs.length,
    vivos: vivos.map(b => b.id),
    apagados: apagados.map(b => b.id),
    apagadosConTip: apagados.filter(b => (b.dataset.tip || '').length > 10).length,
    apagadosSinControls: apagados.filter(b => !b.getAttribute('aria-controls')).length,
    roles: tabs.every(b => b.getAttribute('role') === 'tab'),
    seleccion: tabs.filter(b => b.getAttribute('aria-selected') === 'true').map(b => b.id),
    paneles: Array.from(document.querySelectorAll('#modal-body [role="tabpanel"]')).map(p => ({
      id: p.id, hidden: p.hidden, by: p.getAttribute('aria-labelledby'),
      emparejado: !!document.getElementById(p.getAttribute('aria-labelledby')),
    })),
    empptyPanels: ['rasgos', 'sinergias', 'historial', 'contrato'].filter(k => document.getElementById('empp-' + k)),
    stars: (document.querySelector('#modal-body .emp__stars') || {}).textContent || '',
    starsTip: (document.querySelector('#modal-body .emp__stars') || {}).dataset ? (document.querySelector('#modal-body .emp__stars').dataset.tip || '') : '',
    nivel: /Nivel/.test((document.querySelector('#modal-body .emp__role') || {}).textContent || ''),
    specEnCabecera: (document.querySelector('#modal-body .emp__role') || {}).textContent || '',
  };
});
check(esqueleto.tablist, '9b) el tablist existe con rol y aria-label');
check(esqueleto.total === 7, `9b) la cuenta del doc 10 son SIETE pestañas: ${esqueleto.total}`);
check(esqueleto.vivos.join(',') === 'empt-resumen,empt-arboles,empt-investigacion',
  `9b) las tres pestañas vivas desde F4.2 son Resumen, Árboles e Investigación activa: ${esqueleto.vivos.join(',')}`);
check(esqueleto.apagados.length === 4 && esqueleto.apagadosConTip === 4,
  `9b) cuatro pestañas deshabilitadas con tooltip honesto: ${esqueleto.apagados.length} apagadas, ${esqueleto.apagadosConTip} con tip`);
check(esqueleto.apagadosSinControls === 4, '9b) las deshabilitadas no apuntan a panel inexistente (sin aria-controls)');
check(esqueleto.empptyPanels.length === 0, `9b) las pestañas en construcción no tienen panel (contenido falso): ${esqueleto.empptyPanels.join(',')}`);
check(esqueleto.roles, '9b) todos los botones llevan role="tab"');
check(esqueleto.seleccion.join(',') === 'empt-resumen', `9b) la ficha aterriza en Resumen: ${esqueleto.seleccion.join(',')}`);
check(esqueleto.paneles.length === 3 && esqueleto.paneles.every(p => p.emparejado),
  `9b) tres paneles vivos con ids emparejados tab↔tabpanel: ${JSON.stringify(esqueleto.paneles.map(p => p.id))}`);
check(esqueleto.paneles.find(p => p.id === 'empp-resumen') && !esqueleto.paneles.find(p => p.id === 'empp-resumen').hidden
  && esqueleto.paneles.find(p => p.id === 'empp-investigacion').hidden
  && esqueleto.paneles.find(p => p.id === 'empp-arboles') && esqueleto.paneles.find(p => p.id === 'empp-arboles').hidden,
  '9b) Resumen visible y Árboles/Investigación ocultos al aterrizar');
check(/[★☆]/.test(esqueleto.stars) && esqueleto.stars.replace(/\s/g, '').length === 5,
  `9b) cabecera KPI con estrellas por aprendizaje: «${esqueleto.stars}»`);
check(esqueleto.starsTip.length > 10, '9b) el tooltip honesto de las estrellas explica qué reflejan');
check(!esqueleto.nivel, '9b) el «Nivel X/10» legado congelado salió de la cabecera');
check(/·/.test(esqueleto.specEnCabecera), `9b) la cabecera nombra puesto y especialidad: «${esqueleto.specEnCabecera.trim()}»`);
console.log(`9b) esqueleto: 7 pestañas (3 vivas), aria completo, estrellas ${esqueleto.stars}`);

/* contenido correcto en cada pestaña: Resumen lleva la especialidad con
   efecto y las barras; Investigación el catálogo operativo con la nota
   de la invariante y los disponibles deshabilitados por la activa */
const contenido = await page.evaluate(() => ({
  resumenAttrs: document.querySelectorAll('#empp-resumen .emp__attrbar').length,
  resumenSpec: document.querySelectorAll('#empp-resumen .emp__spec').length,
  invNota: (document.querySelector('#empp-investigacion .empinv__note') || {}).textContent || '',
  invDeshabilitados: Array.from(document.querySelectorAll('#empp-investigacion [data-action^="start-research"]')).filter(b => b.disabled).length,
  invOperativos: Array.from(document.querySelectorAll('#empp-investigacion [data-action^="start-research"]')).filter(b => !b.disabled).length,
  stripEnResumen: !!(document.querySelector('.empinv--strip') && document.querySelector('.empinv--strip').offsetParent),
}));
check(contenido.resumenAttrs >= 3, `9b) Resumen: barras valor/potencial: ${contenido.resumenAttrs}`);
check(contenido.resumenSpec === 1, '9b) Resumen: especialidad con efecto');
check(/una sola investigación/i.test(contenido.invNota), `9b) Investigación: la nota de la invariante nombra la única activa: «${contenido.invNota.slice(0, 60)}…»`);
check(contenido.invDeshabilitados >= 1 && contenido.invOperativos === 0,
  `9b) con la activa los disponibles se muestran deshabilitados (planificar sin esconder): ${contenido.invDeshabilitados} deshabilitados, ${contenido.invOperativos} operativos`);
check(contenido.stripEnResumen, '9b) el strip de la investigación es visible estando en Resumen');

/* navegación por teclado end-to-end: ArrowRight desde Resumen activa
   Árboles (viva desde F4.2) con el foco devuelto y el panel correcto;
   otra ArrowRight llega a Investigación saltando nada — las vivas son
   consecutivas — y End/Left completan el recorrido circular */
await page.locator('#empt-resumen').focus();
await page.keyboard.press('ArrowRight');
await page.waitForTimeout(650);
const tec0 = await page.evaluate(() => ({
  activa: (document.querySelector('.emp__tab.is-on') || {}).id,
  foco: document.activeElement ? document.activeElement.id : '',
  arbolesVisible: !document.querySelector('#empp-arboles').hidden,
  resumenOculto: document.querySelector('#empp-resumen').hidden,
}));
check(tec0.activa === 'empt-arboles' && tec0.foco === 'empt-arboles',
  `9b) ArrowRight activa Árboles (viva en F4.2) con foco devuelto: ${tec0.activa}`);
check(tec0.arbolesVisible && tec0.resumenOculto, '9b) el panel Árboles se muestra y Resumen se oculta');
await page.keyboard.press('ArrowRight');
await page.waitForTimeout(650);
const tec1 = await page.evaluate(() => ({
  activa: (document.querySelector('.emp__tab.is-on') || {}).id,
  foco: document.activeElement ? document.activeElement.id : '',
  sel: document.querySelector('#empt-investigacion') && document.querySelector('#empt-investigacion').getAttribute('aria-selected'),
  invVisible: !document.querySelector('#empp-investigacion').hidden,
  arbolesOculto: document.querySelector('#empp-arboles').hidden,
  stripVisible: !!(document.querySelector('.empinv--strip') && document.querySelector('.empinv--strip').offsetParent),
}));
check(tec1.activa === 'empt-investigacion' && tec1.sel === 'true',
  `9b) la segunda ArrowRight activa Investigación: ${tec1.activa} (aria-selected ${tec1.sel})`);
check(tec1.foco === 'empt-investigacion', `9b) el foco sobrevive al repintado en la pestaña activa: ${tec1.foco}`);
check(tec1.invVisible && tec1.arbolesOculto, '9b) el panel correcto se muestra y el otro se oculta');
check(tec1.stripVisible, '9b) el strip de la investigación sigue visible en la pestaña Investigación');
await page.keyboard.press('End');
await page.waitForTimeout(500);
const tecEnd = await page.evaluate(() => ({ activa: (document.querySelector('.emp__tab.is-on') || {}).id }));
check(tecEnd.activa === 'empt-investigacion',
  `9b) End va a la última pestaña OPERATIVA (las deshabilitadas no cuentan): ${tecEnd.activa}`);
await page.keyboard.press('ArrowRight');
await page.waitForTimeout(500);
const tecWrap = await page.evaluate(() => ({ activa: (document.querySelector('.emp__tab.is-on') || {}).id }));
check(tecWrap.activa === 'empt-resumen', `9b) el recorrido es circular: ArrowRight al final vuelve a Resumen: ${tecWrap.activa}`);
await page.keyboard.press('ArrowLeft');
await page.waitForTimeout(500);
const tecBack = await page.evaluate(() => ({ activa: (document.querySelector('.emp__tab.is-on') || {}).id, foco: document.activeElement ? document.activeElement.id : '' }));
check(tecBack.activa === 'empt-investigacion' && tecBack.foco === 'empt-investigacion',
  `9b) ArrowLeft vuelve a Investigación con foco: ${tecBack.activa}`);
console.log('9b) teclado: flechas saltan deshabilitadas, activación automática, foco devuelto, recorrido circular');

/* cancelación armada end-to-end POR EL STRIP con la pestaña Investigación
   activa: el primer clic arma nombrando lo invertido sin cancelar, el
   segundo ejecuta — research a null, el strip desaparece y los
   disponibles vuelven operativos. Después se reinicia por UI de verdad
   (clic en Investigar) y se rehace la cirugía de progreso para que la
   sección 10 encuentre la investigación viva con lo invertido que su
   panel de despido necesita. */
const btnCancelStrip = page.locator('#modal-body .empinv--strip [data-action="cancel-research"][data-arg="secretario"]').first();
check(await btnCancelStrip.count() === 1, '9b) el strip lleva el botón de cancelar');
await btnCancelStrip.click();
await page.waitForTimeout(500);
const armadoT = await page.evaluate(() => {
  const b = document.querySelector('.empinv--strip [data-action="cancel-research"][data-arg="secretario"]');
  return { armed: b && b.classList.contains('is-armed'), txt: b ? b.textContent : '', vivo: !!PCF.league.state.staff2.secretario.research };
});
check(armadoT.armed && armadoT.vivo, '9b) el primer clic del strip arma sin cancelar');
check(/invertidos/.test(armadoT.txt), `9b) el armado nombra lo invertido: «${armadoT.txt}»`);
await btnCancelStrip.click();
await page.waitForTimeout(800);
const trasCancelT = await page.evaluate(() => ({
  research: PCF.league.state.staff2.secretario.research,
  strip: document.querySelectorAll('#modal-body .empinv--strip').length,
  operativos: Array.from(document.querySelectorAll('#empp-investigacion [data-action^="start-research"]')).filter(b => !b.disabled).length,
  nota: !!document.querySelector('#empp-investigacion .empinv__note'),
}));
check(trasCancelT.research === null, '9b) el segundo clic cancela: research a null');
check(trasCancelT.strip === 0, '9b) el strip desaparece sin investigación activa');
check(trasCancelT.operativos >= 1 && !trasCancelT.nota,
  `9b) sin activa los disponibles vuelven operativos y la nota se retira: ${trasCancelT.operativos} operativos`);
/* reinicio real por UI y cirugía de progreso para la sección 10 */
await page.locator('#empp-investigacion [data-action="start-research"][data-arg="secretario:sec.mercado.fundamentos"]').first().click();
await page.waitForTimeout(800);
const reinicio = await page.evaluate(() => {
  const emp = PCF.league.state.staff2.secretario;
  if (!emp.research) return { ok: false };
  emp.research.leftWeeks = Math.max(1, emp.research.totalWeeks - 2);
  emp.research.paid = Math.round(emp.research.weeklyCost * 2 * 10) / 10;
  return { ok: true, node: emp.research.nodeId, strip: document.querySelectorAll('#modal-body .empinv--strip[data-node="sec.mercado.fundamentos"]').length };
});
check(reinicio.ok && reinicio.node === 'sec.mercado.fundamentos', '9b) la investigación se reinicia por UI tras cancelar (ciclo completo)');
check(reinicio.strip === 1, '9b) el strip vuelve con la investigación reiniciada');
await page.screenshot({ path: outDir + '/empleados-grid-ficha-tabs.png' });
await page.keyboard.press('Escape');
await page.waitForTimeout(700);
console.log('9b) cancelación armada end-to-end por el strip + reinicio real por UI — ciclo completo verificado');

/* ========== 9c) EL VISOR DEL ÁRBOL (F4.2) — diagrama contra el catálogo
   real, estados de un vistazo, detalle antes de invertir, filtros que
   resaltan sin recortar, zoom operativo y aprendido por cirugía.
   La 9b cerró el modal con Escape: la 9c reabre la ficha de verdad y la
   devuelve cerrada para la sección 10. La investigación reiniciada por
   UI en 9b sigue viva — el nodo en curso es real, no sembrado. ========== */
await page.locator('.empcard[data-role="secretario"] [data-open="empleado"]').first().click();
await page.waitForTimeout(900);
await page.locator('#empt-arboles').click();
await page.waitForTimeout(800);
const visor = await page.evaluate(() => {
  const T = window.STAFFTREE;
  const enRol = [];
  T.roles.secretario.branches.forEach(bid => T.branches[bid].nodes.forEach(nid => {
    const n = T.nodes[nid]; if (n && !n.legacy) enRol.push(nid);
  }));
  const esperadas = { all: 0, any: 0 };
  enRol.forEach(nid => {
    const n = T.nodes[nid];
    esperadas.all += ((n.requires && n.requires.all) || []).filter(x => T.nodes[x] && !T.nodes[x].legacy).length;
    esperadas.any += ((n.requires && n.requires.any) || []).filter(x => T.nodes[x] && !T.nodes[x].legacy).length;
  });
  return {
    catalogo: enRol.length,
    dom: document.querySelectorAll('.emptree__node').length,
    carriles: document.querySelectorAll('.emptree__lane').length,
    ramasCatalogo: T.roles.secretario.branches.length,
    aristas: document.querySelectorAll('.emptree__edge:not(.emptree__edge--any)').length,
    aristasAny: document.querySelectorAll('.emptree__edge--any').length,
    esperadas,
    chips: Array.from(document.querySelectorAll('.emptree__fchip')).map(c => c.dataset.arg),
    leyenda: (document.querySelector('.emptree__legend') || {}).textContent || '',
    hint: !!document.querySelector('.emptree__detail--hint'),
    zval: (document.querySelector('.emptree__zval') || {}).textContent || '',
    transform: document.querySelector('.emptree__canvas') ? document.querySelector('.emptree__canvas').style.transform : '',
    enCurso: document.querySelectorAll('.emptree__node--in-progress[data-arg="sec.mercado.fundamentos"]').length,
    progEnCurso: document.querySelectorAll('.emptree__node--in-progress .emptree__nprog i').length,
    disponibleGestion: document.querySelectorAll('.emptree__node--available[data-arg="sec.contratos.gestion"]').length,
    bloqueados: document.querySelectorAll('.emptree__node--blocked').length,
    tipBloqueado: (document.querySelector('.emptree__node--blocked[data-arg="sec.mercado.investigacion"]') || {}).dataset
      ? document.querySelector('.emptree__node--blocked[data-arg="sec.mercado.investigacion"]').dataset.tip || '' : '',
  };
});
check(visor.dom === visor.catalogo, `9c) el diagrama monta TODOS los nodos del catálogo del secretario: ${visor.dom}/${visor.catalogo}`);
check(visor.carriles === visor.ramasCatalogo, `9c) un carril por rama del catálogo: ${visor.carriles}/${visor.ramasCatalogo}`);
check(visor.aristas === visor.esperadas.all, `9c) aristas obligatorias = requisitos all del catálogo: ${visor.aristas}/${visor.esperadas.all}`);
check(visor.aristasAny === visor.esperadas.any && visor.aristasAny >= 2,
  `9c) aristas discontinuas = puertas any del catálogo (incluida la multi-rama): ${visor.aristasAny}/${visor.esperadas.any}`);
check(visor.chips.join(',') === 'todos,aprendidos,en curso,disponibles,bloqueados,avanzados+',
  `9c) los seis filtros reales en orden: ${visor.chips.join(',')}`);
check(/requisito obligatorio/.test(visor.leyenda) && /una de varias vías/.test(visor.leyenda),
  `9c) la leyenda honesta distingue obligatorio de puerta any: «${visor.leyenda.trim()}»`);
check(visor.hint, '9c) sin selección el detalle es la invitación honesta, nunca contenido falso');
check(visor.enCurso === 1 && visor.progEnCurso === 1,
  `9c) el nodo en curso con barra de progreso real: ${visor.enCurso} nodo, ${visor.progEnCurso} barra`);
check(visor.disponibleGestion === 1, '9c) la gestión de contratos (sin requisitos) está disponible');
check(visor.bloqueados >= 10, `9c) los bloqueados se distinguen como tales: ${visor.bloqueados}`);
check(/requiere/.test(visor.tipBloqueado), `9c) el bloqueado nombra el requisito que falta en su tooltip: «${visor.tipBloqueado}»`);
check(/scale\(0\.[0-9]+\)/.test(visor.transform) && parseInt(visor.zval) < 100,
  `9c) el zoom inicial ajusta al ancho (fit < 100% en el secretario): ${visor.zval} ${visor.transform}`);
console.log(`9c) diagrama: ${visor.dom} nodos, ${visor.carriles} carriles, ${visor.aristas}+${visor.aristasAny} aristas, zoom fit ${visor.zval}`);

/* detalle del disponible con la ADVERTENCIA previa a invertir: hay una
   activa y la acción llega deshabilitada nombrando lo invertido — la
   misma verdad de estado que la pestaña Investigación */
await page.locator('.emptree__node[data-arg="sec.contratos.gestion"]').first().click();
await page.waitForTimeout(650);
const det = await page.evaluate(() => ({
  sel: document.querySelectorAll('.emptree__node.is-sel[data-arg="sec.contratos.gestion"]').length,
  detail: !!document.querySelector('.emptree__detail:not(.emptree__detail--hint)'),
  txt: (document.querySelector('.emptree__detail') || {}).textContent || '',
  btnDisabled: (document.querySelector('.emptree__detail [data-action="start-research"]') || {}).disabled,
  btnArg: (document.querySelector('.emptree__detail [data-action="start-research"]') || {}).dataset
    ? document.querySelector('.emptree__detail [data-action="start-research"]').dataset.arg : '',
  chipsDetalle: document.querySelectorAll('.emptree__detail .emptree__chip').length,
}));
check(det.sel === 1 && det.detail, '9c) el clic selecciona el nodo y abre su detalle');
check(/semanas/.test(det.txt) && /total/.test(det.txt),
  `9c) el detalle muestra el presupuesto real (semanas · cuota · total): «${det.txt.replace(/\s+/g, ' ').slice(0, 170)}…»`);
check(det.btnDisabled === true && det.btnArg === 'secretario:sec.contratos.gestion',
  '9c) Investigar llega desde el diagrama con el MISMO data-action, deshabilitado por la invariante de la activa');
check(/invertidos/.test(det.txt) && /Fundamentos de mercado/.test(det.txt),
  `9c) la advertencia nombra la activa y lo ya invertido antes de invertir: «${det.txt.replace(/\s+/g, ' ').slice(-150)}»`);
check(det.chipsDetalle >= 3, `9c) el detalle lleva chips de rama, tier y estado: ${det.chipsDetalle}`);
check(/efecto real con este profesional: \d+%/.test(det.txt) && /escala con su/.test(det.txt),
  `9c) el detalle computa el efecto real con este profesional (doc 10): «${(det.txt.match(/efecto real[^·]{0,90}/) || [''])[0].trim()}»`);
console.log('9c) detalle del disponible: presupuesto real + advertencia de la activa con lo invertido');

/* detalle del bloqueado multi-requisito: requisitos desglosados con sus
   marcas y la puerta any explícita — la verdad de la puerta multi-rama */
await page.locator('.emptree__node[data-arg="sec.negociacion.maestro"]').first().click();
await page.waitForTimeout(650);
const detB = await page.evaluate(() => ({
  txt: (document.querySelector('.emptree__detail') || {}).textContent || '',
  miss: document.querySelectorAll('.emptree__detail .emptree__reqs li.is-miss').length,
  anyh: !!document.querySelector('.emptree__detail .emptree__anyh'),
  anys: document.querySelectorAll('.emptree__detail .emptree__reqs li.is-any').length,
  sinBoton: !document.querySelector('.emptree__detail [data-action="start-research"]'),
}));
check(/Requisitos/.test(detB.txt) && detB.miss >= 2,
  `9c) el bloqueado desglosa sus requisitos pendientes: ${detB.miss} con marca de falta`);
check(detB.anyh && detB.anys === 2,
  `9c) la puerta any se muestra desglosada («al menos una de estas vías», dos opciones): ${detB.anys}`);
check(detB.sinBoton, '9c) el bloqueado no ofrece investigar — no se puede invertir en lo bloqueado');
console.log('9c) detalle del bloqueado: requisitos con marca + puerta any desglosada, sin acción imposible');

/* deselección por toggle: repetir el clic devuelve la invitación */
await page.locator('.emptree__node[data-arg="sec.negociacion.maestro"]').first().click();
await page.waitForTimeout(600);
const toggle = await page.evaluate(() => ({
  sel: document.querySelectorAll('.emptree__node.is-sel').length,
  hint: !!document.querySelector('.emptree__detail--hint'),
}));
check(toggle.sel === 0 && toggle.hint, '9c) repetir el clic deselecciona y el detalle vuelve a la invitación');

/* filtros: resaltado que atenúa, NUNCA recorte — la cuenta de nodos no
   se mueve con ningún filtro (doc 10: no recortar el árbol) */
await page.locator('[data-action="emp-tree-filter"][data-arg="bloqueados"]').first().click();
await page.waitForTimeout(600);
const filtro = await page.evaluate(() => ({
  total: document.querySelectorAll('.emptree__node').length,
  dim: document.querySelectorAll('.emptree__node.is-dim').length,
  noDimBloq: document.querySelectorAll('.emptree__node--blocked:not(.is-dim)').length,
  chipOn: (document.querySelector('.emptree__fchip.is-on') || {}).dataset
    ? document.querySelector('.emptree__fchip.is-on').dataset.arg : '',
}));
check(filtro.total === visor.catalogo, `9c) el filtro no recorta nodos: ${filtro.total}/${visor.catalogo} con «bloqueados»`);
check(filtro.chipOn === 'bloqueados' && filtro.noDimBloq >= 10 && filtro.dim >= 2,
  `9c) «bloqueados» resalta los suyos y atenúa el resto: ${filtro.noDimBloq} resaltados, ${filtro.dim} atenuados`);
await page.locator('[data-action="emp-tree-filter"][data-arg="todos"]').first().click();
await page.waitForTimeout(600);
const filtroOff = await page.evaluate(() => ({
  dim: document.querySelectorAll('.emptree__node.is-dim').length,
  total: document.querySelectorAll('.emptree__node').length,
}));
check(filtroOff.dim === 0 && filtroOff.total === visor.catalogo, '9c) «todos» devuelve el árbol entero sin atenuar');
console.log('9c) filtros: resaltado honesto sin recorte, la cuenta nunca se mueve');

/* zoom operativo: los botones cambian la escala y el porcentaje, fit
   devuelve el ajuste automático, y el ctrl+rueda sobre el lienzo actúa
   como el gesto estándar de los visores */
await page.locator('[data-action="emp-tree-zoom"][data-arg="in"]').first().click();
await page.waitForTimeout(550);
const zIn = await page.evaluate(() => ({
  z: (document.querySelector('.emptree__zval') || {}).textContent,
  tr: document.querySelector('.emptree__canvas').style.transform,
}));
check(parseInt(zIn.z) > parseInt(visor.zval), `9c) el botón + acerca: ${visor.zval} → ${zIn.z} (${zIn.tr})`);
await page.locator('[data-action="emp-tree-zoom"][data-arg="fit"]').first().click();
await page.waitForTimeout(550);
const zFit = await page.evaluate(() => ({ z: (document.querySelector('.emptree__zval') || {}).textContent }));
check(zFit.z === visor.zval, `9c) fit devuelve el ajuste automático: ${zFit.z} = ${visor.zval}`);
/* ctrl+rueda sobre el viewport: el gesto estándar — subir acerca */
const vpBox = await page.locator('.emptree__viewport').first().boundingBox();
await page.mouse.move(vpBox.x + vpBox.width / 2, vpBox.y + vpBox.height / 2);
await page.keyboard.down('Control');
await page.mouse.wheel(0, -240);
await page.keyboard.up('Control');
await page.waitForTimeout(550);
const zWheel = await page.evaluate(() => ({ z: (document.querySelector('.emptree__zval') || {}).textContent }));
check(parseInt(zWheel.z) > parseInt(zFit.z), `9c) ctrl+rueda sobre el lienzo acerca como el gesto estándar: ${zFit.z} → ${zWheel.z}`);
await page.locator('[data-action="emp-tree-zoom"][data-arg="fit"]').first().click();
await page.waitForTimeout(500);
console.log('9c) zoom: botones discretos, fit automático y ctrl+rueda operativos');

/* scroll interno real: el viewport desplaza sin romper el modal — el
   carril de contratos vive bajo el pliegue en el secretario */
const scrollOk = await page.evaluate(() => {
  const vp = document.querySelector('.emptree__viewport');
  if (!vp) return { ok: false };
  /* los clics previos de playwright pueden haber dejado el viewport ya
     desplazado al máximo (auto-scroll al pulsar nodos): se resetea a 0
     antes de medir el desplazamiento, honesto y determinista */
  vp.scrollTop = 0;
  const antes = vp.scrollTop;
  vp.scrollTop = 220;
  return { ok: vp.scrollTop > antes, scrollHeight: vp.scrollHeight, clientHeight: vp.clientHeight };
});
check(scrollOk.ok && scrollOk.scrollHeight > scrollOk.clientHeight,
  `9c) scroll interno vertical operativo: lienzo ${scrollOk.scrollHeight}px en viewport ${scrollOk.clientHeight}px`);
/* (horizontal no se ejerce aquí: al zoom fit el lienzo ajusta al ancho por
   definición — la prueba honesta del gesto horizontal es el ctrl+rueda ya
   verificado, y el vertical demuestra la mecánica de scroll interno) */

/* el aprendido por cirugía honesta: la gestión de contratos entra en
   knowledge y el diagrama lo pinta con la marca dorada, y su dependiente
   se vuelve disponible — los estados reaccionan al conocimiento real */
const cirugiaTree = await page.evaluate(() => {
  const emp = PCF.league.state.staff2.secretario;
  if (emp.knowledge.indexOf('sec.contratos.gestion') < 0) emp.knowledge.push('sec.contratos.gestion');
  return { ok: emp.knowledge.indexOf('sec.contratos.gestion') >= 0 };
});
check(cirugiaTree.ok, '9c) la cirugía de aprendizaje cuajó');
await page.locator('#empt-resumen').click();
await page.waitForTimeout(500);
await page.locator('#empt-arboles').click();
await page.waitForTimeout(700);
const aprendido = await page.evaluate(() => ({
  oro: document.querySelectorAll('.emptree__node--acquired[data-arg="sec.contratos.gestion"]').length,
  marca: (document.querySelector('.emptree__node--acquired[data-arg="sec.contratos.gestion"] .emptree__nstate') || {}).textContent || '',
  dependiente: document.querySelectorAll('.emptree__node--available[data-arg="sec.contratos.renovaciones"]').length,
  enCursoSigue: document.querySelectorAll('.emptree__node--in-progress[data-arg="sec.mercado.fundamentos"]').length,
}));
check(aprendido.oro === 1 && /✓/.test(aprendido.marca),
  `9c) el aprendido se distingue con su marca dorada: «${aprendido.marca.trim()}»`);
check(aprendido.dependiente === 1, '9c) su dependiente pasa a disponible — el DAG reacciona al conocimiento real');
check(aprendido.enCursoSigue === 1, '9c) la investigación activa sigue pintada en curso tras la cirugía');
await page.screenshot({ path: outDir + '/empleados-grid-arboles.png' });
console.log('9c) estados vivos: aprendido dorado, dependiente liberado, en curso intacto');
await page.keyboard.press('Escape');
await page.waitForTimeout(700);

/* ========== 10) DESPEDIR armado: primer clic explica, segundo ejecuta ========== */
const fireBtn = page.locator('.empcard[data-role="secretario"] [data-action="fire-staff"]').first();
check(await fireBtn.count() === 1, '10) no existe el botón despedir del secretario en la rejilla');
const estadoAntes = await page.evaluate(() => ({ vivo: !!PCF.league.state.staff2.secretario }));
await fireBtn.click();
await page.waitForTimeout(600);
const armado = await page.evaluate(() => {
  const b = document.querySelector('.empcard[data-role="secretario"] [data-action="fire-staff"]');
  const panel = document.querySelector('.empcard[data-role="secretario"] .empcf');
  return {
    armed: b && b.classList.contains('is-armed'),
    txt: b ? b.textContent.trim() : '',
    vivo: !!PCF.league.state.staff2.secretario,
    panelVisible: panel && !panel.hidden,
    panelTxt: panel ? panel.textContent : '',
  };
});
check(armado.armed, '10) el primer clic arma el botón de despido');
check(armado.vivo, '10) el primer clic NO despide: el secretario sigue en el club');
check(armado.panelVisible, '10) el panel de la verdad se despliega en la tarjeta');
check(/Indemnización/.test(armado.panelTxt), `10) el panel nombra la indemnización: «${armado.panelTxt.slice(0, 90)}…»`);
check(/Dejan de rendir|Sin efectos activos/.test(armado.panelTxt),
  `10) el panel nombra los efectos que se pierden: «${armado.panelTxt.slice(0, 140)}…»`);
check(/investigación en curso/.test(armado.panelTxt) && /no se recuperan/.test(armado.panelTxt),
  `10) el panel anuncia la muerte de la investigación sin reembolso: «${armado.panelTxt.slice(-160)}»`);
/* captura del momento armado: la evidencia visual de la prueba 13 — la
   verdad completa dentro de la tarjeta antes de consumir la decisión */
await page.evaluate(() => {
  document.querySelector('.empcard[data-role="secretario"]').scrollIntoView({ block: 'center' });
});
await page.waitForTimeout(400);
await page.screenshot({ path: outDir + '/empleados-grid-confirmacion.png' });
await fireBtn.click();
await page.waitForTimeout(900);
const despues = await page.evaluate(() => ({
  vivo: !!PCF.league.state.staff2.secretario,
  vacante: !!document.querySelector('.empcard--vacant[data-role="secretario"]'),
  noticiaFuego: PCF.league.state.news.some(n => n.key === '{name} deja de ser el {role} del club tras su despido. La indemnización asciende a {n} millones.'),
  noticiaMuerte: PCF.league.state.news.some(n => n.key.indexOf('La investigación «{node}» de {name} muere con su salida del club') === 0),
}));
check(!despues.vivo, '10) el segundo clic ejecuta el despido');
check(despues.vacante, '10) la ficha del secretario pasa a vacante en la rejilla');
check(despues.noticiaFuego, '10) noticia del despido con indemnización en el diario');
check(despues.noticiaMuerte, '10) la muerte documentada de la investigación se emite (F1.5) — la confirmación la anunció, la noticia la certifica');
await page.screenshot({ path: outDir + '/empleados-grid-despido.png' });
console.log('10) despido armado: explicado en el primer clic, ejecutado en el segundo, noticias certificadas');

/* ========== 11) contratación end-to-end desde la vacante ========== */
await page.locator('.empcard--vacant[data-role="secretario"] [data-open="contratar"]').first().click();
await page.waitForTimeout(900);
const bolsa = await page.evaluate(() => ({
  modalVisible: !document.querySelector('#modal').hidden,
  candidatos: document.querySelectorAll('#modal-body .empcand').length,
  fichar: document.querySelectorAll('#modal-body [data-action="hire-staff"]').length,
  titulo: (document.querySelector('#modal-title') || {}).textContent || '',
}));
check(bolsa.modalVisible, '11) la bolsa se abre como submodal sobre la pantalla');
check(bolsa.candidatos === 3, `11) tres candidatos reales en la bolsa: ${bolsa.candidatos}`);
check(bolsa.fichar === 3, `11) un fichar por candidato: ${bolsa.fichar}`);
const hireBtn = page.locator('#modal-body [data-action="hire-staff"][data-arg="secretario:0"]').first();
await hireBtn.click();
await page.waitForTimeout(600);
const armadoHire = await page.evaluate(() => {
  const b = document.querySelector('[data-action="hire-staff"][data-arg="secretario:0"]');
  const cand = b && b.closest('.empcand');
  const panel = cand && cand.querySelector('.empcf');
  return {
    armed: b && b.classList.contains('is-armed'),
    vivo: !!PCF.league.state.staff2.secretario,
    panelVisible: panel && !panel.hidden,
    panelTxt: panel ? panel.textContent : '',
  };
});
check(armadoHire.armed && !armadoHire.vivo, '11) el primer clic de fichar arma sin consumir la operación');
check(armadoHire.panelVisible && /Coste de la firma/.test(armadoHire.panelTxt),
  `11) el panel de fichar explica el coste total: «${(armadoHire.panelTxt || '').slice(0, 90)}…»`);
check(armadoHire.panelVisible && /especialidad/.test(armadoHire.panelTxt),
  '11) el panel nombra la especialidad que rinde al fichar');
await hireBtn.click();
await page.waitForTimeout(1000);
const trasFichar = await page.evaluate(() => ({
  vivo: !!PCF.league.state.staff2.secretario,
  modalCerrado: document.querySelector('#modal').hidden,
  ocupada: !!document.querySelector('.empcard[data-role="secretario"]:not(.empcard--vacant)'),
  noticia: PCF.league.state.news.some(n => n.key === '{name} es el nuevo {role} del club. Firma por {y} temporadas.'),
}));
check(trasFichar.vivo, '11) el segundo clic ficha al profesional');
check(trasFichar.modalCerrado, '11) el submodal de la bolsa se cierra solo al consumirse');
check(trasFichar.ocupada, '11) la ficha del secretario vuelve ocupada en la rejilla');
check(trasFichar.noticia, '11) noticia del fichaje en el diario');
await page.screenshot({ path: outDir + '/empleados-grid-contratado.png' });
console.log('11) contratación end-to-end: vacante → bolsa → armado explicado → profesional en su puesto');

/* ========== 12) VOLVER nativo devuelve al desk ========== */
await page.locator('.empg-bottom [data-action="close-screen"]').first().click();
await page.waitForTimeout(1100);
const vuelta = await page.evaluate(() => ({
  screenHidden: document.querySelector('#screen').hidden,
  modalHidden: document.querySelector('#modal').hidden,
}));
check(vuelta.screenHidden, '12) VOLVER cierra la pantalla y devuelve al desk');
console.log('12) VOLVER nativo verificado');

/* ========== 12b) INVESTIGAR DE VERDAD DESDE EL DIAGRAMA (F4.2): el
   secretario recién contratado no tiene activa ni aprendizajes — el clic
   en Investigar del detalle del árbol arranca la investigación real y el
   visor repinta el nodo en curso. La acción duplicada comparte la misma
   verdad de estado que la pestaña Investigación, verificado al revés:
   aquí la invariante NO bloquea porque no hay activa. ========== */
await page.locator('.row[data-open="empleados"]:visible').first().click();
await page.waitForTimeout(1100);
await page.locator('.empcard[data-role="secretario"] [data-open="empleado"]').first().click();
await page.waitForTimeout(900);
await page.locator('#empt-arboles').click();
await page.waitForTimeout(700);
await page.locator('.emptree__node[data-arg="sec.mercado.fundamentos"]').first().click();
await page.waitForTimeout(600);
const preInvest = await page.evaluate(() => ({
  btnDisabled: (document.querySelector('.emptree__detail [data-action="start-research"]') || {}).disabled,
  sinWarn: !document.querySelector('.emptree__detail .emptree__warn'),
  activaAntes: !!(PCF.league.state.staff2.secretario || {}).research,
}));
check(preInvest.btnDisabled === false && !preInvest.activaAntes,
  '12b) sin investigación activa el Investigar del diagrama llega habilitado');
check(preInvest.sinWarn, '12b) sin activa no hay advertencia — la contrapartida solo se nombra cuando existe');
await page.locator('.emptree__detail [data-action="start-research"][data-arg="secretario:sec.mercado.fundamentos"]').first().click();
await page.waitForTimeout(800);
const postInvest = await page.evaluate(() => {
  const emp = PCF.league.state.staff2.secretario;
  return {
    arrancada: emp && emp.research && emp.research.nodeId === 'sec.mercado.fundamentos',
    nodeEnCurso: document.querySelectorAll('.emptree__node--in-progress[data-arg="sec.mercado.fundamentos"]').length,
    stripEnModal: document.querySelectorAll('#modal-body .empinv--strip[data-node="sec.mercado.fundamentos"]').length,
    detalleCurso: (document.querySelector('.emptree__detail .emptree__curso') || {}).textContent || '',
  };
});
check(postInvest.arrancada, '12b) el clic en Investigar del diagrama arranca la investigación real');
check(postInvest.nodeEnCurso === 1, '12b) el visor repinta el nodo en curso tras arrancar');
check(postInvest.stripEnModal === 1, '12b) el strip siempre visible recoge la activa — una sola verdad de estado');
check(/semana/.test(postInvest.detalleCurso) && /invertidos/.test(postInvest.detalleCurso),
  `12b) el detalle del nodo en curso muestra el progreso real: «${postInvest.detalleCurso.trim()}»`);
await page.keyboard.press('Escape');
await page.waitForTimeout(600);
await page.locator('.empg-bottom [data-action="close-screen"]').first().click();
await page.waitForTimeout(900);
console.log('12b) Investigar desde el diagrama: arranque real, repintado en curso y strip coherente');

/* ========== resultado ========== */
console.log('');
if (errors.length) { console.log('ERRORES DE PÁGINA:'); errors.forEach(e => console.log('  ' + e)); }
if (fails.length) { console.log('FALLOS:'); fails.forEach(f => console.log('  ✗ ' + f)); }
else if (!errors.length) console.log('SMOKE-EMPLEADOS-GRID: TODO VERDE');
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
