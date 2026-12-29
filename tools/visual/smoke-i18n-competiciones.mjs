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
  /* PV-01/PV-02 (calco PCF5): los nuevos textos del cromo compartido y de
     la tabla/rail de clasificación. */
  'Líder', 'Goleadores', 'Partidos de la jornada', 'Descenso', 'Equipo',
  'Liga', 'Pos', 'Pts', 'PJ', 'GF', 'GC', 'Resultados', 'Clasificación',
  /* PV-19 (calco PCF5 de COMPETICIÓN): título de la pantalla, banda
     PARTICIPANTES/ORDENADOR, selector de ronda y estados de la copa. */
  'Equipos en competiciones', 'Participantes', 'Eliminatoria',
  'Partido único', 'No disputada', 'Vuelta',
  'El club no disputa {comp} esta temporada.',
  'Los equipos dirigidos por jugadores muestran su nombre; el resto los controla el ordenador.',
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

/* Las pantallas de stage se abren por la fila del escritorio — desde
   PV-19 la ficha de competición también es pantalla (antes era modal). */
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

const missingNow = () => page.evaluate(() => [...PCF.i18n.missing]);
const clearMissing = () => page.evaluate(() => PCF.i18n.missing.clear());
const textoPantalla = () => page.evaluate(() => document.querySelector('#screen')?.innerText || '');
const medirX = () => page.evaluate(() => {
  const el = document.querySelector('.scr__body');
  return el ? el.scrollWidth - el.clientWidth : -999;
});
/* «La Liga» y los nombres propios de competición del pack ya no se registran
   como deuda: compName/compShort pasan por tData y las plantillas persistidas
   usan el marcador '@@' (ladrillo tData 2026-12-09 — los genéricos con fila
   en T, como «Copa del Rey», siguen flexionando por idioma; lo verifica este
   harness con «Coppa del Re»/«Coupe du Roi» visibles). Sin filtros ajenos:
   cualquier clave en missing es fallo. Hasta la tanda de economía aquí se
   filtraban también las 7 claves de cabecera/caja/mercado: ya saldadas, si
   vuelven a aparecer es regresión y debe fallar. */
const missSinWhite = (arr) => arr.filter((k) => !WHITELIST.has(k));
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
    pich: 'Trofeo Pichichi', zam: 'Trofeo Zamora', gcpj: 'GS:G', ratio: 'Media',
    verFilial: 'Vedi Primavera', ano: '/anno', sancionado: 'Squalificato',
    /* PV-01/PV-02: barra de jornada, nav entre secciones, chips de zona y
       banda del líder del calco PCF5 */
    barJornada: 'Partite della giornata', resultados: 'Risultati',
    clasificacion: 'Classifica', jornada: 'Giornata', goleadores: 'Marcatori',
    lider: 'Capolista', descenso: 'Retrocessione', equipo: 'Squadra',
    /* PV-19: la ficha de copa es pantalla — banda PARTICIPANTES y la
       columna ORDENADOR de EQUIPOS EN COMPETICIONES */
    participantes: 'Partecipanti', ordenador: 'Computer'
  },
  fr: {
    pich: 'Trophée Pichichi', zam: 'Trophée Zamora', gcpj: 'BC:J', ratio: 'Moyenne',
    verFilial: 'Voir la réserve', ano: '/an', sancionado: 'Suspendu',
    barJornada: 'Matches de la journée', resultados: 'Résultats',
    clasificacion: 'Classement', jornada: 'Journée', goleadores: 'Buteurs',
    lider: 'Leader', descenso: 'Relégation', equipo: 'Équipe',
    participantes: 'Participants', ordenador: 'Ordinateur'
  },
  de: {
    pich: 'Pichichi-Trophäe', zam: 'Zamora-Trophäe', gcpj: 'T−:Sp', ratio: 'Schnitt',
    verFilial: 'Reserve ansehen', ano: '/Jahr', sancionado: 'Gesperrt',
    barJornada: 'Spiele des Spieltags', resultados: 'Ergebnisse',
    clasificacion: 'Tabelle', jornada: 'Spieltag', goleadores: 'Torschützen',
    lider: 'Spitzenreiter', descenso: 'Abstieg', equipo: 'Mannschaft',
    participantes: 'Teilnehmer', ordenador: 'Computer'
  }
};

/* Nota dinámica del Zamora contra t() — positivo contra el propio motor
   de idiomas (PV-02: la franja «n clubes · Jornada n de m» ya no existe;
   el selector del calco muestra solo «Jornada ◀ n ▶»). */
const datosEsperados = () => page.evaluate(() => ({
  notaZamora: PCF.i18n.t('Aún no hay porteros con el mínimo de {n} partidos.', { n: PCF.league.zamora().minPj }),
  zamoraLen: PCF.league.zamora().lista.length,
  pichLen: PCF.league.pichichi().length,
  jugadas: PCF.league.state.results.length,
}));

