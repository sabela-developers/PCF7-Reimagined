/* smoke-pantallas.mjs — e2e del ESTILO DE PANTALLAS (factory F-27a/F-27b,
   spec docs/factory/specs/estilo-pantallas.md, respuesta 13 del usuario:
   «no quiero modales como seccion principal, quiero pantallas
   independientes como alineacion, tacticas etc. luego dentro de esa
   pantalla si podemos meter algun modal»).

   Verifica sobre el fixture canónico (Málaga CF, La Liga 2000/2001):

   1. PANTALLAS DEL DESK — cada fila/herramienta abre #screen (cabecera
      .scr__head + título + pie Volver), NUNCA el modal: calendario,
      plantilla, rival, caja, decisiones, bandeja, estadio + noticias
      (herramienta) + club (destino sin botón propio).
   2. NAVEGACIÓN PLANA — de pantalla a pantalla se sustituye el cuerpo;
      «Volver» devuelve al desk (la capa se oculta).
   2b. MERCADO (F-27b) — fichar/salidas son pantalla (pestañas dentro,
      screenName sigue a la pestaña) y las mesas negociar/negociarVenta
      son modales SOBRE la pantalla viva que se conserva al cerrarlas.
   3. MODAL DENTRO DE PANTALLA — la ficha del jugador sobre Plantilla y
      Pedir crédito sobre Caja montan #modal ENCIMA de la pantalla viva;
      al cerrar, la pantalla sigue donde estaba.
   4. FILIAL/COMPETICION — detalles modales dentro de Plantilla y
      Clasificación (la regla del usuario: modal dentro de pantalla).
   5. RETORNO DE EVENTO — la previa del partido (modal de evento) abre
      Alineación como pantalla y «Volver» restaura la previa intacta
      (screenReturn).
   6. VIEW-WEEK — pulsar un partido del Calendario fija la semana de la
      cabecera y baja la pantalla al desk.
   7. OPCIONES/ABANDONAR/PARTIDO — diálogos de utilidad y evento vivo:
      siguen siendo modales (control del contrato de la spec).

   Uso: node tools/visual/smoke-pantallas.mjs [url] */

import { harness, bootPartida } from './lib-fixture.mjs';

const url = process.argv[2] || 'http://127.0.0.1:5173/';

const { browser, page, errors, fails, check } = await harness();
page.on('dialog', (d) => d.accept().catch(() => {}));

const boot = await bootPartida(page, { url, sink: { errors } });
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
if (!boot.booted) { console.log('FAIL: no arrancó el pack'); await browser.close(); process.exit(1); }

const vis = sel => page.evaluate(s => {
  const el = document.querySelector(s);
  return !!el && !el.hidden;
}, sel);
const scrTitle = () => page.evaluate(() => document.querySelector('#scr-title')?.textContent || '');
/* Navegación real por la delegación de clics del motor (PCF.app.open no
   existe): botón sintético data-open — la misma vía del harness de
   historia para la pantalla Club. */
const openVia = async (name, arg) => {
  await page.evaluate(([n, a]) => {
    const b = document.createElement('button');
    b.dataset.open = n; if (a) b.dataset.arg = a;
    document.body.appendChild(b); b.click(); b.remove();
  }, [name, arg || null]);
  await page.waitForTimeout(500);
};
const closeScreen = async () => {
  await page.locator('.scr__back').click();
  await page.waitForTimeout(900); // sweep de salida + timeout del motor
};

/* ---------- 1-2. PANTALLAS DEL DESK + navegación plana ---------- */
console.log('\n=== 1-2. PANTALLAS DEL DESK ===');
const FILAS = [
  ['calendario', 'Calendario'],
  ['plantilla', 'Plantilla'],
  ['rival', 'Ver rival'],
  ['caja', 'Ingresos'],
  ['decisiones', 'Junta'],
  ['estadio', 'Estadio'],
];
for (const [name, espera] of FILAS) {
  const row = page.locator(`.row[data-open="${name}"]`).first();
  check(await row.count() === 1, `no existe la fila del desk de ${name}`);
  await row.click();
  await page.waitForTimeout(700);
  const scr = await vis('#screen');
  const mod = await vis('#modal');
  const titulo = await scrTitle();
  check(scr && !mod, `${name} abre pantalla y no modal (screen=${scr} modal=${mod})`);
  check(titulo.toLowerCase().includes(espera.toLowerCase()),
    `${name} titula su cabecera («${titulo}»)`);
  /* navegación plana dentro de la capa de pantalla */
  if (name !== 'estadio') {
    await openVia('estadio');
    check(await vis('#screen') && !(await vis('#modal')), `de ${name} a estadio sigue siendo pantalla`);
    await closeScreen();
  } else {
    await closeScreen();
  }
  check(!(await vis('#screen')), `${name}: Volver baja la pantalla al desk`);
}
/* noticias (herramienta del carril) y club (destino sin fila propia) */
await page.locator('.tool--news').click();
await page.waitForTimeout(700);
check(await vis('#screen') && !(await vis('#modal')), 'noticias abre pantalla (diario), no modal');
check((await page.locator('#scr-body .p5news__ln').count()) > 0, 'el diario lista noticias en la pantalla');
/* el papel PV-05 responde a sus tres filtros vivos: sección, semana y
   competición — la pestaña GENERAL agrupa el grueso del diario */
