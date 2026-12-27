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
   EXTENDIDO F4.3 (2026-12-20): las cuatro pestañas restantes cobran vida
   — el modal queda COMPLETO con las siete del doc 10. La 9b se adapta a
   la verdad nueva: SIETE pestañas vivas, CERO deshabilitadas (muertos
   los tooltips de «entrega próxima» y el propio concepto de pestaña en
   construcción), siete paneles emparejados, el recorrido de teclado
   completo hasta Contrato. La sección 9d nueva verifica cada pestaña
   contra la verdad del motor: Historial monta TODOS los eventos de
   emp.history (conteo exacto, nunca cifra mágica) con la cronología real
   que la propia sesión produce — iniciada/cancelada/reiniciada por UI
   más la semilla honesta del fichaje previo al registro —, reciente
   primero y con las fechas legibles del calendario; Rasgos y talento lee
   las características reales ordenadas por techo con la AFINIDAD del
   motor recomputada en vivo contra STAFF.affinityMod (jamás copia del
   cálculo), las universales con consumidor y el cierre honesto de los
   rasgos inexistentes; Sinergias es el estado honesto documentado del
   doc 04 — la verdad sin decoración y cero contenido simulado —; y
   Contrato lee sueldo, años, indemnización exacta recomputada con
   STAFF.severance, nota de renovación y jubilación contra el empleado
   real, con el pie que conecta la lectura con las decisiones del pie de
   ficha. Las cantidades monetarias se contrastan en formato es-ES (el
   harness corre siempre en español primero).
   EXTENDIDO F4.4 (2026-12-21): el comparador titular↔candidato del doc
   10 vive en la bolsa de empleo. La sección 11 ejercita la bolsa de la
   vacante en sus DOS vistas: la conmutación Tarjetas|Comparación con la
   gramática nativa de las comptabs (la activa es la píldora
   deshabilitada), la tabla dimensional con la verdad homogénea del
   primer candidato recomputada contra el motor (atributos valor·techo
   con la afinidad de STAFF.affinityMod — jamás copia del cálculo —,
   universales, cobertura de ramas contra el catálogo real del oficio,
   conocimientos que faltan, jubilación, sueldo y coste de la firma con
   la conversión de vista exacta de mMoney1 — eraK incluida —) y el
   fichaje end-to-end consumido DESDE la tabla (armado explicado en el
   cfbox compartido del comparador y segunda activación). La sección 13
   nueva verifica el modo ocupado sobre el médico (que ninguna otra
   sección toca): el comparador se abre desde el pie de la ficha con
   cuatro columnas —titular primero con su marca, sin acciones de fichar
   ni conmutación—, la nota con la indemnización exacta recomputada con
   STAFF.severance y el coste total del cambio (firma+indemnización) al
   céntimo por candidato; y la invariante de honestidad del mercado
   estable: los candidatos comparados con el puesto ocupado son los
   MISMOS que esperan en la bolsa tras despedir al titular (nombres en
   orden idéntico — despedir ya no regenera la bolsa).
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
  const apagados = tabs.filter(b => b.getAttribute('aria-disabled') === 'true');
  return {
    tablist: !!document.querySelector('#modal-body [role="tablist"][aria-label]'),
    total: tabs.length,
    vivos: tabs.map(b => b.id),
    apagados: apagados.length,
    conControls: tabs.filter(b => b.getAttribute('aria-controls')).length,
    roles: tabs.every(b => b.getAttribute('role') === 'tab'),
    seleccion: tabs.filter(b => b.getAttribute('aria-selected') === 'true').map(b => b.id),
    paneles: Array.from(document.querySelectorAll('#modal-body [role="tabpanel"]')).map(p => ({
      id: p.id, hidden: p.hidden, by: p.getAttribute('aria-labelledby'),
      emparejado: !!document.getElementById(p.getAttribute('aria-labelledby')),
    })),
    stars: (document.querySelector('#modal-body .emp__stars') || {}).textContent || '',
    starsTip: (document.querySelector('#modal-body .emp__stars') || {}).dataset ? (document.querySelector('#modal-body .emp__stars').dataset.tip || '') : '',
    nivel: /Nivel/.test((document.querySelector('#modal-body .emp__role') || {}).textContent || ''),
    specEnCabecera: (document.querySelector('#modal-body .emp__role') || {}).textContent || '',
  };
});
check(esqueleto.tablist, '9b) el tablist existe con rol y aria-label');
check(esqueleto.total === 7, `9b) la cuenta del doc 10 son SIETE pestañas: ${esqueleto.total}`);
check(esqueleto.apagados === 0,
  `9b) CERO pestañas deshabilitadas desde F4.3 — muerto el concepto de pestaña en construcción: ${esqueleto.apagados}`);
check(esqueleto.vivos.join(',') === 'empt-resumen,empt-arboles,empt-investigacion,empt-rasgos,empt-sinergias,empt-historial,empt-contrato',
  `9b) las SIETE pestañas vivas en el orden del doc 10: ${esqueleto.vivos.join(',')}`);
check(esqueleto.conControls === 7, `9b) las siete apuntan a su panel con aria-controls: ${esqueleto.conControls}`);
check(esqueleto.roles, '9b) todos los botones llevan role="tab"');
check(esqueleto.seleccion.join(',') === 'empt-resumen', `9b) la ficha aterriza en Resumen: ${esqueleto.seleccion.join(',')}`);
check(esqueleto.paneles.length === 7 && esqueleto.paneles.every(p => p.emparejado),
  `9b) SIETE paneles vivos con ids emparejados tab↔tabpanel: ${JSON.stringify(esqueleto.paneles.map(p => p.id))}`);
check(esqueleto.paneles.find(p => p.id === 'empp-resumen') && !esqueleto.paneles.find(p => p.id === 'empp-resumen').hidden
  && esqueleto.paneles.filter(p => p.id !== 'empp-resumen').every(p => p.hidden),
  '9b) Resumen visible y los otros seis ocultos al aterrizar');
check(/[★☆]/.test(esqueleto.stars) && esqueleto.stars.replace(/\s/g, '').length === 5,
  `9b) cabecera KPI con estrellas por aprendizaje: «${esqueleto.stars}»`);
