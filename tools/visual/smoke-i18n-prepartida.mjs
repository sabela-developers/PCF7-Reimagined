/* Verificación end-to-end del i18n de la zona PRE-PARTIDA (launcher / setup /
   teamsel) — el cierre de la deuda huérfana catalogada por tools/_orphan-i18n.mjs
   (ladrillo 2026-12-09 noche III): ningún harness medía esta zona en vivo y el
   flujo anterior al arranque nunca se cerró en i18n («Elige tu equipo» llevaba
   sin fila desde el commit de integración original).
   Por idioma (it/fr/de), con contexto de navegador nuevo y el idioma sembrado
   en localStorage ANTES de la carga (arranque íntegro en el idioma):
   - launcher: delta cero de PCF.i18n.missing, rebosado lateral cero y positivos
     visibles (sección «Modos de juego», descripciones de tarjetas).
   - setup: idem + la frase larga de la dificultad (vive en data-pdesc).
   - teamsel: idem en el aterrizaje con país preseleccionado («Cambiar»,
     «Elige un equipo» del pie), en el estado vacío tras pulsar «Cambiar»
     («Elige un país», la pista larga, «Elige un país y un equipo») y tras
     reelegir país por ficha y club (pie compuesto, SEGUIR activo).
   Además resuelve directamente el inventario completo del lote (27 claves) en
   los 7 idiomas. OJO: las 9 claves del manager del lote (seguros/tratamientos
   del ledger, crónicas de penalti, noticia de temporada sin Europa, ayuda de
   la pizarra y el tip de convocatoria reescrito a 20) NO las ejercita ningún
   harness en vivo — ninguno compra seguros ni espera un penalti a favor — y
   su verificación es esta resolución directa por inventario.
   Controles negativos: el tip viejo «Convocatoria de 18 …» no debe resucitar
   en index.html (el tope es 20 desde la convocatoria, L.MAX_CONV).
   Uso: node tools/visual/smoke-i18n-prepartida.mjs [url] */
import { existsSync, readFileSync } from 'node:fs';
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

/* Inventario del lote: las 13 de pre-partida + las 9 del manager. */
const LOTE = [
  // teamsel (12)
  'Elige tu equipo', 'Región', 'países',
  'Pulsa un país iluminado del mapa o elígelo aquí. Los países y los equipos cambian según la temporada.',
  'No hay ligas para esta temporada.', 'Cambiar de país', 'Cambiar', 'Equipos',
  'Nivel del equipo', 'Elige un equipo', 'Elige un país y un equipo', 'sin ligas en {s}',
  // setup (1 larga + 5 etiquetas de modo descubiertas por el recorrido vivo)
  'La dificultad cambia la fuerza de tu equipo en los partidos y reconfigura las ayudas automáticas: a más dificultad, menos automatismos y más responsabilidades.',
  'Solo partidos', 'Pizarra y tácticas', 'Equipo y fichajes', 'Club y estadio', 'Control absoluto',
  // manager (9)
  'El {u} disputará esta temporada la Copa del Rey. No hay fútbol europeo esta temporada en el club.',
  'Primas de seguros {tag}', 'Tratamiento de lesionados {tag}',
  'La aseguradora cubre tratamientos {tag}', 'La aseguradora cubre nóminas de lesionados {tag}',
  '¡Gol de penalti de {p}!', '¡{p} falla un penalti!',
  'Elige el sistema de juego. Los once puntos del minicampo muestran la posición de cada jugador en el campo.',
  'Convocatoria de hasta 20 para el partido y once titular sobre el campo',
];
const i18nSrc = readFileSync('public/js/i18n.js', 'utf8');
for (const k of LOTE) {
  if (!i18nSrc.includes('"' + k + '": [')) throw new Error('falta la fila del lote en i18n.js: ' + k);
}
/* El tip viejo no debe volver: el tope de convocatoria es 20 (L.MAX_CONV). */
const indexSrc = readFileSync('index.html', 'utf8');
if (indexSrc.includes('Convocatoria de 18 para el partido')) {
  throw new Error('el tip viejo de convocatoria (18) resucitó en index.html');
}
if (!indexSrc.includes('data-i18n-tip="Convocatoria de hasta 20 para el partido y once titular sobre el campo"')) {
  throw new Error('index.html no lleva el tip reescrito de convocatoria (20)');
}

const browser = await chromium.launch({ executablePath, headless: true });
const errors = [];
const fails = [];
const check = (cond, msg) => { if (!cond) fails.push(msg); };
const WHITELIST = new Set(['—']);
const missSinWhite = (arr) => arr.filter((k) => !WHITELIST.has(k));