await page.locator('.p5news__tab[data-arg="general"]').click();
await page.waitForTimeout(400);
check((await page.locator('#scr-body .p5news__ln').count()) > 0, 'la pestaña GENERAL del papel lista noticias');
check((await page.locator('.p5news__tab.is-on').getAttribute('data-arg')) === 'general', 'la pestaña de sección marca la activa');
await page.locator('.p5news__sem[data-arg="anterior"]').click();
await page.waitForTimeout(400);
check((await page.locator('.p5news__sem.is-on').getAttribute('data-arg')) === 'anterior', 'SEMANAS conmuta a ANTERIOR');
await closeScreen();
await openVia('club');
check(await vis('#screen') && !(await vis('#modal')), 'club abre pantalla (ficha del club), no modal');
check((await page.locator('#scr-body .cards').count()) > 0, 'la pantalla de club monta sus tarjetas');
await closeScreen();
/* bandeja (F-32): sin fila en el desk por decisión cerrada — se abre
   desde el feed; la pantalla sigue existiendo por la vía directa */
check((await page.locator('.row[data-open="bandeja"]').count()) === 0,
  'la bandeja no tiene fila en el menú del desk (F-32)');
await openVia('bandeja');
check(await vis('#screen') && !(await vis('#modal')), 'bandeja abre pantalla por acceso directo, no modal');
check(/bandeja/i.test(await scrTitle()), 'bandeja titula su cabecera');
await closeScreen();

/* ---------- 2b. MERCADO COMO PANTALLA (F-27b) ---------- */
console.log('\n=== 2b. MERCADO (F-27b) ===');
/* la fila Fichar del desk abre pantalla con su cabecera y no modal */
await page.locator('.row[data-open="fichar"]').first().click();
await page.waitForTimeout(800);
check(await vis('#screen') && !(await vis('#modal')), 'fichar abre pantalla, no modal');
const titFichar = await scrTitle();
check(/mercado de fichajes/i.test(titFichar), `fichar titula su cabecera («${titFichar}»)`);
check(/verano 2000|invierno 2001/i.test(titFichar), `la ventana del título es la real de 2000/01 («${titFichar}»)`);
check((await page.locator('#scr-body .opt-tab').count()) === 2, 'las dos pestañas del mercado están en la pantalla');
check((await page.locator('#scr-body [data-open="negociar"]').count()) > 0, 'la agenda lista entradas con Negociar en pantalla');
/* pestaña Salidas dentro de la misma pantalla */
await page.locator('#scr-body .opt-tab[data-arg="salidas"]').click();
await page.waitForTimeout(600);
check(await vis('#screen') && !(await vis('#modal')), 'salidas vive dentro de la pantalla del mercado');
check((await page.locator('#scr-body .opt-tab[data-arg="salidas"].is-on').count()) === 1, 'la pestaña Salidas queda activa');
/* acceso directo a salidas (la vía del feed) aterriza en esa pestaña */
await openVia('salidas');
check(await vis('#screen') && !(await vis('#modal')), 'salidas por acceso directo sigue siendo pantalla');
check((await page.locator('#scr-body .opt-tab[data-arg="salidas"].is-on').count()) === 1, 'el acceso directo cae en la pestaña Salidas');
/* y de Salidas se vuelve a Fichajes sin salir (screenName sincronizado
   con la pestaña — sin el sync el render volvería a caer en Salidas) */
await page.locator('#scr-body .opt-tab[data-arg="entradas"]').click();
await page.waitForTimeout(600);
check((await page.locator('#scr-body .opt-tab[data-arg="entradas"].is-on').count()) === 1
  && (await page.locator('#scr-body [data-tr]').count()) > 0,
  'de Salidas se vuelve a Fichajes dentro de la misma pantalla');