check(esqueleto.starsTip.length > 10, '9b) el tooltip honesto de las estrellas explica qué reflejan');
check(!esqueleto.nivel, '9b) el «Nivel X/10» legado congelado salió de la cabecera');
check(/·/.test(esqueleto.specEnCabecera), `9b) la cabecera nombra puesto y especialidad: «${esqueleto.specEnCabecera.trim()}»`);
console.log(`9b) esqueleto: 7 pestañas TODAS vivas (F4.3), aria completo, estrellas ${esqueleto.stars}`);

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
   Árboles con el foco devuelto y el panel correcto; otra ArrowRight
   llega a Investigación; desde F4.3 el recorrido es COMPLETO — End va a
   Contrato (la última de verdad: ya no hay deshabilitadas que saltar),
   el wrap vuelve a Resumen y ArrowLeft regresa a Contrato. El ciclo de
   cancelación necesita el panel Investigación visible: se activa al
   final del recorrido antes de operar. */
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
  `9b) ArrowRight activa Árboles con foco devuelto: ${tec0.activa}`);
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
const tecEnd = await page.evaluate(() => ({
  activa: (document.querySelector('.emp__tab.is-on') || {}).id,
  ctVisible: !document.querySelector('#empp-contrato').hidden,
}));
check(tecEnd.activa === 'empt-contrato' && tecEnd.ctVisible,
  `9b) End va a Contrato, la última pestaña de verdad (F4.3: ya no hay deshabilitadas): ${tecEnd.activa}`);
await page.keyboard.press('ArrowRight');
await page.waitForTimeout(500);
const tecWrap = await page.evaluate(() => ({ activa: (document.querySelector('.emp__tab.is-on') || {}).id }));
check(tecWrap.activa === 'empt-resumen', `9b) el recorrido es circular: ArrowRight al final vuelve a Resumen: ${tecWrap.activa}`);
await page.keyboard.press('ArrowLeft');
await page.waitForTimeout(500);
const tecBack = await page.evaluate(() => ({ activa: (document.querySelector('.emp__tab.is-on') || {}).id, foco: document.activeElement ? document.activeElement.id : '' }));
check(tecBack.activa === 'empt-contrato' && tecBack.foco === 'empt-contrato',
  `9b) ArrowLeft desde Resumen regresa a Contrato con foco (el ciclo completo): ${tecBack.activa}`);
console.log('9b) teclado: recorrido completo de las siete, activación automática, foco devuelto, circular');
/* el ciclo de cancelación/reinicio opera sobre el panel Investigación:
   se activa de verdad antes de operar (el recorrido terminó en Contrato) */
await page.locator('#empt-investigacion').click();
await page.waitForTimeout(600);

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
  const a = document.querySelector('.appcf');
  return { modal: !!a, txt: a ? a.textContent : '', vivo: !!PCF.league.state.staff2.secretario.research };
});
check(armadoT.modal && armadoT.vivo, '9b) el clic del strip abre el modal de confirmación sin cancelar');
check(/invertidos/.test(armadoT.txt), `9b) el modal nombra lo invertido: «${armadoT.txt.slice(0, 110)}…»`);
await page.locator('.appcf [data-appcf="yes"]').click();
await page.waitForTimeout(800);
const trasCancelT = await page.evaluate(() => ({
  research: PCF.league.state.staff2.secretario.research,
  strip: document.querySelectorAll('#modal-body .empinv--strip').length,
  operativos: Array.from(document.querySelectorAll('#empp-investigacion [data-action^="start-research"]')).filter(b => !b.disabled).length,
  nota: !!document.querySelector('#empp-investigacion .empinv__note'),
}));
check(trasCancelT.research === null, '9b) la confirmación del modal cancela: research a null');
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
  /* el detalle compacto lleva el dato en la píldora y la frase completa
     («efecto real con este profesional: NN% — escala con su X y su
     experiencia») en el data-tip — se lee el tooltip, la verdad entera */
  fxTip: (document.querySelector('.emptree__detail .emptree__stat--fx') || {}).dataset
    ? (document.querySelector('.emptree__detail .emptree__stat--fx').dataset.tip || '') : '',
}));
check(det.sel === 1 && det.detail, '9c) el clic selecciona el nodo y abre su detalle');
check(/semanas/.test(det.txt) && /total/.test(det.txt),
  `9c) el detalle muestra el presupuesto real (semanas · cuota · total): «${det.txt.replace(/\s+/g, ' ').slice(0, 170)}…»`);
check(det.btnDisabled === true && det.btnArg === 'secretario:sec.contratos.gestion',
  '9c) Investigar llega desde el diagrama con el MISMO data-action, deshabilitado por la invariante de la activa');
check(/invertidos/.test(det.txt) && /Fundamentos de mercado/.test(det.txt),
  `9c) la advertencia nombra la activa y lo ya invertido antes de invertir: «${det.txt.replace(/\s+/g, ' ').slice(-150)}»`);
check(det.chipsDetalle >= 3, `9c) el detalle lleva chips de rama, tier y estado: ${det.chipsDetalle}`);
check(/efecto real con este profesional: \d+%/.test(det.fxTip) && /escala con su/.test(det.fxTip),
  `9c) el detalle computa el efecto real con este profesional (doc 10): «${det.fxTip.trim()}»`);
console.log('9c) detalle del disponible: presupuesto real + advertencia de la activa con lo invertido');

/* detalle del bloqueado multi-requisito: requisitos desglosados con sus
   marcas y la puerta any explícita — la verdad de la puerta multi-rama */
await page.locator('.emptree__node[data-arg="sec.negociacion.maestro"]').first().click();
await page.waitForTimeout(650);
const detB = await page.evaluate(() => {
  /* los requisitos van en línea como chips .emptree__rq (is-ok/is-miss)
     y la puerta any se marca con .emptree__anyh seguido de sus opciones */
  const anyh = document.querySelector('.emptree__detail .emptree__anyh');
  let anys = 0;
  for (let e = anyh && anyh.nextElementSibling; e; e = e.nextElementSibling)
    if (e.classList.contains('emptree__rq')) anys++;
  return {
    txt: (document.querySelector('.emptree__detail') || {}).textContent || '',
    miss: document.querySelectorAll('.emptree__detail .emptree__rq.is-miss').length,
    anyh: !!anyh, anys,
    sinBoton: !document.querySelector('.emptree__detail [data-action="start-research"]'),
  };
});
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

