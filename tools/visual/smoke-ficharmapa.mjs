/* smoke-ficharmapa.mjs — e2e del MAPA-FILTRO del mercado (factory F-19,
   spec docs/factory/specs/mapa-componente.md): el worldmap compartido
   embebido en Fichar → Entradas filtra la agenda por origen.

   Verifica sobre el fixture canónico (Málaga CF, La Liga 2000/2001):

   1. El bloque plegable `.fmap` existe en la pestaña Entradas con su
      conteo honesto («{n} países en la agenda» = países distintos de
      visibleTransfers).
   2. Panel abierto: el worldmap se monta (svg + lentes + países
      iluminados = los de la agenda), columna con la pista honesta.
   3. MERCADO INTERNACIONAL: al desmarcar el ojeo de las entradas
      intl_* (cirugía honesta sobre D.transfers — la bolsa existe, solo
      la tapa el scout) el mapa enciende sus países: efecto de empleado
      ya vivo — mejor ojeador internacional, más países encendidos.
   4. PAÍS: clic en un país iluminado filtra la lista (DOM vs filtro
      esperado de visibleTransfers), `.fmap__sel` muestra la selección y
      la columna pasa a los clubes del país con su conteo real.
   5. CLUB: el chip de un club acota a sus jugadores; «Todo el país»
      desata; un segundo clic en el mismo país quita el filtro.
   6. LENTES: la región mueve el zoom del mapa vivo sin repintar el
      modal (clase wm--zoom + viewBox).
   7. «Quitar filtro» restaura la agenda entera.
   8. ESTADO VACÍO honesto: si la agenda deja de tener el origen
      filtrado, la lista lo dice (sin jugadores de {o}).
   9. El resto del modal sigue intacto: filas con Negociar, la pestaña
      Salidas y otro modal cualquiera no rompen (0 errores JS).
   10. i18n ×7 de «Filtrar por origen».

   Uso: node tools/visual/smoke-ficharmapa.mjs [url] */

import { harness, bootPartida } from './lib-fixture.mjs';

const url = process.argv[2] || 'http://127.0.0.1:5194/';

const { browser, page, errors, fails, check } = await harness();
page.on('dialog', (d) => d.accept().catch(() => {}));

const boot = await bootPartida(page, { url, sink: { errors } });
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
if (!boot.booted) { console.log('FAIL: no arrancó el pack'); await browser.close(); process.exit(1); }

/* ---------- 1. Fichar abierto + bloque plegable ---------- */
console.log('\n=== 1. BLOQUE .fmap ===');
await page.locator('[data-open="fichar"]').first().click();
await page.waitForSelector('#modal-body .fmap', { timeout: 8000 });
const bloque = await page.evaluate(() => {
  const L = PCF.league, D = PCF.DATA;
  const vis = L.visibleTransfers();
  const paises = new Set(vis.map(tr => String(tr.leagueCountry || D.country || '')).filter(Boolean));
  const bar = document.querySelector('#modal-body .fmap__toggle');
  return {
    bar: !!bar, paises: paises.size, visN: vis.length,
    items: document.querySelectorAll('#modal-body .list .item[data-tr]').length,
    txt: bar ? bar.textContent.trim() : '',
    panel: !!document.querySelector('#modal-body .fmap__panel'),
  };
});
console.log('  bloque:', JSON.stringify(bloque));
check(bloque.bar, 'bloque: la barra «Filtrar por origen» existe en Entradas');
check(bloque.items === bloque.visN, `bloque: la lista pinta la agenda entera (${bloque.visN})`);
check(bloque.txt.includes(String(bloque.paises)), `bloque: el conteo «${bloque.paises} países» es honesto`);
check(!bloque.panel, 'bloque: el panel nace plegado');

/* ---------- 2. Panel abierto: mapa montado ---------- */
console.log('\n=== 2. PANEL + MAPA ===');
await page.click('#modal-body [data-action="fichar-map-toggle"]');
await page.waitForSelector('#modal-body .fmap__panel .wm__svg', { timeout: 8000 });
const montaje = await page.evaluate(() => ({
  lit: document.querySelectorAll('#modal-body .fmap path.wm-c.has').length,
  lenses: document.querySelectorAll('#modal-body .fmap .ts-reg').length,
  canvas: !!document.querySelector('#modal-body .fmap__canvas.wm'),
  hint: !!document.querySelector('#modal-body .fmap__hint'),
  pulsables: document.querySelectorAll('#modal-body .fmap path.wm-c.has[role="button"]').length,
}));
console.log('  montaje:', JSON.stringify(montaje));
check(montaje.canvas && montaje.lit === bloque.paises, `mapa: ${bloque.paises} país(es) iluminado(s) montado(s)`);
check(montaje.lenses === 7, 'mapa: las 7 lentes de región');
check(montaje.pulsables === bloque.paises, 'mapa: los países iluminados son pulsables (role=button)');
check(montaje.hint, 'lado: la pista honesta sin país elegido');

