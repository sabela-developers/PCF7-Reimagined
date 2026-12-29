/* Verificación end-to-end del i18n de la pantalla de FIN DE TEMPORADA
   (ladrillo 2026-12-10 noche XIII): el cierre rico de L.over — héroe de
   campeón, ficha «Tu temporada», copas con su arco, Pichichi/Zamora
   finales, acciones y la cabecera en estado de temporada terminada.
   Es la última zona del escritorio sin harness i18n propio.
   INVENTARIO PREVIO HONESTO (regla del relevo), dos probes de una pasada:
   · tools/_probe-finstatic.py — las 34 claves estáticas de la pantalla ya
     tenían TODAS fila en T (deuda estática cero, como en zonas menores).
   · tools/_probe-fin-over.mjs — la pantalla EN VIVO (temporada entera
     acelerada por playNext, el camino real) descubrió la deuda que el
     estático no podía ver: el HOMÓNIMO «Final». La fila «Final» de T
     significa fin del PARTIDO («Fine»/«Fin»/«Ende»/«Koniec»/«Конец»/
     «終了»/«终场» — correcta en el reloj y la moviola) pero las rondas de
     copa se llaman igual en los datos, y el cierre pintaba «Eliminati in
     Fine» / «Éliminés en Fin» / «Ausgeschieden im Ende» — «eliminados en
     el FIN», semánticamente roto en los 7 idiomas. Reparado con el
     mecanismo de homónimos consolidado: la ronda final pasa a ser
     «Final::ronda» en los datos (tools/_patch-finalronda-data.py — la
     única fuente de rondas es data.js; packboot nunca redefine
     competitions y rounds.name solo se pinta, nunca se compara) y su fila
     propia de T (tools/_insert-i18n-finalronda.py): Finale/Finale/Finale/
     Finał/Финал/決勝/决赛 — la acepción deportiva. app.js no se tocó:
     está contaminado por la reescritura paralela de la pizarra.
   Arranque Real Madrid 2000/01, temporada entera acelerada por L.playNext()
   y recorrido en it/fr/de con delta cero de PCF.i18n.missing (salvo símbolos
   sin lengua), rebosado lateral cero, positivos duros extraídos de T al
   construir el harness y contraste del arco de copas contra la verdad del
   motor (la ronda de eliminación real de cada copa, con su traducción
   hardcoded — si la fila cambia a peor, salta). Además: chequeo SEMÁNTICO
   del homónimo — «Final::ronda» debe resolver la acepción deportiva y
   «Final» a secas debe SEGUIR resolviendo la de fin de partido; el missing
   no puede ver esa regresión porque T[key] || T[visibleKey] la enmascara.
   OJO: el estado de cada copa es aleatorio (campeón/eliminado y en qué
   ronda) — las comprobaciones de filas de copa son dinámicas contra el
   motor, nunca asumen un desenlace. La cabecera se mide tras cerrar los
   modales y esperar el repintado (renderInfo llega tarde al cambio de
   idioma — medirla al abrir el modal mide el idioma anterior).
   Uso: node tools/visual/smoke-i18n-fin.mjs [url] */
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

/* Inventario curado del lote: las claves representativas de la pantalla de
   fin de temporada y de la cabecera en estado L.over. */
const LOTE = [
  // héroe de campeón
  '¡Campeones de Liga!', 'Campeón de Liga', '{n} puntos',
  // ficha «Tu temporada»
  'Tu temporada', 'Posición', 'Puntos', 'Diferencia', 'Goles', 'PG', 'PE', 'PP',
  // copas y su arco
  'Copas y torneos', '¡Campeones!', 'Eliminados en {round}', 'Eliminados',
  // rondas de copa posibles en el arco (la final va por homónimo)
  'Dieciseisavos', 'Octavos', 'Cuartos', 'Semifinal', 'Final::ronda',
  '1ª ronda', '2ª ronda', '3ª ronda',
  // marco del modal y acciones
  'Temporada', 'Fin de la temporada {season}', 'Ver clasificación', 'Nueva temporada',
  // Pichichi/Zamora finales
  'Trofeo Pichichi', 'Jugador', 'Trofeo Zamora', 'Portero', 'GC:PJ', 'Ratio',
  'Aún no hay porteros con el mínimo de {n} partidos.',
  // cabecera con L.over
  'Fin de temporada', 'Temporada finalizada',
  'Temporada terminada: consulta la clasificación final o empieza otra.',
];
if (LOTE.length < 30) throw new Error('inventario del lote sospechosamente corto: ' + LOTE.length);