/* ========== 9d) LAS CUATRO PESTAÑAS DE F4.3 — Historial con la cronología
   real que la propia sesión produjo (iniciada por cirugía de motor,
   cancelada y reiniciada por UI en 9b, semilla del fichaje previo al
   registro), Rasgos con el dato innato contra affinityMod del motor,
   Sinergias en estado honesto y Contrato contra la verdad contractual.
   El secretario sigue siendo el de la plantilla inicial — su historia es
   rica y determinista por construcción del harness. ========== */
await page.locator('.empcard[data-role="secretario"] [data-open="empleado"]').first().click();
await page.waitForTimeout(900);

/* — Historial: la cronología real, reciente primero — */
await page.locator('#empt-historial').click();
await page.waitForTimeout(650);
const hist = await page.evaluate(() => {
  const emp = PCF.league.state.staff2.secretario;
  const rows = Array.from(document.querySelectorAll('#empp-historial .emph__row'));
  return {
    motor: (emp.history || []).map(h => h.type),
    dom: rows.length,
    txts: rows.map(r => (r.querySelector('.emph__txt') || {}).textContent || ''),
    whens: rows.map(r => (r.querySelector('.emph__when') || null) ? r.querySelector('.emph__when').textContent : null),
    visible: !document.querySelector('#empp-historial').hidden,
  };
});
check(hist.visible, '9d) la pestaña Historial se muestra al activarla');
check(hist.dom === hist.motor.length && hist.dom === 4,
  `9d) el historial monta TODOS los eventos del motor (conteo exacto): ${hist.dom}/${hist.motor.length}`);
check(hist.motor.join(',') === 'fichaje-legado,investigacion-iniciada,investigacion-cancelada,investigacion-iniciada',
  `9d) la cronología del motor es la que la sesión produjo de verdad: ${hist.motor.join(',')}`);
check(/Empezó a investigar/.test(hist.txts[0]) && /Fundamentos de mercado/.test(hist.txts[0]),
  `9d) reciente primero: el reinicio de 9b encabeza la cronología: «${hist.txts[0]}»`);
check(/Jornada|Domingo|de 20\d\d/.test(hist.whens[0] || ''),
  `9d) los eventos llevan fecha legible del calendario real: «${hist.whens[0]}»`);
check(/no se recuperaron/.test(hist.txts[1]) && /\d/.test(hist.txts[1]),
  `9d) la cancelación honesta nombra lo invertido que se pierde: «${hist.txts[1]}»`);
check(/Empezó a investigar/.test(hist.txts[2]),
  `9d) el arranque original (cirugía de motor) figura en su lugar: «${hist.txts[2]}»`);
check(/Fichaje anterior al registro/.test(hist.txts[3]) && hist.whens[3] === null,
  `9d) la semilla honesta del fichaje previo cierra la lista sin fecha inventada: «${hist.txts[3]}» (sin chip)`);
console.log(`9d) historial: ${hist.dom} eventos reales, reciente primero, fechas legibles`);

/* — Rasgos y talento: el dato innato real contra el motor — */
await page.locator('#empt-rasgos').click();
await page.waitForTimeout(650);
const rasgos = await page.evaluate(() => {
  const emp = PCF.league.state.staff2.secretario;
  /* recomputación en vivo de la verdad del motor, jamás copia del cálculo:
     misma ordenación (pot desc), mismo formato de variación de semanas */
  const esperado = Object.entries(emp.attrs).sort((a, b) => b[1].pot - a[1].pot).map(([k, a]) => {
    const mod = STAFF.affinityMod(emp, { affinityAttr: k });
    const pct = Math.round(mod * 100);
    return { k, v: Math.round(a.v), pot: a.pot, modTxt: pct === 0 ? '±0%' : (pct > 0 ? '−' : '+') + Math.abs(pct) + '%' };
  });
  const rows = Array.from(document.querySelectorAll('#empp-rasgos .emprt__row')).map(r => ({
    nums: (r.querySelector('.emprt__nums') || {}).textContent || '',
    mod: (r.querySelector('.emprt__mod') || {}).textContent || '',
  }));
  const panelTxt = (document.querySelector('#empp-rasgos') || {}).textContent || '';
  return {
    esperado, rows,
    filasDom: rows.length,
    spec: !!document.querySelector('#empp-rasgos .emprt__spec'),
    specTxt: (document.querySelector('#empp-rasgos .emprt__spec') || {}).textContent || '',
    honest: (document.querySelector('#empp-rasgos .emprt__honest') || {}).textContent || '',
    univTxt: (document.querySelector('#empp-rasgos .emprt__univ') || {}).textContent || '',
    expMotor: Math.round((emp.univ || {}).experiencia || 0),
    profMotor: Math.round((emp.univ || {}).profesionalidad || 0),
    sinLiderazgo: !/Liderazgo/.test(panelTxt),
    sinLealtad: !/Lealtad/.test(panelTxt),
  };
});
check(rasgos.filasDom === rasgos.esperado.length && rasgos.filasDom >= 4,
  `9d) Rasgos: una fila por característica del rol (${rasgos.filasDom}/${rasgos.esperado.length})`);
check(rasgos.rows.every((r, i) => r.nums.replace(/\s/g, '').indexOf(rasgos.esperado[i].v + '/' + rasgos.esperado[i].pot) === 0),
  `9d) Rasgos: valor actual y techo reales del empleado en orden de techo: ${rasgos.rows.map((r, i) => rasgos.esperado[i].v + '/' + rasgos.esperado[i].pot).join(' ')}`);
check(rasgos.rows.every((r, i) => r.mod === rasgos.esperado[i].modTxt),
  `9d) Rasgos: la afinidad de cada fila recomputada contra STAFF.affinityMod en vivo: ${rasgos.rows.map(r => r.mod).join(' ')}`);