/* ---------- 3. La bolsa internacional enciende más países ---------- */
console.log('\n=== 3. BOLSA INTERNACIONAL ===');
const intl = await page.evaluate(() => {
  const D = PCF.DATA, L = PCF.league;
  let tocadas = 0;
  (D.transfers || []).forEach(tr => {
    if (tr.scout && String(tr.scout).indexOf('intl_') === 0) { delete tr.scout; tocadas++; }
  });
  const vis = L.visibleTransfers();
  const paises = new Set(vis.map(tr => String(tr.leagueCountry || D.country || '')).filter(Boolean));
  return { tocadas, paises: [...paises], visN: vis.length };
});
console.log('  intl:', JSON.stringify(intl));
check(intl.tocadas > 0, 'intl: el mercado de la temporada trae bolsa extranjera');
/* repliegue del panel (dos clics = cierre + apertura con la agenda nueva) */
await page.click('#modal-body [data-action="fichar-map-toggle"]');
await page.waitForTimeout(350);
await page.click('#modal-body [data-action="fichar-map-toggle"]');
await page.waitForSelector('#modal-body .fmap__panel .wm__svg', { timeout: 8000 });
const lit2 = await page.evaluate(() => document.querySelectorAll('#modal-body .fmap path.wm-c.has').length);
console.log('  lit tras intl:', lit2, 'esperados:', intl.paises.length);
check(lit2 === intl.paises.length, `intl: el mapa enciende los ${intl.paises.length} países con jugadores visibles`);

/* ---------- 4. Filtro por PAÍS ---------- */
console.log('\n=== 4. PAÍS ===');
const objetivo = await page.evaluate(() => {
  const D = PCF.DATA, L = PCF.league;
  const vis = L.visibleTransfers();
  const por = {};
  vis.forEach(tr => {
    const c = String(tr.leagueCountry || D.country || '');
    (por[c] = por[c] || []).push(tr);
  });
  const foraneos = Object.keys(por).filter(c => c !== String(D.country));
  const code = (foraneos.sort((a, b) => por[b].length - por[a].length)[0]) || Object.keys(por)[0];
  return { code, n: por[code].length, clubes: new Set(por[code].map(tr => tr.club)).size, foraneos: foraneos.length };
});
console.log('  objetivo:', JSON.stringify(objetivo));
check(objetivo.code, 'país: hay un país objetivo en la agenda');
await page.locator(`#modal-body .fmap path.wm-c[data-c="${objetivo.code}"]`).first().click();
await page.waitForTimeout(500);
const filtroPais = await page.evaluate((code) => {
  const D = PCF.DATA, L = PCF.league;
  const esperado = L.visibleTransfers().filter(tr => String(tr.leagueCountry || D.country || '') === code).length;
  const items = document.querySelectorAll('#modal-body .list .item[data-tr]').length;
  const sel = (document.querySelector('#modal-body .fmap__sel') || {}).textContent || '';
  const chips = [...document.querySelectorAll('#modal-body .fmap-club[data-action="fichar-map-club"]')].map(b => b.textContent.trim());
  const ctry = (document.querySelector('#modal-body .fmap__ctry') || {}).textContent || '';
  return { esperado, items, sel, nChips: chips.length, ctry, selOn: !!document.querySelector('#modal-body .fmap path.wm-c.on') };
}, objetivo.code);
console.log('  filtro país:', JSON.stringify(filtroPais));
check(filtroPais.items === filtroPais.esperado && filtroPais.esperado === objetivo.n, `país: la lista queda en ${objetivo.n} jugadores`);
check(filtroPais.selOn, 'país: el país elegido queda marcado en el mapa');
check(filtroPais.ctry && filtroPais.sel.includes(filtroPais.ctry.trim().slice(0, 8)), 'país: la selección se nombra en la barra y en la columna');
check(filtroPais.nChips === objetivo.clubes + 1, `país: ${objetivo.clubes} clubes + «Todo el país» en la columna`);

