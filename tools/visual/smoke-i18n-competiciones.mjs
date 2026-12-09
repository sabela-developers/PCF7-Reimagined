/* Verificación end-to-end del i18n de COMPETICIONES/CLASIFICACIÓN/RESULTADOS:
   arranque Real Madrid 2000/01 y recorrido real por clasificación, resultados,
   la ficha de copa (competición), plantilla y empleados en it/fr/de. En cada
   render se exige delta cero de PCF.i18n.missing (salvo símbolos sin lengua),
   se comprueba positivamente que las traducciones aparecen y se mide el
   rebosado lateral. Pichichi/Zamora se verifican tras acelerar jornadas reales
   con L.playNext() (mismo camino real): la nota de porteros a las 2 jornadas
   y las columnas GC:PJ/Ratio a las 5. Además resuelve directamente el
   inventario del lote en los 7 idiomas.
   Uso: node tools/visual/smoke-i18n-competiciones.mjs [url] */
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

/* Inventario del lote insertado en el bloque Ventanas. Si alguien borra
   parte del lote, esta lectura lo delata al no encontrar la fila. */
const i18nSrc = readFileSync('public/js/i18n.js', 'utf8');
/* El lote creció de 13 a 21 claves al auditar en vivo: la tabla y el hero de
   clasificación pasan por el alias local h() de clasificacion(), invisible al
   extractor estático de t() — Jornada/Puntos/Diferencia/PG/PE/PP/DG y
   «Diferencia de goles» son el corazón de la misma zona y se documenta la
   ampliación. Las siglas PG/PE/PP reutilizan exactamente los valores de las
   filas ya traducidas G/E/P de la tabla. */
const LOTE = [
  'Aún no hay porteros con el mínimo de {n} partidos.',
  'clubes', 'Copas y torneos', 'DG', 'Diferencia', 'Diferencia de goles',
  'GC:PJ', 'Jornada', 'Jornada {n} de {m}', 'PE', 'PG', 'Por empezar', 'PP',
  'Puntos', 'Ratio', 'Resultados / Partidos', 'Trofeo Pichichi', 'Trofeo Zamora',
  'año', 'Ver filial', 'Sancionado',
];
for (const k of LOTE) {
  if (!i18nSrc.includes('"' + k + '": [')) throw new Error('falta la fila del lote en i18n.js: ' + k);
}

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
const fails = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 180)); });
const check = (cond, msg) => { if (!cond) fails.push(msg); };
const WHITELIST = new Set(['—']);

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.PCF && PCF.league, { timeout: 20000 });
await page.waitForTimeout(1000);

/* --- flujo hasta el despacho con Real Madrid 2000/01 --- */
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
/* el overlay .pb-busy de packboot puede sobrevivir unos instantes al arranque
   e interceptar los clics del escritorio: hay que esperar a que desaparezca */