check(rasgos.spec && rasgos.specTxt.replace(/\s+/g, '').length > 25,
  `9d) Rasgos: la especialidad de origen se muestra con su efecto: «${rasgos.specTxt.replace(/\s+/g, ' ').slice(0, 80)}…»`);
check(/Experiencia/.test(rasgos.univTxt) && new RegExp('Experiencia\\s*' + rasgos.expMotor).test(rasgos.univTxt.replace(/\s+/g, ' ')),
  `9d) Rasgos: experiencia universal real (${rasgos.expMotor}): «${rasgos.univTxt.replace(/\s+/g, ' ')}»`);
check(/Profesionalidad/.test(rasgos.univTxt) && rasgos.univTxt.indexOf(String(rasgos.profMotor)) >= 0,
  `9d) Rasgos: profesionalidad universal real (${rasgos.profMotor})`);
check(rasgos.sinLiderazgo && rasgos.sinLealtad,
  '9d) Rasgos: liderazgo y lealtad NO se muestran — número sin consumidor sería decoración que finge mecánica');
check(/no existen hoy como mecánica/.test(rasgos.honest),
  `9d) Rasgos: el cierre honesto nombra la mecánica inexistente: «${rasgos.honest.slice(0, 90)}…»`);
console.log(`9d) rasgos: ${rasgos.filasDom} características reales con afinidad del motor, universales con consumidor, cierre honesto`);

/* — Sinergias: estado honesto documentado, cero contenido simulado — */
await page.locator('#empt-sinergias').click();
await page.waitForTimeout(650);
const siner = await page.evaluate(() => {
  const p = document.querySelector('#empp-sinergias');
  return {
    txt: p ? p.textContent.replace(/\s+/g, ' ') : '',
    caja: !!document.querySelector('#empp-sinergias .empsy'),
    visible: p && !p.hidden,
  };
});
check(siner.visible && siner.caja, '9d) la pestaña Sinergias se muestra con su caja honesta');
check(/no existe todavía/.test(siner.txt) && /no simula ninguno/.test(siner.txt),
  `9d) Sinergias nombra la mecánica inexistente sin simularla: «${siner.txt.slice(0, 120)}…»`);
check(/no declara hoy ninguna combinación sinérgica/.test(siner.txt),
  '9d) Sinergias lee la verdad del catálogo: cero combinaciones declaradas hoy');
check(/Cuando la mecánica exista/.test(siner.txt),
  '9d) Sinergias enlaza el diseño futuro sin fingirlo presente');
check(siner.txt.length < 900,
  `9d) Sinergias es verdad desnuda sin contenido de relleno (${siner.txt.length} chars)`);
console.log('9d) sinergias: estado honesto documentado verificado');

/* — Contrato: la verdad contractual del motor — */
await page.locator('#empt-contrato').click();
await page.waitForTimeout(650);
const ctt = await page.evaluate(() => {
  const emp = PCF.league.state.staff2.secretario;
  const p = document.querySelector('#empp-contrato');
  const filasTxt = Array.from(p.querySelectorAll('.empct__row')).map(r => r.textContent.replace(/\s+/g, ' '));
  /* la conversión de vista es la verdad de mMoney1: las cantidades del
     motor viven en unidades canónicas y la interfaz las escala por la era
     (eraK — ×8 en 2000/01, por eso el sueldo 48 se lee 384 M pts) con la
     misma gramática decimal de numDec1 (agrupación incluida). Recomputar
     sin el escalado compararía contra un número que el usuario jamás ve */
  const kEra = PCF.moneyEraK ? PCF.moneyEraK() : 1;
  const euros = !!(PCF.mgr && PCF.mgr.get('euros'));
  const dec1 = n => {
    const x = euros ? (n * kEra) / 166.386 : n * kEra;
    try { return new Intl.NumberFormat('es-ES', { minimumFractionDigits: 0, maximumFractionDigits: 1, useGrouping: 'always' }).format(x); }
    catch (e) { return String(Math.round(x * 10) / 10); }
  };
  return {
    txt: p.textContent.replace(/\s+/g, ' '),
    filas: p.querySelectorAll('.empct__row').length,
    sueldoEsperado: dec1(emp.salary),
    sevEsperada: dec1(STAFF.severance(emp)),
    years: emp.contractYears,
    yearsLeft: emp.retireAt - emp.age,
    retireAt: emp.retireAt,
    foot: (p.querySelector('.empct__foot') || {}).textContent || '',
    warnNoRenew: p.querySelectorAll('.empct__row--warn').length,
  };
});
check(ctt.filas >= 6, `9d) Contrato: filas de la verdad contractual: ${ctt.filas}`);
check(ctt.txt.indexOf(ctt.sueldoEsperado) >= 0,
  `9d) Contrato: sueldo exacto del empleado (${ctt.sueldoEsperado} M/año)`);
check(new RegExp('contrato\\s*' + ctt.years + '\\s*años').test(ctt.txt) || ctt.txt.indexOf(ctt.years + ' años') >= 0,
  `9d) Contrato: años restantes reales (${ctt.years})`);
check(ctt.txt.indexOf(ctt.sevEsperada) >= 0,
  `9d) Contrato: indemnización recomputada con STAFF.severance en vivo (${ctt.sevEsperada} M)`);
check(/Media temporada de sueldo por temporada restante/.test(ctt.txt),
  '9d) Contrato: la regla de la indemnización se explica en lectura');
check(/La renovación se negocia en su último año de contrato/.test(ctt.txt),
  '9d) Contrato: sin último año la renovación se explica como futura (secretario recién firmado)');
check(/renueva automáticamente por dos o tres temporadas/.test(ctt.txt),
  '9d) Contrato: la política de expiración automática es lectura honesta');
check(new RegExp('en ' + ctt.yearsLeft + ' temporadas').test(ctt.txt) && new RegExp('a los ' + ctt.retireAt + ' años').test(ctt.txt),
  `9d) Contrato: jubilación real contra el empleado (en ${ctt.yearsLeft} · a los ${ctt.retireAt})`);