/* Positivos duros extraídos de las filas de T al construir el harness. */
const EXPECT = {
  it: {
    heroUser: 'Campioni della Liga!', heroOtro: 'Campione della Liga',
    tuTemporada: 'La tua stagione', copas: 'Coppe e tornei',
    posicion: 'Posizione', puntos: 'Punti', diferencia: 'Differenza', goles: 'Gol',
    campeones: 'Campioni!', eliminados: 'Eliminati', eliminadosEn: 'Eliminati in',
    verClasif: 'Vedi classifica', nuevaTemporada: 'Nuova stagione',
    tituloFin: 'Fine della stagione 2000/2001',
    pichichi: 'Trofeo Pichichi', zamora: 'Trofeo Zamora',
    finTemporada: 'Fine stagione',
    finRonda: 'Finale', finPartido: 'Fine',
    rondas: { 'Dieciseisavos': 'Sedicesimi', 'Octavos': 'Ottavi', 'Cuartos': 'Quarti', 'Semifinal': 'Semifinale', 'Final': 'Finale', '1ª ronda': '1º turno', '2ª ronda': '2º turno', '3ª ronda': '3º turno' },
  },
  fr: {
    heroUser: 'Champions de Liga !', heroOtro: 'Champion de Liga',
    tuTemporada: 'Ta saison', copas: 'Coupes et tournois',
    posicion: 'Position', puntos: 'Points', diferencia: 'Différence', goles: 'Buts',
    campeones: 'Champions !', eliminados: 'Éliminés', eliminadosEn: 'Éliminés en',
    verClasif: 'Voir le classement', nuevaTemporada: 'Nouvelle saison',
    tituloFin: 'Fin de la saison 2000/2001',
    pichichi: 'Trophée Pichichi', zamora: 'Trophée Zamora',
    finTemporada: 'Fin de saison',
    finRonda: 'Finale', finPartido: 'Fin',
    rondas: { 'Dieciseisavos': 'Seizièmes', 'Octavos': 'Huitièmes', 'Cuartos': 'Quarts', 'Semifinal': 'Demi-finale', 'Final': 'Finale', '1ª ronda': '1er tour', '2ª ronda': '2e tour', '3ª ronda': '3e tour' },
  },
  de: {
    heroUser: 'Ligameister!', heroOtro: 'Meister der Liga',
    tuTemporada: 'Deine Saison', copas: 'Pokale und Turniere',
    posicion: 'Platz', puntos: 'Punkte', diferencia: 'Differenz', goles: 'Tore',
    campeones: 'Meister!', eliminados: 'Ausgeschieden', eliminadosEn: 'Ausgeschieden im',
    verClasif: 'Tabelle ansehen', nuevaTemporada: 'Neue Saison',
    tituloFin: 'Ende der Saison 2000/2001',
    pichichi: 'Pichichi-Trophäe', zamora: 'Zamora-Trophäe',
    finTemporada: 'Saisonende',
    finRonda: 'Finale', finPartido: 'Ende',
    rondas: { 'Dieciseisavos': 'Sechzehntelfinale', 'Octavos': 'Achtelfinale', 'Cuartos': 'Viertelfinale', 'Semifinal': 'Halbfinale', 'Final': 'Finale', '1ª ronda': '1. Runde', '2ª ronda': '2. Runde', '3ª ronda': '3. Runde' },
  },
};
/* Resolución deportiva del homónimo en los 7 idiomas (chequeo semántico:
   el missing no puede ver esta regresión por el fallback a T[visibleKey]). */
