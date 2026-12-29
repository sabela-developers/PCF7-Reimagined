/* Verificación end-to-end del i18n de las ZONAS MENORES del escritorio
   (ladrillo 2026-12-10 noche XII): calendario, decisiones, estadio, rival,
   el diario de noticias con crónicas reales y el partido en vivo con su
   moviola — las últimas zonas del desk sin harness i18n propio.
   INVENTARIO PREVIO HONESTO (probes tools/_probe-zonas-menores.mjs y
   _probe-zonas-profundo.mjs, medidos en vivo ANTES de escribir nada): la
   deuda de estas zonas era CERO tanto en primer render como con el estado
   poblado (3 jornadas reales, diario con crónicas, interacciones de
   decisiones). Pero el PRIMER recorrido vivo de este harness descubrió la
   deuda que los probes no veían porque exige estados aún más profundos:
   una roja en el partido jugado («¡Tarjeta roja para {p}!» y su hermana
   «Segunda amarilla para {p}: ¡expulsado!» — las únicas 2 de las 24 claves
   key: de league.js sin fila, inventario completo en tools/_probe-cronicas.py)
   y la categoría «Champions» del diario (la crónica de copa usa el short de
   la competición como categoría — league.js:1915 — y se pinta con t(n.cat);
   el resto de shorts ya tenían filas genéricas). Reparadas las 3 con
   tools/_insert-i18n-cronicas.py siguiendo el patrón consolidado de filas
   genéricas de competición y las convenciones de las crónicas vecinas.
   Arranque Real Madrid 2000/01, 3 jornadas reales por L.playNext() para
   poblar y recorrido en it/fr/de con delta cero de PCF.i18n.missing (salvo
   símbolos sin lengua), rebosado lateral cero, positivos visibles y huecos
   {…} rellenados. Además resuelve el inventario curado del lote en los 7
   idiomas. OJO: todas estas zonas son MODALES (ninguna está en
   SCREEN_VIEWS) — se mide #modal-body. El partido se juega entero por la
   interfaz en cada idioma (previa → «Resultado rápido», instantáneo por
   dentro) y la moviola se abre desde su botón real post-partido.
   Uso: node tools/visual/smoke-i18n-zonas.mjs [url] */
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

/* Inventario curado del lote: las claves representativas de las seis zonas
   (todas existían antes de este harness — no hay bloque insertado propio).
   Si alguien borra filas de T de esta zona, la resolución directa lo delata. */