async function revisarClasificacion(lang, exp, fase) {
  await clearMissing();
  await abrirPantalla('clasificacion');
  const missAll = await missingNow();
  const miss = missSinWhite(missAll);
  const txt = await textoPantalla();
  const ox = await medirX();
  const strip = await datosEsperados();
  const nCopas = await page.locator('#scr-body .p5railbtn[data-open="competicion"]').count();
  console.log(`  ${lang}/clasificacion[${fase}]: fallback=${miss.length} overflowX=${ox} copas=${nCopas}`);
  check(miss.length === 0, `${lang}/clasificacion[${fase}]: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  /* calco PCF5: selector de jornada, chips de zona (descenso traducido),
     rail con LÍDER + GOLEADORES + nav a Resultados y cabecera EQUIPO */
  check(visibleIncludes(txt, exp.jornada), `${lang}/clasificacion[${fase}]: no se ve «${exp.jornada}» en el selector`);
  check(visibleIncludes(txt, exp.descenso), `${lang}/clasificacion[${fase}]: no se ve el chip «${exp.descenso}»`);
  check(visibleIncludes(txt, exp.goleadores), `${lang}/clasificacion[${fase}]: no se ve «${exp.goleadores}»`);
  check(visibleIncludes(txt, exp.resultados), `${lang}/clasificacion[${fase}]: no se ve la nav «${exp.resultados}»`);
  check(visibleIncludes(txt, exp.lider), `${lang}/clasificacion[${fase}]: no se ve la banda «${exp.lider}»`);
  check(visibleIncludes(txt, exp.equipo), `${lang}/clasificacion[${fase}]: no se ve la cabecera «${exp.equipo}»`);
  check(nCopas > 0, `${lang}/clasificacion[${fase}]: sin botones de copa en el rail`);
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

  /* resultados (calco PV-01): barra «Partidos de la jornada» y rail de
     copas + nav a Clasificación */
  await clearMissing();
  await abrirPantalla('resultados');
  let missAll = await missingNow();
  let miss = missSinWhite(missAll);
  let txt = await textoPantalla();
  let ox = await medirX();
  const nCopasRes = await page.locator('#scr-body .p5railbtn[data-open="competicion"]').count();
  console.log(`  resultados: fallback=${miss.length} overflowX=${ox} copas=${nCopasRes}`);
  check(miss.length === 0, `${lang}/resultados: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  check(visibleIncludes(txt, exp.barJornada), `${lang}/resultados: no se ve la barra «${exp.barJornada}»`);
  check(visibleIncludes(txt, exp.clasificacion), `${lang}/resultados: no se ve la nav «${exp.clasificacion}»`);
  check(visibleIncludes(txt, exp.goleadores), `${lang}/resultados: no se ve «${exp.goleadores}»`);
  check(nCopasRes > 0, `${lang}/resultados: sin botones de copa en el rail`);
  check(!/\{[a-z]\}/.test(txt), `${lang}/resultados: huecos sin rellenar visibles`);
  check(ox <= 0, `${lang}/resultados: rebosado lateral de ${ox}px`);

  /* ficha de copa (PV-19): el botón del rail abre la PANTALLA de
     competición — tira con selector de ronda, eliminatoria y
     participantes */
  await clearMissing();
  await page.locator('#screen .p5railbtn[data-arg="copa"]').first().click({ timeout: 8000 });
  await page.waitForTimeout(850);
  missAll = await missingNow();
  miss = missSinWhite(missAll);
  txt = await textoPantalla();
  ox = await medirX();
  const esPantalla = await page.evaluate(() => {
    const sc = document.querySelector('#screen'), md = document.querySelector('#modal');
    return !!(sc && !sc.hidden) && (!md || md.hidden);
  });
  console.log(`  competicion/copa: fallback=${miss.length} overflowX=${ox} pantalla=${esPantalla}`);
  check(esPantalla, `${lang}/competicion: la ficha de copa ya no es pantalla`);
  check(miss.length === 0, `${lang}/competicion: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  check(txt.trim().length > 30, `${lang}/competicion: la pantalla de copa no pintó contenido`);
  check(visibleIncludes(txt, exp.participantes), `${lang}/competicion: no se ve la banda «${exp.participantes}»`);
  check(visibleIncludes(txt, exp.ordenador), `${lang}/competicion: no se ve «${exp.ordenador}» en participantes`);
  check(!/\{[a-z]\}/.test(txt), `${lang}/competicion: huecos sin rellenar visibles`);
  check(ox <= 0, `${lang}/competicion: rebosado lateral de ${ox}px`);
  await cerrarTodo();

  /* plantilla: botón Ver filial y chip del sancionado sembrado */
  await clearMissing();
  await abrirPantalla('plantilla');
  missAll = await missingNow();
  miss = missSinWhite(missAll);
  txt = await textoPantalla();
  ox = await medirX();
  console.log(`  plantilla: fallback=${miss.length} overflowX=${ox}`);
  check(miss.length === 0, `${lang}/plantilla: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  check(visibleIncludes(txt, exp.verFilial), `${lang}/plantilla: no se ve «${exp.verFilial}»`);
  check(visibleIncludes(txt, exp.sancionado), `${lang}/plantilla: no se ve el chip «${exp.sancionado}»`);
  check(!/\{[a-z]\}/.test(txt), `${lang}/plantilla: huecos sin rellenar visibles`);
  check(ox <= 0, `${lang}/plantilla: rebosado lateral de ${ox}px`);

  /* empleados: el sueldo por año lleva la unidad traducida */
  await clearMissing();
  await abrirPantalla('empleados');
  missAll = await missingNow();
  miss = missSinWhite(missAll);
  txt = await textoPantalla();
  ox = await medirX();
  console.log(`  empleados: fallback=${miss.length} overflowX=${ox}`);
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