check(ctt.warnNoRenew === 0, '9d) Contrato: sin «no renovar» marcada no hay advertencia — la contrapartida solo existe cuando es verdad');
check(/al pie de esta ficha/.test(ctt.foot),
  `9d) Contrato: el pie conecta la lectura con las decisiones armadas del pie de ficha: «${ctt.foot.slice(0, 90)}…»`);
await page.screenshot({ path: outDir + '/empleados-grid-f43.png' });
console.log('9d) contrato: verdad contractual viva verificada contra el motor');
await page.keyboard.press('Escape');
await page.waitForTimeout(700);

/* ========== 10) DESPEDIR armado: primer clic explica, segundo ejecuta ========== */
const fireBtn = page.locator('.empcard[data-role="secretario"] [data-action="fire-staff"]').first();
check(await fireBtn.count() === 1, '10) no existe el botón despedir del secretario en la rejilla');
const estadoAntes = await page.evaluate(() => ({ vivo: !!PCF.league.state.staff2.secretario }));
await fireBtn.click();
await page.waitForTimeout(600);
const armado = await page.evaluate(() => {
  const a = document.querySelector('.appcf');
  return {
    modal: !!a,
    titulo: a ? a.querySelector('.appcf__title').textContent.trim() : '',
    vivo: !!PCF.league.state.staff2.secretario,
    panelTxt: a ? a.querySelector('.appcf__body').textContent : '',
  };
});
check(armado.modal, '10) el clic abre el modal de confirmación del despido');
check(armado.vivo, '10) el modal NO despide todavía: el secretario sigue en el club');
check(/Indemnización/.test(armado.panelTxt), `10) el modal nombra la indemnización: «${armado.panelTxt.slice(0, 90)}…»`);
check(/Dejan de rendir|Sin efectos activos/.test(armado.panelTxt),
  `10) el modal nombra los efectos que se pierden: «${armado.panelTxt.slice(0, 140)}…»`);
check(/investigación en curso/.test(armado.panelTxt) && /no se recuperan/.test(armado.panelTxt),
  `10) el modal anuncia la muerte de la investigación sin reembolso: «${armado.panelTxt.slice(-160)}»`);
/* captura del modal de confirmación: la evidencia visual de la prueba
   13 — la verdad completa antes de consumir la decisión */
await page.screenshot({ path: outDir + '/empleados-grid-confirmacion.png' });
await page.locator('.appcf [data-appcf="yes"]').click();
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

/* ========== 11) contratación end-to-end desde la vacante — F4.4: la
   bolsa ejercita sus DOS vistas (tarjetas y comparación dimensional) y
   el fichaje se consume DESDE la tabla comparativa ========== */
await page.locator('.empcard--vacant[data-role="secretario"] [data-open="contratar"]').first().click();
await page.waitForTimeout(900);
const bolsa = await page.evaluate(() => ({
  modalVisible: !document.querySelector('#modal').hidden,
  candidatos: document.querySelectorAll('#modal-body .empcand').length,
  fichar: document.querySelectorAll('#modal-body [data-action="hire-staff"]').length,
  titulo: (document.querySelector('#modal-title') || {}).textContent || '',
  tabs: Array.from(document.querySelectorAll('#modal-body .empcmp__tabs button')).map(b => ({
    arg: b.dataset.arg, disabled: b.disabled, ghost: b.classList.contains('btn--ghost'),
  })),
  tablaEnTarjetas: document.querySelectorAll('#modal-body .empcmp__tbl').length,
  anchoNormal: !document.querySelector('#modal').classList.contains('modal--comp'),
}));
check(bolsa.modalVisible, '11) la bolsa se abre como submodal sobre la pantalla');
check(bolsa.candidatos === 3, `11) tres candidatos reales en la bolsa: ${bolsa.candidatos}`);
check(bolsa.fichar === 3, `11) un fichar por candidato: ${bolsa.fichar}`);
check(bolsa.tabs.length === 2, '11) la conmutación Tarjetas|Comparación existe en la bolsa');
check(bolsa.tabs[0] && bolsa.tabs[0].arg === 'cards' && bolsa.tabs[0].disabled === true && !bolsa.tabs[0].ghost,
  '11) la vista activa al aterrizar es Tarjetas — píldora deshabilitada, gramática nativa de comptabs');
check(bolsa.tabs[1] && bolsa.tabs[1].arg === 'cmp' && bolsa.tabs[1].disabled === false && bolsa.tabs[1].ghost,
  '11) la alternativa Comparación es la ghost clicable');
check(bolsa.tablaEnTarjetas === 0 && bolsa.anchoNormal,
  '11) la vista Tarjetas no muestra la tabla ni el modal panorámico');