const LOTE = [
  // calendario (calco PCF5 de PV-03: meses, banda HOY, próximos, leyenda)
  'Calendario', 'El calendario', 'Hoy', 'Próximos', 'Resultados', 'Clasificación', 'Por sortear',
  'Liga los domingos, Copa del Rey los miércoles y Copa de la UEFA los jueves. Pulsa un partido para verlo en la cabecera.',
  'V', 'E', 'D',
  // decisiones (calco «JUNTA DIRECTIVA» de PV-14)
  'Decisiones', 'Junta directiva', 'Evaluación como manager', 'Confianza de los directivos', 'Confianza del público',
  'Precio medio de la entrada', 'Asistencia prevista', 'Taquilla prevista',
  'Aforo', 'Primas del vestuario', 'Por partido', 'Por objetivo', '{n} mill.',
  'Cada victoria cuesta {n} M en primas y sube la moral del vestuario.',
  'La prima por objetivo se abona si el equipo cumple la meta de la junta: {n} M para el vestuario.',
  'Créditos bancarios', 'Cantidad', 'A pagar', 'Sin créditos vivos.', 'Info manager',
  'por partido en casa', '{n}% del aforo',
  // estadio
  'Aforo actual', 'Obras realizadas: {n} de {m}', 'Construir', 'Hecho',
  // rival (calco PCF5 de PV-04: informe, niebla, facetas, rail)
  'Ver rival', 'Informe del rival', 'Ojeador', 'Posición', 'Goles', 'Racha', 'últimos 5 partidos', 'a favor / en contra',
  'Juega en casa', 'Nivel {n} de {m}', 'Media equipo', 'Últimos resultados', 'Goleadores',
  'Juega en {stadium}', '{n}º en Liga', 'Parámetros', 'Calificación', 'Once probable', 'Media', 'Jugador',
  'Su mejor faceta', 'Su flanco', 'Aún sin resultados en liga.', 'Sin goles anotados.',
  'Necesitas un analista de rivales o más conocimiento del club para descubrir a sus jugadores.',
  'No hay registro de su plantilla en esta competición.',
  'Segundo entrenador', 'Analista táctico', 'Función sin cubrir', 'Contratar',
  'Portero', 'Defensa', 'Centrocampista', 'Delantero', 'Pase', 'Regate', 'Remate', 'Entradas', 'Tiro',
  'Somos favoritos: hay que imponer nuestro ritmo desde el principio.',
  'Rival superior. Conviene juntar líneas y salir a la contra.',
  'Partido muy igualado: los detalles decidirán.',
  // diario (con las categorías de copa, que viajan como short de competición)
  'Noticias', 'Diario deportivo', 'Tras la jornada {n}', 'Pretemporada', 'Crónica', 'Champions',
  // papel «News extra» (PV-05): secciones, semanas y la sanción de la roja
  'Lesiones', 'Sanciones', 'Actual', 'Semanas', 'General', 'Anterior',
  'Sin noticias en esta sección.', '{p} cumplirá un partido de sanción tras la expulsión.',
  // mercado «Jugadores a la venta» (PV-06): rótulos de la tabla y el rail
  'Rescisión', 'Secretario', 'Criterios de búsqueda', 'Jugadores a la venta', 'Ficha semanal',
  'Mercado de fichajes · Verano {y}', 'ME', 'MO', 'Presupuesto de fichajes',
  // crónicas del partido: tarjetas (la roja y la segunda amarilla fueron la
  // deuda real descubierta por este harness en su primer recorrido vivo)
  'Tarjeta amarilla para {p}', '¡Tarjeta roja para {p}!', 'Segunda amarilla para {p}: ¡expulsado!',
  '¡Gol de {p}!', '¡Gol de penalti de {p}!', 'Gol del {team}', 'Descanso',
  // partido en vivo + moviola
  'Previa', 'Jugar partido', 'Resultado rápido', 'Revisar alineación', 'Los equipos saltan al terreno de juego…',
  'Partido en juego…', 'Final', 'Final del partido', 'Continuar', 'Moviola', 'Resultados de la jornada', 'Clasificación',
  'Partido sin goles: los porteros fueron los protagonistas.',
  // países de la bolsa europea (coachOf pinta t(tm.country) bajo el club
  // extranjero en la cabecera del partido — la deuda «Rusia»/«Grecia» fue
  // aleatoria según el sorteo; la resolución directa la hace determinista.
  // Es la tabla COUNTRY_ES de packboot.js entera, las 42)
  'Albania', 'Armenia', 'Austria', 'Azerbaiyán', 'Bélgica', 'Bulgaria', 'Bosnia', 'Bielorrusia',
  'Suiza', 'Chipre', 'Chequia', 'Alemania', 'Dinamarca', 'Inglaterra', 'Escocia', 'Gales',
  'Irlanda del Norte', 'España', 'Estonia', 'Finlandia', 'Francia', 'Georgia', 'Grecia', 'Croacia',
  'Hungría', 'Irlanda', 'Israel', 'Italia', 'Kazajistán', 'Lituania', 'Luxemburgo', 'Letonia',
  'Moldavia', 'Macedonia', 'Países Bajos', 'Noruega', 'Polonia', 'Portugal', 'Rumanía', 'Rusia',
  'Serbia', 'Eslovaquia', 'Eslovenia', 'Suecia', 'Turquía', 'Ucrania',
];
if (LOTE.length < 45) throw new Error('inventario del lote sospechosamente corto: ' + LOTE.length);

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
await page.waitForTimeout(1200);

const boot = await page.evaluate(() => ({ booted: PCF.packboot.booted(), season: PCF.DATA.season }));
check(boot.booted, 'packboot no arrancó');
check(boot.season === '2000/2001', `temporada inesperada: ${boot.season}`);