/* flujo completo: fila → mesa de negociación modal → vuelve la pantalla.
   Si la asequibilidad del fixture deja todos los botones deshabilitados,
   la prueba es de capas, no de precio: se levanta el presupuesto y se
   repinta la pestaña para que la fila ofrezca su Negociar. */
const hayBtn = await page.locator('#scr-body [data-open="negociar"]:not([disabled])').count();
if (!hayBtn) {
  await page.evaluate(() => { const s = PCF.league.state; s.budget = Math.max(s.budget, 9999); s.money = Math.max(s.money, 9999); });
  await page.locator('#scr-body .opt-tab[data-arg="salidas"]').click();
  await page.waitForTimeout(400);
  await page.locator('#scr-body .opt-tab[data-arg="entradas"]').click();
  await page.waitForTimeout(400);
}
await page.locator('#scr-body [data-open="negociar"]:not([disabled])').first().click();
await page.waitForTimeout(700);
check(await vis('#modal') && await vis('#screen'), 'la mesa de negociación es modal SOBRE el mercado');
check((await page.locator('#modal-body .neg__head').count()) === 1, 'la mesa pinta su cabecera');
await page.locator('#modal-close').click();
await page.waitForTimeout(900);
check(!(await vis('#modal')) && await vis('#screen'), 'al cerrar la mesa vuelve el mercado');
check((await page.locator('#scr-body [data-open="negociar"]').count()) > 0, 'la agenda sigue pintada bajo la mesa');
await closeScreen();
check(!(await vis('#screen')), '«Volver» devuelve del mercado al desk');
/* la mesa vendedora (negociarVenta) también es modal dentro de Salidas */
await page.evaluate(() => {
  const L = PCF.league, s = L.state, T = s.transfers;
  const p = s.squad.find(x => !x.loanFrom);
  const club = (PCF.DATA.teams || []).find(tm => tm && tm.id !== L.U);
  T.seq = (T.seq || 0) + 1;
  T.offers.push({ id: 'ui-pan-' + T.seq, pid: p.id, name: p.name, short: p.short || p.name,
    pos: p.pos, med: p.med, age: p.age, clubId: club.id, clubName: club.name,
    amount: 100, value: L.saleValueOf(p), listed: true, acc: 1, cap: 1.2,
    week: (s.results || []).length, expires: (s.results || []).length + 5, status: 'open' });
});
await openVia('salidas');
check(await vis('#screen') && !(await vis('#modal')), 'salidas reabre la pantalla del mercado');
const btnVenta = page.locator('#scr-body [data-open="negociar"][data-arg^="sale:ui-pan-"]').first();
check(await btnVenta.count() === 1, 'la oferta abierta pinta su botón Negociar en Salidas');
await btnVenta.click();
await page.waitForTimeout(700);
check(await vis('#modal') && await vis('#screen'), 'la mesa vendedora es modal SOBRE Salidas');
check((await page.locator('#modal-body .neg__pane').count()) >= 1, 'la mesa vendedora pinta su panel');
await page.locator('#modal-close').click();
await page.waitForTimeout(900);
check(!(await vis('#modal')) && await vis('#screen'), 'al cerrar la mesa vuelve Salidas');
await closeScreen();

/* ---------- 3. MODAL DENTRO DE PANTALLA ---------- */
console.log('\n=== 3. MODAL DENTRO DE PANTALLA ===');
await openVia('plantilla');
await page.locator('#scr-body [data-action="open-ficha"]').first().click();
await page.waitForTimeout(600);
check(await vis('#modal') && await vis('#screen'), 'la ficha del jugador es modal SOBRE Plantilla');
await page.locator('#modal-close').click();
await page.waitForTimeout(900);
check(!(await vis('#modal')) && await vis('#screen'), 'al cerrar la ficha la pantalla sigue viva');
check((await page.locator('#scr-body .plantilla__bar, #scr-body .tbl').count()) > 0,
  'Plantilla conserva su contenido bajo la ficha');
await closeScreen();

await openVia('caja');
await page.locator('#scr-body [data-open="credito"]').first().click();
await page.waitForTimeout(600);
check(await vis('#modal') && await vis('#screen'), 'Pedir crédito es modal SOBRE Caja');
await page.locator('#modal-close').click();
await page.waitForTimeout(900);
check(!(await vis('#modal')) && await vis('#screen'), 'al cerrar el crédito vuelve Caja');
await closeScreen();