/* 1) Resolución directa del inventario completo en los siete idiomas.
      Es la verificación de las filas del manager del lote: ningún harness
      las ejercita en vivo (seguros, penaltis, noticias de arranque). */
console.log('=== RESOLUCIÓN DIRECTA DEL INVENTARIO ===');
console.log('claves del lote pre-partida + manager:', LOTE.length);
{
  const page0 = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page0.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page0.waitForFunction(() => window.PCF && PCF.i18n, { timeout: 20000 });
  const direct = await page0.evaluate(({ keys }) => {
    const salida = {};
    for (const lang of ['it', 'fr', 'de', 'pl', 'ru', 'ja', 'zh']) {
      PCF.i18n.setLang(lang);
      PCF.i18n.missing.clear();
      for (const k of keys) PCF.i18n.t(k);
      salida[lang] = [...PCF.i18n.missing];
    }
    PCF.i18n.setLang('es');
    PCF.i18n.missing.clear();
    return salida;
  }, { keys: LOTE });
  for (const lang of ['it', 'fr', 'de', 'pl', 'ru', 'ja', 'zh']) {
    console.log(`  ${lang}: sin traducción=${direct[lang].length}`);
    check(direct[lang].length === 0, `${lang}: claves del lote sin traducir: ${direct[lang].slice(0, 3).join(' | ')}`);
  }
  await page0.close();
}

/* 2) Recorrido vivo en it/fr/de, contexto nuevo por idioma con la lengua
      sembrada antes de la carga: el arranque entero ya va traducido. */
const medirX = (page) => page.evaluate(() => {
  const de = document.documentElement;
  return { doc: de.scrollWidth - de.clientWidth, body: document.body ? document.body.scrollWidth - document.body.clientWidth : -999 };
});