await page.waitForFunction(() => !document.querySelector('.pb-busy'), { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1200);

const boot = await page.evaluate(() => ({ booted: PCF.packboot.booted(), season: PCF.DATA.season }));
check(boot.booted, 'packboot no arrancó');
check(boot.season === '2000/2001', `temporada inesperada: ${boot.season}`);

async function cerrarTodo() {
  for (let i = 0; i < 4; i++) {
    const limpio = await page.evaluate(() => {
      const sc = document.querySelector('#screen');
      const md = document.querySelector('#modal');
      return (!sc || sc.hidden) && (!md || md.hidden);
    });
    if (limpio) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(480);
  }
  await page.waitForFunction(() => {
    const sc = document.querySelector('#screen');
    const md = document.querySelector('#modal');
    return (!sc || sc.hidden) && (!md || md.hidden);
  }, { timeout: 8000 });
}

/* Las pantallas de stage se abren por la fila del escritorio; los modales
   (competición, plantilla, empleados) se montan en #modal. */
async function abrirPantalla(nombre) {
  await cerrarTodo();
  for (let intento = 0; intento < 3; intento++) {
    try {
      await page.locator(`.row[data-open="${nombre}"]:visible`).first().click({ timeout: 6000 });
    } catch (e) { await page.waitForTimeout(700); continue; }
    await page.waitForTimeout(750);
    const ok = await page.evaluate(() => {
      const sc = document.querySelector('#screen');
      return sc && !sc.hidden;
    });
    if (ok) return;
  }
  throw new Error('no se pudo abrir ' + nombre);
}

async function abrirModal(nombre) {
  await cerrarTodo();
  for (let intento = 0; intento < 3; intento++) {
    try {
      await page.locator(`.row[data-open="${nombre}"]:visible`).first().click({ timeout: 6000 });
    } catch (e) { await page.waitForTimeout(700); continue; }
    await page.waitForTimeout(750);
    const ok = await page.evaluate(() => {
      const md = document.querySelector('#modal');
      return md && !md.hidden;
    });
    if (ok) return;
  }
  throw new Error('no se pudo abrir el modal ' + nombre);
}

const missingNow = () => page.evaluate(() => [...PCF.i18n.missing]);
const clearMissing = () => page.evaluate(() => PCF.i18n.missing.clear());
const textoPantalla = () => page.evaluate(() => document.querySelector('#screen')?.innerText || '');
const textoModal = () => page.evaluate(() => document.querySelector('#modal')?.innerText || '');
const medirX = () => page.evaluate(() => {
  const el = document.querySelector('.scr__body');
  return el ? el.scrollWidth - el.clientWidth : -999;
});
const medirXModal = () => page.evaluate(() => {
  const el = document.querySelector('#modal-body');
  return el ? el.scrollWidth - el.clientWidth : -999;
});
/* Deuda ajena documentada: «La Liga» es nombre propio del SeasonPack pasado
   por compName — ruido de datos investigado, no una cadena de interfaz
   (decisión pendiente documentada en PENDIENTE-PANTALLAS). Se reporta en
   consola para transparencia pero no es fallo de ESTE lote; cualquier otra
   clave sí lo es. Hasta la tanda de economía (verificada en
   smoke-i18n-economia.mjs) aquí se filtraban también las 7 claves de
   cabecera/caja/mercado que repintan el escritorio al abrir y cerrar:
   ya saldadas, si vuelven a aparecer es regresión y debe fallar. */
const DEUDA_AJENA = new Set(['La Liga']);
const missSinWhite = (arr) => arr.filter((k) => !WHITELIST.has(k) && !DEUDA_AJENA.has(k));
const contarAjeno = (arr) => arr.filter((k) => DEUDA_AJENA.has(k)).length;
const visibleIncludes = (txt, needle) => txt.toLowerCase().includes(needle.toLowerCase());

/* 1) Resolución directa del inventario completo en los siete idiomas. */
console.log('=== RESOLUCIÓN DIRECTA DEL INVENTARIO ===');
console.log('claves del lote de competiciones:', LOTE.length);
const direct = await page.evaluate(({ keys }) => {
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

/* 2) Semilla de una sanción por evaluate (permitido): el chip Sancionado se
   verifica visualmente en la plantilla antes de jugar nada. */
await page.evaluate(() => {
  const s = PCF.league.state;
  const p = s.squad.find((x) => x.pos === 'DEF') || s.squad[0];
  p.suspended = 1;
});

const EXPECT = {
  it: {
    copas: 'Coppe e tornei', empezar: 'Da iniziare', respart: 'Risultati / Partite',
    pich: 'Trofeo Pichichi', zam: 'Trofeo Zamora', gcpj: 'GS:G', ratio: 'Media',
    verFilial: 'Vedi Primavera', ano: '/anno', sancionado: 'Squalificato', clubes: 'club',
    puntos: 'Punti', diferencia: 'Differenza', jornada: 'Giornata'
  },
  fr: {
    copas: 'Coupes et tournois', empezar: 'Pas encore commencée', respart: 'Résultats / Matchs',
    pich: 'Trophée Pichichi', zam: 'Trophée Zamora', gcpj: 'BC:J', ratio: 'Moyenne',
    verFilial: 'Voir la réserve', ano: '/an', sancionado: 'Suspendu', clubes: 'clubs',
    puntos: 'Points', diferencia: 'Différence', jornada: 'Journée'
  },
  de: {
    copas: 'Pokale und Turniere', empezar: 'Noch nicht begonnen', respart: 'Ergebnisse / Spiele',
    pich: 'Pichichi-Trophäe', zam: 'Zamora-Trophäe', gcpj: 'T−:Sp', ratio: 'Schnitt',
    verFilial: 'Reserve ansehen', ano: '/Jahr', sancionado: 'Gesperrt', clubes: 'Vereine',
    puntos: 'Punkte', diferencia: 'Differenz', jornada: 'Spieltag'
  }
};

/* Franja de liga dinámica contra t(): «20 clubes · Jornada n de m» con el
   estado real — positivo contra el propio motor de idiomas. */
const stripEsperado = () => page.evaluate(() => {
  const s = PCF.league.state;
  const total = PCF.DATA.teams.length;
  const rondas = PCF.league.ROUNDS || total * 2 - 2;
  const n = Math.max(1, s.results.length);
  return {
    meta: `${total} ${PCF.i18n.t('clubes')} · ${PCF.i18n.t('Jornada {n} de {m}', { n, m: rondas })}`,
    notaZamora: PCF.i18n.t('Aún no hay porteros con el mínimo de {n} partidos.', { n: PCF.league.zamora().minPj }),
    zamoraLen: PCF.league.zamora().lista.length,
    pichLen: PCF.league.pichichi().length,
    jugadas: s.results.length,
  };
});

async function revisarClasificacion(lang, exp, fase) {
  await clearMissing();
  await abrirPantalla('clasificacion');
  const missAll = await missingNow();
  const miss = missSinWhite(missAll);
  const txt = await textoPantalla();
  const ox = await medirX();
  const strip = await stripEsperado();
  console.log(`  ${lang}/clasificacion[${fase}]: fallback=${miss.length} (ajena=${contarAjeno(missAll)}) overflowX=${ox}`);
  check(miss.length === 0, `${lang}/clasificacion[${fase}]: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  check(visibleIncludes(txt, exp.copas), `${lang}/clasificacion[${fase}]: no se ve «${exp.copas}»`);
  check(visibleIncludes(txt, exp.respart), `${lang}/clasificacion[${fase}]: no se ve la pestaña «${exp.respart}»`);
  check(visibleIncludes(txt, strip.meta), `${lang}/clasificacion[${fase}]: franja de liga sin «${strip.meta}»`);
  check(visibleIncludes(txt, exp.clubes), `${lang}/clasificacion[${fase}]: no se ve «${exp.clubes}» en la franja`);
  /* hero del club: chips y meta traducidos (siglas PG/PE/PP/DG cubiertas por
     fallback=0 y resolución directa — una sola letra no es prueba positiva) */
  check(visibleIncludes(txt, exp.puntos), `${lang}/clasificacion[${fase}]: no se ve «${exp.puntos}» en el hero`);
  check(visibleIncludes(txt, exp.diferencia), `${lang}/clasificacion[${fase}]: no se ve «${exp.diferencia}» en el hero`);
  check(visibleIncludes(txt, exp.jornada), `${lang}/clasificacion[${fase}]: no se ve «${exp.jornada}» en el hero`);
  check(!/\{[a-z]\}/.test(txt), `${lang}/clasificacion[${fase}]: huecos sin rellenar visibles`);
  check(ox <= 0, `${lang}/clasificacion[${fase}]: rebosado lateral de ${ox}px`);
  return { txt, strip };
}

/* 3) FASE A — estado inicial, sin jornadas: copas por empezar en todas las
   vistas, pestañas, plantilla (Ver filial + Sancionado) y empleados (año). */
for (const lang of ['it', 'fr', 'de']) {
  console.log(`\n=== IDIOMA ${lang} · estado inicial ===`);
  const exp = EXPECT[lang];
  await page.evaluate((l) => { PCF.i18n.setLang(l); PCF.i18n.missing.clear(); }, lang);

  await revisarClasificacion(lang, exp, 'inicial');

  /* resultados: la primera jornada sin disputar, lateral de copas intacto */
  await clearMissing();
  await abrirPantalla('resultados');
  let missAll = await missingNow();
  let miss = missSinWhite(missAll);
  let txt = await textoPantalla();
  let ox = await medirX();
  console.log(`  resultados: fallback=${miss.length} (ajena=${contarAjeno(missAll)}) overflowX=${ox}`);
  check(miss.length === 0, `${lang}/resultados: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  check(visibleIncludes(txt, exp.respart), `${lang}/resultados: no se ve «${exp.respart}»`);
  check(visibleIncludes(txt, exp.copas), `${lang}/resultados: no se ve «${exp.copas}»`);
  check(visibleIncludes(txt, exp.empezar), `${lang}/resultados: no se ve «${exp.empezar}» en el lateral de copas`);
  check(!/\{[a-z]\}/.test(txt), `${lang}/resultados: huecos sin rellenar visibles`);
  check(ox <= 0, `${lang}/resultados: rebosado lateral de ${ox}px`);

  /* ficha de copa: el botón del lateral abre el modal de competición */
  await clearMissing();
  await page.locator('#screen .cls-cup[data-arg="copa"]').first().click({ timeout: 8000 });
  await page.waitForTimeout(850);
  missAll = await missingNow();
  miss = missSinWhite(missAll);
  txt = await textoModal();
  ox = await medirXModal();
  console.log(`  competicion/copa: fallback=${miss.length} (ajena=${contarAjeno(missAll)}) overflowX=${ox}`);
  check(miss.length === 0, `${lang}/competicion: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  check(txt.trim().length > 30, `${lang}/competicion: el modal de copa no pintó contenido`);
  check(!/\{[a-z]\}/.test(txt), `${lang}/competicion: huecos sin rellenar visibles`);
  check(ox <= 0, `${lang}/competicion: rebosado lateral de ${ox}px`);
  await cerrarTodo();

  /* plantilla: botón Ver filial y chip del sancionado sembrado */
  await clearMissing();
  await abrirModal('plantilla');
  missAll = await missingNow();
  miss = missSinWhite(missAll);
  txt = await textoModal();
  ox = await medirXModal();
  console.log(`  plantilla: fallback=${miss.length} (ajena=${contarAjeno(missAll)}) overflowX=${ox}`);
  check(miss.length === 0, `${lang}/plantilla: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  check(visibleIncludes(txt, exp.verFilial), `${lang}/plantilla: no se ve «${exp.verFilial}»`);
  check(visibleIncludes(txt, exp.sancionado), `${lang}/plantilla: no se ve el chip «${exp.sancionado}»`);
  check(!/\{[a-z]\}/.test(txt), `${lang}/plantilla: huecos sin rellenar visibles`);
  check(ox <= 0, `${lang}/plantilla: rebosado lateral de ${ox}px`);

  /* empleados: el sueldo por año lleva la unidad traducida */
  await clearMissing();
  await abrirModal('empleados');
  missAll = await missingNow();
  miss = missSinWhite(missAll);
  txt = await textoModal();
  ox = await medirXModal();
  console.log(`  empleados: fallback=${miss.length} (ajena=${contarAjeno(missAll)}) overflowX=${ox}`);
  check(miss.length === 0, `${lang}/empleados: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  check(txt.includes(exp.ano), `${lang}/empleados: no se ve la unidad «${exp.ano}» en los sueldos`);
  check(!/\{[a-z]\}/.test(txt), `${lang}/empleados: huecos sin rellenar visibles`);
  check(ox <= 0, `${lang}/empleados: rebosado lateral de ${ox}px`);
  await cerrarTodo();
}

/* 4) FASE B — dos jornadas reales aceleradas por evaluate (mismo camino que
   el botón ¡Seguir!): Pichichi nace y el Zamora explica su mínimo. */
console.log('\n=== ACELERANDO 2 JORNADAS REALES ===');
await page.evaluate(() => {
  PCF.i18n.setLang('es');
  let guard = 0;
  while (PCF.league.state.results.length < 2 && guard++ < 12) PCF.league.playNext();
});
const tras2 = await page.evaluate(() => ({ jugadas: PCF.league.state.results.length, pich: PCF.league.pichichi().length, zamMin: PCF.league.zamora().minPj, zamLen: PCF.league.zamora().lista.length }));
console.log(`  jugadas=${tras2.jugadas} pichichi=${tras2.pich} zamoraMin=${tras2.zamMin} zamoraLista=${tras2.zamLen}`);
check(tras2.jugadas >= 2, `no se alcanzaron 2 jornadas (jugadas=${tras2.jugadas})`);
check(tras2.pich > 0, 'Pichichi vacío tras 2 jornadas');
check(tras2.zamLen === 0, `el Zamora no debería tener lista a las 2 jornadas (len=${tras2.zamLen})`);

for (const lang of ['it', 'fr', 'de']) {
  console.log(`\n=== IDIOMA ${lang} · tras 2 jornadas ===`);
  const exp = EXPECT[lang];
  await page.evaluate((l) => { PCF.i18n.setLang(l); PCF.i18n.missing.clear(); }, lang);
  const { txt, strip } = await revisarClasificacion(lang, exp, '2j');
  check(visibleIncludes(txt, exp.pich), `${lang}/clasificacion[2j]: no se ve «${exp.pich}»`);
  check(visibleIncludes(txt, exp.zam), `${lang}/clasificacion[2j]: no se ve «${exp.zam}»`);
  check(visibleIncludes(txt, strip.notaZamora), `${lang}/clasificacion[2j]: no se ve la nota del mínimo de porteros «${strip.notaZamora}»`);
  await cerrarTodo();
}

/* 5) FASE C — cinco jornadas reales: el Zamora ya tiene tabla con las
   columnas GC:PJ y Ratio traducidas. */
console.log('\n=== ACELERANDO HASTA 5 JORNADAS REALES ===');
await page.evaluate(() => {
  PCF.i18n.setLang('es');
  let guard = 0;
  while (PCF.league.state.results.length < 5 && guard++ < 14) PCF.league.playNext();
});
const tras5 = await page.evaluate(() => ({ jugadas: PCF.league.state.results.length, zamLen: PCF.league.zamora().lista.length }));
console.log(`  jugadas=${tras5.jugadas} zamoraLista=${tras5.zamLen}`);
check(tras5.jugadas >= 5, `no se alcanzaron 5 jornadas (jugadas=${tras5.jugadas})`);
check(tras5.zamLen > 0, 'el Zamora sigue vacío tras 5 jornadas');

for (const lang of ['it', 'fr', 'de']) {
  console.log(`\n=== IDIOMA ${lang} · tras 5 jornadas ===`);
  const exp = EXPECT[lang];
  await page.evaluate((l) => { PCF.i18n.setLang(l); PCF.i18n.missing.clear(); }, lang);
  const { txt } = await revisarClasificacion(lang, exp, '5j');
  check(visibleIncludes(txt, exp.pich), `${lang}/clasificacion[5j]: no se ve «${exp.pich}»`);
  check(visibleIncludes(txt, exp.zam), `${lang}/clasificacion[5j]: no se ve «${exp.zam}»`);
  /* los th de la tabla llevan text-transform uppercase e innerText los
     devuelve transformados: comparación insensible a caso como en familia */
  check(visibleIncludes(txt, exp.gcpj), `${lang}/clasificacion[5j]: no se ve la columna «${exp.gcpj}»`);
  check(visibleIncludes(txt, exp.ratio), `${lang}/clasificacion[5j]: no se ve la columna «${exp.ratio}»`);
  await page.screenshot({ path: `${outDir}/i18n-competiciones-${lang}.png` });
  await cerrarTodo();
}

await page.evaluate(() => PCF.i18n.setLang('es'));
console.log('\n=== RESULTADO ===');
if (errors.length) { console.log('ERRORES JS:'); errors.forEach((e) => console.log('  ' + e)); }
if (fails.length) { console.log('FALLOS:'); fails.forEach((f) => console.log('  ✗ ' + f)); }
console.log(fails.length === 0 && errors.length === 0 ? 'VERDE: i18n de competiciones verificado en pantalla (it/fr/de) y en inventario (7 idiomas)' : `ROJO: ${fails.length} fallos, ${errors.length} errores JS`);
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