/* ---------- 5. Filtro por CLUB ---------- */
console.log('\n=== 5. CLUB ===');
const clubBtn = await page.evaluate(() => {
  const btns = [...document.querySelectorAll('#modal-body .fmap-club[data-action="fichar-map-club"]')];
  const el = btns.find(b => b.dataset.arg) || null;
  return el ? el.dataset.arg : null;
});
check(clubBtn, 'club: hay chips de club para acotar');
await page.locator('#modal-body .fmap-club[data-action="fichar-map-club"]:not([data-arg=""])').first().click();
await page.waitForTimeout(400);
const filtroClub = await page.evaluate((club) => {
  const L = PCF.league, D = PCF.DATA;
  const esperado = L.visibleTransfers().filter(tr => tr.club === club).length;
  const subs = [...document.querySelectorAll('#modal-body .list .item[data-tr] .item__sub')].map(e => e.textContent);
  return { esperado, items: subs.length, subsOk: subs.every(x => x.startsWith(club)), on: [...document.querySelectorAll('#modal-body .fmap-club[data-action="fichar-map-club"]')].find(b => b.classList.contains('is-on'))?.dataset.arg };
}, clubBtn);
console.log('  filtro club:', clubBtn, JSON.stringify(filtroClub));
check(filtroClub.items === filtroClub.esperado && filtroClub.items > 0, `club: la lista queda en ${filtroClub.esperado} jugador(es) del ${clubBtn}`);
check(filtroClub.subsOk, 'club: todas las filas son del club elegido');
check(filtroClub.on === clubBtn, 'club: el chip queda marcado');
/* «Todo el país» desata el club */
await page.locator('#modal-body .fmap-club[data-action="fichar-map-club"][data-arg=""]').first().click();
await page.waitForTimeout(400);
const sueltaClub = await page.evaluate(() => document.querySelectorAll('#modal-body .list .item[data-tr]').length);
check(sueltaClub === objetivo.n, 'club: «Todo el país» devuelve la lista del país');

/* ---------- 6. Segundo clic en el país = quitar ---------- */
console.log('\n=== 6. TOGGLE PAÍS ===');
await page.locator(`#modal-body .fmap path.wm-c[data-c="${objetivo.code}"]`).first().click();
await page.waitForTimeout(500);
const toggleOff = await page.evaluate(() => ({
  items: document.querySelectorAll('#modal-body .list .item[data-tr]').length,
  sel: !!document.querySelector('#modal-body .fmap__sel'),
  hint: !!document.querySelector('#modal-body .fmap__hint'),
}));
console.log('  toggleOff:', JSON.stringify(toggleOff));
check(toggleOff.items === intl.visN && !toggleOff.sel, 'toggle: el segundo clic en el país devuelve la agenda entera');
check(toggleOff.hint, 'toggle: la columna vuelve a la pista');

/* ---------- 7. Lentes de región (zoom sin repintar) ---------- */
console.log('\n=== 7. LENTES ===');
const zoom = await page.evaluate(() => {
  const svg = document.querySelector('#modal-body .fmap .wm__svg');
  return svg ? svg.getAttribute('viewBox') : null;
});
await page.locator('#modal-body [data-action="fichar-map-region"][data-arg="europa"]').click();
await page.waitForTimeout(900); /* animación de zoom ~700ms */
const zoomEu = await page.evaluate(() => ({
  vb: document.querySelector('#modal-body .fmap .wm__svg').getAttribute('viewBox'),
  zoomCls: document.querySelector('#modal-body .fmap__canvas').classList.contains('wm--zoom'),
  on: [...document.querySelectorAll('#modal-body .fmap .ts-reg')].find(b => b.classList.contains('is-on'))?.dataset.arg,
}));
console.log('  zoom:', zoom, '→', JSON.stringify(zoomEu));
check(zoomEu.zoomCls && zoomEu.vb !== zoom, 'lentes: «Europa» acerca el mapa');
check(zoomEu.on === 'europa', 'lentes: la lente queda marcada');
await page.locator('#modal-body [data-action="fichar-map-region"][data-arg="mundo"]').click();
await page.waitForTimeout(900);
const zoomMundo = await page.evaluate(() => document.querySelector('#modal-body .fmap__canvas').classList.contains('wm--zoom'));
check(!zoomMundo, 'lentes: «Mundo» devuelve la vista global');