const FINAL_RONDA_7 = { it: 'Finale', fr: 'Finale', de: 'Finale', pl: 'Finał', ru: 'Финал', ja: '決勝', zh: '决赛' };
const FINAL_PARTIDO_7 = { it: 'Fine', fr: 'Fin', de: 'Ende', pl: 'Koniec', ru: 'Конец', ja: '終了', zh: '终场' };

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

/* --- temporada entera por el camino real de playNext --- */
const acel = await page.evaluate(() => {
  const L = PCF.league;
  let n = 0;
  while (!L.over && n < 200) {
    /* indulto del palco: un cese a mitad simulación congela playNext */
    const b = L.board && L.board();
    if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
    L.playNext(); n++;
  }
  return { partidos: n, over: L.over, posUser: L.positionOf(L.U) };
});
console.log('=== TEMPORADA ACELERADA ===');
console.log(`${acel.partidos} eventos · usuario ${acel.posUser}º · over=${acel.over}`);
check(acel.over, 'la temporada no llega a su fin tras 200 playNext');

const missingNow = () => page.evaluate(() => [...PCF.i18n.missing]);
const clearMissing = () => page.evaluate(() => PCF.i18n.missing.clear());
const missSinWhite = (arr) => arr.filter((k) => !WHITELIST.has(k));
const visibleIncludes = (txt, needle) => txt.toLowerCase().includes(needle.toLowerCase());
const sinHuecos = (txt) => !/\{[a-z]+\}/.test(txt);
/* PV-29: el cierre es una pantalla p5 en #screen — los textos se miden
   en el screen entero (incluye la cabecera .scr__title con el título)
   y el rebosado en su cuerpo. */
const textoModal = () => page.evaluate(() => document.querySelector('#screen')?.innerText || '');
const medirXModal = () => page.evaluate(() => {
  const el = document.querySelector('.scr__body');
  return el ? el.scrollWidth - el.clientWidth : -999;
});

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

/* 1) Resolución directa del inventario completo en los siete idiomas. */
console.log('\n=== RESOLUCIÓN DIRECTA DEL INVENTARIO ===');
console.log('claves del lote de fin de temporada:', LOTE.length);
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

/* 1b) Chequeo SEMÁNTICO del homónimo en los 7 idiomas: «Final::ronda» debe
   dar la acepción deportiva y «Final» la de fin de partido. Si alguien borra
   la fila del homónimo, el fallback a T['Final'] la enmascara en el missing
   pero aquí salta: la ronda final diría «el FIN» otra vez. */
console.log('\n=== HOMÓNIMO Final::ronda / Final ===');
const hom = await page.evaluate(() => {
  const salida = {};
  for (const lang of ['it', 'fr', 'de', 'pl', 'ru', 'ja', 'zh']) {
    PCF.i18n.setLang(lang);
    salida[lang] = { ronda: PCF.i18n.t('Final::ronda'), partido: PCF.i18n.t('Final') };
  }
  PCF.i18n.setLang('es');
  return { salida, esRonda: PCF.i18n.t('Final::ronda') };
});
check(hom.esRonda === 'Final', `el homónimo en español no se recorta a «Final»: «${hom.esRonda}»`);
for (const lang of ['it', 'fr', 'de', 'pl', 'ru', 'ja', 'zh']) {
  console.log(`  ${lang}: ronda=${hom.salida[lang].ronda} partido=${hom.salida[lang].partido}`);
  check(hom.salida[lang].ronda === FINAL_RONDA_7[lang], `${lang}: «Final::ronda» no da la acepción deportiva «${FINAL_RONDA_7[lang]}»: «${hom.salida[lang].ronda}»`);
  check(hom.salida[lang].partido === FINAL_PARTIDO_7[lang], `${lang}: «Final» ya no da la acepción de fin de partido «${FINAL_PARTIDO_7[lang]}»: «${hom.salida[lang].partido}»`);
}