for (const lang of ['it', 'fr', 'de']) {
  console.log(`\n=== IDIOMA ${lang} ===`);
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  await ctx.addInitScript((l) => {
    try {
      const cur = JSON.parse(localStorage.getItem('pcf7-opciones') || '{}');
      cur.lang = l;
      localStorage.setItem('pcf7-opciones', JSON.stringify(cur));
    } catch (e) { /* sin almacenamiento */ }
  }, lang);
  const page = await ctx.newPage();
  page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 180)); });
  const missingNow = () => page.evaluate(() => [...PCF.i18n.missing]);
  const clearMissing = () => page.evaluate(() => PCF.i18n.missing.clear());

  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => window.PCF && PCF.i18n && document.querySelector('.lp-card'), { timeout: 20000 });
  await page.waitForTimeout(1200);

  /* --- launcher: arranca en el idioma, la deuda se acumula desde el boot --- */
  {
    const miss = missSinWhite(await missingNow());
    const ox = await medirX(page);
    const piezas = await page.evaluate(() => ({
      seccion: document.querySelector('.lp__section')?.textContent.trim() || '',
      manager: document.querySelector('[data-lmod="manager"] .lp-card__label')?.textContent.trim() || '',
    }));
    const exp = await page.evaluate(() => ({
      seccion: PCF.i18n.t('Modos de juego'),
      manager: PCF.i18n.t('Liga Manager'),
    }));
    console.log(`  ${lang}/launcher: fallback=${miss.length} overflowX doc=${ox.doc} body=${ox.body}`);
    check(miss.length === 0, `${lang}/launcher: fallback español: ${miss.slice(0, 4).join(' | ')}`);
    check(piezas.seccion === exp.seccion.trim(), `${lang}/launcher: sección «${piezas.seccion}» ≠ «${exp.seccion}»`);
    check(piezas.manager === exp.manager.trim(), `${lang}/launcher: tarjeta manager «${piezas.manager}» ≠ «${exp.manager}»`);
    check(ox.doc <= 0 && ox.body <= 0, `${lang}/launcher: rebosado lateral doc=${ox.doc} body=${ox.body}`);
  }

  /* --- setup: clic en el modo manager --- */
  await clearMissing();
  await page.locator('[data-lmod="manager"]').first().click({ timeout: 8000 });
  await page.waitForTimeout(1100);
  await page.waitForFunction(() => document.querySelector('.ps__diff, [data-ps="go"], .ps-btn--go'), { timeout: 10000 });
  {
    const miss = missSinWhite(await missingNow());
    const ox = await medirX(page);
    const piezas = await page.evaluate(() => ({
      diff: document.querySelector('.ps__diff-label')?.textContent.trim() || '',
      pdesc: document.querySelector('.ps__diff')?.getAttribute('data-pdesc') || '',
      tags: [...document.querySelectorAll('.ps-preset__tag')].map((el) => el.textContent.trim()),
    }));
    const exp = await page.evaluate(() => ({
      diff: PCF.i18n.t('Dificultad'),
      pdesc: PCF.i18n.t('La dificultad cambia la fuerza de tu equipo en los partidos y reconfigura las ayudas automáticas: a más dificultad, menos automatismos y más responsabilidades.'),
      tags: ['Solo partidos', 'Pizarra y tácticas', 'Equipo y fichajes', 'Club y estadio', 'Control absoluto'].map((k) => PCF.i18n.t(k).trim()),
    }));
    console.log(`  ${lang}/setup: fallback=${miss.length} overflowX doc=${ox.doc} body=${ox.body}`);
    check(miss.length === 0, `${lang}/setup: fallback español: ${miss.slice(0, 4).join(' | ')}`);
    check(piezas.diff === exp.diff.trim(), `${lang}/setup: «${piezas.diff}» ≠ «${exp.diff}»`);
    check(piezas.pdesc === exp.pdesc.trim(), `${lang}/setup: la frase de la dificultad no es la traducida («${piezas.pdesc.slice(0, 60)}»)`);
    check(exp.tags.every((tg) => piezas.tags.includes(tg)), `${lang}/setup: las etiquetas de modo visibles (${piezas.tags.join(' / ')}) no cubren las cinco traducidas`);
    check(ox.doc <= 0 && ox.body <= 0, `${lang}/setup: rebosado lateral doc=${ox.doc} body=${ox.body}`);
  }

  /* --- teamsel: entra con país PRESELECCIONADO (init() de teamsel toma
         saved/current del mundo) — el estado vacío se alcanza pulsando el
         botón «Cambiar» (data-ts="clear"), no al aterrizar --- */
  await clearMissing();
  await page.locator('.ps-btn--go, [data-ps="go"]').first().click({ timeout: 8000 });
  await page.waitForTimeout(2200);
  await page.waitForFunction(() => document.querySelector('.ts'), { timeout: 12000 });
  /* el registro de ligas llega asíncrono: esperar a clubes o fichas de país */
  await page.waitForFunction(() => document.querySelector('.ts-chip, .ts-club, .ts-none'), { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(700);

  /* 1) aterrizaje: país preseleccionado, rejilla de clubes a la vista */
  {
    const miss = missSinWhite(await missingNow());
    const ox = await medirX(page);
    const piezas = await page.evaluate(() => ({
      h1: document.querySelector('.ts .ps__head h1, .ts h1')?.textContent.trim() || '',
      cambiar: document.querySelector('.ts-clear')?.textContent.trim() || '',
      cambiarAria: document.querySelector('.ts-clear')?.getAttribute('aria-label') || '',
      pie: document.querySelector('.ts-sum__none')?.textContent.trim() || '',
      clubes: document.querySelectorAll('.ts-club').length,
    }));
    const exp = await page.evaluate(() => ({
      h1: PCF.i18n.t('Elige tu equipo'),
      cambiar: PCF.i18n.t('Cambiar'),
      cambiarAria: PCF.i18n.t('Cambiar de país'),
      pie: PCF.i18n.t('Elige un equipo'),
    }));
    console.log(`  ${lang}/teamsel[país]: fallback=${miss.length} overflowX doc=${ox.doc} body=${ox.body} clubes=${piezas.clubes}`);
    check(miss.length === 0, `${lang}/teamsel[país]: fallback español: ${miss.slice(0, 4).join(' | ')}`);
    check(piezas.h1 === exp.h1.trim(), `${lang}/teamsel: h1 «${piezas.h1}» ≠ «${exp.h1}»`);
    if (piezas.clubes > 0) {
      check(piezas.cambiar === exp.cambiar.trim(), `${lang}/teamsel[país]: «${piezas.cambiar}» ≠ «${exp.cambiar}»`);
      check(piezas.cambiarAria === exp.cambiarAria.trim(), `${lang}/teamsel[país]: aria «${piezas.cambiarAria}» ≠ «${exp.cambiarAria}»`);
      if (piezas.pie) check(piezas.pie === exp.pie.trim(), `${lang}/teamsel[país]: pie «${piezas.pie}» ≠ «${exp.pie}»`);
    }
    check(ox.doc <= 0 && ox.body <= 0, `${lang}/teamsel[país]: rebosado lateral doc=${ox.doc} body=${ox.body}`);
  }

  /* 2) estado vacío: pulsar «Cambiar» limpia el país y muestra las fichas */
  const clear = page.locator('[data-ts="clear"]').first();
  if (await clear.count()) {
    await clearMissing();
    await clear.click({ timeout: 6000 });
    await page.waitForTimeout(900);
    const miss = missSinWhite(await missingNow());
    const piezas = await page.evaluate(() => ({
      h2: document.querySelector('.ts-empty h2')?.textContent.trim() || '',
      pista: document.querySelector('.ts-empty p')?.textContent.trim() || '',
      pie: document.querySelector('.ts-sum__none')?.textContent.trim() || '',
      fichas: document.querySelectorAll('.ts-chip').length,
    }));
    const exp = await page.evaluate(() => ({
      h2: PCF.i18n.t('Elige un país'),
      pista: PCF.i18n.t('Pulsa un país iluminado del mapa o elígelo aquí. Los países y los equipos cambian según la temporada.'),
      pie: PCF.i18n.t('Elige un país y un equipo'),
    }));
    console.log(`  ${lang}/teamsel[vacío]: fallback=${miss.length} fichas=${piezas.fichas}`);
    check(miss.length === 0, `${lang}/teamsel[vacío]: fallback español: ${miss.slice(0, 4).join(' | ')}`);
    check(piezas.fichas > 0, `${lang}/teamsel[vacío]: no hay fichas de país en el estado vacío`);
    check(piezas.h2 === exp.h2.trim(), `${lang}/teamsel[vacío]: h2 «${piezas.h2}» ≠ «${exp.h2}»`);
    check(piezas.pista === exp.pista.trim(), `${lang}/teamsel[vacío]: pista «${piezas.pista.slice(0, 50)}» ≠ traducida`);
    if (piezas.pie) check(piezas.pie === exp.pie.trim(), `${lang}/teamsel[vacío]: pie «${piezas.pie}» ≠ «${exp.pie}»`);
  } else {
    check(false, `${lang}/teamsel: no existe el botón «Cambiar» para llegar al estado vacío`);
  }

  /* 3) volver a un país por ficha y elegir club */
  const chip = page.locator('.ts-chip').first();
  if (await chip.count()) {
    await clearMissing();
    await chip.click({ timeout: 6000 });
    await page.waitForTimeout(900);
    await page.waitForFunction(() => document.querySelector('.ts-club'), { timeout: 8000 });
    await page.locator('.ts-club').first().click({ timeout: 6000 });
    await page.waitForTimeout(800);
    const miss2 = missSinWhite(await missingNow());
    const listo = await page.evaluate(() => ({
      resumen: document.querySelector('.ts-sum__txt b')?.textContent.trim() || '',
      go: (() => { const b = document.querySelector('[data-ts="go"]'); return !!b && !b.disabled; })(),
      pipsTitle: document.querySelector('.ts-sum__pips')?.getAttribute('title') || '',
    }));
    const expPips = await page.evaluate(() => PCF.i18n.t('Nivel del equipo'));
    console.log(`  ${lang}/teamsel[club]: fallback=${miss2.length} club=«${listo.resumen.slice(0, 24) || '(vacío)'}»`);
    check(miss2.length === 0, `${lang}/teamsel[club]: fallback español: ${miss2.slice(0, 4).join(' | ')}`);
    check(listo.resumen.length > 0, `${lang}/teamsel[club]: el pie no muestra el club elegido`);
    check(listo.go === true, `${lang}/teamsel[club]: SEGUIR sigue desactivado tras elegir club`);
    check(listo.pipsTitle === expPips.trim(), `${lang}/teamsel[club]: title de pips «${listo.pipsTitle}» ≠ «${expPips}»`);
  } else {
    check(false, `${lang}/teamsel: no hay fichas de país para reelegir`);
  }

  await page.screenshot({ path: `${outDir}/i18n-prepartida-${lang}.png` });
  await ctx.close();
}

console.log('\n=== RESULTADO ===');
if (errors.length) { console.log('ERRORES JS:'); errors.forEach((e) => console.log('  ' + e)); }
if (fails.length) { console.log('FALLOS:'); fails.forEach((f) => console.log('  ✗ ' + f)); }
console.log(fails.length === 0 && errors.length === 0 ? 'VERDE: i18n de pre-partida (launcher/setup/teamsel) verificado en pantalla (it/fr/de) y las 27 claves del lote en inventario (7 idiomas)' : `ROJO: ${fails.length} fallos, ${errors.length} errores JS`);
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