/* — la conmutación a Comparación monta la tabla dimensional — */
await page.locator('[data-action="emp-cmpmode"][data-arg="cmp"]').first().click();
await page.waitForTimeout(800);
const cmpV = await page.evaluate(() => {
  const kEra = PCF.moneyEraK ? PCF.moneyEraK() : 1;
  const euros = !!(PCF.mgr && PCF.mgr.get('euros'));
  const dec1 = n => {
    const x = euros ? (n * kEra) / 166.386 : n * kEra;
    try { return new Intl.NumberFormat('es-ES', { minimumFractionDigits: 0, maximumFractionDigits: 1, useGrouping: 'always' }).format(x); }
    catch (e) { return String(Math.round(x * 10) / 10); }
  };
  const T = window.STAFFTREE;
  const def = STAFFDEF.ROLES.secretario;
  const cands = PCF.league.staffMarket('secretario');
  const c0 = cands[0];
  /* cobertura de ramas y conocimientos del oficio recomputados del
     catálogo real — misma lectura que la tabla, jamás cifras mágicas */
  const ramas = [];
  let invTotal = 0;
  T.roles.secretario.branches.forEach(bid => {
    const b = T.branches[bid];
    const inv = b.nodes.filter(nid => T.nodes[nid] && !T.nodes[nid].legacy);
    ramas.push({ nombre: b.name, total: inv.length, cubiertos: inv.filter(nid => (c0.knowledge || []).indexOf(nid) >= 0).length });
    invTotal += inv.length;
  });
  const filas = Array.from(document.querySelectorAll('#modal-body .empcmp__tbl tbody tr'));
  const filaPorRotulo = {};
  filas.forEach(f => {
    const th = f.querySelector('th[scope="row"]');
    if (th) filaPorRotulo[th.textContent.trim()] = Array.from(f.querySelectorAll('td')).map(td => td.textContent.trim());
  });
  const rotulos = filas.map(f => { const th = f.querySelector('th[scope=row]'); return th ? th.textContent.trim() : ''; });
  const attr0 = def.attrs[0];
  const a0 = c0.attrs[attr0];
  const mod0 = STAFF.affinityMod(c0, { affinityAttr: attr0 });
  const pct0 = Math.round(mod0 * 100);
  const affTxt0 = pct0 === 0 ? '±0%' : (pct0 > 0 ? '−' : '+') + Math.abs(pct0) + '%';
  const firma0 = Math.round(c0.salary * 0.5 * 10) / 10;
  return {
    tbl: document.querySelectorAll('#modal-body .empcmp__tbl').length,
    cols: document.querySelectorAll('#modal-body .empcmp__pro').length,
    marcaTitular: document.querySelectorAll('#modal-body .empcmp__tag--titular').length,
    tarjetasFuera: document.querySelectorAll('#modal-body .empcand').length,
    ficharAcciones: document.querySelectorAll('#modal-body .empcmp__actions [data-action="hire-staff"]').length,
    wide: document.querySelector('#modal').classList.contains('modal--comp'),
    honest: !!document.querySelector('#modal-body .empcmp__honest'),
    honestTxt: (document.querySelector('#modal-body .empcmp__honest') || {}).textContent || '',
    rotulos, filaPorRotulo, ramas, invTotal,
    attr0, attrNombre: attr0,
    esperadoAttr0: Math.round(a0.v) + '/' + a0.pot,
    esperadoAff0: affTxt0,
    celdaAttr0: (filaPorRotulo[Object.keys(filaPorRotulo).find(r => r && filaPorRotulo[r].length === 3 && /\//.test((filaPorRotulo[r] || [])[0] || ''))] || [])[0] || '',
    expEsperada: String(Math.round((c0.univ || {}).experiencia || 0)),
    profEsperada: String(Math.round((c0.univ || {}).profesionalidad || 0)),
    sueldoEsperado: dec1(c0.salary),
    firmaEsperada: dec1(firma0),
    firmaCruda: firma0,
    jubilEsperada: String(c0.retireAt),
    specNombre: (document.querySelector('#modal-body .empcmp__tbl tbody tr td.empcmp__spec b') || {}).textContent || '',
    specMotor: def.specs[c0.spec] ? c0.spec : null,
  };
});
check(cmpV.tbl === 1 && cmpV.cols === 3, `11cmp) la tabla monta las tres columnas de candidatos: ${cmpV.cols}`);
check(cmpV.marcaTitular === 0, '11cmp) sin titular en vacante no hay marca «En el puesto»');
check(cmpV.tarjetasFuera === 0, '11cmp) la vista Comparación retira las tarjetas — una sola lectura a la vez');
check(cmpV.ficharAcciones === 3, `11cmp) la acción de fichar existe en la tabla (una por columna): ${cmpV.ficharAcciones}`);
check(cmpV.wide, '11cmp) la comparación respira en el modal panorámico modal--comp');
check(cmpV.honest && /no existen hoy como mecánica/.test(cmpV.honestTxt),
  `11cmp) el pie honesto nombra encaje y sinergias sin fingirlos: «${cmpV.honestTxt.slice(0, 90)}…»`);
check(cmpV.rotulos.filter(r => r === 'Conocimientos que faltan').length === 1, '11cmp) la dimensión «Conocimientos que faltan» existe');
check(cmpV.rotulos.filter(r => r === 'Coste total del cambio').length === 0,
  '11cmp) en vacante NO hay coste total del cambio — no hay titular que indemnizar');
/* la verdad homogénea del primer candidato recomputada contra el motor */
const celdaAttrReal = (cmpV.filaPorRotulo[cmpV.rotulos.find(r => /investigación/i.test(r))] || [])[0] || '';
check(new RegExp('^' + cmpV.esperadoAttr0.replace('/', '\\/') + '\\s*' ).test(celdaAttrReal.replace('\u00a0', ' ')) || celdaAttrReal.replace(/\s+/g, '').indexOf(cmpV.esperadoAttr0.replace('/', '/')) === 0,
  `11cmp) primera característica del candidato 1 recomputada (valor/techo): esperado ${cmpV.esperadoAttr0} en «${celdaAttrReal}»`);
check(celdaAttrReal.indexOf(cmpV.esperadoAff0) >= 0,
  `11cmp) la afinidad de la celda recomputada contra STAFF.affinityMod en vivo: ${cmpV.esperadoAff0} en «${celdaAttrReal}»`);
const filaExp = cmpV.filaPorRotulo['Experiencia'] || [];
check(filaExp[0] === cmpV.expEsperada, `11cmp) experiencia del candidato 1 contra el motor: ${filaExp[0]} vs ${cmpV.expEsperada}`);
const filaProf = cmpV.filaPorRotulo['Profesionalidad'] || [];
check(filaProf[0] === cmpV.profEsperada, `11cmp) profesionalidad del candidato 1 contra el motor: ${filaProf[0]} vs ${cmpV.profEsperada}`);
/* cobertura de ramas contra el catálogo real — el candidato del mercado
   llega con 0 en todo porque su ancla no es formación (verdad del alta) */
const ramasOk = cmpV.ramas.every(br => (cmpV.filaPorRotulo[br.nombre] || [])[0] === br.cubiertos + '/' + br.total && br.cubiertos === 0);
check(ramasOk, `11cmp) ramas útiles contra el catálogo real del oficio (0/N honesto del recién llegado): ${cmpV.ramas.map(br => br.nombre + '=' + ((cmpV.filaPorRotulo[br.nombre] || [])[0] || '?')).join(' ')}`);
const filaFaltan = cmpV.filaPorRotulo['Conocimientos que faltan'] || [];
check(filaFaltan[0] === cmpV.invTotal + '/' + cmpV.invTotal,
  `11cmp) conocimientos que faltan contra el catálogo: ${filaFaltan[0]} vs ${cmpV.invTotal}/${cmpV.invTotal}`);
const filaJub = cmpV.filaPorRotulo['Jubilación prevista'] || [];
check((filaJub[0] || '').indexOf(cmpV.jubilEsperada) >= 0, `11cmp) jubilación real del candidato: «${filaJub[0]}» con ${cmpV.jubilEsperada}`);
const filaSueldo = cmpV.filaPorRotulo['Sueldo'] || [];
check((filaSueldo[0] || '').indexOf(cmpV.sueldoEsperado) === 0,
  `11cmp) sueldo con conversión de vista exacta (eraK): ${cmpV.sueldoEsperado} en «${filaSueldo[0]}»`);
const filaFirma = cmpV.filaPorRotulo['Coste de la firma'] || [];
check((filaFirma[0] || '').indexOf(cmpV.firmaEsperada) === 0,
  `11cmp) coste de la firma exacto (media año, decimal real): ${cmpV.firmaEsperada} en «${filaFirma[0]}»`);
await page.screenshot({ path: outDir + '/empleados-grid-comparador-vacante.png' });
console.log(`11cmp) tabla de la vacante: ${cmpV.cols} columnas, attr ${cmpV.esperadoAttr0} ${cmpV.esperadoAff0}, firma ${cmpV.firmaEsperada}, ramas ${cmpV.ramas.length} contra catálogo`);

/* el fichaje end-to-end se consume DESDE la tabla: armado explicado en
   el cfbox compartido del comparador y segunda activación */
const hireBtn = page.locator('#modal-body .empcmp__actions [data-action="hire-staff"][data-arg="secretario:0"]').first();
check(await hireBtn.count() === 1, '11) el botón de fichar del primer candidato existe en la fila de acciones de la tabla');
await hireBtn.click();
await page.waitForTimeout(600);
const armadoHire = await page.evaluate(() => {
  const b = document.querySelector('.empcmp__actions [data-action="hire-staff"][data-arg="secretario:0"]');
  const cmp = b && b.closest('.empcmp');
  const panel = cmp && cmp.querySelector('.empcf');
  return {
    armed: b && b.classList.contains('is-armed'),
    vivo: !!PCF.league.state.staff2.secretario,
    panelVisible: panel && !panel.hidden,
    panelTxt: panel ? panel.textContent : '',
  };
});
check(armadoHire.armed && !armadoHire.vivo, '11) el primer clic de fichar arma sin consumir la operación');
check(armadoHire.panelVisible && /Coste de la firma/.test(armadoHire.panelTxt),
  `11) el panel de fichar explica el coste total en el cfbox compartido del comparador: «${(armadoHire.panelTxt || '').slice(0, 90)}…»`);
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

/* ========== 13) COMPARADOR EN PUESTO OCUPADO (F4.4) + ESTABILIDAD DEL
   MERCADO: el médico no lo toca ninguna otra sección. La comparación se
   abre desde el pie de la ficha del titular — cuatro columnas, el
   titular primero con su marca, sin acciones de fichar ni conmutación
   (fichar en ocupado no existe como flujo y no se finge) — y la
   invariante de honestidad: los candidatos comparados son los MISMOS
   que esperan en la bolsa tras despedir al titular. ========== */
await page.locator('.row[data-open="empleados"]:visible').first().click();
await page.waitForTimeout(1100);
await page.locator('.empcard[data-role="medico"] [data-open="empleado"]').first().click();
await page.waitForTimeout(900);
const pieCmp = await page.evaluate(() => ({
  boton: document.querySelectorAll('.emp__foot [data-open="contratar"][data-arg="medico"]').length,
  txt: (document.querySelector('.emp__foot [data-open="contratar"][data-arg="medico"]') || {}).textContent || '',
}));
check(pieCmp.boton === 1 && /Comparar/.test(pieCmp.txt), '13) la ficha del titular ofrece «Comparar con el mercado» en su pie');
await page.locator('.emp__foot [data-open="contratar"][data-arg="medico"]').first().click();
await page.waitForTimeout(900);
const cmpO = await page.evaluate(() => {
  const kEra = PCF.moneyEraK ? PCF.moneyEraK() : 1;
  const euros = !!(PCF.mgr && PCF.mgr.get('euros'));
  const dec1 = n => {
    const x = euros ? (n * kEra) / 166.386 : n * kEra;
    try { return new Intl.NumberFormat('es-ES', { minimumFractionDigits: 0, maximumFractionDigits: 1, useGrouping: 'always' }).format(x); }
    catch (e) { return String(Math.round(x * 10) / 10); }
  };
  const tit = PCF.league.state.staff2.medico;
  const sev = STAFF.severance(tit);
  const cands = PCF.league.staffMarket('medico');
  const filas = Array.from(document.querySelectorAll('#modal-body .empcmp__tbl tbody tr'));
  const filaPorRotulo = {};
  filas.forEach(f => {
    const th = f.querySelector('th[scope="row"]');
    if (th) filaPorRotulo[th.textContent.trim()] = Array.from(f.querySelectorAll('td')).map(td => td.textContent.trim());
  });
  const heads = Array.from(document.querySelectorAll('#modal-body .empcmp__pro')).map(h => ({
    nombre: (h.querySelector('b') || {}).textContent || '',
    titular: !!h.querySelector('.empcmp__tag--titular'),
  }));
  const c1 = cands[0];
  const firma1 = Math.round(c1.salary * 0.5 * 10) / 10;
  const total1 = Math.round((firma1 + sev) * 10) / 10;
  const attr0 = STAFFDEF.ROLES.medico.attrs[0];
  const aT = tit.attrs[attr0];
  return {
    cols: heads.length,
    heads,
    titularPrimero: heads.length > 0 && heads[0].titular && heads[0].nombre === tit.name,
    candidatosTras: heads.slice(1).map(h => h.nombre),
    ficharBtns: document.querySelectorAll('#modal-body [data-action="hire-staff"]').length,
    tabs: document.querySelectorAll('#modal-body .empcmp__tabs').length,
    wide: document.querySelector('#modal').classList.contains('modal--comp'),
    nota: (document.querySelector('#modal-body .note') || {}).textContent || '',
    sevEsperada: dec1(sev),
    honest: (document.querySelector('#modal-body .empcmp__honest') || {}).textContent || '',
    filaPorRotulo,
    totalEsperado1: dec1(total1),
    firmaEsperada1: dec1(firma1),
    attrNombre: attr0,
    titAttrEsperado: Math.round(aT.v) + '/' + aT.pot,
    mercadoNombres: cands.map(c => c.name),
    mercadoEdades: cands.map(c => c.age),
  };
});
check(cmpO.cols === 4, `13) el comparador del ocupado enfrenta cuatro profesionales: ${cmpO.cols}`);
check(cmpO.titularPrimero, `13) el titular abre la tabla con su marca «En el puesto»: ${cmpO.heads.map(h => h.nombre).join(' | ')}`);
check(cmpO.ficharBtns === 0, '13) sin botones de fichar en puesto ocupado — la operación no existe y no se finge');
check(cmpO.tabs === 0, '13) sin conmutación Tarjetas|Comparación en el modo ocupado — una sola lectura');
check(cmpO.wide, '13) el modo ocupado también respira en el modal panorámico');
check(cmpO.nota.indexOf(cmpO.sevEsperada) >= 0 && /no se transfiere/.test(cmpO.nota),
  `13) la nota explica la vía real con la indemnización exacta de vista (${cmpO.sevEsperada}): «${cmpO.nota.slice(0, 110)}…»`);
check(/no existen hoy como mecánica/.test(cmpO.honest), '13) el pie honesto de encaje/sinergias también en el modo ocupado');
const filaTotalO = cmpO.filaPorRotulo['Coste total del cambio'] || [];
check(filaTotalO.length === 4 && filaTotalO[0] === '—',
  `13) la fila de coste total existe y el titular no se paga a sí mismo: «${filaTotalO.join(' | ')}»`);
check((filaTotalO[1] || '').indexOf(cmpO.totalEsperado1) === 0,
  `13) coste total del cambio del candidato 1 = firma+indemnización exactos (eraK): ${cmpO.totalEsperado1} en «${filaTotalO[1]}»`);
const filaFirmaO = cmpO.filaPorRotulo['Coste de la firma'] || [];
check((filaFirmaO[1] || '').indexOf(cmpO.firmaEsperada1) === 0 && filaFirmaO[0] === '—',
  `13) la firma del candidato exacta y la del titular vacía: «${filaFirmaO.join(' | ')}»`);
const rotuloAttrO = Object.keys(cmpO.filaPorRotulo).find(r => /^\d+\/\d+/.test((cmpO.filaPorRotulo[r] || [])[0] || ''));
const filaAttrO = rotuloAttrO ? (cmpO.filaPorRotulo[rotuloAttrO] || [])[0] : '';
check(filaAttrO.replace(/\s+/g, '').indexOf(cmpO.titAttrEsperado.replace('/', '/')) === 0,
  `13) la columna del titular recompute su primera característica contra el motor: ${cmpO.titAttrEsperado} en «${filaAttrO}»`);
await page.screenshot({ path: outDir + '/empleados-grid-comparador-ocupado.png' });
console.log(`13) comparador ocupado: ${cmpO.cols} columnas, indemnización ${cmpO.sevEsperada}, total candidato 1: ${cmpO.totalEsperado1}`);

/* — la invariante del mercado estable: cerrar, despedir al médico desde
   la rejilla y comprobar que la bolsa ofrece a los MISMOS candidatos — */
await page.keyboard.press('Escape');
await page.waitForTimeout(700);
const fireMed = page.locator('.empcard[data-role="medico"] [data-action="fire-staff"]').first();
await fireMed.click();
await page.waitForTimeout(500);
await page.locator('.appcf [data-appcf="yes"]').click();
await page.waitForTimeout(900);
const trasFuego = await page.evaluate(() => ({
  fuera: !PCF.league.state.staff2.medico,
  vacante: !!document.querySelector('.empcard--vacant[data-role="medico"]'),
}));
check(trasFuego.fuera && trasFuego.vacante, '13) el médico despedido deja la vacante en la rejilla');
await page.locator('.empcard--vacant[data-role="medico"] [data-open="contratar"]').first().click();
await page.waitForTimeout(900);
const bolsaEstable = await page.evaluate(() => ({
  nombres: Array.from(document.querySelectorAll('#modal-body .empcand .empcand__top b')).map(b => b.textContent.trim()),
  edadesMotor: PCF.league.staffMarket('medico').map(c => c.age),
  fichar: document.querySelectorAll('#modal-body [data-action="hire-staff"]').length,
}));
check(bolsaEstable.nombres.join('|') === cmpO.mercadoNombres.join('|'),
  `13) ESTABILIDAD del mercado: los comparados en ocupado son los mismos tras el despido — ${bolsaEstable.nombres.join(', ')}`);
check(bolsaEstable.edadesMotor.join(',') === cmpO.mercadoEdades.join(','),
  '13) la estabilidad es de verdad en el motor (mismas edades, mismo orden) — no una regeneración homónima');
check(bolsaEstable.fichar === 3, '13) la bolsa del despido vuelve a ofrecer el fichaje — el ciclo no se rompe');
await page.keyboard.press('Escape');
await page.waitForTimeout(600);
await page.locator('.empg-bottom [data-action="close-screen"]').first().click();
await page.waitForTimeout(900);
console.log('13) mercado estable verificado: comparar → despedir → mismos candidatos en la bolsa');

/* ========== resultado ========== */
console.log('');
if (errors.length) { console.log('ERRORES DE PÁGINA:'); errors.forEach(e => console.log('  ' + e)); }
if (fails.length) { console.log('FALLOS:'); fails.forEach(f => console.log('  ✗ ' + f)); }
else if (!errors.length) console.log('SMOKE-EMPLEADOS-GRID: TODO VERDE');
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