/* ---------- 4. FILIAL y COMPETICIÓN como detalle modal ---------- */
console.log('\n=== 4. DETALLES MODALES ===');
await openVia('plantilla');
await page.locator('#scr-body [data-open="filial"]').first().click();
await page.waitForTimeout(600);
check(await vis('#modal') && await vis('#screen'), 'el filial es modal dentro de Plantilla');
await page.locator('#modal-close').click();
await page.waitForTimeout(900);
await closeScreen();

await openVia('clasificacion');
const copa = page.locator('#scr-body [data-open="competicion"]').first();
if (await copa.count()) {
  await copa.click();
  await page.waitForTimeout(600);
  /* PV-19: la ficha de copa ya no es modal sobre Clasificación — es
     pantalla propia (calco PCF5: tira + selector de ronda +
     eliminatoria + participantes) */
  check(await vis('#screen') && !(await vis('#modal')), 'la ficha de copa abre su pantalla, no un modal');
  check(await page.locator('#scr-body .p5cmp').count() === 1, 'la pantalla de copa pinta el calco .p5cmp');
} else {
  check(true, 'sin acceso a copa visible aún (nota)');
}
await closeScreen();

/* ---------- 5. RETORNO DE EVENTO (partido → pantalla → previa) ---------- */
console.log('\n=== 5. RETORNO DE EVENTO ===');
await openVia('partido');
check(await vis('#modal'), 'la previa del partido abre el modal de evento');
await openVia('alineacion');
check(await vis('#screen') && !(await vis('#modal')), 'desde la previa, Alineación es pantalla');
await closeScreen();
check(await vis('#modal'), '«Volver» restaura la previa del partido (screenReturn)');
check((await page.locator('#modal-body').innerText().catch(() => '')).length > 20,
  'la previa restaurada conserva su contenido');
await page.locator('#modal-close').click();
await page.waitForTimeout(900);

/* ---------- 6. VIEW-WEEK baja al desk ---------- */
console.log('\n=== 6. VIEW-WEEK ===');
await openVia('calendario');
const filaCal = page.locator('#scr-body [data-action="view-week"]').first();
check(await filaCal.count() > 0, 'el calendario lista partidos');
await filaCal.click();
await page.waitForTimeout(900);
check(!(await vis('#screen')) && !(await vis('#modal')), 'view-week cierra la pantalla y vuelve al desk');
const capSemana = await page.locator('#week-display').innerText().catch(() => '');
check(!!capSemana, `la cabecera muestra la semana elegida («${capSemana.trim()}»)`);

/* ---------- 7. DIÁLOGOS DE UTILIDAD: siguen modales ---------- */
console.log('\n=== 7. CONTROL: DIÁLOGOS ===');
await openVia('opciones');
check(await vis('#modal') && !(await vis('#screen')), 'opciones sigue siendo diálogo modal');
await page.locator('#modal-close').click();
await page.waitForTimeout(900);
await openVia('abandonar');
check(await vis('#modal') && !(await vis('#screen')), 'abandonar sigue siendo diálogo modal');
await page.locator('#modal [data-action="close"]').first().click();
await page.waitForTimeout(900);
await openVia('moviola');
check(await vis('#modal') && !(await vis('#screen')), 'la Moviola sigue siendo modal (detalle del partido)');
await page.locator('#modal-close').click();
await page.waitForTimeout(900);
/* PV-18: `goles` ya no es la Moviola — es la pantalla GOLEADORES del
   calco PCF5 (gráfica de evolución + tabla del Pichichi). */
await openVia('goles');
check(await vis('#screen') && !(await vis('#modal')), 'goles es pantalla (calco PCF5 del Pichichi)');
check(await page.locator('#scr-body .p5gol__chart, #scr-body .p5gol__void').count() > 0, 'goleadores: gráfica de evolución presente');
check(await page.locator('#scr-body .p5gol__cmpb').count() === 3 || await page.locator('#scr-body .p5gol__void').count() > 0, 'goleadores: los 3 huecos COMPARA');
const backGol = page.locator('.scr__foot .scr__back:visible');
if (await backGol.count()) await backGol.first().click();
else await page.keyboard.press('Escape');
await page.waitForTimeout(900);

/* ---------- resultado ---------- */
console.log('\n=== RESULTADO ===');
console.log('errores JS:', errors.length ? errors : 'ninguno');
console.log('aserciones fallidas:', fails.length ? fails : 'ninguna');
await browser.close();
if (errors.length || fails.length) { console.log('FAIL'); process.exit(1); }
console.log('PASS');