/* 3 jornadas reales por el camino del botón ¡Seguir!: pueblan el calendario
   con resultados, el diario con crónicas y la tabla del rival con racha. */
await page.evaluate(() => {
  const L = PCF.league;
  let iter = 0;
  while (L.state.results.length < 3 && iter < 40 && !L.over) {
    const b = L.board && L.board();
    if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
    L.playNext(); iter++;
  }
});
await page.waitForTimeout(600);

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

/* F-27a: las zonas de este harness son pantallas (calendario, decisiones,
   estadio, rival, noticias) — se acepta cualquiera de las dos capas. */
async function abrirZona(zona) {
  for (let intento = 0; intento < 3; intento++) {
    try {
      await page.locator(`[data-open="${zona}"]:visible`).first().click({ timeout: 5000 });
      await page.waitForFunction(() => {
        const md = document.querySelector('#modal');
        const sc = document.querySelector('#screen');
        return (md && !md.hidden) || (sc && !sc.hidden);
      }, { timeout: 5000 });
      return true;
    } catch (e) { await page.waitForTimeout(500); }
  }
  return false;
}

const missingNow = () => page.evaluate(() => [...PCF.i18n.missing]);
const clearMissing = () => page.evaluate(() => PCF.i18n.missing.clear());
/* la lectura honesta es la capa superior: modal si está abierto, si no la
   pantalla (F-27a) */
const textoModal = () => page.evaluate(() => {
  const md = document.querySelector('#modal');
  if (md && !md.hidden) return md.innerText || '';
  const sc = document.querySelector('#screen');
  return (sc && !sc.hidden) ? (sc.innerText || '') : '';
});
const medirXModal = () => page.evaluate(() => {
  const md = document.querySelector('#modal');
  if (md && !md.hidden) {
    const el = document.querySelector('#modal-body');
    return el ? el.scrollWidth - el.clientWidth : -999;
  }
  const sc = document.querySelector('#screen');
  if (sc && !sc.hidden) {
    const el = document.querySelector('#scr-body');
    return el ? el.scrollWidth - el.clientWidth : -999;
  }
  return -999;
});
const missSinWhite = (arr) => arr.filter((k) => !WHITELIST.has(k));
const visibleIncludes = (txt, needle) => txt.toLowerCase().includes(needle.toLowerCase());

/* 1) Resolución directa del inventario completo en los siete idiomas. */
console.log('=== RESOLUCIÓN DIRECTA DEL INVENTARIO ===');
console.log('claves del lote de zonas menores:', LOTE.length);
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

/* 2) Recorrido visual real en it/fr/de. Positivos duros extraídos de las
   filas de T al construir el harness (si la fila cambia a peor, salta). */
const EXPECT = {
  it: {
    hoy: 'Oggi', proximos: 'Prossimi', jornada: 'Giornata',
    directiva: 'Giunta direttiva', sinPrima: 'Per partita',
    aforoActual: 'Capienza attuale', construir: 'Costruisci',
    informe: "Rapporto sull'avversario", ojeador: 'Osservatore',
    diario: 'Giornale sportivo', cronica: 'Cronaca',
    jugar: 'Gioca la partita', rapido: 'Risultato rapido', saltan: 'Le squadre entrano in campo',
    continuar: 'Continua', moviola: 'Moviola', finPartido: 'Fischio finale', finReloj: 'Fine',
  },
  fr: {
    hoy: "Aujourd'hui", proximos: 'À venir', jornada: 'Journée',
    directiva: "Conseil d'administration", sinPrima: 'Par match',
    aforoActual: 'Capacité actuelle', construir: 'Construire',
    informe: "Rapport sur l'adversaire", ojeador: 'Recruteur',
    diario: 'Journal sportif', cronica: 'Compte rendu',
    jugar: 'Jouer le match', rapido: 'Résultat rapide', saltan: 'Les équipes entrent sur le terrain',
    continuar: 'Continuer', moviola: 'Ralenti', finPartido: 'Fin du match', finReloj: 'Fin',
  },
  de: {
    hoy: 'Heute', proximos: 'Demnächst', jornada: 'Spieltag',
    directiva: 'Vorstand', sinPrima: 'Pro Spiel',
    aforoActual: 'Aktuelle Kapazität', construir: 'Bauen',
    informe: 'Gegnerbericht', ojeador: 'Scout',
    diario: 'Sportzeitung', cronica: 'Spielbericht',
    jugar: 'Spiel starten', rapido: 'Schnellergebnis', saltan: 'Die Mannschaften laufen ein',
    continuar: 'Weiter', moviola: 'Zeitlupe', finPartido: 'Abpfiff', finReloj: 'Ende',
  },
};