/* ---------- 8. Quitar filtro + estado vacío honesto ---------- */
console.log('\n=== 8. CLEAR + VACÍO ===');
await page.locator(`#modal-body .fmap path.wm-c[data-c="${objetivo.code}"]`).first().click();
await page.waitForTimeout(500);
await page.locator('#modal-body [data-action="fichar-map-clear"]').click();
await page.waitForTimeout(400);
const cleared = await page.evaluate(() => ({
  items: document.querySelectorAll('#modal-body .list .item[data-tr]').length,
  sel: !!document.querySelector('#modal-body .fmap__sel'),
}));
check(cleared.items === intl.visN && !cleared.sel, 'clear: «Quitar filtro» restaura la agenda entera');
/* Estado vacío honesto: el filtro sigue activo y la agenda pierde el
   origen (el ojeador despedido que deja de revelar su bolsa es el caso
   real) — la lista lo dice en vez de fingir jugadores. */
await page.locator(`#modal-body .fmap path.wm-c[data-c="${objetivo.code}"]`).first().click();
await page.waitForTimeout(500);
await page.evaluate((code) => {
  (PCF.DATA.transfers || []).forEach(tr => { if (String(tr.leagueCountry || '') === code) tr.leagueCountry = 'XX'; });
}, objetivo.code);
await page.click('#modal-body [data-action="fichar-map-toggle"]'); /* repliega + repinta */
await page.waitForTimeout(400);
const vacioCheck = await page.evaluate(() => ({
  items: document.querySelectorAll('#modal-body .list .item[data-tr]').length,
  nota: (document.querySelector('#modal-body .list .note') || {}).textContent || '',
}));
console.log('  vacío:', JSON.stringify(vacioCheck));
check(vacioCheck.items === 0 && vacioCheck.nota.includes('Sin jugadores'), 'vacío: filtro sin agenda lo dice honestamente');

/* ---------- 9. Resto del modal intacto + Salidas ---------- */
console.log('\n=== 9. MODAL INTACTO ===');
await page.locator('#modal-body [data-action="fichar-map-clear"]').click(); /* desata el filtro del vacío */
await page.waitForTimeout(400);
const intacto = await page.evaluate(() => ({
  neg: !!document.querySelector('#modal-body .item [data-open="negociar"]'),
  tabs: document.querySelectorAll('#modal-body .opt-tab').length,
}));
check(intacto.neg, 'modal: las filas conservan su acción Negociar');
check(intacto.tabs === 2, 'modal: las dos pestañas del mercado');
await page.locator('#modal-body [data-action="fichar-tab"][data-arg="salidas"]').click();
await page.waitForTimeout(400);
const salidas = await page.evaluate(() => ({
  tab: [...document.querySelectorAll('#modal-body .opt-tab')].find(b => b.classList.contains('is-on'))?.dataset.arg,
  fmap: !!document.querySelector('#modal-body .fmap'),
}));
check(salidas.tab === 'salidas' && !salidas.fmap, 'salidas: la pestaña del mercado saliente no lleva mapa');
await page.locator('#modal-body [data-action="fichar-tab"][data-arg="entradas"]').click();
await page.waitForTimeout(400);
/* otro modal cualquiera: el mount no-op no rompe */
await page.locator('#modal-body #modal-close, #modal .modal__close').first().click();
await page.waitForTimeout(500);
await page.locator('[data-open="caja"]').first().click();
await page.waitForSelector('#modal-body', { timeout: 8000 });
const cajaOk = await page.evaluate(() => !document.querySelector('#modal-body [data-fmap]'));
check(cajaOk, 'modal: otro modal no monta mapa (no-op limpio)');
await page.locator('#modal .modal__close').first().click();
await page.waitForTimeout(400);

/* ---------- 10. i18n ---------- */
console.log('\n=== 10. i18n ===');
const i18n = await page.evaluate(() => {
  const out = {};
  ['it', 'fr', 'de', 'pl', 'ru', 'ja', 'zh'].forEach(l => {
    PCF.i18n.setLang(l);
    out[l] = PCF.i18n.t('Filtrar por origen');
  });
  PCF.i18n.setLang('es');
  return out;
});
const trad = Object.values(i18n).every(v => v && v !== 'Filtrar por origen');
console.log('  Filtrar por origen:', JSON.stringify(i18n));
check(trad, 'i18n: «Filtrar por origen» traducido en los 7 idiomas');

/* ---------- resumen ---------- */
console.log('\n=== RESUMEN ===');
console.log(`errores JS: ${errors.length}`);
errors.forEach(e => console.log('  ERR:', e));
console.log(`fallos: ${fails.length}`);
fails.forEach(f => console.log('  FAIL:', f));
await browser.close();
if (errors.length || fails.length) process.exit(1);
console.log('OK');