/* 2) Recorrido visual real en it/fr/de. */
for (const lang of ['it', 'fr', 'de']) {
  console.log(`\n=== IDIOMA ${lang} ===`);
  const exp = EXPECT[lang];
  await page.evaluate((l) => { PCF.i18n.setLang(l); PCF.i18n.missing.clear(); }, lang);
  await page.waitForTimeout(500);

  /* --- abrir el cierre desde el balón de SEGUIR, como el usuario --- */
  await page.locator('#btn-play').first().click();
  await page.waitForTimeout(1500);
  const abierto = await page.evaluate(() => {
    const sc = document.querySelector('#screen');
    return !!(sc && !sc.hidden && sc.querySelector('.fin'));
  });
  check(abierto, `${lang}: el cierre de temporada no se abre desde el balón`);

  let miss = missSinWhite(await missingNow());
  const txt = await textoModal();
  const ox = await medirXModal();
  console.log(`  cierre: fallback=${miss.length} overflowX=${ox}`);
  check(miss.length === 0, `${lang}/fin: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  check(ox <= 0, `${lang}/fin: rebosado lateral de ${ox}px`);
  check(sinHuecos(txt), `${lang}/fin: huecos sin rellenar visibles`);

  /* positivos duros del marco y las secciones */
  check(visibleIncludes(txt, exp.tituloFin), `${lang}/fin: no se ve el título «${exp.tituloFin}»`);
  check(visibleIncludes(txt, exp.tuTemporada), `${lang}/fin: no se ve la ficha «${exp.tuTemporada}»`);
  check(visibleIncludes(txt, exp.copas), `${lang}/fin: no se ve la sección «${exp.copas}»`);
  check(visibleIncludes(txt, exp.verClasif), `${lang}/fin: no se ve la acción «${exp.verClasif}»`);
  /* la acción de pasar de temporada es «Jugar la {season}» — se compara
     con la misma interpolación que pinta el botón, no con un literal viejo */
  const nueva = await page.evaluate(() => {
    const btn = document.querySelector('#screen [data-action="next-season"]');
    const D = PCF.DATA, label = (PCF.evolution ? PCF.evolution.pack.nextSeasonLabel(D.season) : D.season);
    return { btn: btn ? btn.textContent.replace(/\s+/g, ' ').trim() : '', exp: PCF.i18n.t('Jugar la {season}', { season: label }) };
  });
  check(nueva.btn === nueva.exp, `${lang}/fin: la acción de nueva temporada dice «${nueva.btn}» ≠ «${nueva.exp}»`);
  check(visibleIncludes(txt, exp.pichichi), `${lang}/fin: no se ve «${exp.pichichi}»`);
  check(visibleIncludes(txt, exp.zamora), `${lang}/fin: no se ve «${exp.zamora}»`);
  for (const chipLabel of [exp.posicion, exp.puntos, exp.diferencia, exp.goles]) {
    check(visibleIncludes(txt, chipLabel), `${lang}/fin: no se ve el chip «${chipLabel}»`);
  }
  const heroK = await page.evaluate(() => (document.querySelector('.fin__hero__k') || {}).textContent || '');
  check(heroK.includes(exp.heroUser) || heroK.includes(exp.heroOtro), `${lang}/fin: el héroe no es una de las dos traducciones de campeón: «${heroK}»`);

  /* el arco de copas contra la verdad del motor: cada fila debe traer el
     estado correcto con la ronda traducida HARDCODED (si la fila de T de una
     ronda cambia a peor — o el homónimo vuelve a «el fin» — esto salta). */
  const copasInfo = await page.evaluate(() => {
    const L = PCF.league, s = L.state, U = L.U;
    return Object.keys(s.cups).filter((k) => {
      const c = s.cups[k];
      return c && (c.champion || Object.keys(c.ties || {}).length);
    }).map((k) => {
      const comp = L.COMPS[k], cup = s.cups[k];
      if (cup.champion) return { k, estado: 'campeon' };
      let idx = -1;
      comp.rounds.forEach((r, ri) => { const tie = cup.ties[ri]; if (tie && tie.winner && tie.winner !== U) idx = ri; });
      if (idx >= 0) return { k, estado: 'eliminados', ronda: comp.rounds[idx].name.replace(/::[a-z0-9-]+$/i, '') };
      return { k, estado: 'eliminadosSimple' };
    });
  });
  /* solo las filas de copa: premios y XI ideal reusan .fin__coparow en su
     propia sección — se excluye por la clase de bloque (F-27a/PV-29: el
     scope es la pantalla #screen, no el documento entero) */
  const coparows = await page.evaluate(() =>
    [...document.querySelectorAll('#screen .fin__coparow')]
      .filter((r) => !r.closest('.fin__sec--premios'))
      .map((r) => r.textContent.replace(/\s+/g, ' ').trim()));
  console.log('  copas:', JSON.stringify(copasInfo.map((c) => c.k + ':' + c.estado + (c.ronda ? '/' + c.ronda : ''))));
  check(coparows.length === copasInfo.length, `${lang}/fin: filas de copa pintadas (${coparows.length}) != copas del motor (${copasInfo.length})`);
  copasInfo.forEach((info, i) => {
    const row = coparows[i] || '';
    if (info.estado === 'campeon') {
      check(row.includes(exp.campeones), `${lang}/fin: la copa ganada ${info.k} no celebra «${exp.campeones}»: «${row}»`);
    } else if (info.estado === 'eliminados') {
      const rondaTr = exp.rondas[info.ronda];
      if (!rondaTr) { check(false, `${lang}/fin: ronda sin positivo hardcoded: ${info.ronda}`); return; }
      check(row.includes(exp.eliminadosEn) && row.includes(rondaTr),
        `${lang}/fin: ${info.k} eliminados en ${info.ronda} no se lee «${exp.eliminadosEn} … ${rondaTr}»: «${row}»`);
    } else {
      check(row.includes(exp.eliminados) && !row.includes(exp.eliminadosEn), `${lang}/fin: ${info.k} no se lee como eliminación simple: «${row}»`);
    }
  });

  /* la clasificación final se abre desde el cierre y también está limpia.
     OJO: clasificacion es SCREEN_VIEWS (pantalla propia en #screen con
     cuerpo .scr__body), no un modal — medirla en el modal da cero filas. */
  await clearMissing();
  await page.locator('.fin .match__actions .btn').first().click();
  await page.waitForTimeout(1300);
  const cls = await page.evaluate(() => ({
    filas: document.querySelectorAll('#screen .p5tbl tbody tr').length,
    ox: (() => { const el = document.querySelector('.scr__body'); return el ? el.scrollWidth - el.clientWidth : -999; })(),
  }));
  miss = missSinWhite(await missingNow());
  console.log(`  clasificación final: filas=${cls.filas} fallback=${miss.length} overflowX=${cls.ox}`);
  check(cls.filas >= 18, `${lang}/fin: la clasificación final no se abre desde el cierre`);
  check(miss.length === 0, `${lang}/fin: fallback en la clasificación final: ${miss.slice(0, 3).join(' | ')}`);
  check(cls.ox <= 0, `${lang}/fin: rebosado lateral en la clasificación final de ${cls.ox}px`);

  await page.screenshot({ path: `${outDir}/i18n-fin-${lang}.png` });

  /* --- cabecera en estado L.over: tras cerrar y dejar repintar --- */
  await cerrarTodo();
  await clearMissing();
  await page.waitForTimeout(900);
  const cab = await page.evaluate(() => ({
    playMeta: (document.querySelector('#play-meta') || {}).textContent || '',
    cap: (document.querySelector('#caption-top') || {}).textContent || '',
  }));
  miss = missSinWhite(await missingNow());
  console.log(`  cabecera over: playMeta=«${cab.playMeta.trim()}» cap=«${cab.cap.trim()}» fallback=${miss.length}`);
  check(cab.playMeta.trim() === exp.finTemporada, `${lang}/fin: play-meta no es «${exp.finTemporada}»: «${cab.playMeta.trim()}»`);
  check(miss.length === 0, `${lang}/fin: fallback en la cabecera de temporada terminada: ${miss.slice(0, 3).join(' | ')}`);
}

console.log('\n=== ERRORES JS ===');
console.log(errors.length ? errors.join('\n') : '(ninguno)');
console.log('\n=== FALLOS ===');
console.log(fails.length ? fails.join('\n') : '(ninguno)');
await browser.close();
if (errors.length || fails.length) process.exit(1);
console.log('\nSMOKE I18N FIN TEMPORADA: VERDE');