const sinHuecos = (txt) => !/\{[a-z]+\}/.test(txt);

for (const lang of ['it', 'fr', 'de']) {
  console.log(`\n=== IDIOMA ${lang} ===`);
  const exp = EXPECT[lang];
  await page.evaluate((l) => { PCF.i18n.setLang(l); }, lang);

  /* --- CALENDARIO --- */
  await cerrarTodo();
  await clearMissing();
  check(await abrirZona('calendario'), `${lang}: no se pudo abrir calendario`);
  await page.waitForTimeout(700);
  let miss = missSinWhite(await missingNow());
  let txt = await textoModal();
  let ox = await medirXModal();
  console.log(`  calendario: fallback=${miss.length} overflowX=${ox}`);
  check(miss.length === 0, `${lang}/calendario: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  check(visibleIncludes(txt, exp.hoy), `${lang}/calendario: no se ve la etiqueta HOY «${exp.hoy}»`);
  check(visibleIncludes(txt, exp.proximos), `${lang}/calendario: no se ve la etiqueta PRÓXIMOS «${exp.proximos}»`);
  /* la tira de competición de cada fila próxima lleva la ronda en el
     idioma («Jornada 4»); el «Por sortear» honesto solo aparece cuando
     una eliminatoria entra en ventana sin sorteo (smoke-copa la sigue) */
  check(visibleIncludes(txt, exp.jornada), `${lang}/calendario: no se ve la ronda «${exp.jornada} n» en próximos`);
  /* la nota larga del pie, interpolación-free: cadena completa contra t() */
  const notaCal = await page.evaluate(() => PCF.i18n.t('Liga los domingos, Copa del Rey los miércoles y Copa de la UEFA los jueves. Pulsa un partido para verlo en la cabecera.'));
  check(visibleIncludes(txt, notaCal), `${lang}/calendario: no se ve la nota larga traducida`);
  check(sinHuecos(txt), `${lang}/calendario: huecos sin rellenar visibles`);
  check(ox <= 0, `${lang}/calendario: rebosado lateral de ${ox}px`);
  /* resultados reales V/E/D pintados con la letra del idioma (t('V')…)
     — en el calco PV-03 viven como insignia del día jugado */
  const letraV = await page.evaluate(() => PCF.i18n.t('V'));
  const hayResultado = await page.evaluate(() => !!document.querySelector('#screen .p5mon__d .st'));
  check(hayResultado, `${lang}/calendario: no hay ningún resultado pintado tras 3 jornadas`);
  /* interacción real: pulsar un partido del calendario cambia la cabecera */
  const filaEv = page.locator('#screen [data-action="view-week"]').first();
  if (await filaEv.count()) {
    await clearMissing();
    await filaEv.click().catch(() => {});
    await page.waitForTimeout(500);
    miss = missSinWhite(await missingNow());
    check(miss.length === 0, `${lang}/calendario: fallback tras pulsar un partido: ${miss.slice(0, 3).join(' | ')}`);
  }

  /* --- DECISIONES --- */
  await cerrarTodo();
  await clearMissing();
  check(await abrirZona('decisiones'), `${lang}: no se pudo abrir decisiones`);
  await page.waitForTimeout(700);
  miss = missSinWhite(await missingNow());
  txt = await textoModal();
  ox = await medirXModal();
  console.log(`  decisiones: fallback=${miss.length} overflowX=${ox}`);
  check(miss.length === 0, `${lang}/decisiones: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  check(visibleIncludes(txt, exp.directiva), `${lang}/decisiones: no se ve «${exp.directiva}»`);
  check(visibleIncludes(txt, exp.sinPrima), `${lang}/decisiones: no se ve «${exp.sinPrima}»`);
  check(sinHuecos(txt), `${lang}/decisiones: huecos sin rellenar visibles`);
  check(ox <= 0, `${lang}/decisiones: rebosado lateral de ${ox}px`);
  /* interacción real: el campo ◀▶ prepara la prima y el ok la firma —
     la nota se repinta con el coste nuevo (calco PV-14). Determinista:
     se sube hasta el tope (3) y se firma con ok, sin depender del
     bonus que traiga el fixture. */
  const stepMas = page.locator('#screen [data-action="prima-step"][data-arg="1"]');
  if (await stepMas.count()) {
    await clearMissing();
    while (!(await stepMas.isDisabled())) { await stepMas.click(); await page.waitForTimeout(200); }
    const okAlza = page.locator('#screen [data-action="prima-ok"]');
    if (!(await okAlza.isDisabled())) await okAlza.click();
    await page.waitForTimeout(600);
    miss = missSinWhite(await missingNow());
    txt = await textoModal();
    const notaPrima = await page.evaluate(() => PCF.i18n.t('Cada victoria cuesta {n} M en primas y sube la moral del vestuario.', { n: 33 }));
    check(miss.length === 0, `${lang}/decisiones: fallback tras cambiar la prima: ${miss.slice(0, 3).join(' | ')}`);
    check(visibleIncludes(txt, notaPrima), `${lang}/decisiones: la nota de primas no se repintó traducida («${notaPrima}»)`);
    check(sinHuecos(txt), `${lang}/decisiones: huecos sin rellenar tras cambiar prima`);
    /* devolver la prima a 0 para no ensuciar la economía del resto del harness */
    const stepMenos = page.locator('#screen [data-action="prima-step"][data-arg="-1"]');
    while (!(await stepMenos.isDisabled())) { await stepMenos.click(); await page.waitForTimeout(200); }
    const okCero = page.locator('#screen [data-action="prima-ok"]');
    if (!(await okCero.isDisabled())) await okCero.click();
    await page.waitForTimeout(400);
  } else check(false, `${lang}/decisiones: no está el campo de prima ◀▶ con su ok`);
  /* interacción real: mover el slider del precio actualiza asistencia/taquilla */
  const rng = page.locator('#screen #rng-ticket').first();
  if (await rng.count()) {
    await clearMissing();
    await rng.evaluate((el) => { el.value = '4000'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.waitForTimeout(400);
    miss = missSinWhite(await missingNow());
    check(miss.length === 0, `${lang}/decisiones: fallback tras mover el precio: ${miss.slice(0, 3).join(' | ')}`);
  }

  /* --- ESTADIO --- */
  await cerrarTodo();
  await clearMissing();
  check(await abrirZona('estadio'), `${lang}: no se pudo abrir estadio`);
  await page.waitForTimeout(700);
  miss = missSinWhite(await missingNow());
  txt = await textoModal();
  ox = await medirXModal();
  console.log(`  estadio: fallback=${miss.length} overflowX=${ox}`);
  check(miss.length === 0, `${lang}/estadio: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  check(visibleIncludes(txt, exp.aforoActual), `${lang}/estadio: no se ve «${exp.aforoActual}»`);
  /* botón de obrar: según el estado de cada mejora sale Construir o Hecho,
     ambos traducidos — se exige que al menos uno de los dos aparezca */
  /* las obras viven en tarjetas .stcard desde F-37/F-38: el botón Construir
     y el sello Hecho (no es .btn) se recogen de las tarjetas */
  const btnsObras = await page.evaluate(() => [...document.querySelectorAll('#screen .stcard .btn, #screen .stcard .stcard__done')].map((b) => b.textContent.trim()));
  const tConst = await page.evaluate(() => [PCF.i18n.t('Construir'), PCF.i18n.t('Hecho')]);
  check(btnsObras.length > 0, `${lang}/estadio: no hay botones de obras`);
  check(btnsObras.some((b) => tConst.includes(b)), `${lang}/estadio: ningún botón de obra traducido (${btnsObras.slice(0, 3).join('/')})`);
  check(sinHuecos(txt), `${lang}/estadio: huecos sin rellenar visibles`);
  check(ox <= 0, `${lang}/estadio: rebosado lateral de ${ox}px`);

  /* --- RIVAL --- */
  await cerrarTodo();
  await clearMissing();
  check(await abrirZona('rival'), `${lang}: no se pudo abrir rival`);
  await page.waitForTimeout(700);
  miss = missSinWhite(await missingNow());
  txt = await textoModal();
  ox = await medirXModal();
  console.log(`  rival: fallback=${miss.length} overflowX=${ox}`);
  check(miss.length === 0, `${lang}/rival: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  check(visibleIncludes(txt, exp.informe), `${lang}/rival: no se ve «${exp.informe}»`);
  check(visibleIncludes(txt, exp.ojeador), `${lang}/rival: no se ve «${exp.ojeador}»`);
  /* el verdict del ojeador es uno de los tres según la fuerza: se exige que
     el visible sea exactamente uno de los traducidos (no el español) */
  const verdicts = await page.evaluate(() => [
    PCF.i18n.t('Somos favoritos: hay que imponer nuestro ritmo desde el principio.'),
    PCF.i18n.t('Rival superior. Conviene juntar líneas y salir a la contra.'),
    PCF.i18n.t('Partido muy igualado: los detalles decidirán.'),
  ]);
  check(verdicts.some((v) => visibleIncludes(txt, v)), `${lang}/rival: el verdict del ojeador no es ninguna de las traducciones`);
  check(sinHuecos(txt), `${lang}/rival: huecos sin rellenar visibles`);
  check(ox <= 0, `${lang}/rival: rebosado lateral de ${ox}px`);

  /* --- NOTICIAS (diario con crónicas reales) --- */
  await cerrarTodo();
  await clearMissing();
  check(await abrirZona('noticias'), `${lang}: no se pudo abrir noticias`);
  await page.waitForTimeout(700);
  /* el papel PV-05 abre en FICHAJES como el original: las crónicas y su
     fecha viven en la pestaña GENERAL del archivo — vía real por sus
     pestañas (así quedan ejercitadas las dos conmutaciones) */
  await page.locator('.p5news__tab[data-arg="general"]').click();
  await page.waitForTimeout(400);
  await page.locator('.p5news__sem[data-arg="anterior"]').click();
  await page.waitForTimeout(400);
  miss = missSinWhite(await missingNow());
  txt = await textoModal();
  ox = await medirXModal();
  console.log(`  noticias: fallback=${miss.length} overflowX=${ox}`);
  check(miss.length === 0, `${lang}/noticias: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  check(visibleIncludes(txt, exp.diario), `${lang}/noticias: no se ve «${exp.diario}»`);
  /* la categoría Crónica solo aparece porque hay crónicas reales de verdad */
  check(visibleIncludes(txt, exp.cronica), `${lang}/noticias: no se ve la categoría «${exp.cronica}» (¿no hay crónicas tras 3 jornadas?)`);
  /* las fechas de las crónicas van interpoladas: cadena completa contra t() */
  const fechaTipo = await page.evaluate(() => PCF.i18n.t('Tras la jornada {n}', { n: 1 }));
  check(visibleIncludes(txt, fechaTipo), `${lang}/noticias: no se ve la fecha «${fechaTipo}»`);
  check(sinHuecos(txt), `${lang}/noticias: huecos sin rellenar visibles`);
  check(ox <= 0, `${lang}/noticias: rebosado lateral de ${ox}px`);
  if (lang === 'de') await page.screenshot({ path: `${outDir}/i18n-zonas-diario-de.png` });

  /* --- PARTIDO EN VIVO: previa → resultado rápido → final → moviola --- */
  await cerrarTodo();
  await clearMissing();
  await page.locator('#btn-play').first().click();
  await page.waitForFunction(() => {
    const md = document.querySelector('#modal');
    return md && !md.hidden && !!md.querySelector('#match-log');
  }, { timeout: 8000 });
  await page.waitForTimeout(600);
  miss = missSinWhite(await missingNow());
  txt = await textoModal();
  console.log(`  partido/previa: fallback=${miss.length}`);
  check(miss.length === 0, `${lang}/previa: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  check(visibleIncludes(txt, exp.jugar), `${lang}/previa: no se ve «${exp.jugar}»`);
  check(visibleIncludes(txt, exp.rapido), `${lang}/previa: no se ve «${exp.rapido}»`);
  check(visibleIncludes(txt, exp.saltan), `${lang}/previa: no se ve «${exp.saltan}»`);
  check(sinHuecos(txt), `${lang}/previa: huecos sin rellenar visibles`);

  await clearMissing();
  await page.locator('#modal [data-action="quick"]').first().click();
  await page.waitForFunction(() => {
    return !!document.querySelector('#modal #match-actions [data-open="moviola"]');
  }, { timeout: 15000 });
  await page.waitForTimeout(600);
  miss = missSinWhite(await missingNow());
  txt = await textoModal();
  console.log(`  partido/final: fallback=${miss.length}`);
  check(miss.length === 0, `${lang}/final: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  check(visibleIncludes(txt, exp.continuar), `${lang}/final: no se ve «${exp.continuar}»`);
  check(visibleIncludes(txt, exp.moviola), `${lang}/final: no se ve «${exp.moviola}»`);
  check(visibleIncludes(txt, exp.finPartido), `${lang}/final: no se ve «${exp.finPartido}» en el registro`);
  const reloj = await page.evaluate(() => document.querySelector('#m-clock')?.textContent || '');
  check(reloj.trim() === exp.finReloj, `${lang}/final: el reloj dice «${reloj}» y no «${exp.finReloj}»`);
  /* los eventos de la crónica pintados en vivo no llevan huecos sin rellenar */
  const logTxt = await page.evaluate(() => document.querySelector('#match-log')?.innerText || '');
  check(sinHuecos(logTxt), `${lang}/final: huecos sin rellenar en la crónica en vivo`);
  if (lang === 'de') await page.screenshot({ path: `${outDir}/i18n-zonas-partido-de.png` });

  /* moviola: botón real del post-partido */
  await clearMissing();
  await page.locator('#modal #match-actions [data-open="moviola"]').first().click();
  await page.waitForFunction(() => {
    const md = document.querySelector('#modal');
    return md && !md.hidden && !!md.querySelector('.match, .list');
  }, { timeout: 6000 });
  await page.waitForTimeout(600);
  miss = missSinWhite(await missingNow());
  txt = await textoModal();
  console.log(`  moviola: fallback=${miss.length}`);
  check(miss.length === 0, `${lang}/moviola: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  /* la moviola pinta los goles con sus minutos o la nota de partido sin goles:
     uno de los dos caminos, ambos traducidos */
  const hayGoles = await page.evaluate(() => document.querySelectorAll('#modal .item--goal').length);
  const notaSinGoles = await page.evaluate(() => PCF.i18n.t('Partido sin goles: los porteros fueron los protagonistas.'));
  check(hayGoles > 0 || visibleIncludes(txt, notaSinGoles), `${lang}/moviola: ni goles pintados ni la nota de sin goles traducida`);
  check(sinHuecos(txt), `${lang}/moviola: huecos sin rellenar visibles`);
  ox = await medirXModal();
  check(ox <= 0, `${lang}/moviola: rebosado lateral de ${ox}px`);
  if (lang === 'de') await page.screenshot({ path: `${outDir}/i18n-zonas-moviola-de.png` });
  await cerrarTodo();
}

await page.evaluate(() => { PCF.i18n.setLang('es'); });

console.log('\n=== RESULTADO ===');
if (errors.length) { console.log('ERRORES JS:'); errors.forEach((e) => console.log('  ' + e)); }
if (fails.length) { console.log('FALLOS:'); fails.forEach((f) => console.log('  ✗ ' + f)); }
console.log(fails.length === 0 && errors.length === 0
  ? 'VERDE: i18n de zonas menores verificado en pantalla (it/fr/de) y en inventario (7 idiomas)'
  : `ROJO: ${fails.length} fallos, ${errors.length} errores JS`);
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
